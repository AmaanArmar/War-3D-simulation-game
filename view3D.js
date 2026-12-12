// War 3D view: draws the game state (window.SQ.G) as a see-through cube.

import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const SQ=window.SQ,$=SQ.$,SR=SQ.SR,N=SQ.N,M=SQ.MS,C=(M-1)/2,LH=0.8;
const COL={red:0xe5484d,yellow:0xf5b800,blue:0x2f7df6,green:0x2fb56a};
let use3d=true;const vis={air:true,surf:true,depth:true};

const host=document.createElement('div');host.id='v3';$('g').after(host);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
host.appendChild(renderer.domElement);
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,1,.1,100);
cam.position.set(0,9,12.5);
const orbit=new OrbitControls(cam,renderer.domElement);
orbit.target.set(0,1,0);orbit.enableDamping=true;orbit.minDistance=5;orbit.maxDistance=32;
scene.add(new THREE.AmbientLight(0xffffff,.85));
const sun=new THREE.DirectionalLight(0xffffff,.8);sun.position.set(6,12,8);scene.add(sun);

const lm=(c,o=1)=>new THREE.MeshLambertMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o>=1});
const mesh=(geo,c,o=1)=>new THREE.Mesh(geo,lm(c,o));
const P=(r,c,y=0)=>new THREE.Vector3(c-C,y,r-C);

// static cube: air volume above, water volume below, grid on the surface
const waterBox=new THREE.Mesh(new THREE.BoxGeometry(M,3.2,M),new THREE.MeshLambertMaterial({color:0x3b8fd6,transparent:true,opacity:.25,depthWrite:false}));
waterBox.position.y=-1.6;
const airBox=new THREE.Mesh(new THREE.BoxGeometry(M,6.4,M),new THREE.MeshBasicMaterial({color:0xcfe8ff,transparent:true,opacity:.06,depthWrite:false}));
airBox.position.y=3.2;
for(const m of [waterBox,airBox])m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.7})));
const grid=new THREE.GridHelper(M,M,0xffffff,0xffffff);grid.material.transparent=true;grid.material.opacity=.35;
scene.add(waterBox,airBox,grid);
const dyn=new THREE.Group();scene.add(dyn);

