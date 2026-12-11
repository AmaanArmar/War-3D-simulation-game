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
function boxClick(r,c){
 const b=G.b[r][c];
 if(G.ph=='cap'){
  if(b.o!=G.p)return;b.cap=1;b.hp=20;b.t=3;G.ci++;
  if(G.ci<G.list.length)G.p=G.list[G.ci];else{G.ph='war';G.p=G.list[0];startTurn()}
 }else if(G.ph=='war'){
  if(G.mode=='air')airClick(r+SR,c+SR);
  else if(G.mode=='nav')navClick(r+SR,c+SR);
  else if(G.mode=='tnk')tankClick(r,c,b);
  else if(G.mode=='bld'){
   if(G.bt=='ship'||G.bt=='sub')spawnNaval(b,r,c);
   else if(AT[G.bt])spawnAir(b,r,c);
   else if(G.bt=='unit'){if(b.o==G.p&&b.bld=='tank'&&!b.tk&&G.coins[G.p]>=COST.unit){G.coins[G.p]-=COST.unit;b.tk={hp:TK.hp,m:0,a:0}}}
   else{const cs=COST[G.bt];if(b.o==G.p&&!b.cap&&!b.bld&&G.coins[G.p]>=cs&&(G.bt!='port'||coast(r,c))){G.coins[G.p]-=cs;b.bld=G.bt;if(G.bt=='bunker')b.hp+=8}}}
  else if(b.o==G.p&&G.mode=='dep'){if(G.pool>0){G.pool--;b.t++;b.mv++}}
  else if(G.mode=='mov')troopClick(r,c,b);
 }
 render();
}
function move(f,to){
 const n=G.amt=='all'?f.mv:Math.min(G.amt,f.mv);if(n<=0)return;
 f.t-=n;f.mv-=n;
 if(to.o==G.p){to.t+=n;return}
 if(to.o<0){to.o=G.p;to.t=n;to.mv=0;return}
 let d=n;const t0=to.t,bk=to.bld=='bunker';const ab=Math.min(bk?to.t*2:to.t,d);to.t-=bk?Math.ceil(ab/2):ab;d-=ab;G.coins[G.p]+=t0-to.t;
 if(d>0&&to.tk){const k=Math.min(d,to.tk.hp);to.tk.hp-=k;d-=k;if(to.tk.hp<=0){to.tk=null;G.coins[G.p]+=5}}
 if(d==0&&to.t==0&&!to.cap&&!to.tk){to.o=-1;to.mv=0;to.bld=null;return}
 to.hp-=d;
 if(to.hp<=0){
  const old=to.o,wasCap=to.cap;G.coins[G.p]+=3+(to.bld?5:0)+(wasCap?10:0);to.bld=null;to.tk=null;to.o=G.p;to.hp=3;to.cap=0;to.t=1;to.mv=0;
  if(wasCap){G.b.flat().forEach(x=>{if(x&&x.o==old){x.o=G.p;x.t=0;x.mv=0;x.cap=0;x.tk=null}});}
  const alive=G.pl.map((_,i)=>i).filter(hasCap);
  if(alive.length==1){G.ph='over';G.win=alive[0]}
 }
 if(!f.mv)G.sel=null;
}
$('g').onclick=e=>{
 if(isAI())return; const k=e.target.closest('[data-k]');if(!k)return;
 const[t,r,c]=k.dataset.k.split(',');
 if(t=='b')boxClick(+r,+c);else if(t=='w')waterClick(+r,+c);else edge(t,+r,+c);
};
$('ctl').onclick=e=>{
 if(isAI())return; const a=e.target.dataset.a;if(!a)return;
 if(a=='dep'||a=='mov'||a=='bld'||a=='tnk'||a=='nav'||a=='air'){G.mode=a;G.sel=null;G.ts=null;G.plan=null;G.ns=null;G.as=null}
 if(a.startsWith('un_')){G.ns=G.u.filter(v=>v.o==G.p&&v.t==G.lay)[+a.slice(3)]||null;G.dz=G.ns?G.ns.d||0:0}
 if(a=='dz_up'&&G.ns&&G.ns.t=='sub')G.dz=Math.max(1,(G.dz||G.ns.d)-1);
 if(a=='dz_dn'&&G.ns&&G.ns.t=='sub')G.dz=Math.min(3,(G.dz||G.ns.d)+1);
 if(a.startsWith('pl_')){G.as=G.air.filter(v=>v.o==G.p)[+a.slice(3)]||null;if(G.as)G.az=G.as.z}
 if(a=='az_up'&&G.as)G.az=Math.min(AT[G.as.t].max,(G.az||G.as.z)+1);
 if(a=='az_dn'&&G.as)G.az=Math.max(1,(G.az||G.as.z)-1);
 if(a=='ab'&&G.as&&!G.as.cd){G.as.m+=AT[G.as.t].m;G.as.cd=4}
 if(a=='bomb'&&G.as)airBomb();
 if(a.startsWith('ly_')){G.lay=a.slice(3);G.ns=null}
 if(a.startsWith('bt_'))G.bt=a.slice(3);
 if(a=='cancel'){G.sel=null;G.plan=null}
 if(a=='max'&&G.plan)G.send=G.b[G.plan.f[0]][G.plan.f[1]].mv;
 if(a=='send'&&G.plan){
  const f=G.b[G.plan.f[0]][G.plan.f[1]],t=G.b[G.plan.t[0]][G.plan.t[1]],n=Math.min(G.send,f.mv);
  if(n>0){G.amt=n;move(f,t);G.arr.push({f:G.plan.f,t:G.plan.t,n,col:G.pl[G.p]})}
  G.plan=null;if(f.mv<=0||f.o!=G.p)G.sel=null;
 }
 if(a=='end')endTurn();
 if(a=='again'){$('setup').style.display='flex';setupUI();return}
 render();
};
$('ctl').oninput=e=>{if(e.target.id=='rg'){G.send=+e.target.value;$('sv').textContent=G.send}};
const dot=i=>`<b style="color:var(--${G.pl[i]})">●</b> ${NM[G.pl[i]]}${G.ai&&i==1?(G.ai=='easy'?' (Computer)':' (Claude)'):''}`;
function render(){
 const W=N*100+80,O=40;let s='';const [tr,ta]=tankOpts(0);
 if(G.ph=='war'&&G.mode=='mov'&&G.sel&&!isAI())nb(G.sel[0],G.sel[1]).forEach(([a,d])=>tr.set(a+','+d,1));
 if(G.ph=='war'&&G.mode=='bld'&&NEED[G.bt]&&!isAI())for(let r=0;r<N;r++)for(let c=0;c<N;c++){const b=G.b[r][c];if(b&&b.o==G.p&&b.bld==NEED[G.bt])tr.set(r+','+c,1)}
 if(G.ph=='war'&&G.mode=='bld'&&G.bt=='port'&&!isAI())for(let r=0;r<N;r++)for(let c=0;c<N;c++){const b=G.b[r][c];if(b&&b.o==G.p&&!b.cap&&!b.bld&&coast(r,c))tr.set(r+','+c,1)}
 for(let r=0;r<N;r++)for(let c=0;c<N;c++){
  const b=G.b[r][c];if(!b)continue;const col=b.o<0?'neu':G.pl[b.o],x=O+c*100+4,y=O+r*100+4;
  const sel=G.sel&&G.sel[0]==r&&G.sel[1]==c;
  s+=`<rect data-k="b,${r},${c}" x="${x}" y="${y}" width="92" height="92" rx="8" style="fill:var(--${col})" fill-opacity="${G.ph=='draw'?.75:(b.t==0&&!b.cap&&b.o>=0?.5:.88)}" ${sel?'stroke="var(--fg)" stroke-width="5"':''}/>`;
  if(G.ph!='draw'){
   const tc=col=='yellow'?'#111':col=='neu'?'#555':'#fff';
   let pd=0;if(G.ph=='war'&&G.mode=='mov'&&b.o!=G.p&&!isAI())pd=nb(r,c).reduce((q,[a,d])=>{const f=G.b[a][d];return q+(f&&f.o==G.p?f.mv:0)},0);
   s+=drawBox(b,x,y,tc,pd);
   const kk=r+','+c;
   if(G.ts&&G.mode=='tnk'&&G.ts[0]==r&&G.ts[1]==c)s+=`<rect x="${x}" y="${y}" width="92" height="92" rx="8" fill="none" stroke="var(--fg)" stroke-width="5" pointer-events="none"/>`;
   if(tr.has(kk))s+=`<rect x="${x}" y="${y}" width="92" height="92" rx="8" fill="none" stroke="var(--fg)" stroke-width="3" stroke-dasharray="6 4" pointer-events="none"/>`;
   if(ta.has(kk))s+=`<rect x="${x}" y="${y}" width="92" height="92" rx="8" fill="none" stroke="#ff3b3b" stroke-width="4" stroke-dasharray="6 4" pointer-events="none"/><text x="${x+46}" y="${y+60}" text-anchor="middle" font-size="18" font-weight="700" fill="#ff3b3b" pointer-events="none">⚔${TK.dmg}</text>`;
  }
 }
 const X=i=>O+i*100;
 for(let r=0;r<=N;r++)for(let c=0;c<N;c++){
  const o=G.h[r][c];
  s+=o>=0?`<line x1="${X(c)}" y1="${X(r)}" x2="${X(c+1)}" y2="${X(r)}" style="stroke:var(--${G.pl[o]})" stroke-width="5" stroke-linecap="round" pointer-events="none"/>`
  :`<line x1="${X(c)}" y1="${X(r)}" x2="${X(c+1)}" y2="${X(r)}" style="stroke:var(--line)" stroke-width="1"/>${G.ph=='draw'?`<line data-k="h,${r},${c}" x1="${X(c)+14}" y1="${X(r)}" x2="${X(c+1)-14}" y2="${X(r)}" stroke="transparent" stroke-width="60" stroke-linecap="round"/>`:''}`;
 }
 for(let r=0;r<N;r++)for(let c=0;c<=N;c++){
  const o=G.v[r][c];
  s+=o>=0?`<line x1="${X(c)}" y1="${X(r)}" x2="${X(c)}" y2="${X(r+1)}" style="stroke:var(--${G.pl[o]})" stroke-width="5" stroke-linecap="round" pointer-events="none"/>`
  :`<line x1="${X(c)}" y1="${X(r)}" x2="${X(c)}" y2="${X(r+1)}" style="stroke:var(--line)" stroke-width="1"/>${G.ph=='draw'?`<line data-k="v,${r},${c}" x1="${X(c)}" y1="${X(r)+14}" x2="${X(c)}" y2="${X(r+1)-14}" stroke="transparent" stroke-width="60" stroke-linecap="round"/>`:''}`;
 }
 for(let r=0;r<=N;r++)for(let c=0;c<=N;c++)s+=`<circle cx="${X(c)}" cy="${X(r)}" r="10" style="fill:var(--dot)" pointer-events="none"/>`;
 s+=navLayer();
 s+=airLayer();
 s+=arrows();
 $('g').setAttribute('viewBox','0 0 900 900');$('g').innerHTML=`<g transform="translate(160,160)">${sea()}${s}</g>`;
 let bar='',ctl='';
 const sc=G.pl.map((_,i)=>`${dot(i)} ${owned(i).length}`).join(' &nbsp; ');
 if(G.ph=='draw')bar=`${dot(G.p)} — connect two dots<br><small>${sc}</small>`;
 else if(G.ph=='cap')bar=`${dot(G.p)} — tap one of your squares to make it your capital`;
 else if(G.ph=='war'){
  bar=`${dot(G.p)}<br><small>Points <b>${G.pool}</b> · Coins <b>${G.coins[G.p]}</b> · +${income(G.p)} pts/turn</small>`;ctl=warCtl();
 }else{bar=`<b>${dot(G.win)} wins!</b>`;ctl=`<button data-a="again">Play again</button>`}
 if(G.think)bar+='<br><small>Claude is thinking…</small>';
 sideView();$('bar').innerHTML=bar;$('ctl').innerHTML=ctl;
 if(isAI()&&!G.busy){G.busy=1;setTimeout(aiStep,600)}
 if(window.onSquaresRender)window.onSquaresRender();
}

