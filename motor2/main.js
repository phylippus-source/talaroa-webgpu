// Talaroa-explorer — motor three.js WebGPU (fallback WebGL2 automático),
// aprovado pelo autor em 26/12/2026 e padrão do jogo. Alvo PC RTX 3060 Ti,
// assets CC0 Poly Haven. Legado preservado: ../?ilha=grande e ../?legado=1.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const estado = document.getElementById('estado');
const ASSETS = {
  ceu: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr',
  grama: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_diff_2k.jpg',
  gramaNormal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_nor_gl_2k.jpg',
  planta: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/anthurium_botany_01/anthurium_botany_01_1k.gltf',
};
const R_HEX = 38;
const rng = (() => { let s = 0x1b57ccde; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32; })();
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGPURenderer({ canvas: document.getElementById('c'), antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.05;
await renderer.init();

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbcd6dd, 0.0016);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 5000);

const sun = new THREE.DirectionalLight(0xffe3b3, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 900 });
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x3d5a34, 0.55);
scene.add(sun, sun.target, hemi);

new HDRLoader().load(ASSETS.ceu, (env) => {
  env.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = env; scene.background = env; scene.environmentIntensity = 0.55;
}, undefined, () => { scene.background = new THREE.Color(0x9fc8dd); });

const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');
function textura(url, rep, srgb = true) {
  const t = texLoader.load(url, undefined, undefined, () => {});
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- Geografia da folha e zonas livres (posições sem sobreposição) ----
const rioZ = (x) => 120 + Math.sin(x * 0.006) * 45;
const distRio = (x, z) => Math.abs(z - rioZ(x));
const naFolha = (x, z, margem = 0.96) => (x / 620) ** 2 + (z / 430) ** 2 < margem;
function altura(x, z) {
  const folha = Math.max(0, 1 - ((x / 620) ** 2 + (z / 430) ** 2));
  let h = folha * 16 + Math.sin(x * 0.011) * Math.cos(z * 0.013) * 4 * folha;
  const d = Math.hypot(x, z), t = Math.min(1, Math.max(0, (d - 190) / 140));
  h *= 0.25 + 0.75 * t * t * (3 - 2 * t); // platô urbano sem penhasco
  h -= 2;
  const k = Math.exp(-((z - rioZ(x)) ** 2) / 162); // canal escavado por ultimo
  return h * (1 - k) - 2.9 * k;
}
const ROTA_Y = [[0, 215, 0, 40], [0, 40, -58, -30], [0, 40, 58, -30]];
function distSegmento(x, z, [x1, z1, x2, z2]) {
  const dx = x2 - x1, dz = z2 - z1;
  const t = Math.min(1, Math.max(0, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t));
}
const distRota = (x, z) => Math.min(...ROTA_Y.map((s) => distSegmento(x, z, s)));
const casasPos = [];
const livreCasa = (x, z) => naFolha(x, z) && distRio(x, z) > 26 && distRota(x, z) > 13
  && Math.hypot(x, z) > 52 && casasPos.every(([cx, cz]) => Math.hypot(x - cx, z - cz) > 14);
const livreVegetacao = (x, z, raioCasa) => naFolha(x, z) && altura(x, z) > -1.4
  && distRio(x, z) > 13 && distRota(x, z) > 8 && Math.hypot(x, z) > 46
  && casasPos.every(([cx, cz]) => Math.hypot(x - cx, z - cz) > raioCasa);
const naPonte = (x, z) => Math.abs(x) < 5.5 && z > 94 && z < 146;
const chaoY = (x, z) => naPonte(x, z) ? Math.max(altura(x, z), 2.05) : altura(x, z);

// ---- Terreno, mar, rio, ponte ----
const terrenoGeo = new THREE.PlaneGeometry(1500, 1100, 220, 160);
terrenoGeo.rotateX(-Math.PI / 2);
{
  const p = terrenoGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, altura(p.getX(i), p.getZ(i)));
  terrenoGeo.computeVertexNormals();
}
const terreno = new THREE.Mesh(terrenoGeo, new THREE.MeshStandardMaterial({
  map: textura(ASSETS.grama, 90), normalMap: textura(ASSETS.gramaNormal, 90, false), roughness: 0.95,
}));
terreno.receiveShadow = true;
scene.add(terreno);

const mar = new THREE.Mesh(new THREE.CircleGeometry(2600, 48),
  new THREE.MeshStandardMaterial({ color: 0x1d6f7a, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.92 }));
