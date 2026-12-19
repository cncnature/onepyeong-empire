/* 일평제국: 시대 전쟁 — 탑다운 2D 액션 슈팅 (www/game.js)
   내 1평 깃발을 지키며 구석기 → 고대 → 중세 → 근세 → 근대를 거치는 웨이브 서바이벌. 외부 라이브러리·이미지 없이 Canvas 로 그린다.
   타격감 설계 근거
   - Vlambeer 'The Art of Screenshake'(Nijman, 2013): 총구 섬광·큰 탄·빠른 탄·약간의 탄퍼짐·명중 효과·피격 반응·넉백·흔적(탄피·잔해)·카메라 반동·화면 흔들림·히트 정지·무기 반동·폭발
   - 사쿠라이 마사히로 히트스톱(2022): 투사체는 짧게, 강한 일격·번개는 길게 멈춘다
   - Juice it or lose it(Jonasson & Purho, 2012): 트윈(늘었다 줄기), 파티클, 소리
   조작: PC — WASD 이동 · 마우스 조준(누르고 있으면 사격) · Space 질주 · E/우클릭 필살기 · 1~3 강화 선택 · P 일시정지
         모바일 — 왼쪽 가상 스틱 이동 · 자동 조준 사격 · 질주/필살 버튼 */
(()=>{
'use strict';
const cv=document.getElementById('game'), ctx=cv.getContext('2d');
let W=0,H=0,DPR=1;
const TAU=Math.PI*2, rnd=(a,b)=>a+Math.random()*(b-a), ri=(a,b)=>Math.floor(rnd(a,b+1)), clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const d2=(a,b)=>{const x=a.x-b.x,y=a.y-b.y;return x*x+y*y}, pick=a=>a[Math.floor(Math.random()*a.length)];
const isTouch=('ontouchstart' in window)||navigator.maxTouchPoints>0;

// ---------------- 저장 ----------------
const SKEY='op2:save';
// 일평제국 본편(index.html)의 ⚔ 습격 전투로 불릴 때: battle.html?raid={...}
const RAID=(()=>{ try{ const q=new URLSearchParams(location.search).get('raid'); return q?JSON.parse(q):null; }catch(e){ return null; } })();
const save=(()=>{ try{ return Object.assign({coins:0,unlocked:1,best:0,bestEra:0,meta:{hp:0,dmg:0,spd:0,mag:0,luck:0},mute:false,runs:0},JSON.parse(localStorage.getItem(SKEY)||'{}')); }catch(e){ return {coins:0,unlocked:1,best:0,bestEra:0,meta:{hp:0,dmg:0,spd:0,mag:0,luck:0},mute:false,runs:0}; } })();
const persist=()=>{ try{ localStorage.setItem(SKEY,JSON.stringify(save)); }catch(e){} };

// ---------------- 시대 ----------------
// weapon: rate(발/초) dmg spd(px/s) spread(rad) n(발수) pierce size life(s) kick(반동px) shake col trail sfx kind
const ERAS=[
 {name:'구석기',sub:'불과 돌의 시대',g1:'#4f6b32',g2:'#5f7d3a',dirt:'#7b5a35',dark:.42,fog:'#1d2a16',tint:'rgba(255,170,90,.06)',
  wpn:{name:'투석끈',rate:3.2,dmg:15,spd:640,spread:.06,n:1,pierce:0,size:6,life:.8,kick:5,shake:2,col:'#d8cdb8',glow:'#ffe2a8',kind:'stone',sfx:'sling'},
  foes:['wolf','raider','wolf','boar'],boss:'mammoth',bossName:'거대 매머드 「설원의 왕」',decor:['tree','rock','bush'],skill:'대지 강타'},
 {name:'고대',sub:'청동과 전차의 시대',g1:'#8a7a45',g2:'#9a8950',dirt:'#b89a5c',dark:.3,fog:'#2a2416',tint:'rgba(255,210,120,.07)',
  wpn:{name:'합성궁',rate:3.6,dmg:20,spd:900,spread:.03,n:1,pierce:1,size:5,life:.75,kick:4,shake:1.6,col:'#e9d9a8',glow:'#ffe9a0',kind:'arrow',sfx:'bow'},
  foes:['spear','raider','archer','chariot'],boss:'general',bossName:'전차 장군 「청동 폭풍」',decor:['palm','rock','pillar'],skill:'태양 화살비'},
 {name:'중세',sub:'성과 기사의 시대',g1:'#3f5a3a',g2:'#4a6a44',dirt:'#6d6150',dark:.5,fog:'#14181a',tint:'rgba(140,170,255,.06)',
  wpn:{name:'연발 석궁',rate:5,dmg:17,spd:1050,spread:.05,n:1,pierce:1,size:5,life:.7,kick:5,shake:2,col:'#cfd6e8',glow:'#a8c8ff',kind:'bolt',sfx:'xbow'},
  foes:['knight','archer','spear','ghoul'],boss:'blackknight',bossName:'흑기사 「밤의 성주」',decor:['tree','rock','ruin'],skill:'성검 낙뢰'},
 {name:'근세',sub:'화약과 범선의 시대',g1:'#55603e',g2:'#65704a',dirt:'#806a4a',dark:.38,fog:'#1a1a14',tint:'rgba(255,150,80,.07)',
  wpn:{name:'머스킷',rate:2.2,dmg:30,spd:1250,spread:.16,n:4,pierce:0,size:4,life:.5,kick:10,shake:4,col:'#ffd27a',glow:'#ffb040',kind:'ball',sfx:'musket'},
  foes:['musket','knight','raider','cannon'],boss:'fortress',bossName:'포대 요새 「철의 바다」',decor:['tree','barrel','rock'],skill:'포격 지원'},
 {name:'근대',sub:'강철과 증기의 시대',g1:'#4a4e48',g2:'#575c54',dirt:'#6a655a',dark:.55,fog:'#101214',tint:'rgba(120,200,255,.06)',
  wpn:{name:'기관총',rate:11,dmg:11,spd:1400,spread:.09,n:1,pierce:0,size:4,life:.55,kick:3,shake:1.2,col:'#fff1b0',glow:'#ffd060',kind:'tracer',sfx:'mg'},
  foes:['rifle','tank','runner','drone'],boss:'airship',bossName:'강철 비행선 「검은 구름」',decor:['crate','rock','wire'],skill:'전격 폭풍'}
];
// 적 정의: hp spd r dmg score xp ai col
const FOE={
 wolf:{hp:26,spd:150,r:14,dmg:10,xp:2,ai:'chase',col:'#6b6258',q:1},
 boar:{hp:90,spd:70,r:20,dmg:18,xp:5,ai:'charge',col:'#5a4130',q:1},
 raider:{hp:40,spd:95,r:13,dmg:10,xp:2,ai:'base',col:'#8a5a3a',h:1},
 spear:{hp:55,spd:100,r:14,dmg:12,xp:3,ai:'chase',col:'#a8502a',h:1},
 archer:{hp:35,spd:85,r:13,dmg:9,xp:3,ai:'shoot',col:'#4a7a3a',h:1,shot:{spd:420,rate:1.7,col:'#ffe0a0',kind:'arrow'}},
 chariot:{hp:120,spd:80,r:22,dmg:20,xp:6,ai:'charge',col:'#b08a40',q:2},
 knight:{hp:110,spd:72,r:16,dmg:16,xp:5,ai:'chase',col:'#9aa4b8',h:1,armor:.3},
 ghoul:{hp:30,spd:140,r:12,dmg:8,xp:2,ai:'chase',col:'#6a8a7a',h:1},
 musket:{hp:50,spd:80,r:13,dmg:12,xp:4,ai:'shoot',col:'#2a3a6a',h:1,shot:{spd:620,rate:2.2,col:'#ffc860',kind:'ball'}},
 cannon:{hp:140,spd:40,r:20,dmg:22,xp:7,ai:'shoot',col:'#3a3a3a',q:3,shot:{spd:360,rate:3,col:'#222',kind:'cannon',big:1}},
 rifle:{hp:60,spd:90,r:13,dmg:12,xp:4,ai:'shoot',col:'#4a5a3a',h:1,shot:{spd:760,rate:1.6,col:'#fff0a0',kind:'tracer'}},
 tank:{hp:260,spd:45,r:26,dmg:26,xp:10,ai:'shoot',col:'#55604a',q:3,shot:{spd:420,rate:3.4,col:'#ff9040',kind:'cannon',big:1}},
 runner:{hp:28,spd:175,r:11,dmg:8,xp:2,ai:'chase',col:'#7a7a6a',h:1},
 drone:{hp:22,spd:190,r:10,dmg:9,xp:2,ai:'swoop',col:'#8899aa',q:4}
};
const BOSS={
 mammoth:{hp:2400,r:46,spd:70,col:'#6a5040'}, general:{hp:3200,r:40,spd:80,col:'#b08a30'}, blackknight:{hp:4200,r:34,spd:95,col:'#25252e'},
 fortress:{hp:5600,r:52,spd:30,col:'#3a3530'}, airship:{hp:7600,r:60,spd:55,col:'#2a2e36'}
};

// ---------------- 강화 카드 ----------------
const CARDS=[
 {id:'dmg',ic:'⚔️',n:'화력',d:'공격력 +22%',f:p=>p.dmgM*=1.22,max:8},
 {id:'rate',ic:'⚡',n:'속사',d:'연사 속도 +16%',f:p=>p.rateM*=1.16,max:8},
 {id:'multi',ic:'🔱',n:'다중 사격',d:'한 번에 1발 더',f:p=>p.multi++,max:4},
 {id:'pierce',ic:'🗡️',n:'관통',d:'적을 1명 더 뚫는다',f:p=>p.pierce++,max:4},
 {id:'crit',ic:'💥',n:'치명타',d:'치명타 확률 +12% (2배 피해)',f:p=>p.crit+=.12,max:5},
 {id:'spd',ic:'👟',n:'신속',d:'이동 속도 +10%',f:p=>p.spdM*=1.1,max:5},
 {id:'hp',ic:'❤️',n:'강인함',d:'최대 체력 +25, 즉시 회복',f:p=>{p.maxHp+=25;p.hp=p.maxHp;},max:8},
 {id:'regen',ic:'🌿',n:'재생',d:'초당 체력 +0.8 회복',f:p=>p.regen+=.8,max:5},
 {id:'mag',ic:'🧲',n:'자석',d:'경험치 흡수 범위 +45%',f:p=>p.magnet*=1.45,max:4},
 {id:'dash',ic:'💨',n:'질풍',d:'질주 재사용 -22%',f:p=>p.dashCd*=.78,max:4},
 {id:'orb',ic:'🪨',n:'수호 돌',d:'몸 주위를 도는 돌 +1',f:p=>p.orbs++,max:5},
 {id:'boom',ic:'🔥',n:'폭발탄',d:'명중 시 작은 폭발(범위 피해)',f:p=>p.boom+=1,max:4},
 {id:'chain',ic:'🌩️',n:'연쇄 번개',d:'명중 시 번개가 옆 적에게 튄다',f:p=>p.chain++,max:4},
 {id:'base',ic:'🚩',n:'요새 보강',d:'1평 깃발 최대 체력 +35%, 회복',f:(p,g)=>{g.base.max*=1.35;g.base.hp=g.base.max;},max:4},
 {id:'skill',ic:'🌀',n:'필살 숙련',d:'필살기 재사용 -20%, 범위 +15%',f:p=>{p.skillCd*=.8;p.skillR*=1.15;},max:4}
];

// ---------------- 소리 (WebAudio 합성) ----------------
let AC=null, master=null, noiseBuf=null;
function audio(){ if(AC) return AC; try{ AC=new (window.AudioContext||window.webkitAudioContext)(); master=AC.createGain(); master.gain.value=.5; master.connect(AC.destination);
  noiseBuf=AC.createBuffer(1,AC.sampleRate*.5,AC.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }catch(e){ AC=null; } return AC; }
let sfxBudget=0;
function sfx(name,vol=1){ if(save.mute||!AC||sfxBudget>14) return; sfxBudget++; const t=AC.currentTime;
  const env=(g,a,dcy,peak)=>{ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(peak*vol,t+a); g.gain.exponentialRampToValueAtTime(0.0001,t+a+dcy); };
  const noise=(f,q,dcy,peak,type='bandpass')=>{ const s=AC.createBufferSource(); s.buffer=noiseBuf; const bf=AC.createBiquadFilter(); bf.type=type; bf.frequency.value=f; bf.Q.value=q; const g=AC.createGain(); env(g,.004,dcy,peak); s.connect(bf); bf.connect(g); g.connect(master); s.start(t); s.stop(t+dcy+.05); };
  const tone=(f1,f2,dcy,peak,type='square')=>{ const o=AC.createOscillator(); o.type=type; o.frequency.setValueAtTime(f1,t); o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+dcy); const g=AC.createGain(); env(g,.004,dcy,peak); o.connect(g); g.connect(master); o.start(t); o.stop(t+dcy+.05); };
  switch(name){
   case 'sling': noise(900,1.2,.09,.25); tone(300,120,.08,.08,'triangle'); break;
   case 'bow': tone(520,180,.12,.12,'triangle'); noise(2400,2,.06,.12); break;
   case 'xbow': tone(700,200,.08,.1,'sawtooth'); noise(3000,3,.05,.12); break;
   case 'musket': noise(500,.6,.35,.6,'lowpass'); noise(2500,1,.08,.4); tone(110,40,.3,.25,'sine'); break;
   case 'mg': noise(1400,.8,.06,.28); tone(160,60,.05,.12,'square'); break;
   case 'hit': tone(220,90,.05,.12,'square'); break;
   case 'crit': tone(900,300,.09,.14,'triangle'); noise(4000,4,.05,.12); break;
   case 'kill': noise(700,.8,.18,.3); tone(160,50,.18,.16,'sine'); break;
   case 'boom': noise(260,.5,.5,.8,'lowpass'); tone(90,30,.45,.4,'sine'); break;
   case 'zap': tone(1600,200,.12,.12,'sawtooth'); noise(5000,6,.08,.15); break;
   case 'pick': tone(880,1320,.06,.08,'sine'); break;
   case 'coin': tone(1320,1980,.08,.07,'triangle'); break;
   case 'lvl': [523,659,784,1046].forEach((f,i)=>setTimeout(()=>{ if(!AC) return; const o=AC.createOscillator(),g=AC.createGain(); o.type='triangle'; o.frequency.value=f; g.gain.setValueAtTime(.12,AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.25); o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime+.3); },i*70)); break;
   case 'hurt': tone(300,80,.2,.25,'sawtooth'); noise(800,1,.15,.2); break;
   case 'dash': noise(1800,.7,.18,.2,'highpass'); break;
   case 'skill': tone(80,900,.4,.25,'sawtooth'); noise(600,.5,.6,.5,'lowpass'); break;
   case 'boss': tone(70,45,1.2,.45,'sawtooth'); noise(150,.4,1.2,.5,'lowpass'); break;
   case 'eshot': tone(440,220,.06,.05,'square'); break;
  }
}

// ---------------- 상태 ----------------
const WORLD={w:2600,h:1800};
let G=null;            // 한 판(run) 상태
let scene='title';     // title | play | levelup | pause | over | clear
let groundCv=null, groundEra=-1;
const cam={x:0,y:0,sx:0,sy:0,shake:0,kx:0,ky:0,zoom:1};
const input={keys:{},mx:0,my:0,down:false,right:false,stick:{on:false,id:null,ox:0,oy:0,x:0,y:0},fireAuto:isTouch};
let hitstop=0, slowmo=0, flashRed=0, flashWhite=0;

function newPlayer(){ const m=save.meta; return {x:WORLD.w/2,y:WORLD.h/2+90,vx:0,vy:0,r:15,ang:0,hp:100+m.hp*15,maxHp:100+m.hp*15,
  dmgM:1+m.dmg*.08,rateM:1,spdM:1+m.spd*.04,multi:0,pierce:0,crit:.05+m.luck*.02,magnet:110*(1+m.mag*.15),regen:0,orbs:0,boom:0,chain:0,
  dashCd:1.6,dashT:0,dashing:0,inv:0,fireT:0,skillCd:12,skillT:3,skillR:230,lvl:1,xp:0,need:8,walk:0,recoil:0,cards:{},kills:0}; }
function newRun(era){ G={raid:!!RAID,maxCombo:0,era,wave:0,waveT:0,spawnLeft:0,spawnT:0,boss:null,bossDone:false,p:newPlayer(),
  base:{x:WORLD.w/2,y:WORLD.h/2,hp:300,max:300,r:34,hit:0},foes:[],bul:[],ebul:[],parts:[],decals:[],gems:[],texts:[],rings:[],bolts:[],lights:[],obst:[],
  score:0,coins:0,combo:0,comboT:0,time:0,eraBanner:3,levelQueue:0,orbA:0,msg:null};
  if(RAID){ const p=G.p; p.dmgM*=RAID.dmgM||1; p.maxHp=p.hp=Math.round(p.maxHp*(RAID.hpM||1)); G.base.hp=G.base.max=RAID.baseHp||300;
    G.allies=(RAID.allies||[]).slice(0,8).map((a,i,arr)=>{ const ang=i/Math.max(1,arr.length)*TAU+.4; return {x:WORLD.w/2+Math.cos(ang)*78,y:WORLD.h/2+Math.sin(ang)*78,lv:a.lv,dmg:a.dmg,rate:a.rate,cd:rnd(0,.6),ang:ang+Math.PI,recoil:0}; });
    G.msg={t:`${RAID.day}일차 습격!`,s:RAID.boss?`웨이브 ${RAID.waves}번 뒤 우두머리가 온다`:`웨이브 ${RAID.waves}번을 막아라 · 출격 병사 ${G.allies.length}명`,life:3}; }
  buildEra(era); setScene('play'); }
function buildEra(e){ G.obst=[]; const E=ERAS[e]; const cx=WORLD.w/2, cy=WORLD.h/2;
  for(let i=0;i<70;i++){ const x=rnd(80,WORLD.w-80), y=rnd(80,WORLD.h-80); if(Math.hypot(x-cx,y-cy)<260) continue; const k=pick(E.decor);
    const r=k==='bush'?16:k==='rock'?rnd(18,30):k==='pillar'||k==='barrel'?16:k==='crate'?20:k==='wire'?0:k==='ruin'?26:22; G.obst.push({x,y,r,k,s:rnd(.85,1.25),rot:rnd(0,TAU),solid:k!=='bush'&&k!=='wire'}); }
  G.obst.sort((a,b)=>a.y-b.y); renderGround(e); }

// ---------------- 바닥 미리 그리기 ----------------
function renderGround(e){ if(groundEra===e&&groundCv) return; groundEra=e; const E=ERAS[e]; const S=.5; // 반해상도로 그리고 확대(성능)
  groundCv=document.createElement('canvas'); groundCv.width=WORLD.w*S; groundCv.height=WORLD.h*S; const g=groundCv.getContext('2d'); g.scale(S,S);
  g.fillStyle=E.g1; g.fillRect(0,0,WORLD.w,WORLD.h);
  for(let i=0;i<900;i++){ g.fillStyle=Math.random()<.5?E.g2:E.g1; g.globalAlpha=rnd(.15,.45); const r=rnd(20,90); g.beginPath(); g.ellipse(rnd(0,WORLD.w),rnd(0,WORLD.h),r,r*rnd(.4,.9),rnd(0,TAU),0,TAU); g.fill(); }
  g.globalAlpha=1; // 흙길(깃발로 모이는 길)
  g.strokeStyle=E.dirt; g.lineCap='round';
  for(let k=0;k<5;k++){ g.lineWidth=rnd(40,70); g.globalAlpha=.55; g.beginPath(); const a=k/5*TAU+rnd(-.3,.3); let x=WORLD.w/2+Math.cos(a)*1500, y=WORLD.h/2+Math.sin(a)*1500; g.moveTo(x,y);
    for(let s=0;s<6;s++){ x=lerp(x,WORLD.w/2,.32)+rnd(-60,60); y=lerp(y,WORLD.h/2,.32)+rnd(-60,60); g.lineTo(x,y); } g.stroke(); }
  g.globalAlpha=1;
  for(let i=0;i<5000;i++){ const x=rnd(0,WORLD.w), y=rnd(0,WORLD.h); g.strokeStyle=`rgba(${e===4?'160,160,150':'40,70,20'},${rnd(.15,.4)})`; g.lineWidth=1.2; g.beginPath(); g.moveTo(x,y); g.lineTo(x+rnd(-3,3),y-rnd(4,9)); g.stroke(); }
  for(let i=0;i<500;i++){ g.fillStyle=`rgba(0,0,0,${rnd(.08,.2)})`; const r=rnd(2,6); g.beginPath(); g.ellipse(rnd(0,WORLD.w),rnd(0,WORLD.h),r,r*.7,0,0,TAU); g.fill(); g.fillStyle=`rgba(255,255,255,${rnd(.05,.12)})`; g.beginPath(); g.arc(rnd(0,WORLD.w),rnd(0,WORLD.h),rnd(1,3),0,TAU); g.fill(); }
  // 1평 깃발 땅(경계석)
  const cx=WORLD.w/2, cy=WORLD.h/2; g.fillStyle='rgba(120,90,50,.55)'; g.fillRect(cx-70,cy-70,140,140); g.strokeStyle='rgba(255,230,160,.5)'; g.lineWidth=4; g.setLineDash([12,8]); g.strokeRect(cx-70,cy-70,140,140); g.setLineDash([]);
  // 세계 테두리 어둡게
  const vg=g.createRadialGradient(cx,cy,600,cx,cy,1700); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.45)'); g.fillStyle=vg; g.fillRect(0,0,WORLD.w,WORLD.h); }

// ---------------- 생성 ----------------
function spawnFoe(type,x,y,elite){ const f=FOE[type]; const sc=(1+G.wave*.12+G.era*.35)*(RAID?RAID.foeM||1:1); const e={t:type,x,y,vx:0,vy:0,r:f.r*(elite?1.35:1),hp:f.hp*sc*(elite?4:1),max:f.hp*sc*(elite?4:1),spd:f.spd*rnd(.9,1.1),dmg:f.dmg*(1+G.era*.2),
  xp:f.xp*(elite?5:1),ai:f.ai,def:f,flash:0,kb:0,shotT:rnd(.5,2),state:0,stT:rnd(1,3),walk:rnd(0,9),ang:0,elite,spawnT:.35,armor:f.armor||0};
  G.foes.push(e); return e; }
function edgePoint(){ const s=ri(0,3), m=60; const vx=cam.x, vy=cam.y; const vw=W/cam.zoom, vh=H/cam.zoom;
  let x,y; if(s===0){x=vx-m;y=rnd(vy,vy+vh);} else if(s===1){x=vx+vw+m;y=rnd(vy,vy+vh);} else if(s===2){x=rnd(vx,vx+vw);y=vy-m;} else {x=rnd(vx,vx+vw);y=vy+vh+m;}
  return {x:clamp(x,30,WORLD.w-30),y:clamp(y,30,WORLD.h-30)}; }
const maxWaves=()=>RAID?RAID.waves:5;
function startWave(){ G.wave++; G.spawnLeft=RAID?Math.round(10+G.wave*6+Math.min(30,RAID.day*1.5)):Math.round(14+G.wave*7+G.era*4); G.spawnT=0; const last=G.wave===maxWaves(); G.msg={t:`${G.wave} / ${maxWaves()} 웨이브`,s:last?(RAID&&!RAID.boss?'마지막 웨이브! 버텨라':'마지막 웨이브! 다음은 보스'):'적이 몰려온다',life:2.2}; }
function spawnBoss(){ const E=ERAS[G.era], b=BOSS[E.boss]; const pt=edgePoint(); const hp=b.hp*(1+G.era*.15)*(RAID?RAID.bossM||1:1);
  G.boss={t:E.boss,name:E.bossName,x:pt.x,y:pt.y,vx:0,vy:0,r:b.r,hp,max:hp,spd:b.spd,col:b.col,flash:0,phase:0,patT:2,pat:0,ang:0,walk:0,enter:2,kb:0,armor:0,boss:true,dmg:28};
  G.msg={t:'⚠ 보스 출현',s:E.bossName,life:3}; sfx('boss',1); cam.shake=Math.max(cam.shake,18); slowmo=.6; }

// ---------------- 효과 ----------------
function part(x,y,o){ if(G.parts.length>900) return; G.parts.push(Object.assign({x,y,vx:0,vy:0,life:.5,max:.5,size:4,col:'#fff',g:0,drag:2.5,shrink:1,add:false,rot:0,vr:0,shape:'c'},o)); }
function burst(x,y,n,o){ for(let i=0;i<n;i++){ const a=rnd(0,TAU), s=rnd(o.smin||60,o.smax||260); part(x,y,Object.assign({},o,{vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(o.lmin||.25,o.lmax||.6),size:rnd(o.szmin||2,o.szmax||5)})); } }
function cone(x,y,ang,n,o){ for(let i=0;i<n;i++){ const a=ang+rnd(-(o.w||.5),o.w||.5), s=rnd(o.smin||120,o.smax||420); part(x,y,Object.assign({},o,{vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(o.lmin||.1,o.lmax||.3),size:rnd(o.szmin||2,o.szmax||4)})); } }
function txt(x,y,s,col,big){ G.texts.push({x,y,s,col,life:.9,max:.9,vy:-70,big}); }
function light(x,y,r,col,life){ G.lights.push({x,y,r,col,life,max:life}); }
function ring(x,y,r0,r1,life,col,w,dmg){ G.rings.push({x,y,r0,r1,life,max:life,col,w:w||6,dmg:dmg||0,hit:new Set()}); }
function decal(x,y,k,col,s){ if(G.decals.length>260) G.decals.shift(); G.decals.push({x,y,k,col,s:s||1,rot:rnd(0,TAU),a:.6}); }
function bolt(x1,y1,x2,y2,col){ const pts=[[x1,y1]]; const n=7; for(let i=1;i<n;i++){ const t=i/n; pts.push([lerp(x1,x2,t)+rnd(-14,14),lerp(y1,y2,t)+rnd(-14,14)]); } pts.push([x2,y2]); G.bolts.push({pts,life:.16,max:.16,col:col||'#bfe6ff'}); }
function shake(v){ cam.shake=Math.min(30,cam.shake+v); }

// ---------------- 전투 ----------------
function fire(){ const p=G.p, Wp=ERAS[G.era].wpn; const n=Wp.n+p.multi; const base=p.ang;
  const mx=p.x+Math.cos(base)*26, my=p.y+Math.sin(base)*26;
  for(let i=0;i<n;i++){ const off=n>1?(i-(n-1)/2)*(Wp.kind==='ball'?.09:.11):0; const a=base+off+rnd(-Wp.spread,Wp.spread); const sp=Wp.spd*rnd(.92,1.08);
    G.bul.push({x:mx,y:my,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:Wp.life*rnd(.9,1.1),dmg:Wp.dmg*p.dmgM,pierce:Wp.pierce+p.pierce,size:Wp.size,kind:Wp.kind,col:Wp.col,glow:Wp.glow,hit:new Set(),rot:rnd(0,TAU),trail:[]}); }
  // 총구 섬광·반동·카메라 반동·탄피
  p.recoil=Wp.kick; cam.kx-=Math.cos(base)*Wp.kick*.9; cam.ky-=Math.sin(base)*Wp.kick*.9; shake(Wp.shake);
  light(mx,my,Wp.kind==='ball'||Wp.kind==='tracer'?140:70,Wp.glow,.07);
  cone(mx,my,base,Wp.kind==='ball'?14:6,{col:Wp.glow,add:true,smin:200,smax:Wp.kind==='ball'?700:420,w:Wp.kind==='ball'?.35:.25,szmin:2,szmax:Wp.kind==='ball'?6:3});
  if(Wp.kind==='ball'){ cone(mx,my,base,10,{col:'rgba(200,200,200,.5)',smin:40,smax:160,w:.6,lmin:.5,lmax:1.1,szmin:6,szmax:14,drag:3,shrink:-1}); }
  if(Wp.kind==='tracer'||Wp.kind==='ball'){ const sa=base+Math.PI/2*(Math.random()<.5?1:-1); part(p.x,p.y,{vx:Math.cos(sa)*rnd(80,160),vy:Math.sin(sa)*rnd(80,160)-40,g:400,life:.6,max:.6,size:3,col:'#e8b04a',shape:'r',vr:rnd(-20,20),drag:1.5,shrink:0,stay:1}); }
  sfx(Wp.sfx,.8); }
function damage(e,dmg,a,opt={}){ if(e.dead) return; const p=G.p; let crit=Math.random()<p.crit && !opt.nocrit; let d=dmg*(crit?2:1)*(1-(e.armor||0)*(opt.pierceArmor?0:1));
  e.hp-=d; e.flash=.09; const kb=opt.kb!=null?opt.kb:(e.boss?20:170); e.vx+=Math.cos(a)*kb; e.vy+=Math.sin(a)*kb;
  if(crit){ txt(e.x,e.y-e.r,Math.round(d)+'!', '#ffd84a',true); sfx('crit',.6); hitstop=Math.max(hitstop,.035); burst(e.x,e.y,8,{col:'#ffe27a',add:true,smin:120,smax:320}); }
  else { txt(e.x+rnd(-6,6),e.y-e.r,Math.round(d),'#fff'); sfx('hit',.35); }
  burst(e.x-Math.cos(a)*e.r*.6,e.y-Math.sin(a)*e.r*.6,crit?6:3,{col:opt.col||'#fff3c8',add:true,smin:60,smax:220,lmin:.1,lmax:.25});
  if(e.hp<=0) kill(e,a); }
function kill(e,a){ if(e.dead) return; e.dead=true; const p=G.p;
  if(e.boss){ bossDeath(e); return; }
  p.kills++; G.combo++; G.maxCombo=Math.max(G.maxCombo,G.combo); G.comboT=2.2; G.score+=Math.round(e.xp*10*(1+Math.min(G.combo,50)*.02));
  sfx('kill',.5); hitstop=Math.max(hitstop,e.elite?.08:.02); shake(e.elite?10:3);
  burst(e.x,e.y,e.elite?40:16,{col:e.def.col,smin:80,smax:e.elite?520:300,lmin:.3,lmax:.8,szmin:3,szmax:7,drag:3});
  burst(e.x,e.y,e.elite?20:8,{col:'#ffe2a8',add:true,smin:100,smax:380,lmin:.1,lmax:.3});
  for(let i=0;i<(e.elite?6:2);i++) part(e.x,e.y,{vx:Math.cos(a+rnd(-.6,.6))*rnd(150,320),vy:Math.sin(a+rnd(-.6,.6))*rnd(150,320),life:.9,max:.9,size:rnd(4,8),col:e.def.col,shape:'r',vr:rnd(-14,14),drag:4,shrink:0,stay:1});
  decal(e.x,e.y,'scorch','rgba(0,0,0,.35)',e.r/14); light(e.x,e.y,e.elite?260:120,'#ffcf80',.18);
  if(e.elite){ ring(e.x,e.y,10,180,.4,'rgba(255,220,150,',8); for(let i=0;i<6;i++) G.gems.push({x:e.x+rnd(-30,30),y:e.y+rnd(-30,30),v:5,coin:i<3,vx:rnd(-200,200),vy:rnd(-200,200)}); }
  const luck=save.meta.luck*.01; G.gems.push({x:e.x,y:e.y,v:e.xp,vx:Math.cos(a)*80,vy:Math.sin(a)*80});
  if(Math.random()<.12+luck) G.gems.push({x:e.x,y:e.y,coin:true,v:1,vx:rnd(-120,120),vy:rnd(-120,120)});
  if(Math.random()<.012) G.gems.push({x:e.x,y:e.y,heart:true,v:0,vx:0,vy:0});
  if(Math.random()<.006) G.gems.push({x:e.x,y:e.y,magnetOrb:true,v:0,vx:0,vy:0}); }
function bossDeath(b){ G.boss=null; G.bossDone=true; G.score+=5000*(G.era+1); slowmo=1.6; hitstop=.25; shake(30); sfx('boom',1.2);
  for(let i=0;i<8;i++) setTimeout(()=>{ if(!G) return; const x=b.x+rnd(-b.r,b.r), y=b.y+rnd(-b.r,b.r); explode(x,y,120,0,true); },i*140);
  burst(b.x,b.y,120,{col:b.col,smin:100,smax:800,lmin:.5,lmax:1.4,szmin:4,szmax:10,drag:2});
  for(let i=0;i<30;i++) G.gems.push({x:b.x+rnd(-40,40),y:b.y+rnd(-40,40),v:8,coin:i%2===0,vx:rnd(-400,400),vy:rnd(-400,400)});
  ring(b.x,b.y,20,600,.8,'rgba(255,240,200,',14);
  setTimeout(()=>{ if(G&&scene==='play') (RAID?raidEnd(true):eraClear()); },2600); }
function explode(x,y,r,dmg,visualOnly){ sfx('boom',.6); shake(8); light(x,y,r*2.2,'#ffb050',.35); ring(x,y,6,r,.3,'rgba(255,200,120,',10);
  burst(x,y,26,{col:'#ffb040',add:true,smin:80,smax:r*4,lmin:.2,lmax:.5,szmin:3,szmax:8});
  burst(x,y,14,{col:'rgba(70,60,50,.6)',smin:20,smax:120,lmin:.6,lmax:1.4,szmin:10,szmax:22,drag:2,shrink:-1});
  decal(x,y,'scorch','rgba(0,0,0,.4)',r/30);
  if(!visualOnly&&dmg>0) for(const e of [...G.foes,G.boss].filter(Boolean)){ if(e.dead) continue; const dd=Math.hypot(e.x-x,e.y-y); if(dd<r+e.r) damage(e,dmg*(1-dd/(r+e.r)*.5),Math.atan2(e.y-y,e.x-x),{kb:240,nocrit:true,col:'#ffb040'}); } }
function chainZap(from,n,dmg){ let cur=from; const used=new Set([from]); for(let k=0;k<n;k++){ let best=null,bd=200*200; for(const e of G.foes){ if(e.dead||used.has(e)) continue; const dd=d2(e,cur); if(dd<bd){bd=dd;best=e;} } if(!best) break;
  bolt(cur.x,cur.y,best.x,best.y); light(best.x,best.y,90,'#9fd8ff',.12); used.add(best); damage(best,dmg,Math.atan2(best.y-cur.y,best.x-cur.x),{kb:60,col:'#bfe6ff'}); hitstop=Math.max(hitstop,.03); cur=best; } if(n) sfx('zap',.4); }
function hurtPlayer(d,a){ const p=G.p; if(p.inv>0||p.dashing>0) return; p.hp-=d; p.inv=.7; flashRed=.35; shake(12); hitstop=Math.max(hitstop,.06); sfx('hurt',.8);
  p.vx+=Math.cos(a)*420; p.vy+=Math.sin(a)*420; burst(p.x,p.y,14,{col:'#ff6a5a',smin:80,smax:300}); G.combo=0;
  if(p.hp<=0) gameOver('쓰러졌습니다'); }
function skill(){ const p=G.p; if(p.skillT>0) return; p.skillT=p.skillCd; const E=ERAS[G.era]; const R=p.skillR, dmg=70*p.dmgM*(1+G.era*.4);
  (G.runes=G.runes||[]).push({x:p.x,y:p.y,r:R*.9,life:1.1,max:1.1,col:['#ffb060','#ffe070','#bfe0ff','#ff8050','#9fd8ff'][G.era]}); for(let i=0;i<36;i++){ const a=i/36*TAU; part(p.x+Math.cos(a)*R*.9,p.y+Math.sin(a)*R*.9,{vx:-Math.cos(a)*rnd(60,200),vy:-Math.sin(a)*rnd(60,200)-60,life:.7,max:.7,size:rnd(2,5),col:['#ffb060','#ffe070','#bfe0ff','#ff8050','#9fd8ff'][G.era],add:true,drag:2}); }
  sfx('skill',1); shake(22); hitstop=.12; slowmo=.35; flashWhite=.25; txt(p.x,p.y-40,E.skill,'#fff2b0',true);
  if(G.era===0){ ring(p.x,p.y,10,R,.45,'rgba(200,160,90,',22,dmg); for(let i=0;i<40;i++){ const a=i/40*TAU; part(p.x+Math.cos(a)*R*.3,p.y+Math.sin(a)*R*.3,{vx:Math.cos(a)*rnd(300,600),vy:Math.sin(a)*rnd(300,600)-100,g:700,life:.8,max:.8,size:rnd(4,9),col:'#8a6a44',shape:'r',vr:rnd(-12,12),drag:1.6,shrink:0,stay:1}); } }
  else if(G.era===1){ for(let i=0;i<26;i++) setTimeout(()=>{ if(!G) return; const a=rnd(0,TAU), r=rnd(0,R); const x=p.x+Math.cos(a)*r, y=p.y+Math.sin(a)*r; G.bul.push({x:x-120,y:y-360,vx:240,vy:720,life:.5,dmg:dmg*.45,pierce:3,size:6,kind:'sunarrow',col:'#fff0a0',glow:'#ffd040',hit:new Set(),rot:0,trail:[],sky:1,tx:x,ty:y}); },i*25); ring(p.x,p.y,10,R,.4,'rgba(255,220,120,',6); }
  else if(G.era===2){ const tg=G.foes.filter(e=>!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<R*1.6).slice(0,12); if(G.boss) tg.push(G.boss);
    tg.forEach((e,i)=>setTimeout(()=>{ if(!G||e.dead) return; G.bolts.push({pts:[[e.x+rnd(-20,20),e.y-500],[e.x+rnd(-30,30),e.y-300],[e.x+rnd(-30,30),e.y-150],[e.x,e.y]],life:.25,max:.25,col:'#e6f4ff',w:5}); light(e.x,e.y,220,'#cfe8ff',.2); ring(e.x,e.y,4,70,.25,'rgba(200,230,255,',6); damage(e,dmg,-Math.PI/2,{kb:80,col:'#cfe8ff'}); sfx('zap',.6); hitstop=Math.max(hitstop,.05); },i*60)); }
  else if(G.era===3){ for(let i=0;i<10;i++) setTimeout(()=>{ if(!G) return; const a=rnd(0,TAU), r=rnd(40,R*1.2); const x=p.x+Math.cos(a)*r, y=p.y+Math.sin(a)*r; G.rings.push({x,y,r0:0,r1:60,life:.45,max:.45,col:'rgba(255,80,60,',w:3,dmg:0,hit:new Set(),warn:1}); setTimeout(()=>{ if(G) explode(x,y,110,dmg*.9); },450); },i*110); }
  else { ring(p.x,p.y,10,R*1.2,.5,'rgba(140,210,255,',10,dmg*.6); for(let i=0;i<4;i++) setTimeout(()=>{ if(!G) return; chainZap(G.p,8,dmg*.5); },i*120); light(p.x,p.y,R*2,'#9fd8ff',.5); } }
function dash(){ const p=G.p; if(p.dashT>0) return; p.dashT=p.dashCd; p.dashing=.18; p.inv=Math.max(p.inv,.25); let ax=0,ay=0; const k=input.keys;
  if(k.KeyW||k.ArrowUp) ay-=1; if(k.KeyS||k.ArrowDown) ay+=1; if(k.KeyA||k.ArrowLeft) ax-=1; if(k.KeyD||k.ArrowRight) ax+=1; if(input.stick.on){ ax=input.stick.x; ay=input.stick.y; }
  if(!ax&&!ay){ ax=Math.cos(p.ang); ay=Math.sin(p.ang); } const l=Math.hypot(ax,ay)||1; p.vx=ax/l*1100; p.vy=ay/l*1100; sfx('dash',.7);
  for(let i=0;i<10;i++) part(p.x,p.y,{vx:-ax/l*rnd(40,140)+rnd(-40,40),vy:-ay/l*rnd(40,140)+rnd(-40,40),life:.4,max:.4,size:rnd(4,9),col:'rgba(220,210,190,.6)',drag:3,shrink:-1}); }

// ---------------- 갱신 ----------------
function update(dt){ G.time+=dt; const p=G.p, E=ERAS[G.era];
  if(G.eraBanner>0) G.eraBanner-=dt; if(G.msg){ G.msg.life-=dt; if(G.msg.life<=0) G.msg=null; }
  // 웨이브
  if(!G.boss&&!G.bossDone){ if(G.spawnLeft<=0&&G.foes.length===0){ G.waveT+=dt; if(G.waveT>(G.wave===0?1.2:2)){ G.waveT=0; if(G.wave<maxWaves()) startWave(); else if(RAID&&!RAID.boss){ G.bossDone=true; raidEnd(true); return; } else spawnBoss(); G.base.hp=Math.min(G.base.max,G.base.hp+G.base.max*.15); } }
    else if(G.spawnLeft>0){ G.spawnT-=dt; if(G.spawnT<=0){ const grp=Math.min(G.spawnLeft,ri(1,3+G.wave)); const pt=edgePoint(); for(let i=0;i<grp;i++){ const t=pick(E.foes); spawnFoe(t,pt.x+rnd(-40,40),pt.y+rnd(-40,40),Math.random()<.03+G.wave*.008); } G.spawnLeft-=grp; G.spawnT=rnd(.5,1.3)/(1+G.wave*.15); } } }
  // 플레이어 이동
  let ax=0,ay=0; const k=input.keys; if(k.KeyW||k.ArrowUp) ay-=1; if(k.KeyS||k.ArrowDown) ay+=1; if(k.KeyA||k.ArrowLeft) ax-=1; if(k.KeyD||k.ArrowRight) ax+=1;
  if(input.stick.on){ ax=input.stick.x; ay=input.stick.y; } const al=Math.hypot(ax,ay); const spd=230*p.spdM;
  if(p.dashing>0){ p.dashing-=dt; if(Math.random()<.8) part(p.x,p.y,{life:.25,max:.25,size:p.r,col:'rgba(255,240,200,.35)',shrink:1,ghost:p.ang}); }
  else { const tx=al?ax/Math.max(1,al)*spd:0, ty=al?ay/Math.max(1,al)*spd:0; p.vx=lerp(p.vx,tx,clamp(dt*14,0,1)); p.vy=lerp(p.vy,ty,clamp(dt*14,0,1)); }
  p.x=clamp(p.x+p.vx*dt,20,WORLD.w-20); p.y=clamp(p.y+p.vy*dt,20,WORLD.h-20); collideObst(p);
  if(al>.1){ p.walk+=dt*12; if(Math.random()<dt*8) part(p.x,p.y+p.r*.6,{vx:rnd(-20,20),vy:rnd(-30,-5),life:.45,max:.45,size:rnd(3,6),col:'rgba(160,140,110,.4)',drag:2,shrink:-1}); }
  // 조준
  if(isTouch||input.fireAuto){ let best=null,bd=520*520; for(const e of G.foes){ if(e.dead||e.spawnT>0) continue; const dd=d2(e,p); if(dd<bd){bd=dd;best=e;} } if(G.boss&&d2(G.boss,p)<640*640&&(!best||G.boss)) best=best&&d2(best,p)<180*180?best:G.boss;
    if(best){ const ta=Math.atan2(best.y-p.y,best.x-p.x); p.ang=angLerp(p.ang,ta,dt*18); } else if(al>.1) p.ang=angLerp(p.ang,Math.atan2(ay,ax),dt*10); }
  else { const wx=cam.x+input.mx/cam.zoom, wy=cam.y+input.my/cam.zoom; p.ang=Math.atan2(wy-p.y,wx-p.x); }
  p.fireT-=dt; const wantFire=(isTouch||input.fireAuto)?nearestFoeDist()<560:input.down; if(wantFire&&p.fireT<=0&&p.dashing<=0){ fire(); p.fireT=1/(E.wpn.rate*p.rateM); }
  p.recoil=lerp(p.recoil,0,clamp(dt*14,0,1)); p.inv-=dt; p.dashT-=dt; p.skillT-=dt; if(p.regen) p.hp=Math.min(p.maxHp,p.hp+p.regen*dt);
  if(G.comboT>0){ G.comboT-=dt; if(G.comboT<=0) G.combo=0; }
  // 수호 돌
  if(p.orbs){ G.orbA+=dt*3.2; for(let i=0;i<p.orbs;i++){ const a=G.orbA+i/p.orbs*TAU; const ox=p.x+Math.cos(a)*62, oy=p.y+Math.sin(a)*62;
    if(Math.random()<dt*20) part(ox,oy,{life:.2,max:.2,size:5,col:'rgba(255,220,160,.5)',add:true});
    for(const e of [...G.foes,G.boss].filter(Boolean)){ if(e.dead) continue; if(Math.hypot(e.x-ox,e.y-oy)<e.r+10&&!(e.orbHit>G.time)){ e.orbHit=G.time+.35; damage(e,14*p.dmgM,a+Math.PI/2,{kb:120,nocrit:true}); } } } }
  // 출격 병사(본편 출격 슬롯) — 깃발 둘레에서 가까운 적을 자동 사격
  if(G.allies) for(const a of G.allies){ a.cd-=dt; a.recoil=lerp(a.recoil,0,clamp(dt*12,0,1)); let best=null,bd=480*480; for(const e of G.boss?[...G.foes,G.boss]:G.foes){ if(e.dead||e.spawnT>0) continue; const dd=d2(e,a); if(dd<bd){bd=dd;best=e;} }
    if(best){ a.ang=angLerp(a.ang,Math.atan2(best.y-a.y,best.x-a.x),dt*10); if(a.cd<=0){ a.cd=a.rate; const Wp=E.wpn, sp=Wp.spd*.9, an=a.ang+rnd(-.05,.05), mx=a.x+Math.cos(a.ang)*20, my=a.y+Math.sin(a.ang)*20;
      G.bul.push({x:mx,y:my,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp,life:Wp.life,dmg:a.dmg,pierce:0,size:Math.max(3,Wp.size-1),kind:Wp.kind,col:Wp.col,glow:Wp.glow,hit:new Set(),rot:0,trail:[],ally:1});
      a.recoil=4; light(mx,my,50,Wp.glow,.05); cone(mx,my,a.ang,3,{col:Wp.glow,add:true,smin:150,smax:300,w:.25,szmin:1.5,szmax:3}); if(Math.random()<.25) sfx(Wp.sfx,.25); } } }
  // 총알
  for(const b of G.bul){ b.life-=dt; b.trail.push([b.x,b.y]); if(b.trail.length>(b.kind==='tracer'?6:4)) b.trail.shift(); b.x+=b.vx*dt; b.y+=b.vy*dt; b.rot+=dt*14;
    if(b.sky){ if(b.y>=b.ty){ b.life=0; explodeSmall(b.x,b.y,b.dmg); } continue; }
    if(b.kind==='stone') b.vx*=1-dt*.6, b.vy*=1-dt*.6;
    for(const o of G.obst){ if(o.solid&&Math.hypot(b.x-o.x,b.y-o.y)<o.r*o.s){ b.life=0; burst(b.x,b.y,5,{col:'#ddd',smin:60,smax:200,lmin:.1,lmax:.3}); break; } }
    if(b.life<=0) continue;
    const targets=G.boss?[...G.foes,G.boss]:G.foes;
    for(const e of targets){ if(e.dead||b.hit.has(e)||e.spawnT>0) continue; const rr=e.r+b.size; if(d2(b,e)<rr*rr){ b.hit.add(e); const a=Math.atan2(b.vy,b.vx); damage(e,b.dmg,a,{pierceArmor:b.kind==='ball'});
      if(G.p.boom) explodeSmall(b.x,b.y,b.dmg*.35*G.p.boom,40+G.p.boom*14); if(G.p.chain) chainZap(e,G.p.chain,b.dmg*.5);
      if(b.pierce--<=0){ b.life=0; break; } } } }
  G.bul=G.bul.filter(b=>b.life>0&&b.x>-50&&b.y>-50&&b.x<WORLD.w+50&&b.y<WORLD.h+50);
  // 적
  for(const e of G.foes){ if(e.dead) continue; updFoe(e,dt); }
  G.foes=G.foes.filter(e=>!e.dead);
  if(G.boss) updBoss(G.boss,dt);
  // 적 총알
  for(const b of G.ebul){ b.life-=dt; b.x+=b.vx*dt; b.y+=b.vy*dt; b.rot+=dt*8; if(b.big&&Math.random()<dt*30) part(b.x,b.y,{life:.4,max:.4,size:6,col:'rgba(80,70,60,.4)',drag:2,shrink:-1});
    if(d2(b,p)<(p.r+b.r)*(p.r+b.r)){ b.life=0; hurtPlayer(b.dmg,Math.atan2(b.vy,b.vx)); if(b.big) explode(b.x,b.y,60,0,true); }
    else if(d2(b,G.base)<(G.base.r+b.r)**2){ b.life=0; hitBase(b.dmg*.6); } }
  G.ebul=G.ebul.filter(b=>b.life>0);
  // 보석·동전
  for(const g of G.gems){ g.vx*=1-dt*4; g.vy*=1-dt*4; g.x+=g.vx*dt; g.y+=g.vy*dt; const dd=Math.hypot(p.x-g.x,p.y-g.y); const mr=G.magnetAll?9999:p.magnet;
    if(dd<mr){ const a=Math.atan2(p.y-g.y,p.x-g.x), s=lerp(380,900,1-dd/mr); g.x+=Math.cos(a)*s*dt; g.y+=Math.sin(a)*s*dt; }
    if(dd<p.r+10){ g.got=1; if(g.coin){ G.coins+=1+save.meta.luck; sfx('coin',.4); } else if(g.heart){ p.hp=Math.min(p.maxHp,p.hp+40); txt(p.x,p.y-30,'+40','#7dff8a',true); sfx('lvl',.4); } else if(g.magnetOrb){ G.magnetAll=3; sfx('pick'); } else { p.xp+=g.v; sfx('pick',.25); } } }
  G.gems=G.gems.filter(g=>!g.got); if(G.magnetAll){ G.magnetAll-=dt; if(G.magnetAll<=0) G.magnetAll=0; }
  while(p.xp>=p.need){ p.xp-=p.need; p.lvl++; p.need=Math.round(p.need*1.28+4); G.levelQueue++; }
  if(G.levelQueue>0&&scene==='play'&&!G.boss?.enter){ G.levelQueue--; openLevelUp(); }
  // 원(충격파)
  for(const r of G.rings){ r.life-=dt; if(r.dmg){ const rad=lerp(r.r0,r.r1,1-r.life/r.max); for(const e of [...G.foes,G.boss].filter(Boolean)){ if(e.dead||r.hit.has(e)) continue; const dd=Math.hypot(e.x-r.x,e.y-r.y); if(dd<rad+e.r&&dd>rad-60-e.r){ r.hit.add(e); damage(e,r.dmg,Math.atan2(e.y-r.y,e.x-r.x),{kb:420,col:'#ffe0a0'}); } } }
    if(r.enemy&&!r.hitP){ const rad=lerp(r.r0,r.r1,1-r.life/r.max); const dd=Math.hypot(p.x-r.x,p.y-r.y); if(Math.abs(dd-rad)<r.w+p.r){ r.hitP=1; hurtPlayer(r.enemy,Math.atan2(p.y-r.y,p.x-r.x)); } } }
  G.rings=G.rings.filter(r=>r.life>0);
  // 파티클 등
  for(const q of G.parts){ q.life-=dt; q.vx*=1-dt*q.drag; q.vy*=1-dt*q.drag; q.vy+=q.g*dt; q.x+=q.vx*dt; q.y+=q.vy*dt; q.rot+=q.vr*dt; if(q.stay&&q.life<=0&&Math.random()<.5) decal(q.x,q.y,q.shape==='r'?'chip':'dot',q.col,q.size/6); }
  G.parts=G.parts.filter(q=>q.life>0);
  for(const t of G.texts){ t.life-=dt; t.y+=t.vy*dt; t.vy*=1-dt*3; } G.texts=G.texts.filter(t=>t.life>0);
  for(const l of G.lights) l.life-=dt; G.lights=G.lights.filter(l=>l.life>0);
  for(const b of G.bolts) b.life-=dt; G.bolts=G.bolts.filter(b=>b.life>0);
  if(G.runes){ for(const r of G.runes) r.life-=dt; G.runes=G.runes.filter(r=>r.life>0); }
  for(const dc of G.decals) dc.a=Math.max(.15,dc.a-dt*.01);
  if(G.base.hit>0) G.base.hit-=dt;
  // 카메라
  const tx=p.x-W/cam.zoom/2+Math.cos(p.ang)*60, ty=p.y-H/cam.zoom/2+Math.sin(p.ang)*60;
  cam.x=lerp(cam.x,clamp(tx,-40,WORLD.w-W/cam.zoom+40),clamp(dt*6,0,1)); cam.y=lerp(cam.y,clamp(ty,-40,WORLD.h-H/cam.zoom+40),clamp(dt*6,0,1));
  cam.kx=lerp(cam.kx,0,clamp(dt*12,0,1)); cam.ky=lerp(cam.ky,0,clamp(dt*12,0,1)); cam.shake*=Math.pow(.0009,dt); if(cam.shake<.2) cam.shake=0;
  cam.sx=rnd(-1,1)*cam.shake; cam.sy=rnd(-1,1)*cam.shake;
  flashRed=Math.max(0,flashRed-dt); flashWhite=Math.max(0,flashWhite-dt);
  if(G.base.hp<=0) gameOver('1평 깃발이 무너졌습니다'); }
const angLerp=(a,b,t)=>{ let d=((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI; return a+d*clamp(t,0,1); };
function nearestFoeDist(){ let bd=1e9; for(const e of G.foes){ if(e.dead) continue; const dd=d2(e,G.p); if(dd<bd) bd=dd; } if(G.boss) bd=Math.min(bd,d2(G.boss,G.p)); return Math.sqrt(bd); }
function explodeSmall(x,y,dmg,r=50){ light(x,y,r*2,'#ffb050',.12); burst(x,y,10,{col:'#ffb040',add:true,smin:60,smax:r*5,lmin:.1,lmax:.3});
  for(const e of [...G.foes,G.boss].filter(Boolean)){ if(e.dead) continue; const dd=Math.hypot(e.x-x,e.y-y); if(dd<r+e.r) damage(e,dmg,Math.atan2(e.y-y,e.x-x),{kb:90,nocrit:true,col:'#ffb040'}); } }
function collideObst(o){ for(const s of G.obst){ if(!s.solid) continue; const R=s.r*s.s+o.r; const dx=o.x-s.x, dy=o.y-s.y, dd=dx*dx+dy*dy; if(dd<R*R&&dd>0){ const d=Math.sqrt(dd); o.x=s.x+dx/d*R; o.y=s.y+dy/d*R; } } }
function hitBase(d){ const b=G.base; b.hp-=d; b.hit=.2; if(Math.random()<.4) burst(b.x,b.y-20,5,{col:'#ffcf80',smin:60,smax:200}); if(b.hp<b.max*.3&&!G.baseWarn){ G.baseWarn=1; G.msg={t:'⚠ 깃발이 위험합니다!',s:'적을 깃발에서 떼어 내세요',life:2.5}; } }
function updFoe(e,dt){ const p=G.p; if(e.spawnT>0){ e.spawnT-=dt; if(Math.random()<.5) part(e.x,e.y,{life:.3,max:.3,size:rnd(6,12),col:'rgba(60,50,40,.4)',drag:2,shrink:-1}); return; }
  e.flash-=dt; e.walk+=dt*e.spd*.06;
  const tgt=e.ai==='base'?G.base:(Math.hypot(p.x-e.x,p.y-e.y)<500||e.ai!=='chase'?p:(Math.random()<.002?G.base:(e.tg||p))); e.tg=tgt;
  const dx=tgt.x-e.x, dy=tgt.y-e.y, dist=Math.hypot(dx,dy)||1; let mx=dx/dist, my=dy/dist; e.ang=Math.atan2(dy,dx);
  if(e.ai==='shoot'){ const want=e.def.q===3?380:300; if(dist<want-40){ mx=-mx; my=-my; } else if(dist<want+60){ const s=Math.sin(G.time*1.3+e.walk); mx=-my*s; my=mx*s; }
    e.shotT-=dt; if(e.shotT<=0&&dist<720){ e.shotT=e.def.shot.rate*rnd(.8,1.2); const sh=e.def.shot; const a=Math.atan2(p.y-e.y,p.x-e.x)+rnd(-.08,.08);
      e.windup=.25; setTimeout(()=>{ if(!G||e.dead) return; G.ebul.push({x:e.x+Math.cos(a)*e.r,y:e.y+Math.sin(a)*e.r,vx:Math.cos(a)*sh.spd,vy:Math.sin(a)*sh.spd,r:sh.big?9:5,dmg:e.dmg,life:3,col:sh.col,kind:sh.kind,rot:a,big:sh.big}); light(e.x,e.y,70,'#ffb070',.06); sfx('eshot',.4); if(sh.big){ shake(2); cone(e.x+Math.cos(a)*e.r,e.y+Math.sin(a)*e.r,a,8,{col:'#ffb040',add:true}); } },250); } }
  if(e.windup>0) e.windup-=dt;
  if(e.ai==='charge'){ e.stT-=dt; if(e.state===0&&e.stT<=0&&dist<420){ e.state=1; e.stT=.6; e.chA=Math.atan2(p.y-e.y,p.x-e.x); } else if(e.state===1){ mx=my=0; if(e.stT<=0){ e.state=2; e.stT=.55; } } else if(e.state===2){ mx=Math.cos(e.chA)*3.4; my=Math.sin(e.chA)*3.4; if(Math.random()<.6) part(e.x,e.y,{life:.3,max:.3,size:8,col:'rgba(160,130,90,.5)',drag:2,shrink:-1}); if(e.stT<=0){ e.state=0; e.stT=rnd(2,3.5); } } }
  if(e.ai==='swoop'){ const s=Math.sin(G.time*3+e.walk); const px=-my, py=mx; mx=mx+px*s*1.2; my=my+py*s*1.2; }
  // 무리 떨어지기
  let sx=0,sy=0; for(const o of G.foes){ if(o===e||o.dead) continue; const ox=e.x-o.x, oy=e.y-o.y, od=ox*ox+oy*oy, rr=(e.r+o.r)*1.1; if(od<rr*rr&&od>0){ const d=Math.sqrt(od); sx+=ox/d*(rr-d); sy+=oy/d*(rr-d); } }
  e.vx*=1-dt*6; e.vy*=1-dt*6; e.x+=(mx*e.spd+e.vx)*dt+sx*dt*8; e.y+=(my*e.spd+e.vy)*dt+sy*dt*8; e.x=clamp(e.x,10,WORLD.w-10); e.y=clamp(e.y,10,WORLD.h-10); if(e.def.q!==4) collideObst(e);
  // 접촉 피해
  if(Math.hypot(p.x-e.x,p.y-e.y)<p.r+e.r) hurtPlayer(e.dmg,Math.atan2(p.y-e.y,p.x-e.x));
  if(Math.hypot(G.base.x-e.x,G.base.y-e.y)<G.base.r+e.r){ e.atkT=(e.atkT||0)-dt; if(e.atkT<=0){ e.atkT=.8; hitBase(e.dmg*.6); e.vx-=mx*200; e.vy-=my*200; } } }
function updBoss(b,dt){ const p=G.p; b.flash-=dt; b.walk+=dt*2; if(b.enter>0){ b.enter-=dt; const a=Math.atan2(p.y-b.y,p.x-b.x); b.x+=Math.cos(a)*b.spd*dt; b.y+=Math.sin(a)*b.spd*dt; return; }
  const hpR=b.hp/b.max; const ph=hpR<.35?2:hpR<.7?1:0; if(ph>b.phase){ b.phase=ph; b.patT=1; ring(b.x,b.y,10,300,.5,'rgba(255,80,60,',10); sfx('boss',.8); shake(14); G.msg={t:'보스가 격노했다!',s:'공격이 빨라집니다',life:1.8}; }
  const a=Math.atan2(p.y-b.y,p.x-b.x); b.ang=a; const dist=Math.hypot(p.x-b.x,p.y-b.y);
  b.vx*=1-dt*4; b.vy*=1-dt*4;
  if(!b.charging){ const keep=b.t==='fortress'?0:b.t==='airship'?340:120; const s=dist>keep?1:-.6; b.x+=Math.cos(a)*b.spd*s*dt+b.vx*dt; b.y+=Math.sin(a)*b.spd*s*dt+b.vy*dt; }
  else { b.chT-=dt; b.x+=Math.cos(b.chA)*b.spd*7*dt; b.y+=Math.sin(b.chA)*b.spd*7*dt; if(Math.random()<.8) part(b.x,b.y+b.r*.5,{life:.5,max:.5,size:rnd(10,18),col:'rgba(150,130,100,.5)',drag:2,shrink:-1}); if(b.chT<=0){ b.charging=0; shake(10); ring(b.x,b.y,10,200,.4,'rgba(255,200,140,',10); G.rings[G.rings.length-1].enemy=b.dmg; } }
  b.x=clamp(b.x,40,WORLD.w-40); b.y=clamp(b.y,40,WORLD.h-40);
  if(dist<p.r+b.r) hurtPlayer(b.dmg,a);
  b.patT-=dt*(1+b.phase*.35); if(b.patT>0) return; const sp=b.phase;
  const radial=(n,spd,off=0,col='#ff7050',r=7,kind='orb')=>{ for(let i=0;i<n;i++){ const aa=i/n*TAU+off; G.ebul.push({x:b.x,y:b.y,vx:Math.cos(aa)*spd,vy:Math.sin(aa)*spd,r,dmg:14,life:4,col,kind,rot:aa}); } light(b.x,b.y,260,'#ff7050',.2); sfx('eshot',.8); };
  const aimed=(n,spr,spd,col='#ffd060')=>{ for(let i=0;i<n;i++){ const aa=a+(i-(n-1)/2)*spr; G.ebul.push({x:b.x+Math.cos(aa)*b.r,y:b.y+Math.sin(aa)*b.r,vx:Math.cos(aa)*spd,vy:Math.sin(aa)*spd,r:6,dmg:12,life:4,col,kind:'orb',rot:aa}); } sfx('eshot',.7); };
  const telegraphCharge=()=>{ b.chA=a; b.patT=99; G.rings.push({x:b.x,y:b.y,r0:b.r,r1:b.r+20,life:.7,max:.7,col:'rgba(255,60,40,',w:4,dmg:0,hit:new Set(),line:{a,len:dist+200}}); setTimeout(()=>{ if(!G||!G.boss) return; b.charging=1; b.chT=.55; b.patT=1.6; sfx('dash',1); },700); };
  const stomp=()=>{ ring(b.x,b.y,b.r,420,.9,'rgba(255,170,90,',12); G.rings[G.rings.length-1].enemy=18; shake(16); sfx('boom',.8); };
  const summon=(type,n)=>{ for(let i=0;i<n;i++){ const aa=rnd(0,TAU); spawnFoe(type,b.x+Math.cos(aa)*b.r*1.6,b.y+Math.sin(aa)*b.r*1.6,false); } };
  const pat=b.pat++%4;
  switch(b.t){
   case 'mammoth': if(pat===0) telegraphCharge(); else if(pat===1){ stomp(); b.patT=1.8; } else if(pat===2){ radial(10+sp*4,260,rnd(0,1),'#d8cdb8',8,'rock'); b.patT=1.5; } else { summon('wolf',3+sp*2); b.patT=1.8; } break;
   case 'general': if(pat===0){ aimed(5+sp*2,.14,520,'#ffe0a0'); b.patT=.9; } else if(pat===1) telegraphCharge(); else if(pat===2){ for(let k=0;k<3+sp;k++) setTimeout(()=>{ if(G&&G.boss) radial(14,300,k*.2,'#ffe0a0',6,'arrow'); },k*200); b.patT=1.8; } else { summon('archer',2+sp); summon('spear',2); b.patT=2; } break;
   case 'blackknight': if(pat===0){ b.chA=a; for(let k=0;k<3;k++) setTimeout(()=>{ if(!G||!G.boss) return; const aa=Math.atan2(G.p.y-b.y,G.p.x-b.x); b.vx+=Math.cos(aa)*900; b.vy+=Math.sin(aa)*900; cone(b.x,b.y,aa,16,{col:'#b0a0ff',add:true,smin:200,smax:600,w:.8}); sfx('dash',.8); setTimeout(()=>{ if(G&&G.boss) ring(b.x,b.y,b.r,b.r+110,.25,'rgba(160,120,255,',10); if(G&&G.boss) G.rings[G.rings.length-1].enemy=16; },180); },k*420); b.patT=2; }
    else if(pat===1){ radial(18+sp*6,240,G.time,'#b090ff',7,'orb'); b.patT=1.2; } else if(pat===2){ summon('ghoul',4+sp*2); b.patT=1.6; } else { for(let k=0;k<8;k++) setTimeout(()=>{ if(G&&G.boss) aimed(3,.25,480,'#c8b0ff'); },k*120); b.patT=2; } break;
   case 'fortress': if(pat===0){ for(let k=0;k<20+sp*10;k++) setTimeout(()=>{ if(G&&G.boss) radial(3,260,k*.31,'#ffb040',7,'ball'); },k*70); b.patT=2.6; } else if(pat===1){ for(let k=0;k<5+sp*2;k++){ const x=p.x+rnd(-160,160), y=p.y+rnd(-160,160); G.rings.push({x,y,r0:0,r1:70,life:.8,max:.8,col:'rgba(255,60,40,',w:3,dmg:0,hit:new Set(),warn:1}); setTimeout(()=>{ if(!G) return; explode(x,y,80,0,true); if(Math.hypot(G.p.x-x,G.p.y-y)<80+G.p.r) hurtPlayer(18,Math.atan2(G.p.y-y,G.p.x-x)); },800); } b.patT=1.8; } else if(pat===2){ summon('musket',3+sp); b.patT=1.5; } else { aimed(7,.1,560,'#ffd060'); b.patT=1.2; } break;
   case 'airship': if(pat===0){ for(let k=0;k<6+sp*3;k++) setTimeout(()=>{ if(!G||!G.boss) return; const x=b.x+rnd(-120,120), y=b.y+rnd(40,260); G.rings.push({x,y,r0:0,r1:60,life:.6,max:.6,col:'rgba(255,60,40,',w:3,dmg:0,hit:new Set(),warn:1}); setTimeout(()=>{ if(!G) return; explode(x,y,70,0,true); if(Math.hypot(G.p.x-x,G.p.y-y)<70+G.p.r) hurtPlayer(16,0); },600); },k*150); b.patT=2.2; }
    else if(pat===1){ for(let k=0;k<30;k++) setTimeout(()=>{ if(G&&G.boss) radial(2,300,k*.25+G.time,'#9fd8ff',6,'tracer'); },k*60); b.patT=2.4; } else if(pat===2){ summon('drone',5+sp*2); b.patT=1.5; } else { for(let k=0;k<4;k++) setTimeout(()=>{ if(G&&G.boss){ G.bolts.push({pts:[[b.x,b.y],[lerp(b.x,G.p.x,.5)+rnd(-40,40),lerp(b.y,G.p.y,.5)+rnd(-40,40)],[G.p.x+rnd(-30,30),G.p.y+rnd(-30,30)]],life:.2,max:.2,col:'#9fd8ff',w:4}); if(Math.random()<.5) hurtPlayer(10,0); sfx('zap',.6); } },k*300); b.patT=1.8; } break;
  } }

// ---------------- 그리기 ----------------
function draw(){ ctx.setTransform(DPR,0,0,DPR,0,0); ctx.fillStyle='#0b0f14'; ctx.fillRect(0,0,W,H); if(!G){ return; }
  const E=ERAS[G.era];
  ctx.save(); ctx.scale(cam.zoom,cam.zoom); ctx.translate(-Math.round(cam.x+cam.sx+cam.kx),-Math.round(cam.y+cam.sy+cam.ky));
  ctx.imageSmoothingEnabled=true; ctx.drawImage(groundCv,0,0,WORLD.w,WORLD.h);
  // 흔적
  for(const dc of G.decals){ ctx.globalAlpha=dc.a; ctx.fillStyle=dc.col; if(dc.k==='scorch'){ const gr=ctx.createRadialGradient(dc.x,dc.y,0,dc.x,dc.y,26*dc.s); gr.addColorStop(0,dc.col); gr.addColorStop(1,'rgba(0,0,0,0)'); ctx.fillStyle=gr; ctx.beginPath(); ctx.arc(dc.x,dc.y,26*dc.s,0,TAU); ctx.fill(); }
    else if(dc.k==='chip'){ ctx.save(); ctx.translate(dc.x,dc.y); ctx.rotate(dc.rot); ctx.fillRect(-3*dc.s,-2*dc.s,6*dc.s,4*dc.s); ctx.restore(); } else { ctx.beginPath(); ctx.arc(dc.x,dc.y,2*dc.s,0,TAU); ctx.fill(); } }
  ctx.globalAlpha=1;
  // 경고 표시(원·돌진선)
  for(const r of G.rings){ if(!r.warn&&!r.line) continue; const t=1-r.life/r.max; ctx.strokeStyle=r.col+(.4+.5*Math.sin(t*30))+')'; ctx.fillStyle=r.col+(.12+t*.25)+')';
    if(r.line){ ctx.save(); ctx.translate(r.x,r.y); ctx.rotate(r.line.a); ctx.fillRect(0,-G.boss?.r||-30,r.line.len,(G.boss?.r||30)*2); ctx.restore(); } else { ctx.beginPath(); ctx.arc(r.x,r.y,r.r1,0,TAU); ctx.fill(); ctx.lineWidth=3; ctx.stroke(); ctx.beginPath(); ctx.arc(r.x,r.y,r.r1*t,0,TAU); ctx.fill(); } }
  // 마법진(필살기 시전): 회전하는 이중 원·룬 문자·빛기둥
  for(const rn of (G.runes||[])){ const t=1-rn.life/rn.max, al=Math.min(1,rn.life*2)*(t<.15?t/.15:1); ctx.save(); ctx.translate(rn.x,rn.y); ctx.scale(1,.55); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=al;
    ctx.strokeStyle=rn.col; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(0,0,rn.r,0,TAU); ctx.stroke(); ctx.lineWidth=2; ctx.beginPath(); ctx.arc(0,0,rn.r*.78,0,TAU); ctx.stroke();
    ctx.rotate(G.time*1.6); ctx.beginPath(); for(let i=0;i<6;i++){ const a=i/6*TAU, b=(i+2)/6*TAU; ctx.moveTo(Math.cos(a)*rn.r*.78,Math.sin(a)*rn.r*.78); ctx.lineTo(Math.cos(b)*rn.r*.78,Math.sin(b)*rn.r*.78); } ctx.stroke();
    ctx.fillStyle=rn.col; ctx.font=`${Math.round(rn.r*.12)}px serif`; for(let i=0;i<12;i++){ const a=i/12*TAU; ctx.save(); ctx.rotate(a); ctx.fillText('ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'[i],-6,-rn.r*.86); ctx.restore(); }
    ctx.restore(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=al*.5; const g=ctx.createLinearGradient(rn.x,rn.y-260,rn.x,rn.y); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,rn.col); ctx.fillStyle=g; ctx.fillRect(rn.x-30*(1-t),rn.y-260,60*(1-t),260); ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over'; }
  // 보석
  for(const g of G.gems){ const bob=Math.sin(G.time*6+g.x)*2; if(g.coin){ ctx.fillStyle='#ffcf3a'; ctx.beginPath(); ctx.ellipse(g.x,g.y+bob,6*Math.abs(Math.sin(G.time*5+g.y)),6,0,0,TAU); ctx.fill(); }
    else if(g.heart){ ctx.fillStyle='#ff5a6a'; ctx.font='20px sans-serif'; ctx.fillText('❤',g.x-9,g.y+bob+7); } else if(g.magnetOrb){ ctx.fillStyle='#7ad0ff'; ctx.beginPath(); ctx.arc(g.x,g.y+bob,8,0,TAU); ctx.fill(); }
    else { const c=g.v>=8?'#d07aff':g.v>=4?'#5affb0':'#5ac8ff'; ctx.fillStyle=c; ctx.save(); ctx.translate(g.x,g.y+bob); ctx.rotate(G.time*2); ctx.beginPath(); ctx.moveTo(0,-6); ctx.lineTo(5,0); ctx.lineTo(0,6); ctx.lineTo(-5,0); ctx.closePath(); ctx.fill(); ctx.restore(); } }
  // 장애물·인물(깊이 정렬)
  const actors=[...G.obst.map(o=>({y:o.y,f:()=>drawObst(o,E)})),{y:G.base.y,f:drawBase},...(G.allies||[]).map(a=>({y:a.y,f:()=>drawAlly(a)})),{y:G.p.y,f:drawPlayer},...G.foes.map(e=>({y:e.y,f:()=>drawFoe(e)}))]; if(G.boss) actors.push({y:G.boss.y,f:()=>drawBoss(G.boss)});
  actors.sort((a,b)=>a.y-b.y); for(const a of actors) a.f();
  // 수호 돌
  const p=G.p; for(let i=0;i<p.orbs;i++){ const a=G.orbA+i/p.orbs*TAU; const ox=p.x+Math.cos(a)*62, oy=p.y+Math.sin(a)*62; ctx.fillStyle='#d8c8a8'; ctx.beginPath(); ctx.arc(ox,oy,9,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(255,230,170,.6)'; ctx.lineWidth=2; ctx.stroke(); }
  // 총알
  ctx.globalCompositeOperation='lighter';
  for(const b of G.bul){ if(b.trail.length>1){ ctx.strokeStyle=b.glow; ctx.lineCap='round'; for(let i=1;i<b.trail.length;i++){ ctx.globalAlpha=i/b.trail.length*.5; ctx.lineWidth=b.size*(i/b.trail.length)*1.4; ctx.beginPath(); ctx.moveTo(b.trail[i-1][0],b.trail[i-1][1]); ctx.lineTo(b.trail[i][0],b.trail[i][1]); ctx.stroke(); } ctx.globalAlpha=1; }
    glow(b.x,b.y,b.size*3.2,b.glow,.5); }
  ctx.globalCompositeOperation='source-over';
  for(const b of G.bul){ ctx.save(); ctx.translate(b.x,b.y); const a=Math.atan2(b.vy,b.vx); ctx.rotate(a); ctx.fillStyle=b.col;
    if(b.kind==='arrow'||b.kind==='bolt'||b.kind==='sunarrow'){ ctx.fillRect(-12,-1.2,20,2.4); ctx.beginPath(); ctx.moveTo(10,-4); ctx.lineTo(16,0); ctx.lineTo(10,4); ctx.fill(); ctx.fillStyle='#c84'; ctx.fillRect(-14,-3,4,6); }
    else if(b.kind==='tracer'){ ctx.fillRect(-10,-1.5,16,3); } else if(b.kind==='stone'){ ctx.rotate(b.rot); ctx.beginPath(); ctx.ellipse(0,0,b.size,b.size*.8,0,0,TAU); ctx.fill(); } else { ctx.beginPath(); ctx.arc(0,0,b.size,0,TAU); ctx.fill(); }
    ctx.restore(); }
  // 적 총알
  for(const b of G.ebul){ ctx.globalCompositeOperation='lighter'; glow(b.x,b.y,b.r*3,b.col==='#222'?'#ff8040':b.col,.55); ctx.globalCompositeOperation='source-over';
    ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.rot); ctx.fillStyle=b.kind==='cannon'?'#1a1a1a':'#fff'; ctx.strokeStyle=b.col; ctx.lineWidth=2.5;
    if(b.kind==='arrow'){ ctx.fillStyle=b.col; ctx.fillRect(-9,-1,16,2); ctx.beginPath(); ctx.moveTo(7,-3); ctx.lineTo(12,0); ctx.lineTo(7,3); ctx.fill(); } else { ctx.beginPath(); ctx.arc(0,0,b.r,0,TAU); ctx.fill(); ctx.stroke(); } ctx.restore(); }
  // 충격파 원
  for(const r of G.rings){ if(r.warn||r.line) continue; const t=1-r.life/r.max; const rad=lerp(r.r0,r.r1,easeOut(t)); ctx.strokeStyle=r.col+(1-t)+')'; ctx.lineWidth=r.w*(1-t)+1; ctx.beginPath(); ctx.arc(r.x,r.y,rad,0,TAU); ctx.stroke();
    if(r.dmg||r.enemy){ ctx.fillStyle=r.col+(1-t)*.12+')'; ctx.fill(); } }
  // 파티클
  for(const q of G.parts){ const t=q.life/q.max; const s=q.shrink>0?q.size*t:q.shrink<0?q.size*(1+(1-t)*1.5):q.size; ctx.globalAlpha=Math.min(1,t*1.5); if(q.add) ctx.globalCompositeOperation='lighter'; ctx.fillStyle=q.col;
    if(q.ghost!=null){ ctx.globalAlpha=t*.35; ctx.beginPath(); ctx.arc(q.x,q.y,s,0,TAU); ctx.fill(); } else if(q.shape==='r'){ ctx.save(); ctx.translate(q.x,q.y); ctx.rotate(q.rot); ctx.fillRect(-s/2,-s/3,s,s*.66); ctx.restore(); } else { ctx.beginPath(); ctx.arc(q.x,q.y,Math.max(.5,s),0,TAU); ctx.fill(); }
    ctx.globalCompositeOperation='source-over'; } ctx.globalAlpha=1;
  // 번개
  ctx.globalCompositeOperation='lighter'; for(const b of G.bolts){ const t=b.life/b.max; for(const [w,al] of [[(b.w||3)*3,.25],[b.w||3,.9]]){ ctx.strokeStyle=b.col; ctx.globalAlpha=al*t; ctx.lineWidth=w; ctx.beginPath(); b.pts.forEach((pt,i)=>i?ctx.lineTo(pt[0]+rnd(-3,3),pt[1]+rnd(-3,3)):ctx.moveTo(pt[0],pt[1])); ctx.stroke(); } } ctx.globalAlpha=1; ctx.globalCompositeOperation='source-over';
  // 피해 숫자
  for(const t of G.texts){ const k=t.life/t.max; const sc=t.big?1+(1-k)*.2+(k>.8?(k-.8)*3:0):1; ctx.globalAlpha=Math.min(1,k*2); ctx.font=`900 ${Math.round((t.big?22:15)*sc)}px "Black Han Sans","Jua",sans-serif`; ctx.lineWidth=4; ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.strokeText(t.s,t.x-10,t.y); ctx.fillStyle=t.col; ctx.fillText(t.s,t.x-10,t.y); } ctx.globalAlpha=1;
  ctx.restore();
  drawLighting(E); drawHUD(E); }
const easeOut=t=>1-Math.pow(1-t,3);
function shadeC(hex,amt){ if(!/^#([0-9a-f]{6})$/i.test(hex)) return hex; const n=parseInt(hex.slice(1),16); const f=v=>clamp(v+amt,0,255); return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`; }
function glow(x,y,r,col,a){ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,col); g.addColorStop(1,'rgba(0,0,0,0)'); ctx.globalAlpha=a; ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); ctx.globalAlpha=1; }
function shadow(x,y,rx,ry){ ctx.fillStyle='rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,TAU); ctx.fill(); }
function drawObst(o,E){ const s=o.s; ctx.save(); ctx.translate(o.x,o.y);
  if(o.k==='tree'||o.k==='palm'){ shadow(8,6,o.r*s*1.2,o.r*s*.6); ctx.fillStyle='#5a3a22'; ctx.fillRect(-4*s,-10*s,8*s,18*s);
    const cols=o.k==='palm'?['#4a7a2a','#5f9a36']:[ '#2e5a26','#3f7430','#4f8a3a']; cols.forEach((c,i)=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.arc(-6*s+i*5*s,-24*s-i*6*s,(o.r-i*4)*s,0,TAU); ctx.fill(); }); }
  else if(o.k==='rock'){ shadow(4,6,o.r*s,o.r*s*.5); ctx.rotate(o.rot*.2); ctx.fillStyle='#7d7a72'; ctx.beginPath(); for(let i=0;i<7;i++){ const a=i/7*TAU, rr=o.r*s*(.8+.2*Math.sin(i*2.3+o.rot)); i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr*.8):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr*.8); } ctx.fill(); ctx.fillStyle='rgba(255,255,255,.15)'; ctx.beginPath(); ctx.ellipse(-o.r*s*.3,-o.r*s*.3,o.r*s*.35,o.r*s*.2,0,0,TAU); ctx.fill(); }
  else if(o.k==='bush'){ ctx.fillStyle='#3d6b2e'; for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(Math.cos(i*1.7)*8*s,Math.sin(i*1.7)*5*s,10*s,0,TAU); ctx.fill(); } }
  else if(o.k==='pillar'){ shadow(6,6,16*s,7*s); ctx.fillStyle='#d8cfb8'; ctx.fillRect(-10*s,-46*s,20*s,50*s); ctx.fillStyle='#c0b69c'; ctx.fillRect(-14*s,-50*s,28*s,8*s); }
  else if(o.k==='ruin'){ shadow(6,6,26*s,10*s); ctx.fillStyle='#8a8478'; ctx.fillRect(-26*s,-26*s,22*s,30*s); ctx.fillRect(2*s,-14*s,24*s,18*s); }
  else if(o.k==='barrel'){ shadow(4,6,14*s,6*s); ctx.fillStyle='#7a4a24'; ctx.beginPath(); ctx.ellipse(0,-8*s,13*s,16*s,0,0,TAU); ctx.fill(); ctx.strokeStyle='#3a2a1a'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(-13*s,-14*s); ctx.lineTo(13*s,-14*s); ctx.moveTo(-13*s,-2*s); ctx.lineTo(13*s,-2*s); ctx.stroke(); }
  else if(o.k==='crate'){ shadow(6,6,22*s,9*s); ctx.fillStyle='#8a6a3a'; ctx.fillRect(-18*s,-30*s,36*s,34*s); ctx.strokeStyle='#4a3a1a'; ctx.lineWidth=3; ctx.strokeRect(-18*s,-30*s,36*s,34*s); ctx.beginPath(); ctx.moveTo(-18*s,-30*s); ctx.lineTo(18*s,4*s); ctx.stroke(); }
  else if(o.k==='wire'){ ctx.strokeStyle='rgba(60,60,60,.8)'; ctx.lineWidth=1.5; for(let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(i*8-16,0,6,0,TAU); ctx.stroke(); } }
  ctx.restore(); }
function drawAlly(a){ const k=ERAS[G.era].wpn.kind; human(a.x,a.y,a.ang,{s:.85,body:'#2f6fd1',helm:G.era>=3?'cap':G.era>=1?'bronze':null,hcol:'#1d4a96',w:k==='stone'?'sling':k==='arrow'?'bow':k==='bolt'?'xbow':k==='tracer'?'mg':'gun',recoil:a.recoil,walk:0});
  ctx.fillStyle='#ffd23f'; ctx.font='bold 11px sans-serif'; ctx.textAlign='center'; ctx.fillText('Lv'+a.lv,a.x,a.y-22); }
function drawBase(){ const b=G.base; ctx.save(); ctx.translate(b.x,b.y); const sh=b.hit>0?rnd(-3,3):0;
  shadow(0,10,40,14); ctx.fillStyle='#5a4a3a'; ctx.fillRect(-26+sh,-6,52,14); ctx.fillStyle='#3a2a1a'; ctx.fillRect(-3+sh,-90,6,88);
  const wave=Math.sin(G.time*4); ctx.fillStyle=b.hit>0?'#fff':'#e0402a'; ctx.beginPath(); ctx.moveTo(3+sh,-88); ctx.quadraticCurveTo(28,-82+wave*4,50,-80+wave*6); ctx.lineTo(48,-58+wave*6); ctx.quadraticCurveTo(26,-60+wave*3,3+sh,-62); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#ffd23f'; ctx.font='bold 13px "Black Han Sans",sans-serif'; ctx.fillText('1평',14+sh,-68+wave*4);
  ctx.globalCompositeOperation='lighter'; glow(0,-30,90,'#ffb060',.18+.05*Math.sin(G.time*7)); ctx.globalCompositeOperation='source-over';
  const w=70, r=b.hp/b.max; ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(-w/2,18,w,7); ctx.fillStyle=r>.5?'#6ad35a':r>.25?'#ffc23a':'#ff4a3a'; ctx.fillRect(-w/2+1,19,(w-2)*r,5); ctx.restore(); }
function human(x,y,ang,o){ // 위에서 내려다본 사람: 다리(걷기)·몸통·팔·무기·머리
  ctx.save(); ctx.translate(x,y); const s=o.s||1, sw=Math.sin(o.walk||0)*5*s;
  shadow(0,4*s,14*s,7*s); ctx.rotate(ang);
  ctx.fillStyle=o.leg||'#3a2a20'; ctx.beginPath(); ctx.ellipse(-2*s+sw,-6*s,6*s,4*s,0,0,TAU); ctx.ellipse(-2*s-sw,6*s,6*s,4*s,0,0,TAU); ctx.fill();
  const rec=-(o.recoil||0);
  // 무기
  ctx.save(); ctx.translate(rec,0); ctx.fillStyle=o.wcol||'#5a3a20';
  if(o.w==='sling'){ ctx.strokeStyle='#c8b090'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(8*s,4*s); ctx.quadraticCurveTo(20*s,8*s,24*s,0); ctx.stroke(); }
  else if(o.w==='bow'||o.w==='xbow'){ ctx.strokeStyle=o.w==='xbow'?'#6a6a7a':'#8a5a2a'; ctx.lineWidth=3*s; ctx.beginPath(); ctx.arc(14*s,0,12*s,-1.2,1.2); ctx.stroke(); ctx.strokeStyle='#eee'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(14*s+Math.cos(-1.2)*12*s,Math.sin(-1.2)*12*s); ctx.lineTo(6*s,0); ctx.lineTo(14*s+Math.cos(1.2)*12*s,Math.sin(1.2)*12*s); ctx.stroke(); if(o.w==='xbow'){ ctx.fillStyle='#4a3a2a'; ctx.fillRect(2*s,-2*s,22*s,4*s); } }
  else if(o.w==='gun'||o.w==='mg'){ ctx.fillStyle='#2a2a2a'; ctx.fillRect(4*s,-2.5*s,(o.w==='mg'?30:26)*s,5*s); ctx.fillStyle='#6a4a2a'; ctx.fillRect(0,-3.5*s,10*s,7*s); if(o.w==='mg'){ ctx.fillStyle='#3a3a3a'; ctx.fillRect(12*s,3*s,6*s,6*s); } }
  else if(o.w==='spear'){ ctx.fillStyle='#6a4a2a'; ctx.fillRect(0,-1.5*s,34*s,3*s); ctx.fillStyle='#c8c8d0'; ctx.beginPath(); ctx.moveTo(34*s,-4*s); ctx.lineTo(44*s,0); ctx.lineTo(34*s,4*s); ctx.fill(); }
  else if(o.w==='sword'){ ctx.fillStyle='#d8dce8'; ctx.fillRect(10*s,-2*s,24*s,4*s); ctx.fillStyle='#8a6a2a'; ctx.fillRect(6*s,-6*s,4*s,12*s); }
  else if(o.w==='club'){ ctx.fillStyle='#6a4a2a'; ctx.beginPath(); ctx.moveTo(6*s,-2*s); ctx.lineTo(28*s,-5*s); ctx.lineTo(28*s,5*s); ctx.lineTo(6*s,2*s); ctx.fill(); }
  ctx.restore();
  // 몸통·어깨·팔
  ctx.fillStyle=o.body||'#7a5a3a'; ctx.beginPath(); ctx.ellipse(0,0,9*s,13*s,0,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(0,0,0,.25)'; ctx.lineWidth=1.5; ctx.stroke();
  if(o.armor){ ctx.fillStyle='rgba(220,230,255,.35)'; ctx.beginPath(); ctx.ellipse(1*s,-4*s,6*s,4*s,0,0,TAU); ctx.fill(); }
  ctx.fillStyle=o.skin||'#d8a878'; ctx.beginPath(); ctx.arc(10*s+rec,-6*s,3.5*s,0,TAU); ctx.arc(10*s+rec,6*s,3.5*s,0,TAU); ctx.fill();
  // 머리
  ctx.fillStyle=o.skin||'#d8a878'; ctx.beginPath(); ctx.arc(0,0,7*s,0,TAU); ctx.fill();
  ctx.fillStyle=o.hair||'#2a1a10'; if(o.helm==='knight'){ ctx.fillStyle='#b8c0d0'; ctx.beginPath(); ctx.arc(0,0,8*s,0,TAU); ctx.fill(); ctx.fillStyle='#222'; ctx.fillRect(3*s,-1*s,5*s,2*s); }
  else if(o.helm==='cap'){ ctx.fillStyle=o.hcol||'#2a3a6a'; ctx.beginPath(); ctx.arc(-1*s,0,7.5*s,0,TAU); ctx.fill(); ctx.fillStyle='#111'; ctx.fillRect(4*s,-5*s,3*s,10*s); }
  else if(o.helm==='bronze'){ ctx.fillStyle='#c8964a'; ctx.beginPath(); ctx.arc(-1*s,0,7.5*s,0,TAU); ctx.fill(); ctx.fillStyle='#e04030'; ctx.fillRect(-8*s,-1.5*s,10*s,3*s); }
  else if(o.helm==='steel'){ ctx.fillStyle='#5a6a4a'; ctx.beginPath(); ctx.arc(-1*s,0,8*s,0,TAU); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(-2*s,0,6*s,Math.PI*.4,Math.PI*1.6); ctx.fill(); }
  ctx.restore(); }
function beast(x,y,ang,o){ ctx.save(); ctx.translate(x,y); const s=o.s||1; shadow(0,4,o.len*s*.9,o.wid*s*.7); ctx.rotate(ang); const sw=Math.sin(o.walk||0)*4*s;
  ctx.fillStyle=o.dark||'#3a3028'; for(const [lx,ly] of [[o.len*.45,-o.wid*.55],[o.len*.45,o.wid*.55],[-o.len*.45,-o.wid*.55],[-o.len*.45,o.wid*.55]]){ ctx.beginPath(); ctx.ellipse(lx*s+(ly>0?sw:-sw),ly*s,4*s,3*s,0,0,TAU); ctx.fill(); }
  { const g=ctx.createRadialGradient(-o.len*s*.1,-o.wid*s*.2,1,0,0,o.len*s*.7); g.addColorStop(0,shadeC(o.col,40)); g.addColorStop(1,shadeC(o.col,-30)); ctx.fillStyle=g; } ctx.beginPath(); ctx.ellipse(0,0,o.len*s*.6,o.wid*s*.5,0,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(0,0,0,.3)'; ctx.lineWidth=1.5; ctx.stroke();
  if(o.len>60){ ctx.strokeStyle='rgba(0,0,0,.18)'; ctx.lineWidth=2; for(let i=0;i<9;i++){ const yy=(i/8-.5)*o.wid*s*.8; ctx.beginPath(); ctx.moveTo(-o.len*s*.45,yy); ctx.quadraticCurveTo(0,yy+6,o.len*s*.4,yy); ctx.stroke(); } ctx.fillStyle=shadeC(o.col,-20); ctx.beginPath(); ctx.ellipse(o.len*s*.5,-o.wid*s*.35,o.head*s*.6,o.head*s*.9,.4,0,TAU); ctx.ellipse(o.len*s*.5,o.wid*s*.35,o.head*s*.6,o.head*s*.9,-.4,0,TAU); ctx.fill(); }
  ctx.fillStyle=o.col;
  ctx.beginPath(); ctx.ellipse(o.len*s*.6,0,o.head*s,o.head*s*.8,0,0,TAU); ctx.fill();
  if(o.tusk){ ctx.strokeStyle='#f0e8d0'; ctx.lineWidth=3*s; ctx.beginPath(); ctx.arc(o.len*s*.75,-o.head*s*.4,o.head*s*.7,-.3,1); ctx.stroke(); ctx.beginPath(); ctx.arc(o.len*s*.75,o.head*s*.4,o.head*s*.7,-1,.3); ctx.stroke(); }
  if(o.tail){ ctx.strokeStyle=o.col; ctx.lineWidth=4*s; ctx.beginPath(); ctx.moveTo(-o.len*s*.55,0); ctx.quadraticCurveTo(-o.len*s*.8,Math.sin((o.walk||0)*1.5)*8*s,-o.len*s*.95,0); ctx.stroke(); }
  ctx.fillStyle='#ffdd55'; ctx.beginPath(); ctx.arc(o.len*s*.7,-o.head*s*.35,1.8*s,0,TAU); ctx.arc(o.len*s*.7,o.head*s*.35,1.8*s,0,TAU); ctx.fill(); ctx.restore(); }
function vehicle(x,y,ang,o){ ctx.save(); ctx.translate(x,y); const s=o.s||1; shadow(0,6,o.len*s*.7,o.wid*s*.6); ctx.rotate(ang);
  if(o.kind==='chariot'){ ctx.fillStyle='#6a4a2a'; ctx.fillRect(-12*s,-14*s,22*s,28*s); ctx.fillStyle='#3a2a1a'; ctx.fillRect(-6*s,-18*s,10*s,4*s); ctx.fillRect(-6*s,14*s,10*s,4*s); beastInline(24*s,-8*s,s); beastInline(24*s,8*s,s); }
  else if(o.kind==='cannon'){ ctx.fillStyle='#4a3a2a'; ctx.fillRect(-14*s,-12*s,24*s,24*s); ctx.fillStyle='#2a2a2a'; ctx.fillRect(0,-5*s,30*s,10*s); ctx.fillStyle='#5a4a3a'; ctx.beginPath(); ctx.arc(-4*s,-14*s,7*s,0,TAU); ctx.arc(-4*s,14*s,7*s,0,TAU); ctx.fill(); }
  else if(o.kind==='tank'){ ctx.fillStyle='#2a2e26'; ctx.fillRect(-26*s,-22*s,52*s,10*s); ctx.fillRect(-26*s,12*s,52*s,10*s); ctx.fillStyle=o.col; ctx.fillRect(-22*s,-14*s,44*s,28*s); ctx.fillStyle='#3a4232'; ctx.beginPath(); ctx.arc(0,0,11*s,0,TAU); ctx.fill(); ctx.fillRect(0,-3*s,34*s,6*s); }
  else if(o.kind==='drone'){ ctx.rotate(-ang); ctx.fillStyle='#55606a'; ctx.beginPath(); ctx.ellipse(0,0,14*s,6*s,0,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(200,220,240,.6)'; ctx.lineWidth=2; const t=G.time*30; ctx.beginPath(); ctx.moveTo(-16*s*Math.cos(t),-6*s); ctx.lineTo(16*s*Math.cos(t),-6*s); ctx.stroke(); ctx.fillStyle='#ff3030'; ctx.beginPath(); ctx.arc(0,2,2,0,TAU); ctx.fill(); }
  ctx.restore(); }
function beastInline(x,y,s){ ctx.fillStyle='#8a6a4a'; ctx.beginPath(); ctx.ellipse(x,y,10*s,4.5*s,0,0,TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x+10*s,y,4*s,3*s,0,0,TAU); ctx.fill(); }
const SKIN={ raider:{body:'#8a5a3a',w:'club',hair:'#2a1a10'}, spear:{body:'#a8502a',w:'spear',helm:'bronze'}, archer:{body:'#4a7a3a',w:'bow',hair:'#3a2a1a'}, knight:{body:'#7a8498',w:'sword',helm:'knight',armor:1}, ghoul:{body:'#4a6a5a',w:'club',skin:'#9ab0a0',hair:'#1a2a20'},
  musket:{body:'#2a3a6a',w:'gun',helm:'cap',hcol:'#1a2a5a'}, rifle:{body:'#4a5a3a',w:'gun',helm:'steel'}, runner:{body:'#6a6a5a',w:'sword',helm:'steel'} };
function drawFoe(e){ const fl=e.flash>0; const s=e.r/(e.def.r)*1; ctx.save(); if(e.spawnT>0){ ctx.globalAlpha=1-e.spawnT/.35; }
  if(e.windup>0){ ctx.globalCompositeOperation='lighter'; glow(e.x,e.y,e.r*2.2,'#ff5030',.35); ctx.globalCompositeOperation='source-over'; }
  if(e.state===1){ ctx.strokeStyle=`rgba(255,60,40,${.4+.4*Math.sin(G.time*40)})`; ctx.lineWidth=e.r*1.4; ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x+Math.cos(e.chA)*260,e.y+Math.sin(e.chA)*260); ctx.stroke(); }
  if(e.elite){ ctx.globalCompositeOperation='lighter'; glow(e.x,e.y,e.r*2.4,'#ffcf40',.3+.1*Math.sin(G.time*6)); ctx.globalCompositeOperation='source-over'; }
  const t=e.t; if(t==='wolf') beast(e.x,e.y,e.ang,{len:30,wid:14,head:7,col:fl?'#fff':e.def.col,tail:1,walk:e.walk,s});
  else if(t==='boar') beast(e.x,e.y,e.ang,{len:34,wid:24,head:10,col:fl?'#fff':e.def.col,tusk:1,walk:e.walk,s});
  else if(t==='chariot'||t==='cannon'||t==='tank'||t==='drone') vehicle(e.x,e.y,e.ang,{kind:t,len:t==='tank'?60:40,wid:t==='tank'?44:30,col:fl?'#fff':e.def.col,s});
  else { const sk=SKIN[t]||SKIN.raider; human(e.x,e.y,e.ang,Object.assign({},sk,{walk:e.walk,s,body:fl?'#fff':sk.body})); }
  ctx.restore();
  if(e.hp<e.max&&!e.dead){ const w=e.r*2; ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillRect(e.x-w/2,e.y-e.r-12,w,4); ctx.fillStyle=e.elite?'#ffcf40':'#ff5a4a'; ctx.fillRect(e.x-w/2,e.y-e.r-12,w*Math.max(0,e.hp/e.max),4); } }
function drawPlayer(){ const p=G.p, Wp=ERAS[G.era].wpn; const blink=p.inv>0&&Math.floor(G.time*20)%2===0;
  ctx.globalCompositeOperation='lighter'; glow(p.x,p.y,70,'#ffe0a0',.18); ctx.globalCompositeOperation='source-over';
  if(blink) ctx.globalAlpha=.45;
  const wmap={stone:'sling',arrow:'bow',bolt:'xbow',ball:'gun',tracer:'mg'};
  human(p.x,p.y,p.ang,{w:wmap[Wp.kind],walk:p.walk,recoil:p.recoil,body:['#7a5a3a','#c8a050','#3a5a8a','#6a2a2a','#3a4a3a'][G.era],helm:[null,'bronze','knight','cap','steel'][G.era],hcol:'#8a1a1a',skin:'#e8b888',s:1.08,armor:G.era===2});
  ctx.globalAlpha=1;
  if(p.dashT>0){ ctx.strokeStyle='rgba(255,255,255,.25)'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(p.x,p.y,24,-Math.PI/2,-Math.PI/2+TAU*(1-p.dashT/p.dashCd)); ctx.stroke(); } }
function drawBoss(b){ const fl=b.flash>0; ctx.save(); if(b.enter>0) ctx.globalAlpha=1-b.enter/2*.6;
  ctx.globalCompositeOperation='lighter'; glow(b.x,b.y,b.r*2.6,b.phase===2?'#ff4030':'#ff9050',.22+.08*Math.sin(G.time*5)); ctx.globalCompositeOperation='source-over';
  const c=fl?'#fff':b.col;
  if(b.t==='mammoth'){ beast(b.x,b.y,b.ang,{len:110,wid:70,head:30,col:c,tusk:1,tail:1,walk:b.walk*3,dark:'#3a2a20'}); }
  else if(b.t==='general'){ vehicle(b.x,b.y,b.ang,{kind:'chariot',len:70,wid:50,col:c,s:1.9}); human(b.x-6,b.y,b.ang,{w:'spear',body:fl?'#fff':'#b8862a',helm:'bronze',s:1.6,walk:0}); }
  else if(b.t==='blackknight'){ human(b.x,b.y,b.ang,{w:'sword',body:c,helm:'knight',armor:1,s:2.4,walk:b.walk*3,skin:'#a0a0b0'}); ctx.globalCompositeOperation='lighter'; glow(b.x+Math.cos(b.ang)*50,b.y+Math.sin(b.ang)*50,40,'#a080ff',.5); ctx.globalCompositeOperation='source-over'; }
  else if(b.t==='fortress'){ ctx.translate(b.x,b.y); shadow(0,20,80,30); ctx.fillStyle=c; ctx.fillRect(-60,-60,120,110); ctx.fillStyle='#2a2520'; for(let i=0;i<5;i++) ctx.fillRect(-60+i*26,-70,16,14); ctx.save(); ctx.rotate(b.ang); ctx.fillStyle='#1a1a1a'; ctx.fillRect(0,-10,80,20); ctx.restore(); ctx.fillStyle='#ffcc40'; ctx.font='bold 20px sans-serif'; ctx.fillText('⚓',-10,0); }
  else if(b.t==='airship'){ ctx.translate(b.x,b.y-30); shadow(0,90,110,30); ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(0,0,120,48,0,0,TAU); ctx.fill(); ctx.strokeStyle='#5a6070'; ctx.lineWidth=3; for(let i=-2;i<=2;i++){ ctx.beginPath(); ctx.ellipse(0,0,120,48-Math.abs(i)*8,0,0,TAU); ctx.stroke(); } ctx.fillStyle='#3a3a3a'; ctx.fillRect(-36,40,72,22); const t=G.time*25; ctx.strokeStyle='rgba(220,230,240,.7)'; ctx.beginPath(); ctx.moveTo(-130,-20*Math.cos(t)); ctx.lineTo(-130,20*Math.cos(t)); ctx.stroke(); }
  ctx.restore(); }
function drawLighting(E){ // 어둠(시대별) + 빛 구멍 + 색 톤 + 비네트
  const lc=drawLighting.c||(drawLighting.c=document.createElement('canvas')); const S=.5; const lw=Math.ceil(W*S), lh=Math.ceil(H*S); if(lc.width!==lw||lc.height!==lh){ lc.width=lw; lc.height=lh; }
  const l=lc.getContext('2d'); l.setTransform(1,0,0,1,0,0); l.globalCompositeOperation='source-over'; l.clearRect(0,0,lw,lh); l.fillStyle=E.fog; l.globalAlpha=E.dark; l.fillRect(0,0,lw,lh); l.globalAlpha=1;
  l.globalCompositeOperation='destination-out'; const z=cam.zoom*S; const ox=-(cam.x+cam.sx+cam.kx), oy=-(cam.y+cam.sy+cam.ky);
  const hole=(x,y,r,a)=>{ const sx=(x+ox)*z, sy=(y+oy)*z, sr=r*z; const g=l.createRadialGradient(sx,sy,0,sx,sy,sr); g.addColorStop(0,`rgba(0,0,0,${a})`); g.addColorStop(1,'rgba(0,0,0,0)'); l.fillStyle=g; l.beginPath(); l.arc(sx,sy,sr,0,TAU); l.fill(); };
  hole(G.p.x,G.p.y,330,1); hole(G.base.x,G.base.y-30,260,.9); for(const li of G.lights) hole(li.x,li.y,li.r,li.life/li.max); for(const b of G.bul) hole(b.x,b.y,40,.6); for(const b of G.ebul) hole(b.x,b.y,30,.5); if(G.boss) hole(G.boss.x,G.boss.y,G.boss.r*3,.6);
  ctx.setTransform(DPR,0,0,DPR,0,0); ctx.drawImage(lc,0,0,W,H);
  // 색 빛(가산)
  ctx.globalCompositeOperation='lighter'; for(const li of G.lights){ const sx=(li.x+ox)*cam.zoom, sy=(li.y+oy)*cam.zoom; glow(sx,sy,li.r*cam.zoom*.7,li.col,.35*li.life/li.max); } ctx.globalCompositeOperation='source-over';
  ctx.fillStyle=E.tint; ctx.fillRect(0,0,W,H);
  const vg=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.55)'); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  if(flashRed>0){ ctx.fillStyle=`rgba(255,40,30,${flashRed*.6})`; ctx.fillRect(0,0,W,H); }
  if(flashWhite>0){ ctx.fillStyle=`rgba(255,250,230,${flashWhite*1.2})`; ctx.fillRect(0,0,W,H); }
  if(G.p.hp<G.p.maxHp*.3){ const a=.25+.15*Math.sin(G.time*6); const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.7); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(200,0,0,${a})`); ctx.fillStyle=g; ctx.fillRect(0,0,W,H); } }
function drawHUD(E){ const p=G.p; ctx.setTransform(DPR,0,0,DPR,0,0); const F='"Black Han Sans","Jua",sans-serif';
  // 체력
  const x=16,y=14,w=Math.min(260,W*.32); ctx.fillStyle='rgba(0,0,0,.55)'; rr(x-4,y-4,w+8,48,10); ctx.fill();
  ctx.fillStyle='#3a1414'; rr(x,y,w,16,6); ctx.fill(); const hr=clamp(p.hp/p.maxHp,0,1); const hg=ctx.createLinearGradient(x,0,x+w,0); hg.addColorStop(0,'#ff4a3a'); hg.addColorStop(1,'#ff9a5a'); ctx.fillStyle=hg; rr(x,y,w*hr,16,6); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font=`13px ${F}`; ctx.fillText(`❤ ${Math.ceil(p.hp)} / ${p.maxHp}`,x+8,y+13);
  ctx.fillStyle='#14243a'; rr(x,y+22,w,10,5); ctx.fill(); ctx.fillStyle='#5ac8ff'; rr(x,y+22,w*clamp(p.xp/p.need,0,1),10,5); ctx.fill(); ctx.fillStyle='#cfe8ff'; ctx.font=`11px ${F}`; ctx.fillText(`Lv.${p.lvl}`,x+w-36,y+31);
  // 시대·웨이브
  ctx.textAlign='center'; ctx.fillStyle='rgba(0,0,0,.5)'; rr(W/2-120,8,240,40,10); ctx.fill(); ctx.fillStyle='#ffd23f'; ctx.font=`18px ${F}`; ctx.fillText(`${RAID?RAID.day+'일차 습격':E.name} · ${G.boss?'보스전':G.bossDone?'승리!':`웨이브 ${Math.max(1,G.wave)}/${maxWaves()}`}`,W/2,32);
  ctx.fillStyle='#cfd8e8'; ctx.font=`11px ${F}`; ctx.fillText(`무기: ${E.wpn.name}${p.multi?` ×${E.wpn.n+p.multi}`:''}`,W/2,45);
  if(G.boss){ const b=G.boss, bw=Math.min(520,W*.7); ctx.fillStyle='rgba(0,0,0,.6)'; rr(W/2-bw/2-4,56,bw+8,24,8); ctx.fill(); ctx.fillStyle='#401010'; rr(W/2-bw/2,60,bw,16,6); ctx.fill(); const g2=ctx.createLinearGradient(W/2-bw/2,0,W/2+bw/2,0); g2.addColorStop(0,'#ff3030'); g2.addColorStop(1,'#ffb040'); ctx.fillStyle=g2; rr(W/2-bw/2,60,bw*Math.max(0,b.hp/b.max),16,6); ctx.fill(); ctx.fillStyle='#fff'; ctx.font=`12px ${F}`; ctx.fillText(b.name,W/2,73); }
  ctx.textAlign='right'; ctx.fillStyle='#fff'; ctx.font=`20px ${F}`; ctx.fillText(G.score.toLocaleString(),W-16,72); ctx.font=`13px ${F}`; ctx.fillStyle='#ffcf3a'; ctx.fillText(`🪙 ${G.coins}`,W-16,92);
  if(G.combo>=5){ const k=Math.min(1,G.comboT/2.2); ctx.globalAlpha=k; ctx.font=`${20+Math.min(20,G.combo/3)}px ${F}`; ctx.fillStyle=G.combo>=30?'#ff6a3a':'#ffe27a'; ctx.fillText(`${G.combo} 연속!`,W-16,124); ctx.globalAlpha=1; }
  ctx.textAlign='left';
  // 스킬·질주
  const cdIcon=(cx,cy,label,ratio,key)=>{ ctx.fillStyle='rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(cx,cy,28,0,TAU); ctx.fill(); if(ratio>0){ ctx.fillStyle='rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,28,-Math.PI/2,-Math.PI/2+TAU*ratio); ctx.fill(); } else { ctx.strokeStyle='#ffd23f'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(cx,cy,27,0,TAU); ctx.stroke(); }
    ctx.textAlign='center'; ctx.fillStyle='#fff'; ctx.font=`13px ${F}`; ctx.fillText(label,cx,cy+5); ctx.font=`10px ${F}`; ctx.fillStyle='#aab'; if(!isTouch) ctx.fillText(key,cx,cy+44); ctx.textAlign='left'; };
  if(!isTouch){ cdIcon(48,H-58,'질주',Math.max(0,p.dashT/p.dashCd),'Space'); cdIcon(116,H-58,E.skill.slice(0,2),Math.max(0,p.skillT/p.skillCd),'E · 우클릭'); }
  // 미니맵
  const mw=140, mh=mw*WORLD.h/WORLD.w, mx=W-mw-14, my=H-mh-14; ctx.fillStyle='rgba(0,0,0,.45)'; rr(mx-3,my-3,mw+6,mh+6,6); ctx.fill(); const sx=mw/WORLD.w, sy=mh/WORLD.h;
  ctx.fillStyle='#ffd23f'; ctx.fillRect(mx+G.base.x*sx-3,my+G.base.y*sy-3,6,6); ctx.fillStyle='#ff5a4a'; for(const e of G.foes) ctx.fillRect(mx+e.x*sx-1,my+e.y*sy-1,2,2); if(G.boss){ ctx.fillStyle='#ff2020'; ctx.beginPath(); ctx.arc(mx+G.boss.x*sx,my+G.boss.y*sy,4,0,TAU); ctx.fill(); }
  ctx.fillStyle='#5aff8a'; ctx.beginPath(); ctx.arc(mx+p.x*sx,my+p.y*sy,3,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.4)'; ctx.strokeRect(mx+cam.x*sx,my+cam.y*sy,W/cam.zoom*sx,H/cam.zoom*sy);
  // 시대 배너·메시지
  if(G.eraBanner>0){ const a=Math.min(1,G.eraBanner,(3-G.eraBanner)*3); ctx.globalAlpha=a; ctx.textAlign='center'; ctx.font=`${Math.min(64,W/10)}px ${F}`; ctx.fillStyle='#ffd23f'; ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.lineWidth=6; ctx.strokeText(`${E.name} 시대`,W/2,H*.38); ctx.fillText(`${E.name} 시대`,W/2,H*.38); ctx.font=`20px ${F}`; ctx.fillStyle='#fff'; ctx.fillText(E.sub+' — 1평 깃발을 지켜라',W/2,H*.38+36); ctx.globalAlpha=1; ctx.textAlign='left'; }
  if(G.msg&&G.eraBanner<=0){ const a=Math.min(1,G.msg.life*2); ctx.globalAlpha=a; ctx.textAlign='center'; ctx.font=`34px ${F}`; ctx.lineWidth=5; ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.fillStyle=G.msg.t.includes('⚠')?'#ff6a4a':'#fff'; ctx.strokeText(G.msg.t,W/2,H*.3); ctx.fillText(G.msg.t,W/2,H*.3); ctx.font=`16px ${F}`; ctx.fillStyle='#ffe2a8'; ctx.fillText(G.msg.s,W/2,H*.3+28); ctx.globalAlpha=1; ctx.textAlign='left'; }
  // 터치 스틱
  if(isTouch&&input.stick.on){ ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(input.stick.ox,input.stick.oy,56,0,TAU); ctx.stroke(); ctx.fillStyle='rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(input.stick.ox+input.stick.x*46,input.stick.oy+input.stick.y*46,24,0,TAU); ctx.fill(); }
  // 조준점
  if(!isTouch&&scene==='play'){ ctx.strokeStyle='rgba(255,240,200,.9)'; ctx.lineWidth=2; const cx=input.mx, cy=input.my, s=8+(p.recoil||0); ctx.beginPath(); ctx.moveTo(cx-s-6,cy); ctx.lineTo(cx-s,cy); ctx.moveTo(cx+s,cy); ctx.lineTo(cx+s+6,cy); ctx.moveTo(cx,cy-s-6); ctx.lineTo(cx,cy-s); ctx.moveTo(cx,cy+s); ctx.lineTo(cx,cy+s+6); ctx.stroke(); } }
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

// ---------------- 화면(DOM) ----------------
const $=s=>document.querySelector(s); const ui=$('#ui');
function setScene(s){ scene=s; document.body.dataset.scene=s; $('#touch').style.display=(s==='play'&&isTouch)?'block':'none'; }
function titleScreen(){ G=null; setScene('title'); const un=save.unlocked;
  ui.innerHTML=`<div class="panel title"><div class="logo">일평제국<small>시대 전쟁</small></div><p class="tag">내 1평 깃발을 지켜라 — 돌팔매에서 기관총까지, 다섯 시대를 건너는 액션 슈팅</p>
  <div class="eras">${ERAS.map((e,i)=>`<button class="era ${i<un?'':'lock'}" data-e="${i}" ${i<un?'':'disabled'}><b>${e.name}</b><span>${e.sub}</span><em>${i<un?e.wpn.name:'🔒 앞 시대 보스 격파'}</em></button>`).join('')}</div>
  <div class="row"><button class="btn" id="bShop">🛠 대장간 (🪙 ${save.coins})</button><button class="btn ghost" id="bHelp">조작법</button><button class="btn ghost" id="bMute">${save.mute?'🔇 소리 켜기':'🔊 소리 끄기'}</button><a class="btn ghost" href="index.html">🏰 일평제국 본편</a></div>
  <p class="small">최고 점수 ${save.best.toLocaleString()} · 출정 ${save.runs}회 · 시대를 이어 가면 강화가 유지됩니다</p></div>`;
  ui.querySelectorAll('.era').forEach(b=>b.onclick=()=>{ audio(); save.runs++; persist(); ui.innerHTML=''; newRun(+b.dataset.e); });
  $('#bShop').onclick=shop; $('#bHelp').onclick=help; $('#bMute').onclick=()=>{ save.mute=!save.mute; persist(); titleScreen(); }; }
const META=[['hp','❤️ 체력','시작 체력 +15',8],['dmg','⚔️ 공격력','시작 공격력 +8%',8],['spd','👟 속도','이동 속도 +4%',5],['mag','🧲 자석','흡수 범위 +15%',5],['luck','🍀 행운','동전·치명타 +',5]];
function shop(){ ui.innerHTML=`<div class="panel"><h2>🛠 대장간 <span class="small">🪙 ${save.coins}</span></h2><p class="small">출정에서 모은 동전으로 영구 강화합니다. (실제 돈은 쓰지 않습니다)</p><div class="cards">${META.map(([k,n,d,max])=>{ const lv=save.meta[k]||0, cost=Math.round(30*Math.pow(1.6,lv)); return `<button class="card meta" data-k="${k}" ${lv>=max||save.coins<cost?'disabled':''}><b>${n} <span>Lv.${lv}/${max}</span></b><span>${d}</span><em>${lv>=max?'최대':'🪙 '+cost}</em></button>`; }).join('')}</div><div class="row"><button class="btn" id="bBack">← 돌아가기</button></div></div>`;
  ui.querySelectorAll('.meta').forEach(b=>b.onclick=()=>{ const k=b.dataset.k, lv=save.meta[k]||0, cost=Math.round(30*Math.pow(1.6,lv)); if(save.coins>=cost){ save.coins-=cost; save.meta[k]=lv+1; persist(); audio(); sfx('lvl'); shop(); } }); $('#bBack').onclick=titleScreen; }
function help(){ ui.innerHTML=`<div class="panel"><h2>조작법</h2><table class="help"><tr><td>이동</td><td>WASD · 방향키 / 휴대폰: 화면 왼쪽을 누르고 끌기</td></tr><tr><td>사격</td><td>마우스로 조준하고 왼쪽 버튼 누르기 (F: 자동 조준 켜기·끄기) / 휴대폰: 가까운 적을 자동 사격</td></tr><tr><td>질주</td><td>Space — 잠깐 무적, 포위를 빠져나올 때</td></tr><tr><td>필살기</td><td>E 또는 오른쪽 버튼 — 시대마다 다른 큰 기술</td></tr><tr><td>강화</td><td>레벨 업 때 카드 3장 중 1장 (1·2·3 키)</td></tr><tr><td>일시정지</td><td>P · Esc</td></tr></table>
  <p class="small">적은 깃발로 몰려옵니다. 깃발이 무너지거나 쓰러지면 끝. 웨이브 5번 뒤 보스를 쓰러뜨리면 다음 시대가 열리고, 강화를 그대로 들고 이어서 싸울 수 있습니다. 붉은 원·붉은 선은 보스 공격 예고입니다.</p><div class="row"><button class="btn" id="bBack">← 돌아가기</button></div></div>`; $('#bBack').onclick=titleScreen; }
function openLevelUp(){ setScene('levelup'); sfx('lvl',.8); const p=G.p; const pool=CARDS.filter(c=>(p.cards[c.id]||0)<c.max); const ch=[]; while(ch.length<3&&pool.length){ ch.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]); }
  ui.innerHTML=`<div class="panel lvl"><h2>레벨 ${p.lvl}! 강화를 고르세요</h2><div class="cards">${ch.map((c,i)=>`<button class="card up" data-i="${i}"><i>${c.ic}</i><b>${c.n} <span>${(p.cards[c.id]||0)+1}단계</span></b><span>${c.d}</span><em>${i+1}</em></button>`).join('')}</div></div>`;
  const choose=i=>{ const c=ch[i]; if(!c) return; c.f(p,G); p.cards[c.id]=(p.cards[c.id]||0)+1; ui.innerHTML=''; setScene('play'); burst(p.x,p.y,30,{col:'#5ac8ff',add:true,smin:100,smax:400}); ring(p.x,p.y,10,140,.4,'rgba(120,200,255,',8); };
  ui.querySelectorAll('.up').forEach(b=>b.onclick=()=>choose(+b.dataset.i)); openLevelUp.choose=choose; }
function eraClear(){ const e=G.era; setScene('clear'); if(save.unlocked<e+2&&e<4) save.unlocked=e+2; save.coins+=G.coins; G.coins=0; save.best=Math.max(save.best,G.score); save.bestEra=Math.max(save.bestEra,e); persist(); sfx('lvl',1);
  const last=e>=4; ui.innerHTML=`<div class="panel"><h2>🏆 ${ERAS[e].name} 시대 정복!</h2><p>${last?'다섯 시대를 모두 정복했습니다. 1평에서 시작한 제국이 완성되었습니다!':`다음 시대: <b>${ERAS[e+1].name}</b> — 무기가 <b>${ERAS[e+1].wpn.name}</b>(으)로 바뀝니다.`}</p><p class="small">점수 ${G.score.toLocaleString()} · 처치 ${G.p.kills} · 레벨 ${G.p.lvl} · 동전은 대장간에 저장되었습니다</p>
  <div class="row">${last?'':`<button class="btn" id="bNext">다음 시대로 이어 싸우기 →</button>`}<button class="btn ghost" id="bHome">처음 화면</button></div></div>`;
  if(!last) $('#bNext').onclick=()=>{ ui.innerHTML=''; const p=G.p; G.era++; G.wave=0; G.boss=null; G.bossDone=false; G.foes=[]; G.ebul=[]; G.bul=[]; G.gems=[]; G.decals=[]; G.rings=[]; G.eraBanner=3; G.baseWarn=0; G.base.hp=G.base.max; p.hp=p.maxHp; p.x=WORLD.w/2; p.y=WORLD.h/2+90; buildEra(G.era); setScene('play'); };
  $('#bHome').onclick=titleScreen; }
function gameOver(why){ if(scene!=='play') return; if(RAID) return raidEnd(false,why); setScene('over'); save.coins+=G.coins; save.best=Math.max(save.best,G.score); persist(); sfx('boom',1); slowmo=0;
  setTimeout(()=>{ ui.innerHTML=`<div class="panel"><h2>💀 ${why}</h2><p>${ERAS[G.era].name} 시대 · ${G.boss?'보스전':`웨이브 ${G.wave}`} · 점수 ${G.score.toLocaleString()}${G.score>=save.best?' <b style="color:#ffd23f">최고 기록!</b>':''}</p><p class="small">처치 ${G.p.kills} · 레벨 ${G.p.lvl} · 모은 동전 🪙 ${G.coins} → 대장간에서 영구 강화에 쓰세요</p><div class="row"><button class="btn" id="bAgain">다시 도전</button><button class="btn ghost" id="bHome">처음 화면</button></div></div>`;
    $('#bAgain').onclick=()=>{ const e=G.era; ui.innerHTML=''; save.runs++; persist(); newRun(e); }; $('#bHome').onclick=titleScreen; },700); }
function pause(on){ if(on&&scene==='play'){ setScene('pause'); ui.innerHTML=`<div class="panel"><h2>⏸ 일시정지</h2><div class="row"><button class="btn" id="bRes">계속</button><button class="btn ghost" id="bQuit">포기하고 나가기</button></div></div>`; $('#bRes').onclick=()=>pause(false); $('#bQuit').onclick=()=>{ if(RAID){ ui.innerHTML=''; setScene('play'); return raidEnd(false,'후퇴했습니다'); } save.coins+=G.coins; persist(); titleScreen(); }; }
  else if(!on&&scene==='pause'){ ui.innerHTML=''; setScene('play'); } }

// ---------------- 입력 ----------------
addEventListener('keydown',e=>{ input.keys[e.code]=true; if(scene==='play'){ if(e.code==='Space'){ e.preventDefault(); dash(); } if(e.code==='KeyE') skill(); if(e.code==='KeyF') input.fireAuto=!input.fireAuto; if(e.code==='KeyP'||e.code==='Escape') pause(true); }
  else if(scene==='pause'&&(e.code==='KeyP'||e.code==='Escape')) pause(false); else if(scene==='levelup'&&/Digit[123]/.test(e.code)) openLevelUp.choose(+e.code.slice(5)-1); });
addEventListener('keyup',e=>{ input.keys[e.code]=false; });
cv.addEventListener('mousemove',e=>{ input.mx=e.clientX; input.my=e.clientY; });
cv.addEventListener('mousedown',e=>{ audio(); if(e.button===2){ if(scene==='play') skill(); } else input.down=true; });
addEventListener('mouseup',e=>{ if(e.button!==2) input.down=false; }); cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',()=>{ input.keys={}; input.down=false; if(scene==='play') pause(true); });
cv.addEventListener('touchstart',e=>{ audio(); for(const t of e.changedTouches){ if(t.clientX<W*.55&&!input.stick.on){ input.stick={on:true,id:t.identifier,ox:t.clientX,oy:t.clientY,x:0,y:0}; } } e.preventDefault(); },{passive:false});
cv.addEventListener('touchmove',e=>{ for(const t of e.changedTouches){ if(t.identifier===input.stick.id){ let dx=t.clientX-input.stick.ox, dy=t.clientY-input.stick.oy; const l=Math.hypot(dx,dy); if(l>56){ dx=dx/l*56; dy=dy/l*56; } input.stick.x=dx/56; input.stick.y=dy/56; } } e.preventDefault(); },{passive:false});
cv.addEventListener('touchend',e=>{ for(const t of e.changedTouches){ if(t.identifier===input.stick.id) input.stick={on:false,id:null,ox:0,oy:0,x:0,y:0}; } });
$('#tDash').addEventListener('touchstart',e=>{ e.preventDefault(); if(scene==='play') dash(); }); $('#tSkill').addEventListener('touchstart',e=>{ e.preventDefault(); if(scene==='play') skill(); }); $('#tPause').addEventListener('touchstart',e=>{ e.preventDefault(); pause(true); });

// ---------------- 반복 ----------------
function resize(){ DPR=Math.min(2,window.devicePixelRatio||1); W=innerWidth; H=innerHeight; cv.width=Math.round(W*DPR); cv.height=Math.round(H*DPR); cv.style.width=W+'px'; cv.style.height=H+'px'; cam.zoom=clamp(Math.min(W,H)/560,.75,1.5); }
addEventListener('resize',resize); resize();
let last=performance.now(), titleT=0;
function frame(now){ let dt=clamp((now-last)/1000,0,.05); last=now;   // 첫 프레임 시각이 시작 시각보다 이를 수 있어 0 아래를 막는다 sfxBudget=0;
  if(scene==='play'&&G){ if(hitstop>0){ hitstop-=dt; dt=0; } if(slowmo>0){ slowmo-=dt; dt*=.35; } if(dt>0) update(dt);
    if(window.STUDY_LEFT&&window.STUDY_LEFT()<=0&&scene==='play') pause(true); }
  if(G) draw(); else drawTitleBg(dt);
  requestAnimationFrame(frame); }
function drawTitleBg(dt){ titleT+=dt; ctx.setTransform(DPR,0,0,DPR,0,0); const e=Math.max(0,Math.floor(titleT/6))%ERAS.length; const E=ERAS[e]; if(groundEra!==e) renderGround(e);
  const s=1.1; ctx.drawImage(groundCv,(WORLD.w/2-W/2/s+Math.sin(titleT*.1)*200)*.5,(WORLD.h/2-H/2/s)*.5,W/s*.5,H/s*.5,0,0,W,H);
  ctx.fillStyle=E.fog; ctx.globalAlpha=E.dark*.8; ctx.fillRect(0,0,W,H); ctx.globalAlpha=1; const vg=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.2,W/2,H/2,Math.max(W,H)*.7); vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.7)'); ctx.fillStyle=vg; ctx.fillRect(0,0,W,H);
  ctx.globalCompositeOperation='lighter'; for(let i=0;i<30;i++){ const x=(i*137+titleT*40*(1+i%3))%W, y=H-((i*71+titleT*60*(1+i%2))%H); glow(x,y,6+i%5,'#ffb060',.4); } ctx.globalCompositeOperation='source-over'; }
function raidEnd(win,why){ if(!G||G.ended) return; G.ended=1; setScene('over'); slowmo=0; sfx(win?'lvl':'boom',1);
  const res={win,kills:G.p.kills,maxCombo:G.maxCombo,coins:G.coins,boss:!!(RAID&&RAID.boss&&G.bossDone),baseHp:Math.max(0,Math.round(G.base.hp)),baseMax:G.base.max,score:G.score,lvl:G.p.lvl,why:why||''};
  ui.innerHTML=`<div class="panel"><h2>${win?'🏆 습격을 막아냈습니다!':'💀 '+(why||'방어 실패')}</h2><p class="small">처치 ${res.kills} · 최대 콤보 ${res.maxCombo} · 깃발 ${res.baseHp}/${res.baseMax} · 주운 동전 🪙 ${res.coins}</p><div class="row"><button class="btn" id="bBack">영지로 돌아가기</button></div></div>`;
  let sent=0; const send=()=>{ if(sent) return; sent=1; try{ (window.parent!==window?window.parent:window).postMessage({op2raid:res},'*'); }catch(e){} };
  $('#bBack').onclick=send; setTimeout(send,8000); }
if(RAID){ newRun(Math.max(0,Math.min(4,RAID.era|0))); } else titleScreen(); requestAnimationFrame(frame);
window.__op2={get G(){return G}, newRun, skill, dash, setScene, get scene(){return scene}, ERAS};
})();
