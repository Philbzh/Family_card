/* ═══════ HIDDEN REALMS — the rules and the painted board ═══════
   A Ludo / Mensch ärgere dich nicht on one painted board: four worlds in one cross, 72 glowing fields, gem figures, a 3D die.
   The rules are pure functions (RLS.rules); the stage (RLS.mount, roll, move, choose...) only DRAWS what the game state says.
   The app owns the game state (who plays, whose turn, bots, rooms, results); this file never decides anything on its own.
   One persistent stage element is built once and put back into the table screen after every render. */
(function(){
'use strict';
const A='assets/realms/';
let seed=7;const rand=(a=0,b=1)=>{seed=(seed*16807)%2147483647;return a+(b-a)*seed/2147483647;};

/* ═══ the rules, pure ═══
   Rules as in Mensch ärgere dich nicht: all four figures wait on the plate, a six brings one out and rolls again,
   a figure on the start field must make room while others wait, landing exactly on a rival sends it home, three tries when nothing is on the track.
   A figure's place is counted from its own start field (the outermost cell of its arm): -1 at home, 0..51 on the track (all 52 fields), 52..56 in its home lane.
   Colours 0..3 clockwise: green, yellow, blue, red. */
const LAST_TRACK=51,LAST=56;
// everyone starts with all four figures on the plate: a six (three tries) brings the first one out
function rlNew(colors,powers){return{colors,powers:!!powers,cap:[0,0,0,0],rev:[0,0,0,0],last:[-1,-1,-1,-1],sh:[0,1,2,3].map(()=>[0,0,0,0]),p:[0,1,2,3].map(()=>[-1,-1,-1,-1]),turn:0,die:0,phase:'roll',tries:0,winner:null};}
const rlColor=g=>g.colors[g.turn];
const rlField=(c,rel)=>rel>=0&&rel<=LAST_TRACK?(c*13+rel+51)%52:-1;   // the start field is the one just before the old start: index 51, 12, 25, 38 of the loop
// the figures the roll `n` may move; a six must bring a figure out when one can come
function rlMoves(g,n){
  const c=rlColor(g),mine=g.p[c],out=[];
  mine.forEach((rel,i)=>{
    const to=rel<0?(n===6?0:-9):rel+n;
    if(to<0||to>LAST||mine.includes(to))return;
    if(g.powers&&rlShielded(g,c,rlField(c,to)))return;
    out.push({i,from:rel,to});
  });
  // a figure on the start field must leave it as soon as it can while others still wait on the plate (the rules of Mensch ärgere dich nicht)
  if(mine.includes(-1)){const clear=out.find(m=>m.from===0);if(clear)return[clear];}
  const leave=out.filter(m=>m.from<0);
  return leave.length?[leave[0]]:out;
}
/* ═══ the powers of the four worlds (the Realms mode) ═══
   The four star fields sit in the four worlds. A figure that STOPS exactly on one wakes that world's power:
   Wilds — Thorns: the figure cannot be knocked off or thrown back until your next turn;
   Observatory — Starlight: you roll again;
   Archive — Summon: a figure waiting on your plate steps onto your start field (a rival standing there is knocked off);
   Vaults — Plunder: the rival figure furthest along the track is thrown back six fields. */
const rlStarWorld=f=>f>=0&&f%13===7?Math.floor(f/13):-1;
const rlShielded=(g,c,f)=>f>=0&&g.colors.some(o=>o!==c&&g.p[o].some((r,k)=>rlField(o,r)===f&&g.sh&&g.sh[o]&&g.sh[o][k]));
function rlPower(g,c,i,w){
  if(w===0){g.sh[c][i]=1;return{w,kind:'thorns',c,i};}
  if(w===1)return{w,kind:'star',c};
  if(w===2){
    const k=g.p[c].indexOf(-1);if(k<0||g.p[c].includes(0))return null;
    const f=rlField(c,0);if(rlShielded(g,c,f))return null;
    const pw={w,kind:'summon',c,i:k,hit:null};
    g.colors.forEach(o=>{if(o!==c)g.p[o].forEach((r,q)=>{if(rlField(o,r)===f){pw.hit={c:o,i:q,from:r};g.p[o][q]=-1;if(g.sh[o])g.sh[o][q]=0;}});});
    g.p[c][k]=0;if(pw.hit)pw.revenge=rlSentHome(g,c,pw.hit);return pw;
  }
  // Plunder
  let best=null;
  g.colors.forEach(o=>{if(o!==c)g.p[o].forEach((r,q)=>{if(r>=0&&r<=LAST_TRACK&&!(g.sh[o]&&g.sh[o][q])&&(!best||r>best.r))best={o,q,r};});});
  if(!best)return null;
  const occupied=(o,r)=>{const f=rlField(o,r);return g.colors.some(x=>g.p[x].some((rr,k)=>!(x===o&&k===best.q)&&rlField(x,rr)===f));};
  let to=best.r-6;while(to>=0&&occupied(best.o,to))to--;
  if(to<0)to=-1;
  g.p[best.o][best.q]=to;
  const pl={w,kind:'plunder',c:best.o,i:best.q,from:best.r,to};
  if(to<0)pl.revenge=rlSentHome(g,c,{c:best.o});
  return pl;
}
// a figure is sent home: count it for the attacker, and remember who did it (the victim may take revenge)
function rlSentHome(g,c,hit){if(!g.cap)return false;g.cap[c]++;const rv=g.last[c]===hit.c;if(rv)g.rev[c]++;g.last[hit.c]=c;return rv;}
function rlNext(g){g.turn=(g.turn+1)%g.colors.length;g.phase='roll';g.tries=0;if(g.sh)g.sh[g.colors[g.turn]]=[0,0,0,0];}
// returns what happens: 'choose', 'again' (same player rolls once more) or 'pass'
function rlRoll(g,n){
  if(g.winner!=null||g.phase!=='roll')return null;
  g.die=n;
  if(rlMoves(g,n).length){g.phase='move';return'choose';}
  if(n===6)return'again';
  // nobody out on the track: three tries for a six
  if(!g.p[rlColor(g)].some(r=>r>=0&&r<=LAST_TRACK)&&g.tries<2){g.tries++;return'again';}
  rlNext(g);return'pass';
}
function rlMove(g,i){
  if(g.winner!=null||g.phase!=='move')return null;
  const m=rlMoves(g,g.die).find(x=>x.i===i);if(!m)return null;
  const c=rlColor(g),res={c,i,from:m.from,to:m.to,hit:null,win:false};
  const f=rlField(c,m.to);
  if(f>=0)g.colors.forEach(o=>{if(o!==c)g.p[o].forEach((r,k)=>{if(rlField(o,r)===f){res.hit={c:o,i:k,from:r};g.p[o][k]=-1;}});});
  g.p[c][i]=m.to;
  if(res.hit){if(g.sh&&g.sh[res.hit.c])g.sh[res.hit.c][res.hit.i]=0;res.revenge=rlSentHome(g,c,res.hit);}
  if(g.p[c].every(r=>r>LAST_TRACK)){g.winner=c;g.phase='over';res.win=true;}
  else{
    if(g.powers&&f>=0&&rlStarWorld(f)>=0)res.power=rlPower(g,c,i,rlStarWorld(f));
    if(g.die===6||(res.power&&res.power.kind==='star')){g.phase='roll';g.tries=0;res.again=true;}
    else rlNext(g);
  }
  return res;
}
// the computer: knock others off, come out, get safe, otherwise push the leading figure; avoid stopping in front of rivals
function rlBot(g){
  const c=rlColor(g),moves=rlMoves(g,g.die);
  const threat=(field)=>field<0?0:g.colors.filter(o=>o!==c).reduce((n,o)=>n+g.p[o].filter(r=>{if(r<0)return false;if(r>LAST_TRACK)return false;const d=(field-rlField(o,r)+52)%52;return d>=1&&d<=6&&r+d<=LAST_TRACK;}).length,0);
  let best=null,score=-1e9;
  moves.forEach(m=>{
    const f=rlField(c,m.to);
    let s=m.to*.3;
    if(f>=0&&g.colors.some(o=>o!==c&&g.p[o].some(r=>rlField(o,r)===f)))s+=100;
    if(m.from<0)s+=60;
    if(m.to>LAST_TRACK&&m.from<=LAST_TRACK)s+=50;
    if(g.powers&&rlStarWorld(f)>=0)s+=28;
    s+=threat(rlField(c,m.from))*18-threat(f)*22;
    if(s>score){score=s;best=m;}
  });
  return best&&best.i;
}
// which colours a table of n players uses: two sit opposite each other
const rlColors=n=>n<=2?[0,2]:n===3?[0,1,2]:[0,1,2,3];

/* ═══ the board geometry ═══ */
const S=120,BW=1800;
/* the painted board is 1125 px; the 15 x 15 fields sit on its slabs (arms a little longer than wide) */
const K=BW/1125,AX=[];for(let i=0;i<15;i++)AX.push((i<6?562.5-101.5-(5.5-i)*69.2:i<9?562.5+(i-7)*67.7:562.5+101.5+(i-8.5)*69.2)*K);
const cellXY=(c,r)=>[AX[c],AX[r]];
const YC=[[274,270],[859,270],[859,859],[274,859]].map(p=>[p[0]*K,p[1]*K]);
const TRACK=[];
const run=(c0,r0,c1,r1)=>{const n=Math.max(Math.abs(c1-c0),Math.abs(r1-r0));for(let i=0;i<=n;i++)TRACK.push([c0+Math.sign(c1-c0)*i,r0+Math.sign(r1-r0)*i]);};
run(1,6,5,6);run(6,5,6,0);run(7,0,7,0);run(8,0,8,5);run(9,6,14,6);run(14,7,14,7);run(14,8,9,8);run(8,9,8,14);run(7,14,7,14);run(6,14,6,9);run(5,8,0,8);run(0,7,0,7);run(0,6,0,6);
const PADO=100;
const LANEC=[k=>[k,7],k=>[7,k],k=>[14-k,7],k=>[7,14-k]];
const WORLD=[
  {name:'The Enchanted Wilds',sub:'Enchanted Wilds',css:'#4fd27c'},
  {name:'The Celestial Observatory',sub:'Celestial Observatory',css:'#ffd24a'},
  {name:'The Grand Archive',sub:'Grand Archive',css:'#5fb2ff'},
  {name:'The Forgotten Vaults',sub:'Forgotten Vaults',css:'#ff6a5a'}];
const NAMES=['Green','Yellow','Blue','Red'];
const COL=[[56,184,98],[236,184,46],[64,140,222],[214,78,66]];
const rgb=(c,a=1,k=1)=>`rgba(${Math.min(255,c[0]*k)|0},${Math.min(255,c[1]*k)|0},${Math.min(255,c[2]*k)|0},${a})`;
const yardPad=(c,k)=>{const o=[[-1,-1],[1,-1],[-1,1],[1,1]][k];return[YC[c][0]+o[0]*PADO,YC[c][1]+o[1]*PADO];};
function posOf(h,rel){
  if(rel<0)return yardPad(h.color,h.k);
  if(rel<=LAST_TRACK){const t=TRACK[rlField(h.color,rel)];return cellXY(t[0],t[1]);}
  return cellXY(...LANEC[h.color](rel-LAST_TRACK));
}
function drawBoard(cv,img){
  const g=cv.getContext('2d');
  g.fillStyle='#2b2723';g.fillRect(0,0,BW,BW);g.imageSmoothingQuality='high';g.drawImage(img,0,0,BW,BW);
  /* a round plate of dark stone with a gold rim: it lights up under a figure */
  const disc=(c,r,col,star)=>{
    const [x,y]=cellXY(c,r),rad=S*.37,ring=(rr,w,st)=>{g.lineWidth=w;g.strokeStyle=st;g.beginPath();g.arc(x,y,rr,0,7);g.stroke();};
    g.fillStyle='rgba(0,0,0,.55)';g.beginPath();g.arc(x+4,y+8,rad+4,0,7);g.fill();
    const gr=g.createRadialGradient(x-14,y-16,4,x,y,rad);
    if(col){gr.addColorStop(0,rgb(col,1,.62));gr.addColorStop(1,rgb(col,1,.3));}else{gr.addColorStop(0,'#5a5147');gr.addColorStop(1,'#2a2521');}
    g.fillStyle=gr;g.beginPath();g.arc(x,y,rad,0,7);g.fill();
    ring(rad,5,'#d7a845');ring(rad-9,2,'rgba(255,236,170,.28)');
    if(star){const sc=Array.isArray(star)?star:null;if(sc)ring(rad-9,3,rgb(sc,.9,1.45));g.fillStyle=sc?rgb(sc,.95,1.4):'rgba(232,200,114,.85)';g.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,rr=k%2?8:19;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}g.closePath();g.fill();}
  };
  TRACK.forEach((c,i)=>disc(c[0],c[1],i%13===12?COL[((i+1)/13)%4]:null,i%13===7?COL[Math.floor(i/13)]:false));
  for(let k=1;k<=5;k++)for(let w=0;w<4;w++){const c=LANEC[w](k);disc(c[0],c[1],COL[w]);}
  YC.forEach((y,i)=>{const [x,yy]=y,c=COL[i];
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([dx,dy])=>{const px=x+dx*PADO,py=yy+dy*PADO;g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.arc(px,py,S*.4,0,7);g.fill();g.strokeStyle=rgb(c,1,1.1);g.lineWidth=6;g.beginPath();g.arc(px,py,S*.34,0,7);g.stroke();g.fillStyle=rgb(c,.28,.7);g.beginPath();g.arc(px,py,S*.3,0,7);g.fill();});
  });
}

