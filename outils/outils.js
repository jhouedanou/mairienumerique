/* Shared by the agent console and the mayor's dashboard:
   query helpers, the toast, and the demo states set with ?etat=vide|chargement|erreur. */
(function () {
  'use strict';
  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var timer;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    $('span', el).textContent = msg;
    el.classList.add('is-on');
    clearTimeout(timer);
    timer = setTimeout(function () { el.classList.remove('is-on'); }, 3200);
  }

  function setEtat(e) {
    if (e) d.setAttribute('data-etat', e); else d.removeAttribute('data-etat');
  }

  // "Réessayer" in an error state: show the loading state, then the data, and put focus back on the section title.
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-retry]');
    if (!b) return;
    var host = b.closest('.view, section, main');
    setEtat('chargement');
    setTimeout(function () {
      setEtat(null);
      var h = host && host.querySelector('[tabindex="-1"]');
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
