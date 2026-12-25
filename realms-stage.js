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
   A figure's place is counted from its own start field (the outermost cell of its arm): -1 at home, 0..51 on the track (all 52 fields), 52..55 in its home lane (four fields, no jumping over your own figures).
   Colours 0..3 clockwise: green, yellow, blue, red. */
const LAST_TRACK=51,LAST=55;
// everyone starts with all four figures on the plate: a six (three tries) brings the first one out
function rlNew(colors,powers,quick){const g=rlNew0(colors,powers);if(quick)colors.forEach(c=>{g.p[c][0]=LAST;g.p[c][1]=LAST-1;});return g;}
function rlNew0(colors,powers){return{colors,powers:!!powers,cap:[0,0,0,0],rev:[0,0,0,0],last:[-1,-1,-1,-1],sh:[0,1,2,3].map(()=>[0,0,0,0]),p:[0,1,2,3].map(()=>[-1,-1,-1,-1]),turn:0,die:0,phase:'roll',tries:0,winner:null};}
const rlColor=g=>g.colors[g.turn];
const rlField=(c,rel)=>rel>=0&&rel<=LAST_TRACK?(c*13+rel+51)%52:-1;   // the start field is the one just before the old start: index 51, 12, 25, 38 of the loop
// the figures the roll `n` may move; a six must bring a figure out when one can come
function rlMoves(g,n){
  const c=rlColor(g),mine=g.p[c],out=[];
  mine.forEach((rel,i)=>{
    const to=rel<0?(n===6?0:-9):rel+n;
    if(to<0||to>LAST||mine.includes(to))return;
    if(rel>=0&&mine.some(r=>r>rel&&r<to&&r>LAST_TRACK))return;   // no jumping over your own figures in the home lane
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
  g.die=n;g.dieBy=rlColor(g);   // who rolled it, so the number stays on screen after the turn has passed
  if(rlMoves(g,n).length){g.phase='move';return'choose';}
  if(n===6)return'again';
  // nobody out on the track: three tries for a six
  if(!g.p[rlColor(g)].some(r=>r>=0&&r<=LAST_TRACK)&&g.tries<2){g.tries++;return'again';}
  rlNext(g);return'pass';
}
// the moves that would send a rival home: taking one of them is an obligation
function rlStrikes(g,n){const c=rlColor(g);return rlMoves(g,n).filter(m=>{const f=rlField(c,m.to);return f>=0&&g.colors.some(o=>o!==c&&g.p[o].some(r=>rlField(o,r)===f));});}
function rlMove(g,i){
  if(g.winner!=null||g.phase!=='move')return null;
  const m=rlMoves(g,g.die).find(x=>x.i===i);if(!m)return null;
  const c=rlColor(g),res={c,i,from:m.from,to:m.to,hit:null,win:false};
  const strikes=rlStrikes(g,g.die);
  const f=rlField(c,m.to);
  if(f>=0)g.colors.forEach(o=>{if(o!==c)g.p[o].forEach((r,k)=>{if(rlField(o,r)===f){res.hit={c:o,i:k,from:r};g.p[o][k]=-1;}});});
  g.p[c][i]=m.to;
  if(res.hit){if(g.sh&&g.sh[res.hit.c])g.sh[res.hit.c][res.hit.i]=0;res.revenge=rlSentHome(g,c,res.hit);}
  if(g.p[c].every(r=>r>LAST_TRACK)){g.winner=c;g.phase='over';res.win=true;}
  else{
    if(g.powers&&f>=0&&rlStarWorld(f)>=0)res.power=rlPower(g,c,i,rlStarWorld(f));
    // a strike was possible and another figure moved: the figure that had to strike goes back to its plate
    if(strikes.length&&!strikes.some(x=>x.i===i)){
      const v=strikes.reduce((a,b)=>b.from>a.from?b:a);
      res.penalty={c,i:v.i,from:v.from};g.p[c][v.i]=-1;if(g.sh&&g.sh[c])g.sh[c][v.i]=0;
    }
    if(g.die===6||(res.power&&res.power.kind==='star')){g.phase='roll';g.tries=0;res.again=true;}
    else rlNext(g);
  }
  return res;
}
// the computer: knock others off, come out, get safe, otherwise push the leading figure; avoid stopping in front of rivals
function rlBot(g){
  const c=rlColor(g),strikes=rlStrikes(g,g.die),moves=strikes.length?strikes:rlMoves(g,g.die);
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
const YC=[[253,253],[872,253],[872,872],[253,872]].map(p=>[p[0]*K,p[1]*K]);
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
function drawBoard(cv,img,bare){
  const g=cv.getContext('2d');
  g.fillStyle='#1a1612';g.fillRect(0,0,BW,BW);g.imageSmoothingQuality='high';
  /* the board is built in code on the exact 15 x 15 grid out of the artist's texture kit (1254 px picture: four corner textures, a stone patch, the compass) */
  g.save();g.scale(K,K);
  const tile=document.createElement('canvas');tile.width=tile.height=320;const tg=tile.getContext('2d');
  [[0,0,1,1],[160,0,-1,1],[0,160,1,-1],[160,160,-1,-1]].forEach(([x,y,fx,fy])=>{tg.save();tg.translate(x+(fx<0?160:0),y+(fy<0?160:0));tg.scale(fx,fy);tg.drawImage(img,235,215,160,160,0,0,160,160);tg.restore();});
  const stone=g.createPattern(tile,'repeat');
  g.fillStyle=stone;g.fillRect(0,0,1125,1125);
  const gold=(x,y,w,h,lw)=>{g.lineWidth=lw+4;g.strokeStyle='rgba(0,0,0,.55)';g.strokeRect(x,y,w,h);g.lineWidth=lw;const gr=g.createLinearGradient(x,y,x+w,y+h);gr.addColorStop(0,'#f0cf7a');gr.addColorStop(.5,'#a87a28');gr.addColorStop(1,'#e2bc62');g.strokeStyle=gr;g.strokeRect(x,y,w,h);};
  [[22,22,543,535,45,45],[688,22,547,535,664,45],[688,690,547,545,664,664],[22,690,543,545,45,664]].forEach(([sx,sy,sw,sh,dx,dy])=>{g.drawImage(img,sx,sy,sw,sh,dx,dy,416,416);gold(dx,dy,416,416,3);});
  g.drawImage(img,545,540,165,165,461,461,203,203);gold(461,461,203,203,3);
  gold(45,45,1035,1035,7);
  g.restore();
  /* the yards: a round plate of the arm stone with a gold lip, over the picture's own plate */
  YC.forEach(([x,y])=>{const R=150*K;g.save();g.beginPath();g.arc(x,y,R,0,7);g.clip();g.save();g.scale(K,K);g.fillStyle=stone;g.fillRect(0,0,1125,1125);g.restore();
    const sh=g.createRadialGradient(x,y,R*.6,x,y,R);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(0,0,0,.5)');g.fillStyle=sh;g.fillRect(x-R,y-R,2*R,2*R);g.restore();
    const lip=g.createLinearGradient(x-R,y-R,x+R,y+R);lip.addColorStop(0,'#f0cf7a');lip.addColorStop(.5,'#9a6f24');lip.addColorStop(1,'#e2bc62');
    g.lineWidth=10;g.strokeStyle='rgba(0,0,0,.5)';g.beginPath();g.arc(x,y,R+3,0,7);g.stroke();g.lineWidth=7;g.strokeStyle=lip;g.beginPath();g.arc(x,y,R,0,7);g.stroke();g.lineWidth=2;g.strokeStyle='rgba(232,200,114,.7)';g.beginPath();g.arc(x,y,R-12,0,7);g.stroke();});
  /* a round plate of dark stone with a gold rim: it lights up under a figure */
  /* a field is a shallow carved well: a bronze lip lit from the upper left, an inner shadow on the lit side, a lit wall on the far side,
     and a floor of dark stone or, for the coloured fields, a gemstone inlay. The light is fixed in the world, so the shading is right from every side. */
  const disc=(c,r,col,star)=>{
    const [x,y]=cellXY(c,r),rad=S*.37,arc=(rr,a0,a1,w,st)=>{g.lineWidth=w;g.strokeStyle=st;g.beginPath();g.arc(x,y,rr,a0,a1);g.stroke();};
    g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.arc(x+3,y+6,rad+7,0,7);g.fill();                       // the shadow the lip throws on the slab
    const lip=g.createLinearGradient(x-rad,y-rad,x+rad,y+rad);lip.addColorStop(0,'#f0cf7a');lip.addColorStop(.45,'#b8892e');lip.addColorStop(1,'#4a3414');
    arc(rad+2,0,7,8,lip);arc(rad+6,0,7,1.5,'rgba(0,0,0,.45)');                                           // the lip and its thin dark edge
    const fl=g.createRadialGradient(x-rad*.3,y-rad*.35,2,x,y,rad);
    if(col){fl.addColorStop(0,rgb(col,1,1.2));fl.addColorStop(.6,rgb(col,1,.72));fl.addColorStop(1,rgb(col,1,.38));}else{fl.addColorStop(0,'#4b443b');fl.addColorStop(1,'#1d1a16');}
    g.fillStyle=fl;g.beginPath();g.arc(x,y,rad-1,0,7);g.fill();
    arc(rad-5,Math.PI*.9,Math.PI*1.6,10,'rgba(0,0,0,.6)');                                              // inner shadow under the north-west lip
    arc(rad-3,Math.PI*-.05,Math.PI*.55,4,'rgba(255,232,170,.4)');                                        // the lit far wall (south-east)
    if(col){g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.ellipse(x-rad*.32,y-rad*.4,rad*.22,rad*.1,-.6,0,7);g.fill();}   // a small glint on the inlay
    if(star){const sc=Array.isArray(star)?star:null;if(sc)arc(rad-9,0,7,3,rgb(sc,.9,1.45));g.fillStyle=sc?rgb(sc,.95,1.4):'rgba(232,200,114,.85)';g.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,rr=k%2?8:19;g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);}g.closePath();g.fill();}
  };
  if(bare)return;                                                                          // the 3D scene carves its own fields
  TRACK.forEach((c,i)=>disc(c[0],c[1],i%13===12?COL[((i+1)/13)%4]:null,i%13===7?COL[Math.floor(i/13)]:false));
  for(let k=1;k<=4;k++)for(let w=0;w<4;w++){const c=LANEC[w](k);disc(c[0],c[1],COL[w]);}
  YC.forEach((y,i)=>{const [x,yy]=y,c=COL[i];
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([dx,dy])=>{const px=x+dx*PADO,py=yy+dy*PADO;g.fillStyle='rgba(0,0,0,.45)';g.beginPath();g.arc(px,py,S*.4,0,7);g.fill();g.strokeStyle=rgb(c,1,1.1);g.lineWidth=6;g.beginPath();g.arc(px,py,S*.34,0,7);g.stroke();g.fillStyle=rgb(c,.28,.7);g.beginPath();g.arc(px,py,S*.3,0,7);g.fill();});
  });
}

