/* ═══════ THE GAUNTLET — the castle run ═══════
   The Gauntlet the app offers: one runner each on the road to the castle gate. Roll, then stop safe or run on; a 1
   brings the shadow, which drags the runner back to where the turn began. Everybody waiting bets "safe" or "caught"
   before the run; three right bets earn a shield. The older ring-board modes stay in the main file, switched off by
   GT_LEGACY (nothing of theirs is used here).
   The rules are pure functions on a plain object (G.rn on one device, state.rn in an online room). Dice travel with
   the action, so every device sees the same game. */
let GT_LEGACY=false; // true: the older ring-board modes instead of this game
const RN_END=40,RN_SHIELD_AT=3,RN_CATA=4,RN_TRAP=4;
const RN_TILES={5:'cata',9:'trap',13:'swap',17:'cata',21:'trap',25:'swap',28:'cata',32:'trap',35:'swap',37:'trap'};
const RN_ICON={cata:'▲',trap:'▼',swap:'⇄'};
const RN_NAME={cata:'catapult',trap:'trapdoor',swap:'swap'};
const RN_COLORS=['#ff9a5a','#7fd0ff','#ffe066','#7fe08a','#ff8ae2','#b39bff'];
const RN_LANES=[-26,27,-9,40,-42,11];

/* ── rules ── */
function rnNew(P,first,id){
  const z=()=>new Array(P).fill(0);
  return{id:id||(Date.now()+'-'+Math.floor(Math.random()*1e6)),P,pos:z(),coins:z(),shield:new Array(P).fill(false),cur:first||1,start:0,
    phase:'ready',bets:{},moves:0,turns:0,win:0,fx:null,stats:{caught:z(),best:z(),bets:z()}};
}
// a run is over: pay the bets that named its end ('safe' or 'caught'; 'none' pays nobody)
function rnPay(rn,result){
  const won=[],shields=[];
  Object.keys(rn.bets).forEach(k=>{
    if(rn.bets[k]!==result)return;
    const i=+k-1;rn.coins[i]++;rn.stats.bets[i]++;won.push(+k);
    if(rn.coins[i]>=RN_SHIELD_AT&&!rn.shield[i]){rn.coins[i]-=RN_SHIELD_AT;rn.shield[i]=true;shields.push(+k);}
  });
  rn.bets={};
  return{won,shields};
}
function rnEndTurn(rn,result){
  const i=rn.cur-1;
  rn.stats.best[i]=Math.max(rn.stats.best[i],rn.pos[i]-rn.start);
  Object.assign(rn.fx,rnPay(rn,result));
  rn.cur=rn.cur%rn.P+1;rn.start=rn.pos[rn.cur-1];rn.phase='ready';rn.turns++;
}
function rnWin(rn){
  const i=rn.cur-1;
  rn.stats.best[i]=Math.max(rn.stats.best[i],RN_END-rn.start);
  Object.assign(rn.fx,rnPay(rn,'safe'),{win:true});
  rn.win=rn.cur;rn.phase='over';
}
// Applies one action by `seat` (1..P). Returns false, changing nothing, when it is not allowed.
function rnAct(rn,seat,act){
  if(!rn||!act||rn.phase==='over'||seat<1||seat>rn.P)return false;
  if(act.t==='bet'){
    if(rn.phase!=='ready'||seat===rn.cur||(act.v!=='safe'&&act.v!=='caught'))return false;
    if(act.turn!=null&&act.turn!==rn.turns)return false;
    if(rn.bets[seat]===act.v)delete rn.bets[seat];else rn.bets[seat]=act.v;
    return true;
  }
  if(seat!==rn.cur||(act.m!=null&&act.m!==rn.moves))return false;
  const i=seat-1;
  if(act.t==='stop'){
    if(rn.phase!=='running')return false;
    rn.fx={kind:'stop',seat,before:rn.pos.slice(),from:rn.pos[i],start:rn.start,gain:rn.pos[i]-rn.start};
    rn.moves++;rnEndTurn(rn,'safe');return true;
  }
  if(act.t!=='roll'||!(act.d>=1&&act.d<=6))return false;
  if(rn.phase==='ready'){rn.start=rn.pos[i];rn.phase='running';}
  rn.fx={kind:'roll',seat,d:act.d,before:rn.pos.slice(),from:rn.pos[i],start:rn.start,event:null};
  rn.moves++;
  const fx=rn.fx;
  if(act.d===1){
    if(rn.shield[i]){rn.shield[i]=false;fx.event='blocked';return true;}
    fx.event='caught';rn.pos[i]=rn.start;fx.to=rn.start;rn.stats.caught[i]++;rnEndTurn(rn,'caught');return true;
  }
  rn.pos[i]=Math.min(RN_END,rn.pos[i]+act.d);fx.landed=fx.to=rn.pos[i];
  if(rn.pos[i]>=RN_END){rnWin(rn);return true;}
  const tile=RN_TILES[rn.pos[i]];
  if(tile==='cata'){
    fx.event='cata';rn.pos[i]=Math.min(RN_END,rn.pos[i]+RN_CATA);fx.to=rn.pos[i];
    if(rn.pos[i]>=RN_END)rnWin(rn);
  }else if(tile==='trap'){
    fx.event='trap';rn.pos[i]=Math.max(0,rn.pos[i]-RN_TRAP);fx.to=rn.pos[i];rnEndTurn(rn,'none');
  }else if(tile==='swap'){
    let o=-1;rn.pos.forEach((v,k)=>{if(k!==i&&(o<0||v>rn.pos[o]))o=k;});
    fx.event='swap';fx.other=o+1;const mine=rn.pos[i];rn.pos[i]=rn.pos[o];rn.pos[o]=mine;fx.to=rn.pos[i];rnEndTurn(rn,'safe');
  }
  return true;
}
// Bots: keep running while little is at stake.
function rnBotStops(rn,level){
  const i=rn.cur-1,gain=rn.pos[i]-rn.start;
  if(rn.shield[i])return false;
  if(RN_END-rn.pos[i]<=6)return false;
  return gain>=(level==='sharp'?13:9);
}
function rnMoment(rn,names){
  const w=rn.win-1,n=names[w]||'Someone';
  if(rn.stats.caught[w]>=3)return`${n} was caught ${rn.stats.caught[w]} times and still reached the gate.`;
  if(rn.stats.best[w]>=18)return`${n} ran ${rn.stats.best[w]} steps in one breath.`;
  return`${n} reached the castle gate first.`;
}

