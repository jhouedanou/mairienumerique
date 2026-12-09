/* Agent console: write once, preview on four channels, publish; then the reports queue.
   Routes: #publier (default), #signalements, #rumeurs (the compose view, preset to answer the waiting rumour).
   The deck can drive it: postMessage {type:'cpd:publish'} publishes, and the page answers {type:'cpd:published'}. */
(function () {
  'use strict';
  var O = window.Outils, $ = O.$, $$ = O.$$, d = document.documentElement;
  var form = $('#compose'), t = $('#t'), m = $('#m'), go = $('#go');
  var zones = $$('.zone'), all = $('[data-all]');

  var TYPES = {
    alerte: { prefix: 'Alerte mairie', label: 'Publier l’alerte partout', btn: 'btn--orange', ph: 'Où, jusqu’à quand, et quoi faire' },
    info: { prefix: 'Info mairie', label: 'Publier l’information', btn: 'btn--green', ph: 'Ce qui change, pour qui, à partir de quand' },
    rumeur: { prefix: 'Zéro Dohi', label: 'Publier la réponse', btn: 'btn--green', ph: 'Le verdict, la preuve, et où la voir' }
  };
  var ERR = {
    t: 'Écrivez un titre court : c’est la ligne que les gens lisent en premier.',
    m: 'Écrivez le message : où, quand, et quoi faire.',
    z: 'Choisissez au moins un quartier.',
    c: 'Choisissez au moins un canal.'
  };
  var state = { published: false, busy: false };

  function type() { return $('input[name="type"]:checked').value; }

  /* ------------------------------------------------------------ previews */
  function stat(p, txt, ok) {
    var s = $('[data-st]', p);
    s.textContent = '';
    if (ok) s.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#i-check"/></svg>');
    s.appendChild(document.createTextNode(txt));
  }
  function idle(p) {
    p.classList.remove('is-sent', 'is-failed');
    stat(p, p.classList.contains('is-off') ? 'Désactivé' : 'Aperçu');
  }
  function resetSent() {
    if (!state.published) return;
    state.published = false;
    $$('.pv').forEach(idle);
    $('#pub-error').hidden = true;
  }
  function sync() {
    $$('[data-o="t"]').forEach(function (e) { e.textContent = t.value.trim() || 'Titre du message'; });
    $$('[data-o="m"]').forEach(function (e) { e.textContent = m.value.trim() || 'Le message apparaît ici.'; });
    $('#cnt-t').textContent = t.value.length + '/60';
    $('#cnt-m').textContent = m.value.length + '/160';
    resetSent();
  }
  function applyType() {
    var k = TYPES[type()];
    $$('[data-prefix]').forEach(function (e) { e.textContent = k.prefix; });
    $('[data-go-label]').textContent = k.label;
    go.classList.remove('btn--orange', 'btn--green');
    go.classList.add(k.btn);
    m.placeholder = k.ph;
    $('[data-rumor-hint]').hidden = type() !== 'rumeur';
    resetSent();
  }
  function reach() {
    var z = zones.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; }).length;
    var c = $$('.chan[aria-checked="true"]').length;
    var zt = all.getAttribute('aria-pressed') === 'true' ? 'Toute la commune' : (z ? z + (z > 1 ? ' quartiers' : ' quartier') : 'Aucun quartier');
    var ct = c ? c + (c > 1 ? ' canaux' : ' canal') : 'aucun canal';
    var el = $('#reach'), b = document.createElement('b');
    b.textContent = zt + ', ' + ct + '.';
    el.textContent = '';
    el.appendChild(b);
    el.appendChild(document.createTextNode(' Chaque habitant inscrit le reçoit sur les canaux qu’il utilise.'));
  }

  /* ------------------------------------------------------------ validation */
  function setErr(k, on) {
    $('#err-' + k).textContent = on ? ERR[k] : '';
    if (k === 't') t.setAttribute('aria-invalid', on ? 'true' : 'false');
    if (k === 'm') m.setAttribute('aria-invalid', on ? 'true' : 'false');
    if (k === 'z') $('#zones').classList.toggle('is-invalid', on);
    if (k === 'c') $('#chans').classList.toggle('is-invalid', on);
  }
  function validate() {
    var bad = [];
    if (!t.value.trim()) bad.push('t');
    if (!m.value.trim()) bad.push('m');
    if (!$$('.zone[aria-pressed="true"]').length) bad.push('z');
    if (!$$('.chan[aria-checked="true"]').length) bad.push('c');
    ['t', 'm', 'z', 'c'].forEach(function (k) { setErr(k, bad.indexOf(k) > -1); });
    if (bad.length) {
      ({ t: t, m: m, z: zones[0], c: $('.chan') })[bad[0]].focus();
      $('#pub-status').textContent = 'Pas encore publié : ' + bad.length + (bad.length > 1 ? ' points à compléter.' : ' point à compléter.');
    }
    return !bad.length;
  }

  /* ------------------------------------------------------------ publish */
  function publish() {
    if (state.busy || !validate()) return;
    state.busy = true;
    var kind = type();
    var fail = d.getAttribute('data-etat') === 'erreur';
    var pvs = $$('.pv:not(.is-off)');
    var waOn = pvs.some(function (p) { return p.dataset.pv === 'wa'; });
    var step = O.reduce ? 0 : 200;
    go.disabled = true;
    go.classList.add('is-loading');
    go.setAttribute('aria-busy', 'true');
    $('#pub-status').textContent = 'Publication en cours.';

    setTimeout(function () {
      go.disabled = false;
      go.classList.remove('is-loading');
      go.removeAttribute('aria-busy');
      pvs.forEach(function (p, i) {
        setTimeout(function () {
          if (fail && p.dataset.pv === 'wa') { p.classList.add('is-failed'); stat(p, 'Pas envoyé'); }
          else { p.classList.add('is-sent'); stat(p, 'Envoyé, 21:10', true); }
        }, i * step);
      });
      setTimeout(function () {
        state.published = true;
        state.busy = false;
        if (fail && waOn) {
          $('#pub-error').hidden = false;
          $('#pub-status').textContent = 'Publié, sauf sur WhatsApp.';
        } else {
          var n = pvs.length;
          O.toast('Publié sur ' + n + (n > 1 ? ' canaux' : ' canal') + '. Les habitants le voient maintenant.');
          $('#pub-status').textContent = 'Publié.';
          if (kind === 'rumeur') { var rc = $('[data-rumor-count]'); if (rc) rc.hidden = true; }
        }
        try { if (window.parent !== window) window.parent.postMessage({ type: 'cpd:published' }, '*'); } catch (e) { /* not embedded */ }
      }, pvs.length * step + 50);
    }, 900);
  }

  $('#resend').addEventListener('click', function () {
    var b = this;
    b.disabled = true;
    b.classList.add('is-loading');
    setTimeout(function () {
      b.disabled = false;
      b.classList.remove('is-loading');
      var p = $('[data-pv="wa"]');
      p.classList.remove('is-failed');
      p.classList.add('is-sent');
      stat(p, 'Envoyé, 21:12', true);
      $('#pub-error').hidden = true;
      go.focus();
      O.toast('Renvoyé sur WhatsApp. Tous les canaux sont publiés.');
    }, 900);
  });

  /* ------------------------------------------------------------ controls */
  form.addEventListener('submit', function (e) { e.preventDefault(); publish(); });
  t.addEventListener('input', function () { if (t.value.trim()) setErr('t', false); sync(); });
  m.addEventListener('input', function () { if (m.value.trim()) setErr('m', false); sync(); });
  $$('input[name="type"]').forEach(function (r) { r.addEventListener('change', applyType); });

  zones.forEach(function (z) {
    z.addEventListener('click', function () {
      var on = z.getAttribute('aria-pressed') !== 'true';
      if (z === all) {
        zones.forEach(function (x) { x.setAttribute('aria-pressed', x === all && on ? 'true' : 'false'); });
      } else {
        z.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) all.setAttribute('aria-pressed', 'false');
      }
      setErr('z', false);
      reach();
      resetSent();
    });
  });

  $$('.chan').forEach(function (c) {
    c.addEventListener('click', function () {
      var on = c.getAttribute('aria-checked') !== 'true';
      c.setAttribute('aria-checked', on ? 'true' : 'false');
      var p = $('[data-pv="' + c.dataset.ch + '"]');
      p.classList.toggle('is-off', !on);
      idle(p);
      setErr('c', false);
      reach();
      resetSent();
    });
  });

  window.addEventListener('message', function (e) {
    if (e.source !== window.parent || !e.data) return;
    if (e.data.type === 'cpd:publish') publish();
  });

  /* ------------------------------------------------------------ routes */
  var ROUTES = { publier: 'publier', signalements: 'signalements', rumeurs: 'publier' };
  function presetRumor() {
    $('input[value="rumeur"]').checked = true;
    t.value = '« On va casser les boutiques de la rue des Lokomas »';
    m.value = '';
    zones.forEach(function (z) { z.setAttribute('aria-pressed', z.dataset.zone === 'centre' ? 'true' : 'false'); });
    ['t', 'm', 'z', 'c'].forEach(function (k) { setErr(k, false); });
    applyType();
    sync();
    reach();
  }
  function route(focus) {
    var h = location.hash.slice(1);
    if (!ROUTES[h]) h = 'publier';
    var v = ROUTES[h];
    $$('.view').forEach(function (s) { s.classList.toggle('is-active', s.id === v); });
    $$('.nav-b').forEach(function (a) {
      if (a.getAttribute('href') === '#' + h) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (h === 'rumeurs') presetRumor();
    if (focus) {
      window.scrollTo(0, 0);
      $('#' + v + '-h').focus({ preventScroll: true });
    }
  }
  window.addEventListener('hashchange', function () { route(true); });

  /* ------------------------------------------------------------ reports queue */
  var left = $('[data-left]');
  function updateLeft() {
    var n = $$('#queue tbody tr:not(.is-done)').length;
    left.textContent = n;
    left.parentNode.hidden = n === 0;
    $('#q-empty').classList.toggle('is-on', n === 0);
  }
  function act(b) {
    var tr = b.closest('tr'), st = $('.st', tr), cell = b.parentNode;
    if (b.dataset.ok === 'valider') {
      st.className = 'st';
      st.textContent = 'En cours';
      var nb = document.createElement('button');
      nb.type = 'button';
      nb.className = 'btn btn--green btn--sm';
      nb.dataset.ok = 'traiter';
      nb.textContent = 'Marquer traité';
      cell.replaceChild(nb, b);
      bind(nb);
      nb.focus();
      O.toast('Validé. L’habitant reçoit 20 points et voit « en cours ».');
    } else {
      tr.classList.add('is-done');
      st.className = 'st st--ok';
      st.textContent = 'Traité';
      var note = document.createElement('span');
      note.className = 'done-note';
      note.textContent = 'Habitant prévenu';
      cell.replaceChild(note, b);
      updateLeft();
      var next = $('#queue [data-ok]');
      (next || $('#signalements-h')).focus();
      O.toast('Traité. L’habitant est prévenu dans son application.');
    }
  }
  function bind(b) { b.addEventListener('click', function () { act(b); }); }
  $$('[data-ok]').forEach(bind);
  if (d.getAttribute('data-etat') === 'vide') { left.textContent = '0'; left.parentNode.hidden = true; }

  applyType();
  sync();
  reach();
  route(false);
})();
