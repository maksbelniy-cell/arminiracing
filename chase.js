/* ===== Секретная погоня (маркер ♥) =====
   Впереди едет голова альтушки, за ней — голова парня с фото (boy-head.png).
   Парнем управляют кнопки «Газ» / «Тормоз», но догнать её невозможно: как только он подбирается
   вплотную, она ускоряется и держит дистанцию. */

const CH_MIN=.15;          /* минимальный зазор между головами (в долях пути) — ближе он не подберётся никогда */
const CH_START=.4;         /* стартовая фора альтушки */
const HEAD=.15;            /* размер головы на маркере */
const SURF=.041;           /* высота асфальта */
const TAUNTS=[
  'Альтушка: «Не догонишь 😜»','Почти… но нет','Она даже не напрягается',
  'Альтушка ускорилась!','Ещё чуть-чуть… (нет)','Любовь зла, а она быстрее',
  'Альтушка: «Попробуй ещё раз 💅»','Так близко и так далеко'
];

let girlD=CH_START,girlV=.1,chReady=false,tauntCD=0,tauntT=0,blinkT=2,blinkLeft=0,tauntIdx=0;
let girlSpr=null,boySpr=null,girlShadow=null,boyShadow=null,girlTex=[],fxTex={};
const particles=[];

/* Ульта: парень садится на Лансер, скорость x2, за ним радуга, он кидается цветами, кофе и подарками */
const ULT_DUR=5,ULT_FILL=9;
let ultCharge=.4,ultT=0,ultState='',lancer=null,lastTrail=0,throwT=0,dodgeT=0,missCD=0,gifts=0;
const trail=[],items=[];

/* ---------- Текстуры ---------- */
function cnv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));return c}

function heartPath(x,y,s){
  const p=new Path2D();
  p.moveTo(x,y+s*.3);
  p.bezierCurveTo(x,y,x-s*.5,y,x-s*.5,y+s*.3);
  p.bezierCurveTo(x-s*.5,y+s*.55,x-s*.2,y+s*.75,x,y+s);
  p.bezierCurveTo(x+s*.2,y+s*.75,x+s*.5,y+s*.55,x+s*.5,y+s*.3);
  p.bezierCurveTo(x+s*.5,y,x,y,x,y+s*.3);
  return p;
}