/* ═══ the stage: built once, kept alive, put back into the table screen after every render ═══ */
const CSS=`
.rls{position:relative;width:100%;height:100%;min-height:260px;overflow:hidden;border-radius:18px;background:radial-gradient(ellipse at 50% 45%,#0e1c18 0%,#050a0c 100%);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.rls-stage{position:absolute;inset:0;perspective:2600px;perspective-origin:50% 50%;overflow:hidden}
.rls-cam{position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d;will-change:transform}
.rls-board{position:absolute;left:-900px;top:-900px;width:1800px;height:1800px;transform-style:preserve-3d}
.rls-floor{position:absolute;left:0;top:0;width:1800px;height:1800px}
.rls .bb{position:absolute;transform-origin:50% 100%;transform:rotateZ(calc(var(--r,0) * -1deg)) rotateX(calc(var(--t) * -1deg)) translateY(calc(var(--lift,0) * -1px));pointer-events:none;will-change:transform}
.rls .bb img{display:block;width:100%;height:100%;pointer-events:none}
.rls .fld{position:absolute;border-radius:50%;pointer-events:none;z-index:1;mix-blend-mode:screen;background:radial-gradient(circle,#fff 0%,var(--c2,#fff) 22%,var(--c,#fff) 58%,transparent 78%);box-shadow:0 0 90px 34px var(--c,#fff),0 0 26px 8px var(--c2,#fff)}
.rls .pawn{pointer-events:auto;cursor:pointer}
.rls .pawn::before{content:"";position:absolute;left:-40%;right:-40%;top:-10%;bottom:-5%}
.rls-ring{position:absolute;width:40px;height:40px;margin:-20px;border-radius:50%;border:8px solid var(--c);box-shadow:0 0 40px var(--c),inset 0 0 30px var(--c);pointer-events:none;z-index:3;animation:rlsring .9s ease-out forwards}
@keyframes rlsring{from{transform:scale(.3);opacity:1}to{transform:scale(9);opacity:0}}
.rls-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.6),rgba(255,255,255,0) 70%);opacity:0;pointer-events:none;z-index:3}
.rls .pawn.thorns img{filter:drop-shadow(0 0 10px #6dff9c) drop-shadow(0 0 24px #1f9a52)}
.rls .shadow{position:absolute;width:84px;height:34px;margin:-17px 0 0 -42px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.55),rgba(0,0,0,0) 70%);pointer-events:none}
.rls .target{position:absolute;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:7px solid #fff;box-shadow:0 0 24px currentColor,inset 0 0 24px currentColor;animation:rlspulse 1s ease-in-out infinite;pointer-events:none}
@keyframes rlspulse{50%{transform:scale(1.14);opacity:.7}}
.rls .arrow{position:absolute;width:70px;height:70px;margin-left:-35px;animation:rlsbob .7s ease-in-out infinite;pointer-events:none}
@keyframes rlsbob{50%{transform:translateY(-14px)}}
.rls-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
.rls-die{position:absolute;left:50%;top:42%;width:112px;height:112px;margin:-56px;z-index:4;display:none;perspective:700px;pointer-events:none}
.rls-dsc{position:absolute;inset:0;transform-style:preserve-3d}
.rls-dsh{position:absolute;left:8%;right:8%;bottom:-16px;height:24px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.6),transparent 70%)}
.rls-cube{position:absolute;inset:0;transform-style:preserve-3d;transition:transform 1.15s cubic-bezier(.12,.75,.22,1)}
.rls-cube .f{position:absolute;inset:0;border-radius:19px;background:linear-gradient(155deg,#fdfbf3 0%,#e8dec4 100%);display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:21px;box-shadow:inset 0 0 0 2px #d9cda8,inset 0 -8px 14px rgba(130,104,44,.28);backface-visibility:hidden}
.rls-cube .f1{transform:translateZ(56px)}.rls-cube .f6{transform:rotateY(180deg) translateZ(56px)}.rls-cube .f3{transform:rotateY(90deg) translateZ(56px)}.rls-cube .f4{transform:rotateY(-90deg) translateZ(56px)}.rls-cube .f2{transform:rotateX(90deg) translateZ(56px)}.rls-cube .f5{transform:rotateX(-90deg) translateZ(56px)}
.rls-cube .pip{width:19px;height:19px;border-radius:50%;justify-self:center;align-self:center;background:radial-gradient(circle at 35% 30%,#4a3a1e,#1a1206 75%)}
.rls-cube .f1 .pip{width:25px;height:25px;background:radial-gradient(circle at 35% 30%,#d8443a,#7d140f 75%)}
.rls-shout{position:absolute;left:0;right:0;top:22%;text-align:center;font:700 clamp(34px,9vw,84px) Cormorant,Georgia,serif;opacity:0;pointer-events:none;z-index:5;text-shadow:0 4px 0 #2a1500,0 0 40px #000}
.rls-shout.show{animation:rlssh 1.4s ease-out forwards}
@keyframes rlssh{0%{transform:scale(.3);opacity:0}15%{transform:scale(1.1);opacity:1}75%{opacity:1}100%{transform:scale(1);opacity:0}}
.rls-view{position:absolute;right:10px;top:10px;z-index:6;min-height:40px;padding:0 14px;border-radius:12px;border:1px solid rgba(212,168,67,.6);background:rgba(8,16,20,.82);color:#e6c36a;font:700 .8rem system-ui,sans-serif;cursor:pointer}
`;
const st={root:null,ready:null,img:null,pieces:[[],[],[],[]],all:[],FLD:new Map(),tweens:[],parts:[],busy:false,
  follow:true,heading:0,bump:0,focus:null,snd:true,fast:false,g:null,onPick:null,choices:[],timeScale:1,shakeT:0,tilt:14,cx:900,cy:900,f:.3,
  tgt:{fx:900,fy:900,f:.3,tilt:14,rot:0,persp:2600,sy:0},cur:{fx:900,fy:900,f:.3,tilt:14,rot:0,persp:2600,sy:0},last:0,ac:null,game:0};
