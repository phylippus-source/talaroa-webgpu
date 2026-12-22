const canvas = document.getElementById('canvas');
const hud = document.getElementById('hud');
const errBox = document.getElementById('error');
let centerX = 0, centerZ = 0, scaleKm = 430;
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
  uniform mat4 mvp; out vec3 vcol; out float vdist;
  void main(){ vcol=col; vec4 p=mvp*vec4(pos,1.0); vdist=p.w; gl_Position=p; }`;
  const fs = `#version 300 es
  precision highp float; in vec3 vcol; in float vdist; out vec4 o;
  void main(){ float fog=1.0-exp(-vdist*0.00035); o=vec4(mix(vcol,vec3(0.62,0.76,0.90),fog*0.6),1.0); }`;
  const tvs = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec4 inst; layout(location=2) in vec3 icol;
  uniform mat4 mvp; uniform float time; out vec3 vcol; out float vdist;
  void main(){
    vec3 p=pos*inst.w;
    p.x+=sin(time*1.3+inst.x*0.05)*pos.y*0.12*inst.w;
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
  const treeProg = prog(tvs, fs);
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
    const shade = alt < 0 ? 1 : 0.42 + 0.72 * diff;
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
    let size, col;
    if (alt < 120 && moist > 0.55) { size = 2.2 + rnd(); col = [0.10, 0.48, 0.22]; }
    else if (alt > 1300) { size = 1.6 + rnd() * 0.8; col = [0.05, 0.26, 0.18]; }
    else if (moist < 0.48) { size = 0.7 + rnd() * 0.5; col = [0.32, 0.42, 0.14]; }
    else { size = 1.3 + rnd() * 1.2; col = [0.04 + rnd() * 0.06, 0.34 + rnd() * 0.18, 0.12]; }
    inst.set([wx, alt * 0.012, wz, size], placed * 4);
    icol.set(col, placed * 3);
    placed++;
  }
  const instBuf = buffer(inst.subarray(0, placed * 4));
  const icolBuf = buffer(icol.subarray(0, placed * 3));
  const CLOUDS = 260;
  const cloudInst = new Float32Array(CLOUDS * 4), cloudCol = new Float32Array(CLOUDS * 3);
  for (let i = 0; i < CLOUDS; i++) {
    cloudInst.set([(rnd() - 0.5) * 1400, 62 + rnd() * 30, (rnd() - 0.5) * 1400, 26 + rnd() * 42], i * 4);
    cloudCol.set([0.96, 0.98, 1.0], i * 3);
  }
  const cloudInstBuf = buffer(cloudInst), cloudColBuf = buffer(cloudCol);
  const BIRDS = 240;
  const birdInst = new Float32Array(BIRDS * 4), birdCol = new Float32Array(BIRDS * 3);
  for (let i = 0; i < BIRDS; i++) {
    birdInst.set([(rnd() - 0.5) * 900, 34 + rnd() * 26, (rnd() - 0.5) * 900, 0.55 + rnd() * 0.5], i * 4);
    birdCol.set([0.12, 0.12, 0.16], i * 3);
  }
  const birdInstBuf = buffer(birdInst), birdColBuf = buffer(birdCol);
  const plumeInst = new Float32Array(90 * 4), plumeCol = new Float32Array(90 * 3);
  const kura = REF_SITES[0];
  for (let i = 0; i < 90; i++) {
    plumeInst.set([kura.wx + (rnd() - 0.5) * 14 + i * 0.55, 58 + i * 0.85, kura.wz + (rnd() - 0.5) * 14, 3 + i * 0.22], i * 4);
    plumeCol.set([0.82, 0.84, 0.86], i * 3);
  }
  const plumeInstBuf = buffer(plumeInst), plumeColBuf = buffer(plumeCol);
  hud.textContent = 'Talaroa 3D — ' + placed.toLocaleString('pt-BR') + ' árvores instanciadas · arrastar orbita · roda aproxima';
  function mat4(aspect) {
    const f = 1 / Math.tan(0.45), near = 1, far = 4000;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cam = [centerX + dist * cp * sy, dist * sp, centerZ + dist * cp * cy];
    let fwd = [centerX - cam[0], -cam[1], centerZ - cam[2]];
    const fl = Math.hypot(...fwd); fwd = fwd.map(v => v / fl);
    let right = [fwd[2] * 0 - fwd[1] * 0 + fwd[2], 0, -fwd[0]];
    right = [ -fwd[2], 0, fwd[0] ];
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
  canvas.onwheel = e => { e.preventDefault(); dist = clamp(dist * Math.exp(e.deltaY * 0.001), 80, 1600); };
  function frame(now) {
    const dpr = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.25 : 2);
    canvas.width = Math.floor(innerWidth * dpr); canvas.height = Math.floor(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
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
    gl.useProgram(treeProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(treeProg, 'mvp'), false, m);
    gl.uniform1f(gl.getUniformLocation(treeProg, 'time'), now / 1000);
    gl.bindBuffer(gl.ARRAY_BUFFER, treeVbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, icolBuf); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);
    const visible = Math.floor(placed * clamp(700 / dist, 0.25, 1));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.length / 3, visible);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloudInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cloudColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.length / 3, CLOUDS);
    gl.bindBuffer(gl.ARRAY_BUFFER, birdInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, birdColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.length / 3, BIRDS);
    gl.bindBuffer(gl.ARRAY_BUFFER, plumeInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, plumeColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.length / 3, 90);
    gl.vertexAttribDivisor(1, 0); gl.vertexAttribDivisor(2, 0);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function init() {
  hud.textContent = 'Gerando a ilha…';
  await new Promise(r => setTimeout(r, 30));
  const world = generateWorld();
  initGL('Talaroa 3D'); return;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) { initGL('WebGL2 — panorama 3D da ilha'); return; }
  const device = await adapter.requestDevice();
  device.lost.then(info => showError('dispositivo perdido: ' + info.message));
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const N = 512;
  const tex = device.createTexture({ size: [N, N], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: tex }, tMapF16, { bytesPerRow: N * 8, rowsPerImage: N }, [N, N]);
  const uniform = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const module = device.createShaderModule({ code: shaders.W_MAIN });
  const info = await module.getCompilationInfo();
  const errs = info.messages.filter(m => m.type === 'error');
  if (errs.length) throw new Error('shader: ' + errs.map(m => m.message).join(' | '));
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' }
  });
  const bind = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: { buffer: uniform } }, { binding: 1, resource: tex.createView() }]
  });
  hud.textContent = 'Talaroa — arrastar move · roda aproxima · 1–8 sítios · 0 vista geral · H HUD';
  const data = new Float32Array(8);
  function frame(now) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    data[0] = centerX; data[1] = centerZ; data[2] = scaleKm; data[3] = w / h; data[4] = now / 1000;
    device.queue.writeBuffer(uniform, 0, data);
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', clearValue: { r: 0.02, g: 0.12, b: 0.32, a: 1 }, storeOp: 'store' }] });
    pass.setPipeline(pipeline); pass.setBindGroup(0, bind); pass.draw(3); pass.end();
    device.queue.submit([enc.finish()]);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  const k = 2 * scaleKm / innerHeight;
  centerX -= (e.clientX - lastX) * k; centerZ -= (e.clientY - lastY) * k;
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('pointerup', () => dragging = false);
canvas.addEventListener('wheel', e => { e.preventDefault(); scaleKm = clamp(scaleKm * Math.exp(e.deltaY * 0.001), 25, 700); }, { passive: false });
addEventListener('keydown', e => {
  if (e.key === '0') { centerX = 0; centerZ = 0; scaleKm = 430; }
  else if (e.key >= '1' && e.key <= '8') {
    const site = REF_SITES[Number(e.key) - 1];
    if (site) { centerX = site.wx; centerZ = site.wz; scaleKm = 90; hud.textContent = site.name; }
  } else if (e.key.toLowerCase() === 'm') {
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

init().catch(e => showError(e.message || String(e)));
