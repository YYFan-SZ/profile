import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import lodge from "./lodge.glb?url";
import { landscape } from "./landscape.js";

function grain(wood) {
  const tile=document.createElement("canvas");
  tile.width=tile.height=256;
  const context=tile.getContext("2d");
  const image=context.createImageData(256,256);
  let seed=873;
  for(let y=0;y<256;y++) for(let x=0;x<256;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const u=x*Math.PI/128,v=y*Math.PI/128;
    const bands=u*9+Math.sin(u*3+Math.sin(v)*.73)+.28*Math.cos(v*2+Math.cos(u));
    const t=wood ? 205+16*Math.sin(bands)+12*Math.sin(bands*4)+7*Math.cos(u*74+.3*Math.sin(v))+20*seed/4294967296
      : 222+24*seed/4294967296+5*Math.sin(u*3+Math.sin(v*4))*Math.cos(v*3+Math.sin(u));
    const i=(x+y*256)*4;
    image.data.set([t,t,t,255],i);
  }
  context.putImageData(image,0,0);
  const tex=new T.CanvasTexture(tile);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}

function finishes(house) {
  const timber=grain(true),grainy=grain(false);
  const paints={
    deck:0xc58c5b, oak:0xb07744,joist:0xc18851,door:0xb27337,brass:0xbd9556,
    plaster:0xf4dec3,lining:0xf9d7a3,bronze:0x8a5529, zinc:0x537d71,flashing:0x375d54,
    skylight:0x527682,bark:0x67473a, lamp:0xffe9af,window:0x98c9df,metal:0xc5b7a1,
    stone0:0xb4aa98,stone1:0xbab3a5,stone2:0xa69f8b,bike:0x448e87,rubber:0x31271f,
    terracotta:0xbe693d,porcelain:0xf3debb
  };
  house.traverse(o=>{
    if (!o.isMesh) return;
    const name=o.name, geo=o.geometry;
    const wood=["lining","oak","door","deck","joist","bark"].includes(name);
    const metal=["zinc","flashing","bronze","metal","skylight"].includes(name);
    const glass=name==="window";
    const position=geo.attributes.position;
    const uv=new Float32Array(position.count*2);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      uv[i*2]=name==="joist" ? y*.79+z*.42 :  name==="deck" ? x*.57+.03*z : x*.84+z*.45;
      uv[i*2+1]=name==="joist" ? x*.2+z*.07 :  name==="deck" ? z*.185+y*.39 :  y*.2+.18*z;
    }
    geo.setAttribute("uv",new T.BufferAttribute(uv,2));
    // Faces on neighbouring panels stay sharp. Smooth only the curved surfaces.
    const smooth=["lining","zinc","bark","terracotta","porcelain","bike","rubber"].includes(name);
    geo.computeVertexNormals();
    const tiled=wood||name==="plaster"||name.startsWith("stone")||name==="zinc";
    const map=tiled?(wood?timber:grainy):null;
    const m = new T.MeshStandardMaterial({
      color:paints[name],side:T.DoubleSide,flatShading:!smooth,
      roughness:glass ? .09 : metal ? .43 : wood ? .59 : .88, metalness:metal ? .21 : 0,
      map,bumpMap:map,bumpScale:name.startsWith("stone") ? .019 : wood ? .007 : .005,
      transparent:glass,opacity:glass ? .105 : 1,depthWrite:!glass
    });
    if(glass) m.forceSinglePass=true;
    if(name==="lining")m.emissive.set(0x6e4f35);
    if(name==="lamp") m.emissive.set(0xffdf9b);
    o.material=m;
    o.castShadow=!glass && !name.startsWith("stone");
    o.receiveShadow=!glass;
  });
}

