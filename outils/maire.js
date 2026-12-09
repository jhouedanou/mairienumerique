/* Mayor's Monday dashboard: the priority list and its "Relancer le service" actions,
   the map pins (one tab stop, arrow keys between pins, a tip on hover, focus or tap), and the anchor nav.
   The bars by quartier show treated and open counts as text, so they need no interaction. */
(function () {
  'use strict';
  var O = window.Outils, $ = O.$, $$ = O.$$;

  /* ------------------------------------------------------------ map tip */
  // Shown on hover, keyboard focus or click/tap; Escape or a click elsewhere hides it.
  // Kept inside the map box, and flipped below the pin near the top edge.
  var host = $('#map'), tip = $('#map-tip'), pins = $$('.pin', host);
  var current = null;
  function show(el) {
    tip.textContent = el.getAttribute('aria-label');
    tip.classList.add('is-on');
    var r = el.getBoundingClientRect(), h = host.getBoundingClientRect();
    var w = tip.offsetWidth, th = tip.offsetHeight, pad = 8;
    var x = r.left - h.left + r.width / 2;
    x = Math.max(w / 2 + pad, Math.min(h.width - w / 2 - pad, x));
    var below = r.top - h.top < th + 16;
    tip.classList.toggle('is-below', below);
    tip.style.left = x + 'px';
    tip.style.top = (below ? r.bottom - h.top : r.top - h.top) + 'px';
    current = el;
  }
  function hide() { tip.classList.remove('is-on'); current = null; }
  pins.forEach(function (el) {
    el.addEventListener('mouseenter', function () { show(el); });
    el.addEventListener('mouseleave', function () { if (document.activeElement !== el) hide(); });
    el.addEventListener('focus', function () { show(el); });
    el.addEventListener('blur', function () { if (current === el) hide(); });
    el.addEventListener('click', function () { show(el); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && current) hide(); });
  document.addEventListener('click', function (e) { if (current && !e.target.closest('.pin')) hide(); });

  // Roving tabindex: one tab stop for the 17 pins, arrows move left to right across the map.
  var order = pins.slice().sort(function (a, b) {
    return (parseFloat(a.style.getPropertyValue('--x')) - parseFloat(b.style.getPropertyValue('--x'))) ||
      (parseFloat(a.style.getPropertyValue('--y')) - parseFloat(b.style.getPropertyValue('--y')));
  });
  function rove(to) {
    pins.forEach(function (p) { p.setAttribute('tabindex', p === to ? '0' : '-1'); });
    to.focus();
  }
  pins.forEach(function (p) { p.setAttribute('tabindex', p === order[0] ? '0' : '-1'); });
  host.addEventListener('keydown', function (e) {
    var i = order.indexOf(document.activeElement);
    if (i < 0) return;
    var k = e.key, n = order.length, j = null;
    if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % n;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i - 1 + n) % n;
    else if (k === 'Home') j = 0;
    else if (k === 'End') j = n - 1;
    if (j === null) return;
    e.preventDefault();
    rove(order[j]);
  });
  pins.forEach(function (p) { p.addEventListener('click', function () { rove(p); }); });

  /* ------------------------------------------------------------ relances */
  $$('[data-relance]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.getAttribute('aria-disabled') === 'true') return;
      var who = b.dataset.relance, li = b.closest('li');
      b.setAttribute('aria-disabled', 'true');
      b.setAttribute('aria-busy', 'true');
      b.classList.add('is-loading');
      setTimeout(function () {
        li.classList.remove('is-hot');
        li.classList.add('is-sent');
        var done = document.createElement('small');
        done.textContent = 'Relance envoyée au ' + who;
        done.setAttribute('tabindex', '-1');
        b.replaceWith(done);
        done.focus();
        O.toast('Relance envoyée au ' + who + '. Réponse attendue sous 48 h.');
      }, 700);
    });
  });

  /* ------------------------------------------------------------ anchor nav */
  var links = $$('.nav-b');
  function mark(id) {
    links.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  function onHash() {
    var id = location.hash.slice(1);
    if (!document.getElementById(id) || !links.some(function (a) { return a.getAttribute('href') === '#' + id; })) return;
    mark(id);
    var h = $('#' + id + '-h');
    if (h) h.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', onHash);
  if (location.hash) onHash();

  // While scrolling, the rail follows the section in view.
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) mark(en.target.id); });
    }, { rootMargin: '-30% 0px -60% 0px' });
    ['priorites', 'carte', 'rumeurs'].forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
})();