const $q=(sel)=>st.root.querySelector(sel);
function mk(cls,w,h){const d=document.createElement('div');d.className=cls;if(w)d.style.width=w+'px';if(h)d.style.height=h+'px';st.board.appendChild(d);return d;}

function tween(dur,fn){return new Promise(res=>{if(st.fast)dur=.001;st.tweens.push({t:0,dur,fn,res});});}
const wait=s=>tween(s,()=>{});
function tone(f,d,type='triangle',v=.14,to){
  if(!st.snd)return;
  try{st.ac=st.ac||new (window.AudioContext||window.webkitAudioContext)();st.ac.resume();const t=st.ac.currentTime,o=st.ac.createOscillator(),g=st.ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(st.ac.destination);o.start(t);o.stop(t+d);}catch(e){}
}
// the shout is cleared when it has played: a CSS animation starts again whenever the board is put back into a redrawn screen
function shout(t,col){const e=$q('.rls-shout');clearTimeout(e._t);e.textContent=t;e.style.color=col||'#ffe3a0';e.classList.remove('show');void e.offsetWidth;e.classList.add('show');e._t=setTimeout(()=>{e.classList.remove('show');e.textContent='';},1500);}

/* the fields light up under a figure and leave a fading trail */
const fieldKey=(x,y)=>{let b=null,d=1e9;for(const k of st.FLD.keys()){const f=st.FLD.get(k),q=Math.hypot(f.x-x,f.y-y);if(q<d){d=q;b=k;}}return b;};
function lightAt(x,y,c,v=1){const f=st.FLD.get(fieldKey(x,y));if(!f)return;if(f.col!==c){f.col=c;f.e.style.setProperty('--c',rgb(COL[c],1,1.2));f.e.style.setProperty('--c2',rgb(COL[c],.9,1.5));}f.lit=Math.max(f.lit,v);if(v>=1)f.flash=1;}
function fieldsUpdate(dt){
  st.FLD.forEach(f=>{let tgt=0;
    for(const h of st.all)if(h.rel>=0&&!h.moving&&h.on&&Math.abs(h.x-f.x)<10&&Math.abs(h.y-f.y)<10){tgt=1;lightAt(f.x,f.y,h.color,0);}
    f.lit=f.lit>tgt?Math.max(tgt,f.lit-dt*.45):Math.min(tgt,f.lit+dt*3);
    f.flash=Math.max(0,f.flash-dt*2.6);f.e.style.opacity=f.lit.toFixed(3);
    f.e.style.transform=f.flash>0?'scale('+(1+f.flash*.5).toFixed(3)+')':'';f.e.style.filter=f.flash>0?'brightness('+(1+f.flash*1.4).toFixed(2)+')':'';});
}
function place(h){
  h.el.style.left=(h.x-38)+'px';h.el.style.top=(h.y-145+10)+'px';
  h.el.style.setProperty('--lift',h.lift);
  h.sh.style.left=h.x+'px';h.sh.style.top=(h.y+4)+'px';h.sh.style.transform=`scale(${Math.max(.45,1-h.lift/260)})`;h.sh.style.opacity=Math.max(.35,1-h.lift/200);
  h.el.style.zIndex=Math.round(h.y);
  if(h.arrow.style.display!=='none'){h.arrow.style.left=h.x+'px';h.arrow.style.top=(h.y-170)+'px';}
}
function setRel(h,rel){h.rel=rel;const p=posOf(h,rel);h.x=p[0];h.y=p[1];h.lift=0;place(h);}

