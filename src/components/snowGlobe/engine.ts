// @ts-nocheck
/* Новорічна сніжна куля — рушій анімації та звуку.
 * Перенесено майже без змін із затвердженої чернетки
 * «Новорічний дизайн — чорновики/snow-globe-gift.html» (там його і варто правити/перевіряти).
 * Розмітка — markup.ts, стилі — snowGlobe.css (усе під .sgx, id з префіксом sgx-). */
import { GLOBE_MARKUP } from './markup'

export type GlobeEngineGift = { productId: string; name: string; short: string }
export type GlobeEngine = { open: () => void; close: () => void; destroy: () => void }

export function createSnowGlobe(
  root: HTMLElement,
  opts: {
    gifts: GlobeEngineGift[]
    onPick: (productId: string) => void
    onClose?: (picked: boolean) => void
    getCart: () => HTMLElement | null
    cartEmpty?: () => boolean
    /** Маска долетіла до кошика — сайт показує своє вікно «Подарунок збережено». */
    onLanded?: (productId: string) => void
  },
): GlobeEngine {
  const cleanups = []
  root.innerHTML = GLOBE_MARKUP
  try{ if(navigator.audioSession) navigator.audioSession.type='ambient'; }catch(e){}

const reduce = false;
const LITE = matchMedia('(pointer:coarse)').matches; // телефон: менше частинок, нижча роздільність снігу. Ефекти показуємо завжди (у Windows часто вимкнено «Показувати анімацію»)
const $ = id => document.getElementById('sgx-'+id);
const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));

/* ---------- content ---------- */
const GIFTS = opts.gifts.map((g,i)=>({...g, cls:'g'+(i+1)}));
const PREDICTIONS = [
  ['Рік сміливих рішень','Те, на що ти давно не наважувалась, нарешті вийде.'],
  ['Рік приємних сюрпризів','Життя дивуватиме тебе частіше, ніж ти встигатимеш дивуватися.'],
  ['Рік нових знайомств','Одна випадкова зустріч змінить дуже багато.'],
  ['Рік легкості','Навіть складні справи вирішуватимуться ніби самі собою.'],
  ['Рік мрій, що збуваються','Запиши бажання сьогодні, бо до грудня воно здійсниться.'],
  ['Рік гарних новин','Телефон частіше приноситиме радість, ніж клопоти.'],
  ['Рік тепла','Поруч будуть люди, з якими тепло навіть узимку.'],
  ['Рік достатку','Гроші приходитимуть легко й залишатимуться надовго.'],
  ['Рік турботи про себе','Ти нарешті ставитимеш себе на перше місце.'],
  ['Рік гармонії','У голові, вдома і в серці буде лад.'],
  ['Рік сонячних ранків','Прокидатимешся з гарним настроєм частіше, ніж зазвичай.'],
  ['Рік подарунків','Отримуватимеш їх без приводу, і дарувати буде так само радісно.'],
  ['Рік великих планів','І всі вони будуть тобі по силі.'],
  ['Рік нових місць','Ти побуваєш там, де ще ніколи не була.'],
  ['Рік підтримки','Поруч завжди буде той, хто скаже: «Ти впораєшся».'],
  ['Рік смачних моментів','Попереду багато кави, десертів і довгих розмов.'],
  ['Рік спокійного сну','Ти засинатимеш легко, а прокидатимешся відпочилою.'],
  ['Рік добрих людей','Тобі щаститиме на тих, хто поруч щиро.'],
  ['Рік яскравих фото','Галерея телефону заповниться найщасливішими кадрами.'],
  ['Рік нових починань','Перша сторінка буде найкращою за багато років.'],
  ['Рік впевненості','Ти точно знатимеш, чого хочеш, і отримуватимеш це.'],
  ['Рік зустрічей','Ти нарешті побачишся з тими, за ким сумуєш.'],
  ['Рік мрійниці','Найсміливіша мрія стане планом, а план стане реальністю.'],
  ['Рік твого сяйва','Цього року тебе неможливо буде не помітити.'],
];

