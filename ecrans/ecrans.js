/* The screen board. The state pickers are plain links that target their iframe, so they work without this file;
   this file marks the link that matches what the frame shows, announces the change,
   and scales the two office tools to the width of their box. */
(function () {
  'use strict';
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var live = document.getElementById('annonce');
  var asked = {};   // frame name -> true when a picker link was just used

  function frameUrl(frame) {
    try { return frame.contentWindow.location.href; } catch (e) { return null; }   // file:// pages may refuse
  }
  // Mark the picker link whose address is the one in the frame; returns that link.
  function sync(list, frame) {
    var url = frameUrl(frame);
    if (!url) return null;
    var hit = null;
    $$('a[target]', list).forEach(function (a) { if (!hit && a.href === url) hit = a; });
    if (!hit) return null;
    $$('a', list).forEach(function (x) { if (x === hit) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
    return hit;
  }

  $$('.pick').forEach(function (list) {
    var first = list.querySelector('a[target]');
    if (!first) return;
    var name = first.getAttribute('target'), frame = document.querySelector('iframe[name="' + name + '"]');
    // Mark the chosen link at once; the load event confirms it.
    list.addEventListener('click', function (e) {
      var a = e.target.closest('a[target]');
      if (!a) return;
      $$('a', list).forEach(function (x) { x.removeAttribute('aria-current'); });
      a.setAttribute('aria-current', 'true');
      asked[name] = true;
    });
    if (!frame) return;
    function update() {
      var hit = sync(list, frame);
      if (asked[name] && live) {
        asked[name] = false;
        var what = (frame.getAttribute('title') || '').replace(/,.*$/, '');
        live.textContent = what + ', affiché : ' + (hit ? hit.textContent : 'nouvelle vue') + '.';
      }
    }
    function onLoad() {
      update();
      // A link that only changes the hash (or the frame's own menu) does not reload the frame.
      try { frame.contentWindow.addEventListener('hashchange', update); } catch (err) { /* file:// */ }
    }
    frame.addEventListener('load', onLoad);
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
