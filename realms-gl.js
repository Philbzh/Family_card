/* Hidden Realms — the real 3D scene (three.js).
   realms-stage.js keeps all the game logic and the timing; this module only draws: a thick stone slab with the painted textures on top,
   carved fields, modelled pawns (one distinct silhouette per world), a thrown 3D die, light, shadows and a panorama of the four worlds
   on the horizon. The stage hands it positions in board pixels (a 1800 px board, centre 900,900); one board pixel is 0.01 world units. */
import * as THREE from './vendor/three/three.module.min.js';
import {RoomEnvironment} from './vendor/three/RoomEnvironment.js';

const S=.01,HALF=900;
const wx=x=>(x-HALF)*S, wz=y=>(y-HALF)*S;
const hex=c=>new THREE.Color(`rgb(${c[0]},${c[1]},${c[2]})`);

export function create(o){
  const {root,st,A,COL,WORLD,TRACK,LANEC,cellXY,yardPad,boardCanvas,rand}=o;
  const w0=Math.max(300,root.clientWidth||800),h0=Math.max(300,root.clientHeight||1000);
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  if(!renderer.getContext())throw new Error('no webgl');
  const cv=renderer.domElement;cv.className='rls-gl';cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation';
  root.insertBefore(cv,root.firstChild);
  let pr=Math.min(window.devicePixelRatio||1,2);
  renderer.setPixelRatio(pr);renderer.setSize(w0,h0,false);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x05080a);scene.fog=new THREE.Fog(0x06090a,22,62);
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture;scene.environmentIntensity=.6;
  const camera=new THREE.PerspectiveCamera(42,w0/h0,.1,260);

  /* ── light: a warm key from the upper left with real shadows, cool fill from above, a blue rim from behind ── */
  const key=new THREE.DirectionalLight(0xffe2b4,2.7);key.position.set(-8,15,7);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:44});key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=3;
  scene.add(key);scene.add(new THREE.HemisphereLight(0xa9bfff,0x3a2a18,.5));
  const rim=new THREE.DirectionalLight(0x7aa8ff,.8);rim.position.set(9,6,-10);scene.add(rim);

  /* ── the slab: the painted textures on top, dark stone on the sides, a brass band, a dark table ── */
  const tex=new THREE.CanvasTexture(boardCanvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  const stoneM=new THREE.MeshStandardMaterial({color:0x2c2622,roughness:.85,metalness:.1});
  const goldM=new THREE.MeshStandardMaterial({color:0xd2a64c,roughness:.32,metalness:1});
  const bronzeM=new THREE.MeshStandardMaterial({color:0x6e4c1e,roughness:.42,metalness:.9});
  const topM=new THREE.MeshStandardMaterial({map:tex,roughness:.74,metalness:.05});
  const slab=new THREE.Mesh(new THREE.BoxGeometry(18,.9,18),[stoneM,stoneM,topM,stoneM,stoneM,stoneM]);slab.position.y=-.45;slab.receiveShadow=true;slab.castShadow=true;scene.add(slab);
  const band=new THREE.Mesh(new THREE.BoxGeometry(18.16,.14,18.16),goldM);band.position.y=-.6;band.castShadow=true;scene.add(band);
  const foot=new THREE.Mesh(new THREE.BoxGeometry(18.9,.5,18.9),stoneM);foot.position.y=-1.15;foot.castShadow=true;foot.receiveShadow=true;scene.add(foot);
  const tableTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');const gr=g.createRadialGradient(256,256,20,256,256,256);gr.addColorStop(0,'#2a2018');gr.addColorStop(.55,'#150f0a');gr.addColorStop(1,'#07090a');g.fillStyle=gr;g.fillRect(0,0,512,512);
    for(let i=0;i<900;i++){g.fillStyle='rgba(255,220,160,'+(Math.random()*.05)+')';g.fillRect(Math.random()*512,Math.random()*512,Math.random()*40+4,1);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
  const table=new THREE.Mesh(new THREE.CircleGeometry(48,72),new THREE.MeshStandardMaterial({map:tableTex,color:0x555555,roughness:.8,metalness:.05}));table.rotation.x=-Math.PI/2;table.position.y=-1.4;table.receiveShadow=true;scene.add(table);

  /* ── the horizon: the four world pictures joined into one panorama on a cylinder, soft at the seams ── */
  const pano=new THREE.CanvasTexture((()=>{const W=4096,H=900,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='#06090a';g.fillRect(0,0,W,H);return c;})());
  pano.colorSpace=THREE.SRGBColorSpace;pano.wrapS=THREE.RepeatWrapping;pano.repeat.x=-1;pano.offset.x=.125;pano.anisotropy=4;
  const panoCv=pano.image,pg=panoCv.getContext('2d');
  // canvas order (left to right) after the mirror: Archive (south), Vaults (west), Wilds (north), Observatory (east)
  const order=['bg_archive','bg_vaults','bg_wilds','bg_observatory'],tint=['#1a1218','#1c100c','#0a1410','#0a1020'];
  order.forEach((n,k)=>{
    const seg=panoCv.width/4,cx=(k+.5)*seg;
    const g0=pg,fx=seg*.5;
    g0.fillStyle=tint[k];g0.fillRect(k*seg,0,seg,panoCv.height);
    const im=new Image();im.onload=()=>{
      const wide=seg*1.42,hh=Math.min(panoCv.height,wide*im.naturalHeight/im.naturalWidth);
      const tmp=document.createElement('canvas');tmp.width=Math.ceil(wide);tmp.height=panoCv.height;const t=tmp.getContext('2d');
      t.drawImage(im,0,panoCv.height-hh,wide,hh);
      t.globalCompositeOperation='destination-in';const m=t.createLinearGradient(0,0,wide,0);m.addColorStop(0,'rgba(0,0,0,0)');m.addColorStop(.22,'#000');m.addColorStop(.78,'#000');m.addColorStop(1,'rgba(0,0,0,0)');t.fillStyle=m;t.fillRect(0,0,wide,panoCv.height);
      for(const dx of[0,-panoCv.width,panoCv.width])pg.drawImage(tmp,cx-wide/2+dx,0);
      // the floor of the picture melts into the table
      const fade=pg.createLinearGradient(0,panoCv.height*.78,0,panoCv.height);fade.addColorStop(0,'rgba(5,8,9,0)');fade.addColorStop(1,'rgba(5,8,9,.92)');pg.fillStyle=fade;pg.fillRect(0,panoCv.height*.78,panoCv.width,panoCv.height*.22);
      pano.needsUpdate=true;};
    im.src=A+n+'.webp';});
  const R=44,panoH=R*2*Math.PI/4*1.42/1.5;
  const dome=new THREE.Mesh(new THREE.CylinderGeometry(R,R,panoH,96,1,true),new THREE.MeshBasicMaterial({map:pano,side:THREE.BackSide,fog:false,toneMapped:false,color:0xd8d8d8}));
  dome.position.y=panoH/2-6;scene.add(dome);

  /* ── the fields: a dark stone well with a gold rim; the coloured ones carry a gem inlay; a glow that lights up under a figure ── */
  const fields=new Map();
  const wellG=new THREE.CylinderGeometry(.455,.49,.1,40),ringG=new THREE.TorusGeometry(.5,.052,10,48),glowG=new THREE.CircleGeometry(.66,40),inlayG=new THREE.SphereGeometry(.42,28,12,0,Math.PI*2,0,Math.PI/2);
  const wellM=new THREE.MeshStandardMaterial({color:0x2a2521,roughness:.8,metalness:.1});
  function addField(c,r,col,star){
    const [x,y]=cellXY(c,r),X=wx(x),Z=wz(y),grp=new THREE.Group();grp.position.set(X,0,Z);
    const well=new THREE.Mesh(wellG,wellM);well.position.y=.05;well.receiveShadow=true;grp.add(well);
    const ring=new THREE.Mesh(ringG,goldM);ring.rotation.x=Math.PI/2;ring.position.y=.105;ring.castShadow=true;grp.add(ring);
    if(col){const gm=new THREE.MeshPhysicalMaterial({color:hex(col).multiplyScalar(.85),roughness:.12,metalness:.15,clearcoat:1,clearcoatRoughness:.06,emissive:hex(col),emissiveIntensity:.22,envMapIntensity:1.2});
      const gem=new THREE.Mesh(inlayG,gm);gem.scale.y=.32;gem.position.y=.1;gem.castShadow=true;grp.add(gem);}
    if(star){const sh=new THREE.Shape();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,rr=k%2?.11:.27;sh[k?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr);}
      const sc=Array.isArray(star)?hex(star):new THREE.Color(0xe8c872);
      const sm=new THREE.Mesh(new THREE.ShapeGeometry(sh),new THREE.MeshStandardMaterial({color:sc,emissive:sc,emissiveIntensity:.9,roughness:.35,metalness:.4}));sm.rotation.x=-Math.PI/2;sm.position.y=.112;grp.add(sm);}
    const glow=new THREE.Mesh(glowG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));glow.rotation.x=-Math.PI/2;glow.position.y=.14;grp.add(glow);
    scene.add(grp);fields.set(c+','+r,{glow,col:-1});
  }
  TRACK.forEach((cr,i)=>addField(cr[0],cr[1],i%13===12?COL[((i+1)/13)%4]:null,i%13===7?COL[Math.floor(i/13)]:false));
  for(let k=1;k<=5;k++)for(let w=0;w<4;w++){const cr=LANEC[w](k);addField(cr[0],cr[1],COL[w],false);}
  // the four yards: a gem-coloured ring at each of the four sockets
  for(let c=0;c<4;c++)for(let k=0;k<4;k++){const [x,y]=yardPad(c,k);
    const t=new THREE.Mesh(new THREE.TorusGeometry(.5,.06,10,44),new THREE.MeshStandardMaterial({color:hex(COL[c]),roughness:.35,metalness:.6,emissive:hex(COL[c]),emissiveIntensity:.3}));
    t.rotation.x=Math.PI/2;t.position.set(wx(x),.04,wz(y));t.receiveShadow=true;scene.add(t);
    const d=new THREE.Mesh(new THREE.CylinderGeometry(.44,.46,.05,32),wellM);d.position.set(wx(x),.025,wz(y));d.receiveShadow=true;scene.add(d);}

  /* ── the pawns: one bronze plinth and a different crown for each world ── */
  const footG=new THREE.LatheGeometry([[0,0],[.46,0],[.49,.04],[.46,.11],[.39,.16],[.37,.21],[.3,.27],[0,.29]].map(p=>new THREE.Vector2(...p)),40);
  const edgeG=new THREE.TorusGeometry(.475,.022,10,56);
  const PS=.9;
  function gemMat(c){const col=hex(c);return new THREE.MeshPhysicalMaterial({color:col,roughness:.07,metalness:.15,clearcoat:1,clearcoatRoughness:.04,emissive:col,emissiveIntensity:.2,flatShading:true,envMapIntensity:1.5});}
  const deep=[[8,132,68],[226,150,16],[20,70,190],[184,22,34]];     // emerald, citrine, sapphire, ruby: deeper than the field colours
  const spinners=[];
  function crown(c,g,gm){
    const add=(geo,mat,x,y,z,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=cast;g.add(m);return m;};
    if(c===0){                                                     // Wilds: a cluster of emerald crystals in a bronze collar
      add(new THREE.CylinderGeometry(.075,.1,.2,10),bronzeM,0,.38,0);
      const big=add(new THREE.CylinderGeometry(.19,.24,.6,6),gm,0,.76,0);add(new THREE.ConeGeometry(.19,.4,6),gm,0,1.26,0);
      [[-.26,.55,.18,-.35],[.25,.5,-.12,.4]].forEach(([x,y,z,r])=>{const s=add(new THREE.CylinderGeometry(.1,.13,.36,6),gm,x,y+.3,z);s.rotation.z=r;const t=add(new THREE.ConeGeometry(.1,.24,6),gm,x+Math.sin(-r)*.28,y+.58,z);t.rotation.z=r;});
      add(new THREE.TorusGeometry(.26,.035,8,24),goldM,0,.5,0).rotation.x=Math.PI/2;
    }else if(c===1){                                               // Observatory: an amber gem inside a turning armillary
      add(new THREE.CylinderGeometry(.07,.12,.55,12),bronzeM,0,.55,0);
      const sp=new THREE.Group();sp.position.y=1.05;g.add(sp);
      const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.3,0),gm);gem.scale.y=1.35;gem.castShadow=true;sp.add(gem);
      [0,1].forEach(i=>{const r=new THREE.Mesh(new THREE.TorusGeometry(.46-i*.06,.028,8,40),goldM);r.rotation.set(i?Math.PI/2:Math.PI/2.6,i?0:0,i?0:0);if(i)r.rotation.y=Math.PI/2.3;r.castShadow=true;sp.add(r);});
      spinners.push(sp);
    }else if(c===2){                                               // Archive: a tower of sapphire tiers with gold collars and a spire
      [[.28,.23,.32,.45],[.22,.17,.3,.8],[.16,.11,.28,1.14]].forEach(([r1,r0,h,y])=>{add(new THREE.CylinderGeometry(r0,r1,h,6),gm,0,y,0);add(new THREE.CylinderGeometry(r1+.03,r1+.03,.045,6),goldM,0,y-h/2,0);});
      add(new THREE.ConeGeometry(.12,.42,6),gm,0,1.5,0);add(new THREE.SphereGeometry(.045,10,8),goldM,0,1.74,0);
    }else{                                                         // Vaults: a great ruby held in four bronze claws on a stout pedestal
      add(new THREE.CylinderGeometry(.24,.32,.36,10),bronzeM,0,.46,0);
      const gem=add(new THREE.IcosahedronGeometry(.4,0),gm,0,1.0,0);gem.scale.y=1.12;
      for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;const cl=add(new THREE.CylinderGeometry(.03,.045,.62,8),goldM,Math.cos(a)*.3,.88,Math.sin(a)*.3);cl.rotation.set(Math.sin(a)*.34,0,-Math.cos(a)*.34);}
    }
  }
  const pawns=[[],[],[],[]],hitG=new THREE.SphereGeometry(.85,12,8),hitM=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
  const shieldG=new THREE.SphereGeometry(.82,24,16);
  for(let c=0;c<4;c++){const gm=gemMat(deep[c]);
    for(let k=0;k<4;k++){
      const g=new THREE.Group(),body=new THREE.Group();g.add(body);
      const f=new THREE.Mesh(footG,bronzeM);f.castShadow=true;body.add(f);
      const e=new THREE.Mesh(edgeG,goldM);e.rotation.x=Math.PI/2;e.position.y=.06;body.add(e);
      crown(c,body,gm);
      const hit=new THREE.Mesh(hitG,hitM);hit.position.y=.7;g.add(hit);
      const sh=new THREE.Mesh(shieldG,new THREE.MeshBasicMaterial({color:hex(COL[c]),transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));sh.position.y=.62;sh.visible=false;g.add(sh);
      g.userData={k,c,body,shield:sh};g.scale.setScalar(PS);scene.add(g);pawns[c].push(g);
    }}
  // the arrow over a figure that may move, and the ring where it would land
  const arrowG=new THREE.ConeGeometry(.24,.55,4),arrows=[],rings=[];
  for(let i=0;i<4;i++){const a=new THREE.Mesh(arrowG,new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));a.rotation.x=Math.PI;a.visible=false;scene.add(a);arrows.push(a);
    const t=new THREE.Mesh(new THREE.TorusGeometry(.58,.07,10,44),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,fog:false}));t.rotation.x=Math.PI/2;t.position.y=.16;t.visible=false;scene.add(t);rings.push(t);}

  /* ── landmarks stand upright outside the corners of the slab; they fade when the camera comes close ── */
  const lms=[];
  [['wilds',-10.6,-10.6,6.2],['observatory',10.6,-10.6,6.2],['archive',10.6,10.6,6.2],['vaults',-10.6,10.6,6.2]].forEach(([n,x,z,w])=>{
    new THREE.TextureLoader().load(A+'lm_'+n+'.webp',t=>{t.colorSpace=THREE.SRGBColorSpace;const hgt=w*t.image.height/t.image.width;
      const m=new THREE.Mesh(new THREE.PlaneGeometry(w,hgt),new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.04,fog:true,toneMapped:true,color:0xe8e0d4,depthWrite:false}));
      m.position.set(x,hgt/2-.2,z);m.renderOrder=2;scene.add(m);lms.push(m);});});

  /* ── the die: a cube of obsidian and gold that tumbles and lands on its number ── */
  function pips(n){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,128,128);gr.addColorStop(0,'#1c1812');gr.addColorStop(1,'#0c0a07');g.fillStyle=gr;g.fillRect(0,0,128,128);
    g.strokeStyle='#d7a845';g.lineWidth=7;g.strokeRect(5,5,118,118);
    const P={1:[[2,2]],2:[[1,1],[3,3]],3:[[1,1],[2,2],[3,3]],4:[[1,1],[1,3],[3,1],[3,3]],5:[[1,1],[1,3],[2,2],[3,1],[3,3]],6:[[1,1],[2,1],[3,1],[1,3],[2,3],[3,3]]}[n];
    g.fillStyle='#f0cf7a';P.forEach(([r,k])=>{g.beginPath();g.arc(22+(k-1)*42+20,22+(r-1)*42+20,n===1?15:10,0,7);g.fill();});
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
  const faceN=[3,4,1,6,2,5],faceNormal={3:[1,0,0],4:[-1,0,0],1:[0,1,0],6:[0,-1,0],2:[0,0,1],5:[0,0,-1]};
  const die=new THREE.Mesh(new THREE.BoxGeometry(.95,.95,.95),faceN.map(n=>new THREE.MeshStandardMaterial({map:pips(n),roughness:.3,metalness:.5})));die.castShadow=true;die.visible=false;scene.add(die);

  /* ── effects: shockwave rings ── */
  const waves=[];
  function impact(x,y,css,big){
    const m=new THREE.Mesh(new THREE.TorusGeometry(.5,.06,8,48),new THREE.MeshBasicMaterial({color:new THREE.Color(css),transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    m.rotation.x=Math.PI/2;m.position.set(wx(x),.2,wz(y));scene.add(m);waves.push({m,t:0,big});
  }

  /* ── camera: the whole board from above, or low behind the figure that walks ── */
  const camPos=new THREE.Vector3(0,26,4),camLook=new THREE.Vector3(),wantPos=new THREE.Vector3(),wantLook=new THREE.Vector3();
  let hdg=0,lastHdg=0;
  function fovFor(w,h){return w<h?54:40;}
  function overview(w,h){
    const vf=fovFor(w,h)*Math.PI/180,asp=w/h,t=Math.tan(vf/2),e=77*Math.PI/180;
    const d=Math.max(10.4/(t*asp),10.4/t*.96)*1.03;
    wantLook.set(0,0,.6);wantPos.set(0,Math.sin(e)*d,Math.cos(e)*d+.6);
  }
  let size=[w0,h0];
  function resize(){const w=Math.max(100,root.clientWidth),h=Math.max(100,root.clientHeight);if(w===size[0]&&h===size[1])return;size=[w,h];renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=fovFor(w,h);camera.updateProjectionMatrix();}
  function frame(dt,now){
    resize();
    // camera
    const chase=st.follow&&st.focus;
    if(chase){
      const h=st.focus,p=new THREE.Vector3(wx(h.x),0,wz(h.y));
      let d=st.hdg-hdg;d=Math.atan2(Math.sin(d),Math.cos(d));hdg+=d*Math.min(1,dt*3.2);
      const dx=Math.sin(hdg),dz=Math.cos(hdg),portrait=size[0]<size[1];
      const back=portrait?6.8:6.2;wantPos.set(p.x-dx*back,2.55,p.z-dz*back);wantLook.set(p.x+dx*3.6,1.35,p.z+dz*3.6);
    }else overview(size[0],size[1]);
    const k=1-Math.pow(.0012,dt);camPos.lerp(wantPos,k);camLook.lerp(wantLook,k);
    camera.position.copy(camPos);
    if(st.bump>0){camera.position.lerp(camLook,st.bump*.05);}
    st.bump=Math.max(0,st.bump-.025);
    if(st.shakeT>0){st.shakeT-=.016;camera.position.x+=(Math.random()-.5)*.25;camera.position.y+=(Math.random()-.5)*.2;}
    camera.lookAt(camLook);
    // landmarks face the camera and fade when it is close
    for(const m of lms){m.rotation.y=Math.atan2(camera.position.x-m.position.x,camera.position.z-m.position.z);const dd=Math.hypot(camera.position.x-m.position.x,camera.position.z-m.position.z);m.material.opacity=Math.max(0,Math.min(1,(dd-4)/5))*Math.max(0,Math.min(1,(13-camera.position.y)/3));m.visible=m.material.opacity>.02;}
    // arrows and landing rings
    arrows.forEach(a=>a.visible=false);rings.forEach(r=>r.visible=false);
    st.choices.forEach((h,i)=>{if(i>3)return;const g=pawns[h.color][h.k];arrows[i].visible=true;arrows[i].position.set(g.position.x,1.95+Math.sin(now/200+i)*.14,g.position.z);
      if(h.tx!=null){rings[i].visible=true;rings[i].position.set(wx(h.tx),.16,wz(h.ty));rings[i].scale.setScalar(1+Math.sin(now/260)*.06);}});
    // shockwaves
    for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.t+=dt;const k2=w.t/.7;if(k2>=1){scene.remove(w.m);waves.splice(i,1);continue;}w.m.scale.setScalar(1+k2*(w.big?7:5));w.m.material.opacity=.9*(1-k2);}
    spinners.forEach((s,i)=>{s.rotation.y+=dt*.9;});
    renderer.render(scene,camera);
    // keep it smooth on a weaker iPad: watch the frame time and ease the resolution down once or twice
    q.n++;q.t+=dt;if(q.n===120){const avg=q.t/q.n;if(avg>.034&&q.step<2){q.step++;pr=q.step===1?Math.min(pr,1.5):1;renderer.setPixelRatio(pr);renderer.setSize(size[0],size[1],false);if(q.step===2){key.shadow.mapSize.set(1024,1024);if(key.shadow.map){key.shadow.map.dispose();key.shadow.map=null;}}}q.n=0;q.t=0;}
  }
  const q={n:0,t:0,step:0};

  /* ── the stage calls these ── */
  function place(h){
    const g=pawns[h.color][h.k];g.visible=!!h.on;if(!h.on)return;
    g.position.set(wx(h.x),(h.lift||0)*S,wz(h.y));
    const sx=h.sqx||1,sy=h.sqy||1;g.scale.set(PS*sx,PS*sy,PS*sx);
    g.rotation.set(0,hdgOf(h),h.spin?h.spin*Math.PI/180:0);
    g.userData.shield.visible=!!h.shield;if(h.shield){g.userData.shield.material.opacity=.16+Math.sin(performance.now()/260+h.k)*.06;}
  }
  const hdgOf=h=>(h.k*1.3+h.color);
  function field(key,f){const g=fields.get(key);if(!g)return;if(g.col!==f.col&&f.col>=0){g.col=f.col;g.glow.material.color.set(hex(COL[f.col]).multiplyScalar(1.1));}
    g.glow.material.opacity=f.lit*.62+f.flash*.5;g.glow.scale.setScalar(1+f.flash*.5);}
  function toScreen(x,y,lift){const v=new THREE.Vector3(wx(x),(lift||0)*S,wz(y)).project(camera);return[(v.x*.5+.5)*size[0],(-v.y*.5+.5)*size[1]];}
  async function roll(n,c,u){
    const {tween,wait,sndDie,burst}=u;
    die.visible=true;
    const q1=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...faceNormal[n]),new THREE.Vector3(0,1,0));
    const ax=new THREE.Vector3(Math.random()-.5,Math.random(),Math.random()-.5).normalize(),ang=Math.PI*(5+Math.random()*2);
    const from=c!=null?yardPad(c,1):[900,900],fx=wx(from[0])*.9,fz=wz(from[1])*.9,tx=(Math.random()-.5)*.8,tz=(Math.random()-.5)*.8;
    sndDie();
    await tween(1.15,k=>{
      const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
      const y=Math.abs(Math.sin(Math.pow(k,.8)*Math.PI*2.7))*(1-k)*2.6+.5;
      die.position.set(fx+(tx-fx)*e,y,fz+(tz-fz)*e);
      const qs=new THREE.Quaternion().setFromAxisAngle(ax,(1-e)*ang);die.quaternion.copy(qs.multiply(q1));});
    die.position.set(tx,.5,tz);die.quaternion.copy(q1);burst(900+tx*100,900+tz*100,10,['#d9c9a0','#fff3d0'],.35,6);
    await wait(.8);die.visible=false;
  }
  function pick(ev){
    if(!st.choices.length||!st.onPick)return;
    const r=cv.getBoundingClientRect(),m=new THREE.Vector2((ev.clientX-r.left)/r.width*2-1,-((ev.clientY-r.top)/r.height)*2+1);
    const rc=new THREE.Raycaster();rc.setFromCamera(m,camera);
    const objs=st.choices.map(h=>pawns[h.color][h.k]);const hits=rc.intersectObjects(objs,true);
    if(hits.length){let o=hits[0].object;while(o&&!objs.includes(o))o=o.parent;if(o){ev.stopPropagation();st.onPick(o.userData.k);}}
  }
  cv.addEventListener('pointerdown',pick);
  return{place,field,frame,toScreen,roll,impact,canvas:cv,debug:{scene,camera,renderer,pano,dome},hdg:()=>hdg,setHdg:v=>{hdg=v;}};
}
