/* Relatos de problema no mapa. Persistência local; pronto para trocar o store por Supabase. */
(function () {
  'use strict';

  const STORE_KEY = 'foz-relatos-problema-v1';
  const TIPOS = [
    { id: 'buraco', label: 'Buraco', icon: '🕳' },
    { id: 'iluminacao', label: 'Iluminação', icon: '💡' },
    { id: 'transito', label: 'Trânsito / Sinalização', icon: '🚦' },
    { id: 'limpeza', label: 'Limpeza / Lixo', icon: '🧹' },
    { id: 'mato', label: 'Mato / Praça', icon: '🌿' },
    { id: 'outro', label: 'Outro', icon: '✎' }
  ];

  const RelatosStore = {
    load: function () {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    },
    save: function (list) {
      localStorage.setItem(STORE_KEY, JSON.stringify(list));
    }
    // Próximo passo, quando o fluxo for aprovado: enviar/listar via Supabase.
  };

  const state = {
    picking: false,
    draft: null,
    tipo: null,
    relatos: [],
    markers: [],
    aberto: null
  };

  function getMap() {
    const s = window.__FOZ_CITY_SIM__;
    return s && s.map;
  }

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    const el = $('relato-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2200);
  }

  function setPicking(on) {
    state.picking = !!on;
    document.body.classList.toggle('relato-pick', state.picking);
    const bar = $('relato-bar');
    if (bar) bar.hidden = !state.picking;
    const btn = document.getElementById('traf-btn-relato');
    if (btn) btn.setAttribute('aria-pressed', state.picking ? 'true' : 'false');
    if (!state.picking) closeSheet();
  }

  function closeSheet() {
    const sheet = $('relato-sheet');
    if (sheet) sheet.hidden = true;
    state.tipo = null;
    const outro = $('relato-outro');
    if (outro) { outro.hidden = true; outro.value = ''; }
    document.querySelectorAll('.relato-tipo').forEach(function (b) { b.classList.remove('is-on'); });
    const send = $('relato-enviar');
    if (send) send.disabled = true;
  }

  function closeCard() {
    const card = $('relato-card');
    if (card) card.hidden = true;
    state.aberto = null;
  }

  function openSheet(lngLat) {
    state.draft = { lng: lngLat.lng, lat: lngLat.lat };
    setPicking(false);
    closeCard();
    const sheet = $('relato-sheet');
    if (sheet) sheet.hidden = false;
  }

  function chooseTipo(id) {
    state.tipo = id;
    document.querySelectorAll('.relato-tipo').forEach(function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-id') === id);
    });
    const outro = $('relato-outro');
    if (outro) outro.hidden = id !== 'outro';
    const send = $('relato-enviar');
    if (send) send.disabled = !id;
  }

  function tipoInfo(id) {
    return TIPOS.find(function (t) { return t.id === id; }) || TIPOS[TIPOS.length - 1];
  }

  function fmtWhen(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso || '';
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function clearMarkers() {
    state.markers.forEach(function (m) { try { m.remove(); } catch (e) {} });
    state.markers = [];
  }

  function makeMarkerEl(relato) {
    const wrap = document.createElement('div');
    wrap.className = 'relato-marker';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'relato-pin';
    const info = tipoInfo(relato.tipo);
    btn.setAttribute('aria-label', 'Relato em análise: ' + info.label);
    btn.innerHTML =
      '<span class="relato-pin-shadow"></span>' +
      '<span class="relato-pin-stem"></span>' +
      '<span class="relato-pin-head" aria-hidden="true">' + info.icon + '</span>' +
      '<span class="relato-pin-badge">Em análise</span>';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openCard(relato);
    });
    wrap.appendChild(btn);
    return wrap;
  }

  function renderMarkers() {
    const map = getMap();
    clearMarkers();
    if (!map) return;
    state.relatos.forEach(function (relato) {
      const marker = new maplibregl.Marker({
        element: makeMarkerEl(relato),
        anchor: 'bottom',
        pitchAlignment: 'viewport',
        rotationAlignment: 'viewport',
        subpixelPositioning: true
      }).setLngLat([relato.lng, relato.lat]).addTo(map);
      state.markers.push(marker);
    });
  }

  function openCard(relato) {
    state.aberto = relato.id;
    const card = $('relato-card');
    if (!card) return;
    const info = tipoInfo(relato.tipo);
    card.hidden = false;
    card.querySelector('h2').textContent = info.label;
    card.querySelector('.relato-texto').textContent = relato.texto || '';
    card.querySelector('.relato-texto').hidden = !relato.texto;
    card.querySelector('.relato-quando').textContent = fmtWhen(relato.criadoEm);
    card.querySelector('.relato-status').textContent = 'Em análise (visível só para você até aprovação)';
  }

  function enviar() {
    if (!state.draft || !state.tipo) return;
    const texto = state.tipo === 'outro' ? String(($('relato-outro') && $('relato-outro').value) || '').trim().slice(0, 80) : '';
    const relato = {
      id: 'r-' + Date.now().toString(36),
      lng: state.draft.lng,
      lat: state.draft.lat,
      tipo: state.tipo,
      texto: texto,
      status: 'em_analise',
      criadoEm: new Date().toISOString()
    };
    state.relatos.push(relato);
    RelatosStore.save(state.relatos);
    state.draft = null;
    closeSheet();
    renderMarkers();
    toast('Relato enviado para análise!');
    openCard(relato);
  }

  function removerAberto() {
    if (!state.aberto) return;
    state.relatos = state.relatos.filter(function (r) { return r.id !== state.aberto; });
    RelatosStore.save(state.relatos);
    closeCard();
    renderMarkers();
  }

  function usarGps() {
    if (!navigator.geolocation) {
      toast('GPS indisponível neste aparelho.');
      return;
    }
    navigator.geolocation.getCurrentPosition(function (pos) {
      const map = getMap();
      const lngLat = { lng: pos.coords.longitude, lat: pos.coords.latitude };
      if (map) map.easeTo({ center: [lngLat.lng, lngLat.lat], duration: 700, essential: true });
      openSheet(lngLat);
    }, function () {
      toast('Não foi possível usar o GPS. Toque no mapa para marcar.');
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 });
  }

  function montarBotao() {
    if (document.getElementById('traf-btn-relato')) return true;
    const trilho = document.querySelector('#traf-dock .traf-rail');
    if (!trilho) return false;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'traf-btn';
    b.id = 'traf-btn-relato';
    b.setAttribute('aria-label', 'Relatar problema');
    b.setAttribute('aria-pressed', 'false');
    b.title = 'Relatar problema';
    b.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 4.5 29 27.5H3L16 4.5Z"/><rect x="14.6" y="12" width="2.8" height="8.2" rx="1.2" fill="#fff"/><circle cx="16" cy="23.2" r="1.5" fill="#fff"/></svg>';
    trilho.appendChild(b);
    b.addEventListener('click', function () {
      closeCard();
      setPicking(!state.picking);
    });
    return true;
  }

  function hookUi() {
    $('relato-cancel-pick').addEventListener('click', function () { setPicking(false); });
    $('relato-gps').addEventListener('click', usarGps);
    $('relato-cancel-sheet').addEventListener('click', function () { closeSheet(); state.draft = null; });
    $('relato-enviar').addEventListener('click', enviar);
    $('relato-card-close').addEventListener('click', closeCard);
    $('relato-remover').addEventListener('click', removerAberto);
    $('relato-tipos').addEventListener('click', function (e) {
      const b = e.target.closest('.relato-tipo');
      if (b) chooseTipo(b.getAttribute('data-id'));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (state.picking) setPicking(false);
      closeSheet();
      closeCard();
    });
  }

  function boot() {
    const map = getMap();
    if (!map || !window.maplibregl) { setTimeout(boot, 150); return; }
    if (!montarBotao()) { setTimeout(boot, 200); return; }
    state.relatos = RelatosStore.load();
    hookUi();
    renderMarkers();
    map.on('click', function (e) {
      if (!state.picking) return;
      openSheet(e.lngLat);
    });
    window.__FOZ_RELATOS__ = {
      store: RelatosStore,
      lista: function () { return state.relatos.slice(); },
      iniciar: function () { setPicking(true); },
      marcadores: function () { return state.markers.length; }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
