import * as THREE from "three";

// Bounds in the original room's coordinate system, padded for a walking camera.
// Desk, chair, keys + turntable, cabinets, plush, coffee table and armchair.
const solids = [
  [-6.19, 1.6, -4, -.3], [-3.48, -.86, -.85, 1.91], [1.3, 8.68, -4, -1.8],
  [-9, -6.7, -1.86, 5.19], [-9, -5.6, 4.81, 7.96],
  [-.41, 3.05, 3.49, 6.99], [2.78, 7.17, 2.72, 7.22]
];
const canStand = (x,z) => x > -8.12 && x < 9 && z > -3.24 && z < 8.99 &&
  !solids.some(([left,right,back,front]) => x > left && x < right && z > back && z < front);
const clamp = THREE.MathUtils.clamp;
const $ = id => document.getElementById(id);

// Soft contact shadows under the fixed furnishings, shared in both views.
function floorShadows() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 768;
  const ctx = c.getContext("2d");
  ctx.setTransform(50,0,0,50,512,250);
  const shadows = [
    [-8,1.6,1.7,4.3],[-7.1,6.4,1.85,1.6],[-2.25,-2.1,5.1,2.65],
    [-2.2,.6,1.66,1.42],[3.7,-2.7,3.4,1.55],[7.2,-3,1.58,1.56],
    [1.32,5.26,1.87,1.69],[4.9,4.95,2.84,2.82]
  ];
  for (const [x,z,w,h] of shadows) {
    ctx.save();
    ctx.translate(x,z);
    ctx.scale(w,h);
    const shade = ctx.createRadialGradient(0,0,.05,0,0,1);
    shade.addColorStop(0,"rgba(43,23,30,.54)");
    shade.addColorStop(.52,"rgba(51,27,26,.32)");
    shade.addColorStop(1,"rgba(47,23,21,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(c.width/50,c.height/50),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));
  plane.rotation.x = -Math.PI/2;
  plane.position.set(0,.137,2.68);
  plane.renderOrder = -1;
  return plane;
}

export function createStudio({canvas,camera,controls,scene,garden,focused,exit}) {
  let walking = false, pointer, thumb, door;
  const keys = new Set();
  const joystick = new THREE.Vector2();
  const origin = new THREE.Vector3(1.45,3.43,8.84);
  const aim = new THREE.Euler(-.124,.297,0,"YXZ");
  const coarse = matchMedia("(pointer: coarse), (max-width:820px)");
  const stick = $("thumbstick");
  async function install(room) {
    door = await garden.install(room);
    scene.add(floorShadows());
  }
  function resetThumb() {
    thumb = null;
    joystick.set(0,0);
    stick.firstElementChild.style.transform = "";
  }
  function stop() { keys.clear(); pointer = null; resetThumb(); }
  function canWalk() {
    return walking && !focused() && !document.querySelector(".is-open:is(.photo-viewer,.profile-card-viewer,.contact-card)");
  }
  function view(first) {
    stop();
    walking = first && garden.ready;
    document.body.classList.toggle("walking",walking);
    $("walk").setAttribute("aria-pressed",String(walking));
    $("plan").setAttribute("aria-pressed",String(!walking));
    controls.enabled = !walking;
    garden.change(walking ? "walk" : "plan");
    if (walking) {
      $("directions").textContent = coarse.matches ? "滑动环顾 · 拖动右下角摇杆走动" : "拖动环顾 · WASD 或方向键走动";
      origin.set(1.45,3.43,8.84);
      aim.set(-.124,.297,0);
      pose();
    }
  }
  function pose() {
    controls.enabled = false;
    camera.position.copy(origin);
    camera.rotation.copy(aim);
    camera.getWorldDirection(controls.target).multiplyScalar(10).add(origin);
    const fov = camera.aspect < 1 ? 78 : 65;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  const motionKeys = new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);
  window.addEventListener("keydown",e => {
    if (!canWalk() || e.ctrlKey || e.altKey || e.metaKey || !motionKeys.has(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener("keyup",e => keys.delete(e.code));
  window.addEventListener("blur",stop);
  const ray = new THREE.Raycaster();
  canvas.addEventListener("pointerdown",e => {
    if (!canWalk() || !e.isPrimary) return;
    pointer = {x:e.clientX,y:e.clientY,travel:0};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove",e => {
    if (!pointer || !e.isPrimary || !canWalk()) return;
    const dx = e.clientX-pointer.x, dy = e.clientY-pointer.y;
    pointer.x = e.clientX; pointer.y = e.clientY;
    pointer.travel += Math.hypot(dx,dy);
    aim.y += dx * 2.1 / innerHeight;
    aim.x = clamp(aim.x + dy * 1.7 / innerHeight,-1.22,1.22);
  });
  canvas.addEventListener("pointerup",e => {
    if (!pointer || !e.isPrimary) return;
    const tap = pointer.travel < 7;
    pointer = null;
    if (!tap || !canWalk() || !door) return;
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
    if (ray.intersectObject(door,false).length) {
      e.stopImmediatePropagation();
      exit();
    }
  },true);
  canvas.addEventListener("pointercancel",()=>{pointer=null;});
  function updateThumb(e) {
    if (thumb !== e.pointerId) return;
    const r = stick.getBoundingClientRect();
    joystick.set((e.clientX-r.left-r.width/2)/29,(e.clientY-r.top-r.height/2)/29).clampLength(0,1);
    stick.firstElementChild.style.transform = "translate("+joystick.x*24+"px,"+joystick.y*24+"px)";
  }
  stick.onpointerdown = e => { thumb=e.pointerId; stick.setPointerCapture(thumb); updateThumb(e); };
  stick.onpointermove = updateThumb;
  stick.onlostpointercapture = resetThumb;
  const down = (a,b) => Number(keys.has(a) || keys.has(b));
  const step = new THREE.Vector3();
  function update(dt) {
    if (!walking || focused()) return false;
    if (canWalk()) {
      step.set(joystick.x+down("KeyD","ArrowRight")-down("KeyA","ArrowLeft"),0,
        joystick.y+down("KeyS","ArrowDown")-down("KeyW","ArrowUp"));
      step.clampLength(0,1).multiplyScalar(Math.min(dt,.085)*3.7);
      const dx = step.x*Math.cos(aim.y)+step.z*Math.sin(aim.y);
      const dz = step.z*Math.cos(aim.y)-step.x*Math.sin(aim.y);
      if (canStand(origin.x+dx,origin.z)) origin.x+=dx;
      if (canStand(origin.x,origin.z+dz)) origin.z+=dz;
    } else stop();
    pose();
    return true;
  }
  return {install,view,weather:garden.light,update,get walking(){return walking;}};
}