mar.rotation.x = -Math.PI / 2; mar.position.y = -2.4; mar.receiveShadow = true;
scene.add(mar);

{
  const pts = [];
  for (let x = -720; x <= 720; x += 24) pts.push(new THREE.Vector3(x, -1.6, rioZ(x)));
  const rio = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 7, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x2b8a8f, roughness: 0.12, transparent: true, opacity: 0.9 }));
  rio.scale.y = 0.18; rio.receiveShadow = true; scene.add(rio);
}
{
  const madeira = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: 0.95 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 52), madeira);
  deck.position.set(0, 1.8, 120); deck.castShadow = deck.receiveShadow = true; scene.add(deck);
  for (const sx of [-4.6, 4.6]) {
    const guarda = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 52), madeira);
    guarda.position.set(sx, 3.1, 120); guarda.castShadow = true; scene.add(guarda);
    for (let z = 98; z <= 142; z += 8.8) {
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 0.35), madeira);
      poste.position.set(sx, 2.6, z); poste.castShadow = true; scene.add(poste);
    }
  }
}

// ---- Favo: quadras fora do corredor do rio, rota em placas, praça ----
const centros = [];
for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
  const x = R_HEX * Math.sqrt(3) * (q + r / 2), z = R_HEX * 1.5 * r;
  if (Math.hypot(x, z) < 205 && distRio(x, z) > 52) centros.push([x, z]);
}
const ruaMat = new THREE.MeshStandardMaterial({ color: 0x9a7d55, roughness: 1 });
for (const [x, z] of centros) {
  const quadra = new THREE.Mesh(new THREE.CylinderGeometry(R_HEX - 3.5, R_HEX - 3.5, 0.35, 6), ruaMat);
  quadra.position.set(x, altura(x, z) + 0.3, z); quadra.rotation.y = 0; // vertices nos cruzamentos, divisa uniforme
  quadra.receiveShadow = true; scene.add(quadra);
}
const rotaMat = new THREE.MeshStandardMaterial({ color: 0xb08d5f, roughness: 1 });
for (const [x1, z1, x2, z2] of ROTA_Y) {
  const len = Math.hypot(x2 - x1, z2 - z1), passos = Math.ceil(len / 6);
  for (let i = 0; i <= passos; i++) {
    const x = x1 + (x2 - x1) * i / passos, z = z1 + (z2 - z1) * i / passos;
    if (naPonte(x, z)) continue;
    const placa = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 6.6), rotaMat);
    placa.position.set(x, altura(x, z) + 0.55, z);
    placa.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    placa.receiveShadow = true; scene.add(placa);
  }
}
const yPraca = altura(0, 0) + 0.45;
const tanque = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2.2, 24),
  new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.8 }));
tanque.position.y = yPraca + 1.1; tanque.castShadow = tanque.receiveShadow = true; scene.add(tanque);
const aguaTanque = new THREE.Mesh(new THREE.CircleGeometry(8.2, 24),
  new THREE.MeshStandardMaterial({ color: 0x2b8a8f, roughness: 0.1 }));
aguaTanque.rotation.x = -Math.PI / 2; aguaTanque.position.y = yPraca + 2.25; scene.add(aguaTanque);

// ---- Casas só em posição livre registrada ----
const paleta = [0xf2e8d5, 0xd9a066, 0x7fb3a3, 0xe0c084, 0xc96f4a];
const telhaMat = new THREE.MeshStandardMaterial({ color: 0xa8542f, roughness: 0.9 });
const janelaMat = new THREE.MeshStandardMaterial({
  color: 0x2c4a55, roughness: 0.2, emissive: 0xffb84d, emissiveIntensity: 0,
});
function casa(x, z, rot) {
  const g = new THREE.Group();
  const w = 7 + rng() * 2, d = 6 + rng() * 2, h = 3.4 + rng() * 1.2;
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: paleta[(rng() * paleta.length) | 0], roughness: 0.85 }));
  corpo.position.y = h / 2; corpo.castShadow = corpo.receiveShadow = true; g.add(corpo);
  const telhado = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, 2.2, 4), telhaMat);
  telhado.position.y = h + 1.1; telhado.rotation.y = Math.PI / 4; telhado.castShadow = true; g.add(telhado);
  const janela = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.1), janelaMat);
  janela.position.set(0, 1.8, d / 2 + 0.06); g.add(janela);
  g.position.set(x, altura(x, z) + 0.45, z); g.rotation.y = rot;
  scene.add(g); casasPos.push([x, z]);
}
for (const [cx, cz] of centros) {
  if (Math.hypot(cx, cz) < 45) continue;
  for (let lado = 0; lado < 6; lado++) {
    if (rng() < 0.35) continue;
    const a = lado * Math.PI / 3 + Math.PI / 6;
    const x = cx + Math.cos(a) * (R_HEX - 16), z = cz + Math.sin(a) * (R_HEX - 16);
    if (livreCasa(x, z)) casa(x, z, -a + Math.PI / 2);
  }
}

