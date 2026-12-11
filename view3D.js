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