/* ═══ the stage: built once, kept alive, put back into the table screen after every render ═══ */
const CSS=`
.rls{position:relative;width:100%;height:100%;min-height:260px;overflow:hidden;border-radius:18px;background:radial-gradient(ellipse at 50% 45%,#0e1c18 0%,#050a0c 100%);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.rls-bdstrip{position:absolute;left:0;display:flex;pointer-events:none;will-change:transform}
.rls-bd{flex:none;height:100%;background-size:100% 100%;background-position:center bottom;position:relative;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 25%,#000 75%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 25%,#000 75%,transparent 100%)}
.rls-bd::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#04070a 0,rgba(4,7,10,0) 22%,rgba(4,7,10,0) 70%,rgba(7,6,5,.85) 100%)}
.rls-sky{position:absolute;inset:0;overflow:hidden;background:linear-gradient(#03060a 0,#09161a calc(var(--hz,-400px) - 220px),#2b2216 calc(var(--hz,-400px) - 18px),#15100a calc(var(--hz,-400px) + 4px),#070605 100%)}
.rls-stage{position:absolute;inset:0;perspective:2600px;perspective-origin:50% 50%;overflow:hidden}
.rls-ground{position:absolute;left:-6100px;top:-6100px;width:14000px;height:14000px;transform:translateZ(-60px);background:radial-gradient(circle at 50% 50%,#241a11 0,#17100a 18%,#0b0805 38%,rgba(5,4,3,0) 50%),repeating-linear-gradient(90deg,rgba(0,0,0,.18) 0 90px,rgba(255,220,160,.025) 90px 180px);pointer-events:none}
.rls-pf{position:absolute;background:linear-gradient(180deg,#5a4020 0,#33230f 18%,#1c130a 100%);box-shadow:inset 0 0 40px rgba(0,0,0,.6)}
.rls-pf::before{content:"";position:absolute;left:0;right:0;top:0;height:7px;background:linear-gradient(#e0b862,#8a6528)}
.rls-pf.s,.rls-pf.n{width:1800px;height:60px}.rls-pf.e,.rls-pf.w{width:60px;height:1800px}
.rls-pf.s{left:0;top:1800px;transform-origin:50% 0;transform:rotateX(-90deg)}
.rls-pf.n{left:0;top:-60px;transform-origin:50% 100%;transform:rotateX(90deg)}
.rls-pf.e{left:1800px;top:0;transform-origin:0 50%;transform:rotateY(90deg)}
.rls-pf.w{left:-60px;top:0;transform-origin:100% 50%;transform:rotateY(-90deg)}
.rls-pf.e::before,.rls-pf.w::before{left:0;right:auto;top:0;bottom:0;width:7px;height:auto}
.rls-cam{position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d;will-change:transform}
.rls-board{position:absolute;left:-900px;top:-900px;width:1800px;height:1800px;transform-style:preserve-3d}
.rls-floor{position:absolute;left:0;top:0;width:1800px;height:1800px}
.rls .bb{position:absolute;transform-origin:50% 100%;transform:rotateZ(calc(var(--r,0) * -1deg)) rotateX(calc(var(--t) * -1deg)) translateY(calc(var(--lift,0) * -1px));pointer-events:none;will-change:transform}
.rls .bb img{display:block;width:100%;height:100%;pointer-events:none}
.rls .lm{filter:drop-shadow(0 6px 10px rgba(0,0,0,.55))}.rls .lmshadow{position:absolute;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.55),rgba(0,0,0,0) 70%);pointer-events:none}
.rls .fig{position:absolute;inset:0}.rls .fig img{position:absolute;inset:0}
.rls .fig .f30{opacity:var(--w30,0)}.rls .fig .f50{opacity:var(--w50,0)}.rls .fig .f70{opacity:var(--w70,1)}
.rls .fld{position:absolute;border-radius:50%;pointer-events:none;z-index:1;mix-blend-mode:plus-lighter;background:radial-gradient(circle,var(--c2,#fff) 0%,var(--c,#fff) 46%,transparent 72%);box-shadow:0 0 14px 2px var(--c,#fff)}
.rls .pawn{pointer-events:auto;cursor:pointer}
.rls .pawn::before{content:"";position:absolute;left:-40%;right:-40%;top:-10%;bottom:-5%}
.rls-ring{position:absolute;width:40px;height:40px;margin:-20px;border-radius:50%;border:8px solid var(--c);box-shadow:0 0 40px var(--c),inset 0 0 30px var(--c);pointer-events:none;z-index:3;animation:rlsring .9s ease-out forwards}
@keyframes rlsring{from{transform:scale(.3);opacity:1}to{transform:scale(9);opacity:0}}
.rls-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.6),rgba(255,255,255,0) 70%);opacity:0;pointer-events:none;z-index:3}
.rls .pawn.thorns .fig{filter:drop-shadow(0 0 10px #6dff9c) drop-shadow(0 0 24px #1f9a52)}
.rls .shadow{position:absolute;width:62px;height:26px;margin:-13px 0 0 -31px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.85),rgba(0,0,0,.5) 55%,rgba(0,0,0,0) 78%);pointer-events:none;z-index:3}
.rls .cast{position:absolute;width:150px;height:40px;margin:-20px 0 0 -26px;border-radius:50%;background:radial-gradient(ellipse at 22% 50%,rgba(0,0,0,.5),rgba(0,0,0,0) 70%);transform:rotate(38deg);transform-origin:17% 50%;pointer-events:none;z-index:2;filter:blur(2px)}
.rls .target{position:absolute;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:7px solid #fff;box-shadow:0 0 24px currentColor,inset 0 0 24px currentColor;animation:rlspulse 1s ease-in-out infinite;pointer-events:none}
@keyframes rlspulse{50%{transform:scale(1.14);opacity:.7}}
.rls .arrow{position:absolute;width:70px;height:70px;margin-left:-35px;animation:rlsbob .7s ease-in-out infinite;pointer-events:none}
@keyframes rlsbob{50%{transform:translateY(-14px)}}
.rls-fx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
.rls-die3{position:absolute;left:0;top:0;width:96px;height:96px;margin:-48px 0 0 -48px;transform-style:preserve-3d;display:none;pointer-events:none}
.rls-dshadow{position:absolute;left:0;top:0;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,.7),rgba(0,0,0,0) 68%);display:none;pointer-events:none}
.rls-cube3{position:absolute;inset:0;transform-style:preserve-3d}
.rls-cube3 .f{position:absolute;inset:0;border-radius:11px;background:linear-gradient(150deg,#2a231a,#0a0806);box-shadow:inset 0 0 0 2px #7a5d22,inset 0 0 16px rgba(0,0,0,.75);display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);padding:14px;backface-visibility:hidden}
.rls-cube3 .f1{transform:translateZ(48px)}.rls-cube3 .f6{transform:rotateY(180deg) translateZ(48px)}.rls-cube3 .f3{transform:rotateY(90deg) translateZ(48px)}.rls-cube3 .f4{transform:rotateY(-90deg) translateZ(48px)}.rls-cube3 .f2{transform:rotateX(90deg) translateZ(48px)}.rls-cube3 .f5{transform:rotateX(-90deg) translateZ(48px)}
.rls-cube3 .pip{width:15px;height:15px;border-radius:50%;justify-self:center;align-self:center;background:radial-gradient(circle at 35% 30%,#fff1b8,#d7a845 55%,#7a5518);box-shadow:0 0 5px rgba(240,200,110,.45)}
.rls-cube3 .f1 .pip{width:24px;height:24px;background:radial-gradient(circle,#fff6c8,#f0c050 45%,#a06a18 80%);box-shadow:0 0 12px rgba(255,210,110,.6)}
.rls-win{position:fixed;inset:0;width:100%;height:100%;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border:0;padding:16px;background-size:cover;background-position:center;cursor:pointer;font-family:Cormorant,Georgia,serif;color:#f4ebd0;animation:rlsWin .9s ease-out both}
.rls-win img{height:46%;max-height:340px;filter:drop-shadow(0 18px 24px #000);animation:rlsRise 1.2s ease-out both}
.rls-win strong{font-size:clamp(30px,7vw,66px);text-align:center;text-shadow:0 3px 18px #000}
.rls-win span{font-size:clamp(16px,3vw,24px);text-shadow:0 2px 8px #000}
@keyframes rlsWin{from{opacity:0}to{opacity:1}}@keyframes rlsRise{from{transform:translateY(40px) scale(.9);opacity:0}to{transform:none;opacity:1}}
.rls-shout{position:absolute;left:0;right:0;top:22%;text-align:center;font:700 clamp(34px,9vw,84px) Cormorant,Georgia,serif;opacity:0;pointer-events:none;z-index:5;text-shadow:0 4px 0 #2a1500,0 0 40px #000}
.rls-shout.show{animation:rlssh 1.4s ease-out forwards}
@keyframes rlssh{0%{transform:scale(.3);opacity:0}15%{transform:scale(1.1);opacity:1}75%{opacity:1}100%{transform:scale(1);opacity:0}}
.rls-view{position:absolute;right:10px;top:10px;z-index:6;min-height:40px;padding:0 14px;border-radius:12px;border:1px solid rgba(212,168,67,.6);background:rgba(8,16,20,.82);color:#e6c36a;font:700 .8rem system-ui,sans-serif;cursor:pointer}
`;
const st={root:null,ready:null,img:null,pieces:[[],[],[],[]],all:[],FLD:new Map(),tweens:[],parts:[],busy:false,
  follow:true,heading:0,hdg:0,bump:0,focus:null,snd:true,fast:false,g:null,onPick:null,choices:[],timeScale:1,shakeT:0,tilt:14,cx:900,cy:900,f:.3,
  tgt:{fx:900,fy:900,f:.3,tilt:14,rot:0,persp:2600,sy:0},cur:{fx:900,fy:900,f:.3,tilt:14,rot:0,persp:2600,sy:0},last:0,ac:null,game:0};
