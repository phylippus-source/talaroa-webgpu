const W_MAIN = /*wgsl*/`
struct U { target: vec2<f32>, dist: f32, aspect: f32, yaw: f32, pitch: f32, time: f32, pad: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var tMap: texture_2d<f32>;
struct VSOut { @builtin(position) pos: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VSOut {
  var p = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  var o: VSOut; o.pos = vec4<f32>(p[i], 0.0, 1.0); o.uv = p[i]; return o;
}
fn sampleAt(wx: f32, wz: f32) -> vec4<f32> {
  let gx = clamp(i32((wx / 1000.0 + 0.5) * 512.0), 0, 511);
  let gz = clamp(i32((wz / 1000.0 + 0.5) * 512.0), 0, 511);
  return textureLoad(tMap, vec2<i32>(gx, gz), 0);
}
fn hash(p: vec2<f32>) -> f32 { return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453); }
fn vnoise(p: vec2<f32>) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2<f32>(1.0, 0.0)), u.x), mix(hash(i + vec2<f32>(0.0, 1.0)), hash(i + vec2<f32>(1.0, 1.0)), u.x), u.y);
}
fn fbm(p: vec2<f32>) -> f32 {
  var v = 0.0; var a = 0.5; var q = p;
  for (var i = 0; i < 5; i++) { v += a * vnoise(q); q *= 2.03; a *= 0.5; }
  return v;
}
fn heightAt(wx: f32, wz: f32) -> f32 { return max(sampleAt(wx, wz).r, 0.0) * 0.012; }
@fragment fn fs(in: VSOut) -> @location(0) vec4<f32> {
  let cp = cos(u.pitch); let sp = sin(u.pitch);
  let cy = cos(u.yaw); let sy = sin(u.yaw);
  let cam = vec3<f32>(u.target.x + u.dist * cp * sy, u.dist * sp, u.target.y + u.dist * cp * cy);
  let fwd = normalize(vec3<f32>(u.target.x, 0.0, u.target.y) - cam);
  let right = normalize(cross(fwd, vec3<f32>(0.0, 1.0, 0.0)));
  let up = cross(right, fwd);
  let rd = normalize(fwd * (1.6 / u.pad) + right * in.uv.x * u.aspect + up * in.uv.y);
  var col = mix(vec3<f32>(0.55, 0.72, 0.88), vec3<f32>(0.12, 0.30, 0.55), clamp(in.uv.y * 0.5 + 0.5, 0.0, 1.0));
  var t = 0.0; var hit = -1.0; var prevT = 0.0;
  for (var i = 0; i < 160; i++) {
    let p = cam + rd * t;
    let h = heightAt(p.x, p.z);
    if (p.y < h) { hit = t; break; }
    prevT = t;
    t += max(2.0, (p.y - h) * 0.55);
    if (t > u.dist * (1.2 + u.pad)) { break; }
  }
  if (hit > 0.0) {
    var lo = prevT; var hi = hit;
    for (var i = 0; i < 10; i++) {
      let mid = (lo + hi) * 0.5; let p = cam + rd * mid;
      if (p.y < heightAt(p.x, p.z)) { hi = mid; } else { lo = mid; }
    }
    let p = cam + rd * hi;
    let s = sampleAt(p.x, p.z);
    let alt = s.r;
    let e = 3.0;
    let nx = heightAt(p.x - e, p.z) - heightAt(p.x + e, p.z);
    let nz = heightAt(p.x, p.z - e) - heightAt(p.x, p.z + e);
    let n = normalize(vec3<f32>(nx, 2.0 * e * 0.012 * 8.0, nz));
    let sun = normalize(vec3<f32>(-0.55, 0.75, -0.35));
    let diff = clamp(dot(n, sun), 0.0, 1.0);
    var base: vec3<f32>;
    if (alt < 2.0) {
      let d = clamp(-s.r / 800.0, 0.0, 1.0);
      base = mix(vec3<f32>(0.10, 0.45, 0.55), vec3<f32>(0.01, 0.10, 0.28), d);
    } else {
      let veg = fbm(p.xz * 0.35);
      base = mix(vec3<f32>(0.78, 0.68, 0.40), vec3<f32>(0.36, 0.52, 0.20), clamp(s.g * 1.4, 0.0, 1.0));
      base = mix(base, vec3<f32>(0.05, 0.32, 0.14), clamp((s.g - 0.55) * 2.2, 0.0, 1.0));
      base = mix(base, vec3<f32>(0.62, 0.58, 0.34), clamp((alt - 900.0) / 900.0, 0.0, 0.7));
      base *= 0.88 + 0.24 * veg;
      let uu = (p.x - p.z) * 0.7071; let vv = (p.x + p.z) * 0.7071;
      let basalt = exp(-pow((vv - 120.0) / 85.0, 2.0));
      base = mix(base, vec3<f32>(0.23, 0.20, 0.18), basalt * clamp((alt - 1200.0) / 1600.0, 0.0, 0.75));
      let shield = exp(-pow((vv + 165.0) / 70.0, 2.0));
      base = mix(base, vec3<f32>(0.55, 0.42, 0.30), shield * clamp((alt - 700.0) / 1200.0, 0.0, 0.55));
      base = mix(base, vec3<f32>(0.45, 0.38, 0.30), clamp((alt - 1800.0) / 1400.0, 0.0, 1.0));
      base = mix(base, vec3<f32>(0.95, 0.97, 1.0), clamp((alt - 3400.0) / 700.0, 0.0, 1.0));
      base = mix(base, vec3<f32>(0.15, 0.45, 0.75), clamp(s.b, 0.0, 0.85));
    }
    col = base * (0.35 + 0.75 * diff);
    let fog = 1.0 - exp(-hi * 0.00045);
    col = mix(col, vec3<f32>(0.62, 0.76, 0.90), fog * 0.55);
  }
  return vec4<f32>(col, 1.0);
}`;
const shaders = { W_MAIN };