// All external trim shares the same scale as the Blender export.
function addExteriorTrim(group, house) {
  const oak=house.getObjectByName("oak").material;
  const green=house.getObjectByName("flashing").material;
  const terra=house.getObjectByName("terracotta").material;
  const cubes=[];
  function board(x,y,z,w,h,d,mat=oak){
    cubes.push([x,y,z,w,h,d,mat]);
  }
  // The flagstone walk ends at a small timber landing on the lake.
  for(let i=0;i<26;i++) board(24.2,-.871,46.44+i*.41,5.78,.21,.396);
  for(const x of [21.6,26.8]) {
    board(x,-1.12,51.4,.31,.34,10.6);
    for(const z of [46.65,51.44,56.29]){
      board(x,-1.48,z,.4,2.79,.4);
      board(x,-.07,z,.46,.116,.46,green);
    }
  }
  // The rear studio window and the west wall are visible when orbiting.
  board(3.53,2.48,-4.59,4.04,.16,.76);
  board(3.53,2.72,-4.63,3.76,.39,.59,terra);
  board(3.53,2.9,-4.63,3.9,.095,.68,terra);
  for(const x of [1.71,5.35]) board(x,4.34,-4.42,.135,3.83,.19);
  board(3.53,6.21,-4.45,4.04,.19,.32);
  for(const x of [.98,6.08]){
    for(let i=-2;i<=2;i++)board(x+i*.225,4.42,-4.47,.211,3.42,.107,green);
    for(const y of [3.16,5.72])board(x,y,-4.56,1.17,.14,.086);
  }
  for(const x of [-9.82,-6.68,-3.54,-.4,7.59,9.74]) board(x,1.24,-4.46,.12,2.31,.13);
  for(let j=0;j<11;j++) board(-.045,.2+j*.198,-4.43,19.86,.19,.067);
  board(-.045,2.36,-4.47,19.96,.135,.19);
  for(let i=0;i<7;i++)board(-10.45,2.35,-2.96+1.8*i,.18,4.72,.16);
  for(let i=0;i<10;i++)board(-10.46,.29+.218*i,3.32,.16,.204,14.43);
  for(const y of [2.49,4.68])board(-10.46,y,3.32,.22,.15,14.56);
  for(let i=0;i<19;i++)board(-10.55,3.52,-2.95+i*.596,.08,2.12,.06);
  const node=new T.Object3D();
  for(const material of new Set(cubes.map(row=>row[6]))) {
    const rows=cubes.filter(row=>row[6]===material);
    const instances=new T.InstancedMesh(new T.BoxGeometry(),material,rows.length);
    rows.forEach(([x,y,z,w,h,d],i)=>{
      node.position.set(x,y,z);node.scale.set(w,h,d);node.updateMatrix();
      instances.setMatrixAt(i,node.matrix);
    });
    instances.castShadow=instances.receiveShadow=true;
    group.add(instances);
  }
}