/* ── which game is on the table ── */
function rnState(){return G.isOnline?(G.srv&&G.srv.rn):G.rn;}
function rnActive(){return G.isOnline?!!(G.srv&&G.srv.rn):!GT_LEGACY;}

/* ── one device ── */
function lDealRun(){
  G.lp.forEach(p=>{p.totalScore=0;p.c4Result=null;p.rnPos=0;});
  G.gt=null;
  G.rn=rnNew(G.lp.length,(G.lstart%G.lp.length)+1);
  G.lcur=G.rn.cur-1;G.gtMoment='';G.lres=null;
  rnReset();rnBotBets(G.rn);
  SFX.deal();
  G.scr='table';
}
// bots place their bets as soon as somebody else's turn starts
function rnBotBets(rn){
  G.lp.forEach((p,i)=>{if(isBotPlayer(p)&&i+1!==rn.cur&&!rn.bets[i+1])rnAct(rn,i+1,{t:'bet',v:Math.random()<.6?'safe':'caught'});});
}
function rnDoLocal(seat,act){
  const rn=G.rn;if(!rn||rn.phase==='over')return;
  if(act.t!=='bet'&&rnSeq)return;
  const turns=rn.turns;
  if(!rnAct(rn,seat,act)){SFX.illegal();return;}
  G.lcur=rn.cur-1;
  if(act.t==='bet')SFX.chip();
  else if(rn.turns!==turns&&rn.phase!=='over')rnBotBets(rn);
  render();
  if(rn.phase==='over')rnAfterShow(()=>rnEndLocal(rn));
}
function rnBotAct(p){
  const rn=G.rn;if(!rn||rn.phase==='over'||rnSeq)return;
  if(rn.phase==='running'&&rnBotStops(rn,p.bot))rnDoLocal(rn.cur,{t:'stop'});
  else rnDoLocal(rn.cur,{t:'roll',d:rnd(1,6)});
}
function rnSeats(rn,players){players.forEach((p,i)=>{p.rnPos=rn.pos[i];p.totalScore=rn.pos[i];p.c4Result=rn.win===i+1?'win':'loss';});}
function rnEndLocal(rn){
  if(G.rn!==rn||G.selGame!=='gauntlet')return;
  const names=G.lp.map(p=>p.name),winner=G.lp[rn.win-1];
  rnSeats(rn,G.lp);
  G.gtMoment=rnMoment(rn,names);
  G.tw++;localStorage.setItem('ct_tw',G.tw);
  SFX.win();v14WinnerBurst();celebrateWin(winner.name,winner.avatar);fxPulse('gold');
  addHistory({game:'gauntlet',winner:winner.name,winnerAvatar:winner.avatar,date:new Date().toISOString(),players:names,moment:G.gtMoment,
    stats:{cardsPlayed:0,comebacks:0,reactions:G.matchStats.reactions,gtMode:'run'}});
  render();
  setTimeout(()=>{if(G.selGame==='gauntlet'&&G.rn===rn&&G.scr==='table'){G.scr='matchend';render();}},1800);
}

/* ── online ──
   The player on turn rolls while everybody else bets, so writes do collide. Each device sends its own actions one
   after another, and each is applied to a fresh copy of the room and retried until it lands. */
