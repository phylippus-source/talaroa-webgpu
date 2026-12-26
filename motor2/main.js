// Talaroa-explorer — motor novo three.js WebGPU (fallback WebGL2 automático).
// Decisão 26/12/2026: gráficos do motor próprio não satisfazem; alvo PC
// RTX 3060 Ti, assets CC0 Poly Haven/ambientCG. Motor atual preservado na
// raiz até este vencer no print; país legado em ../?ilha=grande.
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

const renderer = new THREE.WebGPURenderer({ canvas: document.getElementById('c'), antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.05;
await renderer.init();
estado.textContent = renderer.backend.isWebGPUBackend ? 'WebGPU ativo · Kuralis favo · 14h' : 'fallback WebGL2 · Kuralis favo · 14h';

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbcd6dd, 0.0016);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 4000);
camera.position.set(0, 2.1, 150);

const sun = new THREE.DirectionalLight(0xffe3b3, 3.2);
sun.position.set(-180, 260, 90);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 800 });
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xbfe3ff, 0x3d5a34, 0.55));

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

// Folha: terreno 1,24 x 0,86 km, relevo suave, rio central ao sul da praça.
function altura(x, z) {
  const folha = Math.max(0, 1 - ((x / 620) ** 2 + (z / 430) ** 2));
  let h = folha * 16 + Math.sin(x * 0.011) * Math.cos(z * 0.013) * 4 * folha;
  const rioZ = 120 + Math.sin(x * 0.006) * 45;
  h -= Math.exp(-((z - rioZ) ** 2) / 180) * 5;
  if (Math.hypot(x, z) < 190) h *= 0.25; // platô urbano do favo
  return h - 2;
}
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

// Rio: fita de água seguindo o meandro, ligando os dois mares.
{
  const pts = [];
  for (let x = -720; x <= 720; x += 24) pts.push(new THREE.Vector3(x, -1.6, 120 + Math.sin(x * 0.006) * 45));
  const curva = new THREE.CatmullRomCurve3(pts);
  const rio = new THREE.Mesh(new THREE.TubeGeometry(curva, 120, 7, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x2b8a8f, roughness: 0.12, transparent: true, opacity: 0.9 }));
  rio.scale.y = 0.18; rio.receiveShadow = true; scene.add(rio);
}

// Favo hexagonal: quadras R=38 m, praça central, rota em Y.
const centros = [];
for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
  const x = R_HEX * Math.sqrt(3) * (q + r / 2), z = R_HEX * 1.5 * r;
  if (Math.hypot(x, z) < 205) centros.push([x, z]);
}
const ruaMat = new THREE.MeshStandardMaterial({ color: 0x9a7d55, roughness: 1 });
for (const [x, z] of centros) {
  const quadra = new THREE.Mesh(new THREE.CylinderGeometry(R_HEX - 3.5, R_HEX - 3.5, 0.35, 6), ruaMat);
  quadra.position.set(x, altura(x, z) + 0.45, z); quadra.rotation.y = Math.PI / 6;
  quadra.receiveShadow = true; scene.add(quadra);
}
// Rota Y entrada -> praça
for (const [x1, z1, x2, z2] of [[0, 210, 0, 40], [0, 40, -58, -30], [0, 40, 58, -30]]) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const rua = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, len), new THREE.MeshStandardMaterial({ color: 0xb08d5f, roughness: 1 }));
  rua.position.set((x1 + x2) / 2, 0.7, (z1 + z2) / 2);
  rua.rotation.y = Math.atan2(x2 - x1, z2 - z1); rua.receiveShadow = true; scene.add(rua);
}
// Praça: tanque + bandeira
const tanque = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2.2, 24),
  new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.8 }));
tanque.position.y = 1.4; tanque.castShadow = tanque.receiveShadow = true; scene.add(tanque);
const aguaTanque = new THREE.Mesh(new THREE.CircleGeometry(8.2, 24),
  new THREE.MeshStandardMaterial({ color: 0x2b8a8f, roughness: 0.1 }));
aguaTanque.rotation.x = -Math.PI / 2; aguaTanque.position.y = 2.55; scene.add(aguaTanque);