/* Голова альтушки, 256×256. frame: 0 — обычная, 1 — моргает, 2 — дразнится (подмигивает и показывает язык) */
function drawGirl(c,frame){
  const HAIR='#17121d',SKIN='#f8dfd3',LINE='#2a1624',PINK='#ff4fa8',PURP='#8a4dff';
  c.lineJoin='round';c.lineCap='round';
  /* кошачьи ушки */
  [[1,58],[-1,198]].forEach(([d,x])=>{
    c.fillStyle=HAIR;c.beginPath();c.moveTo(x-30*d,62);c.lineTo(x-8*d,6);c.lineTo(x+30*d,48);c.closePath();c.fill();
    c.fillStyle=PINK;c.beginPath();c.moveTo(x-16*d,52);c.lineTo(x-7*d,22);c.lineTo(x+14*d,46);c.closePath();c.fill();
  });
  /* волосы сзади, концы зубчиками */
  c.fillStyle=HAIR;c.beginPath();
  c.moveTo(30,120);c.bezierCurveTo(30,20,226,20,226,120);
  c.lineTo(230,236);c.lineTo(216,224);c.lineTo(204,246);c.lineTo(190,226);c.lineTo(178,238);c.lineTo(170,200);
  c.lineTo(86,200);c.lineTo(78,238);c.lineTo(66,226);c.lineTo(52,246);c.lineTo(40,224);c.lineTo(26,236);c.closePath();c.fill();
  /* розовая и фиолетовая пряди */
  c.fillStyle=PINK;c.beginPath();c.moveTo(34,120);c.lineTo(48,120);c.lineTo(56,236);c.lineTo(40,224);c.closePath();c.fill();
  c.fillStyle=PURP;c.beginPath();c.moveTo(210,122);c.lineTo(222,122);c.lineTo(226,232);c.lineTo(214,222);c.closePath();c.fill();
  /* шея и чокер */
  c.fillStyle='#e9c6b8';c.fillRect(110,200,36,42);
  c.fillStyle='#111';c.fillRect(106,222,44,9);
  c.strokeStyle='#cfd6e0';c.lineWidth=3;c.beginPath();c.arc(128,238,6,0,Math.PI*2);c.stroke();
  /* лицо */
  c.fillStyle=SKIN;c.strokeStyle=LINE;c.lineWidth=3;
  c.beginPath();c.ellipse(128,140,70,80,0,0,Math.PI*2);c.fill();c.stroke();
  /* чёлка с ровным срезом */
  c.fillStyle=HAIR;c.beginPath();
  c.moveTo(54,150);c.bezierCurveTo(44,40,212,40,202,150);
  c.lineTo(200,110);c.lineTo(184,114);c.lineTo(168,106);c.lineTo(150,114);c.lineTo(128,106);
  c.lineTo(108,114);c.lineTo(90,106);c.lineTo(72,114);c.lineTo(58,110);c.closePath();c.fill();
  c.fillStyle=PINK;c.beginPath();c.moveTo(146,58);c.lineTo(166,62);c.lineTo(168,106);c.lineTo(150,114);c.closePath();c.fill();
  /* глаза */
  function eyeOpen(x,d){
    c.fillStyle='#fff';c.beginPath();c.ellipse(x,138,16,12,0,0,Math.PI*2);c.fill();
    c.fillStyle='#4a2066';c.beginPath();c.arc(x+2*d,139,9.5,0,Math.PI*2);c.fill();
    c.fillStyle='#000';c.beginPath();c.arc(x+2*d,139,5,0,Math.PI*2);c.fill();
    c.fillStyle='#fff';c.beginPath();c.arc(x-1+2*d,135,3,0,Math.PI*2);c.fill();
    /* подводка со стрелкой */
    c.strokeStyle='#000';c.lineWidth=4.5;c.beginPath();
    c.moveTo(x-17*d,140);c.quadraticCurveTo(x,120,x+18*d,134);c.lineTo(x+28*d,124);c.stroke();
    c.lineWidth=2;c.beginPath();c.moveTo(x-8*d,128);c.lineTo(x-11*d,121);c.moveTo(x+2*d,126);c.lineTo(x+1*d,118);c.stroke();
  }
  function eyeShut(x,d){
    c.strokeStyle='#000';c.lineWidth=4.5;c.beginPath();
    c.moveTo(x-16*d,136);c.quadraticCurveTo(x,148,x+17*d,136);c.lineTo(x+27*d,128);c.stroke();
    c.lineWidth=2;c.beginPath();c.moveTo(x-6*d,143);c.lineTo(x-8*d,150);c.moveTo(x+5*d,143);c.lineTo(x+6*d,150);c.stroke();
  }
  if(frame===1){eyeShut(98,-1);eyeShut(158,1)}
  else if(frame===2){eyeShut(98,-1);eyeOpen(158,1)}
  else{eyeOpen(98,-1);eyeOpen(158,1)}
  /* румянец, нос, сердечко под глазом */
  c.fillStyle='rgba(255,110,160,.38)';
  c.beginPath();c.ellipse(86,168,15,8,0,0,Math.PI*2);c.fill();
  c.beginPath();c.ellipse(170,168,15,8,0,0,Math.PI*2);c.fill();
  c.strokeStyle='#c99a8c';c.lineWidth=2.5;c.beginPath();c.moveTo(128,156);c.lineTo(125,166);c.lineTo(130,167);c.stroke();
  c.fillStyle='#1a1a1a';c.fill(heartPath(176,152,11));
  /* рот */
  if(frame===2){
    c.fillStyle='#4a0f2c';c.beginPath();c.ellipse(128,190,15,9,0,0,Math.PI*2);c.fill();
    c.fillStyle='#ff7ba6';c.strokeStyle='#c8406f';c.lineWidth=2;
    c.beginPath();c.ellipse(128,201,10,12,0,0,Math.PI*2);c.fill();c.stroke();
    c.beginPath();c.moveTo(128,194);c.lineTo(128,206);c.stroke();
  }else{
    c.fillStyle='#7a1f4f';c.beginPath();
    c.moveTo(114,188);c.quadraticCurveTo(128,182,144,186);c.quadraticCurveTo(130,200,114,188);c.fill();
  }
  /* пирсинг-колечко в губе */
  c.strokeStyle='#d7dde6';c.lineWidth=2.5;c.beginPath();c.arc(140,196,4,-.5,Math.PI*1.4);c.stroke();
}

