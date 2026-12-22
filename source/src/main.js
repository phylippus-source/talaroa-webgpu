const canvas = document.getElementById('canvas');
const hud = document.getElementById('hud');
let centerX = 0, centerZ = 0, scaleKm = 520;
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
  const k = 2 * scaleKm / innerHeight;
  centerX -= (e.clientX - lastX) * k; centerZ -= (e.clientY - lastY) * k;
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('pointerup', () => dragging = false);
addEventListener('wheel', e => { scaleKm = clamp(scaleKm * Math.exp(e.deltaY * 0.001), 25, 900); }, { passive: true });
addEventListener('keydown', e => {
  if (e.key === '0') { centerX = 0; centerZ = 0; scaleKm = 520; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 8 && REF_SITES[n - 1]) { centerX = REF_SITES[n - 1].wx; centerZ = REF_SITES[n - 1].wz; scaleKm = 90; }
  if (e.key === 'h' || e.key === 'H') hud.classList.toggle('hidden');
});
async function init() {
  if (!navigator.gpu) throw new Error('WebGPU não suportado neste navegador');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('Sem adaptador WebGPU');
  const device = await adapter.requestDevice();
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  generateWorld();
  const tex = device.createTexture({ size: [512, 512], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: tex }, tMapF16, { bytesPerRow: 512 * 8, rowsPerImage: 512 }, [512, 512]);
  const uni = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const module = device.createShaderModule({ code: shaders.W_MAIN });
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
    data[0] = centerX; data[1] = centerZ; data[2] = scaleKm; data[3] = canvas.width / canvas.height; data[4] = now / 1000;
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
  requestAnimationFrame(frame);
}
init();
