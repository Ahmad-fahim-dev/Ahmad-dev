/* ============================================================
   RECREATION of walaghazouani.com — script.js
   Every animation block is commented with trigger / duration / easing.
   Vanilla JS, no dependencies. Honours prefers-reduced-motion.
   ============================================================ */
'use strict';

const $  = (s, c=document) => c.querySelector(s);
const $$ = (s, c=document) => [...c.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp  = (a, b, t) => a + (b - a) * t;

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE    = matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ------------------------------------------------------------
   0. MOTION SWITCH — html.mo gates every animation on the page
   (the reference site's own "Motion" toggle). Persisted.      */
const motionBtn = $('#motion');
function setMotion(on){
  document.documentElement.classList.toggle('mo', on);
  document.documentElement.classList.toggle('live', on);
  if (motionBtn) motionBtn.setAttribute('aria-pressed', on);
  try{ localStorage.setItem('motion', on ? '1' : '0'); }catch(e){}
}
let motionOn = !REDUCED;
try{ if (localStorage.getItem('motion') === '0') motionOn = false; }catch(e){}
setMotion(motionOn);
if (motionBtn) motionBtn.addEventListener('click', () => setMotion(!document.documentElement.classList.contains('mo')));

/* ------------------------------------------------------------
   1. SOUND SWITCH — tiny WebAudio blips on key interactions.
   Off by default (as the reference).                        */
const soundBtn = $('#sound');
let audioCtx = null;
function blip(freq=660, dur=.06){
  if (!soundBtn || soundBtn.getAttribute('aria-pressed') !== 'true') return;
  try{
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(.001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(.08, audioCtx.currentTime + .01);
    g.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur + .02);
  }catch(e){}
}
if (soundBtn) soundBtn.addEventListener('click', () => {
  const on = soundBtn.getAttribute('aria-pressed') !== 'true';
  soundBtn.setAttribute('aria-pressed', on);
  try{ localStorage.setItem('sound', on ? '1' : '0'); }catch(e){}
  if (on) blip(880);
});
try{ if (localStorage.getItem('sound') === '1' && soundBtn) soundBtn.setAttribute('aria-pressed', 'true'); }catch(e){}

/* ------------------------------------------------------------
   2. THEME — the pull cord.
   ANIMATION: while held, the cord stretches (--pull 0→38px, live);
   release past 12px toggles the theme inside a View-Transition
   crossfade (.85s cubic-bezier(.7,0,.2,1), CSS side).          */
const cord = $('#cord'), root = document.documentElement;
function applyTheme(t, meta=true){
  root.dataset.theme = t;
  if (meta){
    const m = $('meta[name=theme-color]');
    if (m) m.content = t === 'dark' ? '#0f2c23' : '#e8e2d7';
  }
}
(function themeInit(){
  let t = 'light';
  try{ t = localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }catch(e){}
  applyTheme(t);
})();
function toggleTheme(){
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  const flip = () => { applyTheme(next); try{ localStorage.setItem('theme', next); }catch(e){} };
  if (document.startViewTransition && !REDUCED){
    root.dataset.cut = 'theme';
    const vt = document.startViewTransition(flip);
    if (vt.finished) vt.finished.catch(()=>{}).then(() => { delete root.dataset.cut; });
  } else flip();
}
if (cord){
  let y0 = 0, pulled = false;
  cord.addEventListener('pointerdown', e => {
    y0 = e.clientY; pulled = false;
    cord.setPointerCapture(e.pointerId);
  });
  cord.addEventListener('pointermove', e => {
    const pull = clamp(e.clientY - y0, 0, 38);
    cord.style.setProperty('--pull', pull + 'px');
    if (pull > 12) pulled = true;
  });
  const release = () => {
    cord.style.setProperty('--pull', '0px');
    if (pulled){ cord.classList.add('used'); toggleTheme(); blip(520, .09); }
  };
  cord.addEventListener('pointerup', release);
  cord.addEventListener('pointercancel', release);
  cord.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); cord.classList.add('used'); toggleTheme(); } });
}

