/* Indicações do SAPL no mapa da Câmara. Estrutura pronta para outros vereadores. */
(function () {
  'use strict';

  const VEREADORES = [
    {
      id: 'evandro',
      botao: 'Ver. Evandro',
      nome: 'Evandro Ferreira',
      cargo: 'Presidente da Câmara',
      arquivo: 'data/indicacoes-evandro.json?v=ind-camara-v4'
    }
  ];

  const CAT_LABEL = {
    'trânsito': 'Trânsito',
    'asfalto/buraco': 'Asfalto',
    'iluminação': 'Iluminação',
    'limpeza/drenagem': 'Limpeza/Drenagem',
    'lazer/praça': 'Lazer',
    'segurança/monitoramento': 'Segurança',
    'transporte/ponto de ônibus': 'Transporte',
    'saúde': 'Saúde',
    'educação': 'Educação',
    'outros': 'Outros'
  };
  const CAT_COLOR = {
    'trânsito': '#2f8fd8',
    'asfalto/buraco': '#d0893a',
    'iluminação': '#e0b423',
    'limpeza/drenagem': '#2eae86',
    'lazer/praça': '#5aaa3a',
    'segurança/monitoramento': '#5b6cff',
    'transporte/ponto de ônibus': '#e07a30',
    'saúde': '#e07070',
    'educação': '#c4845c',
    'outros': '#2ec4ff'
  };

  const bar = document.getElementById('ind-bar');
  const card = document.getElementById('ind-card');
  if (!bar || !card) return;

  const state = {
    ativo: null,
    filtro: 'todas',
    dados: {},
    markers: [],
    selecionada: null
  };

  function getMap() {
    const s = window.__FOZ_CITY_SIM__;
    return s && s.map;
  }

  function fmtDate(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : (iso || '');
  }

  function catLabel(c) {
    return CAT_LABEL[c] || (c ? c.charAt(0).toUpperCase() + c.slice(1) : 'Outros');
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function listaDe(id) {
    const pack = state.dados[id];
    return (pack && pack.indicacoes) || [];
  }

  function visiveis() {
    const all = listaDe(state.ativo);
    if (!state.filtro || state.filtro === 'todas') return all;
    return all.filter(function (it) { return it.categoria === state.filtro; });
  }

  function clearMarkers() {
    state.markers.forEach(function (m) { try { m.remove(); } catch (e) {} });
    state.markers = [];
  }

  function closeCard() {
    card.hidden = true;
    state.selecionada = null;
    document.querySelectorAll('.ind-pin.is-selected').forEach(function (el) { el.classList.remove('is-selected'); });
  }

  function openCard(it, pin) {
    state.selecionada = it.id;
    document.querySelectorAll('.ind-pin.is-selected').forEach(function (el) { el.classList.remove('is-selected'); });
    if (pin) pin.classList.add('is-selected');
    const local = [it.local_extraido, it.bairro].filter(Boolean).join(' · ');
    card.hidden = false;
    card.querySelector('.ind-kicker').innerHTML =
      '<span>Indicação ' + escapeHtml(it.numero) + '/' + escapeHtml(it.ano) + '</span>' +
      '<span class="ind-pill">' + escapeHtml(catLabel(it.categoria)) + '</span>' +
      '<span class="ind-pill' + (it.em_tramitacao ? ' is-on' : '') + '">' + escapeHtml(it.status || (it.em_tramitacao ? 'Em tramitação' : 'Arquivada')) + '</span>';
    card.querySelector('h2').textContent = it.resumo_curto || ('Indicação ' + it.numero + '/' + it.ano);
    card.querySelector('.ind-meta').textContent =
      fmtDate(it.data) +
      (local ? ' · ' + local : '') +
      (it.em_tramitacao ? ' · em tramitação' : '');
    card.querySelector('.ind-ementa').textContent = it.ementa || '';
    const a = card.querySelector('.ind-sapl');
    a.href = it.url || '#';
    a.hidden = !it.url;
  }

  function makePin(it) {
    // O root precisa continuar sendo o nó do MapLibre Marker: position absolute + transform inline.
    // Qualquer position/transform nosso fica só no botão interno, para o pin não se soltar no zoom.
    const wrap = document.createElement('div');
    wrap.className = 'ind-marker';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ind-pin';
    btn.style.setProperty('--pin', CAT_COLOR[it.categoria] || '#2ec4ff');
    btn.setAttribute('aria-label', 'Indicação ' + it.numero + '/' + it.ano + ': ' + (it.resumo_curto || it.ementa || ''));
    btn.innerHTML =
      '<span class="ind-gym-shadow"></span>' +
      '<span class="ind-gym-tower" aria-hidden="true">' +
        '<span class="ind-gym-band"></span>' +
        '<span class="ind-gym-band ind-gym-band-2"></span>' +
      '</span>' +
      '<span class="ind-gym-top" aria-hidden="true">' +
        '<span class="ind-gym-orbit">' +
          '<span class="ind-gym-ring"></span>' +
          '<span class="ind-gym-ring ind-gym-ring-b"></span>' +
          '<span class="ind-gym-crystal"></span>' +
        '</span>' +
      '</span>';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openCard(it, btn);
      const map = getMap();
      if (map) {
        map.easeTo({
          center: [it.lng, it.lat],
          duration: 700,
          essential: true
        });
      }
    });
    wrap.appendChild(btn);
    return wrap;
  }

  function renderMarkers() {
    const map = getMap();
    clearMarkers();
    closeCard();
    if (!map || !state.ativo) return;
    visiveis().forEach(function (it) {
      if (typeof it.lat !== 'number' || typeof it.lng !== 'number') return;
      const el = makePin(it);
      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom',
        pitchAlignment: 'viewport',
        rotationAlignment: 'viewport',
        subpixelPositioning: true
      })
        .setLngLat([it.lng, it.lat])
        .addTo(map);
      state.markers.push(marker);
    });
  }

  function renderFilters() {
    const box = bar.querySelector('.ind-filters');
    if (!box) return;
    if (!state.ativo) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    const cats = [];
    listaDe(state.ativo).forEach(function (it) {
      if (it.categoria && cats.indexOf(it.categoria) < 0) cats.push(it.categoria);
    });
    const chips = ['todas'].concat(cats);
    box.hidden = false;
    box.innerHTML = chips.map(function (c) {
      const label = c === 'todas' ? 'Todas' : catLabel(c);
      const on = state.filtro === c ? ' is-on' : '';
      return '<button type="button" class="ind-chip' + on + '" data-cat="' + escapeHtml(c) + '">' + escapeHtml(label) + '</button>';
    }).join('');
  }

  function setAtivo(id) {
    if (state.ativo === id) {
      state.ativo = null;
      state.filtro = 'todas';
      clearMarkers();
      closeCard();
    } else {
      state.ativo = id;
      state.filtro = 'todas';
      renderMarkers();
    }
    bar.querySelectorAll('.ind-ver').forEach(function (btn) {
      const on = btn.getAttribute('data-id') === state.ativo;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderFilters();
    if (typeof window.__fozBarPad === 'function') window.__fozBarPad();
  }

  function fillCounts() {
    VEREADORES.forEach(function (v) {
      const n = listaDe(v.id).length;
      const el = bar.querySelector('.ind-ver[data-id="' + v.id + '"] .ind-count');
      if (el) el.textContent = String(n);
    });
  }

  function loadAll() {
    return Promise.all(VEREADORES.map(function (v) {
      return fetch(v.arquivo).then(function (r) {
        if (!r.ok) throw new Error('indicacoes ' + v.id + ' ' + r.status);
        return r.json();
      }).then(function (j) {
        state.dados[v.id] = j;
      });
    }));
  }

  function hook() {
    bar.querySelectorAll('.ind-ver').forEach(function (btn) {
      btn.addEventListener('click', function () { setAtivo(btn.getAttribute('data-id')); });
    });
    bar.querySelector('.ind-filters').addEventListener('click', function (e) {
      const chip = e.target.closest('.ind-chip');
      if (!chip || !state.ativo) return;
      state.filtro = chip.getAttribute('data-cat') || 'todas';
      renderFilters();
      renderMarkers();
    });
    card.querySelector('.ind-close').addEventListener('click', closeCard);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeCard();
    });
    const map = getMap();
    if (map) {
      map.on('click', function (e) {
        const t = e.originalEvent && e.originalEvent.target;
        if (t && t.closest && (t.closest('.ind-pin') || t.closest('#ind-card') || t.closest('#ind-bar'))) return;
        closeCard();
      });
      const syncScale = function () {
        const z = map.getZoom();
        const s = Math.max(0.46, Math.min(1.02, 0.40 + (z - 10) * 0.082));
        document.documentElement.style.setProperty('--ind-pin-scale', s.toFixed(3));
      };
      syncScale();
      map.on('zoom', syncScale);
    }
  }

  function boot() {
    const s = window.__FOZ_CITY_SIM__;
    if (!(s && s.ready && s.map && window.maplibregl)) {
      setTimeout(boot, 120);
      return;
    }
    loadAll().then(function () {
      fillCounts();
      hook();
      if (typeof window.__fozBarPad === 'function') window.__fozBarPad();
      window.__FOZ_INDICACOES__ = {
        vereadores: VEREADORES,
        ativar: setAtivo,
        estado: function () { return { ativo: state.ativo, filtro: state.filtro, n: state.markers.length }; },
        dados: function () { return state.dados; }
      };
    }).catch(function (err) {
      console.error('indicacoes:', err);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