/* ---------- snow with depth (back = far & soft, front = near bokeh) + glitter ---------- */
const SPR=(()=>{
  function mk(sz,draw){const c=document.createElement('canvas');c.width=c.height=sz;draw(c.getContext('2d'),sz);return c;}
  const soft=mk(64,(g,s)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.45,'rgba(252,248,255,.85)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,s,s);});
  const crisp=mk(64,(g,s)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.6,'rgba(255,255,255,.9)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,s,s);});
  const flake=mk(64,(g,s)=>{g.translate(32,32);g.shadowColor='rgba(200,190,255,.9)';g.shadowBlur=6;g.strokeStyle='#fff';g.lineWidth=2.6;g.lineCap='round';
    for(let i=0;i<6;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,-22);g.moveTo(0,-12);g.lineTo(6,-18);g.moveTo(0,-12);g.lineTo(-6,-18);g.stroke();}});
  const star=mk(64,(g,s)=>{g.translate(32,32);g.shadowColor='rgba(220,210,255,.95)';g.shadowBlur=8;g.fillStyle='#FFF8EC';g.beginPath();
    g.moveTo(0,-24);g.quadraticCurveTo(0,0,24,0);g.quadraticCurveTo(0,0,0,24);g.quadraticCurveTo(0,0,-24,0);g.quadraticCurveTo(0,0,0,-24);g.fill();});
  return {soft,crisp,flake,star};
})();
function makeSnow(cv, layer){
  const ctx=cv.getContext('2d'), dpr=Math.min(LITE?1.25:2,devicePixelRatio||1); let W,H,P=[];
  function size(){const r=cv.getBoundingClientRect(); W=r.width; H=r.height; cv.width=W*dpr; cv.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0); seed();}
  function seed(){
    P=[]; const n = Math.round((layer==='back'?170:46)*(LITE?.6:1));
    for(let i=0;i<n;i++){
      const z = layer==='back' ? Math.random()*.6 : .6+Math.random()*.4;   // depth 0 far … 1 near
      P.push({x:Math.random()*W,y:Math.random()*H,z,r:(layer==='back'?.6+z*2.2:2.5+z*5)*(W/500),
        vy:(.15+z*.45)*(W/500),ph:Math.random()*6.28,glit:Math.random()<(layer==='back'?.18:.1),tw:Math.random()*6.28});
    }
  }
  let swirl=0, S=[];
  function storm(){ // dense blizzard that hides everything, then settles
    const n = Math.round((layer==='back'?420:300)*(LITE?.45:1));
    for(let i=0;i<n;i++){
      const a=Math.random()*6.28, d=Math.sqrt(Math.random())*W*.46, z=Math.random();
      S.push({x:W/2+Math.cos(a)*d,y:H/2+Math.sin(a)*d,a,d,z,r:(layer==='back'?1+z*3:2.5+z*6)*(W/500),
        sp:(.04+Math.random()*.06)*(Math.random()<.5?1:1.15),hold:70+Math.random()*50,life:1,vy:0});
    }
  }
  function drawStorm(){
    const cx=W/2, cy=H/2;
    for(const q of S){
      if(q.hold>0){ q.hold--; q.a+=q.sp*(1+q.z); q.d+= (Math.random()-.5)*3; q.d=Math.max(5,Math.min(W*.47,q.d));
        q.x=cx+Math.cos(q.a)*q.d; q.y=cy+Math.sin(q.a)*q.d*.92 - 2; }
      else { q.vy+= .03*(.5+q.z); q.y+=q.vy; q.x+=Math.sin(q.a+=.05)*.4; q.life-=.012; }
      ctx.globalAlpha=Math.max(0,Math.min(1,q.life))*(layer==='front'?.85:.95);
      ctx.drawImage(SPR.soft,q.x-q.r,q.y-q.r,q.r*2,q.r*2);
    }
    ctx.globalAlpha=1;
    S=S.filter(q=>q.life>0 && q.y<H*.9);
  }
  function frame(t){
    ctx.clearRect(0,0,W,H);
    const cx=W/2, cy=H*.52, floor=H*.83;
    for(const p of P){
      p.ph+=.012+p.z*.01;
      if(swirl>.02){const dx=p.x-cx,dy=p.y-cy,a=Math.atan2(dy,dx)+.05*swirl*(.5+p.z),d=Math.hypot(dx,dy);
        p.x=cx+Math.cos(a)*d; p.y=cy+Math.sin(a)*d-swirl*1.3*(.4+p.z);}
      p.y+=p.vy*(1+swirl*.6); p.x+=Math.sin(p.ph)*.35*(.5+p.z);
      if(p.y>floor+p.z*20){p.y=-10;p.x=Math.random()*W}
      if(p.y<-12)p.y=floor;
      // keep inside circle
      const dx=p.x-W/2, dy=p.y-H/2, R=W/2-4; if(dx*dx+dy*dy>R*R){p.x=W/2+dx*.96;p.y=H/2+dy*.96}
      if(p.glit){ // twinkling glitter
        p.tw+=.08+Math.random()*.05; const a=Math.max(0,Math.sin(p.tw)); if(a<.05) continue;
        const s=p.r*1.8*a; ctx.globalAlpha=a; ctx.fillStyle='#fff';
        ctx.beginPath(); ctx.moveTo(p.x,p.y-s*2); ctx.quadraticCurveTo(p.x,p.y,p.x+s*2,p.y); ctx.quadraticCurveTo(p.x,p.y,p.x,p.y+s*2); ctx.quadraticCurveTo(p.x,p.y,p.x-s*2,p.y); ctx.quadraticCurveTo(p.x,p.y,p.x,p.y-s*2); ctx.fill();
        ctx.globalAlpha=a*.5; ctx.fillStyle='#FFF1C9'; ctx.beginPath(); ctx.arc(p.x,p.y,s*.7,0,6.28); ctx.fill();
        continue;
      }
      ctx.globalAlpha = layer==='front' ? .55 : .35+p.z*.5;
      ctx.drawImage(layer==='front'?SPR.soft:SPR.crisp,p.x-p.r,p.y-p.r,p.r*2,p.r*2);
    }
    ctx.globalAlpha=1; if(S.length) drawStorm(); swirl*=.978;
    if(loop) requestAnimationFrame(frame); else if(!frozen) ctx.clearRect(0,0,W,H);
  }
  let loop=false, frozen=false; size(); addEventListener('resize',size); cleanups.push(()=>removeEventListener('resize',size));
  return {stir(){swirl=2.4; storm();}, size, start(){ if(!loop){ loop=true; requestAnimationFrame(frame);} }, stop(){ loop=false; }, pause(){ loop=false; frozen=true; }, resume(){ frozen=false; if(!loop){ loop=true; requestAnimationFrame(frame);} }};
}
const back=makeSnow($('snowBack'),'back'), front=makeSnow($('snowFront'),'front');