let mode='friend';
const isAI=()=>G&&G.ai&&G.p==1&&G.ph!='over';
function setupMode(){
 $('mode').innerHTML=[['friend','Friend (same phone)'],['easy','vs Computer · Easy'],['claude','vs Claude · Hard']].map(([m,l])=>`<button class="${m==mode?'on':''}" data-m="${m}">${l}</button>`).join('');
 if(mode!='friend')np=2;$('cwrap').style.display=mode=='friend'?'':'none';
}
$('mode').onclick=e=>{const m=e.target.dataset.m;if(m){mode=m;setupUI()}};
const cnt=(r,c)=>[G.h[r][c],G.h[r+1][c],G.v[r][c],G.v[r][c+1]].filter(x=>x>=0).length;
const nb=(r,c)=>[[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([a,b])=>a>=0&&b>=0&&a<N&&b<N);
const rnd=a=>a[Math.floor(Math.random()*a.length)];
async function aiStep(){const ka=G.amt;
 try{
  if(G.ph=='draw')aiDraw(G.ai=='claude');
  else if(G.ph=='cap')aiCap();
  else if(G.ph=='war'){if(!(G.ai=='claude'&&await claudeWar()))easyWar()}
 }catch(e){console.error(e);G.think=0}
 G.amt=ka;G.busy=0;render();
}
function aiDraw(hard){
 const L=[];
 for(let r=0;r<=N;r++)for(let c=0;c<N;c++)if(G.h[r][c]<0)L.push(['h',r,c]);
 for(let r=0;r<N;r++)for(let c=0;c<=N;c++)if(G.v[r][c]<0)L.push(['v',r,c]);
 const bx=([t,r,c])=>(t=='h'?[[r-1,c],[r,c]]:[[r,c-1],[r,c]]).filter(([a,b])=>a>=0&&b>=0&&a<N&&b<N);
 const take=L.filter(e=>bx(e).some(([a,b])=>cnt(a,b)==3));
 const safe=L.filter(e=>bx(e).every(([a,b])=>cnt(a,b)<2));
 let pick;
 if(take.length&&(hard||Math.random()<.6))pick=rnd(take);
 else if(safe.length)pick=rnd(safe);
 else if(hard){const sc=e=>bx(e).filter(([a,b])=>cnt(a,b)==2).length;const m=Math.min(...L.map(sc));pick=rnd(L.filter(e=>sc(e)==m))}
 else pick=rnd(L);
 edge(...pick);
}
function aiCap(){
 const mine=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(G.b[r][c]&&G.b[r][c].o==G.p)mine.push([r,c]);
 const sc=([r,c])=>nb(r,c).filter(([a,b])=>G.b[a][b]&&G.b[a][b].o==G.p).length;
 const m=Math.max(...mine.map(sc));const [r,c]=rnd(mine.filter(x=>sc(x)==m));boxClick(r,c);
}
const income=i=>{const o=owned(i);return o.filter(x=>x.t>0).length+Math.floor(o.reduce((q,x)=>q+x.t,0)/4)+o.filter(x=>x.bld=='bunker').length*2};
function endTurn(){G.pts[G.p]=G.pool;G.p=nextAlive();startTurn()}
function endAI(){G.sel=null;if(G.ph=='war'){aiNavy(G.p);G.ns=null;aiAir(G.p);G.as=null;endTurn()}}
function easyWar(){
 const me=G.p,B=G.b;
 const mine=()=>{const a=[];for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(B[r][c]&&B[r][c].o==me)a.push([r,c,B[r][c]]);return a};
 const en=(a,d)=>B[a][d]&&B[a][d].o!=me;
 const border=mine().filter(([r,c])=>nb(r,c).some(([a,d])=>en(a,d)));
 while(G.pool>0){const t=rnd(border.length?border:mine());t[2].t++;t[2].mv++;G.pool--}
 if(G.coins[me]>=COST.tank&&Math.random()<.5){const c=mine().filter(x=>!x[2].cap&&!x[2].bld);if(c.length){rnd(c)[2].bld='tank';G.coins[me]-=COST.tank}}
 for(const [,,b] of mine())if(b.bld=='tank'&&!b.tk&&G.coins[me]>=COST.unit){G.coins[me]-=COST.unit;b.tk={hp:TK.hp,m:0,a:0}}
 G.amt='all';
 const foes=[];for(let a=0;a<N;a++)for(let d=0;d<N;d++)if(en(a,d))foes.push([a,d]);
 const dist=(r,c)=>Math.min(...foes.map(([a,d])=>Math.abs(a-r)+Math.abs(d-c)));
 for(const [r0,c0] of mine().filter(x=>x[2].tk).map(x=>[x[0],x[1]])){
  G.ts=[r0,c0];
  for(let i=0;i<4&&G.ph=='war';i++){
   const f=B[G.ts[0]][G.ts[1]];if(!f.tk)break;
   const [R,A]=tankOpts(1);
   if(A.size){const q=[...A][0].split(',').map(Number);tankClick(q[0],q[1],B[q[0]][q[1]]);continue}
   let best=null,bd=dist(G.ts[0],G.ts[1]);
   R.forEach((v,key)=>{const q=key.split(',').map(Number),dd=dist(q[0],q[1]);if(dd<bd){bd=dd;best=q}});
   if(!best)break;tankClick(best[0],best[1],B[best[0]][best[1]]);
  }
 }
 G.ts=null;
 for(const [a,d] of foes){
  if(G.ph!='war')break;const t=B[a][d];if(!t||t.o==me)continue;
  const src=nb(a,d).map(([x,y])=>B[x][y]).filter(f=>f&&f.o==me&&f.mv>0);
  if(src.reduce((q,f)=>q+f.mv,0)>=(t.o<0?1:t.t+t.hp))src.forEach(f=>{if(t.o!=me)move(f,t)});
 }
 for(const [r,c,b] of mine()){
  if(G.ph!='war')break;if(b.o!=me||b.mv<=0)continue;
  const es=nb(r,c).filter(([a,d])=>en(a,d)).sort((x,y)=>B[x[0]][x[1]].t+B[x[0]][x[1]].hp-B[y[0]][y[1]].t-B[y[0]][y[1]].hp);
  if(es.length){const t=B[es[0][0]][es[0][1]];if(b.mv>=2||b.mv>=t.t+t.hp)move(b,t)}
  else{const best=nb(r,c).filter(([a,d])=>B[a][d]&&B[a][d].o==me).sort((x,y)=>dist(...x)-dist(...y))[0];
   if(best&&dist(...best)<dist(r,c))move(b,B[best[0]][best[1]])}
 }
 endAI();
}
async function claudeWar(){
 const s=window.claude?await claude.use('sample'):null;if(!s)return 0;
 G.think=1;render();
 try{
  const grid=G.b.map(row=>row.map(b=>b?`${b.o<0?'N':b.o==G.p?'M':'E'}${b.cap?'K':''}:t${b.t}:m${b.mv}:h${b.hp}${b.tk?':T'+b.tk.hp:''}${b.bld?':'+b.bld:''}`:'-').join(' ')).join('\n');
  const q=`You play a territory war game on a ${N}x${N} grid (rows and cols 0-${N-1}). Cell format: M=mine, E=enemy or N=neutral (moving any soldier in occupies it free), K=capital, t=soldiers, m=soldiers able to move, h=hit points. Moving a cell's movable soldiers to an orthogonally adjacent cell: onto your own cell they join it; onto an enemy cell they attack: defending soldiers die first, then hit points drop, at 0 hp the cell is captured. Capturing the enemy capital wins the game; protect yours. You have ${G.pool} points; each point deploys one soldier onto your own cells first. Attacks from several adjacent cells on one target add up, so combine them. Grid (one row per line):\n${grid}\nYou have ${G.coins[G.p]} coins. You may build on your own non-capital cells without a building: "tank" base (8 coins, +1 coin per turn, makes tanks) or "bunker" (5 coins, +8 hit points, defenders count double, +2 points per turn). A "port" (8 coins, +2 coins per turn) can only be built on cells at the edge of the grid. Capturing a cell destroys its building. A cell tagged Tn holds your/enemy tank with n hit points: a tank moves up to 2 steps over your or neutral cells without a tank, then may attack one adjacent enemy cell for 4 damage once per turn. A tank base without a tank can spawn one for 10 coins. Reply with JSON only: {"deploy":[[row,col,count]],"build":[[row,col,"tank"]],"spawn":[[row,col]],"tanks":[[fromRow,fromCol,toRow,toCol]],"moves":[[fromRow,fromCol,toRow,toCol]]}`;
  const plan=await s.json(q,{cache:false,modelTier:'default'});
  for(const [r,c,n] of plan.deploy||[]){const b=G.b[r]?.[c];if(b&&b.o==G.p){const k=Math.min(n|0,G.pool);if(k>0){b.t+=k;b.mv+=k;G.pool-=k}}}
  if(G.pool>0){const b=G.b.flat().find(x=>x&&x.o==G.p&&x.cap);b.t+=G.pool;b.mv+=G.pool;G.pool=0}
  for(const [r,c,k] of plan.build||[]){const b=G.b[r]?.[c],cost=COST[k];if(b&&b.o==G.p&&!b.cap&&!b.bld&&k!='air'&&k!='unit'&&(k!='port'||coast(r,c))&&cost&&G.coins[G.p]>=cost){G.coins[G.p]-=cost;b.bld=k;if(k=='bunker')b.hp+=8}}
  for(const [r,c] of plan.spawn||[]){const b=G.b[r]?.[c];if(b&&b.o==G.p&&b.bld=='tank'&&!b.tk&&G.coins[G.p]>=COST.unit){G.coins[G.p]-=COST.unit;b.tk={hp:TK.hp,m:0,a:0}}}
  for(const [a,b2,c,d] of plan.tanks||[]){if(G.ph!='war')break;const f=G.b[a]?.[b2],t=G.b[c]?.[d];if(f&&t&&f.o==G.p&&f.tk){G.ts=[a,b2];tankClick(c,d,t)}}
  G.ts=null;
  G.amt='all';
  for(const [a,b2,c,d] of plan.moves||[]){
   if(G.ph!='war')break;const f=G.b[a]?.[b2],t=G.b[c]?.[d];
   if(f&&t&&f.o==G.p&&f.mv>0&&Math.abs(a-c)+Math.abs(b2-d)==1)move(f,t);
  }
  G.think=0;endAI();return 1;
 }catch(e){console.error(e);G.think=0;return 0}
}


const coast=(r,c)=>r==0||c==0||r==N-1||c==N-1;
function sea(){
 let w=`<rect x="-160" y="-160" width="900" height="900" rx="18" style="fill:var(--sea)"/>`;
 for(let r=-SR;r<=N+SR-1;r++)for(let c=-SR;c<=N+SR-1;c++){
  if(r>=0&&r<N&&c>=0&&c<N)continue;const x=40+c*100,y=40+r*100;
  w+=`<path d="M${x+18} ${y+42}q16 -14 32 0t32 0M${x+30} ${y+68}q14 -12 28 0t28 0" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round" pointer-events="none"/>`;
 }
 return w+`<rect x="30" y="30" width="520" height="520" rx="14" style="fill:var(--card)" stroke="#d9c58a" stroke-width="6" pointer-events="none"/>`;
}

const SR=2,MS=N+2*SR,UT={ship:{hp:12,m:3,dmg:4,rng:2},sub:{hp:8,m:2,dmg:6,rng:2}};
const isLand=(r,c)=>r>=SR&&r<SR+N&&c>=SR&&c<SR+N;
const wcell=(r,c)=>r>=0&&c>=0&&r<MS&&c<MS&&!isLand(r,c);
const unitAt=(r,c,t)=>G.u.find(u=>u.r==r&&u.c==c&&u.t==t);
function spawnNaval(b,r,c){
 const t=G.bt,cost=COST[t];
 if(b.o!=G.p||b.bld!='port'||G.coins[G.p]<cost)return;
 for(const [a,e] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
  const sr=a+SR,sc=e+SR;
  if(wcell(sr,sc)&&!G.u.some(q=>q.t==t&&q.r==sr&&q.c==sc&&(t=='ship'||q.d==1))){G.u.push({t,o:G.p,r:sr,c:sc,hp:UT[t].hp,m:0,a:0,d:t=='sub'?1:0});G.coins[G.p]-=cost;return}
 }
}
const HZ=(a,b)=>Math.max(Math.abs(a.r-b.r),Math.abs(a.c-b.c));
function canHit(u,v){
 if(v.o==u.o)return false;
 if(u.t=='sub')return v.t=='sub'?Math.max(HZ(u,v),Math.abs(u.d-v.d))<=2:(u.d==1&&Math.abs(u.r-v.r)+Math.abs(u.c-v.c)<=2);
 return v.t=='ship'?Math.abs(u.r-v.r)+Math.abs(u.c-v.c)<=2:(v.d==1&&HZ(u,v)<=1);
}
function navOpts(force){
 const Mv=new Map(),A=new Set(),u=G&&G.ns;
 if(!u||G.ph!='war'||u.o!=G.p||!G.u.includes(u)||(!force&&(G.mode!='nav'||isAI())))return [Mv,A];
 const T=UT[u.t];
 if(u.t=='sub'){
  const dz=Math.max(1,Math.min(3,G.dz||u.d));
  for(let r=0;r<MS;r++)for(let c=0;c<MS;c++){
   const cost=Math.max(Math.abs(r-u.r),Math.abs(c-u.c),Math.abs(dz-u.d));
   if(cost>=1&&cost<=u.m&&!G.u.some(q=>q!==u&&q.t=='sub'&&q.r==r&&q.c==c&&q.d==dz))Mv.set(r+','+c,cost);
  }
 }else{
  const seen=new Set([u.r+','+u.c]);let fr=[[u.r,u.c,0]];
  while(fr.length){const [r,c,d]=fr.shift();if(d>=u.m)continue;
   for(const [a,e] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){const k=a+','+e;if(seen.has(k)||!wcell(a,e)||unitAt(a,e,'ship'))continue;seen.add(k);Mv.set(k,d+1);fr.push([a,e,d+1])}}
 }
 if(u.a>0){
  G.u.forEach(v=>{if(canHit(u,v))A.add(v.r+','+v.c)});
  if(u.t=='ship')for(let r=0;r<N;r++)for(let c=0;c<N;c++){const b=G.b[r][c];if(b&&b.o>=0&&b.o!=u.o&&Math.abs(r+SR-u.r)+Math.abs(c+SR-u.c)<=T.rng)A.add('L,'+r+','+c)}
 }
 return [Mv,A];
}
function navDo(key){
 const u=