const $q=(sel)=>st.root.querySelector(sel);
function mk(cls,w,h){const d=document.createElement('div');d.className=cls;if(w)d.style.width=w+'px';if(h)d.style.height=h+'px';st.board.appendChild(d);return d;}

function tween(dur,fn){return new Promise(res=>{if(st.fast)dur=.001;st.tweens.push({t:0,dur,fn,res});});}
const wait=s=>tween(s,()=>{});
function ctx(){try{if(!st.ac){st.ac=new (window.AudioContext||window.webkitAudioContext)();
    // one short stone-hall reverb for everything (a decaying noise impulse)
    const sr=st.ac.sampleRate,len=Math.floor(sr*1.4),buf=st.ac.createBuffer(2,len,sr);for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
    const conv=st.ac.createConvolver();conv.buffer=buf;const wet=st.ac.createGain();wet.gain.value=.22;conv.connect(wet).connect(st.ac.destination);st.verb=conv;}
  st.ac.resume();return st.ac;}catch(e){return null;}}
function out(g,wet=.5){const ac=st.ac;g.connect(ac.destination);if(st.verb&&wet>0){const w=ac.createGain();w.gain.value=wet;g.connect(w).connect(st.verb);}}
function noise(ac,dur){const b=ac.createBuffer(1,Math.floor(ac.sampleRate*dur),ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const n=ac.createBufferSource();n.buffer=b;return n;}
function env(g,t,a,d,v){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d);}
// a plain tone (kept for small things)
function tone(f,d,type='triangle',v=.14,to){
  if(!st.snd)return;const ac=ctx();if(!ac)return;
  const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);env(g,t,.005,d,v);o.connect(g);out(g,.2);o.start(t);o.stop(t+d+.05);
}
// crystal on stone: a short filtered click and a small body
function sndStep(k=0){
  if(!st.snd)return;const ac=ctx();if(!ac)return;const t=ac.currentTime,n=noise(ac,.08),bp=ac.createBiquadFilter(),g=ac.createGain();
  bp.type='bandpass';bp.frequency.value=1900+k*40+rand(-120,120);bp.Q.value=4;env(g,t,.002,.07,.5);n.connect(bp).connect(g);out(g,.3);n.start(t);
  const o=ac.createOscillator(),g2=ac.createGain();o.type='sine';o.frequency.setValueAtTime(190,t);o.frequency.exponentialRampToValueAtTime(110,t+.09);env(g2,t,.003,.09,.35);o.connect(g2);out(g2,.25);o.start(t);o.stop(t+.15);
}
// a die on wood: a few soft hollow knocks that get quieter, no hiss (the times come from the 3D throw)
function sndDie(times){
  if(!st.snd)return;const ac=ctx();if(!ac)return;const t0=ac.currentTime;
  const hits=times&&times.length?times:[.2,.45,.62,.74];
  hits.forEach((dt,i)=>{const v=.42*Math.pow(.55,i);
    const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(250-i*14,t0+dt);o.frequency.exponentialRampToValueAtTime(100,t0+dt+.07);env(g,t0+dt,.002,.1,v);o.connect(g);out(g,.16);o.start(t0+dt);o.stop(t0+dt+.16);
    const o2=ac.createOscillator(),g2=ac.createGain();o2.type='triangle';o2.frequency.setValueAtTime(780,t0+dt);o2.frequency.exponentialRampToValueAtTime(430,t0+dt+.03);env(g2,t0+dt,.001,.035,v*.25);o2.connect(g2);out(g2,.08);o2.start(t0+dt);o2.stop(t0+dt+.08);});
}
// a figure thrown home: a deep stone thud, a glass ring, air
function sndKnock(){
  if(!st.snd)return;const ac=ctx();if(!ac)return;const t=ac.currentTime;
  const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(38,t+.5);env(g,t,.004,.55,.9);o.connect(g);out(g,.45);o.start(t);o.stop(t+.7);
  const n=noise(ac,.5),lp=ac.createBiquadFilter(),g2=ac.createGain();lp.type='lowpass';lp.frequency.setValueAtTime(900,t);lp.frequency.exponentialRampToValueAtTime(200,t+.4);env(g2,t,.01,.4,.5);n.connect(lp).connect(g2);out(g2,.4);n.start(t);
  [1568,2349].forEach((f,i)=>{const r=ac.createOscillator(),gg=ac.createGain();r.type='sine';r.frequency.value=f;env(gg,t+.05+i*.04,.004,.9,.07);r.connect(gg);out(gg,.6);r.start(t+.05);r.stop(t+1.1);});
  const w=noise(ac,.9),bp=ac.createBiquadFilter(),gw=ac.createGain();bp.type='bandpass';bp.Q.value=.8;bp.frequency.setValueAtTime(300,t+.25);bp.frequency.exponentialRampToValueAtTime(2400,t+.9);env(gw,t+.25,.35,.5,.18);w.connect(bp).connect(gw);out(gw,.5);w.start(t+.25);
}
// the four worlds wake: each its own small motif
function sndPower(w){
  if(!st.snd)return;const ac=ctx();if(!ac)return;const t=ac.currentTime;
  const bell=(f,at,len,v,type='sine')=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;env(g,t+at,.006,len,v);o.connect(g);out(g,.6);o.start(t+at);o.stop(t+at+len+.1);};
  if(w===0){[392,587,784].forEach((f,i)=>bell(f,i*.11,1.1,.16,'triangle'));}                  // the Wilds: wooden chimes
  else if(w===1){bell(880,0,1.8,.2);bell(1760,0,1.2,.08);bell(1318,.18,1.6,.12);}               // the Observatory: a bronze bell
  else if(w===2){const n=noise(ac,.8),bp=ac.createBiquadFilter(),g=ac.createGain();bp.type='bandpass';bp.Q.value=.7;bp.frequency.setValueAtTime(500,t);bp.frequency.exponentialRampToValueAtTime(3000,t+.6);env(g,t,.2,.5,.22);n.connect(bp).connect(g);out(g,.5);n.start(t);bell(196,.1,1.6,.12,'triangle');bell(294,.1,1.6,.08,'triangle');}   // the Archive: pages and a low voice
  else{const n=noise(ac,.05),hp=ac.createBiquadFilter(),g=ac.createGain();hp.type='highpass';hp.frequency.value=3000;env(g,t,.001,.05,.6);n.connect(hp).connect(g);out(g,.2);n.start(t);[2093,2637,3136,2349,3520].forEach((f,i)=>bell(f,.12+i*.045,.35,.05));}   // the Vaults: an iron latch and a rush of coins
}
// something good: three soft rising notes
function sndChime(){[523,659,784].forEach((f,k)=>setTimeout(()=>{if(!st.snd)return;const ac=ctx();if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=f;env(g,t,.01,.7,.12);o.connect(g);out(g,.6);o.start(t);o.stop(t+.9);},k*120));}
// the win: a slow swell of a warm chord
function sndWin(){
  if(!st.snd)return;const ac=ctx();if(!ac)return;const t=ac.currentTime;
  [262,330,392,523].forEach((f,i)=>[1,1.004].forEach(m=>{const o=ac.createOscillator(),g=ac.createGain(),lp=ac.createBiquadFilter();o.type='sawtooth';o.frequency.value=f*m;lp.type='lowpass';lp.frequency.value=1100;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.06,t+1.4);g.gain.exponentialRampToValueAtTime(.0001,t+3.8);o.connect(lp).connect(g);out(g,.7);o.start(t+i*.07);o.stop(t+4);}));
  [1046,1318,1568].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f;env(g,t+1.2+i*.2,.01,1.6,.05);o.connect(g);out(g,.8);o.start(t+1.2+i*.2);o.stop(t+3.2+i*.2);});
}
function shout(t,col){const e=$q('.rls-shout');clearTimeout(e._t);e.textContent=t;e.style.color=col||'#ffe3a0';e.classList.remove('show');void e.offsetWidth;e.classList.add('show');e._t=setTimeout(()=>{e.classList.remove('show');e.textContent='';},1500);}

