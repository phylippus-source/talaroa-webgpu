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
  return ((Math.imul(ix ^ iy, 0x3F97094A) ^ s) / 4294967296);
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
  if (Number.isNaN(v) || !Number.isFinite(v)) return v < 0 ? 0 : 65535;
  let x = Math.max(-65504, Math.min(65504, v));
  const buf = new Float32Array(1), out = new Uint32Array(buf.buffer);
  buf[0] = x;
  const e = (out[0] >>> 23) & 255, m = out[0] & 0x7FFFFF;
  if (e === 0) {
    if (m === 0) return x === 0 ? 0 : 1;
    x = (m / 8388608) * Math.pow(2, -126);
  } else if (e === 255) {
    return m === 0 ? (x < 0 ? 0 : 65535) : 65534;
  } else {
    x = (m / 8388608) * Math.pow(2, e - 127);
  }
  const s = x < 0 ? -1 : 1, exp = Math.floor(Math.log(Math.abs(x)) / Math.LN2);
  if (exp < -10) return 0;
  if (exp > 15) return s === 1 ? 65535 : 65534;
  const e16 = exp + 10, frac = x * Math.pow(2, -e16);
  return (s === -1 ? 0x8000 : 0) | Math.round(frac * 65535);
}

function f16ToF32(h) {
  const buf = new Float32Array(1), out = new Uint32Array(buf.buffer);
  out[0] = h | 0;
  const sign = h & 0x8000, exp = (h >>> 10) & 0x1F, frac = h & 0x3FF;
  if (exp === 0) return frac ? (sign ? -0.0000582242546437491 : 0.0000582242546437491) * (frac / 1024) : (sign ? -0 : 0);
  if (exp === 31) return frac ? NaN : (sign ? -Infinity : Infinity);
  return (sign ? -1 : 1) * (1 + frac / 1024) * Math.pow(2, exp - 15);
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
  const zx = [ex[0] - tx[0], ey[0] - ty[0], ez[0] - tz[0]];
  const z = vec3Norm(zx[0], zx[1], zx[2]);
  const xy = [ux[0] - tx[0], uy[0] - ty[0], uz[0] - tz[0]];
  const x = vec3Norm(xy[0], xy[1], xy[2]);
  const y = [zx[1] * x[2] - zx[2] * x[1], zx[2] * x[0] - zx[0] * x[2], zx[0] * x[1] - zx[1] * x[0]];
  out[0] = x[0], out[1] = y[0], out[2] = z[0], out[3] = 0;
  out[4] = x[1], out[5] = y[1], out[6] = z[1], out[7] = 0;
  out[8] = x[2], out[9] = y[2], out[10] = z[2], out[11] = 0;
  out[12] = -x[0] * tx[0] - y[0] * ty[0] - z[0] * tz[0], out[13] = -x[1] * tx[0] - y[1] * ty[0] - z[1] * tz[0], out[14] = -x[2] * tx[0] - y[2] * ty[0] - z[2] * tz[0], out[15] = 1;
}

function mat4ProjRevZ(out, fovYRad, aspect, near) {
  const tanHalfFov = Math.tan(fovYRad / 2);
  out[0] = 1 / (aspect * tanHalfFov), out[1] = 0, out[2] = 0, out[3] = 0;
  out[4] = 0, out[5] = 1 / tanHalfFov, out[6] = 0, out[7] = 0;
  out[8] = 0, out[9] = 0, out[10] = near, out[11] = -1;
  out[12] = 0, out[13] = 0, out[14] = near, out[15] = 1;
}
