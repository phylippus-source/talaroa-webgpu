const W_MAIN = /*wgsl*/`
struct U { center: vec2<f32>, scale: f32, aspect: f32, time: f32, pad0: f32, pad1: f32, pad2: f32 };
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
@fragment fn fs(in: VSOut) -> @location(0) vec4<f32> {
  let wx = u.center.x + in.uv.x * u.scale * u.aspect;
  let wz = u.center.y - in.uv.y * u.scale;
  let s = sampleAt(wx, wz);
  let alt = s.r; let moist = s.g; let river = s.b; let heat = s.a;
  let e = 4.0;
  let shade = clamp(0.82 + (sampleAt(wx - e, wz - e).r - sampleAt(wx + e, wz + e).r) / 1600.0, 0.62, 1.12);
  var col: vec3<f32>;
  if (alt < 0.0) {
    let d = clamp(-alt / 800.0, 0.0, 1.0);
    col = mix(vec3<f32>(0.10, 0.45, 0.55), vec3<f32>(0.01, 0.10, 0.28), d);
  } else {
    let dry = vec3<f32>(0.76, 0.66, 0.42);
    let wet = vec3<f32>(0.10, 0.42, 0.18);
    col = mix(dry, wet, clamp(moist, 0.0, 1.0));
    col = mix(col, vec3<f32>(0.45, 0.38, 0.30), clamp((alt - 1800.0) / 1400.0, 0.0, 1.0));
    col = mix(col, vec3<f32>(0.95, 0.97, 1.0), clamp((alt - 3400.0) / 700.0, 0.0, 1.0));
    col *= shade;
  }
  col = mix(col, vec3<f32>(0.15, 0.45, 0.75), clamp(river * step(0.0, alt), 0.0, 0.85));
  col = mix(col, vec3<f32>(0.85, 0.30, 0.10), clamp(heat - 0.75, 0.0, 0.25) * 2.0);
  let vig = 1.0 - 0.18 * dot(in.uv, in.uv);
  return vec4<f32>(col * vig, 1.0);
}`;
const shaders = { W_MAIN };