// Casas 7-9 m nos lados dos hexágonos, paleta cal/terracota/verde-água/ocre.
const paleta = [0xf2e8d5, 0xd9a066, 0x7fb3a3, 0xe0c084, 0xc96f4a];
const telhaMat = new THREE.MeshStandardMaterial({ color: 0xa8542f, roughness: 0.9 });
function casa(x, z, rot) {
  const g = new THREE.Group();
  const w = 7 + rng() * 2, d = 6 + rng() * 2, h = 3.4 + rng() * 1.2;
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: paleta[(rng() * paleta.length) | 0], roughness: 0.85 }));
  corpo.position.y = h / 2; corpo.castShadow = corpo.receiveShadow = true; g.add(corpo);
  const telhado = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, 2.2, 4), telhaMat);
  telhado.position.y = h + 1.1; telhado.rotation.y = Math.PI / 4; telhado.castShadow = true; g.add(telhado);
  const janela = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x2c4a55, roughness: 0.2 }));
  janela.position.set(0, 1.8, d / 2 + 0.06); g.add(janela);
  g.position.set(x, altura(x, z) + 0.6, z); g.rotation.y = rot;
  scene.add(g);
}
for (const [cx, cz] of centros) {
  if (Math.hypot(cx, cz) < 45) continue;
  for (let lado = 0; lado < 6; lado++) {
    if (rng() < 0.35) continue;
    const a = lado * Math.PI / 3 + Math.PI / 6;
    casa(cx + Math.cos(a) * (R_HEX - 13), cz + Math.sin(a) * (R_HEX - 13), -a + Math.PI / 2);
  }
}

// Vegetação em camadas: copa instanciada + sub-bosque + capim + planta CC0 glTF.
function camada(geo, mat, n, escala, raioMin, raioMax, semente = 7) {
  let s = semente * 2654435761 >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const m = new THREE.InstancedMesh(geo, mat, n);
  const d = new THREE.Object3D(); let i = 0, guarda = 0;
  while (i < n && guarda++ < n * 30) {
    const a = rnd() * Math.PI * 2, r = raioMin + rnd() * (raioMax - raioMin);
    const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85;
    if (Math.abs(z - (120 + Math.sin(x * 0.006) * 45)) < 14) continue;
    d.position.set(x, altura(x, z), z);
    d.rotation.y = rnd() * Math.PI * 2;
    const s = escala * (0.75 + rnd() * 0.6); d.scale.set(s, s * (0.9 + rnd() * 0.4), s);
    d.updateMatrix(); m.setMatrixAt(i++, d.matrix);
  }
  m.count = i; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere();
  scene.add(m); return m;
}
camada(new THREE.CylinderGeometry(0.22, 0.35, 5, 6),
  new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 1 }), 900, 1, 215, 560)
  .position.y = 2.5;
camada(new THREE.IcosahedronGeometry(3.4, 1),
  new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 0.95, flatShading: true }), 900, 1, 215, 560)
  .position.y = 7.5;
camada(new THREE.IcosahedronGeometry(1.5, 1),
  new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.95, flatShading: true }), 2600, 1, 60, 560)
  .position.y = 1.2;
camada(new THREE.ConeGeometry(0.5, 1.1, 5),
  new THREE.MeshStandardMaterial({ color: 0x5d9b45, roughness: 1, flatShading: true }), 9000, 1, 25, 560)
  .position.y = 0.5;

new GLTFLoader().load(ASSETS.planta, (gltf) => {
  for (let i = 0; i < 26; i++) {
    const p = gltf.scene.clone();
    const a = rng() * Math.PI * 2, r = 55 + rng() * 180;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
    p.position.set(x, altura(x, z) + 0.4, z);
    p.scale.setScalar(0.0022); p.rotation.y = rng() * Math.PI * 2;
    p.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    scene.add(p);
  }
}, undefined, () => {});

// Câmera rua -> praça, arrastar olha, WASD anda.
let yaw = Math.PI, pitch = -0.04;
const teclas = new Set();
addEventListener('keydown', (e) => teclas.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
let arrastando = false, px = 0, py = 0;
addEventListener('pointerdown', (e) => { arrastando = true; px = e.clientX; py = e.clientY; });
addEventListener('pointerup', () => arrastando = false);
addEventListener('pointermove', (e) => {
  if (!arrastando) return;
  yaw -= (e.clientX - px) * 0.0035; pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - py) * 0.0035));
  px = e.clientX; py = e.clientY;
});
addEventListener('wheel', (e) => {
  camera.position.add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(e.deltaY * -0.02));
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
let antes = performance.now();
renderer.setAnimationLoop(() => {
  const agora = performance.now(), dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
  const frente = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const lado = new THREE.Vector3(frente.z, 0, -frente.x);
  const v = (teclas.has('shift') ? 26 : 8) * dt;
  if (teclas.has('w')) camera.position.addScaledVector(frente, v);
  if (teclas.has('s')) camera.position.addScaledVector(frente, -v);
  if (teclas.has('a')) camera.position.addScaledVector(lado, -v);
  if (teclas.has('d')) camera.position.addScaledVector(lado, v);
  camera.position.y = altura(camera.position.x, camera.position.z) + 2.1;
  camera.lookAt(camera.position.clone().add(new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))));
  renderer.render(scene, camera);
});