/* ------------------------------------------------------------
   3. BOOT SCREEN.
   Progress --p = .08 + .92 × (steps done / 3), exactly like the
   reference: (1) fonts ready (2) hero image decoded (3) 2×rAF.
   Then .done → fade out over .45s.                            */
(function boot(){
  const boot = $('#boot');
  if (!boot) return;
  const bar = boot.querySelector('i i');
  const heroImg = $('.rv-photo');
  const steps = [
    document.fonts ? document.fonts.ready : Promise.resolve(),
    heroImg && !heroImg.complete ? new Promise(r => {
      heroImg.addEventListener('load', r, {once:true});
      heroImg.addEventListener('error', r, {once:true});
    }) : Promise.resolve(),
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))),
  ];
  let done = 0;
  steps.forEach(p => Promise.resolve(p).then(() => {
    done++;
    if (bar) bar.style.setProperty('--p', (.08 + .92 * done / steps.length).toFixed(2));
  }));
  Promise.all(steps).then(() => setTimeout(() => {
    boot.classList.add('done');
    document.body.classList.add('booted');
    /* page-load intro sequence fires right after the boot fades */
    introReveal();
  }, 250));
})();

/* ------------------------------------------------------------
   4. SPLIT TEXT — wraps words of [data-split] in .w>span masks
   (hero h1, about statement, HUD chapter title).             */
function splitWords(el){
  if (!el || el.dataset.splitDone) return;
  const frag = document.createDocumentFragment();
  [...el.childNodes].forEach(node => {
    if (node.nodeType === Node.TEXT_NODE){
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
        else {
          const w = document.createElement('span');
          w.className = 'w';
          const inner = document.createElement('span');
          inner.textContent = part;
          w.appendChild(inner);
          frag.appendChild(w);
        }
      });
    } else frag.appendChild(node.cloneNode(true));   /* keep <br> and other children */
  });
  el.textContent = '';
  el.appendChild(frag);
  el.dataset.splitDone = '1';
}
$$('[data-split]').forEach(splitWords);

/* ------------------------------------------------------------
   5. PAGE-LOAD INTRO — hero words rise out of their masks,
   staggered by 45ms (transition .7s cubic-bezier(.16,1,.3,1)),
   then eyebrow / tag / proof / buttons fade in (600ms, staggered). */
function introReveal(){
  const h1 = $('#s01 h1');
  if (h1 && document.documentElement.classList.contains('mo')){
    h1.classList.add('in');
    $$('.w>span', h1).forEach((s, i) => s.style.transitionDelay = (i * .045) + 's');
    setTimeout(() => $$('.w>span', h1).forEach(s => s.style.transitionDelay = ''), 900);
  } else if (h1) h1.classList.add('in');
  $$('#s01 .eb, #s01 .tag, #s01 .proof, #s01 .mut, #s01 .row, #s01 .reveal').forEach((el, i) => {
    el.style.setProperty('--d', (i * .09 + .1) + 's');
    el.classList.add('rv');
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  });
}

/* ------------------------------------------------------------
   6. SCROLL REVEALS — IntersectionObserver adds .in (fade + 26px
   rise, .6s cubic-bezier(.16,1,.3,1), per-element --d delay). */
