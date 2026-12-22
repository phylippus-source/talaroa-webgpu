const canvas = document.getElementById('canvas');
const hud = document.getElementById('hud');
const errBox = document.getElementById('error');
let centerX = 0, centerZ = 0;
let dragging = false, lastX = 0, lastY = 0;

function showError(msg) {
  errBox.style.display = 'block';
  errBox.textContent = 'Erro: ' + msg;
}
function initGL(note) {
  hud.textContent = note;
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('sem WebGPU nem WebGL2 neste navegador');
  let yaw = 0.78, pitch = 0.85, dist = 950;
  const vs = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  uniform mat4 mvp; out vec3 vcol; out float vdist; out vec3 vpos;
  void main(){ vcol=col; vpos=pos; vec4 p=mvp*vec4(pos,1.0); vdist=p.w; gl_Position=p; }`;
  const fs = `#version 300 es
  precision highp float; in vec3 vcol; in float vdist; in vec3 vpos; uniform sampler2D detail; uniform float time; out vec4 o;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){
    vec2 sp=gl_FragCoord.xy;
    float det=texture(detail,vpos.xz*0.004).r*0.45+texture(detail,vpos.xz*0.03).g*0.35+texture(detail,vpos.xz*0.22).b*0.2;
    vec3 col=vcol*(0.82+0.36*det);
    if(vcol.b>vcol.r+0.12 && vcol.b>vcol.g){
      float glint=pow(noise(vpos.xz*2.2+vec2(time*0.7,time*0.4)),6.0);
      float foam=smoothstep(0.75,0.95,noise(vpos.xz*1.4+vec2(time*0.9,0.0)));
      col=mix(col,vec3(0.95,0.98,1.0),foam*0.35);
      col+=vec3(0.35,0.45,0.5)*glint;
    }
    float fog=1.0-exp(-vdist*0.00035);
    col=mix(col,vec3(0.62,0.76,0.90),fog*0.6);
    col=col*(2.51*col+0.03)/(col*(2.43*col+0.59)+0.14);
    float dith=(hash(sp)-0.5)/255.0;
    o=vec4(pow(clamp(col,0.0,1.0),vec3(0.92))+dith,1.0);
  }`;
  const tfs = `#version 300 es
  precision highp float; in vec3 vcol; in float vdist; uniform float alpha; out vec4 o;
  void main(){ float fog=1.0-exp(-vdist*0.00035); o=vec4(mix(vcol,vec3(0.62,0.76,0.90),fog*0.6),alpha); }`;
  const tvs = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec4 inst; layout(location=2) in vec3 icol;
  uniform mat4 mvp; uniform float time; out vec3 vcol; out float vdist;
  void main(){
    float species=inst.w<0.0?floor(-inst.w/10.0):0.0;
    float size=abs(inst.w)-species*10.0;
    vec3 p=pos*size;
    if(species>0.5 && species<1.5){ p.xz*=0.45; p.y*=1.9; }
    else if(species>1.5 && species<2.5){ p.xz*=0.7; p.y*=1.35; }
    else if(species>2.5){ p.xz*=1.5; p.y*=0.55; }
    p.x+=sin(time*1.3+inst.x*0.05)*pos.y*0.12*size;
    p+=inst.xyz;
    vcol=icol; vec4 q=mvp*vec4(p,1.0); vdist=q.w; gl_Position=q;
  }`;
  function sh(type, src) { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function prog(v, f) { const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
  const terrainProg = prog(vs, fs);
  const detailTex = (() => {
    const N = 256, data = new Uint8Array(N * N * 4);
    let seed = 4700; const rnd2 = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const grid = new Float32Array(64 * 64); for (let i = 0; i < grid.length; i++) grid[i] = rnd2();
    const sample = (x, y, s) => {
      const gx = x / N * s, gy = y / N * s, x0 = Math.floor(gx) % 64, y0 = Math.floor(gy) % 64;
      const x1 = (x0 + 1) % 64, y1 = (y0 + 1) % 64, fx = gx - Math.floor(gx), fy = gy - Math.floor(gy);
      const a = grid[y0 * 64 + x0], b = grid[y0 * 64 + x1], c = grid[y1 * 64 + x0], d = grid[y1 * 64 + x1];
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      data[i] = 255 * (sample(x, y, 4) * 0.6 + sample(x, y, 16) * 0.4);
      data[i + 1] = 255 * (sample(x, y, 12) * 0.6 + sample(x, y, 48) * 0.4);
      data[i + 2] = 255 * (sample(x, y, 32) * 0.5 + sample(x, y, 64) * 0.5);
      data[i + 3] = 255;
    }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
  })();
  const skyProg = prog(`#version 300 es
  layout(location=0) in vec2 p; out vec2 uv;
  void main(){ uv=p; gl_Position=vec4(p,0.999,1.0); }`,
  `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  void main(){
    float t=clamp(uv.y*0.5+0.5,0.0,1.0);
    vec3 col=mix(vec3(0.82,0.90,0.97),vec3(0.25,0.52,0.85),pow(t,0.75));
    float sun=pow(max(0.0,1.0-length(uv-vec2(-0.55,0.55))*1.4),6.0);
    col+=vec3(1.0,0.85,0.55)*sun*0.85;
    o=vec4(col,1.0);
  }`);
  const skyBuf = (() => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW); return b; })();
  const treeProg = prog(tvs, tfs);
  const G = matchMedia('(pointer: coarse)').matches ? 256 : 384, verts = [], cols = [], idx = [];
  const at = (x, z) => { const gx = Math.min(511, Math.floor(x / G * 512)), gz = Math.min(511, Math.floor(z / G * 512)); const i = (gz * 512 + gx) * 4;
    return [tMapData[i], tMapData[i + 1], tMapData[i + 2]]; };
  for (let z = 0; z <= G; z++) for (let x = 0; x <= G; x++) {
    const wx = (x / G - 0.5) * 1000, wz = (z / G - 0.5) * 1000;
    const [alt, moist, river] = at(x, z);
    verts.push(wx, Math.max(alt, -40) * 0.012, wz);
    let c;
    if (alt < 0) { const d = Math.min(1, -alt / 800); c = [0.12 - 0.1 * d, 0.48 - 0.36 * d, 0.58 - 0.26 * d];
      if (alt > -45) { const f = 1 + alt / 45; c = c.map((v, i) => v * (1 - f * 0.7) + [0.92, 0.97, 0.98][i] * f * 0.7); } }
    else if (alt > 3400) c = [0.95, 0.97, 1.0];
    else if (alt > 2200) c = [0.32, 0.28, 0.24];
    else if (river > 0.4) c = [0.15, 0.45, 0.75];
    else c = [0.78 - 0.68 * moist, 0.68 - 0.36 * moist, 0.40 - 0.26 * moist];
    const hx = at(Math.min(G, x + 1), z)[0] - at(Math.max(0, x - 1), z)[0];
    const hz = at(x, Math.min(G, z + 1))[0] - at(x, Math.max(0, z - 1))[0];
    const slope = Math.min(1, Math.hypot(hx, hz) / 900);
    if (alt > 0 && slope > 0.35) { const k = (slope - 0.35) / 0.65; c = c.map((v, i) => v * (1 - k) + [0.42, 0.36, 0.30][i] * k); }
    let nx = -hx * 0.012, ny = 7.8, nz = -hz * 0.012;
    const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const diff = Math.max(0, nx * -0.45 + ny * 0.8 + nz * -0.35);
    let shadow = 1;
    if (alt > 0) {
      for (let step = 1; step <= 24; step++) {
        const sx = x - step * 0.8, sz = z - step * 0.6;
        if (sx < 0 || sz < 0) break;
        const blocker = at(Math.floor(sx), Math.floor(sz))[0];
        const rayAlt = alt + step * (1000 / G) * 1.35;
        if (blocker > rayAlt) { shadow = 0.20; break; }
      }
    }
    const shade = alt < 0 ? 1 : (0.30 + 0.85 * diff) * shadow;
    cols.push(c[0] * shade, c[1] * shade, c[2] * shade);
  }
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    const a = z * (G + 1) + x, b = a + 1, c2 = a + G + 1, d = c2 + 1;
    idx.push(a, c2, b, b, c2, d);
  }
  function buffer(data, type) { const b = gl.createBuffer();
    gl.bindBuffer(type || gl.ARRAY_BUFFER, b); gl.bufferData(type || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  const vbo = buffer(new Float32Array(verts)), cbo = buffer(new Float32Array(cols));
  const ibo = buffer(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  const PATCH = 96;
  const patchVerts = new Float32Array((PATCH + 1) * (PATCH + 1) * 3);
  const patchCols = new Float32Array((PATCH + 1) * (PATCH + 1) * 3);
  const patchIdx = [];
  for (let z = 0; z < PATCH; z++) for (let x = 0; x < PATCH; x++) {
    const a = z * (PATCH + 1) + x, b = a + 1, c2 = a + PATCH + 1, d = c2 + 1;
    patchIdx.push(a, c2, b, b, c2, d);
  }
  const patchVbo = buffer(patchVerts), patchCbo = buffer(patchCols);
  const patchIbo = buffer(new Uint32Array(patchIdx), gl.ELEMENT_ARRAY_BUFFER);
  let patchCx = 1e9, patchCz = 1e9, patchSize = 0;
  function updatePatch(size) {
    if (Math.abs(centerX - patchCx) < size * 0.08 && Math.abs(centerZ - patchCz) < size * 0.08 && Math.abs(size - patchSize) < size * 0.15) return;
    patchCx = centerX; patchCz = centerZ; patchSize = size;
    let n = 0;
    for (let z = 0; z <= PATCH; z++) for (let x = 0; x <= PATCH; x++) {
      const wx = centerX + (x / PATCH - 0.5) * size, wz = centerZ + (z / PATCH - 0.5) * size;
      const s2 = sampleTMap(wx, wz);
      const alt = s2.alt + (Math.sin(wx * 1.7) * Math.cos(wz * 1.3)) * 18 * Math.min(1, Math.max(0, s2.alt) / 800);
      patchVerts[n] = wx; patchVerts[n + 1] = Math.max(alt, -40) * 0.012 + 0.06; patchVerts[n + 2] = wz;
      let c = alt < 0 ? [0.10, 0.42, 0.56] : alt > 3400 ? [0.95, 0.97, 1] : alt > 2200 ? [0.32, 0.28, 0.24]
        : s2.river > 0.4 ? [0.15, 0.45, 0.75] : [0.78 - 0.68 * s2.moist, 0.68 - 0.36 * s2.moist, 0.40 - 0.26 * s2.moist];
      patchCols[n] = c[0]; patchCols[n + 1] = c[1]; patchCols[n + 2] = c[2];
      n += 3;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, patchVbo); gl.bufferData(gl.ARRAY_BUFFER, patchVerts, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, patchCbo); gl.bufferData(gl.ARRAY_BUFFER, patchCols, gl.DYNAMIC_DRAW);
  }
  const oceanVerts = new Float32Array([-4000, -0.25, -4000, 4000, -0.25, -4000, -4000, -0.25, 4000, 4000, -0.25, 4000]);
  const oceanCols = new Float32Array([0.03, 0.20, 0.42, 0.03, 0.20, 0.42, 0.03, 0.20, 0.42, 0.03, 0.20, 0.42]);
  const oceanVbo = buffer(oceanVerts), oceanCbo = buffer(oceanCols);
  const cone = [];
  const seg = 6;
  for (let i = 0; i < seg; i++) {
    const a1 = i / seg * Math.PI * 2, a2 = (i + 1) / seg * Math.PI * 2;
    cone.push(Math.cos(a1) * 0.5, 0, Math.sin(a1) * 0.5, Math.cos(a2) * 0.5, 0, Math.sin(a2) * 0.5, 0, 1.6, 0);
    cone.push(Math.cos(a1) * 0.18, 0, Math.sin(a1) * 0.18, Math.cos(a2) * 0.18, 0, Math.sin(a2) * 0.18, Math.cos(a1) * 0.18, 0.5, Math.sin(a1) * 0.18);
  }
  const treeVbo = buffer(new Float32Array(cone));
  const blob = [];
  for (let i = 0; i < 20; i++) {
    const a1 = i / 20 * Math.PI * 2, a2 = (i + 1) / 20 * Math.PI * 2;
    blob.push(Math.cos(a1), 0, Math.sin(a1), Math.cos(a2), 0, Math.sin(a2), 0, 0.28, 0);
    blob.push(Math.cos(a2), 0, Math.sin(a2), Math.cos(a1), 0, Math.sin(a1), 0, -0.28, 0);
  }
  const blobVbo = buffer(new Float32Array(blob));
  const birdGeo = new Float32Array([
    0, 0, 0.7, -1.6, 0.35, -0.4, -0.15, 0, -0.2,
    0, 0, 0.7, 0.15, 0, -0.2, 1.6, 0.35, -0.4,
    0, 0, 0.7, -0.15, 0, -0.2, 0.15, 0, -0.2
  ]);
  const birdVbo = buffer(birdGeo);
  const COUNT = matchMedia('(pointer: coarse)').matches ? 12000 : 60000;
  const inst = new Float32Array(COUNT * 4), icol = new Float32Array(COUNT * 3);
  let placed = 0, guard = 0, seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  while (placed < COUNT && guard++ < COUNT * 30) {
    const gx = Math.floor(rnd() * 512), gz = Math.floor(rnd() * 512);
    const i = (gz * 512 + gx) * 4;
    const alt = tMapData[i], moist = tMapData[i + 1];
    if (alt < 20 || alt > 1900 || moist < 0.32 || rnd() > moist) continue;
    const wx = (gx / 512 - 0.5) * 1000, wz = (gz / 512 - 0.5) * 1000;
    let size, col, species;
    if (alt < 120 && moist > 0.55) { species = 1; size = 2.2 + rnd(); col = [0.10, 0.48, 0.22]; }
    else if (alt > 1300) { species = 2; size = 1.6 + rnd() * 0.8; col = [0.05, 0.26, 0.18]; }
    else if (moist < 0.48) { species = 3; size = 0.7 + rnd() * 0.5; col = [0.32, 0.42, 0.14]; }
    else { species = 0; size = 1.3 + rnd() * 1.2; col = [0.04 + rnd() * 0.06, 0.34 + rnd() * 0.18, 0.12]; }
    if (species > 0) size = -(species * 10 + size);
    inst.set([wx, alt * 0.012, wz, size], placed * 4);
    icol.set(col, placed * 3);
    placed++;
  }
  const instBuf = buffer(inst.subarray(0, placed * 4));
  const icolBuf = buffer(icol.subarray(0, placed * 3));
  const CLOUDS = 270;
  const cloudInst = new Float32Array(CLOUDS * 4), cloudCol = new Float32Array(CLOUDS * 3);
  for (let i = 0; i < CLOUDS; i += 3) {
    const cx = (rnd() - 0.5) * 1500, cy = 95 + rnd() * 30, cz = (rnd() - 0.5) * 1500, cs = 10 + rnd() * 14;
    for (let j = 0; j < 3; j++) {
      cloudInst.set([cx + (rnd() - 0.5) * cs * 1.6, cy + (rnd() - 0.5) * 5, cz + (rnd() - 0.5) * cs, cs * (0.55 + rnd() * 0.6)], (i + j) * 4);
      cloudCol.set([0.96, 0.98, 1.0], (i + j) * 3);
    }
  }
  const cloudInstBuf = buffer(cloudInst), cloudColBuf = buffer(cloudCol);
  const BIRDS = 240;
  const birdInst = new Float32Array(BIRDS * 4), birdCol = new Float32Array(BIRDS * 3);
  for (let i = 0; i < BIRDS; i++) {
    birdInst.set([(rnd() - 0.5) * 900, 34 + rnd() * 26, (rnd() - 0.5) * 900, 0.55 + rnd() * 0.45], i * 4);
    birdCol.set([0.12, 0.12, 0.16], i * 3);
  }
  const birdInstBuf = buffer(birdInst), birdColBuf = buffer(birdCol);
  const plumeInst = new Float32Array(90 * 4), plumeCol = new Float32Array(90 * 3);
  const kura = REF_SITES[0];
  for (let i = 0; i < 90; i++) {
    plumeInst.set([kura.wx + (rnd() - 0.5) * 8 + i * 0.35, 58 + i * 0.45, kura.wz + (rnd() - 0.5) * 8, 1.6 + i * 0.10], i * 4);
    plumeCol.set([0.82, 0.84, 0.86], i * 3);
  }
  const plumeInstBuf = buffer(plumeInst), plumeColBuf = buffer(plumeCol);
  hud.textContent = 'Talaroa 3D — ' + placed.toLocaleString('pt-BR') + ' árvores instanciadas · arrastar olha · WASD voa · E/Q sobe/desce · Shift rápido · M som';
  function mat4(aspect) {
    const f = 1 / Math.tan(0.45), near = 1, far = 4000;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cam = [centerX + dist * cp * sy, dist * sp, centerZ + dist * cp * cy];
    let fwd = [centerX - cam[0], -cam[1], centerZ - cam[2]];
    const fl = Math.hypot(...fwd); fwd = fwd.map(v => v / fl);
    let right = [-fwd[2], 0, fwd[0]];
    const rl = Math.hypot(...right) || 1; right = right.map(v => v / rl);
    const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    const view = [
      right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0,
      -(right[0] * cam[0] + right[1] * cam[1] + right[2] * cam[2]),
      -(up[0] * cam[0] + up[1] * cam[1] + up[2] * cam[2]),
      fwd[0] * cam[0] + fwd[1] * cam[1] + fwd[2] * cam[2], 1];
    const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += proj[k * 4 + r] * view[c * 4 + k];
      out[c * 4 + r] = s;
    }
    return out;
  }
  canvas.onpointermove = e => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.005;
    pitch = clamp(pitch + (e.clientY - lastY) * 0.005, 0.15, 1.45);
    lastX = e.clientX; lastY = e.clientY;
  };
  canvas.onwheel = e => { e.preventDefault(); dist = clamp(dist * Math.exp(e.deltaY * 0.001), 60, 1600); };
  window.__cameraDist = v => { dist = v; };
  const keys = {};
  const keyName = e => e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
  addEventListener('keydown', e => { keys[keyName(e)] = true; if (['arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) e.preventDefault(); });
  addEventListener('keyup', e => keys[keyName(e)] = false);
  canvas.tabIndex = 0; canvas.focus();
  let lastT = 0;
  function moveCamera(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0); lastT = now;
    const speed = (keys['shift'] ? 260 : 85) * dt;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    if (keys['w'] || keys['arrowup']) { centerX += fx * speed; centerZ += fz * speed; }
    if (keys['s'] || keys['arrowdown']) { centerX -= fx * speed; centerZ -= fz * speed; }
    if (keys['a'] || keys['arrowleft']) { centerX -= rx * speed; centerZ -= rz * speed; }
    if (keys['d'] || keys['arrowright']) { centerX += rx * speed; centerZ += rz * speed; }
    if (keys['e']) dist = clamp(dist - speed * 1.6, 60, 1600);
    if (keys['q']) dist = clamp(dist + speed * 1.6, 60, 1600);
    if (window.__joy) {
      centerX += (fx * -window.__joy.y + rx * window.__joy.x) * speed * 2.2;
      centerZ += (fz * -window.__joy.y + rz * window.__joy.x) * speed * 2.2;
    }
    if (window.__joyUp) dist = clamp(dist - speed * 1.6, 60, 1600);
    if (window.__joyDown) dist = clamp(dist + speed * 1.6, 60, 1600);
    centerX = clamp(centerX, -520, 520); centerZ = clamp(centerZ, -520, 520);
  }
  const postProg = prog(`#version 300 es
  layout(location=0) in vec2 p; out vec2 uv;
  void main(){ uv=p*0.5+0.5; gl_Position=vec4(p,0.0,1.0); }`,
  `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D tex; out vec4 o;
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  void main(){
    vec3 c=texture(tex,uv).rgb;
    vec3 bloom=vec3(0.0); float wsum=0.0;
    for(int r=1;r<=4;r++){
      float rad=float(r)*0.006; float w=1.0/float(r);
      vec3 s=vec3(0.0);
      for(int i=0;i<8;i++){
        float a=float(i)*0.785398;
        vec3 t=texture(tex,uv+vec2(cos(a),sin(a))*rad).rgb;
        float lum=dot(t,vec3(0.2126,0.7152,0.0722));
        s+=t/(1.0+lum);
      }
      bloom+=s/8.0*w; wsum+=w;
    }
    bloom/=wsum;
    c=mix(c,bloom,0.22)+bloom*0.12;
    float vig=1.0-0.38*pow(length(uv-0.5)*1.4,2.0);
    c*=vig;
    c=c*(2.51*c+0.03)/(c*(2.43*c+0.59)+0.14);
    o=vec4(pow(clamp(c,0.0,1.0),vec3(0.95))+(hash(gl_FragCoord.xy)-0.5)/255.0,1.0);
  }`);
  let fbo = null, fboTex = null, fboDepth = null, fboW = 0, fboH = 0;
  function ensureFbo(w, h) {
    if (fbo && fboW === w && fboH === h) return true;
    fboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fboTex);
    const hdr = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear');
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fboDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fboDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fboDepth);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    fboW = w; fboH = h;
    return ok;
  }
  function frame(now) {
    moveCamera(now);
    const dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.25 : 2);
    const cw = Math.floor(innerWidth * dpr), ch = Math.floor(innerHeight * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const usePost = ensureFbo(canvas.width, canvas.height);
    if (usePost) gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.55, 0.72, 0.88, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    const m = mat4(canvas.width / canvas.height);
    gl.useProgram(terrainProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(terrainProg, 'mvp'), false, m);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, detailTex);
    gl.uniform1i(gl.getUniformLocation(terrainProg, 'detail'), 1);
    gl.uniform1f(gl.getUniformLocation(terrainProg, 'time'), now / 1000);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cbo); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, oceanVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, oceanCbo); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cbo); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
    if (dist < 520) {
      updatePatch(dist * 1.1);
      gl.bindBuffer(gl.ARRAY_BUFFER, patchVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, patchCbo); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, patchIbo);
      gl.drawElements(gl.TRIANGLES, patchIdx.length, gl.UNSIGNED_INT, 0);
    }
    gl.useProgram(treeProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(treeProg, 'mvp'), false, m);
    gl.uniform1f(gl.getUniformLocation(treeProg, 'time'), now / 1000);
    const alphaLoc = gl.getUniformLocation(treeProg, 'alpha'); gl.uniform1f(alphaLoc, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, treeVbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, icolBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);
    const visible = Math.floor(placed * clamp(700 / dist, 0.25, 1));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.length / 3, visible);
    gl.bindBuffer(gl.ARRAY_BUFFER, blobVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloudInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloudColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(alphaLoc, 0.38);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, blob.length / 3, CLOUDS);
    gl.uniform1f(alphaLoc, 1); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, birdVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, birdInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, birdColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, birdGeo.length / 3, BIRDS);
    gl.bindBuffer(gl.ARRAY_BUFFER, blobVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, plumeInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, plumeColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(alphaLoc, 0.45);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, blob.length / 3, 90);
    gl.uniform1f(alphaLoc, 1); gl.disable(gl.BLEND);
    gl.vertexAttribDivisor(1, 0); gl.vertexAttribDivisor(2, 0);
    if (usePost) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(postProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fboTex);
      gl.uniform1i(gl.getUniformLocation(postProg, 'tex'), 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}


