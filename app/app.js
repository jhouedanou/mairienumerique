/* Zéro Dohi: clickable prototype (vanilla JS, no dependency). */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var shell = $('#shell');
  var screens = $$('.screen');
  var byId = {};
  screens.forEach(function (s) { byId[s.id] = s; });
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var html = document.documentElement;
  var isStatic = html.classList.contains('is-static');

  var isEmbed = html.classList.contains('is-embed');
  var state = { current: null, stack: [], points: 120, photo: false, cat: null, voice: false, sending: false, lang: 'dioula', rumor: 'marche', sendFails: html.dataset.etat === 'erreur', codes: [] };
  var visited = {};

  var ORDER = ['accueil', 'alerte', 'verifier', 'rumeur', 'signaler-1', 'signaler-2', 'signaler-3', 'envoye', 'suivi', 'agenda', 'moi', 'recompenses', 'quartiers', 'parrainer', 'sources', 'integrite', 'incidents'];
  var LABELS = { accueil: 'Accueil', alerte: 'Alerte inondation', verifier: 'Vrai ou dohi ?', rumeur: 'Réponse de la mairie', 'signaler-1': 'Signaler : la photo', 'signaler-2': 'Signaler : le problème', 'signaler-3': 'Signaler : le lieu', envoye: 'Signalement envoyé', suivi: 'Mes signalements', agenda: 'Agenda', moi: 'Mes points', recompenses: 'Récompenses', quartiers: 'Quartiers du mois', parrainer: 'Parrainer un voisin', sources: 'Mes sources', integrite: 'Intégrité', incidents: 'Incidents du quartier' };

  /* Rumours shown on the detail screen. Demo content. */
  var RUMORS = {
    marche: { k: 'dohi', quote: 'Le grand marché ferme demain.', answer: 'Le marché reste ouvert. Seule l’allée C ferme jeudi, de 6 h à 12 h, pour curer les caniveaux avant la pluie.', by: 'Service communication, 3 déc. à 11 h 20', proofs: [['doc', 'Arrêté municipal n° 2026-114', 'PDF signé par le maire'], ['image', 'Affiche posée au marché', 'Photo du 3 déc. à 9 h 05']], views: '<b>1 240 habitants</b> ont vu cette réponse. Le gbairai s’arrête ici.' },
    boutiques: { k: 'encours', quote: 'On va casser les boutiques du bord de la route.', answer: 'Le service urbanisme vérifie. La mairie publie sa réponse et ses preuves sous 24 h.', by: 'Demande reçue le 3 déc. à 18 h 05', proofs: [], views: '<b>86 habitants</b> attendent cette réponse. Vous serez prévenu.' },
    vaccin: { k: 'vrai', quote: 'Vaccination gratuite samedi au centre de santé.', answer: 'Oui. Samedi 5 décembre, de 8 h à 14 h, sans rendez-vous. Apportez le carnet de santé.', by: 'Centre de santé, 2 déc. à 16 h', proofs: [['doc', 'Communiqué du centre de santé', 'PDF du 2 déc.']], views: '<b>2 015 habitants</b> ont vu cette réponse.' },
    eau: { k: 'dohi', quote: 'Il n’y aura pas d’eau toute la semaine.', answer: 'Une seule coupure est prévue : samedi de 9 h à 14 h, secteur 3, pour des travaux sur le réseau.', by: 'Service communication, 1er déc. à 10 h', proofs: [['doc', 'Avis de coupure du distributeur d’eau', 'PDF du 30 nov.']], views: '<b>980 habitants</b> ont vu cette réponse.' }
  };
  var VERDICT = { dohi: ['Dohi', 'stamp--dohi', 'Verdict : ', 'La réponse de la mairie'], vrai: ['Vrai', 'stamp--vrai', 'Verdict : ', 'La réponse de la mairie'], encours: ['On vérifie', 'stamp--wait', 'Statut : ', 'En cours de vérification'] };

  function fillRumor(key) {
    var r = RUMORS[key]; if (!r) return;
    state.rumor = key;
    var el = byId.rumeur, v = VERDICT[r.k], q = function (n) { return $('[data-r="' + n + '"]', el); };
    q('quote').textContent = '« ' + r.quote + ' »';
    q('verdict').textContent = v[0];
    q('verdict-k').textContent = v[2];
    var st = $('[data-stamp]', el);
    st.classList.remove('stamp--dohi', 'stamp--vrai', 'stamp--wait'); st.classList.add(v[1]);
    q('answerlabel').textContent = v[3];
    q('answer').textContent = r.answer;
    q('by').textContent = r.by;
    q('answerbox').classList.toggle('answer--wait', r.k === 'encours');
    var list = q('proofs'); list.innerHTML = '';
    r.proofs.forEach(function (p) {
      var li = document.createElement('li');
      li.innerHTML = '<button><span class="proof-ico"><svg aria-hidden="true"><use href="#i-' + p[0] + '"/></svg></span><span class="proof-main"><b></b><span></span></span><svg class="chev" aria-hidden="true"><use href="#i-chevron"/></svg></button>';
      $('b', li).textContent = p[1]; $('.proof-main span', li).textContent = p[2];
      $('button', li).dataset.toast = 'Démo : ici s’ouvre « ' + p[1] + ' ».';
      list.appendChild(li);
    });
    list.hidden = r.proofs.length === 0;
    q('noproof').classList.toggle('is-on', r.proofs.length === 0);
    q('views').innerHTML = r.views;
  }

  /* ------------------------------------------------------------ navigation
     History: a screen opened from a tab is pushed, so the phone's back button walks back through the screens;
     a tab replaces the entry and rewinds to the first one; the receipt replaces the whole report flow.
     Inside an iframe (?embed=1) nothing is pushed, so the parent page keeps its own back button. */
  var ROOTS = { accueil: 1, verifier: 1, agenda: 1, moi: 1 };
  var useHistory = !isEmbed;
  var hist = function () { return history.state && history.state.cpd ? history.state : null; };
  var depth = hist() ? hist().depth : 0, flowBase = null, afterPop = null, afterPopT;

  function rewind(n, then) {
    afterPop = then;
    clearTimeout(afterPopT);
    afterPopT = setTimeout(function () { if (afterPop) { var f = afterPop; afterPop = null; f(); } }, 600);
    history.go(-n);
  }
  function writeHistory(id, mode) {
    try {
      if (mode === 'push') { depth += 1; history.pushState({ cpd: 1, depth: depth }, '', '#/' + id); }
      else if (mode === 'replace') history.replaceState({ cpd: 1, depth: depth }, '', '#/' + id);
    } catch (e) { /* file:// on some browsers */ }
  }

  function goto(id, opts) {
    opts = opts || {};
    var next = byId[id];
    if (!next || id === state.current) return;
    if (useHistory && state.current && !opts.silent && !opts.fromPop && !opts.rewound) {
      var target = ROOTS[id] ? 0 : (id === 'envoye' && flowBase != null ? flowBase : -1);
      if (target >= 0 && depth > target) {
        var again = {}; for (var k in opts) again[k] = opts[k]; again.rewound = true;
        rewind(depth - target, function () { goto(id, again); });
        return;
      }
    }
    var prevId = state.current, prev = byId[prevId];
    var dir = opts.dir || (prev && ORDER.indexOf(id) < ORDER.indexOf(prevId) ? 'back' : 'fwd');
    var isTabSwitch = prev && next.dataset.tab && !next.hasAttribute('data-flow') && $$('[data-tab-go="' + id + '"]').length > 0;

    if (!opts.replace && prevId) {
      if (dir === 'back') state.stack.pop(); else state.stack.push(prevId);
    }
    state.current = id;

    // the entrance stagger plays on the first visit of a screen only
    next.classList.toggle('is-first', !visited[id]); visited[id] = true;
    screens.forEach(function (s) { s.classList.remove('is-active', 'is-leaving'); });
    next.classList.add('is-active');
    var body = $('.body', next); if (body && !opts.keepScroll) body.scrollTop = 0;

    if (prev && !reduce && !isStatic && !opts.instant) {
      prev.classList.add('is-leaving');
      var w = shell.clientWidth, a, b;
      if (isTabSwitch) {
        a = [{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }];
        b = [{ opacity: 1 }, { opacity: 0 }];
      } else if (dir === 'back') {
        next.style.zIndex = 1; prev.style.zIndex = 2;
        a = [{ transform: 'translateX(' + (-w * 0.25) + 'px)', filter: 'brightness(.9)' }, { transform: 'none', filter: 'none' }];
        b = [{ transform: 'none' }, { transform: 'translateX(' + w + 'px)' }];
      } else {
        a = [{ transform: 'translateX(' + w + 'px)' }, { transform: 'none' }];
        b = [{ transform: 'none', filter: 'none' }, { transform: 'translateX(' + (-w * 0.25) + 'px)', filter: 'brightness(.9)' }];
      }
      var o = { duration: isTabSwitch ? 260 : 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
      next.animate(a, o);
      prev.animate(b, o).onfinish = function () { prev.classList.remove('is-leaving'); prev.style.zIndex = ''; next.style.zIndex = ''; };
    }

    var flow = next.hasAttribute('data-flow');
    shell.classList.toggle('no-tabs', flow);
    $('#tabbar').inert = flow;
    $$('[data-tab-go]').forEach(function (b) {
      if (b.dataset.tabGo === next.dataset.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $$('#stage-list button').forEach(function (b) {
      var on = b.dataset.id === id; b.classList.toggle('is-on', on);
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    closeSheets(true);
    onEnter(id, next);
    if (opts.focus) { var h = $('.screen-h', next); if (h) h.focus({ preventScroll: true }); }

    var mode = opts.silent || opts.fromPop ? 'none' : (useHistory && prevId && !opts.replace && !opts.histReplace && !ROOTS[id] ? 'push' : 'replace');
    writeHistory(id, mode);
    if (id === 'signaler-1' && !(prev && prev.hasAttribute('data-flow'))) flowBase = Math.max(0, mode === 'replace' ? depth : depth - 1);
    try { if (parent !== window) parent.postMessage({ type: 'cpd:screen', screen: id }, parentOrigin); } catch (e) {}
  }
  function back(focus) {
    if (useHistory && depth > 0 && hist()) { history.back(); return; }   // popstate shows the screen
    goto(state.stack[state.stack.length - 1] || 'accueil', { dir: 'back', focus: focus, histReplace: true });
  }

  function onEnter(id, el) {
    if (id === 'rumeur') {
      var st = $('[data-stamp]', el);
      st.classList.remove('is-hit'); void st.offsetWidth;
      if (!isStatic && !reduce) setTimeout(function () { st.classList.add('is-hit'); }, 250);
    }
    if (id === 'quartiers') {
      var bars = $$('[data-board] .hbar i', el);
      if (isStatic || reduce) { bars.forEach(function (i) { i.style.setProperty('--k', 1); }); }
      else {
        bars.forEach(function (i) { i.style.transition = 'none'; i.style.setProperty('--k', 0); });
        void el.offsetWidth;
        setTimeout(function () { bars.forEach(function (i) { i.style.transition = ''; i.style.setProperty('--k', 1); }); }, 200);
      }
    }
    if (id === 'moi' && !isStatic) countUp($('[data-count]', el), state.points);
    if (id === 'signaler-1' && !state.photo) resetPhoto();
    if (id === 'signaler-3') {
      // reached straight from a link (screen board, presentation): show a filled example
      if (!state.photo && !state.cat) seedDraft();
      if (!state.sending) $('[data-send-error]').classList.remove('is-on');
      updateRecap();
    }
  }

  /* ------------------------------------------------------------ helpers */
  var toastEl = $('#toast'), toastT;
  function hideToast() { clearTimeout(toastT); toastEl.classList.remove('is-on'); }
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(hideToast, Math.max(5000, msg.length * 80));
  }
  toastEl.addEventListener('click', hideToast);

  function showErr(el, msg) { if (!el) return; el.textContent = msg || ''; el.classList.toggle('is-on', !!msg); }

  function copyText(text, ok, fail) {
    var p = null;
    try { if (navigator.clipboard && window.isSecureContext !== false) p = navigator.clipboard.writeText(text); } catch (e) { p = null; }
    if (!p) { toast(fail); return; }
    p.then(function () { toast(ok); }, function () { toast(fail); });
  }
  function pageUrl() { return location.href.split('?')[0].split('#')[0] + location.hash; }

  var lastFocus = null, coarse = matchMedia('(pointer: coarse)');
  function openSheet(name) {
    var s = $('#sheet-' + name); if (!s) return;
    closeSheets(true);
    lastFocus = document.activeElement;
    shell.classList.add('has-sheet'); s.classList.add('is-open'); s.inert = false;
    $('#screens').inert = true; $('#tabbar').inert = true;
    // on a touch screen, focusing the field would open the keyboard over the sheet
    var f = (!coarse.matches && $('textarea', s)) || $('[data-close]', s);
    setTimeout(function () { if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeSheets(silent) {
    var open = $$('.sheet.is-open');
    shell.classList.remove('has-sheet');
    $$('.sheet').forEach(function (s) { s.classList.remove('is-open'); s.inert = true; });
    $('#screens').inert = false;
    $('#tabbar').inert = shell.classList.contains('no-tabs');
    if (open.length && !silent && lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function plural(n, w) { return n + ' ' + w + (Math.abs(n) > 1 ? 's' : ''); }
  function setPoints(n, animate) {
    var from = state.points; state.points = n;
    $$('[data-points]').forEach(function (el) { if (animate && !reduce) countUp(el, n, from); else el.textContent = n; });
    $$('.points-pill').forEach(function (p) { p.classList.remove('is-bump'); void p.offsetWidth; p.classList.add('is-bump'); });
    updateGoal(); refreshRewards();
  }
  /* the wallet bar points at the cheapest reward still out of reach */
  function updateGoal() {
    var next = null;
    $$('.reward').forEach(function (r) {
      if (!r.classList.contains('is-done') && +r.dataset.cost > state.points && (!next || +r.dataset.cost < +next.dataset.cost)) next = r;
    });
    var bar = $('[data-goal-bar]'), txt = $('[data-goal-text]');
    if (!bar) return;
    txt.textContent = '';
    if (!next) { bar.hidden = true; txt.textContent = 'Vous avez assez de points pour les récompenses restantes.'; return; }
    var cost = +next.dataset.cost;
    bar.hidden = false;
    bar.setAttribute('aria-label', 'Vers ' + next.dataset.goal);
    bar.setAttribute('aria-valuemax', cost);
    bar.setAttribute('aria-valuenow', state.points);
    $('i', bar).style.width = Math.round(state.points / cost * 100) + '%';
    var b = document.createElement('b'); b.textContent = plural(cost - state.points, 'point');
    txt.append('Encore ', b, ' pour ' + next.dataset.goal);
  }
  function countUp(el, to, from) {
    if (!el) return;
    if (reduce) { el.textContent = to; return; }
    from = from == null ? Math.max(0, to - 60) : from;
    var t0 = performance.now(), d = 900;
    (function f(t) {
      var k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }

  /* simulated voice message in a local language: 6 s, the length shown on the player; it has a stop button */
  var AUDIO_MS = 6000, audioT, audioHideT;
  function playAudio(what) {
    var bar = $('#audio-bar'), pl = $('.player', byId.alerte);
    var playing = bar.classList.contains('is-on') && !bar.classList.contains('is-ended');
    clearTimeout(audioT); clearTimeout(audioHideT);
    if (playing) { stopAudio('Lecture arrêtée'); return; }
    bar.classList.remove('is-ended'); bar.classList.add('is-on');
    pl.classList.toggle('is-playing', state.current === 'alerte');
    $('.player-btn', pl).setAttribute('aria-label', 'Mettre en pause');
    $('.ab-label', bar).textContent = (what === 'reponse' ? 'Réponse de la mairie, en ' : 'Alerte inondation, en ') + state.lang;
    audioT = setTimeout(function () { stopAudio('Lecture terminée'); }, AUDIO_MS);
  }
  function stopAudio(msg) {
    var bar = $('#audio-bar'), pl = $('.player', byId.alerte);
    clearTimeout(audioT); clearTimeout(audioHideT);
    pl.classList.remove('is-playing');
    $('.player-btn', pl).setAttribute('aria-label', 'Écouter l’alerte');
    if (!bar.classList.contains('is-on')) return;
    $('.ab-label', bar).textContent = msg;
    bar.classList.add('is-ended');
    audioHideT = setTimeout(hideAudio, 1800);
  }
  function hideAudio() {
    var bar = $('#audio-bar');
    clearTimeout(audioT); clearTimeout(audioHideT);
    bar.classList.remove('is-on', 'is-ended');
    $('.player', byId.alerte).classList.remove('is-playing');
    $('.player-btn', byId.alerte).setAttribute('aria-label', 'Écouter l’alerte');
  }

  /* exclusive choices (category, language): radio groups with arrow keys and one tab stop */
  function setRadio(group, item) {
    $$('[role="radio"]', group).forEach(function (r, i) {
      var on = r === item;
      r.setAttribute('aria-checked', on);
      r.tabIndex = on || (!item && i === 0) ? 0 : -1;
    });
  }
  document.addEventListener('keydown', function (e) {
    var r = e.target.closest && e.target.closest('[role="radio"]');
    if (!r) return;
    var all = $$('[role="radio"]', r.closest('[role="radiogroup"]')), i = all.indexOf(r), n;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = all[(i + 1) % all.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = all[(i - 1 + all.length) % all.length];
    else if (e.key === 'Home') n = all[0];
    else if (e.key === 'End') n = all[all.length - 1];
    if (!n) return;
    e.preventDefault(); n.focus(); n.click();
  });

  /* ------------------------------------------------------------ the report draft */
  var lieu = $('#lieu'), precision = $('#precision'), sendBtn = $('[data-send]');
  var PLACE_DEFAULT = lieu.value, SEND_LABEL = sendBtn.firstChild.nodeValue, VF_LABEL = $('[data-viewfinder]').getAttribute('aria-label');
  var SERVICE = { 'Ordures': 'Au service propreté', 'Caniveau bouché': 'Au service assainissement', 'Lampadaire en panne': 'Au service éclairage', 'Rue inondée': 'Au service voirie', 'Route abîmée': 'Au service voirie', 'Autre': 'À la mairie, qui trie' };
  var sendT;

  function resetPhoto() {
    var vf = $('[data-viewfinder]'); vf.classList.remove('has-photo', 'is-flash');
    vf.setAttribute('aria-label', VF_LABEL);
    $('[data-photo-hint]').hidden = false; state.photo = false;
  }
  function takePhoto(msg) {
    var vf = $('[data-viewfinder]');
    vf.classList.remove('is-flash'); void vf.offsetWidth; vf.classList.add('is-flash', 'has-photo');
    vf.setAttribute('aria-label', 'Photo prise : dépôt d’ordures devant l’école');
    $('[data-photo-hint]').hidden = true; showErr($('[data-photo-err]')); state.photo = true;
    toast(msg || 'Photo prise.');
  }
  function placeShort() { return lieu.value.trim().split(',')[0]; }
  function placeFull() { var p = precision.value.trim(); return lieu.value.trim() + (p ? ' (' + p + ')' : ''); }
  function updateRecap() {
    var p = precision.value.trim();
    $('[data-recap-cat]').textContent = state.cat || 'Problème à choisir';
    $('[data-recap-extra]').textContent = (placeShort() || 'Lieu à préciser') + (p ? ' (' + p + ')' : '') + ', photo jointe' + (state.voice ? ', message vocal joint' : '');
  }
  function placeError() {
    lieu.removeAttribute('readonly'); $('[data-edit-place]').textContent = 'Valider';
    lieu.setAttribute('aria-invalid', 'true');
    showErr($('[data-lieu-err]'), 'Indiquez le lieu : une rue, un repère ou un quartier.');
    lieu.focus();
  }
  function commitPlace() {
    if (!lieu.value.trim()) { placeError(); return false; }
    lieu.setAttribute('readonly', ''); lieu.removeAttribute('aria-invalid');
    $('[data-edit-place]').textContent = 'Modifier';
    showErr($('[data-lieu-err]')); updateRecap();
    return true;
  }
  function seedDraft() {
    var vf = $('[data-viewfinder]'); vf.classList.add('has-photo'); state.photo = true; $('[data-photo-hint]').hidden = true;
    state.cat = 'Ordures'; setRadio($('.cats'), $('.cat[data-cat="Ordures"]'));
  }
  function resetDraft() {
    clearTimeout(sendT); state.sending = false;
    resetPhoto();
    state.cat = null; state.voice = false;
    setRadio($('.cats'), null);
    lieu.value = PLACE_DEFAULT; lieu.setAttribute('readonly', ''); lieu.removeAttribute('aria-invalid');
    $('[data-edit-place]').textContent = 'Modifier';
    precision.value = '';
    $('[data-mic]').setAttribute('aria-pressed', 'false');
    sendBtn.firstChild.nodeValue = SEND_LABEL; sendBtn.classList.remove('is-loading'); sendBtn.removeAttribute('aria-busy');
    $('[data-send-error]').classList.remove('is-on');
    ['[data-photo-err]', '[data-cat-err]', '[data-lieu-err]'].forEach(function (s) { showErr($(s)); });
    updateRecap();
  }

  /* send the report: loading, then success or a kept-offline error. One send at a time. */
  function send(btn) {
    if (state.sending) return;
    if (!lieu.hasAttribute('readonly') || !lieu.value.trim()) { if (!commitPlace()) return; }
    state.sending = true;
    var err = $('[data-send-error]');
    err.classList.remove('is-on');
    btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true');
    btn.firstChild.nodeValue = 'Envoi en cours ';
    sendT = setTimeout(function () {
      state.sending = false;
      btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy');
      if (state.sendFails) {
        state.sendFails = false;
        err.classList.add('is-on');
        btn.firstChild.nodeValue = 'Réessayer l’envoi';
        return;
      }
      $('[data-ticket-cat]').textContent = state.cat || 'Signalement';
      $('[data-ticket-place]').textContent = placeFull();
      var step = $('#envoye .track li.is-on'); if (step) step.lastChild.nodeValue = SERVICE[state.cat] || 'À la mairie';
      goto('envoye', { focus: true });
      resetDraft();
    }, isStatic ? 0 : 900);
  }

  /* list states: empty after a filter, retry after an error */
  function syncEmpty(listName) {
    var list = $('[data-list="' + listName + '"]'), empty = $('[data-empty="' + listName + '"]');
    if (!list || !empty) return;
    var any = $$(':scope > li', list).some(function (li) { return !li.classList.contains('is-hidden'); });
    empty.classList.toggle('is-on', !any);
  }
  function applyFilter(listName, chip) {
    var group = $('[data-filter="' + listName + '"]'); if (!group) return;
    chip = chip || $('.chip-f[aria-pressed="true"]', group) || $('[data-f="all"]', group);
    var f = chip.dataset.f;
    $$('.chip-f', group).forEach(function (c) { c.setAttribute('aria-pressed', c === chip); });
    $$('[data-list="' + listName + '"] > li').forEach(function (it) { it.classList.toggle('is-hidden', f !== 'all' && it.dataset.k !== f); });
    syncEmpty(listName);
  }
  function clearEtat() { delete html.dataset.etat; }

  /* rewards: confirm first, then one code per reward, kept under « Mes codes » */
  function addCode(title, code) {
    var li = document.createElement('li'), b = document.createElement('b'), c = document.createElement('span');
    b.textContent = title; c.className = 'mono'; c.textContent = code;
    li.append(b, c); $('[data-codes-list]').appendChild(li);
    $('[data-codes]').hidden = false;
  }
  function refreshRewards() {
    $$('.reward').forEach(function (r) {
      var b = $('[data-redeem]', r);
      b.removeAttribute('aria-label');
      if (r.classList.contains('is-done')) { b.classList.remove('btn--green', 'btn--locked'); b.removeAttribute('aria-describedby'); return; }
      var ok = +r.dataset.cost <= state.points;
      b.classList.toggle('btn--green', ok); b.classList.toggle('btn--locked', !ok);
      if (ok) b.removeAttribute('aria-describedby'); else b.setAttribute('aria-describedby', 'reward-lock-hint');
    });
  }

  /* ------------------------------------------------------------ events */
  var pendingReward = null;
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t || !shell.contains(t) && !t.closest('.stage')) return;

    if (t.matches('[data-audio]')) { playAudio(t.dataset.audio); return; }
    if (t.matches('.ab-x')) { hideAudio(); return; }
    if (t.matches('[data-sheet]')) { openSheet(t.dataset.sheet); return; }
    if (t.matches('[data-shutter]')) { takePhoto(); return; }
    if (t.matches('[data-gallery]')) { takePhoto('Photo choisie dans la galerie.'); return; }
    if (t.matches('[data-flash]')) {
      var on = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', on);
      toast(on ? 'Flash activé.' : 'Flash coupé.'); return;
    }
    if (t.matches('[data-copy]')) { copyText(t.dataset.copy, 'Code ' + t.dataset.copy + ' copié.', 'Copiez le code : ' + t.dataset.copy); return; }
    if (t.matches('[data-copy-invite]')) {
      var code = t.dataset.copyInvite;
      copyText('Rejoignez-moi sur Zéro Dohi avec mon code ' + code + ' : ' + location.href.split(/[?#]/)[0], 'Lien d’invitation copié.', 'Copiez le code : ' + code);
      return;
    }
    if (t.matches('[data-copy-page]')) { closeSheets(); copyText(pageUrl(), 'Lien copié.', 'Copiez le lien : ' + pageUrl()); return; }
    if (t.matches('[data-cancel-report]')) {
      var had = state.photo || state.cat;
      resetDraft();
      goto('accueil', { dir: 'back', focus: true });
      if (had) toast('Signalement annulé.');
      return;
    }
    if (t.matches('[data-edit-place]')) {
      if (lieu.hasAttribute('readonly')) { lieu.removeAttribute('readonly'); lieu.focus(); lieu.select(); t.textContent = 'Valider'; }
      else commitPlace();
      return;
    }
    if (t.matches('[data-mic]')) {
      var rec = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', rec);
      if (!rec) { state.voice = true; updateRecap(); toast('Message vocal ajouté (0:06).'); }
      else toast('Parlez, la mairie écoute. Appuyez encore pour arrêter.');
      return;
    }
    if (t.matches('[data-send]')) { send(t); return; }
    if (t.matches('[data-retry]')) {
      var scr = t.closest('.screen'); html.dataset.etat = 'chargement';
      setTimeout(clearEtat, isStatic ? 0 : 900);
      if (scr) { var h = $('.screen-h', scr); if (h) h.focus({ preventScroll: true }); }
      return;
    }
    if (t.matches('[data-add]')) {
      var added = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', added);
      toast(added ? 'Ajouté à votre calendrier. Rappel dans l’application la veille.' : 'Retiré de votre calendrier.');
      return;
    }
    if (t.matches('[data-redeem]')) {
      var r = t.closest('.reward'), cost = +r.dataset.cost;
      if (r.classList.contains('is-done')) { toast('Déjà échangé. Votre code ' + r.dataset.code + ' est dans « Moi », sous « Mes codes ».'); return; }
      if (cost > state.points) { toast('Encore ' + plural(cost - state.points, 'point') + ' pour cette récompense.'); return; }
      pendingReward = r;
      $('[data-redeem-title]').textContent = $('b', r).textContent;
      $('[data-redeem-cost]').textContent = 'Cet échange utilise ' + cost + ' de vos ' + state.points + ' points.';
      $('[data-redeem-ask]').hidden = false; $('[data-redeem-done]').hidden = true;
      openSheet('redeem'); return;
    }
    if (t.matches('[data-confirm-redeem]')) {
      if (!pendingReward) { closeSheets(); return; }
      var rw = pendingReward; pendingReward = null;
      rw.classList.add('is-done'); $('[data-redeem]', rw).textContent = 'Échangé';
      setPoints(state.points - +rw.dataset.cost, true);
      addCode($('b', rw).textContent, rw.dataset.code);
      $('[data-redeem-code]').textContent = rw.dataset.code;
      $('[data-redeem-ask]').hidden = true; $('[data-redeem-done]').hidden = false;
      $('[data-redeem-code-box]').focus();
      return;
    }
    if (t.matches('[data-confirm-inc]')) {
      var inc = t.closest('.inc'), yes = t.dataset.confirmInc === 'oui', count = $('[data-inc-count]', inc);
      inc.classList.add('is-voted');
      count.tabIndex = -1;
      if (yes) {
        var n = +inc.dataset.inc + 1;
        $$('.inc-meter i', inc).forEach(function (i, k) { i.classList.toggle('is-on', k < n); });
        if (n >= 3) {
          var badge = $('.badge', inc);
          badge.className = 'badge badge--orange';
          badge.innerHTML = '<svg aria-hidden="true"><use href="#i-users"/></svg>Confirmé par ' + n + ' voisins';
          inc.closest('li').dataset.k = 'crowd';
          count.textContent = 'Confirmé. La mairie envoie un agent vérifier.';
        } else {
          count.textContent = n + ' voisins confirment';
        }
        setPoints(state.points + 5, true);
        toast('Merci, votre confirmation compte. +5 points.');
      } else toast('Merci. Si d’autres voisins le disent, l’incident sera retiré.');
      // the buttons are gone: keep focus on the card, or on the filter if the card left the list
      applyFilter('incidents');
      if (inc.closest('li').classList.contains('is-hidden')) $('[data-filter="incidents"] .chip-f[aria-pressed="true"]').focus();
      else count.focus();
      return;
    }
    if (t.matches('[data-ask-send]')) {
      var ta = $('#rumeur-txt'), errEl = $('[data-ask-error]');
      if (!ta.value.trim()) { ta.setAttribute('aria-invalid', 'true'); errEl.classList.add('is-on'); ta.focus(); return; }
      ta.removeAttribute('aria-invalid'); errEl.classList.remove('is-on'); ta.value = '';
      closeSheets(); toast('Envoyé. La mairie répond sous 24 h.'); return;
    }
    if (t.matches('.cat')) {
      setRadio(t.parentElement, t);
      state.cat = t.dataset.cat;
      showErr($('[data-cat-err]'));
      updateRecap();
      return;
    }
    if (t.matches('.lang')) { setRadio(t.parentElement, t); state.lang = t.dataset.lang; return; }
    if (t.matches('.chip-f') || t.matches('[data-show-all]')) {
      var group = t.matches('.chip-f') ? t.parentElement : $('[data-filter="' + t.dataset.showAll + '"]');
      applyFilter(group.dataset.filter, t.matches('.chip-f') ? t : $('[data-f="all"]', group));
      return;
    }
    if (t.hasAttribute('data-close')) {
      if (t.dataset.toast) toast(t.dataset.toast);
      closeSheets(); return;
    }
    if (t.hasAttribute('data-back')) { back(true); return; }
    if (t.matches('[data-needs-photo]') && !state.photo) {
      e.preventDefault(); showErr($('[data-photo-err]'), 'Il manque la photo. Touchez le bouton rond pour la prendre.'); return;
    }
    if (t.matches('[data-needs-cat]') && !state.cat) {
      e.preventDefault(); showErr($('[data-cat-err]'), 'Choisissez le type de problème pour continuer.'); return;
    }
    if (t.dataset.go) {
      e.preventDefault();
      if (t.dataset.rumor) fillRumor(t.dataset.rumor);
      goto(t.dataset.go, { dir: t.dataset.dir, focus: true });
      if (t.dataset.toast) toast(t.dataset.toast);
      return;
    }
    if (t.dataset.toast) toast(t.dataset.toast);
  });
  $('[data-scrim]').addEventListener('click', function () { closeSheets(); });

  $('#rumeur-txt').addEventListener('input', function () {
    if (this.value.trim()) { this.removeAttribute('aria-invalid'); $('[data-ask-error]').classList.remove('is-on'); }
  });
  lieu.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !lieu.hasAttribute('readonly')) { e.preventDefault(); commitPlace(); } });
  lieu.addEventListener('input', function () {
    if (lieu.value.trim()) { lieu.removeAttribute('aria-invalid'); showErr($('[data-lieu-err]')); }
    updateRecap();
  });
  precision.addEventListener('input', updateRecap);

  /* keyboard: Escape closes a sheet, Tab stays inside an open sheet */
  document.addEventListener('keydown', function (e) {
    var open = $('.sheet.is-open');
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheets(); return; }
    if (e.key === 'Tab') {
      var f = $$('button, textarea, input, select, a[href], [tabindex]:not([tabindex="-1"])', open).filter(function (x) {
        return !x.disabled && !x.closest('[hidden]') && x.getClientRects().length > 0;
      });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !open.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !open.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    }
  });

  // repeated buttons ("Je confirme", "Ajouter à mon calendrier") are described by their card title
  var uid = 0;
  function describeBy(btns, title) {
    if (!title || !btns.length) return;
    if (!title.id) title.id = 'cpd-t' + (++uid);
    btns.forEach(function (b) { b.setAttribute('aria-describedby', title.id); });
  }
  $$('.inc').forEach(function (inc) { describeBy($$('[data-confirm-inc]', inc), $(':scope > b', inc)); });
  $$('.event').forEach(function (ev) { describeBy($$('[data-add]', ev), $('.ev-main > b', ev)); });

  // before / after slider
  $$('[data-ba]').forEach(function (ba) {
    var input = $('input', ba);
    var sync = function () {
      ba.style.setProperty('--p', input.value + '%');
      input.setAttribute('aria-valuetext', 'Avant : ' + input.value + ' %, après : ' + (100 - input.value) + ' %');
    };
    input.addEventListener('input', sync); sync();
  });

  /* ------------------------------------------------------------ scripted demo, driven by the presentation */
  var demoTimers = [];
  function clearDemo() { demoTimers.forEach(clearTimeout); demoTimers = []; }
  function at(ms, fn) { demoTimers.push(setTimeout(fn, ms)); }
  function demo(name) {
    clearDemo();
    if (name === 'signaler') {
      resetDraft(); state.sendFails = false; goto('signaler-1', { instant: true });
      at(900, function () { takePhoto(); });
      at(2000, function () { goto('signaler-2'); });
      at(2900, function () { $('.cat[data-cat="Ordures"]').click(); });
      at(3800, function () { goto('signaler-3'); });
      at(5200, function () { send(sendBtn); });
    }
    if (name === 'rumeur') {
      goto('verifier', { instant: true });
      at(1200, function () { fillRumor('marche'); goto('rumeur'); });
    }
  }

  /* messages from the presentation: same origin only (both 'null' when opened from file://) */
  var parentOrigin = location.origin !== 'null' ? location.origin : '*';
  window.addEventListener('message', function (e) {
    if (!(e.origin === location.origin || (location.origin === 'null' && e.origin === 'null'))) return;
    var d = e.data || {};
    if (d.type === 'cpd:goto' && byId[d.screen]) { clearDemo(); if (d.rumor) fillRumor(d.rumor); goto(d.screen, { dir: d.dir, instant: d.instant }); }
    if (d.type === 'cpd:demo') demo(d.name);
  });
  window.CPD = { goto: goto, demo: demo, toast: toast };

  /* ------------------------------------------------------------ stage (desktop) */
  var list = $('#stage-list');
  if (list) {
    ORDER.forEach(function (id) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.dataset.id = id; b.textContent = LABELS[id];
      b.addEventListener('click', function () { clearDemo(); goto(id, { replace: true }); });
      li.appendChild(b); list.appendChild(li);
    });
  }
  function fit() {
    if (!html.classList.contains('is-stage')) return;
    var s = Math.min(1, (innerHeight - 48) / 868);
    $('#viewport').style.setProperty('--s', s.toFixed(3));
  }
  addEventListener('resize', fit);
  addEventListener('orientationchange', fit);
  if (window.CPD_MOBILE_MQ && !isEmbed) {
    var modeMq = matchMedia(window.CPD_MOBILE_MQ);
    if (modeMq.addEventListener) modeMq.addEventListener('change', fit); else modeMq.addListener(fit);
  }
  fit();

  /* ------------------------------------------------------------ boot */
  if (html.dataset.etat === 'chargement' && !isStatic) setTimeout(clearEtat, 1800);
  function fromHash() { var h = location.hash.replace(/^#\/?/, ''); return byId[h] ? h : 'accueil'; }
  addEventListener('popstate', function () {
    var st = hist();
    if (afterPop) { depth = st ? st.depth : 0; clearTimeout(afterPopT); var f = afterPop; afterPop = null; f(); return; }
    var h = fromHash();
    // an entry typed by hand has no state: it sits on top of the last one
    var nd = st ? st.depth : depth + 1, dir = nd < depth ? 'back' : 'fwd';
    depth = nd;
    if (h !== state.current) { clearDemo(); goto(h, { fromPop: true, dir: dir, focus: true }); }
    if (!st) writeHistory(h, 'replace');
  });
  addEventListener('hashchange', function () { var h = fromHash(); if (h !== state.current) goto(h, { replace: true }); });
  if (html.dataset.etat === 'vide') { syncEmpty('rumors'); syncEmpty('events'); }
  setRadio($('.cats'), null);
  updateRecap();
  goto(fromHash(), { instant: true, replace: true });
  refreshRewards();
  updateGoal();
})();