/* ---------- game ---------- */
let shakes=0, busy=false, order=[], pred=null;
// 15.12.2026: номер «сеансу» кулі. Закрили кулю посеред струсу — усе, що ще мало
// статися (маски, політ, звуки, іскри), скасовується. Раніше куля зникала, а маски
// без кулі все одно вилітали зі звуком.
let gen=0;
const alive=g=>g===gen && ov.classList.contains('on');
const ov=$('ov'), slotsEl=$('slots'), slots=[...slotsEl.children], inside=$('inside');

const LOGO_D = (document.querySelector('.lg2 path')||{getAttribute:()=>''}).getAttribute('d') || '';
function render(pre, centerHtml){
  inside.innerHTML = `<div class="pred">${pre||''}</div><div class="center">${centerHtml||''}</div>`;
}
// Велика кнопка + анімований палець, що натискає. Після 1-го струсу — крапки прогресу (3 струси).
// На телефоні з датчиком струс телефону теж працює (без окремого напису — менше тексту).
const FINGER = `<svg class="finger" viewBox="0 0 24 24" aria-hidden="true" fill="#fff" stroke="#3b2d86" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13v-8.5a1.5 1.5 0 0 1 3 0v7.5M11 11.5v-2a1.5 1.5 0 1 1 3 0v2.5M14 10.5a1.5 1.5 0 0 1 3 0v1.5M17 11.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47"/></svg>`;
// 2-й і 3-й струс: «Струсни кулю» + анімований телефон, що трясеться, + крапки прогресу.
const PHONE = `<svg class="ph2" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="13" y="6" width="14" height="26" rx="3.2"/><path d="M18.5 28.5h3"/><path class="mv" d="M7 14c-1.6 2.6-1.6 6.4 0 9M33 14c1.6 2.6 1.6 6.4 0 9"/></svg>`;
function btnHtml(kind, n){
  n = +n || 0;
  if(kind==='first') return `<div class="cta mat"><button class="bigbtn" id="sgx-sbtn" data-kind="first" data-sub="0">Струсни кулю${FINGER}</button></div>`;
  const dots = `<span class="dots" aria-label="${n} з 3">${[0,1,2].map(k=>`<i class="${k<n?'on':''}"></i>`).join('')}</span>`;
  return `<div class="cta mat"><button class="bigbtn again" id="sgx-sbtn" data-kind="again" data-sub="${n}">${PHONE}Струсни кулю${dots}</button></div>`; }
function predHtml(anim){ return `<div class="plate ${anim?'mat':''}"><div class="k">Твоє передбачення на 2027</div><h3>${pred[0]}</h3><p>${pred[1]}</p></div>`; }

function openGlobe(){
  ov.inert=false;
  ov.setAttribute('role','dialog');
  ov.setAttribute('aria-modal','true');
  // маски декодуємо заздалегідь, щоб не підвисало, коли вони з'являються
  [1,2,3,4].forEach(n=>{ try{ const im=new Image(); im.src='/snow-globe/mask'+n+'.png'; im.decode&&im.decode().catch(()=>{}); }catch(e){} });
  gen++; root.querySelectorAll('.flyer').forEach(f=>f.remove());
  shakes=0; busy=false; ov.classList.remove('busy'); order=[...GIFTS].sort(()=>Math.random()-.5);
  pred=PREDICTIONS[Math.floor(Math.random()*PREDICTIONS.length)];
  slots.forEach(s=>s.innerHTML=''); slotsEl.classList.remove('choose','picked'); $('pickTitle').classList.remove('on');
  render(`<div class="plate start mat"><h3>Струсни кулю, щоб отримати подарунок до новорічних свят від <span role="img" aria-label="eonni" style="display:inline-block;width:3.45em;height:1.15em;vertical-align:-.12em;background:currentColor;-webkit-mask:url(/logo.svg) no-repeat top left/100% auto;mask:url(/logo.svg) no-repeat top left/100% auto"></span>&nbsp;♡</h3></div>`, btnHtml('first'));
  ov.classList.add('on'); back.start(); front.start(); setTimeout(()=>{ const w=()=>{ try{SFX.warm()}catch(e){} }; (window.requestIdleCallback||setTimeout)(w,{timeout:1500}); },900); setTimeout(()=>{back.size();front.size();},80);
}
function closeGlobe(){ if(!ov.classList.contains('on')) return; ov.classList.remove('on');
  // Keep the fade-out and flying gift, but release the modal state immediately.
  ov.inert=true;
  ov.removeAttribute('role');
  ov.removeAttribute('aria-modal');
  if(busy){ gen++; busy=false; ov.classList.remove('busy'); root.querySelectorAll('.flyer').forEach(f=>f.remove()); slots.forEach(s=>s.innerHTML=''); render('',''); } setTimeout(()=>{ if(!ov.classList.contains('on')) SFX.sleep(); },3800); setTimeout(()=>{ if(!ov.classList.contains('on')){ back.stop(); front.stop(); } },900); opts.onClose && opts.onClose(picked); }