// ---- Vegetação em camadas fora de casa/rua/praça/rio/mar ----
function camada(geo, mat, n, raioMin, raioMax, raioCasa, semente = 7) {
  let s = semente * 2654435761 >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const m = new THREE.InstancedMesh(geo, mat, n);
  const d = new THREE.Object3D(); let i = 0, guarda = 0;
  while (i < n && guarda++ < n * 40) {
    const a = rnd() * Math.PI * 2, r = raioMin + rnd() * (raioMax - raioMin);
    const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85;
    if (!livreVegetacao(x, z, raioCasa)) continue;
    d.position.set(x, altura(x, z), z);
    d.rotation.y = rnd() * Math.PI * 2;
    const esc = 0.75 + rnd() * 0.6; d.scale.set(esc, esc * (0.9 + rnd() * 0.4), esc);
    d.updateMatrix(); m.setMatrixAt(i++, d.matrix);
  }
  m.count = i; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere();
  scene.add(m); return m;
}
camada(new THREE.CylinderGeometry(0.22, 0.35, 5, 6),
  new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 1 }), 900, 225, 560, 10).position.y = 2.5;
camada(new THREE.IcosahedronGeometry(3.4, 1),
  new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 0.95, flatShading: true }), 900, 225, 560, 10)
  .position.y = 7.5;
camada(new THREE.IcosahedronGeometry(1.5, 1),
  new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.95, flatShading: true }), 2600, 60, 560, 9, 11)
  .position.y = 1.2;
camada(new THREE.ConeGeometry(0.5, 1.1, 5),
  new THREE.MeshStandardMaterial({ color: 0x5d9b45, roughness: 1, flatShading: true }), 9000, 25, 560, 7, 13)
  .position.y = 0.5;

new GLTFLoader().load(ASSETS.planta, (gltf) => {
  let postas = 0, guarda = 0;
  while (postas < 26 && guarda++ < 400) {
    const a = rng() * Math.PI * 2, r = 55 + rng() * 180;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
    if (!livreVegetacao(x, z, 9)) continue;
    const p = gltf.scene.clone();
    p.position.set(x, altura(x, z) + 0.4, z);
    p.scale.setScalar(0.0022); p.rotation.y = rng() * Math.PI * 2;
    p.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.add(p); postas++;
  }
}, undefined, () => {});

// ---- Avatar com fardo (terceira pessoa) ----
const avatar = new THREE.Group();
{
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.85, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x2e6b4f, roughness: 0.9 }));
  corpo.position.y = 0.95; corpo.castShadow = true; avatar.add(corpo);
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xc98d5f, roughness: 0.8 }));
  cabeca.position.y = 1.78; cabeca.castShadow = true; avatar.add(cabeca);
  const fardo = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xd9c98a, roughness: 1 }));
  fardo.position.set(0, 1.15, -0.48); fardo.castShadow = true; avatar.add(fardo);
}
scene.add(avatar);