let rnChain=Promise.resolve(),rnSending=false;
function oRnFinish(state){
  const rn=state.rn,names=state.players.map(p=>p.name),wp=state.players[rn.win-1];
  rnSeats(rn,state.players);
  state.winner=wp.id;state.winnerName=wp.name;state.winnerAv=wp.avatar;
  state.moment=rnMoment(rn,names);state.lastAct=esc(wp.name)+' wins the Gauntlet.';
}
function rnApplyRoom(state,seat,act){
  if(!rnAct(state.rn,seat,act))return false;
  state.curIdx=state.rn.cur-1;
  if(state.rn.phase==='over')oRnFinish(state);
  return true;
}
function oRnDo(act){
  const room=G.roomId,pid=G.myPid;
  const p=rnChain.then(async()=>{
    for(let i=0;i<12;i++){
      if(!G.isOnline||G.roomId!==room)return false;
      const state=await dbRead(room);
      if(state&&state.rn){
        const seat=state.players.findIndex(x=>x.id===pid)+1,expected=state._ts;
        if(!rnApplyRoom(state,seat,act))return false;
        if(await dbWriteIfUnchanged(room,expected,state)){
          if(G.isOnline&&G.roomId===room&&dbAcceptTs(state._ts))onSrv(state);
          return true;
        }
      }
      await new Promise(r=>setTimeout(r,50+Math.random()*90*(i+1)));
    }
    toast('⚠️ Connection hiccup — tap again');
    return false;
  }).catch(()=>false);
  rnChain=p;
  return p;
}
// roll or stop: the buttons rest until the room has answered, so one tap is one move
function oRnMove(act){
  if(rnSending)return;
  rnSending=true;render();
  return oRnDo(act).then(ok=>{rnSending=false;if(G.isOnline&&G.selGame==='gauntlet')render();return ok;});
}
// a player who has gone away: stop if there is something to keep, otherwise one roll
async function oRnAuto(state){
  const rn=state.rn,name=state.players[rn.cur-1].name;
  if(!rnApplyRoom(state,rn.cur,rn.phase==='running'?{t:'stop'}:{t:'roll',d:rnd(1,6)}))return;
  state.lastAct=esc(name)+' was skipped (away too long).';
  state._ts=Date.now();onSrv(state);
  await dbWrite(G.roomId,state);
}
function rnTap(a,t){
  const rn=rnState();if(!rn||rn.phase==='over')return;
  if(a==='rn-bet'){
    const act={t:'bet',v:t.getAttribute('data-v'),turn:rn.turns};
    if(rnSeq)return;
    if(G.isOnline)oRnDo(act);else rnDoLocal(+t.getAttribute('data-seat'),act);
    return;
  }
  if(rnSeq||(G.isOnline?!isMyTurn():isBotPlayer(G.lp[rn.cur-1])))return;
  const act=a==='rn-stop'?{t:'stop',m:rn.moves}:{t:'roll',d:rnd(1,6),m:rn.moves};
  if(G.isOnline)oRnMove(act);else rnDoLocal(rn.cur,act);
}

/* ── showing a move ──
   The state changes at once; rnSeq holds what the screen still shows while the die rolls and the runner moves. It is
   kept outside G on purpose, so a saved game never restores a half-played animation. */
let rnSeq=null,rnSeenKey=null,rnSeenMoves=0,rnToken=0,rnDone=[];
function rnReset(){rnToken++;rnSeq=null;rnSeenKey=null;rnDone=[];rnSending=false;rnClearFx();}
function rnClearFx(){document.querySelectorAll('.rn-spark').forEach(e=>e.remove());}
function rnAfterShow(fn){if(rnSeq)rnDone.push(fn);else fn();}
function rnSync(rn){
  const key=(G.isOnline?G.roomId:'local')+'|'+rn.id;
  if(key!==rnSeenKey){rnSeenKey=key;rnSeenMoves=rn.moves;rnToken++;rnSeq=null;return;}
  if(rn.moves===rnSeenMoves)return;
  rnSeenMoves=rn.moves;
  rnToken++;rnSeq=null;
  const fx=rn.fx;
  if(!fx||G.gtInstant){setTimeout(rnFlush,0);return;}
  rnSeq={fx,seat:fx.seat,pos:fx.before.slice(),die:fx.kind==='roll'?1+Math.floor(Math.random()*6):0,spin:fx.kind==='roll',shout:'',tone:'',shadow:false,hop:0,
    wiz:fx.kind==='roll'?['The die is rolling…','hope']:['Safe!','smug']};
  rnPlay(rnToken);
}
function rnFlush(){const d=rnDone;rnDone=[];d.forEach(f=>f());}
async function rnPlay(token){
  const seq=rnSeq,fx=seq.fx,i=fx.seat-1,live=()=>token===rnToken;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const players=gtSeatPlayers(),name=(players[i]||{}).name||'Someone';
  const show=()=>{if(live())rnPaint();};
  const say=(text,mood,shout,tone)=>{seq.wiz=[text,mood];if(shout!=null){seq.shout=shout;seq.tone=tone||'';seq.shoutNew=true;}show();};
  const walk=async(to,quick)=>{
    while(live()&&seq.pos[i]!==to){
      const dir=Math.sign(to-seq.pos[i]),slow=!quick&&seq.pos[i]+1>=RN_END-7;
      const ms=slow?480:quick?110:230;
      seq.pos[i]+=dir;seq.hop++;show();rnTone(330*Math.pow(1.05,seq.pos[i]%12),.12);if(slow)rnHeart();
      await wait(ms);
    }
  };
  await wait(0);
  if(fx.kind==='stop'){
    say(`Wise. ${fx.gain} step${fx.gain===1?' is':'s are'} ${name}’s to keep.`,'smug','Safe!','good');SFX.chip();rnSparks(seq.pos[i],i);
    await wait(1100);
  }else{
    const near=RN_END-fx.from<=8;
    for(let k=0;k<(near?13:7)&&live();k++){seq.die=1+Math.floor(Math.random()*6);rnTone(300+Math.random()*300,.05,'square',.06);if(near&&k%4===0)rnHeart();show();await wait(near?115:80);}
    if(!live())return;
    seq.die=fx.d;seq.spin=false;show();await wait(500);
    if(fx.event==='caught'||fx.event==='blocked'){
      seq.shadow=true;say('The shadow!','dizzy');rnRoar();rnShake();haptic([200,80,300]);
      await wait(1350);if(!live())return;
      seq.shadow=false;
      if(fx.event==='blocked'){say('The shield holds!','applause','Blocked!','cool');await wait(1300);}
      else{say(fx.from>fx.to?`${name} is dragged back ${fx.from-fx.to} steps!`:'Nothing lost, but the turn is over.','laugh','Caught!','bad');await wait(600);await walk(fx.to,true);await wait(800);}
    }else{
      await walk(fx.landed);
      if(fx.event==='cata'){say('Up and away!','applause','Catapult!','gold');rnTone(250,.6,'sine',.2,1400);rnSparks(seq.pos[i],i);await wait(500);await walk(fx.to,true);await wait(300);}
      else if(fx.event==='trap'){say('Down you go. The turn is over.','sad','Trapdoor!','bad');rnTone(700,.7,'sine',.2,90);rnShake();await wait(600);await walk(fx.to);await wait(800);}
      else if(fx.event==='swap'){
        const o=fx.other-1,oname=(players[o]||{}).name||'someone',a=seq.pos[i],b=seq.pos[o];
        say(`${name} swaps places with ${oname}!`,b>a?'laugh':'sad','Swap!','cool');rnTone(250,.6,'sine',.2,1400);await wait(700);
        if(!live())return;seq.pos[i]=b;seq.pos[o]=a;show();rnSparks(a,o);rnSparks(b,i);await wait(1100);
      }
    }
  }
  if(!live())return;
  if(fx.win){say(`${name} is through the gate!`,'applause','Victory!','gold');for(let k=0;k<4&&live();k++){rnSparks(RN_END-Math.random()*8,Math.floor(Math.random()*6));await wait(260);}}
  else if(fx.won&&fx.won.length){say('Good bet: '+fx.won.map(s=>((players[s-1]||{}).name||'someone')+(fx.shields.includes(s)?' (new shield)':'')).join(', '),'applause','');await wait(1500);}
  if(!live())return;
  rnSeq=null;
  // A bot's next move may have been timed while this one was still playing; that timer found nothing to do and is
  // spent, so it is forgotten here and the render below times the move afresh.
  clearBotTurn();
  if(G.selGame==='gauntlet')render();
  rnFlush();
}