/* the fields light up under a figure and leave a fading trail */
const fieldKey=(x,y)=>{let b=null,d=1e9;for(const k of st.FLD.keys()){const f=st.FLD.get(k),q=Math.hypot(f.x-x,f.y-y);if(q<d){d=q;b=k;}}return b;};
function lightAt(x,y,c,v=1){const f=st.FLD.get(fieldKey(x,y));if(!f)return;if(f.col!==c){f.col=c;f.e.style.setProperty('--c',rgb(COL[c],1,1.2));f.e.style.setProperty('--c2',rgb(COL[c],.9,1.5));}f.lit=Math.max(f.lit,v);if(v>=1)f.flash=1;}
function fieldsUpdate(dt){
  st.FLD.forEach(f=>{let tgt=0;
    for(const h of st.all)if(h.rel>=0&&!h.moving&&h.on&&Math.abs(h.x-f.x)<10&&Math.abs(h.y-f.y)<10){tgt=1;lightAt(f.x,f.y,h.color,0);}
    f.lit=f.lit>tgt?Math.max(tgt,f.lit-dt*.45):Math.min(tgt,f.lit+dt*3);
    f.flash=Math.max(0,f.flash-dt*2.6);if(st.gl){st.gl.field(f.key,f);return;}f.e.style.opacity=f.lit.toFixed(3);
    f.e.style.transform=f.flash>0?'scale('+(1+f.flash*.5).toFixed(3)+')':'';f.e.style.filter=f.flash>0?'brightness('+(1+f.flash*1.4).toFixed(2)+')':'';});
}
// the figure pictures are 360x540 shown at 120x180 board pixels; the centre of the base sits 77 percent of the way down
const SPW=190,SPH=285,SPA=.72;
function place(h){
  if(st.gl){st.gl.place(h);return;}
  h.el.style.left=(h.x-SPW/2)+'px';h.el.style.top=(h.y-SPA*SPH)+'px';
  h.el.style.setProperty('--lift',h.lift);
  h.sh.style.left=h.x+'px';h.sh.style.top=(h.y+2)+'px';h.sh.style.transform=`scale(${Math.max(.45,1-h.lift/260)})`;h.sh.style.opacity=Math.max(.3,1-h.lift/200);
  h.cs.style.left=(h.x+4+h.lift*.06)+'px';h.cs.style.top=(h.y+3+h.lift*.05)+'px';h.cs.style.opacity=Math.max(.15,.9-h.lift/260);h.cs.style.transform=`rotate(38deg) scaleX(${1+h.lift/200})`;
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
    t.fx=h.x;t.fy=h.y;t.f=f0*(w<hh?1.7:1.9);t.tilt=70;t.rot=st.heading;t.persp=720;t.sy=hh*.12;
  }else{t.fx=900;t.fy=900;t.f=f0;t.tilt=14;t.rot=0;t.persp=2600;t.sy=0;}
}
function camFrame(){
  const k=.08,c=st.cur,t=st.tgt;
  for(const a of['fx','fy','f','tilt','persp','sy'])c[a]+=(t[a]-c[a])*k;
  const d=((t.rot-c.rot+540)%360)-180;c.rot+=d*k*1.1;
  st.bump=Math.max(0,st.bump-.025);
  st.cam.style.transform=`translateY(${c.sy.toFixed(1)}px) scale(${(c.f*(1+st.bump*.12)).toFixed(4)}) rotateX(${c.tilt}deg) rotateZ(${c.rot}deg) translate(${-(c.fx-900)}px,${-(c.fy-900)}px)`;
  st.stageEl.style.perspective=c.persp.toFixed(0)+'px';
  // the horizon of the table: where the board plane vanishes on the screen (far above the frame in the overview)
  const hz=st.root.clientHeight/2+c.sy-c.persp/Math.tan(Math.max(.05,c.tilt*Math.PI/180));st.sky.style.setProperty('--hz',Math.max(-4000,Math.min(4000,hz)).toFixed(0)+'px');
  // the backdrop stands where the far edge of the table fades out; it turns with the camera like a painted panorama (azimuth = -rotation)
  if(c.tilt>40){
    // where the far edge of the table (5800 board pixels beyond its centre, straight ahead) falls on the screen
    const th=c.tilt*Math.PI/180,rr=c.rot*Math.PI/180,yb=(900-c.fx)*Math.sin(rr)+(900-c.fy)*Math.cos(rr)-5800;
    const hzv=Math.max(0,Math.min(st.root.clientHeight,st.root.clientHeight/2+(c.f*yb*Math.cos(th)+c.sy)*c.persp/(c.persp-c.f*yb*Math.sin(th))+20));
    const imgW=Math.min(1700,90*c.persp*Math.PI/180*.9),imgH=imgW/1.5,az=((-c.rot%360)+360)%360;
    st.strip.style.display='flex';st.strip.style.opacity=Math.min(1,(c.tilt-40)/14).toFixed(2);st.strip.style.height=imgH.toFixed(0)+'px';st.strip.style.top=(hzv+imgH*.12-imgH).toFixed(0)+'px';
    // each backdrop covers 120 degrees and overlaps its neighbours by 30, where they cross-fade; the first one starts at -150 degrees
    let i=0;for(const k of st.strip.children){k.style.width=(imgW*4/3).toFixed(0)+'px';k.style.marginLeft=i++?(-imgW/3).toFixed(0)+'px':'0';}
    st.strip.style.transform='translateX('+(st.root.clientWidth/2-(az+150)*imgW/90).toFixed(1)+'px)';
  }else st.strip.style.display='none';
  st.board.style.setProperty('--t',c.tilt.toFixed(2));
  const el=90-c.tilt;   // how high the camera looks down from: 76 degrees in the overview, about 30 in the chase
  st.board.style.setProperty('--w30','1');st.board.style.setProperty('--w50',Math.max(0,Math.min(1,(el-30)/20)).toFixed(3));st.board.style.setProperty('--w70',Math.max(0,Math.min(1,(el-50)/20)).toFixed(3));   // stacked: the low view is always there, the higher ones fade in over it (no ghosting)
  if(st.follow&&st.focus)aim('follow',st.focus);
}
/* sparks and dust in screen space */
function boardToScreen(x,y,lift=0){
  if(st.gl)return st.gl.toScreen(x,y,lift);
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
  const dt=Math.min(.05,(now-(st.last||now))/1000)*st.timeScale*(st.speed||1);st.last=now;
  for(let i=st.tweens.length-1;i>=0;i--){const w=st.tweens[i];w.t+=dt;const k=Math.min(1,w.t/w.dur);w.fn(k);if(k>=1){st.tweens.splice(i,1);w.res();}}
  st.all.forEach((h,i)=>{if(!h.on)return;if(!h.moving){h.lift=st.choices.includes(h)?Math.abs(Math.sin(now/180+i))*26:Math.sin(now/420+i)*1.5;}place(h);});
  fieldsUpdate(dt);
  if(st.gl&&st.introDue&&st.g&&!document.querySelector('.game-intro')){   // after the app's title card
   st.introDue=false;st.gl.intro();}
  if(st.gl)st.gl.frame(dt,now);else{
  if(!st.follow||!st.focus)aim('island');
  camFrame();
  if(st.shakeT>0){st.shakeT-=.016;st.cam.style.transform+=` translate(${(Math.random()-.5)*14}px,${(Math.random()-.5)*14}px)`;}}
  fxFrame(dt);
}