function grp(cell,layer,pos){const g=new THREE.Group();g.userData={cell,layer};if(pos)g.position.copy(pos);return g}
function label(text,pos,sc=1){
 const cv=document.createElement('canvas');cv.width=160;cv.height=64;const g=cv.getContext('2d');
 g.font='bold 34px system-ui';g.textAlign='center';g.lineWidth=7;g.strokeStyle='#123';g.strokeText(text,80,44);g.fillStyle='#fff';g.fillText(text,80,44);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthTest:false}));
 s.scale.set(1.25*sc,.5*sc,1);s.position.copy(pos);s.renderOrder=10;dyn.add(s);
}
function guide(g,y){ // thin line from a unit down/up to the surface
 const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(0,-y,0)]),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.45}));
 g.add(l);
}
function dot(g,y){const s=mesh(new THREE.SphereGeometry(.07,8,8),0x3ddc84);s.position.set(.3,y,-.3);g.add(s)}
function tankMesh(col){
 const g=new THREE.Group();
 g.add(mesh(new THREE.BoxGeometry(.42,.12,.3),col));
 const t=mesh(new THREE.CylinderGeometry(.09,.09,.08,10),col);t.position.y=.1;g.add(t);
 const b=mesh(new THREE.CylinderGeometry(.025,.025,.3,6),0x222222);b.rotation.z=Math.PI/2;b.position.set(.2,.1,0);g.add(b);
 return g;
}
function planeMesh(t,col){
 const g=new THREE.Group(),s=t=='bomb'?1.25:t=='fight'?1:.9;
 const body=mesh(new THREE.ConeGeometry(.07*s,.5*s,8),col);body.rotation.x=Math.PI/2;
 const wing=mesh(new THREE.BoxGeometry(.55*s,.02,.14*s),col);wing.position.z=-.04*s;
 const tail=mesh(new THREE.BoxGeometry(.22*s,.02,.08*s),col);tail.position.z=-.2*s;
 g.add(body,wing,tail);return g;
}
function shipMesh(col){
 const g=new THREE.Group();
 g.add(mesh(new THREE.BoxGeometry(.8,.14,.26),col));
 const br=mesh(new THREE.BoxGeometry(.18,.14,.16),0xdddddd);br.position.set(-.1,.14,0);g.add(br);
 const gun=mesh(new THREE.CylinderGeometry(.025,.025,.3,6),0x222222);gun.rotation.z=Math.PI/2;gun.position.set(.22,.12,0);g.add(gun);
 return g;
}
function subMesh(col){
 const g=new THREE.Group();
 const h=mesh(new THREE.CapsuleGeometry(.1,.5,4,10),col,.88);h.rotation.z=Math.PI/2;g.add(h);
 const tw=mesh(new THREE.BoxGeometry(.12,.1,.08),col,.88);tw.position.y=.12;g.add(tw);
 return g;
}
function buildingMesh(k){
 if(k=='tank'){const m=mesh(new THREE.BoxGeometry(.4,.18,.4),0x555566);m.position.y=.09;return m}
 if(k=='bunker'){const m=mesh(new THREE.SphereGeometry(.22,12,8,0,Math.PI*2,0,Math.PI/2),0x777777);return m}
 if(k=='air'){const m=mesh(new THREE.BoxGeometry(.8,.04,.28),0x222222);m.position.y=.02;return m}
 const g=new THREE.Group();const a=mesh(new THREE.BoxGeometry(.3,.18,.3),0x1d4f8a);a.position.y=.09;
 const b=mesh(new THREE.CylinderGeometry(.04,.04,.34,6),0xdddddd);b.position.y=.3;g.add(a,b);return g;
}
function hl(cell,y,col,op=.35){
 const m=new THREE.Mesh(new THREE.PlaneGeometry(.92,.92),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false,side:THREE.DoubleSide}));
 m.rotation.x=-Math.PI/2;m.position.copy(P(cell[0],cell[1],y+.02));
 m.userData={cell,layer:y>.1?'air':y<-.1?'depth':'surf'};dyn.add(m);
}
function unitY(u,k){return k=='air'?u.z*LH:k=='sub'?-u.d*LH:0}

