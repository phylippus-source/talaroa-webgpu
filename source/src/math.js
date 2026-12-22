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


function f32ToF16(v) {
  if (v !== v) return 0x7E00;
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  f[0] = v;
  const x = u[0], sign = (x >>> 16) & 0x8000, ex = (x >>> 23) & 0xFF;
  let m = x & 0x7FFFFF, e = ex - 127 + 15;
  if (ex === 255) return sign | 0x7C00 | (m ? 0x200 : 0);
  if (e >= 31) return sign | 0x7C00;
  if (e <= 0) {
    if (e < -10) return sign;
    m = (m | 0x800000) >> (1 - e);
    return sign | ((m + 0x1000) >> 13);
  }
  return sign | (e << 10) | ((m + 0x1000) >> 13);
}

function f16ToF32(h) {
  const s = (h & 0x8000) ? -1 : 1, e = (h >>> 10) & 0x1F, m = h & 0x3FF;
  if (e === 0) return s * m * Math.pow(2, -24);
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * Math.pow(2, e - 15);
}




