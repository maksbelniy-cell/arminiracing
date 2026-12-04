const $=id=>document.getElementById(id);
const intro=$('intro'),game=$('game'),hintBox=$('hint'),hintText=$('hintText'),scan=$('scan'),toast=$('toast');

const CAR_Y=.0437, MAXV=180, SEGS=12;
/* Три полосы: радиус центра полосы = LANE0 + номер*LANEW (0 — внутренняя, самая короткая) */
const LANES=3, LANE0=.245, LANEW=.07;
let laneF=1, laneT=1, fxBoost=0;
const obstacles=[];   /* конусы-препятствия: {u: доля круга, lane: полоса, el, hit} */
let mode='race';      /* 'race' — маркер Hiro (машинка), 'chase' — маркер ♥ (погоня, см. chase.js) */
let car=null,running=false,accelerating=false,started=false,markerVisible=false;
let boost=1;          /* множитель скорости (ульта в погоне — x2) */
let speed=0,distance=0,laps=0,lapTime=0,best=0,last=0,raf=0,toastTimer=0,audio=null;

/* Путь машинки по трассе (скруглённый прямоугольник), 1 единица = ширина маркера */
const path=[{x:0,z:-.31},{x:.20,z:-.31},{x:.31,z:-.20},{x:.31,z:.20},{x:.20,z:.31},{x:0,z:.31},{x:-.20,z:.31},{x:-.31,z:.20},{x:-.31,z:-.20},{x:-.20,z:-.31},{x:0,z:-.31}];
const lengths=[];let total=0;
for(let i=0;i<path.length-1;i++){
  const n=Math.hypot(path[i+1].x-path[i].x,path[i+1].z-path[i].z);
  lengths.push(n);total+=n;
}

/* ---------- Рекорд (хранится в браузере) ---------- */
function loadBest(){try{return parseFloat(localStorage.getItem('arRacing.best'))||0}catch(e){return 0}}
function saveBest(v){try{localStorage.setItem('arRacing.best',String(v))}catch(e){}}
function fmt(s){
  if(!s)return'—';
  const m=Math.floor(s/60),r=s-m*60;
  return m?`${m}:${r.toFixed(1).padStart(4,'0')}`:r.toFixed(1);
}
best=loadBest();
if(best){$('bestIntro').textContent=fmt(best);$('bestWrap').classList.remove('hidden')}

/* ---------- Интерфейс ---------- */
function setHint(text,state){hintText.textContent=text;hintBox.dataset.state=state||'wait'}
function showToast(text){
  toast.textContent=text;toast.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2600);
}
const segs=$('segs');
for(let i=0;i<SEGS;i++)segs.appendChild(document.createElement('span'));
let litCache=-1;
function drawSpeed(dt){
  fxBoost=Math.max(0,fxBoost-(dt||0)*2.2);
  const lit=Math.round(speed/MAXV*SEGS);
  if(lit!==litCache){
    litCache=lit;
    for(let i=0;i<SEGS;i++)segs.children[i].classList.toggle('on',i<lit);
  }
  $('speed').textContent=Math.round(speed*boost);
  game.style.setProperty('--fx',Math.max(speed/MAXV,fxBoost).toFixed(2));
}

/* ---------- Звук и вибрация ---------- */
function initAudio(){
  try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume();
  }catch(e){}
}
function beep(freq,delay){
  if(!audio)return;
  try{
    const t0=audio.currentTime+(delay||0),o=audio.createOscillator(),g=audio.createGain();
    o.type='triangle';o.frequency.value=freq;
    g.gain.setValueAtTime(.0001,t0);
    g.gain.exponentialRampToValueAtTime(.18,t0+.01);
    g.gain.exponentialRampToValueAtTime(.0001,t0+.16);
    o.connect(g);g.connect(audio.destination);o.start(t0);o.stop(t0+.18);
  }catch(e){}
}