const io = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add('in');
    io.unobserve(en.target);
  });
}, { rootMargin: '-8% 0px -12% 0px', threshold: 0.05 });
function watchReveals(scope=document){
  $$('.rv', scope).forEach(el => io.observe(el));
  $$('.ab-areas', scope).forEach(el => io.observe(el));   /* icon draw-in */
  $$('.tw tbody tr', scope).forEach((el, i) => {
    el.style.transitionDelay = (i * .06) + 's';
    io.observe(el);
  });
  $$('.sig', scope).forEach(el => io.observe(el.closest('.sheet') || el));
  $$('[data-split-say]', scope).forEach(el => io.observe(el));
}
watchReveals();
/* the about statement is split into .ab-w words once it approaches */
const sayIO = new IntersectionObserver(es => es.forEach(en => {
  if (!en.isIntersecting) return;
  const el = en.target;
  if (!el.dataset.sayDone){
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach((word, i) => {
      const w = document.createElement('span');
      w.className = 'ab-w';
      const inner = document.createElement('span');
      inner.textContent = word;
      inner.style.transitionDelay = (i * .05) + 's';
      w.appendChild(inner);
      el.appendChild(w);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
    el.dataset.sayDone = '1';
  }
  el.classList.add('in');
  sayIO.unobserve(el);
}, { rootMargin: '-10% 0px' }));
$$('[data-split-say]').forEach(el => sayIO.observe(el));

/* ------------------------------------------------------------
   7. SMOOTH SCROLL (Lenis-style).
   Wheel input is lerped (factor .09) and applied with
   window.scrollTo — sticky positioning keeps working. Anchors
   glide over ~.8s. Disabled for reduced motion / touch / motion-off. */
const Smooth = (() => {
  let target = window.scrollY, current = target, raf = null, active = false;
  function frame(){
    current = lerp(current, target, .09);
    if (Math.abs(current - target) < .5){ current = target; }
    window.scrollTo(0, current);
    if (current !== target) raf = requestAnimationFrame(frame);
    else raf = null;
  }
  function onWheel(e){
    if (!active) return;
    e.preventDefault();
    const max = document.documentElement.scrollHeight - innerHeight;
    target = clamp(target + e.deltaY * 1, 0, max);
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function enable(){
    if (active) return;
    active = true; target = current = window.scrollY;
    addEventListener('wheel', onWheel, { passive: false });
  }
  function disable(){
    if (!active) return;
    active = false;
    removeEventListener('wheel', onWheel);
    if (raf) cancelAnimationFrame(raf), raf = null;
  }
  return {
    enable, disable,
    scrollTo(y, immediate){
      target = clamp(y, 0, document.documentElement.scrollHeight - innerHeight);
      if (immediate || !active){ current = target; window.scrollTo(0, target); return; }
      if (!raf) raf = requestAnimationFrame(frame);
    },
    isActive: () => active,
  };
})();
function smoothState(){
  (FINE && document.documentElement.classList.contains('mo') && !REDUCED) ? Smooth.enable() : Smooth.disable();
}
smoothState();
new MutationObserver(smoothState).observe(document.documentElement, { attributes:true, attributeFilter:['class'] });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href');
  if (id.length < 2) return;
  const el = $(id);
  if (!el) return;
  e.preventDefault();
  Smooth.scrollTo(el.getBoundingClientRect().top + window.scrollY - 0, false);
}));

/* ------------------------------------------------------------
   8. SCROLL PROGRESS BAR — #prog scaleX(0→1), updated on scroll
   (rAF-throttled; only visible when motion is on).           */
const prog = $('#prog');
let progRaf = null;
function updProg(){
  if (prog){
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
  }
  progRaf = null;
}
addEventListener('scroll', () => { if (!progRaf) progRaf = requestAnimationFrame(updProg); }, { passive:true });
updProg();

/* ------------------------------------------------------------
   9. HERO REVEAL LENS.
   On pointermove: --x/--y track the cursor, --r eases 0→110px
   (transition on chrome .2s); the masked layer of tool chips is
   visible only inside the lens; hint fades once used.        */
(function lens(){
  const fig = $('#reveal');
  if (!fig) return;
  const set = (k, v) => fig.style.setProperty(k, v);
  fig.addEventListener('pointerenter', () => { fig.classList.add('rv-open','rv-used'); set('--r','110px'); });
  fig.addEventListener('pointermove', e => {
    const r = fig.getBoundingClientRect();
    set('--x', ((e.clientX - r.left) / r.width * 100).toFixed(2) + '%');
    set('--y', ((e.clientY - r.top) / r.height * 100).toFixed(2) + '%');
  });
  fig.addEventListener('pointerleave', () => { fig.classList.remove('rv-open'); set('--r','0px'); });
  fig.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' '){ e.preventDefault();
      fig.classList.toggle('rv-open'); set('--r', fig.classList.contains('rv-open') ? '110px' : '0px'); }
  });
})();

