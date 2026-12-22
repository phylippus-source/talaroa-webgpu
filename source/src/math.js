const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

function mulberry32(seed) {
  let t = seed += 0x6D2B79F5;
  return () => {
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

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

function warp2(x, y, amp, freq, seed = 0) {
  const nx = noise2(x * freq, y * freq, seed), ny = noise2(x * freq + 1, y * freq + 1, seed);
  return [x + nx * amp, y + ny * amp];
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

function vec3Norm(x, y, z) {
  const len = Math.sqrt(x * x + y * y + z * z);
  return len > 0 ? [x / len, y / len, z / len] : [0, 0, 0];
}

function mat4Mul(out, a, b) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  out[0] = a00 * b[0] + a10 * b[1] + a20 * b[2] + a30 * b[3];
  out[1] = a01 * b[0] + a11 * b[1] + a21 * b[2] + a31 * b[3];
  out[2] = a02 * b[0] + a12 * b[1] + a22 * b[2] + a32 * b[3];
  out[3] = a03 * b[0] + a13 * b[1] + a23 * b[2] + a33 * b[3];
  out[4] = a00 * b[4] + a10 * b[5] + a20 * b[6] + a30 * b[7];
  out[5] = a01 * b[4] + a11 * b[5] + a21 * b[6] + a31 * b[7];
  out[6] = a02 * b[4] + a12 * b[5] + a22 * b[6] + a32 * b[7];
  out[7] = a03 * b[4] + a13 * b[5] + a23 * b[6] + a33 * b[7];
  out[8] = a00 * b[8] + a10 * b[9] + a20 * b[10] + a30 * b[11];
  out[9] = a01 * b[8] + a11 * b[9] + a21 * b[10] + a31 * b[11];
  out[10] = a02 * b[8] + a12 * b[9] + a22 * b[10] + a32 * b[11];
  out[11] = a03 * b[8] + a13 * b[9] + a23 * b[10] + a33 * b[11];
  out[12] = a00 * b[12] + a10 * b[13] + a20 * b[14] + a30 * b[15];
  out[13] = a01 * b[12] + a11 * b[13] + a21 * b[14] + a31 * b[15];
  out[14] = a02 * b[12] + a12 * b[13] + a22 * b[14] + a32 * b[15];
  out[15] = a03 * b[12] + a13 * b[13] + a23 * b[14] + a33 * b[15];
}

function mat4LookAt(out, ex, ey, ez, tx, ty, tz, ux = 0, uy = 1, uz = 0) {
  let zx = ex - tx, zy = ey - ty, zz = ez - tz, l = Math.hypot(zx, zy, zz) || 1;
  zx /= l; zy /= l; zz /= l;
  let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
  l = Math.hypot(xx, xy, xz) || 1;
  xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}

function mat4ProjRevZ(out, fovYRad, aspect, near) {
  const t = Math.tan(fovYRad / 2);
  out.fill(0);
  out[0] = 1 / (aspect * t); out[5] = 1 / t;
  out[10] = 0; out[11] = -1; out[14] = near;
  return out;
}