let picked=false;

async function doShake(){
  // Один струс: у кулі з'являються одразу три маски, разом вилітають нагору — і людина обирає одну.
  if(!ov.classList.contains('on')||busy||shakes>=1||slotsEl.classList.contains('choose')) return; busy=true;
  const g0=gen;
  shakes=1;
  render('','');                                         // кнопка зникає
  ov.classList.add('busy');                              // розмиття фону вимикаємо — воно найважче під час появи масок
  const gw=$('gw'); gw.classList.remove('shake'); void gw.offsetWidth; gw.classList.add('shake');
  back.stir(); front.stir(); SFX.shake();
  const bz=$('bliz'); bz.classList.remove('on'); void bz.offsetWidth; bz.classList.add('on');
  if(navigator.vibrate) try{navigator.vibrate([40,40,60])}catch(e){}
  await wait(1050);
  if(!alive(g0)) return;
  // передбачення + три маски проявляються В КУЛІ
  const three=order.slice(0,3);
  render(predHtml(true), `<div class="inmasks">${three.map((g,k)=>`<div class="inmask mat ${g.cls}" id="sgx-inmask${k}" style="animation-delay:${k*.12}s"></div>`).join('')}</div>`);
  three.forEach((g,k)=>{ const m=$('inmask'+k); if(!m) return; setTimeout(()=>{ if(!alive(g0)) return; const r=m.getBoundingClientRect(); sparkle(r.left+r.width/2, r.top+r.height/2, 22, .7); SFX.appear(k); }, k*120+250); });
  await wait(1500);
  if(!alive(g0)) return;
  // усі три вилітають з кулі нагору, з невеликим зсувом у часі
  back.pause(); front.pause();                          // поки маски летять — сніг стоїть
  await Promise.all(three.map((g,k)=>wait(k*140).then(()=>{ if(!alive(g0)) return null; const m=$('inmask'+k); return m ? flyOut(m, slots[k], g, g0) : null; })));
  if(!alive(g0)) return;
  render(predHtml(false), `<div class="choose-pill mat">Обери одну маску вгорі ↑</div>`);
  slotsEl.classList.add('choose'); $('pickTitle').classList.add('on'); busy=false;
  back.resume(); front.resume();
}

// sample a quadratic curve into keyframes; the browser then animates it on the GPU (no stutter)
function pathFrames(sx,sy,cx,cy,ex,ey,ease,scale0,scale1,rot,n=48){
  const fr=[];
  for(let i=0;i<=n;i++){const t=i/n, e=ease(t);
    const x=(1-e)*(1-e)*sx+2*(1-e)*e*cx+e*e*ex, y=(1-e)*(1-e)*sy+2*(1-e)*e*cy+e*e*ey;
    fr.push({transform:`translate(${(x-sx).toFixed(2)}px,${(y-sy).toFixed(2)}px) scale(${(scale0+(scale1-scale0)*e).toFixed(4)}) rotate(${(Math.sin(e*Math.PI)*rot).toFixed(2)}deg)`});}
  return fr;
}
const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function trailAlong(sx,sy,cx,cy,ex,ey,ease,T,k){
  const t0=performance.now(); let last={x:sx,y:sy};
  (function step(now){const t=Math.min(1,(now-t0)/T), e=ease(t);
    const x=(1-e)*(1-e)*sx+2*(1-e)*e*cx+e*e*ex, y=(1-e)*(1-e)*sy+2*(1-e)*e*cy+e*e*ey;
    trail(x,y,last.x,last.y,k); last={x,y}; if(t<1) requestAnimationFrame(step);})(t0);
}

