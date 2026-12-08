/* The screen board. The state pickers are plain links that target their iframe, so they work without this file;
   this file only marks the chosen link and scales the two office tools to the width of their box. */
(function () {
  'use strict';
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // State pickers: mark the link that was chosen.
  $$('.pick').forEach(function (list) {
    list.addEventListener('click', function (e) {
      var a = e.target.closest('a[target]');
      if (!a) return;
      $$('a', list).forEach(function (x) { x.removeAttribute('aria-current'); });
      a.setAttribute('aria-current', 'true');
    });
  });

  // Office tools are drawn at 1280 x 800 and scaled down to the box; under 700px they reflow instead.
  var tools = $$('[data-tool]');
  function fit(box) {
    var w = box.clientWidth;
    if (w < 700) { box.classList.add('is-fluid'); box.style.removeProperty('--s'); }
    else { box.classList.remove('is-fluid'); box.style.setProperty('--s', (w / 1280).toFixed(4)); }
  }
  tools.forEach(fit);
  if ('ResizeObserver' in window) { var ro = new ResizeObserver(function () { tools.forEach(fit); }); tools.forEach(function (b) { ro.observe(b); }); }
  else window.addEventListener('resize', function () { tools.forEach(fit); });
})();