/* ---------- Детали 3D-трассы: бордюры, разметка, старт, деревья ---------- */
function mk(tag,attrs,parent){
  const e=document.createElement(tag);
  for(const k in attrs)e.setAttribute(k,attrs[k]);
  parent.appendChild(e);return e;
}
function buildExtras(g,withCones){
  const Y=.0435;
  /* бордюры: красно-белые сегменты по внешнему и внутреннему краю асфальта */
  function curbRing(h,off,n){
    const s=2*h/n;
    for(let i=0;i<n;i++){
      const a=-h+s*(i+.5),col=i%2?'#f4f4f4':'#e63946';
      for(const sg of[-1,1]){
        mk('a-box',{position:`${a} ${Y} ${sg*(h+off)}`,width:s,height:.006,depth:.016,color:col},g);
        mk('a-box',{position:`${sg*(h+off)} ${Y} ${a}`,width:.016,height:.006,depth:s,color:col},g);
      }
    }
  }
  curbRing(.42,.008,8);
  curbRing(.21,-.008,4);
  /* белые пунктирные линии между полосами (между 0–1 и 1–2) */
  [LANE0+.5*LANEW,LANE0+1.5*LANEW].forEach(r=>{
    const sc=r/.31;
    for(let d=.05;d<total-.03;d+=.09){
      const p=pointAt(d);
      mk('a-box',{position:`${p.x*sc} .0405 ${p.z*sc}`,rotation:`0 ${Math.atan2(p.dx,p.dz)*180/Math.PI} 0`,width:.006,height:.002,depth:.04,color:'#f6f3e8'},g);
    }
  });
  /* стартовая линия в клетку через все три полосы */
  for(let r=0;r<7;r++)for(let c=0;c<2;c++){
    mk('a-box',{position:`${(c-.5)*.03} .0405 ${-.42+.03*(r+.5)}`,width:.03,height:.002,depth:.03,color:(r+c)%2?'#111111':'#ffffff'},g);
  }
  /* деревья */
  function tree(x,z,base,k){
    mk('a-cylinder',{position:`${x} ${base+.01*k} ${z}`,radius:.006*k,height:.02*k,color:'#6b4423'},g);
    mk('a-cone',{position:`${x} ${base+.045*k} ${z}`,'radius-bottom':.03*k,'radius-top':.002,height:.05*k,color:'#1f7a45'},g);
    mk('a-cone',{position:`${x} ${base+.07*k} ${z}`,'radius-bottom':.022*k,'radius-top':.002,height:.04*k,color:'#27935a'},g);
  }
  tree(0,0,.041,.8);
  [[-.465,-.465],[.465,-.465],[-.465,.465],[.465,.465]].forEach(p=>tree(p[0],p[1],.0275,1.1));
  if(!withCones)return;
  /* конусы-препятствия: на каждом участке свободна хотя бы одна полоса */
  obstacles.length=0;
  [[.12,0],[.27,1],[.42,0],[.55,2],[.68,1],[.82,0],[.92,1]].forEach(([u,lane])=>{
    const sc=laneS(lane),p=pointAt(u*total);
    const el=mk('a-cone',{position:`${p.x*sc} .0615 ${p.z*sc}`,'radius-bottom':.02,'radius-top':.004,height:.045,color:'#ff8b32'},g);
    mk('a-cone',{position:`0 .008 0`,'radius-bottom':.0125,'radius-top':.0085,height:.01,color:'#ffffff'},el);
    obstacles.push({u,lane,el,hit:false});
  });
}

/* ---------- Сцена и камера ---------- */
function mountScene(){
  $('sceneHost').innerHTML=$('sceneTpl').innerHTML;
  car=$('car');
  buildExtras($('trackExtras'),true);
  buildExtras($('trackExtras2'),false);
  [['hiroMarker','race'],['heartMarker','chase']].forEach(([id,m])=>{
    const marker=$(id);
    marker.addEventListener('markerFound',()=>{
      if(m!==mode)setMode(m);
      markerVisible=true;scan.classList.add('hidden');
      if(running)setHint(m==='chase'?'Секретная погоня! Жми газ и догоняй':'Трасса найдена! Жми газ','ok');
    });
    marker.addEventListener('markerLost',()=>{
      if(m!==mode)return;
      markerVisible=false;scan.classList.remove('hidden');
      if(running)setHint('Маркер потерян — верни его в кадр','warn');
    });
  });
}

