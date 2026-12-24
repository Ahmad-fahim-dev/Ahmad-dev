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
   0b. SHARED HELPERS — timeout-guarded JSON fetch + HTML escaper
   + global broken-image fallback (swaps a failed project image to
   its on-brand category placeholder).                      */
function fetchJSON(url, timeout = 6000){
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  return fetch(url, { signal: ctl.signal })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url); return r.json(); })
    .finally(() => clearTimeout(t));
}
function esc(s){
  const d = document.createElement('div');
  d.textContent = s == null ? '' : String(s);
  return d.innerHTML;
}
const CAT_PLACEHOLDER = {
  ml: '/images/projects/placeholder-ml.svg',
  backend: '/images/projects/placeholder-api.svg',
  data: '/images/projects/placeholder-data.svg',
};
addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.fb) return;
  const cat = img.dataset.cat || (img.closest ? (img.closest('[data-cat]') || {}).dataset?.cat : '');
  img.dataset.fb = '1';
  if (cat && CAT_PLACEHOLDER[cat]) img.src = CAT_PLACEHOLDER[cat];
  else img.hidden = true;          /* non-project image: hide gracefully */
}, true);


/* ------------------------------------------------------------
   0. MOTION SWITCH — html.mo gates every animation on the page
   (the reference site's own "Motion" toggle). Persisted.      */
const motionBtn = $('#motion');
function setMotion(on){
  document.documentElement.classList.toggle('mo', on);
  document.documentElement.classList.toggle('live', on);
  if (motionBtn) motionBtn.setAttribute('aria-pressed', on);
  try{ localStorage.setItem('motion', on ? '1' : '0'); }catch(e){}
  /* let the deck (and anything motion-aware) re-render its static/animated state */
  dispatchEvent(new CustomEvent('motionchange', { detail: { on } }));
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
  if (cord) cord.setAttribute('aria-checked', t === 'dark' ? 'true' : 'false');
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
$$('a[href*="#"]').forEach(a => {
  /* both "#id" and "/#id" forms glide smoothly when they stay on this page */
  const url = new URL(a.href, location.href);
  const id = url.hash;
  if (!id || id.length < 2) return;
  const page = url.pathname.replace(/\/index\.html$/, '/');
  if (page !== location.pathname.replace(/\/index\.html$/, '/')) return;
  a.addEventListener('click', e => {
    const el = $(id);
    if (!el) return;
    e.preventDefault();
    Smooth.scrollTo(el.getBoundingClientRect().top + window.scrollY - 0, false);
  });
});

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
(function menu(){
  if (!menuBtn) return;
  const headerEl = menuBtn.closest('header') || $('header');
  function focusables(){ return $$('a, button', headerEl).filter(el => !el.disabled && el.offsetParent !== null); }
  function setMenu(open){
    headerEl.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open);
    if (open){
      const firstLink = $('nav a', headerEl);
      if (firstLink) firstLink.focus();
    } else { menuBtn.focus(); }
  }
  menuBtn.addEventListener('click', () => setMenu(!headerEl.classList.contains('open')));
  /* Escape closes; Tab stays trapped inside the open header */
  addEventListener('keydown', e => {
    if (!headerEl.classList.contains('open')) return;
    if (e.key === 'Escape'){ setMenu(false); return; }
    if (e.key !== 'Tab') return;
    const f = focusables();
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  });
  $$('nav a', headerEl).forEach(a => a.addEventListener('click', () => setMenu(false)));
})();

/* ------------------------------------------------------------
   11. WORK — the cinematic deck, driven by /data/projects.json.
   Each slide shows the project title, summary, tech tags, a
   screenshot and GitHub / Live demo buttons (hidden when the URL
   is empty). The HUD counter and arrows reflect the real slide
   count; arrows also work by keyboard (←/→ while the stage is in
   view) and by horizontal swipe on touch. Vertical scroll keeps
   driving the stage (100svh + RUN*1svh). The fetch has a 6s
   timeout, logs to the console and shows a retry button.    */
