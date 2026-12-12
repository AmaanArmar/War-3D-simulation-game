// War-3D-simulation-game: rules, economy, AI and the 2D board/panels.
const $=id=>document.getElementById(id);
const C=['red','yellow','blue','green'],NM={red:'Red',yellow:'Yellow',blue:'Blue',green:'Green'},N=5;
let np=2,cols=[...C],G;
function setupUI(){
 setupMode();
 $('cnt').innerHTML=[2,3,4].map(n=>`<button class="${n==np?'on':''}" data-n="${n}">${n}</button>`).join('');
 $('chips').innerHTML=cols.slice(0,np).map((c,i)=>`<button class="chip ${c}" data-i="${i}" style="background:var(--${c})">${i==1&&mode!='friend'?(mode=='easy'?'Computer':'Claude'):'Player '+(i+1)}: ${NM[c]}</button>`).join('');
}
$('cnt').onclick=e=>{const n=e.target.dataset.n;if(n){np=+n;setupUI()}};
$('chips').onclick=e=>{if(e.target.dataset.i==null)return;const i=+e.target.dataset.i;
 const nx=C[(C.indexOf(cols[i])+1)%4],j=cols.indexOf(nx);[cols[i],cols[j]]=[cols[j],cols[i]];setupUI()};
$('start').onclick=()=>{
 if(mode!='friend')np=2;G={ai:mode=='friend'?null:mode,pts:[],coins:[4,4,4,4],u:[],ns:null,lay:'ship',air:[],as:null,az:1,dz:0,arr:[],plan:null,send:1,bt:'tank',pl:cols.slice(0,np),h:Array.from({length:N+1},()=>Array(N).fill(-1)),v:Array.from({length:N},()=>Array(N+1).fill(-1)),
 b:Array.from({length:N},()=>Array(N).fill(null)),ph:'draw',p:0,mode:'dep',amt:'all',sel:null,pool:0,list:[],ci:0,win:-1};
 $('setup').style.display='none';render();
};
const full=(r,c)=>G.h[r][c]>=0&&G.h[r+1][c]>=0&&G.v[r][c]>=0&&G.v[r][c+1]>=0;
function claim(r,c){
 if(r<0||c<0||r>=N||c>=N||G.b[r][c]||!full(r,c))return 0;
 G.b[r][c]={o:G.p,hp:6,t:1,mv:0,cap:0};return 1;
}
const owned=i=>G.b.flat().filter(x=>x&&x.o==i);
const hasCap=i=>owned(i).some(x=>x.cap);
function edge(t,r,c){
 if(G.ph!='draw')return;
 const a=t=='h'?G.h:G.v;if(a[r][c]>=0)return;a[r][c]=G.p;
 let got=t=='h'?claim(r-1,c)+claim(r,c):claim(r,c-1)+claim(r,c);
 if(G.b.flat().every(x=>x)){
  G.list=G.pl.map((_,i)=>i).filter(i=>owned(i).length);G.ci=0;G.p=G.list[0];
  if(G.list.length<2){G.ph='over';G.win=G.p}else G.ph='cap';
 }else if(!got)G.p=(G.p+1)%np;
 render();
}
function startTurn(){
 G.pool=(G.pts[G.p]||0)+income(G.p);G.sel=null;G.ts=null;G.ns=null;G.arr=[];G.plan=null;G.mode='dep';G.u=G.u.filter(v=>hasCap(v.o));G.u.forEach(v=>{if(v.o==G.p){v.m=UT[v.t].m;v.a=1}});G.air=G.air.filter(v=>hasCap(v.o));G.air.forEach(v=>{if(v.o==G.p){v.m=AT[v.t].m;v.a=1;v.cd=Math.max(0,v.cd-1)}});G.as=null;
 G.coins[G.p]+=2+owned(G.p).reduce((q,x)=>q+(x.bld=='tank'?1:x.bld=='air'||x.bld=='port'?2:0),0);owned(G.p).forEach(x=>{if(x.tk){x.tk.m=TK.m;x.tk.a=1}});
 owned(G.p).forEach(x=>x.mv=x.t);
}
function nextAlive(){let p=G.p;do{p=(p+1)%np}while(!hasCap(p));return p}
