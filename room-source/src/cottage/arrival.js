// This entrance can be used while the much larger WebGL room downloads.
const garden = document.querySelector("#garden");
const room = document.querySelector(".room-shell");
const status = document.querySelector("#arrival");
const start = document.querySelector("#enter span");
const times = garden.querySelectorAll("[data-time]");
let pending, engine, ready, failed, launch, previousFocus;
let lightChanged = true;

function setTime(time) {
  garden.dataset.time = time;
  times.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.time === time)));
}

times.forEach(b => b.onclick = () => {
  setTime(b.dataset.time);
  lightChanged = true;
});

function fail(message) {
  failed = true;
  status.textContent = message;
  start.textContent = "重新加载";
}

function arrive() {
  if (!pending || !ready || !engine) return;
  room.inert = false;
  engine.enter(pending, lightChanged ? garden.dataset.time : null);
  lightChanged = false;
  garden.inert = true;
  room.querySelector("#" + pending).focus({preventScroll:true});
  pending = null;
  status.textContent = "";
  start.textContent = "走进小屋";
}

function load() {
  if (launch) return;
  launch = import("../main.js").then(module => {
    engine = module;
    arrive();
  }).catch(error => {
    console.error("Studio startup failed", error);
    fail("无法打开 3D 房间，请检查网络或 WebGL 支持");
  });
}
function request(view) {
  if (failed) { location.reload(); return; }
  if (!pending) previousFocus = document.activeElement;
  pending = view;
  start.textContent = "正在进屋…";
  status.textContent = "正在布置房间 " + document.querySelector("#loading-progress").textContent;
  load();
  arrive();
}

// Long downloads can be interrupted without losing the outside view.
window.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !pending || failed) return;
  pending = null;
  start.textContent = "走进小屋";
  status.textContent = "";
});

window.addEventListener("studio-ready", () => { ready = true; arrive(); });
window.addEventListener("studio-error", () => fail("房间加载失败，请重试"));
window.addEventListener("studio-progress", e => {
  if (pending && !failed) status.textContent = "正在布置房间 " + e.detail + "%";
});
window.addEventListener("studio-exit", e => {
  setTime(e.detail);
  garden.inert = false;
  room.inert = true;
  previousFocus?.focus({preventScroll:true});
});

document.querySelector("#enter").onclick = document.querySelector("#door").onclick = () => request("walk");
document.querySelector("#open-plan").onclick = () => request("plan");
setTime("day");
if (!navigator.connection?.saveData && !matchMedia("(pointer: coarse)").matches) {
  window.addEventListener("load", () => setTimeout(load, 500), {once:true});
}