const RUN = window.RUN || 160;   /* scroll-run in svh units */
(function deck(){
  const stage = $('.chapters'), workSec = $('#work'), deckEl = $('.deck');
  if (!stage || !deckEl || !workSec) return;
  workSec.style.setProperty('--run', String(RUN));

  const els = {
    name: $('#ch-name'), sub: $('#ch-sub'), count: $('#ch-count'),
    stages: $('#ch-stages'), note: $('#ch-note'), dots: $('#ch-dots'),
    bar: $('#ch-bar'), open: $('#ch-open'), prev: $('#ch-prev'), next: $('#ch-next'),
    gh: $('#ch-gh'), demo: $('#ch-demo'),
  };
  const CAT_LABEL = { ml: 'Machine learning', backend: 'Backend systems', data: 'Data analysis' };
  let CH = [], cur = -1, pages = [];

  function slideHTML(p, i){
    const cat = p.category || 'ml';
    const tags = (p.tags || []).slice(0, 4).map(t => `<span class="ch-tag">${esc(t)}</span>`).join('');
    /* GitHub / Live demo buttons live in the HUD (focusable, announced);
       the aria-hidden deck card stays purely visual */
    return `
      <div class="face">
        <span class="eb" style="color:var(--mute)">0${i + 1} — ${esc(CAT_LABEL[cat] || 'Project')}</span>
        <div class="art"><div class="float"></div><img src="${esc(p.image || '')}" data-cat="${cat}" alt="${esc(p.imageAlt || p.title + ' screenshot')}" width="1280" height="800" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async"></div>
        <div>
          <h3 style="font-size:clamp(18px,1.6vw,24px)">${esc(p.title)}</h3>
          <p class="mut small" style="margin-top:4px">${esc(p.summary || '')}</p>
          <div class="ch-tags">${tags}</div>
        </div>
      </div>`;
  }

  function buildPages(){
    deckEl.textContent = '';
    CH.forEach((p, i) => {
      const page = document.createElement('article');
      page.className = 'page';
      page.dataset.i = i;
      page.style.setProperty('--pc', p.color || '#ff5a1f');
      page.innerHTML = slideHTML(p, i);
      deckEl.appendChild(page);
    });
    pages = $$('.page', deckEl);
  }
  function buildIndex(){
    els.dots.textContent = '';
    els.stages.textContent = '';
    CH.forEach((p, i) => {
      const d = document.createElement('button');
      d.type = 'button'; d.textContent = String(i + 1);
      d.setAttribute('aria-label', 'Go to ' + p.title);
      d.addEventListener('click', () => goTo(i));
      els.dots.appendChild(d);
      const li = document.createElement('li');
      li.innerHTML = `<span>0${i + 1}</span> ${esc(p.title)}`; li.dataset.i = i;
      els.stages.appendChild(li);
    });
  }

  function setChapter(i){
    if (i === cur) return;
    cur = i;
    const p = CH[i];
    /* ANIMATION: title line swap — old line absolutely positioned (.out),
       new line rises from .6em (.45s cubic-bezier(.16,1,.3,1)) */
    if (els.name){
      /* strip the baked static title text once — no ghost line above the real title */
      if (!els.name.dataset.stripped){
        els.name.dataset.stripped = '1';
        [...els.name.childNodes].forEach(n => { if (n.nodeType === Node.TEXT_NODE && n.textContent.trim()) n.remove(); });
      }
      const old = els.name.querySelector('.rl');
      if (old){ old.classList.add('out'); setTimeout(() => old.remove(), 500); }
      const line = document.createElement('span');
      line.className = 'rl in';
      line.textContent = p.title;
      els.name.appendChild(line);
      requestAnimationFrame(() => requestAnimationFrame(() => line.classList.add('in')));
    }
    els.count.textContent = `0${i + 1} / 0${CH.length}`;
    els.sub.textContent = p.summary || '';
    els.note.innerHTML = `<b>${esc((p.tags || []).join(' · ') || 'Project')}</b>${esc(p.year != null ? p.year : '')}`;
    stage.style.setProperty('--pc', p.color || '#ff5a1f');
    $$('li', els.stages).forEach((li, k) => {
      li.classList.toggle('on', k === i);
      li.classList.toggle('done', k < i);
    });
    $$('button', els.dots).forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
    els.open.textContent = 'View in the archive';
    if (els.gh){ els.gh.hidden = !p.github; if (p.github) els.gh.href = p.github; }
    if (els.demo){ els.demo.hidden = !p.demo; if (p.demo) els.demo.href = p.demo; }
    blip(560, .05);
  }

  function goTo(i, toStage = false){
    if (!CH.length) return;
    const y = workSec.offsetTop + (toStage ? 0 : innerHeight * (i + .5) * RUN / 100);
    Smooth.scrollTo(y, false);
  }

  async function load(){
    try {
      const all = await fetchJSON('/data/projects.json');
      CH = (Array.isArray(all) ? all : []).filter(p => p && p.featured !== false);
    } catch (err) {
      CH = [];
      console.error('Carousel: could not load /data/projects.json —', err);
    }
    const retryBtn = $('#ch-retry');
    if (retryBtn) retryBtn.remove();
    if (!CH.length){
      els.note.innerHTML = '<b>Could not load the selected work.</b>The projects data failed to load — retry, or open the full archive.';
      const retry = document.createElement('button');
      retry.type = 'button'; retry.id = 'ch-retry'; retry.className = 'go';
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => load());
      els.prev.parentNode.insertBefore(retry, els.prev);
      return;
    }
    buildPages(); buildIndex(); drive(); setChapter(0);
  }

  /* one-time controls */
  if (els.prev) els.prev.addEventListener('click', () => goTo(Math.max(cur - 1, 0)));
  if (els.next) els.next.addEventListener('click', () => goTo(Math.min(cur + 1, CH.length - 1)));
  if (els.open) els.open.addEventListener('click', () => { const p = CH[cur]; if (p) location.href = 'projects.html#p-' + p.id; });
  els.stages.addEventListener('click', e => { const li = e.target.closest('li'); if (li) goTo(+li.dataset.i, true); });

  /* keyboard: ←/→ while the stage is on screen */
  addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (/^(input|textarea|select|button)$/i.test((document.activeElement || {}).tagName || '')) return;
    if (!CH.length) return;
    const r = workSec.getBoundingClientRect();
    if (r.top > innerHeight * .8 || r.bottom < innerHeight * .2) return;
    e.preventDefault();
    (e.key === 'ArrowRight' ? els.next : els.prev).click();
  });

  /* touch: horizontal swipe = prev/next (vertical scroll keeps driving the deck) */
  let swX = null, swY = null;
  stage.addEventListener('pointerdown', e => { if (e.pointerType === 'touch'){ swX = e.clientX; swY = e.clientY; } }, { passive: true });
  stage.addEventListener('pointerup', e => {
    if (swX === null || e.pointerType !== 'touch') return;
    const dx = e.clientX - swX, dy = e.clientY - swY; swX = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) && CH.length){
      (dx < 0 ? els.next : els.prev).click();
    }
  }, { passive: true });

  /* per-frame driver.
     MOTION GUARD: with the page's motion off (or prefers-reduced-motion),
     the deck swaps chapters without 3D transforms — a static card, no
     float, no mid-flight crossfade. It is the same 'static image' the
     site shows when animation is unavailable. */
  let ticking = false, stageNear = true;
  const motionOK = () => !REDUCED && document.documentElement.classList.contains('mo');
  function drive(){
    ticking = false;
    if (!CH.length) return;
    /* off-screen pause: nothing to compute while the stage is out of view */
    if (!stageNear) return;
    const vh = innerHeight;
    const top = workSec.getBoundingClientRect().top + window.scrollY;
    const total = vh * RUN / 100;
    const p = clamp((window.scrollY - top) / total * CH.length, 0, CH.length - 0.0001);
    setChapter(Math.floor(p));
    els.bar.style.transform = `scaleX(${p / CH.length})`;
    if (!motionOK()){
      /* static presentation: only the active card shows, no transforms */
      pages.forEach(page => {
        const on = +page.dataset.i === cur;
        page.style.transform = '';
        page.style.opacity = on ? '' : '0';
        page.style.zIndex = on ? '3' : '1';
        page.classList.toggle('static', true);
      });
      return;
    }
    pages.forEach(page => page.classList.toggle('static', false));
    /* card transforms — transform/opacity only, 60fps. Visibility is
       discrete: exactly the current chapter's card is full-strength,
       the receding stack rests dim at .18, and the handoff itself is
       a short CSS crossfade — so two card texts never compete */
    pages.forEach(page => {
      const i = +page.dataset.i;
      const d = i - p;
      let t;
      if (d <= 0){
        /* the current card holds at rest through its chapter and only
           lifts away just before the next handoff (last ~8% + after) */
        const past = -d;
        const lift = Math.max(0, past - .92) / .5;
        t = `translateY(${-120 * Math.min(1, lift)}%) translateY(10%) scale(${1 - Math.min(.15, lift)})`;
      }
      else if (d < .02) t = 'translateY(0) scale(1)';
      else              t = `translateZ(${-240 * Math.min(d, 2.2)}px) translateY(${-10 * Math.min(d, 2)}%) scale(${.9}) rotateX(6deg)`;
      page.style.transform = t;
      page.style.opacity = i === cur ? '1' : '.18';
      page.style.zIndex = i === cur ? '99' : String(100 - Math.min(Math.abs(d), 2) * 10 | 0);
    });
  }
  /* pause the whole deck while #work is out of the viewport */
  if ('IntersectionObserver' in window){
    new IntersectionObserver(es => {
      const vis = es.some(e => e.isIntersecting);
      if (vis && !stageNear){ stageNear = true; drive(); }
      else stageNear = vis;
    }, { rootMargin: '25% 0px' }).observe(workSec);
  }
  addEventListener('scroll', () => { if (!ticking){ ticking = true; requestAnimationFrame(drive); } }, { passive: true });
  addEventListener('resize', drive);
  /* re-evaluate when the motion switch flips */
  addEventListener('motionchange', drive);
  load();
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
  if (btn) btn.addEventListener('click', () => {
    const on = badge.classList.toggle('flip');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    blip(480, .05);
  });
  const back = $('.bd-back button.bd-turn', badge);
  if (back) back.addEventListener('click', () => {
    badge.classList.remove('flip');
    if (btn) btn.setAttribute('aria-pressed', 'false');
  });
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
    icon.addEventListener('click', () => {
      const on = icon.closest('.cert').classList.toggle('flip');
      icon.setAttribute('aria-pressed', on ? 'true' : 'false');
      blip(720, .04);
    });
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
   APPLIED-SITE EXTRAS — content adapters for Ahmad Fahim's data.
   Every list and stat is loaded from the static /data files with a
   6s timeout; the baked HTML stays as the no-JS / failed-fetch
   fallback (failures are logged to the console).
   ============================================================ */