// One real orbit camera. The horizon follows the terrain, with no azimuth limit.
export function createGarden({scene,loader,renderer,sun}) {
  const panel=document.getElementById("garden");
  const surface=panel.querySelector(".garden-view");
  const spot=document.getElementById("door");
  const camera=new T.PerspectiveCamera(32,innerWidth/innerHeight,.12,650);
  const controls=new OrbitControls(camera,surface);
  controls.enablePan=false;
  controls.enableDamping=!matchMedia("(prefers-reduced-motion:reduce)").matches;
  controls.dampingFactor=.125;
  controls.rotateSpeed=.78;
  controls.zoomSpeed=1.1;
  controls.minPolarAngle=.013;
  controls.minDistance=19.4;
  const previous=new T.Vector3(Infinity,Infinity,Infinity);
  let lastDraw=-1, animateUntil=0;
  // The foreground tree fades when the viewer orbits between it and the door.
  let treeCover=1;
  const tree=[];
  function fadeTree(opacity) {
    treeCover=opacity;
    for(const part of tree)part.material.opacity=opacity;
  }
  controls.target.set(0,4.45,3.81);
  const ray=new T.Raycaster();
  const knob=new T.Vector3(1.457,2.32,9.97);
  const p=new T.Vector3();
  const world=new T.Group();
  const extraLights=new T.Group();
  const box=new T.Group();
  const cutaway=new T.Group();
  let nature, entry, occluders, start, ready=false, mode="garden", time="day";
  const mirrors=[];
  function sunSize() {
    const d=mode==="garden"?27:16;
    Object.assign(sun.shadow.camera,{left:-d,right:d,bottom:-d,top:d,far:110});
    sun.shadow.camera.updateProjectionMatrix();
  }
  function reset() {
    const old=controls.enableDamping;
    controls.enableDamping=false;
    controls.update();
    const mobile=camera.aspect<.86;
    const radius=Math.max(41,Math.min(103,46/Math.pow(camera.aspect,.78)));
    const direction=new T.Vector3(.36,mobile ? .108 : .072,.93).setLength(radius);
    camera.position.copy(controls.target).add(direction);
    camera.fov=mobile?44:T.MathUtils.clamp(53/camera.aspect,30,42);
    camera.updateProjectionMatrix();
    controls.update();
    controls.enableDamping=old;
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    controls.maxDistance=camera.aspect<.86?104:86;
    previous.setScalar(Infinity);
    reset();
  }
  resize();

  const glow=(x,y,z,distance,color)=>{
    const light=new T.PointLight(color,0,distance,1.65);
    light.position.set(x,y,z);extraLights.add(light);return light;
  };
  const porch=glow(3.21,3.26,10.97,7,0xffad54);
  const attic=glow(-3.2,7.54,8.9,8,0xffb565);
  const display=glow(-5.8,4.37,5.26,11,0xffb178);
  const lounge=glow(6.15,4.45,6.21,11,0xffc187);
  const floor=glow(1,6.12,.43,15,0xffcd91);
  function light(key) {
    time=key;
    animateUntil=performance.now()+1100;
    const dusk=["night","sunset","dusk"].includes(key);
    nature?.light(dusk);
    porch.intensity=dusk?9:.8;
    attic.intensity=dusk?29:3.6;
    display.intensity=dusk?43:11;
    lounge.intensity=dusk?38:9;
    floor.intensity=dusk?37:6;
    // Keep the same set of lights to avoid shader recompilation at the door.
    if(mode!=="garden")extraLights.children.forEach(l=>l.intensity=0);
    renderer.shadowMap.needsUpdate=true;
  }

  async function install(room) {
    const asset=await loader.loadAsync(lodge);
    const house=asset.scene;
    finishes(house);
    entry=house.getObjectByName("door");
    nature=landscape(world);
    tree.push(house.getObjectByName("bark"),nature.crown);
    for (const part of tree) {
      part.material.transparent=true;
      part.material.forceSinglePass=true;
      part.renderOrder=4;
    }
    // For the section view use the original, flush plinth and complete wall caps.
    // Detach just the shell to keep hidden surfaces out of the interactive raycast.
    for(const n of ["Back_Crown","Back_Crown_Highlight","Back_Wall","Base_Lower",
      "Base_Upper","Left_Crown","Left_Crown_Highlight","Left_Wall"]){
      const piece=room.getObjectByName(n);
      if(piece)cutaway.add(piece);
    }
    const foot=new T.Mesh(new RoundedBoxGeometry(2.59,1.08,2.68,3,.13),
      new T.MeshStandardMaterial({color:0xfff5e7,roughness:.85}));
    foot.position.set(10.42,-.42,-.48);foot.receiveShadow=true;cutaway.add(foot);
    room.traverse(o=>{ if(o.isReflector)mirrors.push(o); });
    box.add(house);
    addExteriorTrim(box,house);
    scene.add(world,box,cutaway,extraLights);
    occluders=[house.getObjectByName("plaster"),house.getObjectByName("zinc"),house.getObjectByName("bark"),house.getObjectByName("joist")];
    ready=true;
    change("garden");
    return entry;
  }
  function change(next) {
    mode=next;
    const outdoors=mode==="garden", plan=mode==="plan";
    controls.enabled=outdoors;
    cutaway.visible=plan;
    box.visible=!plan;
    previous.setScalar(Infinity);
    if(!outdoors)fadeTree(1);
    light(time);
    if(nature) {
      nature.crown.visible=nature.posies.visible=!plan;
      nature.border.visible=plan;
    }
    for (const mirror of mirrors) mirror.visible=!outdoors;
    sun.position.set(...(outdoors?[-21,26,23]:[-8,12,10]));
    sunSize();
    renderer.shadowMap.autoUpdate=!outdoors;
    renderer.shadowMap.needsUpdate=true;
  }
  function doorway() {
    p.copy(knob).project(camera);
    const facing=camera.position.z>knob.z+.12 && Math.abs(p.x)<.98 && Math.abs(p.y)<.96 && Math.abs(p.z)<1;
    let hidden=!facing;
    if (facing) {
      ray.set(camera.position,new T.Vector3().subVectors(knob,camera.position).normalize());
      ray.far=camera.position.distanceTo(knob)-.1;
      hidden=occluders.some(o=>(o.name!=="bark"||treeCover>.5) && ray.intersectObject(o,false).length>0);
    }
    spot.hidden=hidden;
    if(!hidden) {
      spot.style.left=(p.x*.5+.5)*100+"%";
      spot.style.top=(.5-p.y*.5)*100+"%";
      const h=innerHeight/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(knob));
      spot.style.width=T.MathUtils.clamp(2*h,42,120)+"px";
      spot.style.height=T.MathUtils.clamp(4*h,46,220)+"px";
    }
  }
  surface.addEventListener("pointerdown",e=>{
    if(!e.isPrimary || e.button!==0) { start=null; return; }
    start={x:e.clientX,y:e.clientY};
    surface.classList.add("turning");
  },true);
  surface.addEventListener("pointermove",e=>{
    if(start && Math.hypot(e.clientX-start.x,e.clientY-start.y)>=6)start=null;
  });
  surface.addEventListener("pointerup",e=>{
    surface.classList.remove("turning");
    const tap=start && Math.hypot(e.clientX-start.x,e.clientY-start.y)<6;
    start=null;
    if(!ready || !tap || spot.hidden || !controls.enabled)return;
    const rect=spot.getBoundingClientRect();
    const close=Math.hypot(e.clientX-rect.x-rect.width/2,e.clientY-rect.y-rect.height/2)<23;
    ray.far=Infinity;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    if(close || ray.intersectObject(entry,false).length)spot.click();
  });
  surface.onpointercancel=()=>{start=null;surface.classList.remove("turning");};
  surface.ondblclick=reset;
  surface.onkeydown=e=>{
    if (e.target===spot)return;
    if(e.key==="Escape"||e.key==="Home")reset();
    else if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","-","="].includes(e.key)){
      const sphere=new T.Spherical().setFromVector3(p.subVectors(camera.position,controls.target));
      if(e.key==="ArrowLeft")sphere.theta-=.13;
      if(e.key==="ArrowRight")sphere.theta+=.13;
      if(e.key==="ArrowUp")sphere.phi-=.09;
      if(e.key==="ArrowDown")sphere.phi+=.09;
      if(e.key==="+"||e.key==="=")sphere.radius*=.93;
      if(e.key==="-")sphere.radius*=1.075;
      camera.position.setFromSpherical(sphere).add(controls.target);
      controls.update();
    } else return;
    e.preventDefault();
  };
  function update(eye,elapsed,dt) {
    if(!ready)return;
    if(mode==="garden"){
      controls.maxPolarAngle=Math.acos((.52-controls.target.y)/controls.getDistance());
      controls.update(dt);
      camera.position.y=Math.max(.52,camera.position.y);
      const moved=previous.distanceToSquared(camera.position)>1e-10;
      // Refresh ripples at a lower rate while the camera is resting.
      if(!moved && performance.now()>animateUntil && elapsed-lastDraw<1/24)return false;
      lastDraw=elapsed;
      if(moved){
        previous.copy(camera.position);
        const angle=Math.abs(controls.getAzimuthalAngle()+.747);
        const margin=T.MathUtils.smoothstep(controls.getPolarAngle(),.44,.9);
        const separation=angle + .7*(1-margin);
        fadeTree(T.MathUtils.smoothstep(separation,.251,.49));
        camera.updateMatrixWorld();
        doorway();
      }
    }
    nature.update(eye,elapsed);
    return true;
  }
  return {camera,resize,update,light,install,change,get ready(){return ready;}};
}
