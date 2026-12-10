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
  const vig=document.createElement('div');vig.style.cssText='position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 78% 70% at 50% 46%,rgba(0,0,0,0) 55%,rgba(3,5,8,.62) 100%)';root.insertBefore(vig,cv.nextSibling);
  const lite=(navigator.maxTouchPoints||0)>1;                 // tablets and phones: fewer pixels and fewer lamps
  let pr=Math.min(window.devicePixelRatio||1,lite?1.5:2);
  renderer.setPixelRatio(pr);renderer.setSize(w0,h0,false);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;   // shadows are redrawn only when something moves
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x05080a);scene.fog=new THREE.Fog(0x06090a,22,62);
  const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture;scene.environmentIntensity=.6;
  const camera=new THREE.PerspectiveCamera(42,w0/h0,.1,260);

  /* ── light: a warm key from the upper left with real shadows, cool fill from above, a blue rim from behind ── */
  const key=new THREE.DirectionalLight(0xffd59c,2.6);key.position.set(-8,15,7);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:44});key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=3;
  scene.add(key);scene.add(new THREE.HemisphereLight(0x8fa6e0,0x2a1b10,.36));
  const rim=new THREE.DirectionalLight(0x6f9cff,1.15);rim.position.set(9,6,-10);scene.add(rim);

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
  const table=new THREE.Mesh(new THREE.CircleGeometry(48,72),new THREE.MeshStandardMaterial({map:tableTex,color:0x2c2724,roughness:1,metalness:0,envMapIntensity:0}));table.rotation.x=-Math.PI/2;table.position.y=-1.4;table.receiveShadow=true;scene.add(table);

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
  const floor=new THREE.Group();scene.add(floor);
  const shared=new Map(),share=(key,make)=>{let m=shared.get(key);if(!m)shared.set(key,m=make());return m;};
  function addField(c,r,col,star){
    const [x,y]=cellXY(c,r),X=wx(x),Z=wz(y),grp=new THREE.Group();grp.position.set(X,0,Z);
    const well=new THREE.Mesh(wellG,wellM);well.position.y=.05;well.receiveShadow=true;grp.add(well);
    const ring=new THREE.Mesh(ringG,goldM);ring.rotation.x=Math.PI/2;ring.position.y=.105;ring.castShadow=true;grp.add(ring);
    if(col){const gm=share('g'+col,()=>new THREE.MeshPhysicalMaterial({color:hex(col).multiplyScalar(.85),roughness:.12,metalness:.15,clearcoat:1,clearcoatRoughness:.06,emissive:hex(col),emissiveIntensity:.22,envMapIntensity:1.2}));
      const gem=new THREE.Mesh(inlayG,gm);gem.scale.y=.32;gem.position.y=.1;gem.castShadow=true;grp.add(gem);}
    if(star){const sh=new THREE.Shape();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,rr=k%2?.11:.27;sh[k?'lineTo':'moveTo'](Math.cos(a)*rr,Math.sin(a)*rr);}
      const sc=Array.isArray(star)?hex(star):new THREE.Color(0xe8c872);
      const sm=new THREE.Mesh(new THREE.ShapeGeometry(sh),share('s'+sc.getHex(),()=>new THREE.MeshStandardMaterial({color:sc,emissive:sc,emissiveIntensity:.9,roughness:.35,metalness:.4})));sm.rotation.x=-Math.PI/2;sm.position.y=.112;grp.add(sm);}
    const glow=new THREE.Mesh(glowG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));glow.rotation.x=-Math.PI/2;glow.position.set(X,.14,Z);glow.visible=false;scene.add(glow);
    floor.add(grp);fields.set(c+','+r,{glow,col:-1});
  }
  TRACK.forEach((cr,i)=>addField(cr[0],cr[1],i%13===12?COL[((i+1)/13)%4]:null,i%13===7?COL[Math.floor(i/13)]:false));
  for(let k=1;k<=5;k++)for(let w=0;w<4;w++){const cr=LANEC[w](k);addField(cr[0],cr[1],COL[w],false);}
  // the four yards: a gem-coloured ring at each of the four sockets
  for(let c=0;c<4;c++)for(let k=0;k<4;k++){const [x,y]=yardPad(c,k);
    const t=new THREE.Mesh(new THREE.TorusGeometry(.5,.06,10,44),share('y'+c,()=>new THREE.MeshStandardMaterial({color:hex(COL[c]),roughness:.35,metalness:.6,emissive:hex(COL[c]),emissiveIntensity:.3})));
    t.rotation.x=Math.PI/2;t.position.set(wx(x),.04,wz(y));t.receiveShadow=true;floor.add(t);
    const d=new THREE.Mesh(new THREE.CylinderGeometry(.44,.46,.05,32),wellM);d.position.set(wx(x),.025,wz(y));d.receiveShadow=true;floor.add(d);}

  /* ── the pawns: one bronze plinth and a different crown for each world ── */
  // one elegant turned piece for everybody (bronze foot, slim waist, gold collar, a cup), with a cut gem in four gold prongs; the cut of the gem is the world's own
  const haloTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(.3,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);})();
  function halo(css,size,op){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex,color:new THREE.Color(css),transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));s.scale.setScalar(size);s.raycast=()=>{};return s;}
  const V=a=>a.map(p=>new THREE.Vector2(p[0],p[1]));
  const footG=new THREE.LatheGeometry(V([[0,0],[.46,0],[.49,.03],[.49,.08],[.44,.12],[.34,.17],[.24,.25],[.17,.4],[.14,.58],[.15,.68],[.22,.74],[.27,.8],[.2,.84],[0,.84]]),48);
  const edgeG=new THREE.TorusGeometry(.485,.02,10,56),collarG=new THREE.TorusGeometry(.17,.03,10,32),cupG=new THREE.TorusGeometry(.26,.026,10,36);
  const PS=1.06;
  function gemMat(c){const col=hex(c);return new THREE.MeshPhysicalMaterial({color:col,roughness:.02,metalness:.45,clearcoat:1,clearcoatRoughness:0,emissive:col,emissiveIntensity:.09,flatShading:true,envMapIntensity:3,vertexColors:true});}
  function faceted(geo,seed){const g=geo.index?geo.toNonIndexed():geo,n=g.attributes.position.count,col=[];let R=seed||5;for(let i=0;i<n;i+=3){R=(R*16807)%2147483647;const r=R/2147483647,k=r<.14?2.1:.4+r*.85;for(let j=0;j<3;j++)col.push(k,k,k);}g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;}
  const deep=[[4,112,52],[214,126,6],[12,48,170],[160,8,24]];     // emerald, citrine, sapphire, ruby: deeper than the field colours
  const spinners=[];
  // [segments, crown height, girdle radius, pavilion depth, table radius] for each world's cut: emerald step cut, citrine brilliant, sapphire tall oval, ruby round
  const CUT=[[8,.13,.3,.3,.17],[10,.15,.34,.28,.2],[6,.2,.28,.4,.14],[14,.17,.35,.3,.2]];
  function gemGeo(c){const [n,ch,r,pd,tr]=CUT[c];return faceted(new THREE.LatheGeometry(V([[0,-pd],[r*.55,-pd*.45],[r,0],[r*.96,.04],[(r+tr)/2,ch*.65],[tr,ch],[0,ch]]),n),c+3);}
  function crown(c,g,gm){
    const add=(geo,mat,x,y,z,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=cast;g.add(m);return m;};
    add(collarG,goldM,0,.62,0).rotation.x=Math.PI/2;add(cupG,goldM,0,.79,0).rotation.x=Math.PI/2;
    const gp=new THREE.Group();gp.position.y=1.27;gp.scale.setScalar(1.28);g.add(gp);
    const gem=new THREE.Mesh(gemGeo(c),gm);gem.castShadow=true;gp.add(gem);gp.add(halo('rgb('+deep[c].join(',')+')',1.0,.32));const tw=halo('#ffffff',.17,.9);tw.position.set(.13,.15,.2);gp.add(tw);spinners.push(gp);
    for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,r=CUT[c][2];                          // four slim prongs rising from the cup round the gem's girdle
      const pr=new THREE.Mesh(new THREE.CylinderGeometry(.018,.03,.46,6),goldM);pr.position.set(Math.cos(a)*(r*.62+.05),1.0,Math.sin(a)*(r*.62+.05));pr.rotation.set(Math.sin(a)*.2,0,-Math.cos(a)*.2);pr.castShadow=true;g.add(pr);}
  }
  const pawns=[[],[],[],[]],hitG=new THREE.SphereGeometry(.85,12,8),hitM=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
  const shieldG=new THREE.SphereGeometry(.82,24,16);
  for(let c=0;c<4;c++){const gm=gemMat(deep[c]);
    for(let k=0;k<4;k++){
      const g=new THREE.Group(),body=new THREE.Group();g.add(body);
      const f=new THREE.Mesh(footG,bronzeM);f.castShadow=true;body.add(f);
      const e=new THREE.Mesh(edgeG,goldM);e.rotation.x=Math.PI/2;e.position.y=.06;body.add(e);
      crown(c,body,gm);
      const hit=new THREE.Mesh(hitG,hitM);hit.visible=false;hit.position.y=.8;g.add(hit);
      const sh=new THREE.Mesh(shieldG,new THREE.MeshBasicMaterial({color:hex(COL[c]),transparent:true,opacity:.2,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));sh.position.y=.7;sh.visible=false;g.add(sh);
      g.userData={k,c,body,shield:sh};g.scale.setScalar(PS);scene.add(g);pawns[c].push(g);
    }}
  // the arrow over a figure that may move, and the ring where it would land
  const arrowG=new THREE.ConeGeometry(.24,.55,4),arrows=[],rings=[];
  for(let i=0;i<4;i++){const a=new THREE.Mesh(arrowG,new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));a.rotation.x=Math.PI;a.visible=false;scene.add(a);arrows.push(a);
    const t=new THREE.Mesh(new THREE.TorusGeometry(.58,.07,10,44),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,fog:false}));t.rotation.x=Math.PI/2;t.position.y=.16;t.visible=false;scene.add(t);rings.push(t);}

  /* ── the four worlds, modelled in 3D in the outer corners of their yards (each built for the top-left corner, then turned) ── */
  const lms=[];
  const mat=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.85,metalness:.05,flatShading:true},o));
  const glowM=c=>new THREE.MeshBasicMaterial({color:c,fog:false});
  const M={bark:mat(0x5d3b1e),barkD:mat(0x3f2814),leaf:mat(0x2f8a34,{emissive:0x0a2a0c}),leaf2:mat(0x58a63a,{emissive:0x10300c}),leaf3:mat(0x1f6a2c,{emissive:0x061d09}),rock:mat(0x6c6b62),rockD:mat(0x45443f),moss:mat(0x3e7a2c),
    stone:mat(0x55545c),stoneB:mat(0x3c4256),copper:new THREE.MeshStandardMaterial({color:0xb9783a,roughness:.34,metalness:.95}),verd:mat(0x3d8f7c,{metalness:.3,roughness:.5}),wood:mat(0x4b2d16,{roughness:.7}),roof:mat(0x2d5f73,{metalness:.25,roughness:.55}),
    dark:mat(0x2b2623),lava:glowM(0xff6a22),amber:glowM(0xffc15a),teal:glowM(0x5affd2),flame:glowM(0xffa23a),night:mat(0x14161e,{flatShading:false}),paper:mat(0xe9dcc0,{flatShading:false}),
    coin:new THREE.MeshStandardMaterial({color:0xf0c24a,roughness:.25,metalness:1,flatShading:true})};
  const ruby=new THREE.MeshPhysicalMaterial({color:0xa0101c,roughness:.08,metalness:.4,clearcoat:1,emissive:0x50040a,flatShading:true,envMapIntensity:2});
  const put=(g,geo,m,x,y,z,o={})=>{const e=new THREE.Mesh(geo,m);e.position.set(x,y,z);if(o.rx)e.rotation.x=o.rx;if(o.ry)e.rotation.y=o.ry;if(o.rz)e.rotation.z=o.rz;if(o.s)e.scale.set(o.s[0],o.s[1],o.s[2]);e.castShadow=o.cast!==false;e.receiveShadow=true;g.add(e);return e;};
  const rock=(g,x,z,r,m)=>put(g,new THREE.DodecahedronGeometry(r,0),m||M.rock,x,r*.45,z,{ry:x*3.1,s:[1,.7,1.1]});
  const crystal=(g,x,z,h,m,tilt,ry)=>{const c=new THREE.Group();c.position.set(x,0,z);c.rotation.set(tilt||0,ry||0,(tilt||0)*.6);g.add(c);put(c,new THREE.CylinderGeometry(h*.12,h*.17,h*.7,6),m,0,h*.35,0);put(c,new THREE.ConeGeometry(h*.12,h*.32,6),m,0,h*.86,0);return c;};
  const books=(g,x,z,n,ry)=>{const cs=[0x7a1f1f,0x1f3f7a,0x2d6b3a,0x6b4a1a,0x4a2a6a];const b=new THREE.Group();b.position.set(x,0,z);b.rotation.y=ry;g.add(b);let y=0;for(let i=0;i<n;i++){const h=.09+((i*7)%3)*.025;put(b,new THREE.BoxGeometry(.62-(i%3)*.06,h,.42),mat(cs[i%5],{roughness:.6}),((i*5)%3-1)*.03,y+h/2,0);y+=h;}return b;};
  const candle=(g,x,z,h)=>{h=h||.32;put(g,new THREE.CylinderGeometry(.035,.04,h,8),M.paper,x,h/2,z);put(g,new THREE.SphereGeometry(.045,8,6),M.flame,x,h+.05,z,{s:[.8,1.5,.8],cast:false});const gl=halo('#ffb257',.8,.6);gl.position.set(x,h+.07,z);g.add(gl);};
  const mound=(g,x,z,r,m)=>put(g,new THREE.SphereGeometry(r,16,10,0,Math.PI*2,0,Math.PI/2),m,x,0,z,{s:[1,.45,1]});
  /* ── the Wilds: an old oak with twisted trunk, spreading roots and a canopy of thousands of leaf sprays (after the painted tree) ── */
  const seeded=n=>()=>(n=(n*16807)%2147483647)/2147483647;
  function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1]);}t.anisotropy=4;return t;}
  function oakWood(){
    const R=seeded(11),bark=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#6a4524';g.fillRect(0,0,w,h);
      for(let i=0;i<420;i++){const x=R()*w,y=R()*h,len=20+R()*70;g.strokeStyle=['#3a230f','#4d3017','#8a5d30','#a8753c','#2c1a0b'][i%5];g.lineWidth=1+R()*3.5;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+R()*10-5,y+len*.3,x+R()*10-5,y+len*.6,x+R()*8-4,y+len);g.stroke();}
      for(let i=0;i<500;i++){g.fillStyle=['#4f6b1e','#6f8a28','#33480f'][i%3];g.globalAlpha=.55;const x=(R()<.5?R()*.3:R())*w;g.fillRect(x,R()*h,2+R()*4,2+R()*3);}g.globalAlpha=1;},[1,2]);
    return new THREE.MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:2.2,roughness:.92,metalness:0,emissive:0x1c0e04});
  }
  function limb(g,m,pts,r0,r1,seg){                                 // a tapering, slightly knotted tube along a curve
    const cv=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],p[1],p[2]))),n=seg||24,rad=9,F=cv.computeFrenetFrames(n,false),pos=[],uv=[],idx=[],v=new THREE.Vector3();
    for(let i=0;i<=n;i++){const t=i/n,c=cv.getPointAt(t),r=(r0+(r1-r0)*t)*(1+.12*Math.sin(t*23+r0*40));
      for(let j=0;j<=rad;j++){const a=j/rad*Math.PI*2;v.copy(c).addScaledVector(F.normals[i],Math.cos(a)*r).addScaledVector(F.binormals[i],Math.sin(a)*r);pos.push(v.x,v.y,v.z);uv.push(j/rad,t*cv.getLength()/1.6);}}
    for(let i=0;i<n;i++)for(let j=0;j<rad;j++){const a=i*(rad+1)+j,b=a+rad+1;idx.push(a,a+1,b,b,a+1,b+1);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    return put(g,geo,m,0,0,0);
  }
  function leafSpray(seed){                                         // one spray of small oak leaves on a clear ground
    const R=seeded(seed);return canvasTex(128,128,g=>{for(let i=0;i<46;i++){const a=R()*7,d=Math.sqrt(R())*48,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,l=9+R()*8,li=58+R()*30|0;
      g.save();g.translate(x,y);g.rotate(R()*7);g.fillStyle='rgb('+(li+135)+','+(li+165)+','+(li+95)+')';g.beginPath();g.ellipse(0,0,l,l*.55,0,0,7);g.fill();g.strokeStyle='rgba(30,40,10,.7)';g.lineWidth=1.4;g.beginPath();g.moveTo(-l,0);g.lineTo(l,0);g.stroke();g.restore();}});
  }
  function foliage(g,tex,list,glow){                                 // many small cards, each with its own place and colour
    const m=new THREE.MeshStandardMaterial({map:tex,alphaTest:.45,side:THREE.DoubleSide,roughness:.8,metalness:0,emissive:0x1c1404,emissiveIntensity:glow});
    const im=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),m,list.length),o=new THREE.Object3D();
    list.forEach((l,i)=>{o.position.set(l[0],l[1],l[2]);o.rotation.set(l[4],l[5],l[6]);o.scale.setScalar(l[3]);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,l[7]);});
    im.castShadow=true;im.receiveShadow=true;g.add(im);return im;
  }
  function stone(g,x,z,r,m,seed){const geo=new THREE.IcosahedronGeometry(r,2),p=geo.attributes.position,v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const k=1+.22*Math.sin(v.x*11+seed)*Math.sin(v.y*13+seed*2)*Math.sin(v.z*9+seed);v.multiplyScalar(k);p.setXYZ(i,v.x,v.y,v.z);}geo.computeVertexNormals();
    return put(g,geo,m,x,r*.4,z,{ry:seed,s:[1.15,.65,1]});}
  function oak(g){
    const R=seeded(7),wood=oakWood(),T=new THREE.Group();T.position.set(-2.75,0,-2.75);T.scale.set(1.14,1.1,1.14);g.add(T);
    // trunk: six strands twisting round each other, each running down into a root and up into a bough
    for(let i=0;i<6;i++){const a=i*Math.PI/3+.3,P=(ang,r,y)=>[Math.cos(ang)*r,y,Math.sin(ang)*r];
      const len=1.25+R()*.55;
      limb(T,wood,[P(a-.5,len,.03),P(a-.25,len*.62,.13),P(a,.5,.34),P(a+.55,.28,.9),P(a+1.15,.24,1.6),P(a+1.55,.34,2.2),P(a+1.7,.75,2.75+R()*.25),P(a+1.6,1.25+R()*.3,3.2+R()*.5)],.21,.05,34);
      limb(T,wood,[P(a-.25,len*.62,.13),P(a+.15,len*.95,.07),P(a+.05,len*1.25,.02)],.08,.012,10);
      limb(T,wood,[P(a+1.55,.34,2.2),P(a+2.3,.7,2.8),P(a+2.5,1.1,3.45+R()*.5)],.1,.02,14);}
    limb(T,wood,[[0,0,0],[.05,.9,0],[-.05,1.8,.04],[.04,2.8,0],[0,3.5,-.05]],.46,.1,22);
    // canopy: round clumps of leaf sprays, deep green with a warm golden side toward the light
    const clumps=[[0,4.35,0,.85],[-1.05,3.8,.25,.75],[1.05,3.85,-.15,.78],[.15,3.75,1.05,.68],[-.2,3.7,-1.05,.72],[.85,3.35,.75,.55],[-.8,3.4,-.75,.58],[-1.4,3.15,-.2,.5],[1.45,3.2,.3,.5],[-.6,4.5,-.45,.55],[.65,4.55,.35,.55],[-.75,3.2,.9,.5],[.7,3.15,-.95,.5]];
    const gold=new THREE.Color(0xd8921c),deepG=new THREE.Color(0x173a14),lime=new THREE.Color(0x587a22),leaves=[[],[]];
    clumps.forEach((c,ci)=>{const n=Math.round(120*c[3]*c[3])+24;for(let i=0;i<n;i++){const u=R()*2-1,th=R()*6.283,q=Math.sqrt(1-u*u),d=c[3]*(.55+.5*Math.sqrt(R()));
      const x=c[0]*1.14+q*Math.cos(th)*d,y=c[1]+u*d*.62,z=c[2]*1.14+q*Math.sin(th)*d,warm=Math.max(0,Math.min(1,(-x*.75+z*.25)*.62+(R()-.5)*.95)),high=Math.max(0,Math.min(1,u*.8+R()*.3));
      const col=deepG.clone().lerp(lime,high).lerp(gold,warm);
      leaves[(i+ci)%2].push([x,y,z,.3+R()*.17,-1.15+(R()-.5)*1.3,(R()-.5)*1.2,R()*6.28,col]);}});
    foliage(T,leafSpray(3),leaves[0],1);foliage(T,leafSpray(29),leaves[1],1);
    const sun=new THREE.PointLight(0xffa640,7,5.5,1.6);sun.position.set(-1.9,2.5,.9);if(!lite)T.add(sun);                 // the golden glow on the trunk and the sunny side
    // ivy climbing the trunk
    const ivy=[];for(let i=0;i<260;i++){const t=R(),y=.15+t*2.3,a=1.2+t*4.2+(R()-.5)*.8,r=.52-.14*Math.min(1,t*1.8)+R()*.04;ivy.push([Math.cos(a)*r,y,Math.sin(a)*r,.13+R()*.08,(R()-.5)*.8,-a+Math.PI/2+(R()-.5),R()*6.28,lime.clone().lerp(deepG,R())]);}
    foliage(T,leafSpray(41),ivy,1);
    // ground: moss, stones, ferns, grass tufts and glowing mushrooms round the roots, all clear of the pawns
    const moss=new THREE.MeshStandardMaterial({color:0x4c6e22,roughness:1}),grey=new THREE.MeshStandardMaterial({color:0x78715f,roughness:.95}),free=(x,z)=>Math.hypot(x,z)>2.62&&Math.abs(x)<3.3&&Math.abs(z)<3.3;
    [[-2.9,-1.6,.55],[-1.6,-2.95,.5],[-3.0,-3.0,.7]].forEach(a=>mound(g,a[0],a[1],a[2],moss));
    [[-3.05,-.95,.3],[-2.7,-1.25,.18],[-.95,-3.05,.27],[-1.35,-3.2,.17],[-3.15,-1.9,.2],[-1.9,-3.2,.22],[-2.1,-2.0,.16]].forEach((a,i)=>stone(g,a[0],a[1],a[2],grey,i+1.7));
    const frond=canvasTex(64,256,g2=>{g2.strokeStyle='#5c8a2e';g2.lineWidth=4;g2.beginPath();g2.moveTo(32,256);g2.lineTo(32,6);g2.stroke();g2.fillStyle='#3f7222';for(let i=0;i<15;i++){const y=238-i*15,l=30*(1-i/19);[-1,1].forEach(sd=>{g2.save();g2.translate(32,y);g2.rotate(sd*1.15);g2.beginPath();g2.ellipse(0,-l*.55,5.5,l*.58,0,0,7);g2.fill();g2.restore();});}});
    const fm=new THREE.MeshStandardMaterial({map:frond,alphaTest:.4,side:THREE.DoubleSide,roughness:.8,emissive:0x0a1404});
    const fg=new THREE.PlaneGeometry(.26,.9,1,6);fg.translate(0,.45,0);{const p=fg.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/.9;p.setZ(i,y*y*.45);p.setY(i,p.getY(i)*(1-.25*y));}fg.computeVertexNormals();}
    [[-3.05,-.35],[-3.15,-1.35],[-.35,-3.05],[-1.35,-2.75],[-2.65,-1.75],[-3.1,.25],[.3,-3.15]].forEach(a=>{if(!free(a[0],a[1]))return;for(let k=0;k<7;k++){const f=put(g,fg,fm,a[0],0,a[1]);f.rotation.order='YXZ';f.rotation.y=k*.9+R();f.rotation.x=.35+R()*.45;f.scale.setScalar(.6+R()*.4);}});
    const cap=new THREE.MeshStandardMaterial({color:0x7fe8d6,emissive:0x2fbfae,emissiveIntensity:.9,roughness:.5}),stem=new THREE.MeshStandardMaterial({color:0xe9dfc4,roughness:.8});
    [[-3.15,-.65,.09],[-3.0,-.55,.06],[-.65,-3.15,.1],[-.5,-3.0,.06],[-2.25,-2.0,.08],[-1.95,-2.3,.06]].forEach(a=>{const r=a[2];put(g,new THREE.CylinderGeometry(r*.3,r*.42,r*2.2,8),stem,a[0],r*1.1,a[1]);put(g,new THREE.SphereGeometry(r*1.35,14,8,0,Math.PI*2,0,Math.PI/2),cap,a[0],r*2.1,a[1],{s:[1,.75,1],cast:false});const gl=halo('#4fe0cc',r*8,.35);gl.position.set(a[0],r*2.4,a[1]);g.add(gl);});
  }
  /* ── building kit for the three built worlds (after the painted landmarks): masonry, slate and metal textures, arched lit windows ── */
  const masonry=(base,line,seed)=>{const R=seeded(seed);return canvasTex(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);
    for(let r=0;r<8;r++){const off=(r%2)*24;for(let c=-1;c<6;c++){const x=c*48+off,y=r*32,v=R();g.fillStyle=v<.5?'rgba(0,0,0,'+(v*.5)+')':'rgba(255,225,180,'+((v-.5)*.28)+')';g.fillRect(x+2,y+2,44,28);g.strokeStyle=line;g.lineWidth=3;g.strokeRect(x,y,48,32);g.strokeStyle='rgba(255,230,190,.18)';g.lineWidth=1.5;g.beginPath();g.moveTo(x+3,y+29);g.lineTo(x+3,y+3);g.lineTo(x+45,y+3);g.stroke();}}
    for(let i=0;i<900;i++){g.fillStyle=R()<.5?'rgba(0,0,0,.3)':'rgba(255,230,200,.12)';g.fillRect(R()*w,R()*h,2,2);}},[2,2]);};
  const stoneMat=(tex,tint)=>new THREE.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:2,color:tint||0xffffff,roughness:.9,metalness:.05});
  const slate=canvasTex(128,128,(g,w,h)=>{g.fillStyle='#33455f';g.fillRect(0,0,w,h);for(let r=0;r<10;r++)for(let c=-1;c<9;c++){const x=c*16+(r%2)*8,y=r*13;g.fillStyle=['#2b3a52','#3b5070','#344868','#44587a'][(r*5+c*3+40)%4];g.beginPath();g.moveTo(x,y);g.lineTo(x+16,y);g.lineTo(x+16,y+9);g.arc(x+8,y+9,8,0,Math.PI);g.closePath();g.fill();g.strokeStyle='rgba(0,0,0,.45)';g.stroke();}},[2,2]);
  const plates=canvasTex(256,128,(g,w,h)=>{g.fillStyle='#8a5b2c';g.fillRect(0,0,w,h);const R=seeded(5);for(let c=0;c<16;c++)for(let r=0;r<5;r++){g.fillStyle=['#6d4a28','#a06a30','#4f6458','#b07c38','#7d5a30'][(R()*5)|0];g.fillRect(c*16+1,r*26+1,14,24);g.fillStyle='rgba(255,214,140,.8)';g.fillRect(c*16+3,r*26+3,2,2);g.fillRect(c*16+11,r*26+21,2,2);}});
  const winTex=canvasTex(64,128,g=>{g.clearRect(0,0,64,128);const arch=(x,y,w,h)=>{g.beginPath();g.moveTo(x,y+h);g.lineTo(x,y+w*.7);g.quadraticCurveTo(x,y+w*.15,x+w/2,y);g.quadraticCurveTo(x+w,y+w*.15,x+w,y+w*.7);g.lineTo(x+w,y+h);g.closePath();};
    arch(2,2,60,124);g.fillStyle='#2a1a0c';g.fill();const r=g.createRadialGradient(32,82,4,32,70,66);r.addColorStop(0,'#fff2b8');r.addColorStop(.45,'#ffb03c');r.addColorStop(1,'#a8500f');arch(10,13,44,106);g.fillStyle=r;g.fill();
    g.strokeStyle='#3a220e';g.lineWidth=4;g.beginPath();g.moveTo(32,14);g.lineTo(32,119);[56,88].forEach(y=>{g.moveTo(10,y);g.lineTo(54,y);});g.moveTo(10,44);g.quadraticCurveTo(22,26,32,44);g.quadraticCurveTo(42,26,54,44);g.stroke();});
  const winM=new THREE.MeshBasicMaterial({map:winTex,alphaTest:.5,toneMapped:false,fog:false});
  const brass=new THREE.MeshStandardMaterial({color:0xc9953f,roughness:.3,metalness:1}),brassD=new THREE.MeshStandardMaterial({color:0x7d5a24,roughness:.45,metalness:.9});
  const box=(g,m,w,h,d,x,y,z,o)=>put(g,new THREE.BoxGeometry(w,h,d),m,x,y,z,o);
  const cyl=(g,m,r0,r1,h,x,y,z,n,o)=>put(g,new THREE.CylinderGeometry(r0,r1,h,n||16),m,x,y,z,o);
  const win=(g,x,y,z,w,h,ry)=>put(g,new THREE.PlaneGeometry(w,h),winM,x,y,z,{ry,cast:false});
  const wins=(g,x,y,z,r,w,h,angles)=>angles.forEach(a=>{win(g,x+Math.sin(a)*r,y,z+Math.cos(a)*r,w,h,a);const gl=halo('#ff9c34',h*1.5,.16);gl.position.set(x+Math.sin(a)*(r+.08),y,z+Math.cos(a)*(r+.08));g.add(gl);});
  function bush(g,x,z,r,seed){const R=seeded(seed),l=[];for(let i=0;i<60;i++){const a=R()*7,d=R()*r;l.push([x+Math.cos(a)*d,.06+R()*r*.8*(1-d/r*.6),z+Math.sin(a)*d,.16+R()*.1,-1.1+(R()-.5),(R()-.5),R()*7,new THREE.Color(0x29501c).lerp(new THREE.Color(0x77902c),R())]);}foliage(g,leafSpray(seed+3),l,1);}
  const flames=[];
  // places a building at its corner, turned to face the viewer and a little inward; the near ones are kept lower so they hide nothing
  function plot(g,i){const T=new THREE.Group(),left=i===0||i===3,near=i>1;T.position.set(near?-2.35:-2.75,0,near?-2.2:-2.75);T.rotation.y=(left?.28:-.28)-wp[i][2];if(near)T.scale.set(.98,1.1,.98);else T.scale.set(1.2,1.3,1.2);g.add(T);return T;}

  // the two near buildings lean back a little, so that from the high view their fronts show and not just their roofs
  function lean(T){const P=new THREE.Group(),B=new THREE.Group();P.position.z=.35;P.rotation.x=-.36;B.position.z=-.35;P.add(B);T.add(P);return B;}

  function observatory(g){                                          // THE CELESTIAL OBSERVATORY
    const T=plot(g,1),ms=stoneMat(masonry('#5a5560','#1d1a22',21)),md=stoneMat(masonry('#6a5240','#241a12',8)),dome=new THREE.MeshStandardMaterial({map:plates,bumpMap:plates,bumpScale:2,roughness:.38,metalness:.8});
    cyl(T,ms,1.04,1.12,.22,0,.11,0,24);cyl(T,ms,.86,.92,1.45,0,.94,0,24);
    for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8,x=Math.sin(a)*.9,z=Math.cos(a)*.9;cyl(T,ms,.07,.08,1.45,x,.94,z,10);cyl(T,brassD,.11,.08,.1,x,1.7,z,10);}
    wins(T,0,.86,0,.915,.4,.95,[0,.79,-.79,1.57,-1.57,3.14]);
    cyl(T,brassD,1.08,.96,.12,0,1.73,0,32);for(let i=0;i<28;i++){const a=i*Math.PI/14;cyl(T,brass,.018,.018,.26,Math.sin(a)*1.04,1.92,Math.cos(a)*1.04,6);}
    put(T,new THREE.TorusGeometry(1.04,.026,6,56),brass,0,2.05,0,{rx:Math.PI/2});
    cyl(T,md,.7,.72,.72,0,2.15,0,24);wins(T,0,2.15,0,.73,.22,.46,[0,.63,-.63,1.26,-1.26,2.5,-2.5]);cyl(T,brass,.8,.74,.12,0,2.56,0,32);
    put(T,new THREE.SphereGeometry(.76,32,18,0,Math.PI*2,0,Math.PI/2),dome,0,2.62,0);
    for(let i=0;i<10;i++)put(T,new THREE.TorusGeometry(.768,.018,6,24,Math.PI/2),brass,0,2.62,0,{ry:i*Math.PI/5+.2});
    cyl(T,brass,.14,.2,.14,0,3.4,0,12);put(T,new THREE.SphereGeometry(.09,12,10),brass,0,3.55,0);cyl(T,brass,.01,.02,.3,0,3.74,0,6);
    const sl=new THREE.Group();sl.position.set(0,2.95,.35);sl.rotation.set(.9,.55,0);T.add(sl);box(sl,M.night,.3,.34,.5,0,.18,0);cyl(sl,brass,.12,.14,.75,0,.62,0,16);cyl(sl,brassD,.16,.16,.1,0,1.02,0,16);cyl(sl,M.night,.1,.1,.02,0,1.08,0,16);
    const ban=canvasTex(64,128,c=>{c.fillStyle='#7a1620';c.beginPath();c.moveTo(4,0);c.lineTo(60,0);c.lineTo(60,104);c.lineTo(32,126);c.lineTo(4,104);c.closePath();c.fill();c.strokeStyle='#e0b050';c.lineWidth=4;c.stroke();c.beginPath();c.arc(32,56,15,0,7);c.stroke();c.beginPath();c.moveTo(32,22);c.lineTo(32,92);c.moveTo(10,56);c.lineTo(54,56);c.stroke();});
    put(T,new THREE.PlaneGeometry(.3,.8),new THREE.MeshStandardMaterial({map:ban,alphaTest:.5,roughness:.8,emissive:0x1a0404}),Math.sin(.39)*1.02,1.28,Math.cos(.39)*1.02,{ry:.39,cast:false});
    [0,1,2].forEach(i=>box(T,ms,.7-i*.08,.08,.22,0,.2-i*.07,1.12+i*.18));
    const A=new THREE.Group();A.position.set(1.42,0,.55);T.add(A);box(A,ms,.62,.28,.62,0,.14,0);cyl(A,brassD,.2,.27,.2,0,.38,0,8);cyl(A,brass,.07,.14,.36,0,.64,0,10);cyl(A,brass,.18,.08,.1,0,.86,0,10);
    const sp=new THREE.Group();sp.position.y=1.38;A.add(sp);put(sp,new THREE.SphereGeometry(.17,20,16),brass,0,0,0);
    [[.5,0,0],[.5,Math.PI/2,0],[.5,0,Math.PI/2],[.46,.9,.7],[.38,-.7,1.9]].forEach(a=>put(sp,new THREE.TorusGeometry(a[0],.022,8,48),brass,0,0,0,{rx:a[1],ry:a[2]}));
    cyl(sp,brass,.012,.012,1.22,0,0,0,6,{rz:.4});put(sp,new THREE.SphereGeometry(.04,8,6),brass,-.24,.56,0);spinners.push(sp);const gl=halo('#ffc04a',1.2,.3);gl.position.y=1.38;A.add(gl);
    const grey=stoneMat(masonry('#77705f','#4a4438',4));[[-1.05,.75,.26],[-.7,1.05,.17],[.85,1.1,.15],[1.75,.15,.2]].forEach((a,i)=>stone(T,a[0],a[1],a[2],grey,i+2.2));
    bush(T,-1.0,.95,.32,51);bush(T,1.0,-.2,.28,52);bush(T,-1.2,.25,.3,53);
    [[-1.2,2.6,.6],[1.5,2.9,-.2],[-.9,3.5,-.5],[.9,3.6,.6]].forEach((a,i)=>{const st_=put(T,new THREE.OctahedronGeometry(.07,0),M.amber,a[0],a[1],a[2],{cast:false});st_.userData.bob=i;flames.push(st_);const h=halo('#ffd27a',.5,.5);st_.add(h);});
  }

  function archive(g){                                              // THE GRAND ARCHIVE
    const T=plot(g,2),ms=stoneMat(masonry('#5d5a66','#201d28',31)),trim=stoneMat(masonry('#8a7458','#3a2c1c',12)),roof=new THREE.MeshStandardMaterial({map:slate,bumpMap:slate,bumpScale:2,roughness:.55,metalness:.25});
    const B=lean(T);
    const spire=(x,y,z,r,h)=>{put(B,new THREE.ConeGeometry(r,h,4),roof,x,y+h/2,z,{ry:Math.PI/4});cyl(B,brass,.008,.024,.26,x,y+h+.1,z,6);put(B,new THREE.SphereGeometry(.035,8,6),brass,x,y+h+.02,z);};
    const tower=(x,z,w,h)=>{box(B,ms,w+.1,.18,w+.1,x,.09,z);box(B,ms,w,h,w,x,.18+h/2,z);
      [h*.42,h*.99].forEach(y=>box(B,trim,w+.09,.07,w+.09,x,.18+y,z));
      [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([sx,sz])=>{cyl(B,trim,.055,.07,h+.1,x+sx*w/2,.2+h/2,z+sz*w/2,8);put(B,new THREE.ConeGeometry(.08,.3,6),roof,x+sx*w/2,.4+h,z+sz*w/2);});
      [0,Math.PI/2,-Math.PI/2,Math.PI].forEach(a=>{wins(B,x,.18+h*.21,z,w/2+.006,w*.34,h*.3,[a]);wins(B,x,.18+h*.7,z,w/2+.006,w*.34,h*.34,[a]);
        put(B,new THREE.ConeGeometry(w*.26,w*.3,4),trim,x+Math.sin(a)*w/2,.22+h+w*.15,z+Math.cos(a)*w/2,{ry:Math.PI/4+a,s:[1,1,.35]});});
      spire(x,.2+h,z,w*.68,w*1.35);};
    tower(0,-.35,.82,2.35);tower(-.98,.05,.56,1.55);tower(.98,.05,.56,1.55);
    box(B,ms,1.5,1.0,.5,0,.68,0);box(B,trim,1.56,.07,.56,0,1.2,0);put(B,new THREE.CylinderGeometry(.36,.36,1.5,3),roof,0,1.38,0,{rz:Math.PI/2,rx:-Math.PI/2});
    wins(B,0,.72,0,.262,.42,.85,[0]);[-.5,.5].forEach(x=>win(B,x,.62,.262,.2,.5,0));[-.72,-.45,.45,.72].forEach(x=>{cyl(B,trim,.025,.035,.9,x,1.3,.27,6);put(B,new THREE.ConeGeometry(.05,.2,6),roof,x,1.85,.27);});
    const L=new THREE.Group();L.position.set(0,0,.95);T.add(L);const wood=new THREE.MeshStandardMaterial({color:0x5a3517,roughness:.6,metalness:.15});
    box(L,wood,.62,.1,.46,0,.05,0);box(L,wood,.46,.42,.34,0,.31,0);box(L,brass,.5,.04,.38,0,.52,0);box(L,brass,.06,.3,.02,0,.31,.18);box(L,wood,.7,.07,.5,0,.6,.02,{rx:.42});
    const page=canvasTex(128,160,c=>{c.fillStyle='#f1e2bd';c.fillRect(0,0,128,160);c.strokeStyle='#8a6a3a';c.lineWidth=2;for(let y=18;y<146;y+=9){c.beginPath();c.moveTo(14,y);c.lineTo(114-(y%27),y);c.stroke();}c.fillStyle='#8a2a1a';c.fillRect(14,14,16,18);});
    const pm_=new THREE.MeshStandardMaterial({map:page,roughness:.8,emissive:0x3a2a10});
    const bk=new THREE.Group();bk.position.set(0,.68,.04);bk.rotation.x=.42;L.add(bk);box(bk,brassD,.72,.03,.46,0,-.03,0);
    [-1,1].forEach(sd=>{const geo=new THREE.PlaneGeometry(.33,.42,8,1),q=geo.attributes.position;for(let i=0;i<q.count;i++){const t=(q.getX(i)+.165)/.33,u=sd<0?1-t:t;q.setZ(i,Math.sin(u*Math.PI)*.045+u*.015);}geo.computeVertexNormals();put(bk,geo,pm_,sd*.17,.01,0,{rx:-Math.PI/2});});
    const gl=halo('#ffd07a',1.1,.35);gl.position.set(0,.85,.05);L.add(gl);
    books(T,-.62,.9,5,.3);books(T,.64,.92,4,-.25);books(T,-1.25,.7,3,.9);candle(T,-.42,1.2,.3);candle(T,.42,1.2,.24);
    const grey=stoneMat(masonry('#77705f','#4a4438',4));[[-1.4,.35,.2],[1.3,.7,.24],[1.05,1.0,.14]].forEach((a,i)=>stone(T,a[0],a[1],a[2],grey,i+4.1));
    bush(T,-1.45,-.1,.3,61);bush(T,1.4,.2,.3,62);
  }

  function vaults(g){                                               // THE FORGOTTEN VAULTS
    const T=plot(g,3),ms=stoneMat(masonry('#4a3a38','#1a100e',41)),trim=stoneMat(masonry('#6e4c30','#2a1a0e',17));
    T.position.z-=.3;T.position.x-=.1;T.scale.multiplyScalar(.9);                  // a little smaller and further out: the pawns in front stay clear
    const B=lean(T);
    [0,1,2].forEach(i=>box(T,ms,2.6-i*.25,.09,.9-i*.18,0,.045+i*.09,.1+i*.02));
    [-1,1].forEach(sd=>{box(B,ms,.5,2.15,.62,sd*.98,1.34,-.12);box(B,trim,.62,.24,.74,sd*.98,.39,-.12);box(B,trim,.64,.14,.76,sd*.98,2.3,-.12);box(B,ms,.42,.5,.5,sd*.98,2.62,-.12);box(B,trim,.52,.1,.6,sd*.98,2.9,-.12);put(B,new THREE.ConeGeometry(.2,.28,4),trim,sd*.98,3.09,-.12,{ry:Math.PI/4});
      win(B,sd*.98,2.62,.135,.16,.34,0);cyl(B,trim,.1,.11,1.75,sd*.72,1.28,.22,14);cyl(B,brass,.14,.1,.14,sd*.72,2.2,.22,14);cyl(B,brass,.11,.15,.12,sd*.72,.45,.22,14);
      [.8,1.7].forEach(y=>put(B,new THREE.TorusGeometry(.108,.018,6,20),brass,sd*.72,y,.22,{rx:Math.PI/2}));});
    for(let i=0;i<=10;i++){const a=i*Math.PI/10;box(B,i%2?ms:trim,.3,.38,.6,Math.cos(a)*.86,2.0+Math.sin(a)*.86,-.12,{rz:a-Math.PI/2});}
    put(B,new THREE.TorusGeometry(.68,.045,8,40,Math.PI),brass,0,2.0,.2);put(B,new THREE.TorusGeometry(1.06,.03,8,48,Math.PI),brass,0,2.0,.19);
    box(B,trim,.5,.46,.66,0,3.15,-.12);put(B,new THREE.TorusGeometry(.12,.025,6,4),brass,0,3.17,.23);put(B,new THREE.ConeGeometry(.3,.26,4),ms,0,3.51,-.12,{ry:Math.PI/4});
    const door=(emit)=>canvasTex(256,512,c=>{c.clearRect(0,0,256,512);c.beginPath();c.moveTo(4,512);c.lineTo(4,128);c.arc(128,128,124,Math.PI,0);c.lineTo(252,512);c.closePath();c.save();c.clip();
      c.fillStyle=emit?'#000':'#3a251a';c.fillRect(0,0,256,512);if(!emit){const R=seeded(9);for(let i=0;i<1400;i++){c.fillStyle=R()<.5?'rgba(0,0,0,.35)':'rgba(180,110,60,.2)';c.fillRect(R()*256,R()*512,3,6);}}
      c.strokeStyle=emit?'#4a2c08':'#c99642';c.lineWidth=3;for(let i=0;i<16;i++){c.beginPath();c.moveTo(128,240);c.lineTo(128+Math.cos(i*Math.PI/8)*420,240+Math.sin(i*Math.PI/8)*420);c.stroke();}
      [60,100,145,195].forEach(r=>{c.beginPath();for(let i=0;i<=16;i++){const a=i*Math.PI/8,x=128+Math.cos(a)*r,y=240+Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();});
      c.lineWidth=9;c.strokeStyle=emit?'#7a4a10':'#e0b255';c.beginPath();c.moveTo(128,0);c.lineTo(128,512);c.moveTo(4,240);c.lineTo(252,240);c.stroke();c.beginPath();c.arc(128,240,46,0,7);c.stroke();c.lineWidth=5;c.beginPath();c.arc(128,240,30,0,7);c.stroke();
      for(let i=0;i<8;i++){c.beginPath();c.moveTo(128,240);c.lineTo(128+Math.cos(i*Math.PI/4)*30,240+Math.sin(i*Math.PI/4)*30);c.stroke();}
      const l=c.createRadialGradient(128,512,4,128,512,170);l.addColorStop(0,emit?'#ffb050':'rgba(255,170,70,.9)');l.addColorStop(1,'rgba(255,120,20,0)');c.fillStyle=l;c.fillRect(0,300,256,212);c.restore();});
    const face=door(false);put(B,new THREE.PlaneGeometry(1.34,2.4),new THREE.MeshStandardMaterial({map:face,bumpMap:face,bumpScale:3,alphaTest:.5,roughness:.45,metalness:.6,emissive:0xffffff,emissiveMap:door(true),emissiveIntensity:1.2}),0,1.47,.04,{cast:false});
    box(B,M.dark,1.5,2.3,.1,0,1.4,-.12);const gl=halo('#ff8a2a',1.5,.45);gl.position.set(0,.42,.35);B.add(gl);
    crystal(T,-1.42,.4,.85,ruby,.18,.4);crystal(T,-1.25,.62,.55,ruby,-.22,1.2);crystal(T,-1.55,.62,.4,ruby,.35,2);crystal(T,1.42,.42,.7,ruby,-.18,.2);crystal(T,1.28,.66,.45,ruby,.25,.9);
    const grey=stoneMat(masonry('#5a4a42','#2a1e18',6));[[-1.2,.85,.2],[1.15,.9,.18],[1.6,.15,.22],[-1.65,.05,.2]].forEach((a,i)=>stone(T,a[0],a[1],a[2],grey,i+6.3));
    bush(T,-1.5,.2,.22,71);bush(T,1.55,.4,.22,72);
    for(let i=0;i<30;i++){const a=i*2.1,r=.1+((i*3)%7)*.06;cyl(T,M.coin,.07,.07,.025,.85+Math.cos(a)*r,.02+(i%4)*.022,1.05+Math.sin(a)*r*.7,10,{cast:false});}
    [[-.85,1.15],[1.5,1.0]].forEach(a=>{const B=new THREE.Group();B.position.set(a[0],0,a[1]);T.add(B);cyl(B,M.dark,.1,.15,.5,0,.25,0,8);cyl(B,brass,.22,.11,.16,0,.57,0,12);const f=put(B,new THREE.ConeGeometry(.13,.36,8),M.flame,0,.8,0,{cast:false});f.userData.flame=1;flames.push(f);const h=halo('#ff8a3a',1.3,.55);h.position.set(0,.85,0);B.add(h);});
  }
  const wp=[[-4.95,-4.95,0],[4.95,-4.95,-Math.PI/2],[4.95,4.95,Math.PI],[-4.95,4.95,Math.PI/2]];
  const world=[oak,observatory,archive,vaults];
  const lands=[];
  wp.forEach((a,i)=>{const g=new THREE.Group();lands.push(g);g.position.set(a[0],0,a[1]);g.rotation.y=a[2];g.scale.y=.8;scene.add(g);world[i](g);});
  // the still parts of each world are baked into one mesh per material: a few dozen draw calls instead of several hundred
  function bake(root){
    root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),bins=new Map(),gone=[],m4=new THREE.Matrix4();
    (function walk(o){if(spinners.includes(o)||flames.includes(o))return;
      if(o.isMesh&&!o.isInstancedMesh){const key=o.material.uuid+(o.castShadow?'c':'');let b=bins.get(key);if(!b)bins.set(key,b={mat:o.material,cast:o.castShadow,pos:[],nor:[],uv:[]});
        const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(m4.multiplyMatrices(inv,o.matrixWorld));
        for(const [src,dst] of [['position',b.pos],['normal',b.nor],['uv',b.uv]]){const at=g.attributes[src];for(let i=0;i<at.array.length;i++)dst.push(at.array[i]);}
        g.dispose();gone.push(o);}
      o.children.forEach(walk);})(root);
    gone.forEach(o=>{[...o.children].forEach(c=>root.attach(c));o.removeFromParent();});
    bins.forEach(b=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
      const m=new THREE.Mesh(g,b.mat);m.castShadow=b.cast;m.receiveShadow=true;root.add(m);});
  }
  lands.forEach(bake);
  bake(floor);pawns.forEach(c=>c.forEach(g=>bake(g.userData.body)));
  if(lite)scene.add(new THREE.HemisphereLight(0xffe6c0,0x3a2a18,.28));       // stands in for the five small lamps
  // each world has its own coloured light over its yard
  [[-4.95,-4.95,0],[4.95,-4.95,1],[4.95,4.95,2],[-4.95,4.95,3]].forEach(a=>{const L=new THREE.PointLight(hex(COL[a[2]]),16,10,1.6);L.position.set(a[0],2.6,a[1]);if(!lite)scene.add(L);});

  /* ── the die: a cube of obsidian and gold that tumbles and lands on its number ── */
  function pips(n){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,128,128);gr.addColorStop(0,'#1c1812');gr.addColorStop(1,'#0c0a07');g.fillStyle=gr;g.fillRect(0,0,128,128);
    g.strokeStyle='#d7a845';g.lineWidth=7;g.strokeRect(5,5,118,118);
    const P={1:[[2,2]],2:[[1,1],[3,3]],3:[[1,1],[2,2],[3,3]],4:[[1,1],[1,3],[3,1],[3,3]],5:[[1,1],[1,3],[2,2],[3,1],[3,3]],6:[[1,1],[2,1],[3,1],[1,3],[2,3],[3,3]]}[n];
    g.fillStyle='#f0cf7a';P.forEach(([r,k])=>{g.beginPath();g.arc(32+(k-1)*32,32+(r-1)*32,n===1?15:11,0,7);g.fill();});
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
  const faceN=[3,4,1,6,2,5],faceNormal={3:[1,0,0],4:[-1,0,0],1:[0,1,0],6:[0,-1,0],2:[0,0,1],5:[0,0,-1]};
  const dieGeo=(()=>{const g=new THREE.BoxGeometry(.8,.8,.8,5,5,5),pos=g.attributes.position,h=.4-.11,v=new THREE.Vector3(),c=new THREE.Vector3();for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);c.set(Math.max(-h,Math.min(h,v.x)),Math.max(-h,Math.min(h,v.y)),Math.max(-h,Math.min(h,v.z)));v.sub(c);if(v.lengthSq()>0)v.setLength(.11);v.add(c);pos.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();return g;})();
  const die=new THREE.Mesh(dieGeo,faceN.map(n=>new THREE.MeshStandardMaterial({map:pips(n),roughness:.3,metalness:.5})));die.castShadow=true;die.visible=false;die.scale.setScalar(1.17);scene.add(die);

  /* ── effects: shockwave rings ── */
  const waves=[];
  function impact(x,y,css,big){
    const m=new THREE.Mesh(new THREE.TorusGeometry(.5,.06,8,48),new THREE.MeshBasicMaterial({color:new THREE.Color(css),transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
    m.rotation.x=Math.PI/2;m.position.set(wx(x),.2,wz(y));scene.add(m);waves.push({m,t:0,big});
  }

  /* ── the big moments, each in the winner's own way: leaves swirl, stars fall, pages fly, embers burst ── */
  const motes=[],pageG=new THREE.PlaneGeometry(.34,.44),leafG=new THREE.PlaneGeometry(.36,.36);
  const fxM=[new THREE.MeshBasicMaterial({map:leafSpray(77),color:0xc9e060,alphaTest:.4,side:THREE.DoubleSide,fog:false}),null,new THREE.MeshBasicMaterial({color:0xf3e4bd,side:THREE.DoubleSide,fog:false}),null];
  function fx(w,x,y,power){
    const X=wx(x),Z=wz(y),n=Math.round(44*(power||1));
    for(let i=0;i<n;i++){const a=Math.random()*6.283,r=Math.random();let m,v,life=1.7+Math.random()*.9,p=new THREE.Vector3(X,.4,Z),grav=0,swirl=0;
      if(w===0){m=new THREE.Mesh(leafG,fxM[0]);v=new THREE.Vector3(Math.cos(a)*(.4+r),1.2+Math.random()*1.8,Math.sin(a)*(.4+r));grav=1.3;swirl=3.2;}
      else if(w===1){m=halo(i%3?'#ffd877':'#ffffff',.28+r*.3,1);p.set(X+(Math.random()-.5)*3.4,3.4+Math.random()*2.2,Z+(Math.random()-.5)*3.4);v=new THREE.Vector3(-.5,-1.6-r*1.4,.2);grav=.9;}
      else if(w===2){m=new THREE.Mesh(pageG,fxM[2]);v=new THREE.Vector3(Math.cos(a)*(.7+r),2+Math.random()*1.8,Math.sin(a)*(.7+r));grav=1.7;swirl=1.8;}
      else{m=halo(i%3?'#ff6a1a':'#ffc24a',.2+r*.34,1);v=new THREE.Vector3(Math.cos(a)*(1+r*2.4),1.6+Math.random()*3.4,Math.sin(a)*(1+r*2.4));grav=4.2;}
      m.position.copy(p);m.rotation.set(Math.random()*6,Math.random()*6,Math.random()*6);scene.add(m);motes.push({m,v,grav,swirl,t:0,life,s:m.scale.x,cx:X,cz:Z});}
  }
  function moveMotes(dt){
    for(let i=motes.length-1;i>=0;i--){const o=motes[i],m=o.m;o.t+=dt;if(o.t>=o.life){scene.remove(m);if(m.isSprite)m.material.dispose();motes.splice(i,1);continue;}
      o.v.y-=o.grav*dt;if(o.swirl){const dx=m.position.x-o.cx,dz=m.position.z-o.cz;o.v.x+=-dz*o.swirl*dt;o.v.z+=dx*o.swirl*dt;m.rotation.x+=dt*4;m.rotation.y+=dt*3;}
      m.position.addScaledVector(o.v,dt);if(m.position.y<.1){m.position.y=.1;o.v.set(0,0,0);o.swirl=0;}
      const f=Math.min(1,(o.life-o.t)/.5);m.scale.setScalar(o.s*f);}
  }

  /* ── powers you can see: thorns grow, a star falls, pages rise, coins fly ── */
  const anims=[],anim=(dur,fn,end)=>anims.push({t:0,dur,fn,end});
  const vineM=new THREE.MeshStandardMaterial({color:0x4a6a1e,roughness:.8,emissive:0x142204}),thornM=new THREE.MeshStandardMaterial({color:0x8a6a34,roughness:.6}),spikeG=new THREE.ConeGeometry(.035,.17,5);
  function thorns(){const T=new THREE.Group(),up=new THREE.Vector3(0,1,0);
    for(let v=0;v<3;v++){const pts=[];for(let i=0;i<=14;i++){const t=i/14,a=v*2.094+t*4.6,r=.6-.18*t+.05*Math.sin(i*1.9);pts.push(new THREE.Vector3(Math.cos(a)*r,.02+t*1.15,Math.sin(a)*r));}
      const cur=new THREE.CatmullRomCurve3(pts);T.add(new THREE.Mesh(new THREE.TubeGeometry(cur,40,.034,6,false),vineM));
      for(let i=1;i<12;i++){const q=cur.getPointAt(i/12),k=new THREE.Mesh(spikeG,thornM);const out=new THREE.Vector3(q.x,(i%2-.5)*.5,q.z).normalize();k.quaternion.setFromUnitVectors(up,out);k.position.copy(q).addScaledVector(out,.09);T.add(k);}}
    return T;}
  const beamG=new THREE.CylinderGeometry(.55,.55,3.4,24,1,true),coinG=new THREE.CylinderGeometry(.13,.13,.04,16),coinM=new THREE.MeshStandardMaterial({color:0xffc94a,roughness:.25,metalness:1,emissive:0x5a3a04});
  function beam(X,Z,css,dur){const m=new THREE.Mesh(beamG,new THREE.MeshBasicMaterial({color:new THREE.Color(css),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));m.position.set(X,1.7,Z);scene.add(m);
    anim(dur,k=>{m.material.opacity=.42*Math.sin(Math.PI*k);m.scale.set(1-k*.45,1,1-k*.45);},()=>{scene.remove(m);m.material.dispose();});}
  function power(kind,x,y,tx,ty){
    const X=wx(x),Z=wz(y);
    if(kind==='thorns'){fx(0,x,y,.35);beam(X,Z,'#6cdc5a',1);}
    else if(kind==='star'){const head=halo('#fff4c0',1.5,1),tail=[0,1,2,3,4,5].map(i=>halo('#ffc84a',1-i*.13,.7-i*.1));scene.add(head,...tail);
      const at=(o,k)=>{const q=Math.max(0,k);o.position.set(X-4.5*(1-q),.9+7*(1-q),Z-3*(1-q));};
      anim(.8,k=>{const e=k*k;at(head,e);tail.forEach((o,i)=>at(o,e-(i+1)*.045));},()=>{scene.remove(head,...tail);head.material.dispose();tail.forEach(o=>o.material.dispose());fx(1,x,y,.7);impact(x,y,'#ffe38a',true);beam(X,Z,'#ffd45a',1.2);});}
    else if(kind==='summon'){beam(X,Z,'#6fa8ff',1.8);fx(2,x,y,.8);impact(x,y,'#8fc0ff',false);}
    else if(kind==='plunder'){const AX=wx(tx),AZ=wz(ty);fx(3,x,y,.5);
      for(let i=0;i<16;i++){const c=new THREE.Mesh(coinG,coinM),jx=(Math.random()-.5)*.8,jz=(Math.random()-.5)*.8,d=i*.05;c.visible=false;scene.add(c);
        anim(.9+d,k=>{const u=Math.max(0,(k*(.9+d)-d)/.9);c.visible=u>0&&u<1;c.position.set(X+jx+(AX-X-jx)*u,.4+Math.sin(Math.PI*u)*(1.8+jx),Z+jz+(AZ-Z-jz)*u);c.rotation.set(u*9+i,u*5,i);},()=>scene.remove(c));}}
  }

  /* ── the two camera shows: a flight past the four worlds at the start, and a circle round the winner's ── */
  const HOME=[[-7.5,-7.5],[7.5,-7.5],[7.1,7.15],[-7.25,7.65]];
  const path=pts=>new THREE.CatmullRomCurve3(pts.map(a=>new THREE.Vector3(...a)),false,'centripetal');
  const introPos=path(HOME.map(([x,z])=>[x*.55,6.2,z+(z<0?10:8.5)])),introLook=path(HOME.map(([x,z])=>[x*.92,1.8,z]));
  const winLamp=new THREE.PointLight(0xffd080,0,14,1.4);scene.add(winLamp);   // always there, so lighting it never rebuilds the shaders
  let show=null;
  const calm=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  function intro(){if(!calm)show={kind:'intro',t:0,dur:11};}
  function winShow(c){const [x,z]=HOME[c];show={kind:'win',c,t:0,dur:calm?0:9,x,z,beat:0};}
  function skip(){if(show){show=null;winLamp.intensity=0;}}
  function runShow(dt){
    show.t+=dt;const S_=show;if(S_.t>=S_.dur){skip();return false;}
    if(S_.kind==='intro'){const v=Math.min(3,Math.max(0,(S_.t-1.4)/2.7)),i=Math.min(2,Math.floor(v)),f=Math.min(1,(v-i)/.7),u=(i+f*f*(3-2*f))/3;introPos.getPoint(u,wantPos);introLook.getPoint(u,wantLook);}   // rest on a world, then glide to the next
    else{const a=-1+S_.t/S_.dur*2,r=6.6;wantPos.set(S_.x+Math.sin(a)*r,4.6,S_.z+Math.cos(a)*r);wantLook.set(S_.x,1.7,S_.z);
      winLamp.position.set(S_.x,3.2,S_.z+1.6);winLamp.intensity=Math.min(1,S_.t)*(34+Math.sin(S_.t*5)*9);winLamp.color.set(hex(COL[S_.c]).lerp(new THREE.Color(0xffd890),.45));
      if(S_.t>S_.beat){S_.beat+=.75;fx(S_.c,900+(S_.x/S),900+(S_.z/S),.7);}}
    wantOff=0;return true;
  }

  /* ── camera: the whole board from above, or low behind the figure that walks ── */
  const camPos=new THREE.Vector3(0,26,4),camLook=new THREE.Vector3(),wantPos=new THREE.Vector3(),wantLook=new THREE.Vector3();
  let hdg=0,lastHdg=0;
  function fovFor(w,h){return w<h?54:40;}
  // tilted far enough that figures and worlds stand up; the distance and a vertical shift are fitted to the room the HUD leaves free
  const probe=new THREE.PerspectiveCamera(),pv=new THREE.Vector3(),FIT=[];
  [-1,1].forEach(x=>[-1,1].forEach(z=>{FIT.push([x*9.25,0,z*9.25],[x*8.4,z<0?3.6:2.2,z*8.4]);}));
  let fitKey='',fitD=30,fitOff=0,wantOff=0,off=0;
  function overview(w,h){
    const e=61*Math.PI/180,portrait=w<h,key=w+'x'+h;
    if(key!==fitKey){fitKey=key;
      const top=portrait?96:74,bot=portrait?188:146,availH=Math.max(200,h-top-bot),availW=w-6;
      probe.fov=fovFor(w,h);probe.aspect=w/h;probe.updateProjectionMatrix();
      let d=34,mid=h/2;
      for(let n=0;n<8;n++){probe.position.set(0,Math.sin(e)*d,Math.cos(e)*d);probe.lookAt(0,0,0);probe.updateMatrixWorld();
        let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
        FIT.forEach(a=>{pv.set(a[0],a[1],a[2]).project(probe);const px=(pv.x+1)/2*w,py=(1-pv.y)/2*h;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);});
        mid=(y0+y1)/2;d*=Math.max((x1-x0)/availW,(y1-y0)/availH);}
      fitD=d;fitOff=mid-(top+availH/2);}
    wantLook.set(0,0,0);wantPos.set(0,Math.sin(e)*fitD,Math.cos(e)*fitD);wantOff=fitOff;
  }
  let size=[0,0];                                                   // unset, so the first frame applies the lens for this orientation
  function resize(){const w=Math.max(100,root.clientWidth),h=Math.max(100,root.clientHeight);if(w===size[0]&&h===size[1])return;size=[w,h];renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=fovFor(w,h);camera.updateProjectionMatrix();}
  function frame(dt,now){
    moveMotes(dt);
    for(let i=anims.length-1;i>=0;i--){const a=anims[i];a.t+=dt;const k=Math.min(1,a.t/a.dur);a.fn(k);if(k>=1){anims.splice(i,1);if(a.end)a.end();}}
    resize();
    // camera
    const shown=!!show&&runShow(dt),chase=!shown&&st.follow&&st.focus;
    if(shown){}else if(chase){
      const h=st.focus,p=new THREE.Vector3(wx(h.x),0,wz(h.y));
      let d=st.hdg-hdg;d=Math.atan2(Math.sin(d),Math.cos(d));hdg+=d*Math.min(1,dt*3.2);
      const dx=Math.sin(hdg),dz=Math.cos(hdg),portrait=size[0]<size[1];
      const back=portrait?6.8:6.2;wantPos.set(p.x-dx*back,2.55,p.z-dz*back);wantLook.set(p.x+dx*3.6,1.35,p.z+dz*3.6);wantOff=0;
    }else overview(size[0],size[1]);
    const k=shown?1-Math.pow(.01,dt):1-Math.pow(.0012,dt);camPos.lerp(wantPos,k);camLook.lerp(wantLook,k);off+=(wantOff-off)*k;camera.setViewOffset(size[0],size[1],0,off,size[0],size[1]);
    camera.position.copy(camPos);
    if(st.bump>0){camera.position.lerp(camLook,st.bump*.05);}
    st.bump=Math.max(0,st.bump-.025);
    if(st.shakeT>0){st.shakeT-=.016;camera.position.x+=(Math.random()-.5)*.25;camera.position.y+=(Math.random()-.5)*.2;}
    camera.lookAt(camLook);
    for(const g of lands)g.visible=Math.hypot(camera.position.x-g.position.x*1.4,camera.position.z-g.position.z*1.4)>4.6;   // a world the chase camera is inside would fill the screen
    // landmarks face the camera and fade when it is close
    for(const {g,m} of lms){g.quaternion.copy(camera.quaternion);const dd=Math.hypot(camera.position.x-g.position.x,camera.position.z-g.position.z);m.material.opacity=Math.max(0,Math.min(1,(dd-2.5)/4));g.visible=m.material.opacity>.02;}
    // arrows and landing rings
    arrows.forEach(a=>a.visible=false);rings.forEach(r=>r.visible=false);
    st.choices.forEach((h,i)=>{if(i>3)return;const g=pawns[h.color][h.k];arrows[i].visible=true;arrows[i].position.set(g.position.x,1.95+Math.sin(now/200+i)*.14,g.position.z);
      if(h.tx!=null){rings[i].visible=true;rings[i].position.set(wx(h.tx),.16,wz(h.ty));rings[i].scale.setScalar(1+Math.sin(now/260)*.06);}});
    // shockwaves
    for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.t+=dt;const k2=w.t/.7;if(k2>=1){scene.remove(w.m);waves.splice(i,1);continue;}w.m.scale.setScalar(1+k2*(w.big?7:5));w.m.material.opacity=.9*(1-k2);}
    spinners.forEach((s,i)=>{s.rotation.y+=dt*.9;});
    for(const f of flames){const u=f.userData;if(u.flame){f.scale.set(1+Math.sin(now/90+f.position.x*7)*.12,1+Math.sin(now/70+f.position.z*5)*.2,1+Math.sin(now/90)*.12);}else{if(u.y0===undefined)u.y0=f.position.y;f.position.y=u.y0+Math.sin(now/700+u.bob*1.7)*.08;f.rotation.y+=dt;}}
    let sig=st.tweens.length||die.visible?now:0;
    if(!sig){for(const c of pawns)for(const g of c)sig+=g.visible?g.position.x*3.1+g.position.z*7.7+1:0;for(const g of lands)sig+=g.visible?1000:0;}
    if(sig!==shadowSig||shadowWarm>0){shadowSig=sig;shadowWarm--;renderer.shadowMap.needsUpdate=true;}
    renderer.render(scene,camera);
    // keep it smooth on a weaker iPad: watch the frame time and ease the resolution down once or twice
    q.n++;q.t+=dt;if(q.n===120){const avg=q.t/q.n;if(avg>.034&&q.step<2){q.step++;pr=q.step===1?Math.min(pr,1.5):1;renderer.setPixelRatio(pr);renderer.setSize(size[0],size[1],false);if(q.step===2){key.shadow.mapSize.set(1024,1024);if(key.shadow.map){key.shadow.map.dispose();key.shadow.map=null;shadowWarm=2;}}}q.n=0;q.t=0;}
  }
  const q={n:0,t:0,step:0};
  let shadowSig=NaN,shadowWarm=20;

  /* ── the stage calls these ── */
  function place(h){
    const g=pawns[h.color][h.k];g.visible=!!h.on;if(!h.on)return;
    g.position.set(wx(h.x),(h.lift||0)*S,wz(h.y));
    const sx=h.sqx||1,sy=h.sqy||1;g.scale.set(PS*sx,PS*sy,PS*sx);
    g.rotation.set(0,hdgOf(h),h.spin?h.spin*Math.PI/180:0);
    g.userData.shield.visible=!!h.shield;
    let th=g.userData.thorns;if(h.shield){if(!th){th=g.userData.thorns=thorns();g.add(th);}if(!th.visible||!th.userData.grown){th.userData.grown=true;th.visible=true;th.scale.setScalar(.01);anim(.9,k=>th.scale.setScalar(.01+.99*(1-Math.pow(1-k,3))));}}else if(th){th.visible=false;}if(h.shield){g.userData.shield.material.opacity=.16+Math.sin(performance.now()/260+h.k)*.06;}
  }
  const hdgOf=h=>(h.k*1.3+h.color);
  function field(key,f){const g=fields.get(key);if(!g)return;if(g.col!==f.col&&f.col>=0){g.col=f.col;g.glow.material.color.set(hex(COL[f.col]).multiplyScalar(1.1));}
    g.glow.material.opacity=f.lit*.62+f.flash*.5;g.glow.visible=g.glow.material.opacity>.004;g.glow.scale.setScalar(1+f.flash*.5);}
  function toScreen(x,y,lift){const v=new THREE.Vector3(wx(x),(lift||0)*S,wz(y)).project(camera);return[(v.x*.5+.5)*size[0],(-v.y*.5+.5)*size[1]];}
  async function roll(n,c,u){
    const {tween,wait,sndDie}=u;
    die.visible=true;
    const q1=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...faceNormal[n]),new THREE.Vector3(0,1,0));
    const ax=new THREE.Vector3(Math.random()-.5,Math.random()*.6,Math.random()-.5).normalize(),ang=Math.PI*(7+Math.random()*3);
    // the die is thrown in from the board edge beside the player's yard and lands on that yard's plate, in the gap between the four pawns:
    // it stays on the screen, belongs to the player, and leaves the middle of the board and the fields free
    const col=c==null?0:c,pads=[0,1,2,3].map(k=>yardPad(col,k)),cx=wx((pads[0][0]+pads[3][0])/2),cz=wz((pads[0][1]+pads[3][1])/2),sx=cx<0?-1:1;
    const jit=(Math.random()-.5)*.3,tx=cx+jit,tz=cz+(Math.random()-.5)*.3,ty=.47,fx=cx+sx*4.9,fz=cz,T=1.7,P=[.36,.6,.78,.9];
    sndDie(P.map(p=>p*T));
    await tween(T,k=>{
      const hz=1-Math.pow(1-Math.min(1,k/.93),2.1);
      let y;
      if(k<P[0]){const u2=k/P[0];y=ty+(3.4-ty)*(1-u2*u2)+.0;}
      else{const seg=[[P[0],P[1],1.15],[P[1],P[2],.5],[P[2],P[3],.17]].find(a=>k<a[1]);y=seg?ty+seg[2]*4*((k-seg[0])/(seg[1]-seg[0]))*(1-(k-seg[0])/(seg[1]-seg[0])):ty;}
      die.position.set(fx+(tx-fx)*hz,Math.max(ty,y),fz+(tz-fz)*hz);
      const e=Math.min(1,k/.9),spin=Math.pow(1-e,1.5)*ang;
      const qs=new THREE.Quaternion().setFromAxisAngle(ax,spin);die.quaternion.copy(qs.multiply(q1));});
    die.position.set(tx,ty,tz);die.quaternion.copy(q1);
    await wait(1.0);die.visible=false;
  }
  function pick(ev){
    if(!st.choices.length||!st.onPick)return;
    const r=cv.getBoundingClientRect(),m=new THREE.Vector2((ev.clientX-r.left)/r.width*2-1,-((ev.clientY-r.top)/r.height)*2+1);
    const rc=new THREE.Raycaster();rc.setFromCamera(m,camera);
    const objs=st.choices.map(h=>pawns[h.color][h.k]);const hits=rc.intersectObjects(objs,true);
    if(hits.length){let o=hits[0].object;while(o&&!objs.includes(o))o=o.parent;if(o){ev.stopPropagation();st.onPick(o.userData.k);}}
  }
  cv.addEventListener('pointerdown',pick);
  return{fx,power,intro,winShow,skip,place,field,frame,toScreen,roll,impact,canvas:cv,debug:{scene,camera,renderer,pano,dome},hdg:()=>hdg,setHdg:v=>{hdg=v;}};
}
