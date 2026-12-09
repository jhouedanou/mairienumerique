/* The presentation (five short pages): phone menu, reading progress, ticker pause, live demos, then motion.
   Everything works without this file; motion only runs when GSAP loads and the visitor allows motion.
   Motion jobs, one per section:
   - hero: the three sentences rise, then the Dohi stamp lands on the rumour (the identity moment);
   - gbairai: the 2013 and 2021 bars grow, so "three times more" is seen, not read;
   - verdict: the stamp lands as the document enters;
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

  /* ------------------------------------------------------------ reading progress (the current page is marked in the HTML) */
  var bar = $('.progress');
  function progress() {
    var max = d.scrollHeight - window.innerHeight;
    bar.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : 0);
  }
  window.addEventListener('scroll', progress, { passive: true });
  progress();

  /* ------------------------------------------------------------ ticker: a pause control, and no movement when motion is reduced */
  var ticker = $('#ticker'), tb = $('#ticker-btn');
  if (tb && reduce) tb.hidden = true;
  if (tb) tb.addEventListener('click', function () {
    var paused = !ticker.classList.contains('is-paused');
    ticker.classList.toggle('is-paused', paused);
    $('span', tb).textContent = paused ? 'Reprendre le défilement' : 'Mettre en pause';
  });

  /* ------------------------------------------------------------ demo frames: scale the real screens to fit */
  var frameApp = $('#frame-app');
  function fitApp() {
    if (!frameApp) return;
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
  var appDemo = $('[data-app-demo]');
  if (appDemo) appDemo.addEventListener('click', function () { post(appFrame, { type: 'cpd:demo', name: 'signaler' }); markScreen('signaler-1'); });

  var agentBase = 'outils/agent.html?embed=1';
  var status = $('#agent-status');
  $$('[data-agent]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!agentFrame) return;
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
      status.textContent = 'Publié : les trois aperçus sont passés au vert.';
    }
  });

  /* ------------------------------------------------------------ motion */
  var gsap = window.gsap, ST = window.ScrollTrigger;
  if (reduce || !gsap || !ST) return;
  gsap.registerPlugin(ST);
  function has(sel) { return !!$(sel); }

  // Native scroll: the browser's own wheel, trackpad and keyboard behaviour (client feedback: no scroll-jacking).
  // Anchor links scroll smoothly through CSS (scroll-behavior) and keep the 80px nav offset (scroll-padding-top).

  // Manifeste: the opening statement. Plays once on load, never holds the scroll.
  // "Sur Facebook, ça circule. / Sur X/Twitter, ça s’emballe." : each network gets struck out and its post stamped Dohi,
  // then "Venez aux sources." and the official document arrives, stamped Vrai, then the Zéro Dohi logo draws its bar.
  if (has('.manif')) {
    var m = gsap.timeline({ defaults: { ease: 'power4.out' }, delay: 0.15 });
    var xs = $$('.manif [data-x]'), posts = $$('.manif [data-post]');
    m.from('.manif .m-l > span', { yPercent: 110, duration: 0.9, stagger: 0.16 }, 0)
      .from(posts, { opacity: 0, y: 60, rotate: function (i) { return i ? 6 : -6; }, duration: 0.8, stagger: 0.2 }, 0.1)
      ;
    $$('.manif [data-count]').forEach(function (el) {
      var o = { n: 0 }, end = Number(el.dataset.count);
      m.to(o, { n: end, duration: 1.4, ease: 'power2.out', onUpdate: function () { el.textContent = Math.round(o.n).toLocaleString('fr-FR'); } }, 0.3);
    });
    xs.forEach(function (x, i) {
      var at = 1.1 + i * 0.75;
      m.fromTo(x, { color: '#fffdf8' }, { color: '#9d97b5', duration: 0.4 }, at)
        .fromTo(x, { '--s': 0 }, { '--s': 1, duration: 0.45, ease: 'power2.inOut' }, at)
        .fromTo(posts[i].querySelector('.post-stamp'), { scale: 2.6, opacity: 0, rotate: -28 }, { scale: 1, opacity: 1, rotate: -9, duration: 0.4, ease: 'back.out(2)' }, at + 0.2)
        .fromTo(posts[i].querySelector('p'), { color: '#15112b' }, { color: '#57516e', duration: 0.4 }, at + 0.2)
        .fromTo(posts[i], { x: 0 }, { x: 5, duration: 0.05, repeat: 3, yoyo: true, ease: 'none' }, at + 0.55);
    });
    m.from('.manif [data-source]', { opacity: 0, y: 40, scale: 0.94, duration: 0.8 }, 2.7)
      .fromTo('.manif [data-source] .post-stamp', { scale: 2.6, opacity: 0, rotate: -28 }, { scale: 1, opacity: 1, rotate: -9, duration: 0.4, ease: 'back.out(2)' }, 3.2)
      .from('.manif-brand', { opacity: 0, y: 24, duration: 0.7 }, 3.4)
      .fromTo('.manif .logo-b', { '--s': 0 }, { '--s': 1, duration: 0.5, ease: 'power2.inOut' }, 3.75)
      .from('.manif .pillars li', { opacity: 0, x: -16, duration: 0.6, stagger: 0.15 }, 3.9)
      .from('.manif-for, .manif-next', { opacity: 0, y: 12, duration: 0.6, stagger: 0.15 }, 4.3);
  }

  // Signaler: the four steps rise, pins pop on the map, three neighbours confirm, the report goes to the service.
  if (has('.signal')) {
    var n = $('[data-sig-n]'), st = $('[data-sig-status]'), final = st ? st.textContent : '';
    var who = $$('.sig-who i'), c = { v: 0 };
    var sg = gsap.timeline({ defaults: { ease: 'power3.out' }, scrollTrigger: { trigger: '.signal-grid', start: 'top 70%', once: true },
      onStart: function () { if (n) n.textContent = '0'; if (st) st.textContent = 'Nouveau : en attente des voisins'; } });
    sg.from('.sig-steps li', { opacity: 0, y: 32, duration: 0.7, stagger: 0.15 }, 0)
      .from('.sig-pin', { scale: 0, duration: 0.5, ease: 'back.out(3)', stagger: 0.1 }, 0.2)
      .from('.sig-card', { opacity: 0, y: 30, duration: 0.6 }, 0.7)
      .from(who, { scale: 0, duration: 0.35, ease: 'back.out(3)', stagger: 0.45 }, 1.3)
      .to(c, { v: 3, duration: 1.35, ease: 'none', onUpdate: function () { if (n) n.textContent = String(Math.floor(c.v + 0.0001)); } }, 1.3)
      .fromTo('[data-sig-bar]', { scaleX: 0 }, { scaleX: 1, duration: 1.35, ease: 'none' }, 1.3)
      .call(function () { if (n) n.textContent = '3'; if (st) st.textContent = 'Confirmé : passe en priorité'; }, null, 2.75)
      .call(function () { if (st) st.textContent = final; }, null, 3.6)
      .fromTo('[data-sig-status]', { scale: 0.9 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, 3.6);
  }

  // Hero: the sentences, then the stamp lands on the rumour. Below the manifeste, it plays as it comes into view.
  if (has('.hero-h')) {
  var intro = gsap.timeline({ defaults: { ease: 'power4.out' }, scrollTrigger: has('.manif') ? { trigger: '.hero', start: 'top 70%', once: true } : undefined });
  intro.from('.hero-h .line > span', { yPercent: 108, duration: 1, stagger: 0.12 })
    .from('.bubble', { opacity: 0, y: 32, rotate: -8, duration: 0.8 }, 0.25)
    .from('.hero .lead, .hero .ctas', { opacity: 0, y: 16, duration: 0.7, stagger: 0.1 }, 0.55)
    .fromTo('[data-stamp]', { scale: 2.8, opacity: 0, rotate: -28 }, { scale: 1, opacity: 1, rotate: -9, duration: 0.42, ease: 'back.out(2)' }, 1.05)
    .fromTo('.scene', { x: 0 }, { x: 4, duration: 0.05, repeat: 3, yoyo: true, ease: 'none' }, 1.42)
    .from('.answer', { opacity: 0, y: 28, duration: 0.7 }, 1.55)
    .from('.facts > div', { opacity: 0, y: 20, duration: 0.6, stagger: 0.1 }, 1.4);
  }

  // Headings arrive once as they enter.
  $$('.h2').forEach(function (h) {
    gsap.from(h, { y: 48, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 86%', once: true } });
  });

  // Gbairai: the two bars.
  if (has('.compare')) gsap.from('.cmp-bar i', { scaleX: 0, duration: 1.3, ease: 'power3.out', stagger: 0.3, scrollTrigger: { trigger: '.compare', start: 'top 75%', once: true } });

  // Verdict: the three steps are all visible; the stamp lands once as the document enters.
  $$('.beat').forEach(function (b) { b.classList.add('is-on'); });
  if (has('.doc')) gsap.fromTo('[data-verdict-stamp]', { scale: 2.6, opacity: 0, rotate: -28 }, { scale: 1, opacity: 1, rotate: -9, duration: 0.45, ease: 'back.out(2)', scrollTrigger: { trigger: '.doc', start: 'top 70%', once: true } });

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
  if (has('#steps')) {
  gsap.fromTo('#steps', { '--k': 0 }, { '--k': 1, ease: 'none', scrollTrigger: { trigger: '#steps', start: 'top 80%', end: 'bottom 55%', scrub: true } });
  gsap.from('.step', { opacity: 0, y: 24, stagger: 0.08, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '#steps', start: 'top 80%', once: true } });
  }

  // Start: the three moves, in order.
  if (has('.start-steps')) gsap.from('.start-steps li', { opacity: 0, y: 24, stagger: 0.12, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: '.start-steps', start: 'top 85%', once: true } });

  window.addEventListener('load', function () { ST.refresh(); });
})();