/* ═══ the 3D die ═══ */
const DIE_POS={1:[[2,2]],2:[[1,1],[3,3]],3:[[1,1],[2,2],[3,3]],4:[[1,1],[1,3],[3,1],[3,3]],5:[[1,1],[1,3],[2,2],[3,1],[3,3]],6:[[1,1],[2,1],[3,1],[1,3],[2,3],[3,3]]};
const DIE_TO={1:[0,0],2:[-90,0],3:[0,-90],4:[0,90],5:[90,0],6:[0,180]};
// the die is thrown in the world: from the corner of the player whose turn it is onto the centre compass, about eight tenths of a field wide
async function roll(n,c){
  st.busy=true;
  if(st.gl){st.gl.skip();st.introDue=false;await st.gl.roll(n,c,{tween,wait,sndDie,burst});st.busy=false;return;}
  const d=$q('.rls-die3'),cube=$q('.rls-cube3'),sh=$q('.rls-dshadow');d.style.display='block';sh.style.display='block';
  const from=c!=null&&YC[c]?[YC[c][0]+rand(-60,60),YC[c][1]+rand(-60,60)]:[900,900],to=[900+rand(-40,40),900+rand(-40,40)];
  const t=DIE_TO[n],sx=(rand(0,1)<.5?-1:1)*(720+rand(0,360)),sy=(rand(0,1)<.5?-1:1)*(720+rand(0,360)),sz=(rand(0,1)<.5?-1:1)*(360+rand(0,360));
  sndDie();
  await tween(1.15,k=>{
    const e=ease(k),x=from[0]+(to[0]-from[0])*e,y=from[1]+(to[1]-from[1])*e,z=48+Math.abs(Math.sin(Math.pow(k,.8)*Math.PI*2.7))*(1-k)*170;
    d.style.transform=`translate3d(${x}px,${y}px,${z}px)`;
    cube.style.transform=`rotateX(${t[0]+(1-e)*sx}deg) rotateY(${t[1]+(1-e)*sy}deg) rotateZ(${(1-e)*sz}deg)`;
    sh.style.transform=`translate(${x}px,${y}px) scale(${1+z/260})`;sh.style.opacity=Math.max(.25,.9-z/260);
  });
  d.style.transform=`translate3d(${to[0]}px,${to[1]}px,48px)`;cube.style.transform=`rotateX(${t[0]}deg) rotateY(${t[1]}deg)`;sh.style.transform=`translate(${to[0]}px,${to[1]}px)`;sh.style.opacity=.9;
  burst(to[0],to[1],10,['#d9c9a0','#fff3d0'],.35,6);
  await wait(.8);d.style.display='none';sh.style.display='none';st.busy=false;
}

