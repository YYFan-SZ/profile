// Double-click preview for file://. Kept outside Vite's public directory.
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL(".", import.meta.url));
const packed = {};
for (const [folder, type] of [
  ["models-web-fast", "model/gltf-binary"],
  ["photos/thumbs", "image/jpeg"],
  ["video", "video/mp4"],
]) {
  const dir = join(root, "public", folder);
  for (const name of await readdir(dir)) {
    if (!/\.(glb|jpg|mp4)$/i.test(name)) continue;
    packed["./public/" + folder + "/" + name] = [type, await readFile(join(dir, name), "base64")];
  }
}

// file:// allows ordinary local images and music, but not module imports,
// fetch() for GLBs or cross-origin texture uploads. Resolve those in memory.
function fileAsset(url) {
  const key = url.split("?", 1)[0];
  const data = offlineFiles[key];
  if (!data) return url;
  if (typeof data === "string") return data;
  const [type, encoded] = data;
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; ++i) bytes[i] = binary.charCodeAt(i);
  return offlineFiles[key] = URL.createObjectURL(new Blob([bytes], { type }));
}

const result = await build({
  absWorkingDir: root,
  stdin: {
    contents: `
      import { DefaultLoadingManager } from "three";
      import "./src/cottage/arrival.js";
      DefaultLoadingManager.setURLModifier(fileAsset);
    `,
    resolveDir: root,
  },
  format: "iife",
  bundle: true,
  minify: true,
  write: false,
  target: "es2020",
  loader: { ".webp": "dataurl", ".glb": "dataurl" },
  plugins: [{
    name: "file-preview",
    setup(builder) {
      builder.onLoad({ filter: /[\\/]src[\\/]main\.js$/ }, async ({ path }) => {
        const contents = (await readFile(path, "utf8"))
          .replaceAll('"/room-engine/', '"./public/')
          .replace("computerVideoElement.src = computerVideoUrl;", "computerVideoElement.src = fileAsset(computerVideoUrl);");
        return { contents, loader: "js" };
      });
    },
  }],
});
const output = join(root, ".offline");
await mkdir(output, { recursive: true });
await writeFile(join(output, "room.js"),
  "(() => { const offlineFiles = " + JSON.stringify(packed) + ";\n" +
  fileAsset.toString() + "\n" + result.outputFiles[0].text + "\n})();\n");
console.log("Built local studio with", Object.keys(packed).length, "embedded resources");