/* ------------------------------------------------------------
   10. MOBILE MENU (button #menu → header.open)               */
const menuBtn = $('#menu');
if (menuBtn) menuBtn.addEventListener('click', () => {
  const open = $('header').classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});

/* ------------------------------------------------------------
   11. WORK — the cinematic deck.
   The #work section is tall (100svh + RUN*1svh). Scroll position
   drives a continuous value p ∈ [0, chapters):
     • HUD chapter counter + title line-swap (.45s mask reveal)
     • stage list highlight (translate 8px, .35s)
     • progress bar scaleX = p / chapters
     • room colour (--room) crossfades .9s
     • each card's 3D transform (front / behind / outgoing)
   Buttons jump the scroll (via the smooth scroller).          */
const CH = window.CHAPTERS || [];
const RUN = window.RUN || 160;   /* scroll-run in svh units */
(function deck(){
  const stage = $('.chapters');
  const workSec = $('#work');
  if (!stage || !CH.length) return;
  /* the scroll-run length of the stage, in viewport heights */
  workSec.style.setProperty('--run', String(RUN));
  /* build pages */
  const deckEl = $('.deck');
  CH.forEach((c, i) => {
    const page = document.createElement('article');
    page.className = 'page';
    page.dataset.i = i;
    page.style.setProperty('--pc', c.color);
    page.innerHTML = `
      <div class="face">
        <span class="eb" style="color:var(--mute)">0${i+1} — ${c.kind}</span>
        <div class="art"><div class="float"></div>${c.art || ''}</div>
        <div><h3 style="font-size:clamp(22px,2vw,30px)">${c.name}</h3>
        <p class="mut small" style="margin-top:6px">${c.metric}</p></div>
      </div>`;
    deckEl.appendChild(page);
  });
  /* HUD from data */
  const nameEl = $('#ch-name'), subEl = $('#ch-sub'), countEl = $('#ch-count'),
        stagesEl = $('#ch-stages'), noteEl = $('#ch-note'), dotsEl = $('#ch-dots'),
        barEl = $('#ch-bar'), openBtn = $('#ch-open'), repoLink = $('#ch-repo');
  CH.forEach((c, i) => {
    const d = document.createElement('button');
    d.type = 'button'; d.textContent = String(i+1);
    d.addEventListener('click', () => goTo(i));
    dotsEl.appendChild(d);
    const li = document.createElement('li');
    li.innerHTML = `<span>0${i+1}</span> ${c.name}`; li.dataset.i = i;
    stagesEl.appendChild(li);
  });
  stagesEl.addEventListener('click', e => {
    const li = e.target.closest('li');
    if (li) goTo(CH[+li.dataset.i].stageY || 0, true);
  });
  const nameIO = new IntersectionObserver(() => {}, {});
  let cur = -1;
  function setChapter(i){
    if (i === cur) return;
    cur = i;
    const c = CH[i];
    /* ANIMATION: title line swap — old line absolutely positioned (.out),
       new line rises from .6em (.45s cubic-bezier(.16,1,.3,1)) */
    if (nameEl){
      const old = nameEl.querySelector('.rl');
      if (old){
        old.classList.add('out');
        setTimeout(() => old.remove(), 500);
      }
      const line = document.createElement('span');
      line.className = 'rl in';
      line.textContent = c.name;
      nameEl.appendChild(line);
      requestAnimationFrame(() => requestAnimationFrame(() => line.classList.add('in')));
      setTimeout(() => line.classList.remove('out'), 0);
    }
    countEl.textContent = `0${i+1} / 0${CH.length}`;
    subEl.textContent = c.sub;
    noteEl.innerHTML = `<b>${c.noteHead}</b>${c.note}`;
    stage.style.setProperty('--pc', c.color);
    $$('li', stagesEl).forEach((li, k) => {
      li.classList.toggle('on', k === i);
      li.classList.toggle('done', k < i);
    });
    $$('button', dotsEl).forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
    openBtn.textContent = c.cta || 'Read the case study';
    if (repoLink){ repoLink.hidden = !c.repo; if (c.repo){ repoLink.href = c.repo; } }
    blip(560, .05);
  }
  function goTo(i, toStage=false){
    const y = workSec.offsetTop + (toStage ? CH[i].stageY : 0);
    Smooth.scrollTo(toStage ? y : workSec.offsetTop + innerHeight * (i + .5) * RUN / 100, false);
  }
  const nextBtn = $('#ch-next'), prevBtn = $('#ch-prev'), stepBtn = $('#ch-stepbtn');
  if (nextBtn) nextBtn.addEventListener('click', () => goTo(Math.min(cur + 1, CH.length - 1)));
  if (prevBtn) prevBtn.addEventListener('click', () => goTo(Math.max(cur - 1, 0)));
  if (stepBtn) stepBtn.addEventListener('click', () => { if (cur >= 0) goTo(cur, true); });
  openBtn.addEventListener('click', () => { if (CH[cur] && CH[cur].href) location.href = CH[cur].href; });

  /* per-frame driver */
  const pages = $$('.page', deckEl);
  let ticking = false;
  function drive(){
    ticking = false;
    const vh = innerHeight;
    const top = workSec.getBoundingClientRect().top + window.scrollY;
    const total = vh * RUN / 100;
    const p = clamp((window.scrollY - top) / total * CH.length, 0, CH.length - 0.0001);
    setChapter(Math.floor(p));
    const frac = p - Math.floor(p);
    /* progress bar */
    barEl.style.transform = `scaleX(${p / CH.length})`;
    /* card transforms — transform-only, 60fps */
    pages.forEach(page => {
      const i = +page.dataset.i;
      const d = i - p;
      let t;
      if (d <= 0)      t = `translateY(${-120 * Math.min(1, -d)}%) translateY(10%) scale(${1 - Math.min(.15, -d)})`; /* outgoing lifts away */
      else if (d < .02) t = 'translateY(0) scale(1)';
      else              t = `translateZ(${-240 * Math.min(d, 2.2)}px) translateY(${-10 * Math.min(d, 2)}%) scale(${.9}) rotateX(6deg)`;
      page.style.transform = t;
      page.style.opacity = d < -.15 ? String(Math.max(0, 1 + d)) : '';
      page.style.zIndex = String(100 - Math.min(Math.abs(d), 2) * 10 | 0);
    });
  }
  addEventListener('scroll', () => { if (!ticking){ ticking = true; requestAnimationFrame(drive); } }, { passive:true });
  addEventListener('resize', drive);
  drive();
})();

