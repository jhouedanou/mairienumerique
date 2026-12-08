/* Mayor's Monday dashboard: the priority list and its "Relancer le service" actions,
   tooltips on the map pins and on the bars (hover, focus or tap), and the anchor nav. */
(function () {
  'use strict';
  var O = window.Outils, $ = O.$, $$ = O.$$;

  /* ------------------------------------------------------------ tooltips */
  // One tip per chart. Shown on hover, keyboard focus or tap; Escape hides it.
  function tooltip(host, tip, marks, text) {
    var current = null;
    function show(el) {
      var r = el.getBoundingClientRect(), h = host.getBoundingClientRect();
      tip.textContent = text(el);
      tip.style.left = (r.left - h.left + r.width / 2) + 'px';
      tip.style.top = (r.top - h.top) + 'px';
      tip.classList.add('is-on');
      current = el;
    }
    function hide() { tip.classList.remove('is-on'); current = null; }
    marks.forEach(function (el) {
      el.addEventListener('mouseenter', function () { show(el); });
      el.addEventListener('mouseleave', hide);
      el.addEventListener('focus', function () { show(el); });
      el.addEventListener('blur', hide);
      el.addEventListener('click', function () { if (current === el) hide(); else show(el); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  }

  tooltip($('#map'), $('#map-tip'), $$('.pin'), function (el) { return el.getAttribute('aria-label'); });
  tooltip($('#bars'), $('#bars-tip'), $$('.bar-row'), function (el) {
    return $('.mono', el).textContent + ' signalements : ' + el.dataset.t;
  });

  /* ------------------------------------------------------------ relances */
  $$('[data-relance]').forEach(function (b) {
    b.addEventListener('click', function () {
      var who = b.dataset.relance, li = b.closest('li');
      b.disabled = true;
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
    if (!document.getElementById(id)) return;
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
