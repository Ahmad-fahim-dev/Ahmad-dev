/*
 * ANIMATION LAYER — Ahmad Fahim Portfolio (vintage editorial motion)
 * Vanilla JS, no dependencies.
 *
 *  - Masked line-by-line reveal for the big editorial titles
 *  - Typewriter effect for the hero subtitle (layout-stable via ghost span)
 *  - IntersectionObserver scroll-reveal engine with per-grid stagger
 *  - MutationObserver support for API-injected cards (projects / articles)
 *  - Scroll-spy navigation highlighting + reading progress bar
 *  - ARIA landmark repair (main/banner/contentinfo) on div-wrapped pages
 *
 * Degrades gracefully: hidden initial states only apply while <html>
 * carries .has-animations (set below), so a no-JS visit renders the
 * page fully visible. prefers-reduced-motion disables all motion.
 */
(function () {
    'use strict';

    var doc = document;

    var reduceMotion = false;
    try {
        reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (err) { /* very old engines */ }

    /* The Motion switch (shared with the homepage): motion is on unless the
       visitor prefers reduced motion or explicitly turned it off. */
    var motionOff = false;
    try {
        motionOff = window.localStorage.getItem('motion') === '0';
    } catch (err) { /* storage unavailable */ }
    var motionOn = !reduceMotion && !motionOff;

    // Gate every hidden initial state behind this class. Without JS the
    // page stays fully visible and static.
    if (motionOn) doc.documentElement.classList.add('has-animations');

    /* Bind the Motion toggle button when a page provides one. */
    var motionBtn = doc.getElementById('motion-toggle');
    if (motionBtn) {
        motionBtn.setAttribute('aria-pressed', motionOn ? 'true' : 'false');
        motionBtn.textContent = motionOn ? 'Motion: on' : 'Motion: off';
        motionBtn.addEventListener('click', function () {
            var on = doc.documentElement.classList.toggle('has-animations');
            try {
                window.localStorage.setItem('motion', on ? '1' : '0');
            } catch (err) { }
            motionBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
            motionBtn.textContent = on ? 'Motion: on' : 'Motion: off';
        });
    }

    /* ------------------------------------------------------------------ */
    /* Scroll-reveal engine                                               */
    /* ------------------------------------------------------------------ */

    var observer = null;
    if ('IntersectionObserver' in window && !reduceMotion) {
        observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                var el = entry.target;
                el.classList.add('is-visible');
                observer.unobserve(el);
                // Once the reveal transition has settled, strip the reveal
                // hooks so hover transitions feel snappy again.
                var delay = parseFloat(el.style.getPropertyValue('--reveal-delay')) || 0;
                window.setTimeout(function () {
                    el.removeAttribute('data-reveal');
                    el.classList.remove('is-visible');
                }, 2000 + delay * 1000);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    }

    function revealEl(el, variant, delay) {
        if (!el || el.hasAttribute('data-reveal')) return;
        el.setAttribute('data-reveal', variant || '');
        if (delay) el.style.setProperty('--reveal-delay', delay.toFixed(2) + 's');
        if (observer) {
            observer.observe(el);
        } else {
            // Reduced motion or no support: show immediately.
            el.classList.add('is-visible');
        }
    }

    function initStaticReveals() {
        // Section headings
        doc.querySelectorAll('section h2').forEach(function (h2) {
            revealEl(h2, '', 0);
        });

        // About columns slide in from opposite sides
        revealEl(doc.querySelector('.about-intro'), 'left', 0);
        revealEl(doc.querySelector('.about-text'), 'right', 0.12);

        // Skill cards cascade
        doc.querySelectorAll('.skill-card').forEach(function (card, i) {
            revealEl(card, '', Math.min(i * 0.08, 0.48));
        });

        // Static / fallback editorial blocks (pair-wise stagger)
        doc.querySelectorAll('.editorial-grid > .editorial-block').forEach(function (block, i) {
            revealEl(block, '', (i % 2) * 0.12);
        });

        // Contact columns from opposite sides
        revealEl(doc.querySelector('.contact-info'), 'left', 0);
        revealEl(doc.querySelector('.contact-form'), 'right', 0.15);

        // Footer
        revealEl(doc.querySelector('.page-wrapper > footer'), '', 0);
    }

    /* ------------------------------------------------------------------ */
    /* Dynamic content (cards injected from the API)                      */
    /* ------------------------------------------------------------------ */

    function watchDynamicContent() {
        if (!('MutationObserver' in window)) return;
        doc.querySelectorAll('.editorial-grid, #blog-container').forEach(function (container) {
            if (container.dataset.animWatched) return;
            container.dataset.animWatched = '1';
            new MutationObserver(function () {
                var nodes = container.querySelectorAll(
                    '.editorial-block:not([data-reveal]), article:not([data-reveal])'
                );
                nodes.forEach(function (node, i) {
                    revealEl(node, '', Math.min(i * 0.1, 0.4));
                });
            }).observe(container, { childList: true });
        });
    }

    /* ------------------------------------------------------------------ */
    /* Big editorial titles — wrap each line in an overflow mask          */
    /* ------------------------------------------------------------------ */

    function maskTitleLines() {
        var titles = doc.querySelectorAll(
            '.hero .huge-title, #blog-header .huge-title, #projects-header .huge-title'
        );
        titles.forEach(function (title) {
            if (title.dataset.maskDone) return;
            var parts = title.innerHTML.split(/<br\s*\/?>/i);
            title.innerHTML = parts.map(function (part) {
                var line = part.trim();
                if (!line) return '';
                return '<span class="title-mask"><span class="title-line">' + line + '</span></span>';
            }).join('');
            title.dataset.maskDone = '1';
        });
    }

    /* ------------------------------------------------------------------ */
    /* Typewriter for the hero subtitle                                  */
    /* ------------------------------------------------------------------ */

    function initTypewriter() {
        var el = doc.querySelector('.hero .subtitle');
        if (!el || !motionOn) return;

        var full = el.textContent;
        el.textContent = '';

        // Invisible ghost keeps the exact final layout while typing,
        // so nothing shifts around as characters appear.
        var ghost = doc.createElement('span');
        ghost.className = 'typing-ghost';
        ghost.textContent = full;

        var live = doc.createElement('span');
        live.className = 'typing-live typing';
        live.setAttribute('aria-hidden', 'true');

        el.appendChild(ghost);
        el.appendChild(live);

        var i = 0;
        (function step() {
            if (i > full.length) {
                live.textContent = full;
                live.classList.remove('typing');
                return;
            }
            live.textContent = full.slice(0, i);
            i += 1;
            window.setTimeout(step, 26 + Math.random() * 46);
        })();
    }

    /* ------------------------------------------------------------------ */
    /* Scroll-spy for in-page navigation                                  */
    /* ------------------------------------------------------------------ */

    function initScrollSpy() {
        if (!observer || !motionOn) return;
        var links = doc.querySelectorAll('.nav-links a[href^="#"]');
        if (!links.length) return;

        var map = {};
        var sections = [];
        links.forEach(function (a) {
            var id = a.getAttribute('href').slice(1);
            var sec = id ? doc.getElementById(id) : null;
            if (sec) {
                map['#' + id] = a;
                sections.push(sec);
            }
        });
        if (!sections.length) return;

        var spy = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                Object.keys(map).forEach(function (key) {
                    map[key].classList.toggle('active', key === '#' + entry.target.id);
                });
            });
        }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });

        sections.forEach(function (sec) { spy.observe(sec); });
    }

    /* ------------------------------------------------------------------ */
    /* Reading progress bar (top rule)                                    */
    /* ------------------------------------------------------------------ */

    function initReadingProgress() {
        if (!motionOn) return;
        var bar = doc.createElement('div');
        bar.className = 'reading-progress';
        bar.setAttribute('aria-hidden', 'true');
        doc.body.appendChild(bar);

        var queued = false;
        function paint() {
            queued = false;
            var root = doc.documentElement;
            var max = root.scrollHeight - root.clientHeight;
            bar.style.width = (max > 0 ? (root.scrollTop / max) * 100 : 0) + '%';
        }
        window.addEventListener('scroll', function () {
            if (!queued) {
                queued = true;
                window.requestAnimationFrame(paint);
            }
        }, { passive: true });
        paint();
    }

    /* ------------------------------------------------------------------ */
    /* Site-navigation enrichment                                          */
    /*                                                                    */
    /* Newer pages (Services, Résumé, Testimonials, Privacy) are baked   */
    /* into the nav/footer of pages that ship them statically. For every  */
    /* older page that shares the standard header/footer, the links are   */
    /* injected here instead — one script, uniform navigation everywhere. */
    /* ------------------------------------------------------------------ */

    function enrichNavigation() {
        // Navbar: add a Services link before the Articles entry.
        doc.querySelectorAll('nav .nav-links').forEach(function (links) {
            if (links.querySelector('a[href="/services.html"]')) return;
            var anchor = links.querySelector('a[href="/blog.html"]');
            var link = doc.createElement('a');
            link.href = '/services.html';
            link.textContent = 'Services';
            if (anchor) links.insertBefore(link, anchor);
            else links.appendChild(link);
        });

        // Navbar: the standalone About page now exists, so point the About
        // entry there instead of the homepage anchor. Pages already linking
        // /about.html, and the homepage's own section nav, are left alone.
        doc.querySelectorAll('nav .nav-links a[href="/#about"]').forEach(function (a) {
            a.setAttribute('href', '/about.html');
        });

        // Footer: append the newer pages to the archive row.
        doc.querySelectorAll('footer a[href="/projects.html"]').forEach(function (a) {
            var holder = a.parentNode;
            if (!holder || holder.querySelector('a[href="/services.html"]')) return;
            // Let the longer row wrap cleanly on narrow screens.
            var foot = holder.parentNode;
            if (foot && foot.tagName === 'FOOTER') {
                foot.style.flexWrap = 'wrap';
                foot.style.rowGap = '12px';
            }
            [
                ['/services.html', 'Services'],
                ['/resume.html', 'Resume'],
                ['/testimonials.html', 'Testimonials'],
                ['/privacy.html', 'Privacy']
            ].forEach(function (item) {
                holder.appendChild(doc.createTextNode(' \u00b7 '));
                var l = doc.createElement('a');
                l.href = item[0];
                l.textContent = item[1];
                holder.appendChild(l);
            });
        });

        // Footer: prepend an About link to the archive row, skipped when
        // the footer already carries one.
        doc.querySelectorAll('footer a[href="/projects.html"]').forEach(function (a) {
            var holder = a.parentNode;
            if (!holder || holder.querySelector('a[href="/about.html"]')) return;
            var about = doc.createElement('a');
            about.href = '/about.html';
            about.textContent = 'About';
            holder.insertBefore(about, a);
            holder.insertBefore(doc.createTextNode(' \u00b7 '), a);
        });
    }

    /* ------------------------------------------------------------------ */
    /* Landmark repair                                                    */
    /*                                                                    */
    /* Older pages wrap the whole page in <div class="page-wrapper">,     */
    /* so assistive tech sees no main/banner/contentinfo landmarks. A    */
    /* guarded pass upgrades the wrapper and its header/footer with the  */
    /* equivalent ARIA roles. The homepage ships a real <main> and        */
    /* body-level header/footer, which keep their implicit roles and     */
    /* are skipped by the guards below.                                  */
    /* ------------------------------------------------------------------ */

    function fixLandmarks() {
        var main = doc.getElementById('main');
        if (main && main.tagName === 'DIV' && !main.hasAttribute('role')) {
            main.setAttribute('role', 'main');
        }
        var header = doc.querySelector('.page-wrapper > header');
        if (header && !header.hasAttribute('role')) {
            header.setAttribute('role', 'banner');
        }
        var footer = doc.querySelector('.page-wrapper > footer');
        if (footer && !footer.hasAttribute('role')) {
            footer.setAttribute('role', 'contentinfo');
        }
        // CMS article bodies open with a display <h1> that echoes the
        // real title above .blog-content. Keep the visuals, drop the
        // duplicate heading semantics (text stays available to AT).
        doc.querySelectorAll('.blog-content h1').forEach(function (h) {
            if (!h.hasAttribute('role')) h.setAttribute('role', 'presentation');
        });
    }

    /* ------------------------------------------------------------------ */
    /* Current-page marking                                               */
    /*                                                                    */
    /* Pages highlight their own nav entry with .active; assistive tech  */
    /* reads the same state from aria-current="page". Marked here so    */
    /* one script covers every page, and guarded so markup that already  */
    /* carries the attribute is left untouched. Blog articles credit the */
    /* Articles entry; project dossiers credit Work.                     */
    /* ------------------------------------------------------------------ */

    function markCurrentNav() {
        var path = location.pathname;
        var wanted = '';
        if (path === '/about.html') {
            wanted = '/about.html';
        } else if (path === '/projects.html' || path === '/project-detail.html') {
            wanted = '/projects.html';
        } else if (path === '/blog.html' || path.indexOf('/blog/') === 0) {
            wanted = '/blog.html';
        } else if (path === '/services.html') {
            wanted = '/services.html';
        }
        if (!wanted) return;
        doc.querySelectorAll('nav .nav-links a[href="' + wanted + '"]')
            .forEach(function (a) {
                if (!a.hasAttribute('aria-current')) {
                    a.setAttribute('aria-current', 'page');
                }
            });
    }

    /* ------------------------------------------------------------------ */
    /* Pull-cord switch state (homepage only)                             */
    /*                                                                    */
    /* The cord is a role="switch", so its aria-checked must mirror the   */
    /* theme. assets/site.js owns the theme and flips <html data-theme>; */
    /* this shared layer mirrors it whenever it changes, whatever the     */
    /* boot order of the two scripts.                                     */
    /* ------------------------------------------------------------------ */

    function syncCordSwitch() {
        var cordBtn = doc.getElementById('cord');
        if (!cordBtn) return;
        var sync = function () {
            cordBtn.setAttribute('aria-checked',
                doc.documentElement.dataset.theme === 'dark' ? 'true' : 'false');
        };
        sync();
        if ('MutationObserver' in window) {
            new MutationObserver(sync).observe(doc.documentElement, {
                attributes: true,
                attributeFilter: ['data-theme']
            });
        }
    }

    /* ------------------------------------------------------------------ */

    function init() {
        enrichNavigation();
        markCurrentNav();
        fixLandmarks();
        syncCordSwitch();
        maskTitleLines();
        initTypewriter();
        initStaticReveals();
        watchDynamicContent();
        initScrollSpy();
        initReadingProgress();
    }

    if (doc.readyState === 'loading') {
        doc.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

/* ---------- Phase 3 a11y: skip-link focus target + focus guards ----------
   The skip link targets #main. Making <main> programmatically focusable
   (tabindex=-1) lets every browser move real focus there on skip, and the
   injected rule keeps the huge block outline from flashing while doing so. */
(function phase3A11y(doc){
  var m = doc.getElementById('main');
  if (m && !m.hasAttribute('tabindex')) m.setAttribute('tabindex', '-1');
  if (!doc.getElementById('a11y-focus-guard')) {
    var st = doc.createElement('style');
    st.id = 'a11y-focus-guard';
    st.textContent = 'main:focus,main:focus-visible{outline:none}';
    doc.head.appendChild(st);
  }
})(document);
