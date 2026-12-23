const TalaroaPOI = (function () {
  const STORAGE_KEY = 'talaroa_poi_v1';
  const POI_META = [
    { id: 'monte_kura', radiusKm: 45, hint: 'Estrato-vulcão de 4.700 m e geleiras.' },
    { id: 'fenda_mavakura', radiusKm: 45, hint: 'Vale longitudinal que corta a ilha.' },
    { id: 'planalto_centralis', radiusKm: 55, hint: 'Planalto interior do escudo antigo.' },
    { id: 'baias_mandlav', radiusKm: 55, hint: 'Ria costeira ramificada a sudoeste.' },
    { id: 'varzea_kuralis', radiusKm: 50, hint: 'Planície úmida e Distrito da Fibra.' },
    { id: 'savana_suralis', radiusKm: 55, hint: 'Sotavento seco e savana dourada.' },
    { id: 'enseada_poente', radiusKm: 50, hint: 'Baía protegida na costa noroeste.' },
    { id: 'barra_talavai', radiusKm: 55, hint: 'Delta e encontro das águas a nordeste.' }
  ];
  const CARDINALS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
  const VALID_IDS = new Set(POI_META.map(m => m.id));

  let sites = [], discovered = new Set(), listeners = [], storage = null;

  function getStore() {
    if (storage) return storage;
    try { return typeof localStorage !== 'undefined' ? localStorage : null; }
    catch (_) { return null; }
  }

  function ensureSites() {
    if (sites.length) return sites;
    if (typeof REF_SITES !== 'undefined' && Array.isArray(REF_SITES) && REF_SITES.length) {
      sites = REF_SITES.map((s, i) => {
        const m = POI_META[i] || { id: 'site_' + i, radiusKm: 50, hint: s.role || '' };
        return { id: m.id, index: i, name: s.name, role: s.role, hint: m.hint, wx: s.wx, wz: s.wz, radiusKm: m.radiusKm };
      });
    } else {
      sites = POI_META.map((m, i) => ({ id: m.id, index: i, name: m.id.replace(/_/g, ' '), role: 'exploracao', hint: m.hint, wx: i * 100, wz: 0, radiusKm: m.radiusKm }));
    }
    return sites;
  }

  function notify(poi) {
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](poi); } catch (_) {}
    }
  }

  function save() {
    const st = getStore();
    if (!st || typeof st.setItem !== 'function') return;
    try { st.setItem(STORAGE_KEY, JSON.stringify(Array.from(discovered))); } catch (_) {}
  }

  function load() {
    discovered.clear();
    const st = getStore();
    if (!st || typeof st.getItem !== 'function') return;
    try {
      const raw = st.getItem(STORAGE_KEY);
      if (typeof raw !== 'string') return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        for (let i = 0; i < arr.length; i++) {
          if (typeof arr[i] === 'string' && VALID_IDS.has(arr[i])) discovered.add(arr[i]);
        }
      }
    } catch (_) {}
  }

  function reset() {
    discovered.clear();
    const st = getStore();
    try { if (st && typeof st.removeItem === 'function') st.removeItem(STORAGE_KEY); } catch (_) {}
    return true;
  }

  load();

  return {
    list: function () {
      const s = ensureSites();
      return s.map(item => ({ ...item, discovered: discovered.has(item.id) }));
    },
    isDiscovered: function (id) { return discovered.has(id); },
    getDiscoveredIds: function () { return Array.from(discovered); },
    getProgress: function () { return { found: discovered.size, total: ensureSites().length }; },
    check: function (wx, wz) {
      if (!Number.isFinite(wx) || !Number.isFinite(wz)) return [];
      const s = ensureSites();
      const newly = [];
      for (let i = 0; i < s.length; i++) {
        const site = s[i];
        if (discovered.has(site.id)) continue;
        if (Math.hypot(wx - site.wx, wz - site.wz) <= site.radiusKm) {
          discovered.add(site.id);
          const payload = { ...site, discovered: true };
          newly.push(payload);
          notify(payload);
        }
      }
      if (newly.length) save();
      return newly;
    },
    discover: function (id) {
      const s = ensureSites();
      const site = s.find(item => item.id === id);
      if (!site || discovered.has(id)) return false;
      discovered.add(id);
      const payload = { ...site, discovered: true };
      save();
      notify(payload);
      return true;
    },
    nearest: function (wx, wz, onlyUndiscovered = true) {
      if (!Number.isFinite(wx) || !Number.isFinite(wz)) return null;
      const s = ensureSites();
      let best = null;
      for (let i = 0; i < s.length; i++) {
        const site = s[i];
        if (onlyUndiscovered && discovered.has(site.id)) continue;
        const dx = site.wx - wx, dz = site.wz - wz;
        const d = Math.hypot(dx, dz);
        if (!best || d < best.distKm) {
          const bearingDeg = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
          best = {
            id: site.id, name: site.name, wx: site.wx, wz: site.wz,
            distKm: d, bearingDeg,
            cardinal: CARDINALS[Math.round(bearingDeg / 45) % 8],
            discovered: discovered.has(site.id)
          };
        }
      }
      return best;
    },
    onDiscover: function (fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.push(fn);
      return function () { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
    },
    setStorage: function (customStorage) { storage = customStorage; load(); },
    load,
    save,
    reset
  };
})();