async function initGPU() {
  if (!navigator.gpu) return false;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) return false;
  const device = await adapter.requestDevice();
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const G = 256, verts = [], idx = [];
  for (let z = 0; z <= G; z++) for (let x = 0; x <= G; x++) {
    const gx = Math.min(511, Math.floor(x / G * 512)), gz = Math.min(511, Math.floor(z / G * 512));
    const i = (gz * 512 + gx) * 4, alt = tMapData[i], moist = tMapData[i + 1], river = tMapData[i + 2];
    let c = alt < 0 ? [0.05, 0.30, 0.52] : alt > 3400 ? [0.95, 0.97, 1] : alt > 2200 ? [0.32, 0.28, 0.24]
      : [0.16 + 0.25 * (1 - moist), 0.38 + 0.18 * moist, 0.16];
    if (river > 0.3 && alt >= 0) c = [0.12, 0.42, 0.72];
    verts.push((x / G - 0.5) * 1000, Math.max(alt, -60) * 0.012, (z / G - 0.5) * 1000, c[0], c[1], c[2]);
  }
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    const a = z * (G + 1) + x, b = a + 1, c2 = a + G + 1, d = c2 + 1;
    idx.push(a, c2, b, b, c2, d);
  }
  const vb = device.createBuffer({ size: verts.length * 4, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(vb, 0, new Float32Array(verts));
  const ib = device.createBuffer({ size: idx.length * 4, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(ib, 0, new Uint32Array(idx));
  const ub = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const module = device.createShaderModule({ code: `
    struct U { mvp: mat4x4<f32> };
    @group(0) @binding(0) var<uniform> u: U;
    struct O { @builtin(position) p: vec4<f32>, @location(0) c: vec3<f32> };
    @vertex fn vs(@location(0) pos: vec3<f32>, @location(1) col: vec3<f32>) -> O {
      var o: O; o.p = u.mvp * vec4<f32>(pos, 1.0); o.c = col; return o;
    }
    @fragment fn fs(in: O) -> @location(0) vec4<f32> { return vec4<f32>(in.c, 1.0); }` });
  const info = await module.getCompilationInfo();
  const errs = info.messages.filter(m => m.type === 'error');
  if (errs.length) throw new Error('WGSL: ' + errs.map(m => m.message).join(' | '));
  const pipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs', buffers: [{ arrayStride: 24, attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 12, format: 'float32x3' }] }] },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' }
  });
  const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ub } }] });
  let depthTex = null, yaw = 0.78, pitch = 0.85, dist = 950;
  canvas.onpointermove = e => { if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.005; pitch = clamp(pitch + (e.clientY - lastY) * 0.005, 0.15, 1.45);
    lastX = e.clientX; lastY = e.clientY; };
  canvas.onwheel = e => { e.preventDefault(); dist = clamp(dist * Math.exp(e.deltaY * 0.001), 60, 1600); };
  window.__cameraDist = v => { dist = v; };
  const keys = {};
  addEventListener('keydown', e => keys[e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()] = true);
  addEventListener('keyup', e => keys[e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()] = false);
  let lastT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0); lastT = now;
    const speed = (keys['shift'] ? 260 : 85) * dt;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    if (keys['w']) { centerX += fx * speed; centerZ += fz * speed; }
    if (keys['s']) { centerX -= fx * speed; centerZ -= fz * speed; }
    if (keys['a']) { centerX -= rx * speed; centerZ -= rz * speed; }
    if (keys['d']) { centerX += rx * speed; centerZ += rz * speed; }
    if (keys['e']) dist = clamp(dist - speed * 1.6, 60, 1600);
    if (keys['q']) dist = clamp(dist + speed * 1.6, 60, 1600);
    centerX = clamp(centerX, -520, 520); centerZ = clamp(centerZ, -520, 520);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; depthTex = null; }
    if (!depthTex) depthTex = device.createTexture({ size: [w, h], format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cam = [centerX + dist * cp * Math.sin(yaw), dist * sp, centerZ + dist * cp * Math.cos(yaw)];
    let fwd = [centerX - cam[0], -cam[1], centerZ - cam[2]];
    const fl = Math.hypot(...fwd); fwd = fwd.map(v => v / fl);
    let right = [-fwd[2], 0, fwd[0]];
    const rl = Math.hypot(...right) || 1; right = right.map(v => v / rl);
    const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    const view = [right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0,
      -(right[0] * cam[0] + right[1] * cam[1] + right[2] * cam[2]),
      -(up[0] * cam[0] + up[1] * cam[1] + up[2] * cam[2]),
      fwd[0] * cam[0] + fwd[1] * cam[1] + fwd[2] * cam[2], 1];
    const f = 1 / Math.tan(0.42), near = 1, far = 6000;
    const proj = [f / (w / h), 0, 0, 0, 0, f, 0, 0, 0, 0, far / (near - far), -1, 0, 0, far * near / (near - far), 0];
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let sm = 0; for (let k = 0; k < 4; k++) sm += proj[k * 4 + r] * view[c * 4 + k];
      out[c * 4 + r] = sm;
    }
    device.queue.writeBuffer(ub, 0, out);
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear',
        clearValue: { r: 0.35, g: 0.58, b: 0.86, a: 1 }, storeOp: 'store' }],
      depthStencilAttachment: { view: depthTex.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store' }
    });
    pass.setPipeline(pipe); pass.setBindGroup(0, bind);
    pass.setVertexBuffer(0, vb); pass.setIndexBuffer(ib, 'uint32');
    pass.drawIndexed(idx.length); pass.end();
    device.queue.submit([enc.finish()]);
    requestAnimationFrame(frame);
  }
  hud.textContent = 'Talaroa WebGPU — arrastar olha · WASD voa · E/Q sobe/desce · Shift rápido · M som';
  requestAnimationFrame(frame);
  return true;
}