/* the camera: the whole board from above is the normal view; Follow zooms in on the moving figure */
function fit(){const w=st.root.clientWidth||300,h=st.root.clientHeight||300;return Math.min((w-8)/1880,(h-8)/1880);}
function aim(mode,h){
  const f0=fit(),t=st.tgt,w=st.root.clientWidth,hh=st.root.clientHeight;
  if(st.follow&&mode==='follow'&&h){
    // the chase view: low behind the figure, looking the way it walks, the road ahead of it
    t.fx=h.x;t.fy=h.y;t.f=f0*(w<hh?1.7:1.9);t.tilt=58;t.rot=st.heading;t.persp=1100;t.sy=hh*.2;
  }else{t.fx=900;t.fy=900;t.f=f0;t.tilt=14;t.rot=0;t.persp=2600;t.sy=0;}
}
function camFrame(){
  const k=.08,c=st.cur,t=st.tgt;
  for(const a of['fx','fy','f','tilt','persp','sy'])c[a]+=(t[a]-c[a])*k;
  const d=((t.rot-c.rot+540)%360)-180;c.rot+=d*k*1.1;
  st.bump=Math.max(0,st.bump-.025);
  st.cam.style.transform=`translateY(${c.sy.toFixed(1)}px) scale(${(c.f*(1+st.bump*.12)).toFixed(4)}) rotateX(${c.tilt}deg) rotateZ(${c.rot}deg) translate(${-(c.fx-900)}px,${-(c.fy-900)}px)`;
  st.stageEl.style.perspective=c.persp.toFixed(0)+'px';
  st.board.style.setProperty('--t',c.tilt.toFixed(2));st.board.style.setProperty('--r',c.rot.toFixed(2));
  if(st.follow&&st.focus)aim('follow',st.focus);
}
/* sparks and dust in screen space */
function boardToScreen(x,y,lift=0){
  const c=st.cur,tr=c.tilt*Math.PI/180,rr=c.rot*Math.PI/180,f=c.f,P=c.persp;
  let dx=x-c.fx,dy=y-c.fy;[dx,dy]=[dx*Math.cos(rr)-dy*Math.sin(rr),dx*Math.sin(rr)+dy*Math.cos(rr)];
  const Y=dy*Math.cos(tr),Z=dy*Math.sin(tr)*f,s=P/(P-Z);
  return[st.root.clientWidth/2+dx*f*s,st.root.clientHeight/2+c.sy+(Y*f-lift*f)*s];
}
function burst(x,y,n,cols,power=1,lift=40){const [sx,sy]=boardToScreen(x,y,lift);for(let i=0;i<n;i++){const a=rand(0,6.28),s=rand(2,9)*power;st.parts.push({x:sx,y:sy,vx:Math.cos(a)*s,vy:Math.sin(a)*s-rand(1,5),l:rand(.6,1.3),c:cols[i%cols.length],r:rand(2,5.5)});}}
function fxFrame(dt){
  const cv=st.fx,w=st.root.clientWidth,h=st.root.clientHeight;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  const g=cv.getContext('2d');g.clearRect(0,0,w,h);
  for(let i=st.parts.length-1;i>=0;i--){const p=st.parts[i];p.l-=dt;p.vy+=9*dt;p.x+=p.vx;p.y+=p.vy;if(p.l<=0){st.parts.splice(i,1);continue;}g.globalAlpha=Math.min(1,p.l*1.5);g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fill();}
  g.globalAlpha=1;
}
function loop(now){
  requestAnimationFrame(loop);
  if(!st.root||!st.root.isConnected){st.last=now;return;}
  const dt=Math.min(.05,(now-(st.last||now))/1000)*st.timeScale;st.last=now;
  for(let i=st.tweens.length-1;i>=0;i--){const w=st.tweens[i];w.t+=dt;const k=Math.min(1,w.t/w.dur);w.fn(k);if(k>=1){st.tweens.splice(i,1);w.res();}}
  st.all.forEach((h,i)=>{if(!h.on)return;if(!h.moving){h.lift=st.choices.includes(h)?Math.abs(Math.sin(now/180+i))*26:Math.sin(now/420+i)*1.5;}place(h);});
  fieldsUpdate(dt);
  if(!st.follow||!st.focus)aim('island');
  camFrame();
  if(st.shakeT>0){st.shakeT-=.016;st.cam.style.transform+=` translate(${(Math.random()-.5)*14}px,${(Math.random()-.5)*14}px)`;}
  fxFrame(dt);
}