function build(){
 const G=SQ.G;
 dyn.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose()}});
 dyn.clear();
 waterBox.visible=vis.depth;airBox.visible=vis.air;grid.visible=vis.surf;
 if(vis.surf){
  for(let r=0;r<N;r++)for(let c=0;c<N;c++){
   const b=G.b[r][c];if(!b)continue;
   const sr=r+SR,sc=c+SR,col=b.o<0?0xe4e4ea:COL[G.pl[b.o]],idle=b.t==0&&!b.cap&&b.o>=0;
   const g=grp([sr,sc],'surf',P(sr,sc,0));
   const tile=mesh(new THREE.BoxGeometry(.96,.5,.96),col,idle?.45:.7);tile.position.y=-.25;g.add(tile);
   const n=b.t<1?0:b.t<5?1:b.t<10?2:b.t<20?3:4,off=[[0,0],[-.18,0],[.18,0],[0,.18]];
   for(let i=0;i<n;i++){const p=mesh(new THREE.CapsuleGeometry(.06,.14,3,8),0x4e5d3a);p.position.set(...[(n==1?0:off[i%4][0]),.13,(n==1?0:off[i%4][1])]);g.add(p)}
   if(b.cap){const k=mesh(new THREE.BoxGeometry(.5,.5,.5),0x3b3b44);k.position.y=.25;g.add(k);
    for(const [x,z] of [[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]]){const t=mesh(new THREE.CylinderGeometry(.08,.08,.65,8),0x5a5a66);t.position.set(x,.32,z);g.add(t)}}
   if(b.bld){const bm=buildingMesh(b.bld);bm.position.x+=-.28;bm.position.z+=-.28;g.add(bm)}
   if(b.tk){const t=tankMesh(COL[G.pl[b.o]]);t.position.set(.22,.1,.22);g.add(t)}
   dyn.add(g);
   label(`${b.t} ♥${b.hp}`,P(sr,sc,.85),.9);
  }
  for(const u of G.u)if(u.t=='ship'){
   const g=grp([u.r,u.c],'surf',P(u.r,u.c,.1));g.add(shipMesh(COL[G.pl[u.o]]));
   if(u.o==G.p&&(u.m>0||u.a>0))dot(g,.3);dyn.add(g);label(`♥${u.hp}`,P(u.r,u.c,.7),.7);
  }
 }
 if(vis.depth)for(const u of G.u)if(u.t=='sub'){
  const y=-u.d*LH,g=grp([u.r,u.c],'depth',P(u.r,u.c,y));g.add(subMesh(COL[G.pl[u.o]]));guide(g,y);
  if(u.o==G.p&&(u.m>0||u.a>0))dot(g,.3);dyn.add(g);label(`d${u.d} ♥${u.hp}`,P(u.r,u.c,y+.4),.7);
 }
 if(vis.air)for(const p of G.air){
  const y=p.z*LH,g=grp([p.r,p.c],'air',P(p.r,p.c,y));g.add(planeMesh(p.t,COL[G.pl[p.o]]));guide(g,y);
  if(p.o==G.p&&(p.m>0||p.a>0))dot(g,.3);dyn.add(g);label(`z${p.z} ♥${p.hp}`,P(p.r,p.c,y+.4),.7);
 }
 // highlights for the current mode
 if(G.ph=='war'&&!SQ.isAI()){
  if(G.mode=='air'&&G.as){const [Mv,A]=SQ.airOpts(0),az=Math.max(1,Math.min(SQ.AT[G.as.t].max,G.az||G.as.z));
   Mv.forEach((v,k)=>hl(k.split(',').map(Number),az*LH,0xffffff));
   A.forEach(k=>{if(k[0]=='L'){const [,r,c]=k.split(',').map(Number);hl([r+SR,c+SR],0,0xff3b3b,.45)}else{const q=k.split(',').map(Number);
    const hit=[...G.air.filter(x=>x.o!=G.p&&x.r==q[0]&&x.c==q[1]).map(x=>x.z*LH),...G.u.filter(x=>x.o!=G.p&&x.r==q[0]&&x.c==q[1]&&x.t=='ship').map(()=>0)];
    (hit.length?hit:[0]).forEach(y=>hl(q,y,0xff3b3b,.45))}});
   hl([G.as.r,G.as.c],G.as.z*LH,0xffee58,.5);}
  if(G.mode=='nav'&&G.ns){const u=G.ns,[Mv,A]=SQ.navOpts(0),y=u.t=='sub'?-Math.max(1,Math.min(3,G.dz||u.d))*LH:0;
   Mv.forEach((v,k)=>hl(k.split(',').map(Number),y,0xffffff));
   A.forEach(k=>{if(k[0]=='L'){const [,r,c]=k.split(',').map(Number);hl([r+SR,c+SR],0,0xff3b3b,.45)}else{const q=k.split(',').map(Number);
    const hit=G.u.filter(x=>x.o!=G.p&&x.r==q[0]&&x.c==q[1]).map(x=>unitY(x,x.t));(hit.length?hit:[0]).forEach(yy=>hl(q,yy,0xff3b3b,.45))}});
   hl([u.r,u.c],unitY(u,u.t),0xffee58,.5);}
  if(G.mode=='tnk'&&G.ts){const [Mv,A]=SQ.tankOpts(0);
   Mv.forEach((v,k)=>{const q=k.split(',').map(Number);hl([q[0]+SR,q[1]+SR],0,0xffffff)});
   A.forEach(k=>{const q=k.split(',').map(Number);hl([q[0]+SR,q[1]+SR],0,0xff3b3b,.45)});
   hl([G.ts[0]+SR,G.ts[1]+SR],0,0xffee58,.5);}
  if(G.mode=='mov'&&G.sel){const [r,c]=G.sel;hl([r+SR,c+SR],0,0xffee58,.5);
   [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([a,e])=>a>=0&&e>=0&&a<N&&e<N).forEach(([a,e])=>hl([a+SR,e+SR],0,0xffffff,.3))}
 }
 // arrows for troop moves
 if(vis.surf){
  const list=[...(G.arr||[])];if(G.plan)list.push({f:G.plan.f,t:G.plan.t,col:G.pl[G.p]});
  for(const a of list){
   const f=P(a.f[0]+SR,a.f[1]+SR,.7),t=P(a.t[0]+SR,a.t[1]+SR,.7),d=t.clone().sub(f),len=d.length();if(!len)continue;
   dyn.add(new THREE.ArrowHelper(d.normalize(),f,len*.8,COL[a.col],.3,.22));
  }
 }
 // hide layers the player switched off (pickables are removed too)
}