function flyOut(m, slot, g, g0){
  return new Promise(res=>{
    const from=m.getBoundingClientRect();
    const el=document.createElement('div'); el.className='gift '+g.cls; slot.appendChild(el);
    const to=el.getBoundingClientRect();
    if(reduce){m.style.visibility='hidden';addCap(slot,g);res();return}
    el.style.visibility='hidden';
    const f=document.createElement('div'); f.className='flyer '+g.cls;
    Object.assign(f.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'});
    root.appendChild(f); m.style.visibility='hidden';
    const sx=from.left+from.width/2, sy=from.top+from.height/2, ex=to.left+to.width/2, ey=to.top+to.height/2, sc=to.width/from.width;
    const cx=sx+(ex-sx)*.25, cy=Math.min(sy,ey)-90;          // rises up first, then glides over
    const T=1350;
    const a=f.animate(pathFrames(sx,sy,cx,cy,ex,ey,easeInOut,1,sc,6),{duration:T,easing:'linear',fill:'forwards'});
    trailAlong(sx,sy,cx,cy,ex,ey,easeInOut,T,.5); SFX.whoosh(1.35,.6);
    a.onfinish=()=>{ el.style.visibility=''; f.remove(); if(!alive(g0)){ res(); return; }
      el.animate([{transform:'translateY(-6px) scale(1.04)'},{transform:'translateY(2px) scale(.99)'},{transform:'none'}],{duration:450,easing:'ease-out'});
      addCap(slot,g); sparkle(ex,ey,18,.6); res(); };
  });
}

function addCap(slot,g){const c=document.createElement('div');c.className='cap';c.textContent=g.short;slot.appendChild(c);requestAnimationFrame(()=>c.classList.add('on'));}

/* choose → fly to cart */
slotsEl.addEventListener('click',e=>{
  const sl=e.target.closest('.slot'), g=sl&&sl.querySelector('.gift'); // маска або кнопка «Обрати» під нею
  if(!g||!slotsEl.classList.contains('choose')||slotsEl.classList.contains('picked')) return;
  $('pickTitle').classList.remove('on');
  const gift=order[slots.indexOf(g.parentElement)];
  slotsEl.classList.add('picked'); picked=true;
  try{ opts.onPick(gift.productId); }catch(e){}
  const from=g.getBoundingClientRect();
  const f=document.createElement('div'); f.className='flyer '+gift.cls;
  Object.assign(f.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px',height:from.height+'px'}); root.appendChild(f);
  g.style.visibility='hidden';
  setTimeout(closeGlobe,250);
  const cartEl=opts.getCart(); const cart=cartEl?cartEl.getBoundingClientRect():{left:innerWidth-60,top:20,width:40,height:40};
  const sx=from.left+from.width/2, sy=from.top+from.height/2, ex=cart.left+cart.width/2, ey=cart.top+cart.height/2;
  const cx=(sx+ex)/2-160, cy=Math.min(sy,ey)-60;
  if(reduce){land(f,gift);return}
  const T=1600;
  const a=f.animate(pathFrames(sx,sy,cx,cy,ex,ey,easeInOut,1,.18,-14),{duration:T,easing:'linear',fill:'forwards'});
  trailAlong(sx,sy,cx,cy,ex,ey,easeInOut,T,1); SFX.flurry(1.6);
  a.onfinish=()=>land(f,gift);
});
function land(f,gift){
  f.remove(); SFX.land(); const c=opts.getCart(); if(c){ const r=c.getBoundingClientRect(); sparkle(r.left+r.width/2,r.top+r.height/2,36,1);
  c.classList.remove('sgx-cart-bump'); void c.offsetWidth; c.classList.add('sgx-cart-bump'); setTimeout(()=>c.classList.remove('sgx-cart-bump'),700); }
  if(opts.onLanded){ try{ opts.onLanded(gift.productId); }catch(e){} return; }
  $('toastIm').className='im '+gift.cls;
  $('toastTxt').innerHTML=`<b>${gift.short}</b> · ${gift.name}<br>`+(opts.cartEmpty&&opts.cartEmpty()?'Подарунок чекає в кошику: додай будь-який товар':'Подарунок у кошику · 0 ₴');
  $('toast').classList.add('on'); setTimeout(()=>$('toast').classList.remove('on'),3800);
}

/* ---------- fx: wind + snowflake trail, sparkles ---------- */
const fx=$('fx'), fctx=fx.getContext('2d'), fdpr=Math.min(LITE?1.25:2,devicePixelRatio||1); let P=[], running=false;
function fsize(){fx.width=innerWidth*fdpr; fx.height=innerHeight*fdpr; fctx.setTransform(fdpr,0,0,fdpr,0,0)}
fsize(); addEventListener('resize',fsize); cleanups.push(()=>removeEventListener('resize',fsize));
function flake(x,y,r,a){fctx.save();fctx.translate(x,y);fctx.rotate(a);fctx.strokeStyle='#fff';fctx.lineWidth=Math.max(.8,r/5);fctx.lineCap='round';
  for(let i=0;i<6;i++){fctx.rotate(Math.PI/3);fctx.beginPath();fctx.moveTo(0,0);fctx.lineTo(0,-r);fctx.moveTo(0,-r*.55);fctx.lineTo(r*.26,-r*.8);fctx.moveTo(0,-r*.55);fctx.lineTo(-r*.26,-r*.8);fctx.stroke();}
  fctx.restore();}
function trail(x,y,px,py,k){
  if(reduce||LITE) return;              // на телефоні сліду зі сніжинок немає — менше роботи
  const dx=x-px, dy=y-py, len=Math.hypot(dx,dy)||1, nx=-dy/len, ny=dx/len;
  for(let i=0;i<Math.round((LITE?1.5:3)*k);i++){const off=(Math.random()-.5)*50*k;
    P.push({k:Math.random()<.5?'flake':'dot',x:x+nx*off,y:y+ny*off,vx:-dx*.07+(Math.random()-.5)*.7,vy:-dy*.07+(Math.random()-.5)*.7+.35,
      r:Math.random()<.5?3+Math.random()*6:1+Math.random()*2.4,a:Math.random()*6,va:(Math.random()-.5)*.12,life:1,dec:.011+Math.random()*.012});}
  if(k>=1 || Math.random()<.5) P.push({k:'wind',x:px,y:py,x2:x,y2:y,off:(Math.random()-.5)*34*k,life:1,dec:.028});
  run();
}
function sparkle(x,y,n,k){
  if(reduce) return;
  if(LITE) n=Math.ceil(n*.5);
  for(let i=0;i<n;i++){const a=Math.random()*6.28, s=(1.2+Math.random()*3.6)*k;
    P.push({k:Math.random()<.45?'flake':'star',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-.6,r:Math.random()<.5?3+Math.random()*4:2+Math.random()*3,a:Math.random()*6,va:(Math.random()-.5)*.2,life:1,dec:.016+Math.random()*.016,glow:true});}
  run();
}
function run(){ if(running) return; running=true; requestAnimationFrame(tick); }
function tick(){
  fctx.clearRect(0,0,innerWidth,innerHeight); P=P.filter(p=>p.life>0);
  for(const p of P){
    p.life-=p.dec; fctx.globalAlpha=Math.max(0,p.life);
    if(p.k==='wind'){
      const dx=p.x2-p.x, dy=p.y2-p.y, l=Math.hypot(dx,dy)||1, nx=-dy/l, ny=dx/l;
      const grad=fctx.createLinearGradient(p.x-dx*2,p.y-dy*2,p.x2,p.y2); grad.addColorStop(0,'rgba(255,255,255,0)'); grad.addColorStop(1,'rgba(255,255,255,.85)');
      fctx.strokeStyle=grad; fctx.lineWidth=1.6; fctx.lineCap='round';
      fctx.beginPath(); fctx.moveTo(p.x+nx*p.off-dx*2,p.y+ny*p.off-dy*2); fctx.quadraticCurveTo(p.x+nx*(p.off+10),p.y+ny*(p.off+10),p.x2+nx*p.off,p.y2+ny*p.off); fctx.stroke();
      continue;
    }
    p.x+=p.vx; p.y+=p.vy; p.vx*=.96; p.vy=p.vy*.96+.035; p.a+=p.va;
    if(p.k==='flake'||p.k==='star'){const img=p.k==='flake'?SPR.flake:SPR.star, sz=p.r*(p.k==='flake'?2.9:2.4);
      fctx.setTransform(fdpr*Math.cos(p.a),fdpr*Math.sin(p.a),-fdpr*Math.sin(p.a),fdpr*Math.cos(p.a),fdpr*p.x,fdpr*p.y);
      fctx.drawImage(img,-sz/2,-sz/2,sz,sz); fctx.setTransform(fdpr,0,0,fdpr,0,0);}
    else fctx.drawImage(SPR.soft,p.x-p.r*1.4,p.y-p.r*1.4,p.r*2.8,p.r*2.8);
  }
  fctx.globalAlpha=1;
  if(P.length) requestAnimationFrame(tick); else { running=false; fctx.clearRect(0,0,innerWidth,innerHeight); }
}

/* ---------- sound (Web Audio, no files): modern & soft — airy textures, warm pad, gentle pop. No bells. ---------- */
const SFX=(()=>{
  let ac=null, out=null, space=null, muted=false, noiseBuf=null, winBuffer=null;
  // 15.12.2026: звуки кулі ГРАЮТЬ ПОВЕРХ музики людини, а не зупиняють її.
  // Раніше тут був «режим відтворення» (playback) і безперервний тихий аудіофайл —
  // через це на iPhone музика в навушниках зупинялась і не вмикалась, поки людина на
  // сайті. Тепер «ambient»: звук змішується з музикою; у беззвучному режимі куля тиха.
  function keepAlive(){
    try{ if(navigator.audioSession && navigator.audioSession.type!=='ambient') navigator.audioSession.type='ambient'; }catch(e){}
  }
  // Готуємо звук заздалегідь, поки куля просто стоїть (без звуку, контекст «заснулий»).
  // Раніше все це рахувалося в момент натискання «Струсни кулю» — і куля підвисала на пів секунди.
  function build(){
    if(ac) return true;
    const C=window.AudioContext||window.webkitAudioContext; if(!C) return false;
    try{ ac=new C(); }catch(e){ return false; }
    const comp=ac.createDynamicsCompressor(); comp.threshold.value=-20; comp.ratio.value=3;
    const warm=ac.createBiquadFilter(); warm.type='lowpass'; warm.frequency.value=4200; warm.Q.value=.2;
    // Decode once after the game opens. Use the same volume and mute switch as the shake.
    fetch('/snow-globe/gift-saved.mp3')
      .then(r => r.arrayBuffer())
      .then(bytes => ac.decodeAudioData(bytes))
      .then(buffer => { winBuffer=buffer; })
      .catch(()=>{}); // The synthesized landing sound still works offline.
    out=ac.createGain(); out.gain.value=muted?0:.6; out.connect(warm); warm.connect(comp); comp.connect(ac.destination);
    // soft "space": short diffuse reverb from a generated impulse
    space=ac.createConvolver(); const len=ac.sampleRate*2.2, ir=ac.createBuffer(2,len,ac.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c); for(let i=0;i<len;i++){const e=1-i/len; d[i]=(Math.random()*2-1)*e*e*e;}}
    space.buffer=ir; const sg=ac.createGain(); sg.gain.value=.35; space.connect(sg); sg.connect(out);
    noiseBuf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate); const ch=noiseBuf.getChannelData(0);
    let l=0; for(let i=0;i<ch.length;i++){ const w=Math.random()*2-1; l=l*.7+w*.3; ch[i]=l; } // soft pink-ish noise
    return true;
  }
  function init(){
    keepAlive();
    if(!build()) return false;
    if(ac.state==='suspended') ac.resume();
    return true;
  }
  const ok=()=>ac && !muted;
  // airy texture: filtered noise with a smooth swell (snow / air)
  function air(t,dur,{f0=600,f1=3000,q=.5,vol=.18,peak=.4,type='bandpass'}={}){
    const s=ac.createBufferSource();s.buffer=noiseBuf;s.loop=true;
    const f=ac.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur*peak);f.frequency.exponentialRampToValueAtTime(Math.max(200,f0*.8),t+dur);
    const g=ac.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*peak);g.gain.linearRampToValueAtTime(0,t+dur);
    const pan=ac.createStereoPanner?ac.createStereoPanner():null;
    s.connect(f);f.connect(g); if(pan){pan.pan.setValueAtTime(-.4,t);pan.pan.linearRampToValueAtTime(.4,t+dur);g.connect(pan);pan.connect(out);pan.connect(space);} else {g.connect(out);g.connect(space);}
    s.start(t,Math.random()*2);s.stop(t+dur+.05);
  }
  // warm pad: detuned soft tones through a low-pass, slow attack — modern, not "ringy"
  function pad(t,notes,dur=2.2,vol=.05){
    const f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=.4;f.frequency.setValueAtTime(500,t);f.frequency.linearRampToValueAtTime(1600,t+dur*.4);f.frequency.linearRampToValueAtTime(600,t+dur);
    const g=ac.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);g.gain.linearRampToValueAtTime(0,t+dur);
    f.connect(g);g.connect(out);g.connect(space);
    notes.forEach(n=>[-6,6].forEach(cents=>{const o=ac.createOscillator();o.type='triangle';o.frequency.value=n;o.detune.value=cents;o.connect(f);o.start(t);o.stop(t+dur+.05);}));
  }
  // flight: one soft tone gliding up (from the "Тепла хвиля" sound set)
  function glide(t,f0,f1,dur,vol=.04){const o=ac.createOscillator(),g=ac.createGain(),lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1500;o.type='triangle';
    o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.5);g.gain.linearRampToValueAtTime(0,t+dur);
    o.connect(lp);lp.connect(g);g.connect(out);g.connect(space);o.start(t);o.stop(t+dur+.05);}
  // mask appears — "Світло": a warm light major chord glows softly, with a few barely-audible sparkles on top
  function tw(t,f,vol=.016,dec=.8,pan=0){const o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner();o.type='sine';o.frequency.value=f;p.pan.value=pan;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+dec);
    o.connect(g);g.connect(p);p.connect(out);p.connect(space);o.start(t);o.stop(t+dec+.05);}
  function glow(t,notes,dur=2.4,vol=.016){notes.forEach(n=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=n;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+dur*.35);g.gain.linearRampToValueAtTime(0,t+dur);o.connect(g);g.connect(out);g.connect(space);o.start(t);o.stop(t+dur+.05);});}
  // own chord for each of the 3 masks (C, D, E major)
  const LIGHT=[[523.3,659.3,784],[587.3,740,880],[659.3,830.6,987.8]];
  // gentle "pop" / soft tap (like modern app UI)
  function pop(t,f=520,vol=.16){
    const o=ac.createOscillator(),g=ac.createGain();o.type='sine';
    o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.45,t+.12);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.22);
    o.connect(g);g.connect(out);g.connect(space);o.start(t);o.stop(t+.3);
  }
  return {
    unlock:init,
    sleep(){ try{ if(ac && ac.state==='running') ac.suspend(); }catch(e){} },
    toggle(){
      muted=!muted;
      if(out) out.gain.value=muted?0:.6;
      return muted;
    },
    warm(){ build(); },
    shake(){ if(!init()||muted) return; const t=ac.currentTime;
      pop(t,180,.12);                                                   // soft low touch of the glass
      air(t,1.9,{f0:500,f1:2400,q:.6,vol:.2,peak:.3});                  // snow swirling
      air(t+.15,1.6,{f0:1200,f1:4200,q:1.2,vol:.06,peak:.35});          // airy shimmer on top
    },
    appear(i=0){ if(!ok()) return; const t=ac.currentTime;
      const ch=LIGHT[i%3]; glow(t,ch.map(f=>f/2),2.4,.02);        // own light chord per mask
      [0,1,2].forEach(k=>tw(t+.25+k*.18,ch[k]*2,.02,.8,(k-1)*.3));
    },
    whoosh(len=1.3,k=1){ if(!ok()) return; const t=ac.currentTime;
      glide(t,330,660,len,.04);                                         // "Тепла хвиля" flight
    },
    // to the cart: a light flurry of tiny soft "snowflakes" drifting across (left → right, towards the cart)
    flurry(len=1.6){ if(!ok()) return; const t=ac.currentTime;
      const F=[1318.5,1568,1760,2093,2349.3,2637,3136];
      const n=16;
      for(let k=0;k<n;k++){ const x=k/(n-1), when=t+x*len*.92+Math.random()*.06;
        const f=F[Math.floor(Math.random()*F.length)]*(Math.random()<.3?.5:1);
        tw(when,f,.011*(1-x*.45),.35+Math.random()*.25,-.7+x*1.5); }
    },
    land(){ if(!ok()) return; const t=ac.currentTime;
      if(winBuffer){
        const source=ac.createBufferSource();
        source.buffer=winBuffer;
        source.connect(out);
        source.start(t);
        return;
      }
      pop(t,700,.065); pop(t+.09,940,.04);                               // two soft pops
      pad(t+.02,[392,587.3,740],1.6,.018);                               // light warm tail
    }
  };
})();