/* ═══ the 3D die ═══ */
const DIE_POS={1:[[2,2]],2:[[1,1],[3,3]],3:[[1,1],[2,2],[3,3]],4:[[1,1],[1,3],[3,1],[3,3]],5:[[1,1],[1,3],[2,2],[3,1],[3,3]],6:[[1,1],[2,1],[3,1],[1,3],[2,3],[3,3]]};
const DIE_TO={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]};
async function roll(n){
  st.busy=true;
  const d=$q('.rls-die'),c=$q('.rls-cube');d.style.display='block';
  // the die is about one and a half fields wide, whatever the size of the board on screen
  $q('.rls-dsc').style.transform='scale('+Math.max(.32,Math.min(.85,fit()*165/112)).toFixed(3)+')';
  const r=()=>360*Math.floor(rand(1,3.99));
  c.style.transition='none';c.style.transform=`rotateX(${Math.floor(rand(0,4))*90+25}deg) rotateY(${Math.floor(rand(0,4))*90-35}deg) rotateZ(${rand(-30,30)}deg)`;void c.offsetWidth;
  c.style.transition='transform 1.15s cubic-bezier(.12,.75,.22,1)';
  const t=DIE_TO[n];c.style.transform=`rotateX(${t[0]+r()+360}deg) rotateY(${t[1]+r()+360}deg) rotateZ(0deg)`;
  if(d.animate&&!st.fast)d.animate([{transform:'translateY(-300px) scale(.45)',opacity:0},{transform:'translateY(0) scale(1.18)',opacity:1,offset:.32},{transform:'translateY(-60px) scale(1.04)',offset:.5},{transform:'translateY(0) scale(1)',offset:.66},{transform:'translateY(-16px) scale(1)',offset:.8},{transform:'translateY(0) scale(1)'}],{duration:1150,easing:'ease-in-out'});
  [.28,.48,.64,.8].forEach((t0,i)=>setTimeout(()=>tone(260+i*40,.07,'square',.1),t0*1000));
  await wait(1.2);tone(190,.14,'square',.12);
  await wait(.45);d.style.display='none';st.busy=false;
}

