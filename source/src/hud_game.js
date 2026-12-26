const TalaroaGameHUD = (function () {
  let mounted = false, lastTickMs = 0, toastTimer = null, drawerOpen = false;
  let lastWx = 0, lastWz = 0, unsubPoi = null, unsubMis = null;
  let lastSiteText = '', lastObjText = '', lastNearestText = '';
  const THROTTLE_MS = 250;

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function stopAll(e) { e.stopPropagation(); }

  function injectStyles() {
    if (document.getElementById('jogoHudCss')) return;
    const style = el('style');
    style.id = 'jogoHudCss';
    style.textContent = `
      #jogoHud {
        position: fixed; left: 50%; transform: translateX(-50%);
        bottom: calc(14px + env(safe-area-inset-bottom));
        z-index: 9; padding: 6px 12px; border-radius: 18px;
        font: 12px/1.3 Georgia, 'Times New Roman', serif;
        color: var(--pergaminho); cursor: pointer; white-space: nowrap;
        display: flex; gap: 8px; align-items: center; pointer-events: auto;
      }
      @media (max-width: 600px) { #jogoHud { max-width: calc(100dvw - 210px); overflow: hidden; text-overflow: ellipsis; }
        /* Avatar ativo: botao de carga (left 132, bottom 14) cruza a placa
           centrada e cobre "Sitios 0/8" (print 26/12). Placa sobe acima
           da fileira de botoes; toast/diario sobem junto. */
        body.avatar-ativo #jogoHud { bottom: calc(70px + env(safe-area-inset-bottom)); }
        body.avatar-ativo #jogoToast, body.avatar-ativo #jogoDrawer { bottom: calc(114px + env(safe-area-inset-bottom)); } }
      #jogoSites { color: var(--latao); font-weight: bold; }
      #jogoNearest { opacity: 0.85; font: 11px monospace; }
      #jogoToast {
        position: fixed; left: 50%; transform: translateX(-50%);
        bottom: calc(58px + env(safe-area-inset-bottom));
        z-index: 10; padding: 7px 14px; border-radius: 10px;
        background: var(--mar); border: 1px solid var(--latao);
        font: 12px/1.3 Georgia, 'Times New Roman', serif; color: var(--pergaminho);
        opacity: 0; transition: opacity 0.25s ease; pointer-events: none; text-align: center;
      }
      #jogoToast .jogo-title { color: var(--latao); font-weight: bold; }
      #jogoDrawer {
        position: fixed; left: 50%; transform: translateX(-50%);
        bottom: calc(58px + env(safe-area-inset-bottom));
        z-index: 12; width: min(360px, calc(100dvw - 32px)); max-height: 60dvh;
        overflow-y: auto; padding: 12px 14px; border-radius: 10px;
        font: 12px/1.4 Georgia, 'Times New Roman', serif; color: var(--pergaminho);
        display: none; pointer-events: auto;
      }
      .jogo-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; color: var(--latao); }
      .jogo-sec { margin: 8px 0 4px; font-weight: bold; color: var(--latao); font-size: 11px; letter-spacing: 1px; text-transform: uppercase; }
      .jogo-row { display: flex; gap: 6px; align-items: baseline; padding: 2px 0; }
      .jogo-mark { color: var(--latao); width: 12px; flex: 0 0 12px; }
      .jogo-hint { opacity: 0.72; font-size: 11px; }
      .jogo-btn { margin-top: 10px; padding: 5px 10px; background: #4a2323; color: var(--pergaminho); border: 1px solid var(--latao2); border-radius: 6px; cursor: pointer; font: 11px Georgia, serif; }
      .jogo-era { margin-top: 6px; padding: 6px 8px; border: 1px solid rgba(217,179,106,.35); border-radius: 6px; background: rgba(0,0,0,.18); }
      .jogo-era input[type="range"] { width: 100%; accent-color: var(--latao); cursor: pointer; margin: 4px 0 2px; }
      .jogo-era-head { display: flex; justify-content: space-between; font-size: 11px; color: var(--latao); }
      .jogo-close { background: none; border: 1px solid var(--latao2); color: var(--latao); border-radius: 5px; padding: 2px 8px; cursor: pointer; font: 12px Georgia, serif; }
      body.sem-hud #jogoHud, body.sem-hud #jogoToast, body.sem-hud #jogoDrawer { display: none !important; }
    `;
    document.head.appendChild(style);
  }

  function render(wx, wz) {
    if (typeof TalaroaPOI === 'undefined' || typeof TalaroaMissions === 'undefined') return;
    const prog = TalaroaPOI.getProgress();
    const sTxt = 'Sítios ' + prog.found + '/' + prog.total;
    if (sTxt !== lastSiteText) {
      const node = document.getElementById('jogoSites');
      if (node) node.textContent = sTxt;
      lastSiteText = sTxt;
    }
    const active = TalaroaMissions.getActive();
    const oTxt = active ? active.title : 'Atlas Completo!';
    if (oTxt !== lastObjText) {
      const node = document.getElementById('jogoObjetivo');
      if (node) node.textContent = oTxt;
      lastObjText = oTxt;
    }
    const near = TalaroaPOI.nearest(wx, wz, true);
    const nTxt = near ? Math.round(near.distKm) + ' km ' + near.cardinal : '';
    if (nTxt !== lastNearestText) {
      const node = document.getElementById('jogoNearest');
      if (node) node.textContent = nTxt;
      lastNearestText = nTxt;
    }
    if (drawerOpen) updateDrawer();
  }

  function showToast(title, subtitle) {
    if (!mounted) return;
    const toast = document.getElementById('jogoToast');
    if (!toast) return;
    toast.querySelector('.jogo-title').textContent = title || '';
    toast.querySelector('.jogo-sub').textContent = subtitle || '';
    toast.style.opacity = '1';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 3500);
  }

  function updateDrawer() {
    const content = document.getElementById('jogoDrawerContent');
    if (!content) return;
    content.textContent = '';

    content.appendChild(el('div', 'Sítios Canônicos', 'jogo-sec'));
    const sites = TalaroaPOI.list();
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      const row = el('div', undefined, 'jogo-row');
      row.appendChild(el('span', s.discovered ? '✓' : '•', 'jogo-mark'));
      const txt = el('span');
      txt.appendChild(el('strong', s.name + ' '));
      txt.appendChild(el('span', s.discovered ? '— ' + s.hint : '— não descoberto', 'jogo-hint'));
      row.appendChild(txt);
      content.appendChild(row);
    }

    content.appendChild(el('div', 'Missões', 'jogo-sec'));
    const missions = TalaroaMissions.list();
    for (let i = 0; i < missions.length; i++) {
      const m = missions[i];
      const row = el('div', undefined, 'jogo-row');
      row.appendChild(el('span', m.completed ? '✓' : '○', 'jogo-mark'));
      const txt = el('span');
      txt.appendChild(el('strong', m.title + ' (' + m.progress + '/' + m.goal + ') '));
      txt.appendChild(el('span', m.desc, 'jogo-hint'));
      row.appendChild(txt);
      content.appendChild(row);
    }

    if (typeof TalaroaEra !== 'undefined') {
      content.appendChild(el('div', 'Escala do Tempo', 'jogo-sec'));
      const box = el('div', undefined, 'jogo-era');
      const cur = TalaroaEra.getCurrent();
      const idx = TalaroaEra.getIndex();
      const eHead = el('div', undefined, 'jogo-era-head');
      const eLabel = el('strong', cur ? cur.label : 'Era do Atlas');
      const eYear = el('span', cur ? String(cur.year) : '1972');
      eHead.append(eLabel, eYear);
      const slider = el('input');
      slider.type = 'range';
      slider.min = '0';
      slider.max = String(TalaroaEra.list().length - 1);
      slider.step = '1';
      slider.value = String(idx);
      slider.setAttribute('aria-label', 'Selecionar era de Talaroa');
      const eDesc = el('div', cur ? cur.desc : '', 'jogo-hint');
      slider.addEventListener('input', (ev) => {
        ev.stopPropagation();
        const next = TalaroaEra.setIndex(Number(slider.value));
        if (next) {
          eLabel.textContent = next.label;
          eYear.textContent = String(next.year);
          eDesc.textContent = next.desc;
        }
      });
      box.append(eHead, slider, eDesc);
      content.appendChild(box);
    }
  }

  function mount() {
    if (mounted || document.getElementById('jogoHud')) return;
    injectStyles();

    const hud = el('div', undefined, 'placa');
    hud.id = 'jogoHud';
    hud.setAttribute('role', 'button');
    hud.setAttribute('aria-label', 'Diário de Talaroa');
    const sEl = el('span', 'Sítios 0/8'); sEl.id = 'jogoSites';
    const sep = el('span', '·');
    const oEl = el('span', 'Primeiro Olhar'); oEl.id = 'jogoObjetivo';
    const nEl = el('span', ''); nEl.id = 'jogoNearest';
    hud.append(sEl, sep, oEl, nEl);
    ['pointerdown', 'pointerup'].forEach(ev => hud.addEventListener(ev, stopAll));
    hud.addEventListener('click', (e) => {
      e.stopPropagation();
      drawerOpen = !drawerOpen;
      const d = document.getElementById('jogoDrawer');
      if (d) { d.style.display = drawerOpen ? 'block' : 'none'; if (drawerOpen) updateDrawer(); }
    });
    document.body.appendChild(hud);

    const toast = el('div');
    toast.id = 'jogoToast';
    toast.setAttribute('aria-live', 'polite');
    toast.append(el('div', '', 'jogo-title'), el('div', '', 'jogo-sub'));
    document.body.appendChild(toast);

    const drawer = el('div', undefined, 'placa');
    drawer.id = 'jogoDrawer';
    ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown'].forEach(ev => drawer.addEventListener(ev, stopAll));
    const head = el('div', undefined, 'jogo-head');
    head.appendChild(el('strong', 'Diário de Talaroa'));
    const closeBtn = el('button', 'Fechar', 'jogo-close');
    closeBtn.onclick = () => { drawerOpen = false; drawer.style.display = 'none'; };
    head.appendChild(closeBtn);
    const content = el('div'); content.id = 'jogoDrawerContent';
    const resetBtn = el('button', 'Reiniciar progresso', 'jogo-btn');
    resetBtn.onclick = () => {
      if (typeof confirm !== 'function' || confirm('Reiniciar sítios e missões?')) {
        TalaroaPOI.reset();
        TalaroaMissions.reset();
        if (typeof TalaroaEra !== 'undefined') TalaroaEra.reset();
        lastSiteText = ''; lastObjText = ''; lastNearestText = '';
        render(lastWx, lastWz);
        updateDrawer();
        showToast('Progresso reiniciado', 'Sítios e missões zerados.');
      }
    };
    drawer.append(head, content, resetBtn);
    document.body.appendChild(drawer);

    if (typeof TalaroaPOI !== 'undefined') {
      unsubPoi = TalaroaPOI.onDiscover(poi => {
        showToast('Sítio descoberto: ' + poi.name, poi.hint || poi.role || '');
        render(lastWx, lastWz);
      });
    }
    if (typeof TalaroaMissions !== 'undefined') {
      unsubMis = TalaroaMissions.onComplete(m => {
        showToast('Missão concluída: ' + m.title, m.desc || '');
        render(lastWx, lastWz);
      });
    }

    mounted = true;
    render(0, 0);
  }

  function tick(wx, wz, nowMs) {
    if (!mounted || typeof TalaroaPOI === 'undefined') return;
    if (typeof nowMs === 'number' && nowMs - lastTickMs < THROTTLE_MS) return;
    lastTickMs = typeof nowMs === 'number' ? nowMs : Date.now();
    lastWx = wx; lastWz = wz;

    const newly = TalaroaPOI.check(wx, wz);
    if (newly.length && typeof TalaroaMissions !== 'undefined') {
      TalaroaMissions.evaluate(TalaroaPOI.getDiscoveredIds());
    }
    render(wx, wz);
  }

  function destroy() {
    mounted = false;
    drawerOpen = false;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (unsubPoi) { unsubPoi(); unsubPoi = null; }
    if (unsubMis) { unsubMis(); unsubMis = null; }
    ['jogoHud', 'jogoToast', 'jogoDrawer', 'jogoHudCss'].forEach(id => {
      const n = document.getElementById(id); if (n) n.remove();
    });
  }

  return { mount, tick, showToast, destroy };
})();