/* ------------------------------------------------------------
   12. MORE PROJECTS — the photo print follows the pointer.
   .pp is position:fixed; the card lerps toward the cursor every
   frame; hovering a row turns it on (scale .72→1, .5s spring)
   and slides the inner strip to that project's photo.        */
(function pp(){
  const pp = $('.pp');
  if (!pp || !FINE) return;
  const card = $('.pp-card', pp);
  const strip = $('.pp-strip', pp);
  let mx = 0, my = 0, x = 0, y = 0, on = false, raf = null;
  $$('.more li').forEach(li => li.addEventListener('pointerenter', () => {
    on = true; pp.classList.add('on');
    const idx = +li.dataset.pp;
    strip.style.transform = `translateY(${-idx * 276}px)`;
    card.style.setProperty('--swing', (idx % 2 ? -1.4 : 1.1) + 'deg');
  }));
  $$('.more').forEach(list => list.addEventListener('pointerleave', () => { on = false; pp.classList.remove('on'); }));
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(step); }, { passive:true });
  function step(){
    x = lerp(x, mx, .12); y = lerp(y, my, .12);
    pp.style.transform = `translate(${x}px, ${y}px)`;
    if (on || Math.abs(x - mx) > .5) raf = requestAnimationFrame(step); else raf = null;
  }
})();

/* ------------------------------------------------------------
   13. PEGBOARD — "point at a project".
   Pressing a project chip lifts exactly the tools used by that
   project (.lift → translateZ(30px) translateY(-6px) + accent
   ring, .35s) and dims the others to .35 opacity.             */
