/* Shared by the agent console and the mayor's dashboard:
   query helpers, the toast, and the demo states set with ?etat=vide|chargement|erreur. */
(function () {
  'use strict';
  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------------------------------------ toast
     The live region (.toast-msg) is always in the page; the text is written just after the toast shows,
     so screen readers announce it. 6 s on screen, paused while the pointer or the focus is on it.
     An optional action ("Annuler") calls onAction; when the time runs out, or another toast replaces it, onExpire runs. */
  var el = $('#toast'), msgEl = el && $('.toast-msg', el), act = el && $('.toast-act', el);
  var cur = null, timer = 0, remaining = 0, started = 0, paused = false, writing = 0;

  function clear() { clearTimeout(timer); clearTimeout(writing); }
  function hide() {
    var c = cur;
    cur = null;
    clear();
    el.classList.remove('is-on');
    if (act && el.contains(document.activeElement)) document.activeElement.blur();
    if (act) act.hidden = true;
    setTimeout(function () { if (!cur) msgEl.textContent = ''; }, 500);
    return c;
  }
  function arm(ms) { remaining = ms; started = Date.now(); clearTimeout(timer); timer = setTimeout(expire, ms); }
  function expire() { var c = hide(); if (c && c.onExpire) c.onExpire(); }

  function toast(msg, opt) {
    if (!el) return { dismiss: function () {} };
    opt = opt || {};
    if (cur) expire();
    var c = { onAction: opt.onAction, onExpire: opt.onExpire };
    cur = c;
    msgEl.textContent = '';
    if (act) { act.hidden = !opt.action; act.textContent = opt.action || ''; }
    el.classList.add('is-on');
    writing = setTimeout(function () { if (cur === c) msgEl.textContent = msg; }, 80);
    paused = false;
    arm(opt.duration || 6000);
    return { dismiss: function () { if (cur === c) hide(); } };
  }
  if (el) {
    var pause = function () {
      if (!cur || paused) return;
      paused = true;
      clearTimeout(timer);
      remaining = Math.max(1000, remaining - (Date.now() - started));
    };
    var resume = function () {
      if (!cur || !paused) return;
      if (el.matches(':hover') || el.contains(document.activeElement)) return;
      paused = false;
      arm(remaining);
    };
    el.addEventListener('mouseenter', pause);
    el.addEventListener('focusin', pause);
    el.addEventListener('mouseleave', resume);
    el.addEventListener('focusout', function () { setTimeout(resume, 0); });
    if (act) act.addEventListener('click', function () { var c = hide(); if (c && c.onAction) c.onAction(); });
  }

  function setEtat(e) {
    if (e) d.setAttribute('data-etat', e); else d.removeAttribute('data-etat');
  }

  // "Réessayer" in an error state: show the loading state, then the data, and put focus on the section heading.
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-retry]');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    b.setAttribute('aria-disabled', 'true');
    var host = b.closest('.view, section, main');
    setEtat('chargement');
    setTimeout(function () {
      setEtat(null);
      b.removeAttribute('aria-disabled');
      var h = host && host.querySelector('h2[tabindex="-1"], h3[tabindex="-1"]');
      if (h) h.focus();
      toast(b.getAttribute('data-retry') || 'À jour.');
    }, 1200);
  });

  // A loading state ends on its own, except on the static screenshots of the screen board.
  if (d.getAttribute('data-etat') === 'chargement' && !d.classList.contains('is-static')) {
    setTimeout(function () { setEtat(null); }, 1800);
  }

  window.Outils = {
    $: $,
    $$: $$,
    toast: toast,
    setEtat: setEtat,
    reduce: window.matchMedia('(prefers-reduced-motion: reduce)').matches
  };
})();