function makeFx(){
  fxTex.heart=new THREE.CanvasTexture(cnv(64,64,c=>{c.fillStyle='#ff4fa8';c.fill(heartPath(32,6,54));c.strokeStyle='#fff';c.lineWidth=3;c.stroke(heartPath(32,6,54))}));
  fxTex.sweat=new THREE.CanvasTexture(cnv(64,64,c=>{
    c.fillStyle='#7fd3ff';c.strokeStyle='#1d6fa8';c.lineWidth=3;
    c.beginPath();c.moveTo(32,4);c.bezierCurveTo(50,30,54,40,54,44);c.arc(32,44,22,0,Math.PI);c.bezierCurveTo(10,40,14,30,32,4);c.fill();c.stroke();
    c.fillStyle='#fff';c.beginPath();c.ellipse(24,42,4,7,-.3,0,Math.PI*2);c.fill();
  }));
  fxTex.rainbow=new THREE.CanvasTexture(cnv(64,4,c=>{
    ['#ff3b3b','#ff9a2e','#ffe53d','#47d16c','#3fa8ff','#8b5cff'].forEach((col,i)=>{c.fillStyle=col;c.fillRect(i*64/6,0,64/6+1,4)});
  }));
  [['flower','💐'],['coffee','☕'],['gift','🎁']].forEach(([k,e])=>{
    fxTex[k]=new THREE.CanvasTexture(cnv(96,96,c=>{c.font='72px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(e,48,54)}));
  });
  fxTex.plate=new THREE.CanvasTexture(cnv(128,36,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,128,36);c.strokeStyle='#111';c.lineWidth=4;c.strokeRect(2,2,124,32);
    c.fillStyle='#111';c.font='bold 24px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('LANCER',64,19);
  }));
  fxTex.shadow=new THREE.CanvasTexture(cnv(64,64,c=>{
    const g=c.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  }));
}

function sprite(tex,size){
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,alphaTest:.25,depthWrite:false}));
  s.scale.set(size,size,1);s.center.set(.5,0);   /* опорная точка — низ картинки */
  return s;
}
function shadow(){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(HEAD*.8,HEAD*.5),new THREE.MeshBasicMaterial({map:fxTex.shadow,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2;m.position.y=SURF+.001;return m;
}

/* Лансер из коробочек: перед машины = +Z */
function buildLancer(){
  const g=new THREE.Group();
  const L=c=>new THREE.MeshLambertMaterial({color:c}),B=c=>new THREE.MeshBasicMaterial({color:c});
  const red=L('#d01c2c'),black=L('#15171c'),glass=L('#1c2c46'),white=L('#f4f4f4'),grey=L('#aeb7c6');
  const box=(w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,SURF+y,z);g.add(o);return o};
  box(.1,.03,.21,0,.027,0,red);                 /* кузов */
  box(.016,.0312,.212,0,.027,0,white);          /* полоса */
  box(.104,.008,.13,0,.016,0,black);            /* пороги */
  box(.084,.028,.1,0,.056,-.012,glass);         /* стёкла */
  box(.086,.005,.082,0,.072,-.012,red);         /* крыша */
  box(.03,.006,.03,0,.044,.06,black);           /* воздухозаборник */
  box(.12,.005,.03,0,.074,-.094,black);         /* антикрыло */
  [-.04,.04].forEach(x=>box(.006,.03,.006,x,.057,-.094,black));
  [[-.052,-.065],[.052,-.065],[-.052,.065],[.052,.065]].forEach(([x,z])=>{
    const w=new THREE.Mesh(new THREE.CylinderGeometry(.021,.021,.018,14),black);w.rotation.z=Math.PI/2;w.position.set(x,SURF+.021,z);g.add(w);
    const r=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.02,10),grey);r.rotation.z=Math.PI/2;r.position.set(x*1.03,SURF+.021,z);g.add(r);
  });
  [-.03,.03].forEach(x=>{box(.024,.01,.004,x,.032,.106,B('#fff4b0'));box(.024,.01,.004,x,.032,-.106,B('#ff2d4d'))});
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(.05,.014),new THREE.MeshBasicMaterial({map:fxTex.plate}));
  plate.position.set(0,SURF+.02,-.1062);plate.rotation.y=Math.PI;g.add(plate);
  g.visible=false;
  return g;
}