async function checkCamera(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    return'Камера недоступна: нужен HTTPS и браузер Chrome или Safari';
  }
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    s.getTracks().forEach(t=>t.stop());
    return'';
  }catch(e){
    if(e.name==='NotAllowedError')return'Доступ к камере запрещён: разреши камеру в настройках сайта и обнови страницу';
    if(e.name==='NotFoundError')return'Камера не найдена';
    if(e.name==='NotReadableError')return'Камеру занимает другое приложение: закрой его и повтори';
    return'Ошибка камеры: '+e.name;
  }
}

/* Переключение режима: Hiro — обычная гонка, ♥ — погоня за альтушкой */
function setMode(m){
  mode=m;
  game.dataset.mode=m;
  $('lanes').classList.toggle('hidden',m==='chase');
  $('ultRow').classList.toggle('hidden',m!=='chase');
  $('lblTime').textContent=m==='chase'?'Погоня':'Время круга';
  $('lblBest').textContent=m==='chase'?'До неё':'Рекорд';
  reset();
  if(m==='chase')showToast('Догони альтушку! 💘');
}

function reset(){
  speed=0;distance=0;laps=0;lapTime=0;started=false;litCache=-1;laneF=1;laneT=1;fxBoost=0;
  obstacles.forEach(o=>{o.hit=false;o.el.setAttribute('visible','true')});
  $('laps').textContent='0';$('lapTime').textContent='0.0';$('best').textContent=mode==='chase'?'—':fmt(best);
  if(typeof chaseReset==='function')chaseReset();
  drawSpeed();
  if(car){car.setAttribute('position',`0 ${CAR_Y} ${-laneS(1)*.31}`);car.setAttribute('rotation','0 90 0')}
}

async function start(){
  cancelAnimationFrame(raf);
  initAudio();
  intro.classList.add('hidden');
  game.classList.remove('hidden');
  document.documentElement.classList.add('playing');
  document.body.classList.add('playing');
  running=false;
  setHint('Запрашиваю доступ к камере…','wait');

  const err=await checkCamera();   /* разрешение запрашивается по нажатию кнопки, ошибка показывается текстом */
  if(err){setHint(err,'warn');return}
  try{await loadARjs()}catch(e){setHint('Не удалось загрузить AR.js — проверь интернет','warn');return}

  mountScene();
  reset();
  running=true;accelerating=false;last=0;markerVisible=false;
  scan.classList.remove('hidden');
  setHint('Наведи камеру на маркер Hiro или ♥','wait');
  raf=requestAnimationFrame(update);
}

function loadARjs(){
  if(AFRAME.systems.arjs)return Promise.resolve();
  return new Promise((ok,fail)=>{
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/gh/AR-js-org/AR.js@3.4.5/aframe/build/aframe-ar.js';
    s.onload=ok;s.onerror=fail;document.head.appendChild(s);
  });
}

/* Игра прямо в браузере: без камеры и маркера, трасса висит перед виртуальной камерой */
function startNoAR(m){
  cancelAnimationFrame(raf);
  initAudio();
  intro.classList.add('hidden');
  game.classList.remove('hidden');
  document.documentElement.classList.add('playing');
  document.body.classList.add('playing');
  game.classList.add('noar');
  $('sceneHost').innerHTML=$('sceneTpl').innerHTML
    .replace(/arjs="[^"]*"/,'background="color:#1b4e57"')
    .replace('<a-marker preset="hiro" id="hiroMarker">',`<a-entity id="hiroMarker" class="stage" visible="${m==='race'}">`)
    .replace('<a-marker type="pattern" url="heart.patt" id="heartMarker">',`<a-entity id="heartMarker" class="stage" visible="${m==='chase'}">`)
    .replace(/<\/a-marker>/g,'</a-entity>');
  const cam=document.querySelector('#sceneHost [camera]');
  cam.setAttribute('camera','fov:60;active:true');
  cam.setAttribute('position','0 0 0');
  placeStage();
  addEventListener('resize',placeStage);
  car=$('car');
  buildExtras($('trackExtras'),true);
  buildExtras($('trackExtras2'),false);
  setMode(m);
  running=true;accelerating=false;last=0;markerVisible=true;
  scan.classList.add('hidden');
  setHint(m==='chase'?'Жми газ (или пробел) и догоняй!':'Жми газ (или пробел), стрелки — смена полосы','ok');
  raf=requestAnimationFrame(update);
}