// ---- Hora, câmera (a pé/terceira/órbita), vistas 1-8 ----
let hora = Math.min(24, Math.max(0, parseFloat(params.get('hora')) || 14));
const jogador = new THREE.Vector3(0, 0, 190);
let yaw = Math.PI, pitch = -0.04, modo = 'pe', vistaNome = 'entrada de Kuralis';
const orbita = { alvo: new THREE.Vector3(0, 4, 0), raio: 320 };
function atualizarHud() {
  const hh = String(Math.floor(hora)).padStart(2, '0');
  const mm = String(Math.round((hora % 1) * 60)).padStart(2, '0');
  estado.textContent = `${renderer.backend.isWebGPUBackend ? 'WebGPU' : 'fallback WebGL2'} · ${vistaNome} · ${hh}:${mm} · ${modo === 'pe' ? 'primeira pessoa' : modo === 'terceira' ? 'terceira pessoa' : 'órbita'}`;
}
function aplicarHora() {
  const ang = (hora - 6) / 12 * Math.PI, alt = Math.sin(ang);
  sun.position.set(Math.cos(ang) * -320, Math.max(18, alt * 340), 120);
  sun.intensity = Math.max(0.04, alt) * 3.2;
  sun.color.setHSL(0.1, 0.65, 0.62 + Math.max(0, alt) * 0.18);
  hemi.intensity = 0.12 + Math.max(0, alt) * 0.45;
  scene.fog.color.setHSL(0.54, 0.32, 0.12 + Math.max(0, alt) * 0.62);
  scene.environmentIntensity = 0.08 + Math.max(0, alt) * 0.5;
  scene.backgroundIntensity = 0.06 + Math.max(0, alt) * 0.94;
  janelaMat.emissiveIntensity = alt < 0.12 ? 1.6 : 0;
  atualizarHud();
}
const VISTAS = {
  1: ['praça do favo', () => { modo = 'pe'; jogador.set(0, 0, 34); yaw = Math.PI; pitch = -0.02; }],
  2: ['rota Y e ponte', () => { modo = 'pe'; jogador.set(0, 0, 168); yaw = Math.PI; pitch = -0.05; }],
  3: ['favo de cima', () => { modo = 'orbita'; orbita.alvo.set(0, 4, 0); orbita.raio = 330; yaw = 0.6; pitch = 0.85; }],
  4: ['rio e ponte', () => { modo = 'pe'; jogador.set(-46, 0, 152); yaw = Math.PI * 0.78; pitch = -0.08; }],
  5: ['agro hexagonal', () => { modo = 'orbita'; orbita.alvo.set(150, 4, -60); orbita.raio = 220; yaw = -0.8; pitch = 0.6; }],
  6: ['ponta da folha', () => { modo = 'orbita'; orbita.alvo.set(430, 6, 40); orbita.raio = 300; yaw = 1.8; pitch = 0.5; }],
  7: ['noite no favo', () => { modo = 'terceira'; jogador.set(0, 0, 52); yaw = Math.PI; pitch = -0.06; hora = 21.5; aplicarHora(); }],
  8: ['folha inteira', () => { modo = 'orbita'; orbita.alvo.set(0, 0, 0); orbita.raio = 880; yaw = 0.35; pitch = 0.72; }],
};
function irVista(n) { const v = VISTAS[n]; if (v) { vistaNome = v[0]; v[1](); atualizarHud(); } }

const teclas = new Set();
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(); teclas.add(k);
  if (k >= '1' && k <= '8') irVista(+k);
  if (k === '0') irVista(8);
  if (k === 'p') { modo = modo === 'pe' ? 'terceira' : 'pe'; atualizarHud(); }
  if (k === 'o') { modo = modo === 'orbita' ? 'pe' : 'orbita'; atualizarHud(); }
  if (k === 'n') { hora = e.shiftKey ? (hora + 1) % 24 : hora < 20 ? 21.5 : 14; aplicarHora(); }
  if (k === 'h') { const el = document.getElementById('hud'); el.style.display = el.style.display === 'none' ? '' : 'none'; }
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => { teclas.clear(); arrastando = false; });
let arrastando = false, px = 0, py = 0;
addEventListener('pointerdown', (e) => { arrastando = true; px = e.clientX; py = e.clientY; });
addEventListener('pointerup', () => arrastando = false);
addEventListener('pointermove', (e) => {
  if (!arrastando) return;
  yaw -= (e.clientX - px) * 0.0035;
  pitch = Math.max(-1.25, Math.min(1.35, pitch - (e.clientY - py) * 0.0035));
  px = e.clientX; py = e.clientY;
});
addEventListener('wheel', (e) => {
  if (modo === 'orbita') orbita.raio = Math.min(1200, Math.max(18, orbita.raio * (1 + e.deltaY * 0.001)));
  else jogador.add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(e.deltaY * -0.02));
}, { passive: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---- Minimapa: folha, rio, favo, praça, jogador ----
const mapa = document.getElementById('minimapa').getContext('2d');
function desenharMinimapa() {
  const W = 168, H = 122, sx = (x) => W / 2 + x * 0.115, sz = (z) => H / 2 + z * 0.115;
  mapa.clearRect(0, 0, W, H);
  mapa.fillStyle = '#1d6f7a'; mapa.fillRect(0, 0, W, H);
  mapa.fillStyle = '#4a7d3a';
  mapa.beginPath(); mapa.ellipse(W / 2, H / 2, 620 * 0.115, 430 * 0.115, 0, 0, 7); mapa.fill();
  mapa.strokeStyle = '#7fd4d9'; mapa.lineWidth = 3; mapa.beginPath();
  for (let x = -620; x <= 620; x += 40) { const X = sx(x), Y = sz(rioZ(x)); x === -620 ? mapa.moveTo(X, Y) : mapa.lineTo(X, Y); }
  mapa.stroke();
  mapa.strokeStyle = 'rgba(255,232,180,.65)'; mapa.lineWidth = 1;
  for (const [x, z] of centros) {
    mapa.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6;
      const X = sx(x + Math.cos(a) * R_HEX), Y = sz(z + Math.sin(a) * R_HEX);
      i ? mapa.lineTo(X, Y) : mapa.moveTo(X, Y);
    }
    mapa.closePath(); mapa.stroke();
  }
  mapa.fillStyle = '#ffd98a'; mapa.font = '11px Georgia';
  mapa.fillText('★', sx(0) - 4, sz(0) + 4); mapa.fillText('N', W - 14, 14);
  const jx = modo === 'orbita' ? orbita.alvo.x : jogador.x;
  const jz = modo === 'orbita' ? orbita.alvo.z : jogador.z;
  mapa.save(); mapa.translate(sx(jx), sz(jz)); mapa.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));
  mapa.fillStyle = '#fff'; mapa.beginPath();
  mapa.moveTo(0, -6); mapa.lineTo(4, 5); mapa.lineTo(-4, 5); mapa.closePath(); mapa.fill();
  mapa.restore();
}

