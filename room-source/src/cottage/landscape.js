import * as T from "three";
import daySky from "./lake.webp";
import duskSky from "./lake-dusk.webp";
import sprays from "./sprigs.json";

const TAU = 2*Math.PI;
const {sin,cos,abs,exp} = Math;
const smooth = (lo,hi,t) => T.MathUtils.smoothstep(t,lo,hi);

// Match the Blender terrace and flagstones. The land falls away to a cove.
function terrain(x,z) {
  const b = Math.hypot(x*.95, (z-13)*.81);
  const roll = sin(x*.25+z*.1)*.29 + cos(z*.37)*.18 + sin(z*.25-x*.43)*.11;
  const shore = b + 1.8*sin(x*.38+z*.16)+1.4*cos(x*.2-z*.4);
  const path = Math.hypot(x - centerline(Math.min(z,46)), Math.max(0,z-46)*1.67);
  const flat = Math.max(smooth(11.5,18,abs(x)),smooth(4.5,10,-z),smooth(14,24,z));
  const mound = roll + .75*exp(-((x+15)**2+(z-9)**2)/41);
  return -.867 + flat*mound*(z>12?smooth(2.7,5,path):1)
    - 3.7*flat*smooth(16,24,shore)*(z<14?1:smooth(3.25,14+1.55*sin(.49*z),path));
}
function centerline(z) {
  const u = z*.47-7.41;
  return (1.786+.27*u+.151*Math.max(0,u-3.48)**1.53)/.47;
}
function pathDistance(x,z) {
  return z>15.72 && z<46.27 ? abs(x-centerline(z)) - 2.15 : 12;
}

// Repeated plants are combined into a handful of vertex-colored draw calls.
class Batch {
  xyz=[]; rgb=[]; indices=[];
  point(x,y,z,c,t=1) {
    this.xyz.push(x,y,z);
    this.rgb.push(c.r*t,c.g*t,c.b*t);
  }
  blade(x,y,z,dx,dy,dz,wx,wy,wz,color,shade=1) {
    const k=this.xyz.length/3;
    this.point(x,y,z,color,shade*.54);
    this.point(x+dx*.43-wx,y+dy*.59-wy,z+dz*.43-wz,color,shade);
    this.point(x+dx,y+dy,z+dz,color,shade*1.14);
    this.point(x+dx*.43+wx,y+dy*.59+wy,z+dz*.43+wz,color,shade);
    this.indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  finish(name,group,shadow=false) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    geometry.setIndex(this.indices);
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const o=new T.Mesh(geometry,mat);
    o.name=name;o.receiveShadow=true;o.castShadow=shadow;
    geometry.computeVertexNormals();
    group.add(o);
    return o;
  }
}