(function pegboard(){
  const board = $('#pegboard');
  if (!board) return;
  const chips = $$('.peg-projects button');
  function pick(btn){
    const proj = btn ? btn.dataset.proj : '';
    chips.forEach(b => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
    $$('.tool', board).forEach(tool => {
      const used = !proj || (tool.dataset.proj || '').split(' ').includes(proj);
      tool.classList.toggle('lift', used && !!proj);
    });
    board.classList.toggle('focus', !!proj);
  }
  chips.forEach(btn => btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    chips.forEach(b => b.setAttribute('aria-pressed','false'));
    pick(on ? btn : null);
    blip(700, .04);
  }));
  pick(null);
  const allBtn = $('#peg-all');
  if (allBtn) allBtn.addEventListener('click', () => {
    const open = board.classList.toggle('all');
    allBtn.setAttribute('aria-expanded', open);
  });
})();

/* ------------------------------------------------------------
   14. ROLES BADGES — click flips the card (rotateY 180deg,
   .95s cubic-bezier(.6,0,.16,1)); hover spins the "turn over"
   arrow (CSS .6s) and runs the badge-art micro-animations (CSS). */
$$('.badge').forEach(badge => {
  const btn = $('.bd-front', badge);
  if (btn) btn.addEventListener('click', () => { badge.classList.toggle('flip'); blip(480, .05); });
  const back = $('.bd-back button.bd-turn', badge);
  if (back) back.addEventListener('click', () => badge.classList.remove('flip'));
});

/* ------------------------------------------------------------
   15. CERTS — segmented filter + coin flip.
   ANIMATION: the segment thumb glides under the active button
   (.42s cubic-bezier(.77,0,.18,1.14)); tapping a coin flips it
   (rotateY 180deg, .6s); filtered-out coins dim to .35.      */
