const garden = document.querySelector("#garden");
const room = document.querySelector(".room-shell");
const status = document.querySelector("#arrival");
const times = garden.querySelectorAll("[data-time]");
let engine, ready, failed, previousFocus;
function setTime(time, sync = true) {
  garden.dataset.time = time;
  if (sync) engine?.setExteriorTime(time);
  times.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.time === time)));
}

times.forEach(b => b.onclick = () => {
  setTime(b.dataset.time);
});

function fail(message) {
  failed = true;
  garden.dataset.error = "";
  status.textContent = message + "，点击木门重试";
}

function enter() {
  if (failed) { location.reload(); return; }
  if (!ready || !engine) return;
  previousFocus = document.activeElement;
  room.inert = false;
  engine.enter("walk");
  garden.inert = true;
  room.querySelector("#walk").focus({preventScroll:true});
}

window.addEventListener("studio-ready", () => {
  ready = true;
  status.textContent = "";
});
window.addEventListener("studio-error", () => fail("房间加载失败"));
window.addEventListener("studio-progress", e => {
  if (!ready && !failed) status.textContent = "正在加载 3D 小屋 " + e.detail + "%";
});
window.addEventListener("studio-exit", e => {
  setTime(e.detail, false);
  garden.inert = false;
  room.inert = true;
  previousFocus?.focus({preventScroll:true});
});

document.querySelector("#door").onclick = enter;
setTime("day");
status.textContent = "正在加载 3D 小屋…";
import("../main.js").then(module => {
  engine = module;
  engine.setExteriorTime(garden.dataset.time);
}).catch(error => {
  console.error("Studio startup failed", error);
  fail("无法打开 3D 小屋，请检查网络或 WebGL 支持");
});
