const HAS_DOM = typeof window !== 'undefined' && typeof navigator !== 'undefined';
const mob = HAS_DOM && typeof matchMedia === 'function' ? matchMedia('(pointer:coarse)').matches : false;
const mem = HAS_DOM ? (navigator.deviceMemory || 0) : 8;
const keep = (k, v) => { if (HAS_DOM) { try { localStorage[k] = v; } catch {} } };

let SV = [];
try {
  if (HAS_DOM) {
    const raw = localStorage.talaroa;
    if (raw) {
      SV = raw.split(',').map(s => s.trim());
    }
  }
} catch {}

let bad = false;
try {
  if (HAS_DOM) {
    const raw = localStorage.talaroaLoad;
    if (raw === 'bad') bad = true;
  }
} catch {}

let LV = SV[0] ? +SV[0] : mob ? 2 : (mem > 0 && mem <= 4 ? 2 : 0);
if (bad && LV < 2) { SV = [++LV]; keep('talaroa', LV); }

const AA = LV > 1 ? 1 : 4;
const TMAP = LV > 1 ? 512 : 1024;
const WORLD_KM = 1600;
const CLIP_N = LV > 1 ? 64 : 96;
const CLIP_RINGS = 6;
const OCEAN_R = LV > 1 ? 48 : 72;
const OCEAN_A = LV > 1 ? 72 : 108;
const RAY_STEPS = LV > 1 ? 0 : 6;
const PLUME_N = LV > 1 ? 24 : 48;
const PIX_MIN = 280000;
const PIX_MAX = LV > 1 ? 921600 : 3686400;
const PIX_DEFAULT = LV > 1 ? 518400 : 2073600;