/* ── sound ── */
let rnAc=null;
function rnTone(f,d,type,v,to,delay){
  if(!G.snd)return;
  try{rnAc=rnAc||new (window.AudioContext||window.webkitAudioContext)();rnAc.resume();
    const t=rnAc.currentTime+(delay||0),o=rnAc.createOscillator(),g=rnAc.createGain();o.type=type||'triangle';o.frequency.setValueAtTime(f,t);
    if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v||.16,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
    o.connect(g).connect(rnAc.destination);o.start(t);o.stop(t+d);}catch(e){}
}
function rnRoar(){rnTone(180,1.3,'sawtooth',.3,40);rnTone(95,1.4,'square',.22,35,.1);}
function rnHeart(){rnTone(60,.18,'sine',.45);rnTone(55,.2,'sine',.35,null,.2);}

/* ── the screen ── */
function rnSpot(pos,seat){const k=Math.max(0,Math.min(1,pos/RN_END)),lane=RN_LANES[seat];return{x:53+lane*(1-k*.75),y:90-30*k,s:1-.5*k};}
function rnShake(){const e=document.querySelector('.rn-stage');if(!e)return;e.classList.remove('rn-shake');void e.offsetWidth;e.classList.add('rn-shake');}
function rnSparks(pos,seat){
  const st=document.querySelector('.rn-stage');if(!st)return;
  const a=rnSpot(pos,seat%6),cols=['#ffd75e','#ead08a','#ff9a5a','#fbf7ed'];
  for(let i=0;i<26;i++){const e=document.createElement('span');e.className='rn-spark';e.style.cssText=`left:${a.x}%;top:${a.y-6}%;background:${cols[i%4]};--x:${(Math.random()-.5)*460}px;--y:${(Math.random()-.75)*460}px`;st.appendChild(e);setTimeout(()=>e.remove(),1500);}
}
function rnAhead(pos){const n=Object.keys(RN_TILES).map(Number).find(n=>n>pos);const d=n-pos;return n&&d<=6?` · ${RN_NAME[RN_TILES[n]]} in ${d}`:'';}
const RN_SHADOW=`<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<defs><radialGradient id="rndk"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#0b0006" stop-opacity=".97"/><stop offset="1" stop-color="#1a0008" stop-opacity="0"/></radialGradient>
<radialGradient id="rneye"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ff7a00"/><stop offset="1" stop-color="#d00000" stop-opacity="0"/></radialGradient></defs>
<g><path fill="url(#rndk)" d="M200 20 L240 80 L330 40 L310 130 L400 170 L320 220 L370 330 L270 300 L240 400 L200 320 L150 400 L130 300 L30 340 L80 225 L0 175 L90 130 L70 40 L160 80Z"/>
<circle cx="150" cy="170" r="42" fill="url(#rneye)"/><circle cx="250" cy="170" r="42" fill="url(#rneye)"/>
<ellipse cx="150" cy="170" rx="5" ry="20" fill="#180000"/><ellipse cx="250" cy="170" rx="5" ry="20" fill="#180000"/>
<path fill="#ff5a1a" opacity=".85" d="M135 245 L152 262 L168 246 L184 268 L200 248 L216 268 L232 246 L248 262 L265 245 L240 290 L200 300 L160 290Z"/></g></svg>`;
// what the screen shows: while a move plays, the positions and the runner of that move
function rnView(rn){
  const seq=rnSeq,pos=seq?seq.pos:rn.pos,focus=(seq?seq.seat:rn.phase==='over'?rn.win:rn.cur)-1;
  return{seq,pos,focus};
}
function rnWizLine(rn,players){
  const p=players[rn.cur-1]||{name:'—'},i=rn.cur-1,gain=rn.pos[i]-rn.start;
  if(rn.phase==='over')return[`${(players[rn.win-1]||{}).name||'Someone'} is through the gate!`,'applause'];
  const mine=G.isOnline&&p.id===G.myPid;
  if(rn.phase==='ready')return[mine?'Your turn. Roll when the others have bet!':`Will ${p.name} stop safe, or be caught? Place your bets!`,'ready'];
  if(RN_END-rn.pos[i]<=8)return['The gate is right there. Hold your breath!','tense'];
  return gain>=9?[`${gain} steps at risk. Do you dare?`,'tense']:gain>=5?['A fine run so far. One more?','hope']:['Off you go. The shadow is watching.','hope'];
}
// updates the moving parts in place, many times during one move
function rnPaint(){
  const rn=rnState(),root=document.querySelector('.game-run');if(!rn||!root)return;
  const players=gtSeatPlayers(),v=rnView(rn),seq=v.seq,stage=root.querySelector('.rn-stage');
  const base=Math.min(124,Math.max(80,stage.clientHeight*.19));
  root.querySelectorAll('.rn-run').forEach((el,i)=>{
    const on=i===v.focus,at=rnSpot(v.pos[i],i);
    el.style.left=at.x+'%';el.style.top=at.y+'%';el.style.zIndex=on?3:2;el.classList.toggle('on',on);
    el.style.setProperty('--s',Math.round(base*at.s*(on?1.35:.9))+'px');
    const risk=on&&!seq&&rn.phase==='running'?rn.pos[i]-rn.start:0;
    el.querySelector('b').textContent=((players[i]||{}).name||'')+(risk>0?` · ${risk} at risk`:'');
    if(on&&seq)el.classList.toggle('hop',seq.hop%2===1);else el.classList.remove('hop');
  });
  root.querySelectorAll('.rn-strip img').forEach((el,i)=>{el.style.left=v.pos[i]/RN_END*100+'%';el.classList.toggle('on',i===v.focus);});
  const k=v.pos[v.focus]/RN_END;
  root.querySelector('.rn-bg').style.transform=`scale(${(1+.55*k).toFixed(3)})`;
  stage.classList.toggle('rn-heart',rn.phase!=='over'&&RN_END-v.pos[v.focus]<=8);
  const goal=root.querySelector('.rn-goal'),nm=(players[v.focus]||{}).name||'',left=RN_END-v.pos[v.focus];
  goal.innerHTML=left<=0?'':`The Castle Gate<small>${esc(nm)} is ${left} step${left===1?'':'s'} away${rnAhead(v.pos[v.focus])}</small>`;
  const wl=seq?seq.wiz:rnWizLine(rn,players),img=root.querySelector('.rn-wiz img'),src=`assets/games/wiz_${wl[1]}.jpg`;
  if(img.getAttribute('src')!==src)img.setAttribute('src',src);
  root.querySelector('.rn-wiz p').textContent=wl[0];
  root.querySelector('.rn-shadow').classList.toggle('show',!!(seq&&seq.shadow));
  const die=root.querySelector('.rn-die img');
  if(die&&seq&&seq.die){die.setAttribute('src',`assets/ui/die_i${seq.die}.png`);die.setAttribute('alt','Die showing '+seq.die);die.className=seq.spin?'spin':seq.die===1?'one':'';
    root.querySelector('.rn-die span').textContent=seq.spin?'':seq.die===1?'The shadow!':'+'+seq.die;}
  if(seq&&seq.shoutNew){seq.shoutNew=false;const s=root.querySelector('.rn-shout');s.textContent=seq.shout;s.className='rn-shout '+seq.tone;void s.offsetWidth;if(seq.shout)s.classList.add('show');}
}
function rnBetRowHTML(rn,players,seat){
  const p=players[seat-1],b=rn.bets[seat];
  return`<div class="rn-bet" style="border-color:${RN_COLORS[seat-1]}"><span class="rn-av">${avHTML(p.avatar)}</span><span>${G.isOnline?'Your bet':esc(p.name)} <small>${rn.coins[seat-1]}/${RN_SHIELD_AT}</small></span>
    ${['safe','caught'].map(v=>`<button class="${b===v?'sel':''}" data-a="rn-bet" data-v="${v}" data-seat="${seat}" aria-pressed="${b===v}">${v==='safe'?'Safe':'Caught'}</button>`).join('')}</div>`;
}
function rnControlsHTML(rn,players){
  const p=players[rn.cur-1]||{name:'—'};
  if(rnSeq||rn.phase==='over')return'';
  const bot=!G.isOnline&&isBotPlayer(p),mine=G.isOnline?p.id===G.myPid:!bot;
  const placed=Object.keys(rn.bets).map(Number).map(s=>`<span class="rn-placed" style="border-color:${RN_COLORS[s-1]}">${esc((players[s-1]||{}).name||'')}: ${rn.bets[s]==='safe'?'Safe':'Caught'}</span>`).join('');
  let bets='';
  if(rn.phase==='ready'){
    if(G.isOnline){
      const me=players.findIndex(x=>x.id===G.myPid)+1;
      bets=`${me&&me!==rn.cur?rnBetRowHTML(rn,players,me):''}${placed&&mine?placed:''}`;
    }else bets=players.map((q,i)=>i+1===rn.cur||isBotPlayer(q)?'':rnBetRowHTML(rn,players,i+1)).join('');
  }else if(!mine&&placed)bets=placed;
  let main;
  if(!mine)main=`<div class="rn-wait">${bot?esc(p.name)+' is thinking…':'Watching '+esc(p.name)+'…'}</div>`;
  else{
    const dis=rnSending?' disabled':'',gain=rn.pos[rn.cur-1]-rn.start;
    main=rn.phase==='ready'
      ?`<button class="rn-big gold" data-a="rn-roll"${dis}>${G.isOnline?'Roll!':esc(p.name)+', roll!'}</button>`
      :`<button class="rn-big ghost" data-a="rn-stop"${dis}>Stop safe<small>keep your ${gain} step${gain===1?'':'s'}</small></button><button class="rn-big gold" data-a="rn-roll"${dis}>Run on<small>${rn.shield[rn.cur-1]?'your shield blocks one 1':'a 1 loses them'}</small></button>`;
  }
  return`${bets?`<div class="rn-bets">${bets}</div>`:''}<div class="rn-row">${main}</div>`;
}
function rRunTable(){
  const players=gtSeatPlayers();let rn=rnState();
  if(!rn||players.length<rn.P)return`<div class="scr on"><p style="padding:2rem;text-align:center;">Opening the gate…</p></div>`;
  rnSync(rn);
  const v=rnView(rn),seq=v.seq,turn=players[v.focus]||{name:'—'};
  const strip=Object.keys(RN_TILES).map(n=>`<em style="left:${n/RN_END*100}%">${RN_ICON[RN_TILES[n]]}</em>`).join('')
    +players.slice(0,rn.P).map((p,i)=>`<img src="${avImgSrc(p.avatar)}" alt="${esc(p.name)}" style="border-color:${RN_COLORS[i]}">`).join('');
  const runners=players.slice(0,rn.P).map((p,i)=>`<div class="rn-run" style="--c:${RN_COLORS[i]}"><div class="rn-body"><span class="rn-face">${avHTML(p.avatar)}</span><b></b>${rn.shield[i]?'<i>Shield</i>':''}</div></div>`).join('');
  const die=seq?seq.die:(rn.phase==='running'&&rn.fx&&rn.fx.kind==='roll'?rn.fx.d:0);
  setTimeout(rnPaint,0);
  return`<div id="s-table" class="scr on game-run">
    <div class="game-bar">
      <div class="gb-game">🏁 The Gauntlet</div>
      <div class="gb-turn mine">${rn.phase==='over'&&!seq?esc((players[rn.win-1]||{}).name||'')+' wins!':esc(turn.name)+(seq||rn.phase==='running'?' is running':'’s turn')}</div>
      <div class="gb-right">${rulesBtn()}${quitBtn()}${sndBtn()}</div>
    </div>
    <div class="rn-strip">${strip}</div>
    <div class="rn-stage"><div class="rn-bg"></div><div class="rn-shade"></div>${runners}<div class="rn-goal"></div>
      <div class="rn-wiz"><img src="assets/games/wiz_ready.jpg" alt="Wiz"><p></p></div>
      <div class="rn-shadow${seq&&seq.shadow?' show':''}">${RN_SHADOW}</div><div class="rn-shout"></div></div>
    <div class="rn-bottom"><div class="rn-die">${die?`<img src="assets/ui/die_i${die}.png" alt="Die showing ${die}"><span>${seq?'':'+'+die}</span>`:''}</div>${rnControlsHTML(rn,players)}</div>
    ${talkStripHTML()}
  </div>`;
}
function rnResultsText(p){return p.rnPos>=RN_END?'through the gate':(RN_END-(p.rnPos||0))+' steps short';}
function rnChipsHTML(){
  const rn=rnState();if(!rn)return'';
  const players=gtSeatPlayers(),top=a=>{const m=Math.max(...a);return m?{m,who:(players[a.indexOf(m)]||{}).name||''}:{m:0,who:'–'};};
  const chip=(val,lbl)=>`<div class="tonight-stat"><div class="ts-val">${val}</div><div class="ts-lbl">${lbl}</div></div>`;
  const run=top(rn.stats.best),caught=top(rn.stats.caught),bets=top(rn.stats.bets);
  return`<div class="tonight-stats">${chip(run.m,'🏃 Longest run · '+esc(run.who))}${chip(caught.m,'👁️ Caught most · '+esc(caught.who))}${chip(bets.m,'🎯 Best bettor · '+esc(bets.who))}${chip(fmtPlayTime(Date.now()-G.matchStats.startedAt),'⏱ Play Time')}</div>`;
}