function chaseInit(){
  const gEl=$('girl'),bEl=$('boy');
  if(!gEl||!bEl||!gEl.object3D||!window.THREE)return false;
  makeFx();
  girlTex=[0,1,2].map(f=>new THREE.CanvasTexture(cnv(256,256,c=>drawGirl(c,f))));
  const boyTex=new THREE.TextureLoader().load('boy-head.png');
  girlSpr=sprite(girlTex[0],HEAD);boySpr=sprite(boyTex,HEAD*1.02);
  girlShadow=shadow();boyShadow=shadow();
  gEl.object3D.add(girlSpr);bEl.object3D.add(boySpr);
  lancer=buildLancer();bEl.object3D.add(lancer);
  fxTex.trailGeo=new THREE.PlaneGeometry(.075,.032);
  const tr=$('track2').object3D;tr.add(girlShadow);tr.add(boyShadow);
  return true;
}

function chaseReset(){
  girlD=CH_START;girlV=.1;tauntCD=0;tauntT=0;
  particles.splice(0).forEach(p=>p.s.parent&&p.s.parent.remove(p.s));
  trail.splice(0).forEach(p=>p.o.parent&&p.o.parent.remove(p.o));
  items.splice(0).forEach(p=>p.s.parent&&p.s.parent.remove(p.s));
  ultT=0;ultCharge=.4;boost=1;lastTrail=0;throwT=0;dodgeT=0;ultState='';
  if(lancer)lancer.visible=false;
  ultUI();
}

function ultUI(){
  const b=$('ultBtn');if(!b)return;
  const st=ultT>0?'a':ultCharge>=1?'r':'c'+Math.floor(ultCharge*20);
  if(st===ultState)return;ultState=st;
  b.classList.toggle('active',ultT>0);
  b.classList.toggle('ready',ultT<=0&&ultCharge>=1);
  b.disabled=!(ultT<=0&&ultCharge>=1);
  b.style.setProperty('--p',Math.min(1,ultCharge).toFixed(2));
  $('ultText').textContent=ultT>0?'ЛАНСЕР x2 💨🌈':ultCharge>=1?'УЛЬТА: сесть на Лансер 🚗 (E)':`Ульта заряжается… ${Math.floor(ultCharge*100)}%`;
}

function ultActivate(){
  if(!running||mode!=='chase'||ultT>0||ultCharge<1||!chReady)return;
  ultT=ULT_DUR;ultCharge=0;boost=2;gifts=0;
  speed=Math.max(speed,MAXV*.7);gas(true);
  lancer.visible=true;
  showToast('УЛЬТА! Он сел на Лансер 🚗💨 x2');
  [523,659,784,1047].forEach((f,i)=>beep(f,i*.07));
  if(navigator.vibrate)navigator.vibrate([80,40,80,40,160]);
  ultUI();
}

/* подарок летит дугой в альтушку, она уворачивается */
function throwItem(bx,bz,sc){
  const tr=$('track2');if(!tr)return;
  const kinds=['flower','coffee','gift'];
  const s=sprite(fxTex[kinds[gifts++%3]],.05);s.center.set(.5,.5);
  const dur=.55,p=pointAt(girlD+girlV*dur);
  const len=Math.hypot(p.dx,p.dz)||1,side=(Math.random()<.5?-1:1)*(.05+Math.random()*.05);
  const tx=p.x*sc+(-p.dz/len)*side,tz=p.z*sc+(p.dx/len)*side;
  s.position.set(bx,SURF+HEAD,bz);tr.object3D.add(s);
  items.push({s,t:0,dur,fx:bx,fz:bz,tx,tz,land:0});
}