const CAT_SHORT = { ml: 'ML · AI', backend: 'APIs · Scale', data: 'Insight' };

/* ------------------------------------------------------------
   A1. LATEST PROJECTS — the "More projects" rows (top 6 by data
   order). Re-binds the photo-print hover for injected rows.    */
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
  fetchJSON('/data/projects.json').then(projects => {
    if (!Array.isArray(projects) || !projects.length) return;
    list.innerHTML = projects.slice(0, 6).map((p, i) => {
      const tail = (p.tags || []).slice(0, 3).join(' · ') + (p.year ? ' · ' + p.year : '');
      return `<li data-pp="${i}" data-cat="${p.category || 'ml'}"><div class="more-row">
        <a class="more-n" href="projects.html#p-${esc(p.id)}"><span>${esc(p.title)}</span></a>
        <div class="more-w">${esc(p.summary)}<small>${esc(tail)}</small></div>
        <div class="more-m">${esc(CAT_SHORT[p.category] || 'ML · AI')}<br><i>→</i></div>
      </div></li>`;
    }).join('');
    ppRebind();
  }).catch(err => console.error('More projects: could not load /data/projects.json —', err));
})();

/* ------------------------------------------------------------
   A2. LATEST ARTICLES — the browser-window cards (3 newest) and
   the live article count in the tab strip.                     */