/* ── what the game list, the rules page and the quick tour say ── */
const RN_RULES=[
  '🏰 <b>Run to the castle gate.</b> Every player has one runner. The first to cover 40 steps wins at once.',
  '🎲 On your turn <b>roll</b>, then choose: <b>Stop safe</b> and keep the steps, or <b>Run on</b>.',
  '👁️ Roll a <b>1</b> and the <b>shadow</b> drags you back to where this turn began.',
  '▲ <b>Catapult</b>: 4 steps further. ▼ <b>Trapdoor</b>: 4 steps back and your turn ends. ⇄ <b>Swap</b>: you change places with the leading rival and your turn ends. A square counts when your roll ends on it.',
  '🎯 <b>Everybody else bets</b> before the run: will it end <b>Safe</b> or <b>Caught</b>? (A trapdoor pays nobody.) Three right bets give you a <b>shield</b> that blocks one 1.',
  'Play online with friends (each on their own device), together on one device, or against bots.'];
const RN_SLIDES=[
  {ic:'🏰',h:'Run to the gate',t:'One runner each. The <b>first to the castle gate</b> wins.'},
  {ic:'🎲',h:'Stop safe, or run on?',t:'Roll, then <b>keep your steps</b> or roll again. A <b>1</b> brings the <b>shadow</b>, and you fall back to where your turn began.'},
  {ic:'🎯',h:'Bet on the others',t:'Before each run, tap <b>Safe</b> or <b>Caught</b>. Three right bets win a <b>shield</b>.'},
  {ic:'⇄',h:'Special squares',t:'<b>▲ Catapult</b> throws you ahead, <b>▼ Trapdoor</b> drops you back, <b>⇄ Swap</b> trades places with the leader.'}];