function spawn(kind,x,y,z){
  const tr=$('track2');if(!tr||particles.length>24)return;
  const s=sprite(fxTex[kind],kind==='heart'?.035:.028);s.center.set(.5,.5);
  s.position.set(x,y,z);tr.object3D.add(s);
  const a=Math.random()*Math.PI*2;
  particles.push({s,life:1,vx:Math.cos(a)*.05,vz:Math.sin(a)*.05,vy:kind==='heart'?.09:.05,g:kind==='sweat'?.25:0});
}

/* ---------- Кадр погони ---------- */
function chaseUpdate(t,dt){
  if(!chReady){chReady=chaseInit();if(!chReady)return}
  const sc=laneS(1);
  /* ульта */
  if(ultT>0){
    ultT-=dt;
    if(ultT<=0){
      ultT=0;boost=1;lancer.visible=false;
      showToast('Даже Лансер не помог 😭');beep(392);beep(330,.15);beep(262,.3);
    }
  }else if(running)ultCharge=Math.min(1,ultCharge+dt/ULT_FILL);
  ultUI();
  const boyV=(speed/MAXV)*.25*boost/sc;                  /* та же скорость, что двигает distance в script.js */
  let gap=girlD-distance;
  /* альтушка: гуляет, ждёт если он отстал, и резко ускоряется когда он рядом */
  const target=gap>.7?.02:gap>.3?.1:boyV*(gap<CH_MIN+.03?1.15:.92)+.01;
  girlV+=(target-girlV)*Math.min(1,dt*(gap<.3?8:2));
  girlD+=girlV*dt;
  if(girlD<distance+CH_MIN){girlD=distance+CH_MIN}  /* догнать нельзя — никогда */
  gap=girlD-distance;
  const close=gap<CH_MIN+.05;

  /* дразнилки */
  tauntCD=Math.max(0,tauntCD-dt);tauntT=Math.max(0,tauntT-dt);
  if(close&&speed>40&&tauntCD===0&&mode==='chase'){
    tauntCD=3.5;tauntT=1.2;
    showToast(TAUNTS[tauntIdx++%TAUNTS.length]);
    beep(880);beep(1175,.1);
    if(navigator.vibrate)navigator.vibrate([30,30,30]);
  }
  /* моргание */
  blinkT-=dt;
  if(blinkT<0){blinkLeft=.14;blinkT=2+Math.random()*3}
  blinkLeft=Math.max(0,blinkLeft-dt);
  dodgeT=Math.max(0,dodgeT-dt);missCD=Math.max(0,missCD-dt);
  const frame=tauntT>0||dodgeT>0?2:blinkLeft>0?1:0;
  if(girlSpr.material.map!==girlTex[frame]){girlSpr.material.map=girlTex[frame];girlSpr.material.needsUpdate=true}

  /* позиции на трассе */
  const pg=pointAt(girlD),pb=pointAt(distance);
  const gx=pg.x*sc,gz=pg.z*sc,bx=pb.x*sc,bz=pb.z*sc;
  $('girl').object3D.position.set(gx,0,gz);
  $('boy').object3D.position.set(bx,0,bz);
  girlShadow.position.x=gx;girlShadow.position.z=gz;
  boyShadow.position.x=bx;boyShadow.position.z=bz;

  /* анимации: альтушка беззаботно подпрыгивает и покачивается */
  const s=t/1000;
  const gHop=Math.abs(Math.sin(s*5.5))*.022+(dodgeT>0?Math.sin(dodgeT/.35*Math.PI)*.05:0);
  girlSpr.position.y=SURF+gHop;
  girlSpr.material.rotation=Math.sin(s*2.6)*.18+(tauntT>0?Math.sin(s*30)*.08:0)+(dodgeT>0?Math.sin(s*25)*.25:0);
  const gSq=1+(.022-gHop)*2.2;
  girlSpr.scale.set(HEAD*gSq,HEAD/gSq,1);

  /* парень: чем быстрее, тем отчаяннее трясётся; вплотную — дёргается и потеет */
  const k=speed/MAXV;
  const bHop=Math.abs(Math.sin(s*(7+k*12)))*(.008+k*.02);
  const bSq=1+(k*.03-bHop)*1.6+(close?Math.sin(s*20)*.04:0);
  if(ultT>0){
    /* сидит на Лансере: голова на крыше, машина повёрнута по ходу движения и чуть подпрыгивает */
    lancer.rotation.y=Math.atan2(pb.dx,pb.dz);
    lancer.position.y=Math.abs(Math.sin(s*18))*.004;
    boySpr.position.y=SURF+.062+lancer.position.y+Math.abs(Math.sin(s*9))*.006;
    boySpr.material.rotation=Math.sin(s*6)*.12;
    boySpr.scale.set(HEAD*.85,HEAD*.85,1);
  }else{
    boySpr.position.y=SURF+bHop;
    boySpr.material.rotation=Math.sin(s*(4+k*10))*(.06+k*.16)+(close?Math.sin(s*45)*.07:0);
    boySpr.scale.set(HEAD*1.02*bSq,HEAD*1.02/bSq,1);
  }
  boyShadow.scale.setScalar(ultT>0?1.5:1);

  /* радужный след */
  if(ultT>0&&distance-lastTrail>.016){
    lastTrail=distance;
    const grp=new THREE.Group(),m=new THREE.Mesh(fxTex.trailGeo,new THREE.MeshBasicMaterial({map:fxTex.rainbow,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
    m.rotation.x=-Math.PI/2;grp.add(m);
    grp.position.set(bx,SURF+.004,bz);grp.rotation.y=Math.atan2(pb.dx,pb.dz);
    $('track2').object3D.add(grp);trail.push({o:grp,m,life:1});
  }
  if(ultT<=0)lastTrail=distance;
  for(let i=trail.length-1;i>=0;i--){
    const p=trail[i];p.life-=dt/1.8;
    p.m.material.opacity=Math.max(0,p.life)*.95;
    if(p.life<=0){p.o.parent.remove(p.o);p.m.material.dispose();trail.splice(i,1)}
  }

  /* цветы, кофе и подарки */
  throwT-=dt;
  if(ultT>0&&throwT<=0){throwT=.32;throwItem(bx,bz,sc)}
  for(let i=items.length-1;i>=0;i--){
    const it=items[i];
    if(!it.land){
      it.t=Math.min(1,it.t+dt/it.dur);
      const u=it.t;
      it.s.position.set(it.fx+(it.tx-it.fx)*u,SURF+HEAD*(1-u)+.03+.16*4*u*(1-u),it.fz+(it.tz-it.fz)*u);
      it.s.material.rotation+=dt*9;
      if(u>=1){
        it.land=.7;dodgeT=.35;
        if(missCD===0&&tauntCD<2.5){missCD=1.6;showToast(['Мимо! Она увернулась 💅','Не берёт 💐','Кофе мимо ☕','Подарок не принят 🎁'][Math.floor(Math.random()*4)])}
      }
    }else{
      it.land-=dt;it.s.material.opacity=Math.max(0,it.land/.7);
      if(it.land<=0){it.s.parent.remove(it.s);it.s.material.dispose();items.splice(i,1)}
    }
  }

  /* частицы: пот на скорости, сердечки когда он рядом */
  if(k>.55&&Math.random()<dt*6*k)spawn('sweat',bx,SURF+HEAD*.85,bz);
  if(close&&Math.random()<dt*5)spawn('heart',bx,SURF+HEAD*1.05,bz);
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.life-=dt*1.2;p.vy-=p.g*dt;
    p.s.position.x+=p.vx*dt;p.s.position.y+=p.vy*dt;p.s.position.z+=p.vz*dt;
    p.s.material.opacity=Math.max(0,p.life);
    if(p.life<=0){p.s.parent.remove(p.s);p.s.material.dispose();particles.splice(i,1)}
  }

  if(mode==='chase'){
    const cm=Math.max(1,Math.round(gap*60));
    const txt=cm+' см';
    if($('best').textContent!==txt)$('best').textContent=txt;
  }
}

/* Кнопка ульты и клавиша E */
$('ultBtn').addEventListener('pointerdown',e=>{e.preventDefault();ultActivate()});
$('ultBtn').addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat)ultActivate()});
