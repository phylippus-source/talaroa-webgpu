const MISSION_DEFS = [
  { id: 'primeiro_olhar', title: 'Primeiro Olhar', desc: 'Descubra qualquer sítio de Talaroa.', type: 'visit_any', targetIds: ['varzea_kuralis', 'monte_kura', 'fenda_mavakura', 'planalto_centralis', 'baias_mandlav', 'savana_suralis', 'enseada_poente', 'barra_talavai'], goal: 1 },
  { id: 'coracao_fibra', title: 'O Coração da Fibra', desc: 'Sobrevoe a Várzea de Kuralis e o Delta do Talavai.', type: 'visit_all', targetIds: ['varzea_kuralis', 'barra_talavai'], goal: 2 },
  { id: 'topo_kura', title: 'Ao Topo do Kura', desc: 'Alcance o Monte Kura (4.700 m) e suas geleiras.', type: 'visit_all', targetIds: ['monte_kura'], goal: 1 },
  { id: 'portas_da_ilha', title: 'Portas da Ilha', desc: 'Visite Baías de Mandlav, Enseada do Poente e Savana de Suralis.', type: 'visit_all', targetIds: ['baias_mandlav', 'enseada_poente', 'savana_suralis'], goal: 3 },
  { id: 'atlas_completo', title: 'Atlas Completo', desc: 'Registre todos os 8 sítios canônicos de Talaroa.', type: 'visit_all', targetIds: ['monte_kura', 'fenda_mavakura', 'planalto_centralis', 'baias_mandlav', 'varzea_kuralis', 'savana_suralis', 'enseada_poente', 'barra_talavai'], goal: 8 }
];

const TalaroaMissions = (function () {
  const STORAGE_KEY = 'talaroa_missions_v1';
  let completed = new Set();
  let listeners = [];
  let storage = null;

  function getStore() {
    if (storage) return storage;
    try { return typeof localStorage !== 'undefined' ? localStorage : null; }
    catch (_) { return null; }
  }

  function countProgress(def, idSet) {
    const hits = def.targetIds.filter(id => idSet.has(id)).length;
    return Math.min(hits, def.goal);
  }

  function evaluate(discoveredIds) {
    const idSet = new Set(discoveredIds || (typeof TalaroaPOI !== 'undefined' ? TalaroaPOI.getDiscoveredIds() : []));
    const newlyCompleted = [];
    MISSION_DEFS.forEach(def => {
      const done = countProgress(def, idSet);
      if (done >= def.goal && !completed.has(def.id)) {
        completed.add(def.id);
        newlyCompleted.push(def.id);
        listeners.forEach(fn => fn({ id: def.id, title: def.title, desc: def.desc, progress: done, goal: def.goal, completed: true }));
      }
    });
    if (newlyCompleted.length > 0) save();
    return newlyCompleted;
  }

  function list(discoveredIds) {
    const idSet = new Set(discoveredIds || (typeof TalaroaPOI !== 'undefined' ? TalaroaPOI.getDiscoveredIds() : []));
    return MISSION_DEFS.map(def => ({
      id: def.id, title: def.title, desc: def.desc, targetIds: def.targetIds.slice(), progress: countProgress(def, idSet), goal: def.goal, completed: completed.has(def.id) || countProgress(def, idSet) >= def.goal
    }));
  }

  function getActive(discoveredIds) {
    const l = list(discoveredIds);
    return l.find(m => !m.completed) || null;
  }

  function getStats(discoveredIds) {
    const c = list(discoveredIds).filter(m => m.completed).length;
    return { completed: c, total: MISSION_DEFS.length, allDone: c === MISSION_DEFS.length };
  }

  function onComplete(fn) {
    listeners.push(fn);
    return () => { const idx = listeners.indexOf(fn); if (idx >= 0) listeners.splice(idx, 1); };
  }

  function setStorage(customStorage) {
    if (customStorage && typeof customStorage.getItem === 'function' && typeof customStorage.setItem === 'function' && typeof customStorage.removeItem === 'function') {
      storage = customStorage;
      load();
    }
  }

  function load() {
    completed.clear();
    const st = getStore();
    if (!st || typeof st.getItem !== 'function') return;
    try {
      const raw = st.getItem(STORAGE_KEY);
      if (typeof raw === 'string') {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          for (let i = 0; i < arr.length; i++) {
            if (typeof arr[i] === 'string' && MISSION_DEFS.some(d => d.id === arr[i])) completed.add(arr[i]);
          }
        }
      }
    } catch (_) { /* ignore */ }
  }

  function save() {
    const st = getStore();
    if (!st || typeof st.setItem !== 'function') return;
    try { st.setItem(STORAGE_KEY, JSON.stringify(Array.from(completed))); } catch (_) { /* ignore */ }
  }

  function reset() {
    completed.clear();
    const st = getStore();
    try { if (st && typeof st.removeItem === 'function') st.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
    return true;
  }

  return {
    MISSION_DEFS, STORAGE_KEY, countProgress, evaluate, list, getActive, getStats, onComplete, setStorage, load, save, reset
  };
})();

try { TalaroaMissions.load(); } catch (e) {}
