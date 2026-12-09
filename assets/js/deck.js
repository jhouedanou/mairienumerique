/* The presentation: phone menu, current section, ticker pause, live demos, then motion.
   Everything works without this file; motion only runs when GSAP loads and the visitor allows motion.
   Motion jobs, one per section:
   - hero: the three sentences rise, then the Dohi stamp lands on the rumour (the identity moment);
   - gbairai: the 2013 and 2021 bars grow, so "three times more" is seen, not read;
   - verdict: pinned, the scroll walks question, check, verdict, so the mayor sees the whole loop;
   - canal: the phone figures count up once;
   - steps: the orange line follows the reading from step 0 to step 5.
   Each one ends on a still, readable frame. */
(function () {
  'use strict';
  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------ phone menu */
  var nav = $('#nav'), menuBtn = $('#menu-btn');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  menuBtn.addEventListener('click', function () {
    var open = menuBtn.getAttribute('aria-expanded') !== 'true';
    setMenu(open);
    if (open) $('#nav-links a').focus();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); }
  });
  $$('#nav-links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  /* ------------------------------------------------------------ current section and reading progress */
  var links = $$('#nav-links a');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) {
          if (a.getAttribute('href') === '#' + en.target.id) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach(function (a) { var t = $(a.getAttribute('href')); if (t) io.observe(t); });
  }
  var bar = $('.progress');
  function progress() {
    var max = d.scrollHeight - window.innerHeight;
    bar.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : 0);
  }
  window.addEventListener('scroll', progress, { passive: true });
  progress();

  /* ------------------------------------------------------------ ticker: a pause control, and no movement when motion is reduced */
  var ticker = $('#ticker'), tb = $('#ticker-btn');
  if (reduce) tb.hidden = true;
  tb.addEventListener('click', function () {
    var paused = !ticker.classList.contains('is-paused');
    ticker.classList.toggle('is-paused', paused);
    $('span', tb).textContent = paused ? 'Reprendre le défilement' : 'Mettre en pause';
  });

  /* ------------------------------------------------------------ demo frames: scale the real screens to fit */
  var frameApp = $('#frame-app');
  function fitApp() {
    var room = Math.min(window.innerHeight - 200, 760);
    var s = Math.max(0.62, Math.min(1, room / 844));
    if (window.innerWidth < 460) s = Math.min(s, (window.innerWidth - 32) / 390);
    frameApp.style.setProperty('--s', s.toFixed(3));
  }
  function fitTool(box) {
    var w = box.clientWidth;
    if (w < 700) { box.classList.add('is-fluid'); box.style.removeProperty('--s'); }
    else { box.classList.remove('is-fluid'); box.style.setProperty('--s', (w / 1280).toFixed(4)); }
  }
  var tools = $$('[data-tool]');
  function fitAll() { fitApp(); tools.forEach(fitTool); }
  window.addEventListener('resize', fitAll);
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(function () { tools.forEach(fitTool); }); tools.forEach(function (b) { ro.observe(b); }); }
  fitAll();

  /* ------------------------------------------------------------ demo controls (postMessage to the real app and tools) */
  var appFrame = $('#app-frame'), agentFrame = $('#agent-frame');
  function post(frame, msg) { try { frame.contentWindow.postMessage(msg, '*'); } catch (e) { /* frame not ready */ } }
  var chips = $$('[data-goto]');
  function markScreen(id) {
    var key = /^signaler|^envoye/.test(id) ? 'signaler-1' : (id === 'rumeur' ? 'verifier' : (/^recompenses|^quartiers|^parrainer/.test(id) ? 'moi' : id));
    chips.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.goto === key ? 'true' : 'false'); });
  }
  chips.forEach(function (b) {
    b.addEventListener('click', function () { post(appFrame, { type: 'cpd:goto', screen: b.dataset.goto }); markScreen(b.dataset.goto); });
  });
  $('[data-app-demo]').addEventListener('click', function () { post(appFrame, { type: 'cpd:demo', name: 'signaler' }); markScreen('signaler-1'); });

  var agentBase = 'outils/agent.html?embed=1';
  var status = $('#agent-status');
  $$('[data-agent]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.agent === 'signalements') {
        agentFrame.src = agentBase + '#signalements';
        status.textContent = '';
        return;
      }
      if (!/#publier$/.test(agentFrame.src) && /#/.test(agentFrame.src)) agentFrame.src = agentBase + '#publier';
      status.textContent = 'Publication dans la démo…';
      setTimeout(function () { post(agentFrame, { type: 'cpd:publish' }); }, 250);
    });
  });
  window.addEventListener('message', function (e) {
    var m = e.data || {};
    if (appFrame && e.source === appFrame.contentWindow && m.type === 'cpd:screen') markScreen(m.screen);
    if (agentFrame && e.source === agentFrame.contentWindow && m.type === 'cpd:published') {
      status.textContent = 'Publié : les quatre aperçus sont passés au vert.';
    }
  });

  /* ------------------------------------------------------------ motion */
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (reduce || !gsap || !ST) return;
  gsap.registerPlugin(ST);

  // Smooth scroll gives the pinned verdict its weight. Anchor links go through it and still move focus.
  if (window.Lenis) {
    var lenis = new window.Lenis({ lerp: 0.12, virtualScroll: function (data) { return onWheel(data); } });
    d.classList.add('lenis');
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href'), t = id.length > 1 && $(id);
        if (!t) return;
        e.preventDefault();
        lenis.scrollTo(t, {
          // Lenis already subtracts the page's scroll-padding-top (80px, the nav height), so no offset here.
          onComplete: function () {
            if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
            t.focus({ preventScroll: true });
          }
        });
        history.pushState(null, '', id);
      });
    });

    /* Section by section, like a slider that stays vertical: one wheel gesture lands on the top of the next section.
       A section taller than the screen (or the pinned verdict) is read freely, and stops at its own end before moving on.
       Phones keep native scroll with a light CSS snap (deck.css). */
    var locked = false, lastWheel = 0;
    function offset() { return parseFloat(getComputedStyle(d).scrollPaddingTop) || 0; }
    function units() {
      var off = offset(), vh = window.innerHeight, y0 = window.scrollY;
      var els = $$('main > section, main > .pin-spacer > section').map(function (s) {
        return s.parentNode.classList.contains('pin-spacer') ? s.parentNode : s;
      });
      var foot = $('.footer');
      if (foot) els.push(foot);
      return els.map(function (el) {
        var r = el.getBoundingClientRect(), top = Math.min(lenis.limit, Math.max(0, r.top + y0 - off));
        return { top: top, end: Math.min(r.bottom + y0 - vh, lenis.limit), tall: r.bottom + y0 - vh > top + 4 };
      });
    }
    // Where one step in a direction goes: 'free' lets Lenis scroll inside a tall section, a number is a snap target.
    function plan(dir, amount) {
      var u = units(), y = lenis.targetScroll, i = 0;
      u.forEach(function (s, k) { if (s.top <= y + 2) i = k; });
      var c = u[i];
      if (dir > 0) {
        if (c.tall && y < c.end - 2) return y + amount >= c.end ? c.end : 'free';
        return u[i + 1] ? u[i + 1].top : 'free';
      }
      if (c.tall && y > c.top + 2) return y - amount <= c.top ? c.top : 'free';
      if (y > c.top + 2) return c.top;
      if (!u[i - 1]) return 'free';
      return u[i - 1].tall ? u[i - 1].end : u[i - 1].top;
    }
    function go(target) {
      locked = true;
      var done = false;
      function release() {
        if (done) return;
        // Wait for the trackpad's inertia to die down, so one gesture moves one section.
        if (Date.now() - lastWheel < 180) { setTimeout(release, 60); return; }
        done = true; locked = false;
      }
      lenis.scrollTo(target, { duration: 0.9, easing: function (t) { return 1 - Math.pow(1 - t, 4); }, onComplete: release });
      setTimeout(function () { if (!done) { lastWheel = 0; release(); } }, 1600);
    }
    function onWheel(data) {
      var e = data.event;
      if (!e || e.type !== 'wheel' || e.ctrlKey) return true;
      if (e.target && e.target.closest && e.target.closest('[data-lenis-prevent]')) return true;
      if (Math.abs(data.deltaY) < Math.abs(data.deltaX)) return true;
      lastWheel = Date.now();
      if (locked) { e.preventDefault(); return false; }
      if (Math.abs(data.deltaY) < 2) return true;
      var to = plan(data.deltaY > 0 ? 1 : -1, Math.abs(data.deltaY));
      if (to === 'free') return true;
      e.preventDefault();
      go(to);
      return false;
    }
    // Page Down, Page Up and Space follow the same steps.
    document.addEventListener('keydown', function (e) {
      var k = e.key, dir = k === 'PageDown' || (k === ' ' && !e.shiftKey) ? 1 : k === 'PageUp' || (k === ' ' && e.shiftKey) ? -1 : 0;
      if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target.closest('input, textarea, select, button, [contenteditable], iframe')) return;
      e.preventDefault();
      if (locked) return;
      var step = window.innerHeight * 0.8, to = plan(dir, step);
      if (to === 'free') lenis.scrollTo(Math.max(0, Math.min(lenis.limit, lenis.targetScroll + dir * step)));
      else go(to);
    });
  }

  // Hero: the sentences, then the stamp lands on the rumour.
  var intro = gsap.timeline({ defaults: { ease: 'power4.out' } });
  intro.from('.hero-h .line > span', { yPercent: 108, duration: 1, stagger: 0.12 })
    .from('.bubble', { opacity: 0, y: 32, rotate: -8, duration: 0.8 }, 0.25)
    .from('.hero .lead, .hero .ctas', { opacity: 0, y: 16, duration: 0.7, stagger: 0.1 }, 0.55)
    .fromTo('[data-stamp]', { scale: 2.8, opacity: 0, rotate: -28 }, { scale: 1, opacity: 1, rotate: -9, duration: 0.42, ease: 'back.out(2)' }, 1.05)
    .fromTo('.scene', { x: 0 }, { x: 4, duration: 0.05, repeat: 3, yoyo: true, ease: 'none' }, 1.42)
    .from('.answer', { opacity: 0, y: 28, duration: 0.7 }, 1.55)
    .from('.facts > div', { opacity: 0, y: 20, duration: 0.6, stagger: 0.1 }, 1.4);

  // Headings arrive once as they enter.
  $$('.h2').forEach(function (h) {
    gsap.from(h, { y: 48, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
  });

  // Gbairai: the two bars.
  gsap.from('.cmp-bar i', { scaleX: 0, duration: 1.3, ease: 'power3.out', stagger: 0.3, scrollTrigger: { trigger: '.compare', start: 'top 75%', once: true } });

  // Verdict: pinned on wide screens, a simple reveal elsewhere.
  var beats = $$('.beat');
  function setBeat(n) { beats.forEach(function (b, i) { b.classList.toggle('is-on', i < n); }); }
  var mm = gsap.matchMedia();
  mm.add('(min-width: 1081px)', function () {
    setBeat(1);
    var tl = gsap.timeline({
      scrollTrigger: {
        trigger: '#verdict', start: 'top top', end: '+=1500', pin: true, scrub: 0.6,
        onUpdate: function (self) { setBeat(self.progress < 0.3 ? 1 : self.progress < 0.62 ? 2 : 3); }
      }
    });
    tl.fromTo('[data-verdict-stamp]', { scale: 3, opacity: 0, rotate: -32 }, { scale: 1, opacity: 1, rotate: -9, ease: 'power4.in', duration: 0.22 }, 0.3)
      .from('[data-verdict-answer]', { opacity: 0, y: 32, duration: 0.22 }, 0.5)
      .from('[data-verdict-chips] li', { opacity: 0, y: 12, stagger: 0.03, duration: 0.12 }, 0.68)
      .to({}, { duration: 0.2 });
    return function () { setBeat(3); };
  });
  mm.add('(max-width: 1080px)', function () {
    setBeat(3);
    gsap.fromTo('[data-verdict-stamp]', { scale: 2.6, opacity: 0, rotate: -28 }, { scale: 1, opacity: 1, rotate: -9, duration: 0.45, ease: 'back.out(2)', scrollTrigger: { trigger: '.doc', start: 'top 70%', once: true } });
  });

  // Canal: the figures count up once.
  $$('.statbox dd').forEach(function (dd) {
    var m = dd.textContent.match(/^(\d+),(\d)\s*(.*)$/);
    if (!m) return;
    var to = parseFloat(m[1] + '.' + m[2]), unit = m[3], o = { v: 0 }, final = dd.textContent;
    ST.create({
      trigger: dd, start: 'top 85%', once: true,
      onEnter: function () {
        gsap.to(o, {
          v: to, duration: 1.4, ease: 'power2.out',
          onUpdate: function () { dd.textContent = o.v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' ' + unit; },
          onComplete: function () { dd.textContent = final; }
        });
      }
    });
  });

  // Journeys: the big numbers drift a little slower than the page.
  $$('.num').forEach(function (n) {
    gsap.to(n, { yPercent: -35, ease: 'none', scrollTrigger: { trigger: n.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Steps: the line follows the reading.
  gsap.fromTo('#steps', { '--k': 0 }, { '--k': 1, ease: 'none', scrollTrigger: { trigger: '#steps', start: 'top 80%', end: 'bottom 55%', scrub: true } });
  gsap.from('.step', { opacity: 0, y: 24, stagger: 0.08, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '#steps', start: 'top 80%', once: true } });

  // Start: the three moves, in order.
  gsap.from('.start-steps li', { opacity: 0, y: 24, stagger: 0.12, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: '.start-steps', start: 'top 85%', once: true } });

  window.addEventListener('load', function () { ST.refresh(); });
})();
