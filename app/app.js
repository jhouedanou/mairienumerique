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

  var state = { current: null, stack: [], points: 120, photo: false, cat: 'Ordures', lang: 'dioula', rumor: 'marche', sendFails: html.dataset.etat === 'erreur' };

  var ORDER = ['accueil', 'alerte', 'verifier', 'rumeur', 'signaler-1', 'signaler-2', 'signaler-3', 'envoye', 'suivi', 'agenda', 'moi', 'recompenses', 'quartiers', 'parrainer', 'sources', 'integrite', 'incidents'];
  var LABELS = { accueil: 'Accueil', alerte: 'Alerte inondation', verifier: 'Vrai ou dohi ?', rumeur: 'Réponse de la mairie', 'signaler-1': 'Signaler : la photo', 'signaler-2': 'Signaler : le problème', 'signaler-3': 'Signaler : le lieu', envoye: 'Signalement envoyé', suivi: 'Mes signalements', agenda: 'Agenda', moi: 'Mes points', recompenses: 'Récompenses', quartiers: 'Quartiers du mois', parrainer: 'Parrainer un voisin', sources: 'Mes sources', integrite: 'Intégrité', incidents: 'Incidents du quartier' };

  /* Rumours shown on the detail screen. Demo content. */
  var RUMORS = {
    marche: { k: 'dohi', quote: 'Le grand marché ferme demain.', answer: 'Le marché reste ouvert. Seule l’allée C ferme jeudi, de 6 h à 12 h, pour curer les caniveaux avant la pluie.', by: 'Service communication, 3 déc. à 11 h 20', proofs: [['doc', 'Arrêté municipal n° 2026-114', 'PDF signé par le maire'], ['image', 'Affiche posée au marché', 'Photo du 3 déc. à 9 h 05']], views: '<b>1 240 habitants</b> ont vu cette réponse. Le gbairai s’arrête ici.' },
    boutiques: { k: 'encours', quote: 'On va casser les boutiques de la rue des Lokomas.', answer: 'Le service urbanisme vérifie. La mairie publie sa réponse et ses preuves sous 24 h.', by: 'Demande reçue le 3 déc. à 18 h 05', proofs: [], views: '<b>86 habitants</b> attendent cette réponse. Vous serez prévenu.' },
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
      li.innerHTML = '<button><span class="proof-ico"><svg aria-hidden="true"><use href="#i-' + p[0] + '"/></svg></span><div><b></b><span></span></div><svg class="chev" aria-hidden="true"><use href="#i-chevron"/></svg></button>';
      $('b', li).textContent = p[1]; $('div span', li).textContent = p[2];
      $('button', li).dataset.toast = 'Démo : ici s’ouvre « ' + p[1] + ' ».';
      list.appendChild(li);
    });
    list.hidden = r.proofs.length === 0;
    q('noproof').classList.toggle('is-on', r.proofs.length === 0);
    q('views').innerHTML = r.views;
  }

  /* ------------------------------------------------------------ navigation */
  function goto(id, opts) {
    opts = opts || {};
    var next = byId[id];
    if (!next || id === state.current) return;
    var prev = byId[state.current];
    var dir = opts.dir || (prev && ORDER.indexOf(id) < ORDER.indexOf(state.current) ? 'back' : 'fwd');
    var isTabSwitch = prev && next.dataset.tab && !next.hasAttribute('data-flow') && $$('[data-tab-go="' + id + '"]').length > 0;

    if (!opts.replace && state.current) {
      if (dir === 'back') state.stack.pop(); else state.stack.push(state.current);
    }
    state.current = id;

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
    if (!opts.silent && location.hash !== '#/' + id) history.replaceState(null, '', '#/' + id);
    try { if (parent !== window) parent.postMessage({ type: 'cpd:screen', screen: id }, '*'); } catch (e) {}
  }
  function back(focus) { goto(state.stack[state.stack.length - 1] || 'accueil', { dir: 'back', focus: focus }); }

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
    if (id === 'signaler-3') { $('[data-send-error]').classList.remove('is-on'); }
  }

  /* ------------------------------------------------------------ helpers */
  var toastT;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }

  var lastFocus = null;
  function openSheet(name) {
    var s = $('#sheet-' + name); if (!s) return;
    closeSheets(true);
    lastFocus = document.activeElement;
    shell.classList.add('has-sheet'); s.classList.add('is-open'); s.inert = false;
    $('#screens').inert = true; $('#tabbar').inert = true;
    var f = $('textarea', s) || $('[data-close]', s);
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
  function setPoints(n, animate) {
    var from = state.points; state.points = n;
    $$('[data-points]').forEach(function (el) { if (animate && !reduce) countUp(el, n, from); else el.textContent = n; });
    $$('.points-pill').forEach(function (p) { p.classList.remove('is-bump'); void p.offsetWidth; p.classList.add('is-bump'); });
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

  /* simulated voice message in a local language; stops by itself after 6 s and has a stop button */
  var audioT;
  function playAudio(what) {
    var bar = $('#audio-bar'), pl = $('.player', byId.alerte);
    var on = !bar.classList.contains('is-on');
    clearTimeout(audioT);
    bar.classList.toggle('is-on', on);
    pl.classList.toggle('is-playing', on && state.current === 'alerte');
    $('.player-btn', pl).setAttribute('aria-label', on ? 'Mettre en pause' : 'Écouter l’alerte');
    var label = (what === 'reponse' ? 'Réponse de la mairie, en ' : 'Alerte inondation, en ') + state.lang;
    $('.ab-label', bar).textContent = on ? label : 'Lecture arrêtée';
    if (on) audioT = setTimeout(stopAudio, 6000);
  }
  function stopAudio() {
    var bar = $('#audio-bar'), pl = $('.player', byId.alerte);
    bar.classList.remove('is-on'); pl.classList.remove('is-playing');
    $('.player-btn', pl).setAttribute('aria-label', 'Écouter l’alerte');
  }

  /* photo */
  function resetPhoto() {
    var vf = $('[data-viewfinder]'); vf.classList.remove('has-photo', 'is-flash');
    $('[data-needs-photo]').disabled = true; $('[data-photo-hint]').hidden = false; state.photo = false;
  }
  function takePhoto() {
    var vf = $('[data-viewfinder]');
    vf.classList.remove('is-flash'); void vf.offsetWidth; vf.classList.add('is-flash', 'has-photo');
    $('[data-needs-photo]').disabled = false; $('[data-photo-hint]').hidden = true; state.photo = true;
  }

  /* list states: empty after a filter, retry after an error */
  function syncEmpty(listName) {
    var list = $('[data-list="' + listName + '"]'), empty = $('[data-empty="' + listName + '"]');
    if (!list || !empty) return;
    var any = $$(':scope > li', list).some(function (li) { return !li.classList.contains('is-hidden'); });
    empty.classList.toggle('is-on', !any);
  }
  function clearEtat() { delete html.dataset.etat; }

  /* send the report: loading, then success or a kept-offline error */
  function send(btn) {
    var err = $('[data-send-error]');
    err.classList.remove('is-on');
    btn.classList.add('is-loading'); btn.setAttribute('aria-busy', 'true');
    btn.firstChild.nodeValue = 'Envoi en cours ';
    setTimeout(function () {
      btn.classList.remove('is-loading'); btn.removeAttribute('aria-busy');
      if (state.sendFails) {
        state.sendFails = false;
        err.classList.add('is-on');
        btn.firstChild.nodeValue = 'Réessayer l’envoi';
        return;
      }
      btn.firstChild.nodeValue = 'Envoyer le signalement';
      $$('[data-recap-cat]').forEach(function (el) { el.textContent = state.cat; });
      goto('envoye', { focus: true });
    }, isStatic ? 0 : 900);
  }

  /* ------------------------------------------------------------ events */
  var pendingReward = null;
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a');
    if (!t || !shell.contains(t) && !t.closest('.stage')) return;

    if (t.matches('[data-audio]')) { playAudio(t.dataset.audio); return; }
    if (t.matches('.ab-x')) { stopAudio(); return; }
    if (t.matches('[data-sheet]')) { openSheet(t.dataset.sheet); return; }
    if (t.matches('[data-shutter], [data-gallery]')) { takePhoto(); if (t.matches('[data-gallery]')) toast('Photo choisie dans la galerie.'); return; }
    if (t.matches('[data-flash]')) {
      var on = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', on);
      toast(on ? 'Flash activé.' : 'Flash coupé.'); return;
    }
    if (t.matches('[data-copy]')) {
      try { if (navigator.clipboard) navigator.clipboard.writeText(t.dataset.copy).catch(function () {}); } catch (err) {}
      toast('Code ' + t.dataset.copy + ' copié.'); return;
    }
    if (t.matches('[data-edit-place]')) {
      var input = $('[data-place]'), editing = input.hasAttribute('readonly');
      if (editing) { input.removeAttribute('readonly'); input.focus(); input.select(); t.textContent = 'Valider'; }
      else { input.setAttribute('readonly', ''); t.textContent = 'Modifier'; $('[data-recap-extra]').textContent = input.value.split(',')[0] + ', photo jointe'; }
      return;
    }
    if (t.matches('[data-mic]')) {
      var rec = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', rec);
      t.setAttribute('aria-label', rec ? 'Arrêter l’enregistrement' : 'Enregistrer un message vocal');
      if (!rec) { $('[data-recap-extra]').textContent = 'Rue Monseigneur Joseph Akichi, photo et message vocal joints'; toast('Message vocal ajouté (0:06).'); }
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
      t.textContent = added ? 'Ajouté. Rappel dans l’application la veille' : 'Ajouter à mon calendrier';
      return;
    }
    if (t.matches('[data-redeem]')) {
      var r = t.closest('.reward'), cost = +r.dataset.cost;
      if (r.classList.contains('is-done')) { toast('Déjà échangé. Votre code est dans « Moi ».'); return; }
      if (cost > state.points) { toast('Encore ' + (cost - state.points) + ' points pour cette récompense.'); return; }
      pendingReward = r; $('[data-redeem-title]').textContent = $('b', r).textContent; openSheet('redeem'); return;
    }
    if (t.matches('[data-confirm-redeem]')) {
      if (pendingReward) {
        setPoints(state.points - +pendingReward.dataset.cost, true);
        pendingReward.classList.add('is-done'); $('[data-redeem]', pendingReward).textContent = 'Échangé';
        refreshRewards(); pendingReward = null;
      }
      closeSheets(); toast('C’est fait. Votre code est dans « Moi ».'); return;
    }
    if (t.matches('[data-confirm-inc]')) {
      var inc = t.closest('.inc'), yes = t.dataset.confirmInc === 'oui';
      inc.classList.add('is-voted');
      if (!yes) { toast('Merci. Si d’autres voisins le disent, l’incident sera retiré.'); return; }
      var n = +inc.dataset.inc + 1;
      $$('.inc-meter i', inc).forEach(function (i, k) { i.classList.toggle('is-on', k < n); });
      if (n >= 3) {
        var badge = $('.badge', inc);
        badge.className = 'badge badge--orange';
        badge.innerHTML = '<svg aria-hidden="true"><use href="#i-users"/></svg>Confirmé par ' + n + ' voisins';
        inc.closest('li').dataset.k = 'crowd';
        $('[data-inc-count]', inc).textContent = 'Confirmé. La mairie envoie un agent vérifier.';
      } else {
        $('[data-inc-count]', inc).textContent = n + ' voisins confirment';
      }
      setPoints(state.points + 5, true);
      toast('Merci, votre confirmation compte. +5 points.');
      return;
    }
    if (t.matches('[data-ask-send]')) {
      var ta = $('#rumeur-txt'), errEl = $('[data-ask-error]');
      if (!ta.value.trim()) { ta.setAttribute('aria-invalid', 'true'); errEl.classList.add('is-on'); ta.focus(); return; }
      ta.removeAttribute('aria-invalid'); errEl.classList.remove('is-on'); ta.value = '';
      closeSheets(); toast('Envoyé. La mairie répond sous 24 h.'); return;
    }
    if (t.matches('.cat')) {
      $$('.cat').forEach(function (c) { c.setAttribute('aria-pressed', c === t); });
      state.cat = t.dataset.cat;
      $$('[data-recap-cat]').forEach(function (el) { el.textContent = state.cat; });
      return;
    }
    if (t.matches('.lang')) {
      $$('.lang').forEach(function (c) { c.setAttribute('aria-pressed', c === t); });
      state.lang = t.dataset.lang; return;
    }
    if (t.matches('.chip-f') || t.matches('[data-show-all]')) {
      var group = t.matches('.chip-f') ? t.parentElement : $('[data-filter="' + t.dataset.showAll + '"]');
      var chip = t.matches('.chip-f') ? t : $('[data-f="all"]', group), f = chip.dataset.f;
      $$('.chip-f', group).forEach(function (c) { c.setAttribute('aria-pressed', c === chip); });
      var listName = group.dataset.filter;
      $$('[data-list="' + listName + '"] > li').forEach(function (it) { it.classList.toggle('is-hidden', f !== 'all' && it.dataset.k !== f); });
      syncEmpty(listName);
      return;
    }
    if (t.hasAttribute('data-close')) {
      if (t.dataset.toast) toast(t.dataset.toast);
      closeSheets(); return;
    }
    if (t.hasAttribute('data-back')) { back(true); return; }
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
  $('#lieu').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('[data-edit-place]').click(); });

  /* keyboard: Escape closes a sheet, Tab stays inside an open sheet */
  document.addEventListener('keydown', function (e) {
    var open = $('.sheet.is-open');
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); closeSheets(); return; }
    if (e.key === 'Tab') {
      var f = $$('button, textarea, input, a[href]', open).filter(function (x) { return !x.disabled; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  function refreshRewards() {
    $$('.reward').forEach(function (r) {
      if (r.classList.contains('is-done')) return;
      var b = $('[data-redeem]', r), ok = +r.dataset.cost <= state.points;
      b.classList.toggle('btn--green', ok); b.classList.toggle('btn--locked', !ok);
      b.setAttribute('aria-label', r.dataset.cost + ' points' + (ok ? ', échanger' : ', pas encore assez de points'));
    });
  }

  // before / after slider
  $$('[data-ba]').forEach(function (ba) {
    var input = $('input', ba);
    input.addEventListener('input', function () { ba.style.setProperty('--p', input.value + '%'); });
  });

  /* ------------------------------------------------------------ scripted demo, driven by the presentation */
  var demoTimers = [];
  function clearDemo() { demoTimers.forEach(clearTimeout); demoTimers = []; }
  function at(ms, fn) { demoTimers.push(setTimeout(fn, ms)); }
  function demo(name) {
    clearDemo();
    if (name === 'signaler') {
      state.photo = false; state.sendFails = false; goto('signaler-1', { instant: true }); resetPhoto();
      at(900, takePhoto);
      at(2000, function () { goto('signaler-2'); });
      at(2900, function () { $('.cat[data-cat="Ordures"]').click(); });
      at(3800, function () { goto('signaler-3'); });
      at(5200, function () { send($('[data-send]')); });
    }
    if (name === 'rumeur') {
      goto('verifier', { instant: true });
      at(1200, function () { fillRumor('marche'); goto('rumeur'); });
    }
  }

  window.addEventListener('message', function (e) {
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
  addEventListener('resize', fit); fit();

  /* ------------------------------------------------------------ boot */
  if (html.dataset.etat === 'chargement' && !isStatic) setTimeout(clearEtat, 1800);
  function fromHash() { var h = location.hash.replace(/^#\/?/, ''); return byId[h] ? h : 'accueil'; }
  addEventListener('hashchange', function () { var h = fromHash(); if (h !== state.current) goto(h, { replace: true }); });
  if (html.dataset.etat === 'vide') { syncEmpty('rumors'); syncEmpty('events'); }
  goto(fromHash(), { instant: true, replace: true });
  refreshRewards();
})();
