/* Botão Secretarias no trilho esquerdo + abre/fecha a gaveta vertical. */
(function () {
  'use strict';

  const ICON =
    '<svg viewBox="0 0 32 32" aria-hidden="true">' +
      '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6 14.2 L16 8.2 L26 14.2 Z"/>' +
      '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M8 14.2 V24 M24 14.2 V24 M12 15 V23.4 M16 15 V23.4 M20 15 V23.4"/>' +
      '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M6.5 24.2 H25.5 M8 27 H24"/>' +
    '</svg>';

  const bar = document.getElementById('sec-bar');
  if (!bar) return;

  function setOpen(on) {
    bar.classList.toggle('is-open', !!on);
    bar.setAttribute('aria-hidden', on ? 'false' : 'true');
    const btn = document.getElementById('traf-btn-secretarias');
    if (btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (typeof window.__fozBarPad === 'function') window.__fozBarPad();
  }

  function closeOthers() {
    const traf = document.getElementById('traf-panel');
    const pontos = document.getElementById('pontos-panel');
    const tb = document.getElementById('traf-btn-transito');
    const pb = document.getElementById('traf-btn-pontos');
    if (traf) traf.hidden = true;
    if (pontos) pontos.hidden = true;
    if (tb) tb.setAttribute('aria-pressed', 'false');
    if (pb) pb.setAttribute('aria-pressed', 'false');
  }

  function montar() {
    if (document.getElementById('traf-btn-secretarias')) return true;
    const trilho = document.querySelector('#traf-dock .traf-rail');
    if (!trilho) return false;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'traf-btn';
    b.id = 'traf-btn-secretarias';
    b.setAttribute('aria-label', 'Secretarias');
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-controls', 'sec-bar');
    b.title = 'Secretarias';
    b.innerHTML = ICON;
    trilho.appendChild(b);
    b.addEventListener('click', function () {
      const open = !bar.classList.contains('is-open');
      if (open) closeOthers();
      setOpen(open);
    });
    const closeBtn = bar.querySelector('.sec-drawer-close');
    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
    document.getElementById('traf-btn-transito') && document.getElementById('traf-btn-transito').addEventListener('click', function () {
      setOpen(false);
    });
    return true;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bar.classList.contains('is-open')) setOpen(false);
  });

  bar.setAttribute('aria-hidden', 'true');

  (function espera() {
    if (montar()) {
      const pontosBtnWait = setInterval(function () {
        const pb = document.getElementById('traf-btn-pontos');
        if (!pb) return;
        clearInterval(pontosBtnWait);
        pb.addEventListener('click', function () { setOpen(false); });
      }, 200);
      return;
    }
    setTimeout(espera, 200);
  })();

  window.__FOZ_SEC_DRAWER__ = { open: function () { setOpen(true); }, close: function () { setOpen(false); }, isOpen: function () { return bar.classList.contains('is-open'); } };
})();
