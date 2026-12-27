/* TESTE visual da Câmara: Pôr do sol (padrão) e Noite Neon.
   Só pinta o mapa MapLibre já existente. Não troca tiles, pinos, gaveta nem a câmera.
   Alternar: botões no canto superior direito, ou ?visual=por-do-sol|noite */
(function () {
  'use strict';

  const QS = new URLSearchParams(location.search);
  if (QS.get('visual') === '0') return;

  const MODOS = { 'por-do-sol': 1, 'noite': 1 };
  let modo = MODOS[QS.get('visual')] ? QS.get('visual') : 'por-do-sol';
  let map = null;
  let aplicado = '';

  window.__FOZ_VISUAL_TESTE__ = {
    ativo: true,
    modo: modo,
    setModo: setModo
  };

  const CLASSES = ['local', 'binario', 'coletora', 'conectora', 'especial', 'arterial', 'estrutural'];
  const GLOW = ['estrutural', 'arterial', 'especial', 'conectora', 'coletora', 'binario', 'local'];

  const SUNSET_ROOF = [
    '#a56b52', '#b07858', '#9c684c', '#c4b49a', '#d2c6b4', '#b7aea2',
    '#8f735c', '#cbb89e', '#a89078', '#d8d0c4', '#9a7a62', '#c0b09a'
  ];
  const SUNSET_ROOF_TALL = [
    '#b8b2a8', '#c6c0b6', '#a89f94', '#d4cec4', '#9e978c', '#cfc8bc',
    '#b3aaa0', '#ddd6cc', '#a3988c', '#c2bbb0', '#aea69c', '#d0c8bc'
  ];
  const SUNSET_WALL = [
    '#d8cbb8', '#e4d8c8', '#cfc3b2', '#c2b6a6', '#e8e0d4', '#d2c4b0',
    '#c8b8a4', '#ddd2c2', '#b7aa9a', '#e2d6c6', '#cbbba8', '#d6c8b6'
  ];
  const NIGHT_WALL = [
    '#2a2c44', '#3a2448', '#243848', '#3a3040', '#2c3450', '#342838',
    '#5a2468', '#1a5870', '#5a4020', '#4a2850', '#243848', '#502040'
  ];
  const NIGHT_ROOF = [
    '#3a2a58', '#4a2858', '#1e4a68', '#5a3048', '#2c3860', '#4a2850',
    '#7a2878', '#1a6880', '#7a5020', '#6a2858', '#245878', '#6a2048'
  ];

  function chavePredio(n) {
    return ['%', ['+',
      ['to-number', ['id'], 0],
      ['*', ['to-number', ['get', 'r'], 0], 5],
      ['to-number', ['get', 'rt'], 0],
      ['to-number', ['get', 'w'], 0]
    ], n];
  }

  function paleta(colors) {
    const m = ['match', chavePredio(colors.length)];
    for (let i = 0; i < colors.length; i++) m.push(i, colors[i]);
    m.push(colors[0]);
    return m;
  }

  function porAltura(baixos, altos, corte) {
    return ['case', ['>=', ['to-number', ['get', 'h'], 0], corte], paleta(altos), paleta(baixos)];
  }

  function canvasPattern(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    draw(g, w, h);
    return g.getImageData(0, 0, w, h);
  }

  function hash(i, x, y) {
    const n = Math.sin((i * 12.9898 + x * 78.233 + y * 37.719) * 43758.5453);
    return n - Math.floor(n);
  }

  function neonWall(seed) {
    const walls = ['#141824', '#1a1424', '#121c28', '#201820', '#181428', '#101820'];
    const neon = ['#ff4fd8', '#3cf0ff', '#ffbf4a', '#f4f7ff', '#ff6ad5', '#7af7ff'];
    return canvasPattern(64, 64, function (g) {
      g.fillStyle = walls[seed % walls.length];
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(255,255,255,0.035)';
      for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 64, 1);
      for (let y = 3; y < 64; y += 10) {
        for (let x = 3; x < 64; x += 9) {
          const h = hash(seed, x, y);
          if (h < 0.38) {
            g.fillStyle = '#0a0d16';
            g.fillRect(x, y, 5, 7);
          } else {
            const cor = neon[(h * 17 + seed) % neon.length | 0];
            g.fillStyle = cor;
            g.globalAlpha = 0.28;
            g.fillRect(x - 1, y - 1, 7, 9);
            g.globalAlpha = 1;
            g.fillStyle = cor;
            g.fillRect(x, y, 5, 7);
          }
        }
      }
    });
  }

  function ensureNeonTextures() {
    for (let i = 0; i < 8; i++) {
      const id = 'visual-neon-wall-' + i;
      if (!map.hasImage(id)) map.addImage(id, neonWall(i), { pixelRatio: 2 });
    }
  }

  function solid(id, color) {
    if (map.hasImage(id)) return;
    map.addImage(id, canvasPattern(8, 8, function (g) {
      g.fillStyle = color;
      g.fillRect(0, 0, 8, 8);
    }), { pixelRatio: 1 });
  }

  function ensureSunsetTextures() {
    SUNSET_WALL.forEach(function (c, i) { solid('visual-sunset-wall-' + i, c); });
    SUNSET_ROOF.forEach(function (c, i) { solid('visual-sunset-roof-' + i, c); });
    SUNSET_ROOF_TALL.forEach(function (c, i) { solid('visual-sunset-roof-tall-' + i, c); });
  }

  function padraoPorChave(prefix, n) {
    return ['concat', prefix, ['to-string', chavePredio(n)]];
  }

  function padraoTelhado() {
    return ['case',
      ['>=', ['to-number', ['get', 'h'], 0], 14],
      padraoPorChave('visual-sunset-roof-tall-', 12),
      padraoPorChave('visual-sunset-roof-', 12)
    ];
  }

  function setPaint(layer, prop, value) {
    if (!map.getLayer(layer)) return;
    try { map.setPaintProperty(layer, prop, value); } catch (e) {}
  }

  function guardaPintura() {
    if (!map) return;
    if (map.__visualTesteGuard === map.setPaintProperty) return;
    const orig = map.setPaintProperty.bind(map);
    function wrapped(layer, prop, value, opt) {
      if (window.__FOZ_VISUAL_TESTE__ && window.__FOZ_VISUAL_TESTE__.ativo) {
        const night = modo === 'noite';
        if ((layer === 'urban-grass' || layer === 'municipal-green' || layer === 'squares' ||
             layer === 'national-park' || layer === 'cartographic-land' || layer === 'cartographic-rural' ||
             layer === 'paper') && (prop === 'fill-pattern' || prop === 'background-pattern')) {
          value = null;
        }
        if ((layer === 'footprints-walls' || layer === 'footprints-roofs') && prop === 'fill-extrusion-pattern') {
          const txt = value == null ? '' : JSON.stringify(value);
          if (!night) {
            if (txt.indexOf('visual-sunset-') < 0) {
              value = layer === 'footprints-walls'
                ? padraoPorChave('visual-sunset-wall-', 12)
                : padraoTelhado();
            }
          } else if (layer === 'footprints-roofs') {
            value = null;
          } else if (txt.indexOf('visual-neon-wall-') < 0) {
            value = ['concat', 'visual-neon-wall-', ['to-string', ['%', chavePredio(8), 8]]];
          }
        }
      }
      return orig(layer, prop, value, opt);
    }
    map.setPaintProperty = wrapped;
    map.__visualTesteGuard = wrapped;
  }
  function setLayout(layer, prop, value) {
    if (!map.getLayer(layer)) return;
    try { map.setLayoutProperty(layer, prop, value); } catch (e) {}
  }

  function addGlowLayers() {
    GLOW.forEach(function (cls) {
      const id = 'visual-glow-' + cls;
      if (map.getLayer(id) || !map.getLayer('road-asphalt-' + cls)) return;
      const wide = cls === 'estrutural' || cls === 'arterial';
      map.addLayer({
        id: id,
        type: 'line',
        source: 'municipal',
        'source-layer': 'roads',
        filter: ['==', ['get', 'cls'], cls],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': 'rgba(255, 176, 72, 0.28)',
          'line-blur': ['interpolate', ['linear'], ['zoom'], 11, 1.4, 15, 4.6, 18, 9],
          'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, wide ? 2.4 : 1.4, 14, wide ? 8 : 5, 16, wide ? 26 : 16, 18, wide ? 52 : 32],
          'line-opacity': 0.55
        }
      }, 'road-asphalt-' + cls);
    });
    CLASSES.forEach(function (cls) {
      const id = 'visual-core-' + cls;
      if (map.getLayer(id) || !map.getLayer('road-asphalt-' + cls)) return;
      map.addLayer({
        id: id,
        type: 'line',
        source: 'municipal',
        'source-layer': 'roads',
        filter: ['==', ['get', 'cls'], cls],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#ffd27a',
          'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 0.35, 14, 1.1, 16, 3.2, 18, 6.4],
          'line-opacity': 0
        }
      });
    });
  }

  function paintRoads(night) {
    CLASSES.forEach(function (cls) {
      const hot = cls === 'estrutural' || cls === 'arterial' || cls === 'especial';
      setPaint('road-asphalt-' + cls, 'line-color', night ? (hot ? '#12101a' : '#0c0e16') : (hot ? '#2c2e32' : '#26282c'));
      setPaint('road-casing-' + cls, 'line-color', night ? (hot ? '#6a4420' : '#3a2c28') : (hot ? '#5c5852' : '#4e4c48'));
    });
    ['coletora', 'conectora', 'especial', 'arterial', 'estrutural'].forEach(function (cls) {
      setPaint('road-centerdash-' + cls, 'line-color', night ? '#ffd27a' : '#e6dcc8');
      setPaint('road-centerdash-' + cls, 'line-opacity', night ? 0.7 : 0.42);
    });
    GLOW.forEach(function (cls) {
      const hot = cls === 'estrutural' || cls === 'arterial';
      setPaint('visual-glow-' + cls, 'line-color', night
        ? (hot ? 'rgba(255, 176, 64, 0.78)' : 'rgba(255, 168, 70, 0.52)')
        : (hot ? 'rgba(214, 168, 112, 0.18)' : 'rgba(196, 168, 132, 0.10)'));
      setPaint('visual-glow-' + cls, 'line-opacity', night ? (hot ? 0.95 : 0.72) : (hot ? 0.28 : 0.14));
      setLayout('visual-glow-' + cls, 'visibility', 'visible');
    });
    CLASSES.forEach(function (cls) {
      const hot = cls === 'estrutural' || cls === 'arterial' || cls === 'especial';
      setPaint('visual-core-' + cls, 'line-color', night ? (hot ? '#ffe2a0' : '#f0c070') : '#efe4d0');
      setPaint('visual-core-' + cls, 'line-opacity', night ? (hot ? 0.92 : 0.58) : (hot ? 0.16 : 0.06));
    });
  }

  function paintLand(night) {
    const paper = night ? '#070b18' : '#c8c2b4';
    setPaint('paper', 'background-color', paper);
    setPaint('paper', 'background-pattern', null);
    setPaint('cartographic-land', 'fill-pattern', null);
    setPaint('cartographic-land', 'fill-color', night ? '#0a1020' : '#c4bbaa');
    setPaint('cartographic-rural', 'fill-pattern', null);
    setPaint('cartographic-rural', 'fill-color', night ? '#08101c' : '#b7b09e');
    ['urban-grass', 'municipal-green', 'squares'].forEach(function (id, i) {
      setPaint(id, 'fill-pattern', null);
      setPaint(id, 'fill-color', night
        ? ['#0a1020', '#0c1a16', '#101828'][i]
        : ['#b9b3a6', '#6d7a52', '#738056'][i]);
      setPaint(id, 'fill-opacity', 1);
    });
    setPaint('national-park', 'fill-pattern', null);
    setPaint('national-park', 'fill-color', night ? '#06140e' : '#5c6e46');
    setPaint('water', 'fill-color', night ? '#04101f' : '#4d6d86');
    setPaint('secondary-streams', 'line-color', night ? '#0a2a48' : '#5d7c92');
    setPaint('waterfall-reference', 'line-color', night ? '#7ad4e8' : '#d5e6ee');
    setPaint('dam-reference', 'fill-color', night ? '#1a222c' : '#8a8680');
    setPaint('dam-reference-lines', 'line-color', night ? '#3a4654' : '#6e6a64');
    setPaint('airport-footprint', 'fill-color', night ? '#161820' : '#8e8a82');
    setPaint('airport-runways', 'line-color', night ? '#3a3e48' : '#6a6660');
    document.body.style.background = paper;
    const el = document.getElementById('map');
    if (el) el.style.background = paper;
  }

  function paintBuildings(night) {
    if (night) {
      ensureNeonTextures();
      setPaint('footprints-flat', 'fill-color', paleta(NIGHT_ROOF));
      setPaint('footprints-flat', 'fill-opacity', 0.95);
      setPaint('footprints-walls', 'fill-extrusion-pattern', ['concat', 'visual-neon-wall-', ['to-string', ['%', chavePredio(8), 8]]]);
      setPaint('footprints-walls', 'fill-extrusion-color', paleta(NIGHT_WALL));
      setPaint('footprints-walls', 'fill-extrusion-vertical-gradient', true);
      setPaint('footprints-roofs', 'fill-extrusion-pattern', null);
      setPaint('footprints-roofs', 'fill-extrusion-color', paleta(NIGHT_ROOF));
      setPaint('footprints-roofs', 'fill-extrusion-vertical-gradient', false);
    } else {
      ensureSunsetTextures();
      setPaint('footprints-flat', 'fill-color', porAltura(SUNSET_ROOF, SUNSET_ROOF_TALL, 14));
      setPaint('footprints-flat', 'fill-opacity', 0.96);
      setPaint('footprints-walls', 'fill-extrusion-color', paleta(SUNSET_WALL));
      setPaint('footprints-walls', 'fill-extrusion-pattern', padraoPorChave('visual-sunset-wall-', 12));
      setPaint('footprints-walls', 'fill-extrusion-vertical-gradient', true);
      setPaint('footprints-roofs', 'fill-extrusion-color', porAltura(SUNSET_ROOF, SUNSET_ROOF_TALL, 14));
      setPaint('footprints-roofs', 'fill-extrusion-pattern', padraoTelhado());
      setPaint('footprints-roofs', 'fill-extrusion-vertical-gradient', false);
    }
    setLayout('retro-architecture', 'visibility', 'none');
  }

  function paintLabels(night) {
    setPaint('street-labels', 'text-color', night ? '#f3e6c4' : '#f4efe6');
    setPaint('street-labels', 'text-halo-color', night ? '#070b18' : '#3a3834');
    setPaint('district-labels', 'text-color', night ? '#d8c8a0' : '#efe6d8');
    setPaint('district-labels', 'text-halo-color', night ? '#070b18' : '#3a3834');
    setPaint('place-labels', 'text-color', night ? '#ffe2a0' : '#f7f1e6');
    setPaint('place-labels', 'text-halo-color', night ? '#070b18' : '#3a3834');
    setPaint('place-markers', 'circle-color', night ? '#ffbf4a' : '#c4a06a');
    setPaint('place-markers', 'circle-stroke-color', night ? '#070b18' : '#4a463e');
    setPaint('veg-trees', 'icon-opacity', night ? 0.42 : 0.86);
    setPaint('veg-bushes', 'icon-opacity', night ? 0.32 : 0.78);
    if (map.getLayer('sim-bus-labels')) {
      setPaint('sim-bus-labels', 'text-color', night ? '#f3f1e4' : '#f7f3ea');
      setPaint('sim-bus-labels', 'text-halo-color', night ? '#070b18' : '#3a3834');
    }
  }

  function paintLight(night) {
    try {
      map.setLight(night
        ? { anchor: 'viewport', color: '#8ea0d0', intensity: 0.14, position: [1.15, 200, 55] }
        : { anchor: 'viewport', color: '#f0d2ae', intensity: 0.46, position: [1.32, 228, 32] });
    } catch (e) {}
    try {
      if (night) {
        map.setSky({
          'sky-color': '#070b1c',
          'horizon-color': '#1a1430',
          'sky-horizon-blend': 0.55,
          'fog-color': '#120e22',
          'horizon-fog-blend': 0.55,
          'fog-ground-blend': 0.7,
          'atmosphere-blend': 0
        });
      } else {
        map.setSky({
          'sky-color': '#8aa0b4',
          'horizon-color': '#e2b888',
          'sky-horizon-blend': 0.48,
          'fog-color': '#d8c4a8',
          'horizon-fog-blend': 0.36,
          'fog-ground-blend': 0.42,
          'atmosphere-blend': 0
        });
      }
    } catch (e) {}
  }

  function apply() {
    if (!map || !map.getLayer('footprints-walls')) return;
    guardaPintura();
    addGlowLayers();
    const night = modo === 'noite';
    paintLand(night);
    paintRoads(night);
    paintBuildings(night);
    paintLabels(night);
    paintLight(night);
    document.body.classList.toggle('visual-noite', night);
    document.body.classList.toggle('visual-sunset', !night);
    document.body.classList.toggle('night', night);
    const bar = document.getElementById('sec-bar');
    if (bar) bar.classList.toggle('night', night);
    syncToggle();
    aplicado = modo;
    window.__FOZ_VISUAL_TESTE__.modo = modo;
    if (map) map.triggerRepaint();
  }

  function setModo(next) {
    if (!MODOS[next]) return;
    modo = next;
    window.__FOZ_VISUAL_TESTE__.modo = modo;
    apply();
    if (window.__FOZ_NIGHT__ && typeof window.__FOZ_NIGHT__.tick === 'function') window.__FOZ_NIGHT__.tick();
    if (map) map.triggerRepaint();
  }

  function syncToggle() {
    const box = document.getElementById('visual-teste-toggle');
    if (!box) return;
    box.querySelectorAll('button').forEach(function (btn) {
      const on = btn.getAttribute('data-modo') === modo;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('is-on', on);
    });
  }

  function montarToggle() {
    if (document.getElementById('visual-teste-toggle')) return;
    const box = document.createElement('div');
    box.id = 'visual-teste-toggle';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Modo visual de teste');
    box.innerHTML =
      '<span class="vt-badge">Teste visual</span>' +
      '<button type="button" data-modo="por-do-sol">Pôr do sol</button>' +
      '<button type="button" data-modo="noite">Noite</button>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-modo]');
      if (!btn) return;
      setModo(btn.getAttribute('data-modo'));
    });
    syncToggle();
  }

  function boot() {
    const s = window.__FOZ_CITY_SIM__;
    if (!(s && s.ready && s.map && s.map.getLayer('footprints-walls'))) {
      setTimeout(boot, 80);
      return;
    }
    map = s.map;
    guardaPintura();
    montarToggle();
    apply();
    [400, 1200, 2500, 4500, 7000, 11000, 16000].forEach(function (ms) { setTimeout(apply, ms); });
  }

  document.body.classList.add('visual-teste');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
