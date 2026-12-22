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
  let alt = s.r;
  if (alt < 0.0) {
    let d = clamp(-alt / 800.0, 0.0, 1.0);
    var ocean = mix(vec3<f32>(0.12, 0.48, 0.58), vec3<f32>(0.02, 0.12, 0.32), d);
    if (alt > -60.0) { ocean = mix(vec3<f32>(0.35, 0.75, 0.78), ocean, clamp(-alt / 60.0, 0.0, 1.0)); }
    return vec4<f32>(ocean, 1.0);
  }
  let e = 4.0;
  let shade = clamp(0.78 + (sampleAt(wx - e, wz - e).r - sampleAt(wx + e, wz + e).r) / 1400.0, 0.5, 1.18);
  var col = mix(vec3<f32>(0.78, 0.68, 0.40), vec3<f32>(0.36, 0.52, 0.20), clamp(s.g * 1.4, 0.0, 1.0));
  col = mix(col, vec3<f32>(0.05, 0.32, 0.14), clamp((s.g - 0.55) * 2.2, 0.0, 1.0));
  col = mix(col, vec3<f32>(0.62, 0.58, 0.34), clamp((alt - 900.0) / 900.0, 0.0, 0.7));
  col = mix(col, vec3<f32>(0.28, 0.24, 0.21), clamp((alt - 2200.0) / 1200.0, 0.0, 0.65));
  col = mix(col, vec3<f32>(0.95, 0.97, 1.0), clamp((alt - 3400.0) / 700.0, 0.0, 1.0));
  col = mix(col, vec3<f32>(0.15, 0.45, 0.75), clamp(s.b, 0.0, 0.85));
  if (alt < 25.0) { col = mix(vec3<f32>(0.85, 0.78, 0.55), col, clamp(alt / 25.0, 0.0, 1.0)); }
  return vec4<f32>(col * shade, 1.0);
}`;
const shaders = { W_MAIN };