/* Трасса всегда целиком в кадре: расстояние считается от размера окна (кнопки снизу занимают ~30% высоты) */
function placeStage(){
  const a=innerWidth/innerHeight,tanV=Math.tan(30*Math.PI/180);
  const zH=.95/tanV;            /* влезть по высоте */
  const zW=.72/(tanV*a);        /* влезть по ширине */
  const z=Math.max(zH,zW,1.1);
  document.querySelectorAll('#sceneHost .stage').forEach(e=>{
    e.setAttribute('position',{x:0,y:.02*z,z:-z});
    e.setAttribute('rotation',{x:55,y:0,z:0});
  });
}

/* Общая рамка для видео и AR-сцены (режим «cover» с сохранением пропорций видео) */
let fitKey='';
function fitAR(){
  const v=document.querySelector('video');
  if(!v||!v.videoWidth||!v.videoHeight)return;
  const vw=window.innerWidth,vh=window.innerHeight,r=v.videoWidth/v.videoHeight;
  let w,h;
  if(vw/vh<r){h=vh;w=vh*r}else{w=vw;h=vw/r}
  const l=(vw-w)/2,t=(vh-h)/2;
  const key=[w,h,l,t].map(Math.round).join();
  if(key===fitKey)return;
  fitKey=key;
  const s=document.documentElement.style;
  s.setProperty('--ar-w',w+'px');s.setProperty('--ar-h',h+'px');
  s.setProperty('--ar-left',l+'px');s.setProperty('--ar-top',t+'px');
  window.dispatchEvent(new Event('resize'));
}
window.addEventListener('resize',fitAR);
window.addEventListener('orientationchange',()=>setTimeout(fitAR,300));

/* ---------- Игровой цикл ---------- */
function pointAt(d){
  let r=d%total;
  for(let i=0;i<lengths.length;i++){
    if(r<=lengths[i]||i===lengths.length-1){
      const t=r/lengths[i],a=path[i],b=path[i+1];
      return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,dx:b.x-a.x,dz:b.z-a.z};
    }
    r-=lengths[i];
  }
  return{x:0,z:-.31,dx:1,dz:0};
}

function laneS(f){return(LANE0+f*LANEW)/.31}   /* масштаб базового пути для полосы f */

function onLap(){
  if(mode==='chase'){
    lapTime=0;
    showToast(`Круг ${laps}: альтушка всё ещё впереди`);
    beep(520);beep(390,.12);
    if(navigator.vibrate)navigator.vibrate(40);
    return;
  }
  obstacles.forEach(o=>{o.hit=false;o.el.setAttribute('visible','true')});
  const time=lapTime;lapTime=0;
  const record=best>0&&time<best;
  if(!best||time<best){best=time;saveBest(best)}
  $('best').textContent=fmt(best);
  showToast(`Круг ${laps}: ${fmt(time)} с${record?' · рекорд!':''}`);
  beep(record?784:660);beep(record?1047:880,.12);
  if(navigator.vibrate)navigator.vibrate(record?[60,40,60]:40);
}

