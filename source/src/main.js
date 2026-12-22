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
  const vs = `#version 300 es
  layout(location=0) in vec2 p; out vec2 uv;
  void main(){ uv=p; gl_Position=vec4(p,0.0,1.0); }`;
  const fs = `#version 300 es
  precision highp float; in vec2 uv; out vec4 outColor;
  uniform sampler2D tMap; uniform vec2 center; uniform float scale; uniform float aspect;
  vec4 sampleAt(float wx,float wz){
    vec2 g=clamp(vec2(wx/1000.0+0.5,wz/1000.0+0.5),0.0,1.0);
    vec4 t=texture(tMap,g);
    return vec4(t.r*6000.0-1000.0,t.g,t.b,t.a);
  }
  void main(){
    float wx=center.x+uv.x*scale*aspect;
    float wz=center.y-uv.y*scale;
    vec4 s=sampleAt(wx,wz); float alt=s.r;
    if(alt<0.0){
      float d=clamp(-alt/800.0,0.0,1.0);
      vec3 ocean=mix(vec3(0.12,0.48,0.58),vec3(0.02,0.12,0.32),d);
      if(alt>-60.0) ocean=mix(vec3(0.35,0.75,0.78),ocean,clamp(-alt/60.0,0.0,1.0));
      outColor=vec4(ocean,1.0); return;
    }
    float e=4.0;
    float shade=clamp(0.78+(sampleAt(wx-e,wz-e).r-sampleAt(wx+e,wz+e).r)/1400.0,0.5,1.18);
    vec3 col=mix(vec3(0.78,0.68,0.40),vec3(0.36,0.52,0.20),clamp(s.g*1.4,0.0,1.0));
    col=mix(col,vec3(0.05,0.32,0.14),clamp((s.g-0.55)*2.2,0.0,1.0));
    col=mix(col,vec3(0.62,0.58,0.34),clamp((alt-900.0)/900.0,0.0,0.7));
    col=mix(col,vec3(0.28,0.24,0.21),clamp((alt-2200.0)/1200.0,0.0,0.65));
    col=mix(col,vec3(0.95,0.97,1.0),clamp((alt-3400.0)/700.0,0.0,1.0));
    col=mix(col,vec3(0.15,0.45,0.75),clamp(s.b,0.0,0.85));
    if(alt<25.0) col=mix(vec3(0.85,0.78,0.55),col,clamp(alt/25.0,0.0,1.0));
    outColor=vec4(col*shade,1.0);
  }`;
  function sh(type,src){const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);
    if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));return o;}
  const prog=gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,vs));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,fs));
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const N=512;const bytes=new Uint8Array(N*N*4);
  for(let i=0;i<N*N;i++){
    bytes[i*4]=Math.max(0,Math.min(255,(tMapData[i*4]+1000)/6000*255));
    bytes[i*4+1]=Math.max(0,Math.min(255,tMapData[i*4+1]*255));
    bytes[i*4+2]=Math.max(0,Math.min(255,tMapData[i*4+2]*255));
    bytes[i*4+3]=255;
  }
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  const uCenter=gl.getUniformLocation(prog,'center');
  const uScale=gl.getUniformLocation(prog,'scale');
  const uAspect=gl.getUniformLocation(prog,'aspect');
  function frame(){
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.floor(innerWidth*dpr);canvas.height=Math.floor(innerHeight*dpr);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uCenter,centerX,centerZ);gl.uniform1f(uScale,scaleKm);gl.uniform1f(uAspect,canvas.width/canvas.height);
    gl.drawArrays(gl.TRIANGLES,0,3);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function init() {
  hud.textContent = 'Gerando a ilha…';
  await new Promise(r => setTimeout(r, 30));
  const world = generateWorld();
  if (!navigator.gpu) { initGL('WebGL2 — panorama 3D da ilha'); return; }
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
  } else if (e.key.toLowerCase() === 'h') hud.style.display = hud.style.display === 'none' ? '' : 'none';
});

init().catch(e => showError(e.message || String(e)));