(function certs(){
  const seg = $('#cert-filter');
  if (seg) {
    seg._thumb = seg.querySelector('.seg-thumb') || seg.appendChild(Object.assign(document.createElement('i'), { className:'seg-thumb' }));
    function moveThumb(btn){
      seg._thumb.style.width = btn.offsetWidth + 'px';
      seg._thumb.style.translate = (btn.offsetLeft - 4) + 'px';
    }
    $$('button', seg).forEach(btn => {
      if (btn.classList.contains('seg-thumb')) return;
      btn.addEventListener('click', () => {
        $$('button', seg).forEach(b => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
        moveThumb(btn);
        const f = btn.dataset.f || '';
        $$('.cert').forEach(cert => cert.classList.toggle('off', !!f && cert.dataset.issuer !== f));
      });
      btn.addEventListener('pointerenter', () => { if (btn.getAttribute('aria-pressed')==='true') moveThumb(btn); });
    });
    const active = seg.querySelector('button[aria-pressed=true]');
    requestAnimationFrame(() => active && moveThumb(active));
  }
  $$('.cert-icon').forEach(icon => {
    icon.addEventListener('click', () => { icon.closest('.cert').classList.toggle('flip'); blip(720, .04); });
  });
})();

/* ------------------------------------------------------------
   16. CV LANGUAGE SEGMENT — thumb glides (.42s springy).     */
(function langSeg(){
  const seg = $('.cvside .seg');
  if (!seg) return;
  const thumb = seg.querySelector('.seg-thumb');
  function move(btn){
    thumb.style.width = btn.offsetWidth + 'px';
    thumb.style.translate = (btn.offsetLeft - 4) + 'px';
  }
  $$('button', seg).forEach(btn => btn.addEventListener('click', () => {
    $$('button', seg).forEach(b => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
    move(btn);
  }));
  requestAnimationFrame(() => move(seg.querySelector('button[aria-pressed=true]')));
})();

/* ------------------------------------------------------------
   17. QR PATTERN — decorative module grid (41×41) with the three
   finder squares; a placeholder standing in for a real QR.     */
(function qr(){
  const qr = $('#qr');
  if (!qr) return;
  const n = 41, cells = [];
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const finder = (cx, cy) => {
    for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++){
      const edge = (x === 0 || x === 6 || y === 0 || y === 6);
      const core = (x >= 2 && x <= 4 && y >= 2 && y <= 4);
      const inside = x >= 0 && x <= 6 && y >= 0 && y <= 6;
      cells.push([cx + x, cy + y, inside && (edge || core)]);
    }
  };
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
  const set = new Set(cells.filter(c => c[2]).map(c => c[0] + ',' + c[1]));
  for (let y = 8; y < n - 8; y++) for (let x = 8; x < n - 8; x++){
    if (rnd() > .48) set.add(x + ',' + y);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
    if (set.has(x + ',' + y)){
      const i = document.createElement('i');
      qr.appendChild(i);
    } else {
      qr.appendChild(document.createTextNode(''));
      const i = document.createElement('b');
      i.style.cssText = 'display:block';
      qr.appendChild(i);
    }
  }
})();

/* ------------------------------------------------------------
   18. DRAGGABLE NOTES — pointer drag on .note (grab follows the
   pointer; settle keeps the last translate).                */
$$('.note').forEach(note => {
  let sx = 0, sy = 0, ox = 0, oy = 0, dragging = false;
  note.addEventListener('pointerdown', e => {
    if (!document.documentElement.classList.contains('mo')) return;
    dragging = true; sx = e.clientX; sy = e.clientY;
    note.classList.add('grab'); note.setPointerCapture(e.pointerId);
  });
  note.addEventListener('pointermove', e => {
    if (!dragging) return;
    const ty = oy + (e.clientY - sy), tx = ox + (e.clientX - sx);
    note.style.setProperty('--rot', '0deg');
    note.style.translate = `${tx}px ${ty}px`;
    note.dataset.tx = tx; note.dataset.ty = ty;
  });
  const drop = () => { dragging = false; note.classList.remove('grab'); };
  note.addEventListener('pointerup', drop);
  note.addEventListener('pointercancel', drop);
});

/* ------------------------------------------------------------
   19. THE WALL — each sheet crossfades its paint in dark mode
   (opacity 1.5s); light theme pins the wall to cream (CSS).  */
(function wall(){
  const panels = $$('.wall i');
  if (!panels.length) return;
  const sections = $$('.about-run, main > section');
  const wio = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    const idx = +en.target.dataset.wi;
    panels.forEach(p => p.classList.toggle('on', p === panels[idx % panels.length]));
  }), { threshold: .35 });
  sections.forEach((s, i) => { s.dataset.wi = i; wio.observe(s); });
})();

/* ------------------------------------------------------------
   20. SIGNATURE DRAW — handled by the reveal observer (.in on
   the sheet triggers stroke-dashoffset 1→0 over 1.6s, CSS).  */

/* ------------------------------------------------------------
   21. COPY EMAIL BUTTON                                     */
const copyBtn = $('#cv-copy');
if (copyBtn) copyBtn.addEventListener('click', () => {
  const mail = copyBtn.closest('.cv-mail').querySelector('span').textContent.trim();
  navigator.clipboard && navigator.clipboard.writeText(mail).then(() => {
    copyBtn.textContent = 'Copied';
    setTimeout(() => copyBtn.textContent = 'Copy address', 1600);
  }).catch(() => {});
  blip(840, .04);
});

/* ============================================================
   APPLIED-SITE EXTRAS — Ahmad Fahim's content adapters.
   Appended after the template core; same file scope.
   ============================================================ */

/* ------------------------------------------------------------
   A1. LATEST PROJECTS → the "More projects" list (as the current
   site does): fetched from /api/projects; the static rows already
   in the HTML stay as the fallback if the API is empty.      */
