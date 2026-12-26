const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };


function hash2(ix, iy, seed = 0) {
  const s = seed | 1;
  ix = Math.imul(ix, 0x7F5A7329);
  iy = Math.imul(iy, 0x3BC6F1A3);
  return ((Math.imul(ix ^ iy, 0x3F97094A) ^ s) >>> 0) / 4294967296;
}

function noise2(x, y, seed = 0) {
  const s = seed | 1;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return mix(mix(a, b, u), mix(c, d, u), v);
}

function fbm2(x, y, oct = 5, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, max = 0;
  for (let i = 0; i < oct; i++) {
    sum += noise2(x * freq, y * freq, seed + i) * amp;
    max += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / max;
}

function ridged2(x, y, oct = 5, seed = 0) {
  let n = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    n += noise2(x * freq, y * freq, seed + i) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  const v = (1 - Math.abs(2 * n - 1)) ** 2;
  return (v + 1) / 2;
}

const dtSeguro = dt => clamp(isFinite(dt) ? dt : 0, 0, 0.05);