function pick(ev){
 const rc=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
 ray.setFromCamera(new THREE.Vector2((ev.clientX-rc.left)/rc.width*2-1,-((ev.clientY-rc.top)/rc.height)*2+1),cam);
 for(const h of ray.intersectObjects(dyn.children,true)){
  let o=h.object;while(o&&!(o.userData&&o.userData.cell))o=o.parent;
  if(o&&o.userData.cell)return o.userData.cell;
 }
 const pt=new THREE.Vector3();
 if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),pt)){
  const c=Math.round(pt.x+C),r=Math.round(pt.z+C);if(r>=0&&c>=0&&r<M&&c<M)return [r,c];
 }
 return null;
}
function tap(cell){
 const G=SQ.G;if(!cell||!G||G.ph!='war'||SQ.isAI())return;const [r,c]=cell;
 if(G.mode=='air')SQ.airClick(r,c);
 else if(G.mode=='nav')SQ.navClick(r,c);
 else if(SQ.isLand(r,c))SQ.boxClick(r-SR,c-SR);
 else SQ.waterClick(r,c);
}
let down=null;
renderer.domElement.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:Date.now()}});
renderer.domElement.addEventListener('pointerup',e=>{
 if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<6&&Date.now()-down.t<500)tap(pick(e));
 down=null;
});

// toolbar
const bar=document.createElement('div');bar.id='vbar';host.appendChild(bar);
function mk(text,fn,on){const b=document.createElement('button');b.textContent=text;if(on)b.className='on';b.onclick=()=>fn(b);bar.appendChild(b)}
for(const [k,t] of [['air','Air'],['surf','Surface'],['depth','Depth']])mk(t,b=>{vis[k]=!vis[k];b.classList.toggle('on',vis[k]);build()},true);
mk('Reset view',()=>{cam.position.set(0,9,12.5);orbit.target.set(0,1,0)});
const tg=document.createElement('button');tg.id='tg';document.body.appendChild(tg);
tg.onclick=()=>{use3d=!use3d;show()};

function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
function show(){
 const G=SQ.G,war=G&&(G.ph=='war'||G.ph=='over'),on=use3d&&war;
 $('g').style.display=on?'none':'';host.style.display=on?'block':'none';
 tg.style.display=war?'block':'none';tg.textContent=use3d?'2D view':'3D view';
 if(on){$('side').style.display='none';resize();build()}
}
window.onSquaresRender=()=>{show()};
window.addEventListener('resize',resize);
(function loop(){requestAnimationFrame(loop);if(host.style.display==='block'){orbit.update();renderer.render(scene,cam)}})();
 