/* Re-bind the photo-print hover for rows injected by the API */
window.ppRebind = function(){
  if (!FINE) return;
  $$('.more li').forEach(li => {
    li.addEventListener('pointerenter', () => {
      const pp = document.querySelector('.pp');
      if (pp) pp.classList.add('on');
    });
    li.addEventListener('pointerleave', () => {
      const pp = document.querySelector('.pp');
      if (pp) pp.classList.remove('on');
    });
  });
};
(function latestProjects(){
  const list = $('#more-list');
  if (!list) return;
  fetch('/api/projects').then(r => r.ok ? r.json() : null).then(projects => {
    if (!projects || !projects.length) return;
    list.innerHTML = projects.slice(0, 6).map((p, i) => {
      const tech = (p.technologies && p.technologies.length ? p.technologies.join(' · ') : 'AI / Python');
      const when = new Date(p.createdAt).toLocaleDateString('en-US', { year:'numeric', month:'short' });
      return `<li data-pp="0"><div class="more-row">
        <a class="more-n" href="projects.html"><span>${p.title}</span></a>
        <div class="more-w">${(p.description || p.title).split(/[.!?]/)[0]}.<small>${when}</small></div>
        <div class="more-m">${tech}<br><i>→</i></div>
      </div></li>`;
    }).join('');
    ppRebind();
  }).catch(() => {});
})();

/* ------------------------------------------------------------
   A2. LATEST ARTICLES → the browser-window cards.
   Fetched from /api/blogs; static cards in the HTML are the
   fallback.                                                    */
(function latestArticles(){
  const grid = $('#articles-grid');
  if (!grid) return;
  fetch('/api/blogs').then(r => r.ok ? r.json() : null).then(blogs => {
    if (!blogs || !blogs.length) return;
    grid.innerHTML = blogs.slice(0, 3).map((b, i) => {
      const when = new Date(b.createdAt).toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
      return `<li class="hf-card art k-tts"><div class="hf-prev">
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 8h24l8 8v40H16z" stroke-linejoin="round"/><path d="M24 26h16M24 34h16M24 42h10"/></svg>
      </div><div class="hf-body">
        <span class="hf-date">${when.toUpperCase()}</span>
        <a class="hf-id" href="blog-detail.html?id=${b.id}">${b.title}</a>
        <p>${(b.excerpt || b.title)}</p>
        <a class="btn" href="blog-detail.html?id=${b.id}" style="justify-self:start;min-height:34px;font-size:13px">Read the article</a>
      </div></li>`;
    }).join('');
    const count = $('#art-count');
    if (count) count.textContent = blogs.length;
  }).catch(() => {});
})();

/* ------------------------------------------------------------
   A3. CONTACT FORM — visual demonstration only (as on the
   current site): submitting shows a note instead of sending.  */
(function contactForm(){
  const form = $('#contact-form');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const note = $('#form-note');
    if (note){
      note.textContent = '* NOTE: THIS FORM IS FOR VISUAL DEMONSTRATION ONLY. REACH OUT VIA LINKEDIN OR GITHUB.';
      setTimeout(() => note.textContent = '* NOTE: THIS FORM IS FOR VISUAL DEMONSTRATION ONLY.', 4000);
    }
    blip(760, .06);
  });
})();

/* ------------------------------------------------------------
   A4. REAL QR — if a module matrix was embedded (window.QRMATRIX),
   render it instead of the decorative pattern.                */
(function realQR(){
  const qr = $('#qr');
  if (!qr || !window.QRMATRIX) return;
  const m = window.QRMATRIX, n = m.length;
  qr.textContent = '';
  qr.style.setProperty('--n', n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
    const c = document.createElement(m[y][x] ? 'i' : 'b');
    if (m[y][x]) c.style.background = '#16181d';
    else { c.style.background = 'transparent'; c.style.display = 'block'; }
    qr.appendChild(c);
  }
})();

/* ------------------------------------------------------------
   A5. HERO PROOF COUNTERS — count-up over 900ms when the hero
   enters (a small nod to the reference's "proof" strip).       */
(function counters(){
  $$('.proof b').forEach(b => {
    const end = +b.textContent || 0;
    if (!end || end < 3) return;
    b.textContent = '0';
    const t0 = performance.now();
    (function tick(t){
      const k = Math.min(1, (t - t0) / 900);
      b.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  });
})();