export function landscape(group) {
  let seed=793163;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const between=(lo,hi)=>lo+(hi-lo)*random();
  const palette=colors=>colors.map(c=>new T.Color(c));
  const choose=colors=>colors[Math.floor(random()*colors.length)];
  const grasses=palette([0x567331,0x658540,0x879b40,0xa9b856,0x759135,0x4d722d]);
  const leaves=palette([0x304e1f,0x497125,0x7d963d,0x9eaf46,0x557e2d]);
  const petals=palette([0xfff6da,0xffefd6,0xfffaea,0xffc364,0xe59eaf,0xd1b0ef,0xffbe6d]);
  const pollen=new T.Color(0xe79b24);
  const moss=new T.Color(0x738e43), sand=new T.Color(0x968469);
  const land=new T.PlaneGeometry(87,94,234,246).rotateX(-Math.PI/2);
  const a=land.attributes.position, colors=[];
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i)+9;
    const y=terrain(x,z);
    const edge=smooth(-2.5,-1.55,y);
    const shade=.86+.13*sin(x*2+z)*sin(z*1.3)+.18*sin(z*.67)*cos(.75*x)+between(-.19,.19);
    const boundary=Math.max(abs(x)-11.65,abs(z-4.6)-9.05);
    const contact=.49+.51*smooth(-.45,1.86,boundary);
    const c=sand.clone().lerp(moss,edge).multiplyScalar(shade*contact);
    colors.push(c.r,c.g,c.b);
    a.setXYZ(i,x,y,z);
  }
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  land.computeVertexNormals();
  const ground=new T.Mesh(land,new T.MeshLambertMaterial({vertexColors:true}));
  ground.receiveShadow=true;group.add(ground);

  const canopy=new Batch();
  let turf=new Batch(),flowers=new Batch();
  function blossom(x,y,z,h,r) {
    const u=between(-.21,.21)*h,v=between(-.29,.28)*h;
    flowers.blade(x,y,z,u,h,v,.013,0,.009,grasses[1]);
    const col=choose(petals),count=Math.floor(between(6,11)),turn=between(0,TAU);
    const tilt=between(-.72,.48);
    for(let k=0;k<count;k++) {
      const angle=turn+k*TAU/count;
      const dx=cos(angle)*r,dz=sin(angle)*r;
      flowers.blade(x+u,y+h,z+v,dx,dz*tilt+r*.22,dz,-dz*.29,dx*tilt*.28,dx*.29,col);
    }
    flowers.blade(x+u-r*.4,y+h+.015,z+v,r*.8,.017,0,0,.01,r*.42,pollen);
    flowers.blade(x+u,y+h+.02,z+v-r*.35,0,0,r*.7,r*.35,.021,0,pollen);
  }
  const border=new T.Group();
  group.add(border);
  function patch(x,z,y,d) {
    const lush=.86+.22*sin(x*1.76-z*.73)+.15*sin(z*4.2+x*.32);
    const h=between(.135,.54)*lush*(.45+.55*smooth(.02,.62,d));
    for(let i=0;i<6;i++) {
      const angle=random()*TAU, reach=between(.05,.24), bend=h*between(.2,.85);
      const dx=cos(angle),dz=sin(angle), w=between(.009,.034);
      turf.blade(x+dx*reach,y-.045,z+dz*reach,bend*dx+.043,h*between(.68,1.35),bend*dz,-dz*w,0,dx*w,choose(grasses));
    }
    if(random()<.115 && y>-1.6 && d>.14)blossom(x,y,z,h+.19,between(.05,.127));
  }
  for(let j=0;j<39000;j++) {
    const z=j>28500?between(29,52):between(-14,35);
    const x=j>28500 && j%5!==0?centerline(Math.min(z,46))+between(-11,11):between(-22,22);
    if (x>-11.73 && x<11.82 && z>-4.55 && z<13.98) continue;
    if (z>46 && x>21.27 && x<27.11)continue;
    const y=terrain(x,z),d=pathDistance(x,z);
    if(y < -2.37 || d<.12 || (z<16.2&&z>13.35&&x>1.06&&x<6.54))continue;
    patch(x,z,y,d);
  }
  turf.finish('Meadow',group);
  flowers.finish('Wildflowers',group);
  turf=new Batch(); flowers=new Batch();
  for(let j=0;j<4300;j++) {
    const x=between(-11.92,11.92),z=between(-4.64,16.75);
    if (Math.abs(x)<9.23 && z<8.84)continue;
    patch(x,z,terrain(x,z),1);
  }
  for(let j=0;j<2600;j++){
    const z=between(16.1,47.1),x=centerline(z)+between(-2.32,2.32);
    patch(x,z,terrain(x,z),1);
  }
  turf.finish("Cottage border",border);
  flowers.finish("Daisies",border);
  const posies=new T.Group();
  group.add(posies);
  turf=new Batch(); flowers=new Batch();
  for(const [x,y,z,r] of [[3.83,1.07,10.86,.395],[9.44,.99,11.49,.56],[-2.71,6.78,10.67,.238]]) {
    for(let j=0;j<126;j++){
      const t=j*2.4, reach=between(.13,1.22)*r;
      const h=between(.31,1.55)*r;
      turf.blade(x,y-.07,z,cos(t)*reach,h,sin(t)*reach,-sin(t)*r*.17,.05,cos(t)*r*.17,choose(leaves));
      if(j%3===0)blossom(x+cos(t)*reach*.52,y-.033,z+sin(t)*reach*.52,h+.08,r*.265);
    }
  }
  for(let i=0;i<176;i++) {
    const x=between(1.74,5.27),z=between(-4.82,-4.44),t=between(0,TAU);
    const h=between(.19,.63);
    turf.blade(x,2.91,z,.21*cos(t),h,.21*sin(t),-.09*sin(t),.038,.09*cos(t),choose(leaves));
    if(i%2===0)blossom(x,2.91,z,h+.07,.106);
  }
  for(let i=0;i<53;i++){
    const z=between(-3.56,9.82),h=between(1,4.26)*(.83+.17*cos(1.5*z));
    for(let k=0;k<28;k++){
      const u=k/28,t=u*TAU;
      const y=.12+h*u;
      const axis=z+.21*cos(t);
      const w=axis+between(-.2,.2);
      turf.blade(-10.58,y-.03,axis,0,h/26+.054,.21*(cos(t+TAU/28)-cos(t)),.009,0,.029,leaves[1]);
      turf.blade(-10.59,y,axis,-.02,.05,w-axis,.026,.018,.02,leaves[0]);
      turf.blade(-10.59,y,w,-.12,between(-.19,.29),.235*sin(t*7),-.085,.07,.084,choose(leaves));
      if(k%9===0)blossom(-10.78,y,w,.17,.132);
    }
  }
  turf.finish('Leaves',posies);
  flowers.finish('Blooms',posies);
  for(const [x,y,z] of sprays) {
    const shade=.69+smooth(5,18,y)*.4;
    for(let j=0;j<5;j++){
      const t=between(0,TAU),l=between(.17,.38),w=between(.055,.098);
      canopy.blade(x,y,z,cos(t)*l,between(-.22,.25),sin(t)*l,-sin(t)*w,between(-.06,.06),cos(t)*w,choose(leaves),shade);
    }
  }
  const crown=canopy.finish('Lakeside ash',group,true);
  const stoneGeo=new T.DodecahedronGeometry(1,1);
  const rocks=new T.InstancedMesh(stoneGeo,new T.MeshStandardMaterial({roughness:.96,flatShading:true}),630);
  const tmp=new T.Object3D();
  let count=0;
  for(let i=0;i<18000 && count<630;i++) {
    const x=between(-25,35),z=between(-14,52),y=terrain(x,z);
    if(y> -1.67 || y< -2.9 || pathDistance(x,z)<1)continue;
    const r=between(.14,.74);
    tmp.position.set(x,y,z);tmp.rotation.set(random(),random()*TAU,random());
    tmp.scale.set(r*1.5,r*.65,r);tmp.updateMatrix();rocks.setMatrixAt(count,tmp.matrix);
    rocks.setColorAt(count++,new T.Color(0x827d6d).multiplyScalar(between(.48,1.3)));
  }
  rocks.count=count;rocks.receiveShadow=true;group.add(rocks);
  // Low foothills wrap behind the water and remain visible from the back.
  const ranges=new T.Group(); group.add(ranges);
  const ridges=[];
  for(let k=0;k<4;k++) {
    const geo=new T.PlaneGeometry(1,1,480,14);
    const pos=geo.attributes.position, tones=[];
    for(let j=0;j<=14;j++) for(let i=0;i<=480;i++) {
      const t=TAU*i/480,p=j/14,phase=k*23;
      const ridge= .65+.24*sin(7*t+phase)+.134*sin(16*t+2*phase)+.11*cos(31*t+phase)+.053*sin(83*t+phase);
      const rad=94+k*46+32*p+sin(t*9+phase)*12;
      const elev=-3+Math.pow(p,.77)*(5+k*10.2)*(ridge+between(-.03,.03));
      pos.setXYZ(j*481+i,cos(t)*rad,elev,sin(t)*rad);
      const shade=.84+.15*p+.064*sin(39*t+phase+p*2)+.036*sin(103*t+phase+p*4)+.015*cos(t*147)+between(-.024,.024);
      tones.push(shade,shade,shade);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(tones,3));
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    ranges.add(mesh);ridges.push(mesh);
  }
  const woods=new Batch();
  const firs=palette([0x315849,0x3b634f,0x476e48,0x637e52]);
  for(let j=0;j<3100;j++){
    const t=TAU*random(), r=93+12*sin(t*9)+between(0,22);
    const x=r*cos(t),z=r*sin(t),h=between(2.6,7.6)*(.82+.33*sin(t*14));
    const c=choose(firs);
    for(let k=0;k<9;k++){
      const a=k*2.4, l=h*(.189-k*.013);
      woods.blade(x,-2.82+h*.086*k,z,0,h*(.62-k*.033),0,l*cos(a),-l*.89,l*sin(a),c);
    }
  }
  woods.finish('Fir woods',ranges);
  const skyMaps=[daySky,duskSky].map(src=>{
    const tex=new T.TextureLoader().load(src);
    tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;return tex;
  });
  const sky=new T.Mesh(new T.SphereGeometry(420,64,32),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms:{dome:{value:skyMaps[0]}},
    vertexShader:`varying vec3 v;void main(){ v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 v; uniform sampler2D dome;
    void main(){vec3 d=normalize(v);vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5,.53+.47*asin(max(d.y,0.))/1.570796);
    gl_FragColor=texture2D(dome,uv);
    #include <colorspace_fragment>
    }`
  }));
  sky.renderOrder=-100;
  group.add(sky);
  const lake=new T.Mesh(new T.PlaneGeometry(780,780).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:{dome:{value:skyMaps[0]}, deep:{value:new T.Color()}, clock:{value:0}},
    vertexShader:`varying vec3 point;void main(){ point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.); }`,
    fragmentShader:`varying vec3 point;
    uniform sampler2D dome; uniform vec3 deep;uniform float clock;
    float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
    float noise(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);p=floor(p);
    return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),mix(hash(p+vec2(0.,1.)),hash(p+1.),f.x),f.y);}
    void main(){
      vec3 v=normalize(cameraPosition-point);vec2 p=point.xz;
      float ripple=noise(p*vec2(1.2,8.)+clock*.17)+noise(p*vec2(2.1,13.)-clock*.22)*.55-.78;
      vec3 ray=reflect(-v,normalize(vec3(.034*ripple,1.,ripple*.071)));
      vec2 uv=vec2(atan(ray.x,-ray.z)/6.2831853+.5,.511+asin(max(ray.y,0.))/3.14159);
      vec3 sky=texture2D(dome,uv).rgb;
      float fresnel=.17+.46*pow(1.-abs(v.y),4.);
      float forest=(.24+.1*sin(atan(ray.x,ray.z)*17.)+.08*ripple)*(1.-smoothstep(.0,.11,ray.y));
      sky=mix(sky,deep*.54,forest);
      vec3 color=mix(deep*(1.+.17*ripple),sky,fresnel);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  }));
  lake.position.y=-2.48;group.add(lake);
  return {
    crown,posies,border,
    light(evening) {
      const texture=skyMaps[evening?1:0];
      sky.material.uniforms.dome.value=lake.material.uniforms.dome.value=texture;
      lake.material.uniforms.deep.value.set(evening?0x29304d:0x397779);
      const colors=evening?[0x302e48,0x474663,0x5f5a7a,0x837394]:[0x738766,0x829e99,0x99b1b7,0xb4c6cf];
      ridges.forEach((r,i)=>r.material.color.set(colors[i]));
    },
    update(camera,elapsed) {
      sky.position.copy(camera.position);
      lake.material.uniforms.clock.value=elapsed;
    }
  };
}