/* ═══ moving figures ═══ */
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
async function hop(h,rel,high=60,dur=.3){
  const a=[h.x,h.y],b=posOf(h,rel);h.moving=true;
  await tween(dur,k=>{h.x=a[0]+(b[0]-a[0])*k;h.y=a[1]+(b[1]-a[1])*k;h.lift=Math.sin(k*Math.PI)*high;});
  h.rel=rel;h.lift=0;h.moving=false;lightAt(h.x,h.y,h.color,1);tone(300+rel*9,.1);burst(h.x,h.y,5,['#e8dcb0'],.4,6);
  await tween(.12,k=>{h.el.style.transform=`rotateZ(calc(var(--r,0) * -1deg)) rotateX(calc(var(--t) * -1deg)) scaleY(${1-Math.sin(k*Math.PI)*.12}) scaleX(${1+Math.sin(k*Math.PI)*.1})`;});h.el.style.transform='';
}
// a figure is sent home: a shockwave in the attacker's colour, a flash, a punch of the camera, then the flight home
function impact(x,y,col,big){
  const ring=document.createElement('div');ring.className='rls-ring';ring.style.left=x+'px';ring.style.top=y+'px';ring.style.setProperty('--c',col);st.board.appendChild(ring);setTimeout(()=>ring.remove(),1000);
  const fl=$q('.rls-flash');if(fl&&fl.animate&&!st.fast)fl.animate([{opacity:big?.85:.55},{opacity:0}],{duration:520,easing:'ease-out'});
  st.bump=big?1:.6;
}
async function knockOff(h,by,rev){
  const start=[h.x,h.y],home=yardPad(h.color,h.k),dir=[start[0]-900,start[1]-900],len=Math.hypot(...dir)||1;
  const acol=WORLD[by!=null?by:h.color].css;impact(h.x,h.y,acol,!!rev);
  st.timeScale=.4;st.shakeT=rev?1:.7;shout(rev?'Revenge!':'Sent home!',rev?'#ffb347':acol);tone(120,.9,'sawtooth',.26,40);burst(h.x,h.y,40,['#ffd36b','#fff','#ff9a3a'],1.4,60);
  h.moving=true;
  await tween(1,k=>{h.x=start[0]+dir[0]/len*k*620;h.y=start[1]+dir[1]/len*k*620;h.lift=Math.sin(k*Math.PI*.9)*360;h.el.firstElementChild.style.transform=`rotate(${k*900}deg)`;});
  st.timeScale=1;h.el.firstElementChild.style.transform='';tone(300,.7,'sine',.16,900);
  h.x=home[0];h.y=home[1];
  await tween(.8,k=>{h.lift=(1-ease(k))*420;});
  h.lift=0;h.moving=false;h.rel=-1;burst(h.x,h.y,22,['#fff','#cfe'],.7,10);tone(90,.25,'sine',.3);
}
/* the powers of the worlds */
const PW_NAME=['Thorns','Starlight','Summon','Plunder'];
async function throwBack(v,to,by,rev){
  if(to<0){await knockOff(v,by,rev);return;}
  const a=[v.x,v.y],b=posOf(v,to);v.moving=true;st.shakeT=.45;tone(140,.5,'sawtooth',.2,60);burst(v.x,v.y,26,['#ffb35a','#fff'],1.1,50);
  await tween(1,k=>{v.x=a[0]+(b[0]-a[0])*k;v.y=a[1]+(b[1]-a[1])*k;v.lift=Math.sin(k*Math.PI)*320;v.el.firstElementChild.style.transform=`rotate(${k*540}deg)`;});
  v.el.firstElementChild.style.transform='';v.rel=to;v.lift=0;v.moving=false;lightAt(v.x,v.y,v.color,1);burst(v.x,v.y,16,['#fff','#ffd9a0'],.6,10);tone(220,.3,'sine',.2);
}
async function power(r,h){
  const p=r.power,col=WORLD[p.w].css;
  shout(PW_NAME[p.w]+'!',col);burst(h.x,h.y,34,[col,'#fff'],1.1,60);
  [392,523,659,784].forEach((f,k)=>setTimeout(()=>tone(f+p.w*30,.22),k*90));
  await wait(.55);
  if(p.kind==='thorns'){h.el.classList.add('thorns');}
  else if(p.kind==='summon'){const f=st.pieces[p.c][p.i];await hop(f,0,150,.7);if(p.hit)await knockOff(st.pieces[p.hit.c][p.hit.i],p.c,p.revenge);}
  else if(p.kind==='plunder'){await throwBack(st.pieces[p.c][p.i],p.to,r.c,p.revenge);}
}
// a shield glows on a figure until its owner's next turn
function shields(g){st.all.forEach(h=>{h.el.classList.toggle('thorns',!!(g&&g.sh&&g.sh[h.color]&&g.sh[h.color][h.k]));});}
/* shows what rlMove just did (the game state already holds the result) */
// turn the chase view the way the figure is about to walk
function face(h,to){const dx=to[0]-h.x,dy=to[1]-h.y;if(Math.hypot(dx,dy)>8)st.heading=-Math.atan2(dx,-dy)*180/Math.PI;}
async function move(r){
  const game=st.game;st.busy=true;clearChoices();
  const h=st.pieces[r.c][r.i];st.focus=h;aim('follow',h);
  await wait(.3);
  if(r.from<0){face(h,posOf(h,0));await hop(h,0,150,.7);}
  else for(let rel=r.from+1;rel<=r.to&&game===st.game;rel++){
    face(h,posOf(h,rel));
    const blocked=rel<r.to&&st.all.some(o=>o!==h&&o.on&&o.rel>=0&&Math.hypot(o.x-posOf(h,rel)[0],o.y-posOf(h,rel)[1])<20);
    await hop(h,rel,blocked||(r.hit&&rel===r.to)?120:55,blocked?.4:.28);
  }
  if(game!==st.game)return;
  if(r.hit)await knockOff(st.pieces[r.hit.c][r.hit.i],r.c,r.revenge);
  else if(r.to>LAST_TRACK&&r.from<=LAST_TRACK){shout('Safe home!',WORLD[r.c].css);burst(h.x,h.y,36,['#ffd75e','#fff','#8df0b4'],1.2,70);[523,659,784].forEach((f,k)=>setTimeout(()=>tone(f,.25),k*110));}
  if(game!==st.game)return;
  setRel(h,r.to);
  if(r.power)await power(r,h);
  if(r.win){st.focus=null;await win(r.c);}
  else await wait(.35);
  st.focus=null;st.busy=false;
}
async function win(c){
  shout(WORLD[c].sub+' wins!',WORLD[c].css);
  [523,659,784,1047,784,1047,1319].forEach((f,k)=>setTimeout(()=>tone(f,.35),k*150));
  const game=st.game;for(let k=0;k<6&&game===st.game;k++){const p=yardPad(c,k%4);burst(p[0],p[1],40,['#ffd75e','#ff5ac8','#5fe0ff','#6dec6d'],1.3,120);await wait(.45);}
}
/* the figures that may move get an arrow; tapping one calls back */
function clearChoices(){st.choices=[];st.all.forEach(h=>{h.arrow.style.display='none';h.target.style.display='none';});}
function choose(c,moves,cb){
  clearChoices();st.onPick=cb;
  st.choices=moves.map(m=>st.pieces[c][m.i]);
  moves.forEach(m=>{const h=st.pieces[c][m.i],p=posOf(h,m.to);h.target.style.left=p[0]+'px';h.target.style.top=p[1]+'px';h.target.style.display='block';h.arrow.style.display='block';});
}
/* sets every figure to what the game says, at once (a new game, or a screen that has just come back) */
function sync(g){
  st.game++;st.tweens.length=0;st.timeScale=1;st.busy=false;st.shakeT=0;clearChoices();
  const d=$q('.rls-die');if(d)d.style.display='none';
  st.g=g;
  shields(g);
  st.all.forEach(h=>{const on=!!g&&g.colors.includes(h.color);h.on=on;h.el.style.display=on?'':'none';h.sh.style.display=on?'':'none';h.moving=false;setRel(h,on?g.p[h.color][h.k]:-1);});
}
function setFollow(on){st.follow=!!on;const b=$q('.rls-view');if(b){b.textContent=st.follow?'🎥 Chase view: on':'🎥 Chase view: off';b.setAttribute('aria-pressed',st.follow);}if(!st.follow)st.focus=null;}