aplicarHora();
let antes = performance.now(), mapaTimer = 0;
renderer.setAnimationLoop(() => {
  const agora = performance.now(), dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
  const frente = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const lado = new THREE.Vector3(frente.z, 0, -frente.x);
  const v = (teclas.has('shift') ? 30 : 9) * dt * (modo === 'orbita' ? 4 : 1);
  const alvo = modo === 'orbita' ? orbita.alvo : jogador;
  const diag = (teclas.has('w') || teclas.has('s')) && (teclas.has('a') || teclas.has('d')) ? Math.SQRT1_2 : 1;
  if (teclas.has('w') || teclas.has('arrowup')) alvo.addScaledVector(frente, v * diag);
  if (teclas.has('s') || teclas.has('arrowdown')) alvo.addScaledVector(frente, -v * diag);
  if (teclas.has('a') || teclas.has('arrowleft')) alvo.addScaledVector(lado, -v * diag);
  if (teclas.has('d') || teclas.has('arrowright')) alvo.addScaledVector(lado, v * diag);
  if (modo === 'orbita') {
    if (teclas.has('q')) orbita.raio = Math.min(1200, orbita.raio + 220 * dt);
    if (teclas.has('e')) orbita.raio = Math.max(18, orbita.raio - 220 * dt);
    camera.position.set(
      orbita.alvo.x + Math.sin(yaw) * Math.cos(pitch) * orbita.raio,
      orbita.alvo.y + Math.sin(Math.max(0.06, pitch)) * orbita.raio,
      orbita.alvo.z + Math.cos(yaw) * Math.cos(pitch) * orbita.raio);
    camera.lookAt(orbita.alvo);
    avatar.visible = true;
    avatar.position.set(jogador.x, chaoY(jogador.x, jogador.z) + 0.45, jogador.z);
  } else {
    for (const [cx, cz] of casasPos) { // colisao circular barata com casas
      const dx = jogador.x - cx, dz = jogador.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < 36 && d2 > 0.01) { const d = Math.sqrt(d2); jogador.x = cx + dx / d * 6; jogador.z = cz + dz / d * 6; }
    }
    jogador.x = Math.max(-700, Math.min(700, jogador.x));
    jogador.z = Math.max(-500, Math.min(500, jogador.z));
    const gy = chaoY(jogador.x, jogador.z);
    avatar.position.set(jogador.x, gy + 0.45, jogador.z);
    avatar.rotation.y = Math.atan2(frente.x, frente.z);
    avatar.visible = modo === 'terceira';
    if (modo === 'pe') camera.position.set(jogador.x, gy + 2.15, jogador.z);
    else camera.position.set(jogador.x - frente.x * 7.5, gy + 3.6, jogador.z - frente.z * 7.5);
    camera.lookAt(camera.position.clone().add(new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))));
  }
  scene.fog.density = modo === 'orbita' ? Math.min(0.0016, Math.max(0.00035, 0.9 / (orbita.raio + 450))) : 0.0016;
  if (agora - mapaTimer > 200) { mapaTimer = agora; desenharMinimapa(); }
  renderer.render(scene, camera);
});