(function latestArticles(){
  const grid = $('#articles-grid');
  if (!grid) return;
  fetchJSON('/data/articles.json').then(articles => {
    if (!Array.isArray(articles) || !articles.length) return;
    grid.innerHTML = articles.slice(0, 3).map(a => {
      const when = new Date(a.date + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      return `<li class="hf-card art k-tts"><div class="hf-prev">
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 8h24l8 8v40H16z" stroke-linejoin="round"/><path d="M24 26h16M24 34h16M24 42h10"/></svg>
        <img class="hf-art" src="/images/articles/${esc(a.slug)}.webp" alt="${esc(a.coverAlt || 'Cover photo for ' + a.title)}" width="1200" height="675" loading="lazy" decoding="async">
      </div><div class="hf-body">
        <span class="hf-date">${when.toUpperCase()}</span>
        <a class="hf-id" href="blog/${esc(a.slug)}.html">${esc(a.title)}</a>
        <p>${esc(a.excerpt)}</p>
        <a class="btn" href="blog/${esc(a.slug)}.html" style="justify-self:start;min-height:34px;font-size:13px">Continue reading</a>
      </div></li>`;
    }).join('');
    const count = $('#art-count');
    if (count) count.textContent = String(articles.length);
  }).catch(err => console.error('Latest articles: could not load /data/articles.json —', err));
})();

/* ------------------------------------------------------------
   A3. CONTACT FORM — posts to FORM_ENDPOINT (the Express
   /api/contact route; a Formspree/Web3Forms URL works too).
   States are announced in the #form-status aria-live line;
   the hidden honeypot silently discards bots (mirrored to
   the server, which drops non-empty "website" values).     */
const FORM_ENDPOINT = '/api/contact';   /* Express endpoint; a Formspree URL (https://formspree.io/f/xxxxxxxx) works too */
(function contactForm(){
  const form = $('#contact-form');
  if (!form) return;
  const status = $('#form-status');
  const btn = form.querySelector('button[type=submit]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (status) status.textContent = '';
    /* honeypot: humans never see or fill #form-gotcha */
    const trap = form.querySelector('#form-gotcha');
    if (trap && trap.value){ form.reset(); return; }
    if (!form.checkValidity()){ form.reportValidity(); return; }
    const label = btn ? btn.textContent : 'Send message';
    if (btn){ btn.disabled = true; btn.textContent = 'Sending…'; }
    if (status) status.textContent = 'Sending your message…';
    try {
      if (FORM_ENDPOINT === 'TODO') throw new Error('FORM_ENDPOINT is still the TODO placeholder — set it at the top of the A3 block in assets/site.js');
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: $('#sender-name').value,
          email: $('#sender-email').value,
          message: $('#sender-message').value,
          /* honeypot mirror: server drops submissions where this is non-empty */
          website: (trap && trap.value) ? trap.value : '',
        }),
        signal: ctl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      if (status) status.textContent = 'Message sent — thank you. I will get back to you soon.';
      form.reset();
      /* Confirmation page: a successful send lands on /thank-you.html.
         (Formspree's own _next is not needed — this redirect covers it.) */
      window.location.assign('/thank-you.html');
    } catch (err) {
      console.error('Contact form: message could not be sent —', err);
      if (status) status.textContent = 'Could not send the message just now — please reach me on LinkedIn or GitHub instead.';
    } finally {
      if (btn){ btn.disabled = false; btn.textContent = label; }
    }
  });
})();