async function init() {
  hud.textContent = 'Gerando a ilha…';
  await new Promise(r => setTimeout(r, 30));
  generateWorld();
  initGL('Talaroa 3D');
}

canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointerup', () => dragging = false);
addEventListener('keydown', e => {
  if (e.key === '0') { centerX = 0; centerZ = 0; if (window.__cameraDist) window.__cameraDist(950); hud.textContent = 'Talaroa 3D — vista geral · arrastar olha · WASD voa · 1–8 sítios'; }
  else if (e.key >= '1' && e.key <= '8') {
    const site = REF_SITES[Number(e.key) - 1];
    if (site) { centerX = site.wx; centerZ = site.wz; if (window.__cameraDist) window.__cameraDist(240); hud.textContent = site.name + ' — ' + site.role; }
  } else if (e.key.toLowerCase() === 'm' && !window.__talarAudio) { window.__talarAudio = true;
    const AC = new (window.AudioContext || window.webkitAudioContext)();
    const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = AC.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    const gain = AC.createGain(); gain.gain.value = 0.16;
    const lfo = AC.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = AC.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filt); filt.connect(gain); gain.connect(AC.destination);
    src.start(); lfo.start();
    hud.textContent = 'Som ligado — vento e mar sintetizados';
  } else if (e.key.toLowerCase() === 'h') hud.style.display = hud.style.display === 'none' ? '' : 'none';
});

