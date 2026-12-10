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
  let pr=Math.min(window.devicePixelRatio||1,2);
  renderer.setPixelRatio(pr);renderer.setSize(w0,h0,false);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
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
  // one elegant turned piece for everybody (bronze foot, slim waist, gold collar, a cup), with a cut gem in four gold prongs; the cut of the gem is the world's own
  const haloTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(.3,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);})();
  function halo(css,size,op){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex,color:new THREE.Color(css),transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));s.scale.setScalar(size);s.raycast=()=>{};return s;}
  const V=a=>a.map(p=>new THREE.Vector2(p[0],p[1]));
  const footG=new THREE.LatheGeometry(V([[0,0],[.46,0],[.49,.03],[.49,.08],[.44,.12],[.34,.17],[.24,.25],[.17,.4],[.14,.58],[.15,.68],[.22,.74],[.27,.8],[.2,.84],[0,.84]]),48);
  const edgeG=new THREE.TorusGeometry(.485,.02,10,56),collarG=new THREE.TorusGeometry(.17,.03,10,32),cupG=new THREE.TorusGeometry(.26,.026,10,36);
  const PS=1.06;
  function gemMat(c){const col=hex(c);return new THREE.MeshPhysicalMaterial({color:col,roughness:.05,metalness:.1,clearcoat:1,clearcoatRoughness:.03,emissive:col,emissiveIntensity:.28,flatShading:true,envMapIntensity:1.8});}
  const deep=[[8,132,68],[226,150,16],[20,70,190],[184,22,34]];     // emerald, citrine, sapphire, ruby: deeper than the field colours
  const spinners=[];
  // [segments, crown height, girdle radius, pavilion depth, table radius] for each world's cut: emerald step cut, citrine brilliant, sapphire tall oval, ruby round
  const CUT=[[8,.13,.3,.3,.17],[10,.15,.34,.28,.2],[6,.2,.28,.4,.14],[14,.17,.35,.3,.2]];
  function gemGeo(c){const [n,ch,r,pd,tr]=CUT[c];return new THREE.LatheGeometry(V([[0,-pd],[r*.55,-pd*.45],[r,0],[r*.96,.04],[tr,ch],[0,ch]]),n);}
  function crown(c,g,gm){
    const add=(geo,mat,x,y,z,cast=true)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=cast;g.add(m);return m;};
    add(collarG,goldM,0,.62,0).rotation.x=Math.PI/2;add(cupG,goldM,0,.79,0).rotation.x=Math.PI/2;
    const gp=new THREE.Group();gp.position.y=1.27;gp.scale.setScalar(1.28);g.add(gp);
    const gem=new THREE.Mesh(gemGeo(c),gm);gem.castShadow=true;gp.add(gem);gp.add(halo('rgb('+deep[c].join(',')+')',1.15,.55));spinners.push(gp);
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
      const hit=new THREE.Mesh(hitG,hitM);hit.position.y=.8;g.add(hit);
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
  const ruby=gemMat([200,24,40]);
  const put=(g,geo,m,x,y,z,o={})=>{const e=new THREE.Mesh(geo,m);e.position.set(x,y,z);if(o.rx)e.rotation.x=o.rx;if(o.ry)e.rotation.y=o.ry;if(o.rz)e.rotation.z=o.rz;if(o.s)e.scale.set(o.s[0],o.s[1],o.s[2]);e.castShadow=o.cast!==false;e.receiveShadow=true;g.add(e);return e;};
  const rock=(g,x,z,r,m)=>put(g,new THREE.DodecahedronGeometry(r,0),m||M.rock,x,r*.45,z,{ry:x*3.1,s:[1,.7,1.1]});
  const crystal=(g,x,z,h,m,tilt,ry)=>{const c=new THREE.Group();c.position.set(x,0,z);c.rotation.set(tilt||0,ry||0,(tilt||0)*.6);g.add(c);put(c,new THREE.CylinderGeometry(h*.12,h*.17,h*.7,6),m,0,h*.35,0);put(c,new THREE.ConeGeometry(h*.12,h*.32,6),m,0,h*.86,0);return c;};
  const books=(g,x,z,n,ry)=>{const cs=[0x7a1f1f,0x1f3f7a,0x2d6b3a,0x6b4a1a,0x4a2a6a];const b=new THREE.Group();b.position.set(x,0,z);b.rotation.y=ry;g.add(b);let y=0;for(let i=0;i<n;i++){const h=.09+((i*7)%3)*.025;put(b,new THREE.BoxGeometry(.62-(i%3)*.06,h,.42),mat(cs[i%5],{roughness:.6}),((i*5)%3-1)*.03,y+h/2,0);y+=h;}return b;};
  const candle=(g,x,z,h)=>{h=h||.32;put(g,new THREE.CylinderGeometry(.035,.04,h,8),M.paper,x,h/2,z);put(g,new THREE.SphereGeometry(.045,8,6),M.flame,x,h+.05,z,{s:[.8,1.5,.8],cast:false});const gl=halo('#ffb257',.8,.6);gl.position.set(x,h+.07,z);g.add(gl);};
  const mound=(g,x,z,r,m)=>put(g,new THREE.SphereGeometry(r,16,10,0,Math.PI*2,0,Math.PI/2),m,x,0,z,{s:[1,.45,1]});
  const flames=[];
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
    const R=seeded(7),wood=oakWood(),T=new THREE.Group(),cx=-2.75,cz=-2.75;T.position.set(cx,0,cz);g.add(T);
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
    const sun=new THREE.PointLight(0xffa640,7,5.5,1.6);sun.position.set(-1.9,2.5,.9);T.add(sun);                 // the golden glow on the trunk and the sunny side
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
  const world=[
    oak,                                                           // THE ENCHANTED WILDS
    function observatory(g){                                        // THE CELESTIAL OBSERVATORY: a stone tower with a copper dome and a telescope, an armillary sphere, floating stars
      const T=new THREE.Group();T.position.set(-2.75,0,-2.75);g.add(T);
      put(T,new THREE.CylinderGeometry(.98,1.12,.35,12),M.stone,0,.17,0);put(T,new THREE.CylinderGeometry(.82,.95,2.5,12),M.stone,0,1.6,0);put(T,new THREE.CylinderGeometry(1.02,.92,.18,12),M.copper,0,2.95,0);
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5+.4;put(T,new THREE.BoxGeometry(.2,.5,.06),M.amber,Math.cos(a)*.84,1.6+(i%2)*.55,Math.sin(a)*.84,{ry:-a+Math.PI/2,cast:false});}
      put(T,new THREE.SphereGeometry(.95,24,14,0,Math.PI*2,0,Math.PI/2),M.copper,0,3.03,0);
      put(T,new THREE.BoxGeometry(.3,.95,.5),M.night,.8,3.5,0,{rz:-.3});
      put(T,new THREE.CylinderGeometry(.09,.13,1.3,10),M.copper,1.05,3.9,0,{rz:-.95});
      put(T,new THREE.TorusGeometry(.99,.04,8,36),M.copper,0,3.05,0,{rx:Math.PI/2});
      const A=new THREE.Group();A.position.set(-.85,0,-3.05);g.add(A);put(A,new THREE.CylinderGeometry(.22,.34,.6,8),M.stoneB,0,.3,0);put(A,new THREE.CylinderGeometry(.08,.12,.55,8),M.copper,0,.85,0);
      const sp=new THREE.Group();sp.position.y=1.5;A.add(sp);put(sp,new THREE.SphereGeometry(.12,12,8),M.amber,0,0,0,{cast:false});
      [[.5,0,0],[.44,Math.PI/2,.5],[.38,.8,1.2]].forEach(a=>put(sp,new THREE.TorusGeometry(a[0],.025,8,32),M.copper,0,0,0,{rx:a[1],ry:a[2]}));spinners.push(sp);
      put(g,new THREE.CylinderGeometry(.34,.4,.45,8),M.stoneB,-3.1,.22,-.9);put(g,new THREE.CylinderGeometry(.06,.06,.55,8),M.copper,-3.1,.7,-.9,{rz:-.5});   // a small telescope on a stone
      rock(g,-3.15,-1.8,.3,M.stone);rock(g,-1.8,-3.25,.26,M.stoneB);
      [[-1.2,1.6,-3.3],[-3.2,2.4,-2.0],[-2.0,3.3,-1.0],[-.9,2.6,-2.1]].forEach((a,i)=>{const s=put(g,new THREE.OctahedronGeometry(.09,0),M.amber,a[0],a[1],a[2],{cast:false});s.userData.bob=i;flames.push(s);});
    },
    function archive(g){                                            // THE GRAND ARCHIVE: a gothic library tower, a lectern with an open book, stacks of books, candles
      const T=new THREE.Group();T.position.set(-2.8,0,-2.8);g.add(T);
      put(T,new THREE.BoxGeometry(1.7,.3,1.7),M.stoneB,0,.15,0);put(T,new THREE.BoxGeometry(1.4,2.2,1.4),M.stoneB,0,1.4,0);
      for(const [x,z,ry] of [[0,.71,0],[0,-.71,0],[.71,0,Math.PI/2],[-.71,0,Math.PI/2]])for(let r=0;r<2;r++)put(T,new THREE.BoxGeometry(.22,.55,.05),M.amber,x+(x?0:-.3+r*.6)*(x?0:1),1.3+r*.15,z+(z?0:-.3+r*.6)*(z?0:1),{ry,cast:false});
      [[.72,.72],[-.72,.72],[.72,-.72],[-.72,-.72]].forEach(a=>{put(T,new THREE.CylinderGeometry(.13,.15,2.6,6),M.stone,a[0],1.5,a[1]);put(T,new THREE.ConeGeometry(.17,.45,6),M.roof,a[0],3.0,a[1]);});
      put(T,new THREE.CylinderGeometry(.05,.7,1.2,4),M.roof,0,3.3,0,{ry:Math.PI/4});put(T,new THREE.ConeGeometry(.13,.7,6),M.verd,0,4.25,0);put(T,new THREE.SphereGeometry(.06,8,6),M.coin,0,4.64,0);
      const L=new THREE.Group();L.position.set(-.9,0,-3.0);L.rotation.y=.4;g.add(L);put(L,new THREE.CylinderGeometry(.1,.2,.8,6),M.wood,0,.4,0);put(L,new THREE.BoxGeometry(.7,.06,.5),M.wood,0,.86,0,{rx:.35});
      put(L,new THREE.BoxGeometry(.32,.03,.42),M.paper,-.17,.92,0,{rx:.35,rz:.12});put(L,new THREE.BoxGeometry(.32,.03,.42),M.paper,.17,.92,0,{rx:.35,rz:-.12});
      books(g,-3.1,-.9,5,.3);books(g,-3.0,-.35,3,-.2);books(g,-1.45,-3.2,4,1.2);books(g,-.8,-3.0,2,.5);
      candle(g,-3.15,.4);candle(g,-.15,-3.15,.4);candle(g,-2.0,-1.9,.25);
    },
    function vaults(g){                                             // THE FORGOTTEN VAULTS: the great door, a chest of coins, red crystals, burning braziers
      const T=new THREE.Group();T.position.set(-2.8,0,-2.85);g.add(T);
      put(T,new THREE.BoxGeometry(2.3,.3,1.2),M.dark,0,.15,0);
      put(T,new THREE.BoxGeometry(.5,2.4,.8),M.dark,-.95,1.45,0);put(T,new THREE.BoxGeometry(.5,2.4,.8),M.dark,.95,1.45,0);
      const arch=put(T,new THREE.TorusGeometry(.95,.25,8,20,Math.PI),M.dark,0,2.65,0,{});
      put(T,new THREE.BoxGeometry(1.6,2.3,.2),M.copper,0,1.4,-.05);put(T,new THREE.CylinderGeometry(.3,.3,.06,16),M.coin,0,1.5,.07,{rx:Math.PI/2});
      for(let i=0;i<4;i++){const a=i*Math.PI/2;put(T,new THREE.BoxGeometry(.05,.6,.05),M.coin,Math.sin(a)*.2*(i%2),1.5+Math.cos(a)*.2*((i+1)%2),.1,{cast:false});}
      put(T,new THREE.CylinderGeometry(.04,.04,2.2,6),M.coin,0,1.4,.02);
      const C=new THREE.Group();C.position.set(-.95,0,-3.0);C.rotation.y=.3;g.add(C);put(C,new THREE.BoxGeometry(.8,.4,.5),M.wood,0,.2,0);put(C,new THREE.CylinderGeometry(.25,.25,.8,12,1,false,0,Math.PI),M.wood,0,.4,0,{rz:Math.PI/2,rx:0});put(C,new THREE.BoxGeometry(.06,.45,.52),M.coin,-.25,.22,0);put(C,new THREE.BoxGeometry(.06,.45,.52),M.coin,.25,.22,0);
      for(let i=0;i<26;i++){const a=i*2.4,r=.1+((i*5)%7)*.06;put(C,new THREE.CylinderGeometry(.09,.09,.03,10),M.coin,.1+Math.cos(a)*r,.42+(i%5)*.02,.1+Math.sin(a)*r*.6,{cast:false});}
      for(let i=0;i<22;i++){const a=i*2.1,r=.18+((i*3)%6)*.08;put(g,new THREE.CylinderGeometry(.08,.08,.03,10),M.coin,-3.1+Math.cos(a)*r,.02+(i%4)*.025,-.7+Math.sin(a)*r,{cast:false});}
      crystal(g,-3.15,-1.6,.9,ruby,.12,.4);crystal(g,-2.9,-1.35,.55,ruby,-.2,1.2);crystal(g,-3.25,-1.2,.4,ruby,.3,2);crystal(g,-1.7,-3.2,.75,ruby,-.1,.2);crystal(g,-1.45,-3.0,.45,ruby,.25,.9);
      [[-3.1,.5],[-.1,-3.2]].forEach(a=>{const B=new THREE.Group();B.position.set(a[0],0,a[1]);g.add(B);put(B,new THREE.CylinderGeometry(.16,.22,.7,8),M.dark,0,.35,0);put(B,new THREE.CylinderGeometry(.3,.16,.22,10),M.copper,0,.8,0);const f=put(B,new THREE.ConeGeometry(.2,.55,8),M.flame,0,1.15,0,{cast:false});f.userData.flame=1;flames.push(f);const gl=halo('#ff8a3a',1.8,.55);gl.position.set(0,1.2,0);B.add(gl);});
      rock(g,-2.0,-1.7,.22,M.rockD);rock(g,-3.2,-.1,.26,M.rockD);
    }
  ];
  const wp=[[-4.95,-4.95,0],[4.95,-4.95,-Math.PI/2],[4.95,4.95,Math.PI],[-4.95,4.95,Math.PI/2]];
  const lands=[];
  wp.forEach((a,i)=>{const g=new THREE.Group();lands.push(g);g.position.set(a[0],0,a[1]);g.rotation.y=a[2];g.scale.y=.74;scene.add(g);world[i](g);});
  // each world has its own coloured light over its yard
  [[-4.95,-4.95,0],[4.95,-4.95,1],[4.95,4.95,2],[-4.95,4.95,3]].forEach(a=>{const L=new THREE.PointLight(hex(COL[a[2]]),16,10,1.6);L.position.set(a[0],2.6,a[1]);scene.add(L);});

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

  /* ── camera: the whole board from above, or low behind the figure that walks ── */
  const camPos=new THREE.Vector3(0,26,4),camLook=new THREE.Vector3(),wantPos=new THREE.Vector3(),wantLook=new THREE.Vector3();
  let hdg=0,lastHdg=0;
  function fovFor(w,h){return w<h?54:40;}
  // tilted far enough that figures and worlds stand up; the distance and a vertical shift are fitted to the room the HUD leaves free
  const probe=new THREE.PerspectiveCamera(),pv=new THREE.Vector3(),FIT=[];
  [-1,1].forEach(x=>[-1,1].forEach(z=>{FIT.push([x*9.25,0,z*9.25],[x*8.4,z<0?2.5:1.6,z*8.4]);}));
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
    resize();
    // camera
    const chase=st.follow&&st.focus;
    if(chase){
      const h=st.focus,p=new THREE.Vector3(wx(h.x),0,wz(h.y));
      let d=st.hdg-hdg;d=Math.atan2(Math.sin(d),Math.cos(d));hdg+=d*Math.min(1,dt*3.2);
      const dx=Math.sin(hdg),dz=Math.cos(hdg),portrait=size[0]<size[1];
      const back=portrait?6.8:6.2;wantPos.set(p.x-dx*back,2.55,p.z-dz*back);wantLook.set(p.x+dx*3.6,1.35,p.z+dz*3.6);wantOff=0;
    }else overview(size[0],size[1]);
    const k=1-Math.pow(.0012,dt);camPos.lerp(wantPos,k);camLook.lerp(wantLook,k);off+=(wantOff-off)*k;camera.setViewOffset(size[0],size[1],0,off,size[0],size[1]);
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
  return{place,field,frame,toScreen,roll,impact,canvas:cv,debug:{scene,camera,renderer,pano,dome},hdg:()=>hdg,setHdg:v=>{hdg=v;}};
}