/* ------------------------------------------------------------
   A4. HERO PROOF STATS — computed from the data files, not
   hard-coded: projects (→ #work), articles (→ #articles) and the
   live count of tools on the pegboard (→ #skills). Count-up over
   900ms when the hero enters.                                 */
(function heroStats(){
  const bs = $$('.proof b');
  if (!bs.length) return;
  Promise.all([
    fetchJSON('/data/projects.json').catch(err => { console.error('Hero stats: projects failed —', err); return null; }),
    fetchJSON('/data/articles.json').catch(err => { console.error('Hero stats: articles failed —', err); return null; }),
  ]).then(([projects, articles]) => {
    const values = [
      Array.isArray(projects) ? projects.length : null,
      Array.isArray(articles) ? articles.length : null,
      $$('.tool').length || null,
    ];
    values.forEach((v, i) => { if (bs[i] && v != null) bs[i].dataset.target = String(v); });
    $$('.proof b').forEach(b => {
      const end = +(b.dataset.target || b.textContent) || 0;
      if (!end || end < 3) return;
      b.textContent = '0';
      const t0 = performance.now();
      (function tick(t){
        const k = Math.min(1, (t - t0) / 900);
        b.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  });
})();

/* ---------- Phase 3 a11y: skip-link target + keyboard focus (index) ----------
   #main becomes programmatically focusable so skip links move real focus;
   contact inputs regain a strong :focus-visible outline; the mock search
   chip text is darkened to pass WCAG AA contrast on its light chip. */
(function phase3A11y(doc){
  var m = doc.getElementById('main');
  if (m && !m.hasAttribute('tabindex')) m.setAttribute('tabindex', '-1');
  if (!doc.getElementById('a11y-focus-guard')) {
    var st = doc.createElement('style');
    st.id = 'a11y-focus-guard';
    st.textContent = 'main:focus,main:focus-visible{outline:none}'
      + '.cform input:focus-visible,.cform textarea:focus-visible{outline:2px solid var(--acc);outline-offset:2px;border-radius:14px}'
      + '.hf-search{color:#6b7280}';
    doc.head.appendChild(st);
  }
})(document);