/* ---------- wiring ---------- */
/* ---------- shake the PHONE to shake the globe (tap still works as a backup) ---------- */
let motionReady=false, motionOn=false, lastShake=0, lastG=null;
function onMotion(e){
  const a=e.acceleration, g=e.accelerationIncludingGravity;
  let hit=false;
  if(a && a.x!=null){ hit = Math.hypot(a.x||0,a.y||0,a.z||0) > 10; }
  else if(g && g.x!=null){ if(lastG){ hit = Math.abs(g.x-lastG.x)+Math.abs(g.y-lastG.y)+Math.abs(g.z-lastG.z) > 16; } lastG={x:g.x,y:g.y,z:g.z}; }
  if((a&&a.x!=null)||(g&&g.x!=null)){ if(!motionReady && matchMedia('(pointer:coarse)').matches){ motionReady=true; refreshBtn(); } }
  const now=performance.now();
  if(hit && now-lastShake>1400 && ov.classList.contains('on')){ lastShake=now; SFX.unlock(); doShake(); }
}
function attachMotion(){ if(motionOn) return; motionOn=true; addEventListener('devicemotion',onMotion); cleanups.push(()=>removeEventListener('devicemotion',onMotion)); }
function refreshBtn(){ const b=$('sbtn'); if(!b) return; const c=b.closest('.center'); if(!c) return;
  c.innerHTML=btnHtml(b.dataset.kind||'first', b.dataset.sub||''); }
