/* Agent console: write once, preview on three channels (app, WhatsApp, voice), publish; then the reports queue.
   Routes: #publier (default), #signalements, #rumeurs (the compose view, preset to answer the waiting rumour
   when the form holds no draft of its own).
   Publishing waits 10 s with an "Annuler" button, then the button stays inactive until the message changes.
   The deck can drive it: postMessage {type:'cpd:publish'} publishes at once, and the page answers {type:'cpd:published'}. */
(function () {
  'use strict';
  var O = window.Outils, $ = O.$, $$ = O.$$, d = document.documentElement;
  var form = $('#compose'), t = $('#t'), m = $('#m'), go = $('#go'), undo = $('#undo'), status = $('#pub-status');
  var zones = $$('.zone'), all = $('[data-all]');
  var embed = d.classList.contains('is-embed');

  var TYPES = {
    alerte: { prefix: 'Alerte mairie', label: 'Publier l’alerte partout', btn: 'btn--orange', ph: 'Où, jusqu’à quand, et quoi faire', ico: 'i-alert' },
    info: { prefix: 'Info mairie', label: 'Publier l’information', btn: 'btn--green', ph: 'Ce qui change, pour qui, à partir de quand', ico: 'i-info' },
    rumeur: { prefix: 'Zéro Dohi', label: 'Publier la réponse', btn: 'btn--green', ph: 'Le verdict, la preuve, et où la voir', ico: 'i-shield' }
  };
  var ERR = {
    t: 'Écrivez un titre court : c’est la ligne que les gens lisent en premier.',
    m: 'Écrivez le message : où, quand, et quoi faire.',
    z: 'Choisissez au moins un quartier.',
    c: 'Choisissez au moins un canal.'
  };
  var DELAY = 10;                       // seconds before a publication really leaves
  var TIME_SENT = '21 h 10', TIME_RESENT = '21 h 12';
  // phase: idle -> pending (countdown) -> busy (sending) -> published (inactive until the message changes)
  var state = { phase: 'idle', left: 0, tick: 0, fromParent: false };

  function type() { return $('input[name="type"]:checked').value; }

  /* ------------------------------------------------------------ draft (what the agent has typed) */
  function snapshot() {
    return [type(), t.value, m.value,
      zones.map(function (z) { return z.getAttribute('aria-pressed'); }).join(),
      $$('.chan').map(function (c) { return c.getAttribute('aria-checked'); }).join()].join('|');
  }
  var baseline = '';
  function isDirty() { return snapshot() !== baseline; }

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

  /* ------------------------------------------------------------ the publish button */
  function goLabel(txt) { $('[data-go-label]').textContent = txt; }
  function setGo(inactive) {
    if (inactive) go.setAttribute('aria-disabled', 'true'); else go.removeAttribute('aria-disabled');
  }
  // Any change to the message, the quartiers or the channels: stop a countdown, and allow a new publication.
  function changed() {
    if (state.phase === 'pending') {
      stopCountdown();
      status.textContent = 'Envoi annulé : le message a changé. Rien n’est parti.';
    }
    if (state.phase === 'published') {
      state.phase = 'idle';
      $$('.pv').forEach(idle);
      $('#pub-error').hidden = true;
      setGo(false);
      goLabel(TYPES[type()].label);
    }
  }

  function counter(el, input, max) {
    var n = input.value.length;
    el.textContent = n + '/' + max;
    el.insertAdjacentHTML('beforeend', '<span class="sr-only"> caractères</span>');
    el.classList.toggle('is-near', n >= max * 0.9);
  }
  function sync() {
    $$('[data-o="t"]').forEach(function (e) { e.textContent = t.value.trim() || 'Titre du message'; });
    $$('[data-o="m"]').forEach(function (e) { e.textContent = m.value.trim() || 'Le message apparaît ici.'; });
    counter($('#cnt-t'), t, 60);
    counter($('#cnt-m'), m, 160);
  }
  function applyType() {
    var k = TYPES[type()];
    $$('[data-prefix]').forEach(function (e) { e.textContent = k.prefix; });
    if (state.phase === 'idle') goLabel(k.label);
    go.classList.remove('btn--orange', 'btn--green');
    go.classList.add(k.btn);
    m.placeholder = k.ph;
    $('[data-rumor-hint]').hidden = type() !== 'rumeur';
    var ico = $('.notif-ico');
    ico.className = 'notif-ico notif-ico--' + type();
    $('use', ico).setAttribute('href', '#' + k.ico);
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
      status.textContent = 'Pas encore publié : ' + bad.length + (bad.length > 1 ? ' points à compléter.' : ' point à compléter.');
    }
    return !bad.length;
  }

  /* ------------------------------------------------------------ publish: countdown, then send */
  function tellParent() {
    if (!state.fromParent) return;
    state.fromParent = false;
    try { window.parent.postMessage({ type: 'cpd:published' }, '*'); } catch (e) { /* not embedded */ }
  }
  function stopCountdown() {
    clearInterval(state.tick);
    state.phase = 'idle';
    undo.hidden = true;
    setGo(false);
    goLabel(TYPES[type()].label);
  }
  function request(now) {
    if (state.phase === 'published') {
      status.textContent = 'Déjà publié. Modifiez le message, les quartiers ou les canaux pour publier à nouveau.';
      tellParent();
      return;
    }
    if (state.phase === 'busy') return;
    if (state.phase === 'pending') { if (now) { stopCountdown(); send(); } return; }
    if (!validate()) return;
    if (now) { send(); return; }
    state.phase = 'pending';
    state.left = DELAY;
    setGo(true);
    goLabel('Envoi dans ' + DELAY + ' s');
    undo.hidden = false;
    status.textContent = 'Envoi dans ' + DELAY + ' secondes. Le bouton Annuler arrête l’envoi.';
    state.tick = setInterval(function () {
      state.left -= 1;
      if (state.left > 0) { goLabel('Envoi dans ' + state.left + ' s'); return; }
      var hadFocus = document.activeElement === undo;
      stopCountdown();
      if (hadFocus) go.focus();
      send();
    }, 1000);
  }
  undo.addEventListener('click', function () {
    stopCountdown();
    go.focus();
    status.textContent = 'Envoi annulé. Rien n’est parti.';
  });

  function send() {
    state.phase = 'busy';
    var kind = type();
    var fail = d.getAttribute('data-etat') === 'erreur';
    var pvs = $$('.pv:not(.is-off)');
    var waOn = pvs.some(function (p) { return p.dataset.pv === 'wa'; });
    var step = O.reduce ? 0 : 200;
    setGo(true);
    go.classList.add('is-loading');
    go.setAttribute('aria-busy', 'true');
    status.textContent = 'Publication en cours…';

    setTimeout(function () {
      go.classList.remove('is-loading');
      go.removeAttribute('aria-busy');
      pvs.forEach(function (p, i) {
        setTimeout(function () {
          if (fail && p.dataset.pv === 'wa') { p.classList.add('is-failed'); stat(p, 'Pas envoyé'); }
          else { p.classList.add('is-sent'); stat(p, 'Envoyé, ' + TIME_SENT, true); }
        }, i * step);
      });
      setTimeout(function () {
        state.phase = 'published';
        goLabel('Publié · modifiez le message pour republier');
        baseline = snapshot();
        if (fail && waOn) {
          $('#pub-error').hidden = false;
          status.textContent = 'Publié, sauf sur WhatsApp : la chaîne de la mairie ne répond pas. Le bouton Renvoyer sur WhatsApp réessaie.';
        } else {
          var n = pvs.length;
          O.toast('Publié sur ' + n + (n > 1 ? ' canaux' : ' canal') + '. Les habitants le voient maintenant.');
          status.textContent = 'Publié.';
          if (kind === 'rumeur') { var rc = $('[data-rumor-count]'); if (rc) rc.hidden = true; }
        }
        tellParent();
      }, pvs.length * step + 50);
    }, 900);
  }

  var resend = $('#resend');
  resend.addEventListener('click', function () {
    if (resend.getAttribute('aria-disabled') === 'true') return;
    resend.setAttribute('aria-disabled', 'true');
    resend.classList.add('is-loading');
    setTimeout(function () {
      resend.removeAttribute('aria-disabled');
      resend.classList.remove('is-loading');
      var p = $('[data-pv="wa"]');
      p.classList.remove('is-failed');
      p.classList.add('is-sent');
      stat(p, 'Envoyé, ' + TIME_RESENT, true);
      $('#pub-error').hidden = true;
      go.focus();
      O.toast('Renvoyé sur WhatsApp. Tous les canaux sont publiés.');
    }, 900);
  });

  /* ------------------------------------------------------------ controls */
  form.addEventListener('submit', function (e) { e.preventDefault(); request(false); });
  t.addEventListener('input', function () { if (t.value.trim()) setErr('t', false); sync(); changed(); });
  m.addEventListener('input', function () { if (m.value.trim()) setErr('m', false); sync(); changed(); });
  $$('input[name="type"]').forEach(function (r) { r.addEventListener('change', function () { changed(); applyType(); }); });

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
      changed();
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
      changed();
    });
  });

  // The deck's "Publier l'alerte dans la démo": publish at once (no countdown), never twice.
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent || !e.data) return;
    if (e.data.type === 'cpd:publish') { state.fromParent = true; request(true); }
  });

  // Leaving with a modified draft that was never published.
  if (!embed) {
    window.addEventListener('beforeunload', function (e) {
      if (state.phase !== 'published' && isDirty()) { e.preventDefault(); e.returnValue = ''; }
    });
  }

  /* ------------------------------------------------------------ routes */
  var ROUTES = { publier: 'publier', signalements: 'signalements', rumeurs: 'publier' };
  var notice = $('#draft-notice');
  function presetRumor() {
    if (state.phase === 'pending') stopCountdown();
    $('input[value="rumeur"]').checked = true;
    t.value = '«\u00a0On va casser les boutiques du bord de la route\u00a0»';
    m.value = '';
    zones.forEach(function (z) { z.setAttribute('aria-pressed', z.dataset.zone === 'centre' ? 'true' : 'false'); });
    ['t', 'm', 'z', 'c'].forEach(function (k) { setErr(k, false); });
    changed();
    applyType();
    sync();
    reach();
    notice.hidden = true;
    baseline = snapshot();
  }
  $('#draft-replace').addEventListener('click', function () {
    presetRumor();
    m.focus();
  });
  function route(focus) {
    var h = location.hash.slice(1);
    if (!ROUTES[h]) h = 'publier';
    var v = ROUTES[h];
    $$('.view').forEach(function (s) { s.classList.toggle('is-active', s.id === v); });
    $$('.nav-b').forEach(function (a) {
      if (a.getAttribute('href') === '#' + h) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (h === 'rumeurs') {
      // Only prefill an untouched form; a draft is never overwritten without asking.
      if (isDirty() && state.phase !== 'published') notice.hidden = false;
      else presetRumor();
    } else notice.hidden = true;
    if (focus) {
      window.scrollTo(0, 0);
      $('#' + v + '-h').focus({ preventScroll: true });
    }
  }
  // The skip link (#main) is not a route: the browser moves focus to <main> itself.
  window.addEventListener('hashchange', function () { if (location.hash !== '#main') route(true); });

  /* ------------------------------------------------------------ reports queue */
  var left = $('[data-left]');
  var UNDO_MS = 6000;
  var pending = null;   // { tr, apply, restore, handle }

  function updateLeft() {
    var n = $$('#queue tbody tr:not(.is-done)').length;
    left.textContent = n;
    left.parentNode.hidden = n === 0;
    $('#q-empty').classList.toggle('is-on', n === 0);
  }
  function ids(tr) { return $('.tk', tr).id + ' ' + $('td[id^="sg-"]', tr).id; }
  function mk(tag, cls, txt, attrs) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt) el.textContent = txt;
    if (tag === 'button') el.type = 'button';
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  function cellOf(tr) { return $('.actions', tr); }
  // The two buttons of a row that is waiting: "Refuser" and the next step.
  function renderActions(tr) {
    var cell = cellOf(tr), step = tr.dataset.step, desc = ids(tr);
    cell.textContent = '';
    cell.removeAttribute('role');
    cell.removeAttribute('aria-labelledby');
    cell.appendChild(mk('button', 'btn btn--line btn--sm', 'Refuser', { 'data-refuse': '', 'aria-describedby': desc }));
    cell.appendChild(mk('button', 'btn btn--green btn--sm', step === 'valider' ? 'Valider, +20 points' : 'Marquer traité', { 'data-ok': step, 'aria-describedby': desc }));
  }
  function nextAction(tr) {
    var rows = $$('#queue tbody tr'), i = rows.indexOf(tr);
    for (var k = i + 1; k < rows.length; k++) { var b = $('[data-ok], [data-refuse]', rows[k]); if (b) return b; }
    for (k = i - 1; k >= 0; k--) { b = $('[data-ok], [data-refuse]', rows[k]); if (b) return b; }
    return null;
  }
  function focusAfter(tr) {
    var a = document.activeElement;
    if (a && a !== document.body && !tr.contains(a)) return;   // the agent has moved on: leave focus alone
    (nextAction(tr) || $('#signalements-h')).focus();
  }

  // A decision the resident will see waits 6 s, with "Annuler" in the row and in the toast.
  function hold(tr, msg, doneLabel, apply) {
    flush();
    var cell = cellOf(tr), desc = ids(tr);
    cell.textContent = '';
    cell.appendChild(mk('span', 'pending-note', doneLabel));
    var cancel = mk('button', 'btn btn--line btn--sm', 'Annuler', { 'data-undo': '', 'aria-describedby': desc });
    cell.appendChild(cancel);
    cancel.focus();
    var p = { tr: tr };
    p.apply = function () { if (pending !== p) return; pending = null; apply(); focusAfter(tr); };
    p.restore = function () {
      if (pending !== p) return;
      pending = null;
      renderActions(tr);
      $('[data-ok]', tr).focus();
      O.toast('Annulé. Rien n’a été envoyé à l’habitant.');
    };
    cancel.addEventListener('click', function () { p.handle.dismiss(); p.restore(); });
    pending = p;
    p.handle = O.toast(msg, { action: 'Annuler', duration: UNDO_MS, onAction: p.restore, onExpire: p.apply });
  }
  function flush() { if (pending) { var p = pending; p.handle.dismiss(); p.apply(); } }

  function finish(tr, stClass, stText, noteText) {
    var st = $('.st', tr), cell = cellOf(tr);
    tr.classList.add('is-done');
    st.className = 'st ' + stClass;
    st.textContent = stText;
    cell.textContent = '';
    cell.appendChild(mk('span', 'done-note', noteText));
    updateLeft();
  }

  function validate1(tr) {
    var st = $('.st', tr);
    st.className = 'st';
    st.textContent = 'En cours';
    tr.dataset.step = 'traiter';
    renderActions(tr);
    $('[data-ok]', tr).focus();
    O.toast('Validé. L’habitant reçoit 20 points et voit « en cours ».');
  }
  function treat(tr) {
    hold(tr, 'Marqué traité. L’habitant sera prévenu dans 6 s.', 'Traité dans 6 s', function () {
      finish(tr, 'st--ok', 'Traité', 'Habitant prévenu');
      O.toast('Traité. L’habitant est prévenu dans son application.');
    });
  }
  function askReason(tr) {
    var cell = cellOf(tr), n = $('.tk', tr).id.slice(3), lid = 'rf-' + n, desc = ids(tr);
    cell.textContent = '';
    cell.setAttribute('role', 'group');
    cell.setAttribute('aria-labelledby', lid + ' ' + desc);
    cell.appendChild(mk('span', 'refuse-l', 'Motif du refus', { id: lid }));
    var first = mk('button', 'btn btn--ink btn--sm', 'Doublon', { 'data-reason': 'doublon' });
    cell.appendChild(first);
    cell.appendChild(mk('button', 'btn btn--ink btn--sm', 'Hors sujet', { 'data-reason': 'hors sujet' }));
    cell.appendChild(mk('button', 'btn btn--line btn--sm', 'Retour', { 'data-back': '' }));
    first.focus();
  }
  function refuse(tr, reason) {
    hold(tr, 'Refusé (' + reason + '), sans points. L’habitant reçoit le motif dans 6 s.', 'Refusé dans 6 s', function () {
      finish(tr, 'st--no', 'Refusé', 'Refusé : ' + reason + ', sans points');
      O.toast('Refusé. L’habitant voit le motif : ' + reason + '.');
    });
  }

  $('#queue').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.hasAttribute('data-undo')) return;
    var tr = b.closest('tr');
    if (b.dataset.ok === 'valider') validate1(tr);
    else if (b.dataset.ok === 'traiter') treat(tr);
    else if (b.hasAttribute('data-refuse')) askReason(tr);
    else if (b.dataset.reason) refuse(tr, b.dataset.reason);
    else if (b.hasAttribute('data-back')) { renderActions(tr); $('[data-refuse]', tr).focus(); }
  });
  if (d.getAttribute('data-etat') === 'vide') { left.textContent = '0'; left.parentNode.hidden = true; }

  applyType();
  sync();
  reach();
  baseline = snapshot();
  route(false);
})();