/* ═══ moving figures ═══ */
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
async function hop(h,rel,high=60,dur=.3){
  const a=[h.x,h.y],b=posOf(h,rel);h.moving=true;
  await tween(dur,k=>{h.x=a[0]+(b[0]-a[0])*k;h.y=a[1]+(b[1]-a[1])*k;h.lift=Math.sin(k*Math.PI)*high;});
  h.rel=rel;h.lift=0;h.moving=false;lightAt(h.x,h.y,h.color,1);sndStep(rel);
  await tween(.12,k=>{h.sqx=1+Math.sin(k*Math.PI)*.1;h.sqy=1-Math.sin(k*Math.PI)*.12;h.el.style.transform=`rotateZ(calc(var(--r,0) * -1deg)) rotateX(calc(var(--t) * -1deg)) scaleY(${1-Math.sin(k*Math.PI)*.12}) scaleX(${1+Math.sin(k*Math.PI)*.1})`;});h.el.style.transform='';h.sqx=h.sqy=1;
}
// a figure is sent home: a shockwave in the attacker's colour, a flash, a punch of the camera, then the flight home
function impact(x,y,col,big){
  if(st.gl)st.gl.impact(x,y,col,big);
  const ring=document.createElement('div');ring.className='rls-ring';ring.style.left=x+'px';ring.style.top=y+'px';ring.style.setProperty('--c',col);st.board.appendChild(ring);setTimeout(()=>ring.remove(),1000);
  const fl=$q('.rls-flash');if(fl&&fl.animate&&!st.fast)fl.animate([{opacity:big?.85:.55},{opacity:0}],{duration:520,easing:'ease-out'});
  st.bump=big?1:.6;
}
async function knockOff(h,by,rev){
  const start=[h.x,h.y],home=yardPad(h.color,h.k),dir=[start[0]-900,start[1]-900],len=Math.hypot(...dir)||1;
  const acol=WORLD[by!=null?by:h.color].css;impact(h.x,h.y,acol,!!rev);if(st.gl)st.gl.fx(by!=null?by:h.color,h.x,h.y,rev?1.4:1);
  st.timeScale=.4;st.shakeT=rev?1:.7;shout(rev?'Revenge!':'Sent home!',rev?'#ffb347':acol);sndKnock();burst(h.x,h.y,40,['#ffd36b','#fff','#ff9a3a'],1.4,60);
  h.moving=true;
  await tween(1,k=>{h.x=start[0]+dir[0]/len*k*620;h.y=start[1]+dir[1]/len*k*620;h.lift=Math.sin(k*Math.PI*.9)*360;h.spin=k*900;h.el.firstElementChild.style.transform=`rotate(${k*900}deg)`;});
  st.timeScale=1;h.spin=0;h.el.firstElementChild.style.transform='';
  h.x=home[0];h.y=home[1];
  await tween(.8,k=>{h.lift=(1-ease(k))*420;});
  h.lift=0;h.moving=false;h.rel=-1;burst(h.x,h.y,22,['#fff','#ffe3b0'],.7,10);
}
/* the powers of the worlds */
const PW_NAME=['Thorns','Starlight','Summon','Plunder'];
async function throwBack(v,to,by,rev){
  if(to<0){await knockOff(v,by,rev);return;}
  const a=[v.x,v.y],b=posOf(v,to);v.moving=true;st.shakeT=.45;sndKnock();burst(v.x,v.y,26,['#ffb35a','#fff'],1.1,50);
  await tween(1,k=>{v.x=a[0]+(b[0]-a[0])*k;v.y=a[1]+(b[1]-a[1])*k;v.lift=Math.sin(k*Math.PI)*320;v.spin=k*540;v.el.firstElementChild.style.transform=`rotate(${k*540}deg)`;});
  v.spin=0;v.el.firstElementChild.style.transform='';v.rel=to;v.lift=0;v.moving=false;lightAt(v.x,v.y,v.color,1);burst(v.x,v.y,16,['#fff','#ffd9a0'],.6,10);tone(220,.3,'sine',.2);
}
async function power(r,h){
  const p=r.power,col=WORLD[p.w].css;
  shout(PW_NAME[p.w]+'!',col);burst(h.x,h.y,34,[col,'#fff'],1.1,60);
  sndPower(p.w);
  if(st.gl){
    if(p.kind==='summon'){const q=posOf(st.pieces[p.c][p.i],0);st.gl.power('summon',q[0],q[1]);}
    else if(p.kind==='plunder'){const v=st.pieces[p.c][p.i];st.gl.power('plunder',v.x,v.y,h.x,h.y);}
    else st.gl.power(p.kind,h.x,h.y);}
  await wait(st.gl?.9:.55);
  if(p.kind==='thorns'){h.shield=true;h.el.classList.add('thorns');}
  else if(p.kind==='summon'){const f=st.pieces[p.c][p.i];await hop(f,0,150,.7);if(p.hit)await knockOff(st.pieces[p.hit.c][p.hit.i],p.c,p.revenge);}
  else if(p.kind==='plunder'){await throwBack(st.pieces[p.c][p.i],p.to,r.c,p.revenge);}
}
// a shield glows on a figure until its owner's next turn
function shields(g){st.all.forEach(h=>{h.shield=!!(g&&g.sh&&g.sh[h.color]&&g.sh[h.color][h.k]);h.el.classList.toggle('thorns',h.shield);});}
/* shows what rlMove just did (the game state already holds the result) */
// turn the chase view the way the figure is about to walk
function face(h,to){const dx=to[0]-h.x,dy=to[1]-h.y;if(Math.hypot(dx,dy)>8)st.hdg=Math.atan2(dx,dy);if(Math.hypot(dx,dy)>8)st.heading=-Math.atan2(dx,-dy)*180/Math.PI;}
async function move(r){
  const game=st.game;st.busy=true;clearChoices();if(st.gl)st.gl.skip();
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
  else if(r.to>LAST_TRACK&&r.from<=LAST_TRACK){shout('Safe home!',WORLD[r.c].css);if(st.gl)st.gl.fx(r.c,h.x,h.y,.8);burst(h.x,h.y,30,['#ffe3a0','#fff3d0',WORLD[r.c].css],1,70);sndChime();}
  if(game!==st.game)return;
  setRel(h,r.to);
  if(r.power)await power(r,h);
  if(r.penalty&&game===st.game){const v=st.pieces[r.penalty.c][r.penalty.i];await knockOff(v,r.c,false);shout('Had to strike!','#ffb347');}
  if(r.win){st.focus=null;await win(r.c);}
  else await wait(.35);
  st.focus=null;st.busy=false;
}
// the winner's own world fills the screen, with the winning figure in front; a tap closes it (and it closes by itself)
function winScene(c){
  const root=document.body;
  const old=root.querySelector('.rls-win');if(old)old.remove();
  const bg=['wilds','observatory','archive','vaults'][c],el=document.createElement('button');
  el.type='button';el.className='rls-win';el.setAttribute('aria-label',NAMES[c]+' wins. Close');
  el.style.backgroundImage='linear-gradient(180deg,rgba(5,8,10,.35),rgba(5,8,10,.82)),url(assets/realms/bg_'+bg+'.webp)';
  el.innerHTML='<img src="assets/realms/hr_fig_'+NAMES[c].toLowerCase()+'_e30.webp" alt=""><strong></strong><span>All four figures are home</span>';
  el.querySelector('strong').textContent=WORLD[c].sub+' wins!';el.querySelector('strong').style.color=WORLD[c].css;
  const close=()=>el.remove();el.addEventListener('click',close);setTimeout(close,9000);
  root.appendChild(el);
}
async function win(c){
  shout(WORLD[c].sub+' wins!',WORLD[c].css);
  if(st.gl)st.gl.winShow(c);
  sndWin();
  winScene(c);
  // the winner's world lights up, with warm motes rising from its plate and its fields (no confetti)
  const game=st.game,warm=['#ffe3a0','#fff3d0','#ffc870',WORLD[c].css];
  for(let k=0;k<8&&game===st.game;k++){const p=yardPad(c,k%4);burst(p[0],p[1],22,warm,.8,90+k*10);if(st.gl){st.gl.fx(c,p[0],p[1],.8);if(k%3===0)st.gl.fx(c,900,900,1.2);}st.bump=.5;await wait(.5);}
}
/* the figures that may move get an arrow; tapping one calls back */
function clearChoices(){st.choices=[];st.all.forEach(h=>{h.arrow.style.display='none';h.target.style.display='none';h.tx=null;});}
function choose(c,moves,cb){
  clearChoices();st.onPick=cb;
  st.choices=moves.map(m=>st.pieces[c][m.i]);
  moves.forEach(m=>{const h=st.pieces[c][m.i],p=posOf(h,m.to);h.tx=p[0];h.ty=p[1];h.target.style.left=p[0]+'px';h.target.style.top=p[1]+'px';h.target.style.display='block';h.arrow.style.display='block';});
}
/* sets every figure to what the game says, at once (a new game, or a screen that has just come back) */
function sync(g){
  st.game++;st.tweens.length=0;st.timeScale=1;st.busy=false;st.shakeT=0;clearChoices();
  const d=$q('.rls-die3'),ds=$q('.rls-dshadow');if(d)d.style.display='none';if(ds)ds.style.display='none';
  st.g=g;
  shields(g);
  // a new game opens with a flight past the four worlds; any tap, roll or move ends it
  {const fresh=!!g&&g.winner==null&&!g.moves&&g.p.every(a=>a.every(v=>v<0));if(st.gl)st.gl.skip();if(fresh&&!st.introPlayed)st.introDue=true;st.introPlayed=fresh;}
  st.all.forEach(h=>{const on=!!g&&g.colors.includes(h.color);h.on=on;h.el.style.display=on?'':'none';h.sh.style.display=on?'':'none';h.cs.style.display=on?'':'none';h.moving=false;setRel(h,on?g.p[h.color][h.k]:-1);});
}
const EYE='<svg viewBox="0 0 32 20" width="20" height="13" aria-hidden="true"><path d="M1 10C6 3 11 1 16 1s10 2 15 9c-5 7-10 9-15 9S6 17 1 10z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="10" r="4.5" fill="currentColor"/></svg>';
function setFollow(on){st.follow=!!on;const b=$q('.rls-view');if(b){b.innerHTML=EYE+'<span>Chase '+(st.follow?'on':'off')+'</span>';b.setAttribute('aria-pressed',st.follow);}if(!st.follow)st.focus=null;}

