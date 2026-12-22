const canvas = document.getElementById('c');
const hud = document.getElementById('hud');
const errBox = document.getElementById('err');
let centerX = 0, centerZ = 0, scaleKm = 430;
let dragging = false, lastX = 0, lastY = 0;

function showError(msg) {
  errBox.style.display = 'block';
  errBox.textContent = 'Erro: ' + msg;
}
function draw2D(world, note) {
  hud.textContent = note;
  const ctx = canvas.getContext('2d');
  const N = world.cfg.N;
  const img = ctx.createImageData(N, N);
  for (let i = 0; i < N * N; i++) {
    const alt = world.tMap[i * 4], moist = world.tMap[i * 4 + 1], river = world.tMap[i * 4 + 2];
    let r, g, b;
    if (alt < 0) { const d = Math.min(1, -alt / 800); r = 20 + 30 * (1 - d); g = 70 + 60 * (1 - d); b = 130 + 60 * (1 - d); }
    else if (alt > 3400) { r = 240; g = 245; b = 250; }
    else if (river > 0.4) { r = 40; g = 110; b = 190; }
    else { r = 200 - 150 * moist; g = 170 - 60 * moist; b = 100 - 60 * moist; }
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  const off = document.createElement('canvas'); off.width = N; off.height = N;
  off.getContext('2d').putImageData(img, 0, 0);
  const draw = () => {
    canvas.width = innerWidth; canvas.height = innerHeight;
    const k = Math.max(canvas.width, canvas.height) / N * (430 / scaleKm);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#0a2a4a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, canvas.width / 2 - (N / 2 + centerX / 1000 * N) * k, canvas.height / 2 - (N / 2 + centerZ / 1000 * N) * k, N * k, N * k);
  };
  draw(); addEventListener('resize', draw);
  return draw;
}

async function init() {
  hud.textContent = 'Gerando a ilha…';
  await new Promise(r => setTimeout(r, 30));
  const world = generateWorld();
  if (!navigator.gpu) { draw2D(world, 'WebGPU indisponível — mapa 2D de reserva'); return; }
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) { draw2D(world, 'Sem adaptador WebGPU — mapa 2D de reserva'); return; }
  const device = await adapter.requestDevice();
  device.lost.then(info => showError('dispositivo perdido: ' + info.message));
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const N = world.cfg.N;
  const tex = device.createTexture({ size: [N, N], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: tex }, world.tMapF16, { bytesPerRow: N * 8, rowsPerImage: N }, [N, N]);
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
  } else if (e.key.toLowerCase() === 'h') hud.style.display = hud.style.display === 'none' ? '' : 'none';
});

init().catch(e => showError(e.message || String(e)));