const needsPerm = typeof DeviceMotionEvent!=='undefined' && typeof DeviceMotionEvent.requestPermission==='function';
if(typeof DeviceMotionEvent!=='undefined' && !needsPerm) attachMotion();       // Android: works right away
// iPhone: доступ до руху більше не просимо — кулю трусять один раз, дотиком
$('globe').addEventListener('click',()=>{ doShake(); });         // the button sits inside the globe, so a click anywhere shakes
$('close').addEventListener('click',closeGlobe);
$('snd').addEventListener('click',()=>{const m=SFX.toggle();$('snd').classList.toggle('off',m);$('snd').setAttribute('aria-label',m?'Увімкнути звук':'Вимкнути звук');});
ov.addEventListener('click',e=>{ if(e.target===ov) closeGlobe(); });
// Браузер вмикає звук лише після дотику/кліку. Тому «будимо» звук при будь-якому дотику до сайту,
// інакше, якщо кулю струснули телефоном (без дотику), звуків кулі не чути.
// Лише дотик до самої кулі (не до хрестика, кнопки звуку чи фону): закрити кулю без звуку.
const wakeSound=e=>{ if(!ov.classList.contains('on')) return; const t=e.target; if(!t||!t.closest||!t.closest('#sgx-globe')) return; try{ SFX.unlock(); }catch(err){} };
['touchend','pointerdown','click','keydown'].forEach(t=>{ addEventListener(t,wakeSound,{capture:true,passive:true}); cleanups.push(()=>removeEventListener(t,wakeSound,{capture:true})); });
const onKey=e=>{ if(e.key==='Escape') closeGlobe(); }; addEventListener('keydown',onKey); cleanups.push(()=>removeEventListener('keydown',onKey));
return { open: openGlobe, close: closeGlobe, destroy(){ back.stop(); front.stop(); cleanups.forEach(fn=>fn()); root.innerHTML=''; } };

}