const joyEl = document.getElementById('joystick');
if (joyEl) {
  const setJoy = e => {
    const r = joyEl.getBoundingClientRect();
    const t = e;
    window.__joy = {
      x: clamp((t.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1),
      y: clamp((t.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1)
    };
  };
  joyEl.addEventListener('pointerdown', e => { e.preventDefault(); setJoy(e); }, { passive: false });
  joyEl.addEventListener('pointermove', e => { e.preventDefault(); setJoy(e); }, { passive: false });
  joyEl.addEventListener('pointerup', () => window.__joy = null);
  const upEl = document.getElementById('up'), downEl = document.getElementById('down');
  if (upEl) { upEl.addEventListener('pointerdown', e => { e.preventDefault(); window.__joyUp = true; }, { passive: false });
    upEl.addEventListener('pointerup', () => window.__joyUp = false); }
  if (downEl) { downEl.addEventListener('pointerdown', e => { e.preventDefault(); window.__joyDown = true; }, { passive: false });
    downEl.addEventListener('pointerup', () => window.__joyDown = false); }
}
let pinchDist = 0;
canvas.addEventListener('touchmove', e => {
  if (e.touches.length === 2) {
    e.preventDefault();
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (pinchDist && window.__cameraDist) window.__cameraDist(clamp(950 * pinchDist / d, 60, 1600));
    pinchDist = d;
  }
}, { passive: false });
canvas.addEventListener('touchend', () => pinchDist = 0);

init().catch(e => showError(e.message || String(e)));