let lapShown='';
function update(t){
  if(!running)return;
  fitAR();
  if(!last)last=t;
  const dt=Math.min((t-last)/1000,.05);last=t;
  if(started)lapTime+=dt;
  speed=accelerating?Math.min(speed+55*dt,MAXV):Math.max(speed-75*dt,0);
  laneF+=(laneT-laneF)*Math.min(1,dt*9);          /* плавная смена полосы */
  const sc=mode==='chase'?laneS(1):laneS(laneF);
  distance+=(speed/MAXV)*.25*boost*dt/sc;               /* скорость в мире одинакова: внутренняя полоса короче и быстрее */
  const p=pointAt(distance);
  if(car){
    const bob=Math.sin(t/55)*.0012*(speed/MAXV);
    car.setAttribute('position',`${p.x*sc} ${CAR_Y+bob} ${p.z*sc}`);
    car.setAttribute('rotation',`0 ${Math.atan2(p.dx,p.dz)*180/Math.PI} 0`);
  }
  /* столкновение с конусом */
  const u=(distance%total)/total;
  if(mode==='race')for(const o of obstacles){
    if(o.hit)continue;
    let du=Math.abs(u-o.u);du=Math.min(du,1-du);
    if(du<.016&&Math.abs(laneF-o.lane)<.6){
      o.hit=true;o.el.setAttribute('visible','false');
      speed*=.3;fxBoost=1;
      showToast('Конус! Скорость потеряна');
      beep(170);beep(120,.09);
      if(navigator.vibrate)navigator.vibrate(120);
    }
  }
  if(typeof chaseUpdate==='function')chaseUpdate(t,dt);
  drawSpeed(dt);
  const ls=lapTime<60?lapTime.toFixed(1):fmt(lapTime);
  if(ls!==lapShown){lapShown=ls;$('lapTime').textContent=ls}
  const count=Math.floor(distance/total);
  if(count>laps){laps=count;$('laps').textContent=String(laps);onLap()}
  raf=requestAnimationFrame(update);
}

/* ---------- Управление ---------- */
const go=$('goBtn');
function gas(on){
  accelerating=on;
  if(on)started=true;
  go.classList.toggle('on',on);
  if(running&&markerVisible){
    if(mode==='chase')setHint(on?'Догоняй!':'Держи газ — она уходит','ok');
    else setHint(on?'Едем!':'Держи газ, чтобы ехать быстрее','ok');
  }
}
go.addEventListener('pointerdown',e=>{e.preventDefault();gas(true)});
['pointerup','pointerleave','pointercancel'].forEach(ev=>go.addEventListener(ev,()=>gas(false)));
$('brakeBtn').addEventListener('pointerdown',e=>{e.preventDefault();gas(false);speed=0});
function changeLane(d){laneT=Math.max(0,Math.min(LANES-1,laneT+d))}
$('laneIn').addEventListener('pointerdown',e=>{e.preventDefault();changeLane(-1)});
$('laneOut').addEventListener('pointerdown',e=>{e.preventDefault();changeLane(1)});
$('startBtn').addEventListener('click',start);
$('playChase').addEventListener('click',()=>startNoAR('chase'));
$('playRace').addEventListener('click',()=>startNoAR('race'));

/* Клавиатура: пробел / ↑ — газ, ↓ — тормоз, ← → — полосы */
addEventListener('keydown',e=>{
  if(!running||e.repeat)return;
  if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();gas(true)}
  else if(e.code==='ArrowDown'){e.preventDefault();gas(false);speed=0}
  else if(e.code==='ArrowLeft'&&mode==='race')changeLane(-1);
  else if(e.code==='ArrowRight'&&mode==='race')changeLane(1);
});
addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='ArrowUp')gas(false)});

/* Выход = перезагрузка страницы: так камера и AR.js гарантированно освобождаются */
$('exitBtn').addEventListener('click',()=>{running=false;cancelAnimationFrame(raf);location.reload()});

/* Без контекстного меню при долгом нажатии на кнопки */
document.querySelectorAll('.control,.lane').forEach(b=>b.addEventListener('contextmenu',e=>e.preventDefault()));

/* Если у человека включено «уменьшить движение» — останавливаем анимацию машинки на стартовом экране */
if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){
  const svg=document.querySelector('.hero');
  if(svg&&svg.pauseAnimations)svg.pauseAnimations();
}