/* ═══ building the stage ═══ */
function build(){
  const st0=document.createElement('style');st0.textContent=CSS;document.head.appendChild(st0);
  const root=document.createElement('div');root.className='rls';
  root.innerHTML='<div class="rls-sky"><div class="rls-bdstrip"></div></div><div class="rls-stage"><div class="rls-cam"><div class="rls-board" style="--t:14"><div class="rls-ground"></div><div class="rls-pf s"></div><div class="rls-pf n"></div><div class="rls-pf e"></div><div class="rls-pf w"></div><canvas class="rls-floor" width="1800" height="1800"></canvas><div class="rls-dshadow"></div><div class="rls-die3"><div class="rls-cube3"></div></div></div></div></div><canvas class="rls-fx"></canvas><div class="rls-flash"></div><div class="rls-shout"></div><button class="rls-view" type="button" aria-pressed="true"></button>';
  st.root=root;root.addEventListener('pointerdown',()=>{if(st.gl)st.gl.skip();},true);
  st.stageEl=root.querySelector('.rls-stage');st.sky=root.querySelector('.rls-sky');st.strip=root.querySelector('.rls-bdstrip');st.ground=root.querySelector('.rls-ground');st.cam=root.querySelector('.rls-cam');st.board=root.querySelector('.rls-board');st.fx=root.querySelector('.rls-fx');
  const cube=root.querySelector('.rls-cube3');
  for(let v=1;v<=6;v++){const f=document.createElement('div');f.className='f f'+v;f.innerHTML=DIE_POS[v].map(([r,k])=>`<span class="pip" style="grid-row:${r};grid-column:${k}"></span>`).join('');cube.appendChild(f);}
  root.querySelector('.rls-view').addEventListener('click',e=>{e.stopPropagation();setFollow(!st.follow);});
  [...TRACK,...[0,1,2,3].flatMap(w=>[1,2,3,4].map(k=>LANEC[w](k)))].forEach(([c,r])=>{
    const [x,y]=cellXY(c,r),e=mk('fld',84,84);e.style.left=(x-42)+'px';e.style.top=(y-42)+'px';e.style.opacity=0;
    st.FLD.set(c+','+r,{e,lit:0,flash:0,col:-1,x,y,key:c+','+r});});
  /* a landmark of each world stands in its outer corner, upright like the figures, so the board has a skyline from every side */
  [['wilds',160,160,320],['observatory',1640,160,320],['archive',1640,1640,320],['vaults',160,1640,320]].forEach(([n,x,y,w])=>{
    const sh=mk('lmshadow',w*.8,w*.22);sh.style.left=(x-w*.4)+'px';sh.style.top=(y-w*.11)+'px';
    const e=mk('bb lm',w);e.style.left=(x-w/2)+'px';e.style.top=y+'px';
    const im=new Image();im.draggable=false;im.onload=()=>{e.style.top=(y-w*im.naturalHeight/im.naturalWidth)+'px';e.style.height=(w*im.naturalHeight/im.naturalWidth)+'px';};im.src=A+'lm_'+n+'.webp';e.appendChild(im);});
  const names=['green','yellow','blue','red'];
  for(let c=0;c<4;c++)for(let k=0;k<4;k++){
    const h={color:c,k,rel:-1,x:0,y:0,lift:0,on:true,moving:false};
    h.sh=mk('shadow');h.cs=mk('cast');h.el=mk('bb pawn',SPW,SPH);
    const fig=document.createElement('div');fig.className='fig';
    [30,50,70].forEach(e=>{const im=new Image();im.className='f'+e;im.src=A+'hr_fig_'+names[c]+'_e'+e+'.webp';im.draggable=false;fig.appendChild(im);});
    h.el.appendChild(fig);h.el.style.transformOrigin='50% '+(SPA*100)+'%';
    h.el.addEventListener('pointerdown',e=>{e.stopPropagation();if(st.choices.includes(h)&&st.onPick)st.onPick(h.k);});
    h.arrow=mk('arrow',70,70);h.arrow.innerHTML='<svg viewBox="0 0 70 70"><path d="M8 10H62L35 62Z" fill="#fff" stroke="#1c1204" stroke-width="6" stroke-linejoin="round"/></svg>';h.arrow.style.display='none';
    h.target=mk('target',112,112);h.target.style.display='none';h.target.style.color=WORLD[c].css;
    st.pieces[c].push(h);st.all.push(h);setRel(h,-1);
  }
  // the horizon: four backdrops, one beyond each world, turning with the camera like a painted panorama (north-east is the Observatory, then the Archive, the Vaults, the Wilds)
  const BD=[['bg_wilds',null],['bg_observatory','linear-gradient(180deg,#050a18 0,#0e1c3a 48%,#2b2a3a 78%,#14110d 100%)'],['bg_archive','linear-gradient(180deg,#0c0708 0,#2a1218 50%,#3a2418 80%,#120d09 100%)'],['bg_vaults','linear-gradient(180deg,#0a0706 0,#2a1410 50%,#3a1c10 82%,#110907 100%)']];
  const order=[1,2,3,0,1,2];   // wilds 0, observatory 1, archive 2, vaults 3: the strip starts at north (0 degrees) with the Observatory; one lead-in image for the wrap
  const lead=[3,0,1,2,3,0];   // centred on the compass points: north the Wilds, east the Observatory, south the Archive, west the Vaults
  lead.forEach(w=>{const d=document.createElement('div');d.className='rls-bd';d.dataset.w=w;d.style.background=BD[w][1]||'#0a1410';st.strip.appendChild(d);});
  BD.forEach((b,w)=>{const im=new Image();im.onload=()=>{st.strip.querySelectorAll('.rls-bd[data-w="'+w+'"]').forEach(d=>{d.style.backgroundImage='url('+im.src+')';d.style.backgroundSize='100% 100%';});};im.src=A+b[0]+'.webp';});
  setFollow(st.follow);
  st.ready=new Promise(ok=>{const im=new Image();im.onerror=ok;
    im.onload=async()=>{
      drawBoard(root.querySelector('.rls-floor'),im);
      // the real 3D scene (three.js): if the device cannot run it, the flat stage above carries on
      if(!/[?&]flat(=|&|$)/.test(location.search)){
        try{
          const bare=document.createElement('canvas');bare.width=bare.height=BW;drawBoard(bare,im,true);
          const m=await import('./realms-gl.js');
          st.gl=m.create({root,st,A,COL,WORLD,TRACK,LANEC,cellXY,yardPad:(c,k)=>yardPad(c,k),boardCanvas:bare,rand});
          st.stageEl.style.display='none';st.sky.style.display='none';
        }catch(e){st.gl=null;try{console.warn('Hidden Realms: 3D scene not available, using the flat stage',e);}catch(_){}}
      }
      ok();};
    im.src=A+'hr_tex.webp';});
  requestAnimationFrame(loop);
}
/* puts the stage into `el` (the table screen asks for this after every render) */
function mount(el){
  if(!st.root)build();
  if(st.root.parentNode!==el){el.innerHTML='';el.appendChild(st.root);}
  return st.ready;
}
window.RLS={debug:()=>({cur:{...st.cur},tgt:{...st.tgt},heading:st.heading}),mount,sync,shields,roll,move,choose,clearChoices,setFollow,shout,
  rules:{star:rlStarWorld,new:rlNew,moves:rlMoves,strikes:rlStrikes,roll:rlRoll,move:rlMove,bot:rlBot,color:rlColor,field:rlField,colors:rlColors,LAST_TRACK,LAST},
  names:NAMES,worlds:WORLD,colors:COL,
  get busy(){return st.busy;},
  get shown(){return st.g;},
  get mounted(){return !!(st.root&&st.root.isConnected);},
  set snd(v){st.snd=!!v;},
  set speed(v){st.speed=v>1?v:1;},
  set fast(v){st.fast=!!v;},
  get follow(){return st.follow;},
  get gl(){return st.gl;}};
})();