let rnOldCatalogue=null;
// Shows the castle run (or, with GT_LEGACY, the ring board) in the game list, the rules and the tour.
function rnCatalogue(){
  const g=GAMES.find(x=>x.id==='gauntlet'),t=TOURS.gauntlet;
  if(!rnOldCatalogue)rnOldCatalogue={rules:g.rules,dur:g.dur,slides:t.slides};
  g.hidden=!GT_LEGACY; // taken out of the game lists until the Hidden Realms game replaces it
  g.rules=GT_LEGACY?rnOldCatalogue.rules:RN_RULES;g.dur=GT_LEGACY?rnOldCatalogue.dur:'5–15 min';t.slides=GT_LEGACY?rnOldCatalogue.slides:RN_SLIDES;
}

(function(){
  const s=document.createElement('style');
  s.textContent=`
.game-run{display:flex;flex-direction:column;height:100%;}
/* the whole width on a wide screen: the table screens' usual 900px column left the road stuck to one side */
#app>#s-table.scr.game-run{width:100%;max-width:none;}
.rn-strip{width:calc(100% - 60px);max-width:1420px;align-self:center;}
.rn-stage{align-self:center;}
.rn-strip{position:relative;height:44px;margin:6px 30px 0;flex-shrink:0;}
.rn-strip::before{content:"";position:absolute;left:0;right:0;top:18px;height:8px;border-radius:8px;background:linear-gradient(90deg,#4a3818,#c9a45c);opacity:.55;}
.rn-strip em{position:absolute;top:10px;width:24px;height:24px;margin-left:-12px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 14px var(--sans);border:1.5px solid #ead08a;background:#1a1208;color:#ead08a;}
.rn-strip img{position:absolute;top:3px;width:38px;height:38px;margin-left:-19px;border-radius:50%;border:3px solid;object-fit:cover;transition:left .25s;z-index:1;}
.rn-strip img.on{transform:scale(1.18);z-index:2;}
.rn-stage{position:relative;flex:1 1 auto;min-height:260px;width:calc(100% - 16px);max-width:1480px;margin:6px auto;border-radius:24px;overflow:hidden;border:4px solid #c9a45c;box-shadow:0 0 0 3px #3a2a10,0 10px 30px #000;}
.rn-bg{position:absolute;inset:0;background:url(assets/rooms/g_gauntlet.jpg) 50% 50%/cover;transform-origin:55% 62%;transition:transform .5s ease;}
.rn-shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.4),transparent 28%,transparent 72%,rgba(0,0,0,.65));}
.rn-goal{position:absolute;z-index:4;left:0;right:0;top:10px;text-align:center;font:700 clamp(20px,4vh,30px) var(--serif);color:#ffe9ab;text-shadow:0 2px 10px #000,0 0 4px #000;}
.rn-goal small{display:block;font:600 16px var(--sans);color:#fbf7ed;}
.rn-run{position:absolute;width:0;height:0;pointer-events:none;transition:left .2s,top .2s;}
.rn-body{position:absolute;left:0;bottom:0;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:3px;transition:bottom .12s;}
.rn-run.hop .rn-body{bottom:14px;}
.rn-face{width:var(--s);height:var(--s);border-radius:50%;border:4px solid var(--c);box-shadow:0 0 18px var(--c),0 10px 18px #000;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#12100a;font-size:calc(var(--s)*.6);}
.rn-face .av-img{width:100%;height:100%;object-fit:cover;}
.rn-run.on .rn-face{border-color:#ffd75e;box-shadow:0 0 36px #ffd75e,0 12px 22px #000;}
.rn-run b{font:700 14px var(--sans);padding:2px 10px;border-radius:999px;background:rgba(6,12,10,.88);border:1px solid var(--c);white-space:nowrap;color:#fbf7ed;}
.rn-run i{position:absolute;right:-12px;top:-10px;font:normal 700 13px var(--sans);padding:2px 7px;border-radius:999px;background:#7fd0ff;color:#04202e;}
.rn-wiz{position:absolute;z-index:4;left:12px;top:74px;display:flex;align-items:flex-start;gap:10px;pointer-events:none;max-width:70%;}
.rn-wiz img{width:clamp(56px,10vh,92px);aspect-ratio:1;border-radius:50%;border:3px solid #ead08a;object-fit:cover;}
.rn-wiz p{max-width:280px;margin:6px 0 0;padding:9px 13px;border-radius:4px 16px 16px 16px;background:#fbf7ed;color:#1a1000;font:600 15px/1.3 var(--sans);}
.rn-shout{position:absolute;z-index:8;left:0;right:0;top:30%;text-align:center;font:900 clamp(40px,10vw,96px) var(--serif);pointer-events:none;opacity:0;color:#ffe9ab;text-shadow:0 5px 0 #000,0 0 40px #000;}
.rn-shout.good{color:#8df0b4;}.rn-shout.bad{color:#ff6a5a;}.rn-shout.cool{color:#8fd2ff;}
.rn-shout.show{animation:rn-shout 1.3s ease-out forwards;}
@keyframes rn-shout{0%{transform:scale(.2);opacity:0}15%{transform:scale(1.12);opacity:1}75%{opacity:1}100%{transform:scale(1);opacity:0}}
.rn-shadow{position:absolute;z-index:6;inset:0;pointer-events:none;opacity:0;transition:opacity .4s;}
.rn-shadow svg{width:100%;height:100%;display:block;}
.rn-shadow g{transform-origin:200px 200px;}
.rn-shadow.show{opacity:1;}
.rn-shadow.show g{animation:rn-loom 1.5s cubic-bezier(.5,0,.9,.6) both;}
@keyframes rn-loom{0%{transform:scale(.08)}60%{transform:scale(1)}100%{transform:scale(1.25)}}
.rn-stage.rn-heart{animation:rn-heart 1s infinite;}
@keyframes rn-heart{0%,100%{box-shadow:0 0 0 3px #3a2a10,0 0 10px #000}15%{box-shadow:0 0 0 3px #ffd75e,0 0 34px #ffb020}}
.rn-stage.rn-shake{animation:rn-shake .45s linear 2;}
@keyframes rn-shake{20%{translate:-14px 7px}40%{translate:12px -9px}60%{translate:-9px -5px}80%{translate:10px 7px}}
.rn-spark{position:absolute;z-index:7;width:9px;height:9px;pointer-events:none;animation:rn-fly 1.4s ease-out forwards;}
@keyframes rn-fly{to{transform:translate(var(--x),var(--y)) rotate(500deg);opacity:0}}
.rn-bottom{display:flex;flex-direction:column;gap:9px;padding:0 16px 8px;min-height:11.5rem;justify-content:flex-end;flex-shrink:0;}
.rn-die{display:flex;justify-content:center;align-items:center;gap:16px;min-height:64px;}
.rn-die img{width:62px;height:62px;filter:drop-shadow(0 6px 8px #000);}
.rn-die img.spin{animation:rn-spin .17s linear infinite;}
.rn-die img.one{animation:rn-pop .5s;filter:drop-shadow(0 0 16px #ff2a2a);}
.rn-die span{font:900 24px var(--serif);color:#ead08a;}
@keyframes rn-spin{0%{transform:rotate(-18deg) scale(1.15)}50%{transform:rotate(18deg) scale(.9)}100%{transform:rotate(-18deg) scale(1.15)}}
@keyframes rn-pop{40%{transform:scale(1.7)}}
.rn-row{display:flex;gap:14px;width:100%;max-width:900px;margin:0 auto;min-height:76px;align-items:stretch;}
.rn-big{flex:1;min-height:76px;border:0;border-radius:18px;cursor:pointer;font:700 clamp(20px,3.6vw,28px) var(--serif);}
.rn-big small{display:block;font:600 14px var(--sans);}
.rn-big.gold{background:linear-gradient(160deg,#f0cc60,#d4a843 45%,#a87828);color:#1a1000;box-shadow:0 5px 0 #6a4810,0 8px 28px #0008;}
.rn-big.ghost{background:rgba(20,16,6,.85);border:2px solid rgba(201,155,78,.65);color:#f0d998;}
.rn-big:disabled{opacity:.5;}
.rn-wait{flex:1;display:flex;align-items:center;justify-content:center;font:600 18px var(--sans);color:var(--paper2);}
.rn-bets{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;}
.rn-bet{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:14px;background:rgba(6,12,10,.85);border:1.5px solid;font:700 15px var(--sans);color:var(--paper);}
.rn-bet small{color:var(--paper3);}
.rn-av{width:30px;height:30px;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:50%;}
.rn-av .av-img{width:100%;height:100%;object-fit:cover;}
.rn-bet button{min-height:44px;min-width:4.6rem;padding:0 12px;border-radius:10px;font:700 15px var(--sans);cursor:pointer;background:rgba(201,155,78,.14);border:1px solid rgba(201,155,78,.5);color:#f0d998;}
.rn-bet button.sel{background:linear-gradient(160deg,#f0cc60,#a87828);color:#1a1000;}
.rn-placed{align-self:center;padding:3px 10px;border-radius:999px;border:1.5px solid;background:rgba(6,12,10,.85);font:600 13px var(--sans);color:var(--paper);}
@media(orientation:landscape) and (max-height:900px){
  .rn-bottom{min-height:9rem;gap:5px;}
  .rn-die{min-height:44px;}.rn-die img{width:42px;height:42px;}
  .rn-big,.rn-row{min-height:60px;}
  .rn-stage{min-height:200px;}
}`;
  document.head.appendChild(s);
})();
