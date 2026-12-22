const canvas = document.getElementById('canvas');
const hud = document.getElementById('hud');
let centerX = 0, centerZ = 0, scaleKm = 900, yaw = 0.78, pitch = 1.32;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, LV > 1 ? 1.5 : 2);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
}
addEventListener('resize', resize); resize();
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  yaw -= (e.clientX - lastX) * 0.005;
  pitch = clamp(pitch + (e.clientY - lastY) * 0.005, 0.12, 1.45);
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('pointerup', () => dragging = false);
addEventListener('wheel', e => { scaleKm = clamp(scaleKm * Math.exp(e.deltaY * 0.001), 60, 1600); }, { passive: true });
addEventListener('keydown', e => {
  if (e.key === '0') { centerX = 0; centerZ = 0; scaleKm = 900; yaw = 0.78; pitch = 1.32; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 8 && REF_SITES[n - 1]) { centerX = REF_SITES[n - 1].wx; centerZ = REF_SITES[n - 1].wz; scaleKm = 220; }
  if (e.key === 'h' || e.key === 'H') hud.classList.toggle('hidden');
});
function fallback2d() {
  generateWorld();
  const c2 = canvas.getContext('2d');
  const img = c2.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) {
    const alt = tMapData[i * 4], moist = tMapData[i * 4 + 1], river = tMapData[i * 4 + 2];
    let r, g, b;
    if (alt < 0) { const d = Math.min(1, -alt / 800); r = 25 - 20 * d; g = 115 - 80 * d; b = 140 - 60 * d; }
    else { r = 195 - 150 * moist; g = 170 - 60 * moist; b = 105 - 60 * moist; if (alt > 3400) { r = g = b = 245; } }
    if (river > 0.5 && alt > 0) { r = 40; g = 115; b = 190; }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  const off = document.createElement('canvas'); off.width = off.height = 512;
  off.getContext('2d').putImageData(img, 0, 0);
  const draw = () => { c2.imageSmoothingEnabled = true; c2.fillStyle = '#06283d'; c2.fillRect(0, 0, canvas.width, canvas.height);
    const s = Math.min(canvas.width, canvas.height) / 512 * (520 / scaleKm);
    c2.drawImage(off, canvas.width / 2 - (256 + centerX / 1000 * 512) * s, canvas.height / 2 - (256 + centerZ / 1000 * 512) * s, 512 * s, 512 * s); };
  draw(); setInterval(draw, 250);
  hud.classList.remove('hidden'); hud.textContent = 'WebGPU indisponível — mapa 2D de reserva';
}
async function init() {
  hud.classList.remove('hidden'); hud.textContent = 'Gerando a ilha…';
  await new Promise(r => setTimeout(r, 30));
  if (!navigator.gpu) { fallback2d(); return; }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) { fallback2d(); return; }
  const device = await adapter.requestDevice();
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  generateWorld();
  const tex = device.createTexture({ size: [512, 512], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: tex }, tMapF16, { bytesPerRow: 512 * 8, rowsPerImage: 512 }, [512, 512]);
  const uni = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const module = device.createShaderModule({ code: shaders.W_MAIN });
  const info = await module.getCompilationInfo();
  const errs = info.messages.filter(m => m.type === 'error');
  if (errs.length) throw new Error('Shader: ' + errs.map(m => m.message).join(' | '));
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' }
  });
  const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: uni } },
    { binding: 1, resource: tex.createView() }
  ]});
  const data = new Float32Array(8);
  let frames = 0, last = performance.now();
  function frame(now) {
    data[0] = centerX; data[1] = centerZ; data[2] = scaleKm; data[3] = canvas.width / canvas.height; data[4] = yaw; data[5] = pitch; data[6] = now / 1000; data[7] = (matchMedia('(pointer: coarse)').matches || innerWidth < 760) ? 0.55 : 1.1;
    device.queue.writeBuffer(uni, 0, data);
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', clearValue: { r: 0.02, g: 0.08, b: 0.16, a: 1 }, storeOp: 'store' }] });
    pass.setPipeline(pipeline); pass.setBindGroup(0, bind); pass.draw(3); pass.end();
    device.queue.submit([enc.finish()]);
    frames++;
    if (now - last >= 1000) {
      document.getElementById('fps').textContent = frames;
      document.getElementById('ms').textContent = (1000 / Math.max(frames, 1)).toFixed(1);
      document.getElementById('altitude').textContent = Math.round(scaleKm * 2);
      document.getElementById('coords').textContent = Math.round(centerX) + ', ' + Math.round(centerZ);
      frames = 0; last = now;
    }
    requestAnimationFrame(frame);
  }
  hud.classList.add('hidden');
  requestAnimationFrame(frame);
}
init().catch(e => { const el = document.getElementById('error'); el.style.display = 'block'; el.textContent = 'Falha ao iniciar: ' + e.message; });