/* ═══ building the stage ═══ */
function build(){
  const st0=document.createElement('style');st0.textContent=CSS;document.head.appendChild(st0);
  const root=document.createElement('div');root.className='rls';
  root.innerHTML='<div class="rls-stage"><div class="rls-cam"><div class="rls-board" style="--t:14"><canvas class="rls-floor" width="1800" height="1800"></canvas></div></div></div><canvas class="rls-fx"></canvas><div class="rls-die"><div class="rls-dsc"><i class="rls-dsh"></i><div class="rls-cube"></div></div></div><div class="rls-flash"></div><div class="rls-shout"></div><button class="rls-view" type="button" aria-pressed="true">🎥 Chase view: on</button>';
  st.root=root;st.stageEl=root.querySelector('.rls-stage');st.cam=root.querySelector('.rls-cam');st.board=root.querySelector('.rls-board');st.fx=root.querySelector('.rls-fx');
  const cube=root.querySelector('.rls-cube');
  for(let v=1;v<=6;v++){const f=document.createElement('div');f.className='f f'+v;f.innerHTML=DIE_POS[v].map(([r,k])=>`<span class="pip" style="grid-row:${r};grid-column:${k}"></span>`).join('');cube.appendChild(f);}
  root.querySelector('.rls-view').addEventListener('click',e=>{e.stopPropagation();setFollow(!st.follow);});
  [...TRACK,...[0,1,2,3].flatMap(w=>[1,2,3,4,5].map(k=>LANEC[w](k)))].forEach(([c,r])=>{
    const [x,y]=cellXY(c,r),e=mk('fld',96,96);e.style.left=(x-48)+'px';e.style.top=(y-48)+'px';e.style.opacity=0;
    st.FLD.set(c+','+r,{e,lit:0,flash:0,col:-1,x,y});});
  const names=['green','yellow','blue','red'];
  for(let c=0;c<4;c++)for(let k=0;k<4;k++){
    const h={color:c,k,rel:-1,x:0,y:0,lift:0,on:true,moving:false};
    h.sh=mk('shadow',84,34);h.el=mk('bb pawn',76,145);
    const im=new Image();im.src=A+'hr_pawn_'+names[c]+'.webp';h.el.appendChild(im);h.el.style.transformOrigin='50% 100%';
    h.el.addEventListener('pointerdown',e=>{e.stopPropagation();if(st.choices.includes(h)&&st.onPick)st.onPick(h.k);});
    h.arrow=mk('arrow',70,70);h.arrow.innerHTML='<svg viewBox="0 0 70 70"><path d="M8 10H62L35 62Z" fill="#fff" stroke="#1c1204" stroke-width="6" stroke-linejoin="round"/></svg>';h.arrow.style.display='none';
    h.target=mk('target',112,112);h.target.style.display='none';h.target.style.color=WORLD[c].css;
    st.pieces[c].push(h);st.all.push(h);setRel(h,-1);
  }
  st.ready=new Promise(ok=>{const im=new Image();im.onload=()=>{drawBoard(root.querySelector('.rls-floor'),im);ok();};im.onerror=ok;im.src=A+'hr_board.webp';});
  requestAnimationFrame(loop);
}
/* puts the stage into `el` (the table screen asks for this after every render) */
function mount(el){
  if(!st.root)build();
  if(st.root.parentNode!==el){el.innerHTML='';el.appendChild(st.root);}
  return st.ready;
}
window.RLS={mount,sync,shields,roll,move,choose,clearChoices,setFollow,shout,
  rules:{star:rlStarWorld,new:rlNew,moves:rlMoves,roll:rlRoll,move:rlMove,bot:rlBot,color:rlColor,field:rlField,colors:rlColors,LAST_TRACK,LAST},
  names:NAMES,worlds:WORLD,colors:COL,
  get busy(){return st.busy;},
  get shown(){return st.g;},
  get mounted(){return !!(st.root&&st.root.isConnected);},
  set snd(v){st.snd=!!v;},
  set fast(v){st.fast=!!v;},
  get follow(){return st.follow;}};
})();
