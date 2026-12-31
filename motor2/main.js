// Talaroa-explorer — motor three.js WebGPU (fallback WebGL2 automático),
// aprovado pelo autor em 26/12/2026 e padrão do jogo. Alvo PC RTX 3060 Ti,
// assets CC0 Poly Haven. Legado preservado: ../?ilha=grande e ../?legado=1.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const $ = (id) => document.getElementById(id);
const hudText=$('hudText'), fpsEl=$('fps'), objetivoEl=$('objetivo');
// Assets CC0 Poly Haven (licenca CC0, so CC0). Texturas 1k:
// splat de chao por tintura de vertice + mapas reais; fallback procedural
// em textura() se a rede falhar (nunca chao preto).
const PH = 'https://dl.polyhaven.org/file/ph-assets/';
const ASSETS = {
  ceu: (r) => `${PH}HDRIs/hdr/${r}/qwantani_late_afternoon_puresky_${r}.hdr`,
  grama: PH + 'Textures/jpg/1k/grass_ground/grass_ground_diff_1k.jpg',
  gramaNormal: PH + 'Textures/jpg/1k/grass_ground/grass_ground_nor_gl_1k.jpg',
  gramaRough: PH + 'Textures/jpg/1k/grass_ground/grass_ground_rough_1k.jpg',
  trilha: PH + 'Textures/jpg/1k/grass_path_2/grass_path_2_diff_1k.jpg',
  trilhaNormal: PH + 'Textures/jpg/1k/grass_path_2/grass_path_2_nor_gl_1k.jpg',
  lama: PH + 'Textures/jpg/1k/brown_mud/brown_mud_diff_1k.jpg',
  lamaNormal: PH + 'Textures/jpg/1k/brown_mud/brown_mud_nor_gl_1k.jpg',
  madeira: PH + 'Textures/jpg/1k/brown_planks_03/brown_planks_03_diff_1k.jpg',
  madeiraNormal: PH + 'Textures/jpg/1k/brown_planks_03/brown_planks_03_nor_gl_1k.jpg',
  planta: PH + 'Models/gltf/1k/anthurium_botany_01/anthurium_botany_01_1k.gltf',
};
const R_HEX = 38;
const rng = (() => { let s = 0x1b57ccde; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32; })();
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGPURenderer({ canvas: document.getElementById('c'), antialias: true, alpha: false, forceWebGL: params.has('webgl') }); // ?webgl = lane deterministica do smoke headless
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.08;
await renderer.init();

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xc9dee6, 0.00105); // perspectiva aerea: cor do horizonte, nao come o frame heroi
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 5000);

const sun = new THREE.DirectionalLight(0xffe3b3, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 40, far: 900 }); // caixa segue o jogador (seguirSombra)
sun.shadow.bias = -0.00015; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x3d5a34, 0.28); // HDRI ja ilumina; hemi alto lava contraste
scene.add(sun, sun.target, hemi);

// Ceu 17h: HDRI CC0 de fim de tarde. O sol da foto e o pixel mais brilhante;
// o ceu gira ate casar com o azimute de solDir, a sombra assume a elevacao da
// foto e a nevoa pega a cor do horizonte (forca intacta). A luz ambiente usa
// copia sem o disco solar: sol de verdade so o DirectionalLight (com sombra).
function ajustarCeu(env) {
  const { data, width: w, height: h } = env.image, f = THREE.DataUtils.fromHalfFloat;
  const lum = (k) => 0.2126 * f(data[k]) + 0.7152 * f(data[k + 1]) + 0.0722 * f(data[k + 2]);
  const mediana = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  let maior = 0, px = 0, py = 0; const amostra = [], horizonte = [[], [], []];
  for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) { // linha 0 = zenite (flipY)
    const k = (y * w + x) * 4, l = lum(k);
    if (l > maior) { maior = l; px = x; py = y; }
    if (x % 16 === 0 && y % 16 === 0) amostra.push(l);
    if (x % 8 === 0 && (0.5 - (y + 0.5) / h) * 180 < 5) for (let c = 0; c < 3; c++) horizonte[c].push(f(data[k + c]));
  }
  const ceuMedio = Math.max(1e-4, mediana(amostra));
  // Mesma conta do equirectUV: theta = atan(z, x); rumo = atan2(x, z).
  const theta = ((px + 0.5) / w - 0.5) * Math.PI * 2, elevFoto = (0.5 - (py + 0.5) / h) * Math.PI;
  const rumo = Math.atan2(solDir.x, solDir.z), giro = rumo - Math.atan2(Math.cos(theta), Math.sin(theta));
  const elev = THREE.MathUtils.clamp(elevFoto, THREE.MathUtils.degToRad(8), THREE.MathUtils.degToRad(30));
  solDir.set(Math.sin(rumo) * Math.cos(elev), Math.sin(elev), Math.cos(rumo) * Math.cos(elev));
  sun.position.copy(centroSombra).addScaledVector(solDir, 460);

  const semSol = new Uint16Array(data), limite = ceuMedio * 8;
  for (let k = 0; k < data.length; k += 4) {
    const l = lum(k); if (l <= limite) continue;
    for (let c = 0; c < 3; c++) semSol[k + c] = THREE.DataUtils.toHalfFloat(f(data[k + c]) * limite / l);
  }
  const luz = new THREE.DataTexture(semSol, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(luz, { mapping: THREE.EquirectangularReflectionMapping, colorSpace: THREE.LinearSRGBColorSpace,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: true, needsUpdate: true });

  env.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = env; scene.environment = luz;
  scene.backgroundRotation.set(0, giro, 0); scene.environmentRotation.set(0, giro, 0);
  scene.backgroundBlurriness = 0;
  scene.backgroundIntensity = THREE.MathUtils.clamp(0.45 / ceuMedio, 0.2, 3); // exposicao independe do arquivo
  scene.environmentIntensity = scene.backgroundIntensity * 0.5;
  scene.fog.color.setRGB(...horizonte.map((c) => mediana(c) * scene.backgroundIntensity));
  if (window.__motor2) window.__motor2.ceu = { elevFoto: Math.round(THREE.MathUtils.radToDeg(elevFoto)),
    elevSombra: Math.round(THREE.MathUtils.radToDeg(elev)), giro: Math.round(THREE.MathUtils.radToDeg(giro)) };
}
const resCeu = ['baixo', 'medio'].includes(params.get('qualidade')) ? '2k' : '4k';
new HDRLoader().load(ASSETS.ceu(resCeu), ajustarCeu, undefined,
  () => { scene.background = new THREE.Color(0x9fc8dd); });

const texLoader = new THREE.TextureLoader();
texLoader.setCrossOrigin('anonymous');
function textura(url, rep, srgb = true, corFallback = '#5d7a3a') {
  const t = texLoader.load(url, undefined, undefined, () => {
    // Fallback procedural: rede fora degrada p/ ruido tingido, nunca preto.
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    if (!srgb) { x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, 128, 128); } // normal plano / rough neutro
    else { x.fillStyle = corFallback; x.fillRect(0, 0, 128, 128);
      let sd = 1234567; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 2 ** 32;
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${60+rnd()*70|0},${85+rnd()*80|0},${35+rnd()*45|0},.35)`;
        x.fillRect(rnd() * 128, rnd() * 128, 2, 2); } }
    t.image = c; t.needsUpdate = true;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Normal de agua procedural tileavel (senos de frequencia inteira): glint
// do sol sem asset novo e deterministico no smoke offline.
function texturaNormalAgua(rep) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), im = x.createImageData(N, N);
  const ondas = [[3,1,.9],[5,-2,.6],[-2,6,.5],[8,3,.35],[1,-9,.3]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let dx = 0, dy = 0;
    for (const [fx, fy, a] of ondas) { const f = (fx * i + fy * j) / N * Math.PI * 2;
      dx += Math.cos(f) * fx * a; dy += Math.cos(f) * fy * a; }
    const inv = 1 / Math.hypot(dx * 0.09, dy * 0.09, 1), k = (j * N + i) * 4;
    im.data[k] = (-dx * 0.09 * inv * 0.5 + 0.5) * 255;
    im.data[k+1] = (-dy * 0.09 * inv * 0.5 + 0.5) * 255;
    im.data[k+2] = inv * 255; im.data[k+3] = 255;
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  return t;
}
function texturaAlfaRadial() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.65, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const alfaRadial = texturaAlfaRadial();
const matContato = new THREE.MeshBasicMaterial({ color: 0x0a1408, transparent: true, opacity: 0.3,
  alphaMap: alfaRadial, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function contatosInstanciados(pontos, raio, yOff = 0.2) {
  if (!pontos.length) return null;
  const geo = new THREE.CircleGeometry(raio, 20); geo.rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(geo, matContato, pontos.length);
  const d = new THREE.Object3D();
  pontos.forEach(([x, z, esc = 1], i) => { d.position.set(x, altura(x, z) + yOff, z);
    d.scale.setScalar(esc); d.rotation.set(0, 0, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
  m.renderOrder = 1; scene.add(m); return m;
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
  h -= Math.min(1.6, Math.max(0, Math.hypot(x / 620, z / 430) - 1) * 40); // fundo abaixo do mar (-2,4)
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
const casasPos = [[150,-90]]; const casasReg=[]; const GALPAO=[150,-90]; const PRACA_PONTO=[0,16];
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
  // Splat macro por tintura de vertice (multiplica o mapa real): grama
  // seca/umida, caminho de terra na rota Y, margem molhada do rio, areia
  // da costa, praca quente, rocha em encosta. Detalhe fino vem do mapa.
  const n = terrenoGeo.attributes.normal, cores = new Float32Array(p.count * 3);
  const mistura = (c, alvo, t) => c.map((v, i) => v + (alvo[i] - v) * Math.min(1, Math.max(0, t)));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    const ruido = 0.5 + 0.5 * Math.sin(x * 0.021 + Math.sin(z * 0.017) * 3.1) * Math.cos(z * 0.019 - x * 0.008);
    let c = mistura([0.72, 0.86, 0.55], [1.08, 1.02, 0.68], ruido); // umido -> seco
    if (n.getY(i) < 0.82) c = mistura(c, [0.62, 0.58, 0.52], (0.82 - n.getY(i)) * 3.2); // rocha
    const dRio = distRio(x, z);
    if (dRio < 20) c = mistura(c, [0.42, 0.36, 0.26], (20 - dRio) / 20 * 0.85); // margem molhada
    if (y < -0.9) c = mistura(c, [1.18, 1.02, 0.72], Math.min(1, (-0.9 - y) / 1.6)); // areia/leito
    const dRota = distRota(x, z);
    if (dRota < 8) c = mistura(c, [1.22, 0.92, 0.58], (8 - dRota) / 8 * 0.9); // terra batida
    const dPraca = Math.hypot(x, z);
    if (dPraca < 30) c = mistura(c, [1.12, 0.98, 0.74], (30 - dPraca) / 30 * 0.8);
    if (!naFolha(x, z, 1.03)) c = mistura(c, [0.5, 0.55, 0.42], 0.75); // fundo sob o mar
    cores.set(c, i * 3);
  }
  terrenoGeo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
}
const terreno = new THREE.Mesh(terrenoGeo, new THREE.MeshStandardMaterial({
  map: textura(ASSETS.grama, 150), normalMap: textura(ASSETS.gramaNormal, 150, false),
  roughnessMap: textura(ASSETS.gramaRough, 150, false), roughness: 1, vertexColors: true, envMapIntensity: 0.25,
}));
terreno.receiveShadow = true;
scene.add(terreno);

const normalMar = texturaNormalAgua(220), normalRio = texturaNormalAgua(1);
const matMar = new THREE.MeshPhysicalMaterial({ color: 0x0f4c5c, roughness: 0.09, metalness: 0,
  normalMap: normalMar, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.5,
  transparent: true, opacity: 0.96, depthWrite: false });
const mar = new THREE.Mesh(new THREE.CircleGeometry(2600, 48), matMar);
mar.rotation.x = -Math.PI / 2; mar.position.y = -2.4; mar.renderOrder = 1;
scene.add(mar);
// Espuma da costa: anel eliptico fino sobre a linha da folha.
{
  const pts = [];
  for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 612, -2.28, Math.sin(a) * 424)); }
  const espumaCosta = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 1.1, 5, true),
    new THREE.MeshBasicMaterial({ color: 0xeaf6f2, transparent: true, opacity: 0.4, depthWrite: false }));
  espumaCosta.scale.y = 0.25; espumaCosta.renderOrder = 3; scene.add(espumaCosta);
}
// Rio como fita plana (nao tubo achatado) + margem molhada + espuma.
function fitaRio(largura, y, desloc = 0) {
  const pos = [], uv = [], idx = [];
  for (let x = -720, i = 0; x <= 720; x += 18) {
    if (!naFolha(x, rioZ(x), 1.0)) continue; // rio acaba na foz, nao sobre o mar
    const zc = rioZ(x) + desloc;
    pos.push(x, y, zc - largura / 2, x, y, zc + largura / 2);
    uv.push(x / 14, 0, x / 14, 1);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    i++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const matRio = new THREE.MeshPhysicalMaterial({ color: 0x14666b, roughness: 0.07, metalness: 0,
  normalMap: normalRio, normalScale: new THREE.Vector2(0.2, 0.2), envMapIntensity: 1.35,
  transparent: true, opacity: 0.96, depthWrite: false });
{
  const margem = new THREE.Mesh(fitaRio(21, -2.05),
    new THREE.MeshStandardMaterial({ color: 0x4a3a26, roughness: 0.55, envMapIntensity: 0.4 }));
  margem.receiveShadow = true; scene.add(margem);
  const rio = new THREE.Mesh(fitaRio(14, -1.78), matRio);
  rio.renderOrder = 2; scene.add(rio);
  const matEspuma = new THREE.MeshBasicMaterial({ color: 0xeaf6f2, transparent: true, opacity: 0.32,
    alphaMap: alfaRadial, depthWrite: false });
  for (const lado of [-6.4, 6.4]) {
    const espuma = new THREE.Mesh(fitaRio(1.7, -1.7, lado), matEspuma);
    espuma.renderOrder = 3; scene.add(espuma);
  }
  const sombraPonte = new THREE.Mesh(new THREE.PlaneGeometry(12, 18),
    new THREE.MeshBasicMaterial({ color: 0x06222a, transparent: true, opacity: 0.3, depthWrite: false }));
  sombraPonte.rotation.x = -Math.PI / 2; sombraPonte.position.set(3, -1.68, rioZ(0));
  sombraPonte.renderOrder = 3; scene.add(sombraPonte);
}
{
  const madeira = new THREE.MeshStandardMaterial({ map: textura(ASSETS.madeira, 3, true, '#7a5a38'), normalMap: textura(ASSETS.madeiraNormal, 3, false), roughness: 0.9, envMapIntensity: 0.35 });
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
const ruaMat = new THREE.MeshStandardMaterial({ map: textura(ASSETS.trilha, 9, true, '#8a7a4a'), normalMap: textura(ASSETS.trilhaNormal, 9, false), color: 0xd8c49a, roughness: 1, envMapIntensity: 0.25 });
for (const [x, z] of centros) {
  const quadra = new THREE.Mesh(new THREE.CylinderGeometry(R_HEX - 3.5, R_HEX - 3.5, 0.35, 6), ruaMat);
  quadra.position.set(x, altura(x, z) + 0.3, z); quadra.rotation.y = 0; // vertices nos cruzamentos, divisa uniforme
  quadra.receiveShadow = true; scene.add(quadra);
}
const rotaMat = new THREE.MeshStandardMaterial({ map: textura(ASSETS.lama, 2, true, '#8a6a42'), normalMap: textura(ASSETS.lamaNormal, 2, false), color: 0xd9b98a, roughness: 1, envMapIntensity: 0.25 });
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
{ // piso da praca: disco de trilha/pedra sobre o splat
  const piso = new THREE.Mesh(new THREE.CircleGeometry(28, 36),
    new THREE.MeshStandardMaterial({ map: textura(ASSETS.trilha, 12, true, '#9a8a5a'),
      normalMap: textura(ASSETS.trilhaNormal, 12, false), color: 0xe2d2a8, roughness: 1, envMapIntensity: 0.3 }));
  piso.rotation.x = -Math.PI / 2; piso.position.y = yPraca + 0.06;
  piso.receiveShadow = true; scene.add(piso);
}
const tanque = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2.2, 24),
  new THREE.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.8 }));
tanque.position.y = yPraca + 1.1; tanque.castShadow = tanque.receiveShadow = true; scene.add(tanque);
const aguaTanque = new THREE.Mesh(new THREE.CircleGeometry(8.2, 24), matRio);
aguaTanque.rotation.x = -Math.PI / 2; aguaTanque.position.y = yPraca + 2.25; scene.add(aguaTanque);

{
  const gy=altura(GALPAO[0],GALPAO[1])+0.45;
  const galpao=new THREE.Mesh(new THREE.BoxGeometry(18,7,12),new THREE.MeshStandardMaterial({color:0x8a6a42,roughness:.9}));
  galpao.position.set(GALPAO[0],gy+3.5,GALPAO[1]); galpao.castShadow=galpao.receiveShadow=true; scene.add(galpao);
  const gt=new THREE.Mesh(new THREE.ConeGeometry(11,3.5,4),new THREE.MeshStandardMaterial({color:0xa8542f,roughness:.9}));
  gt.position.set(GALPAO[0],gy+8.7,GALPAO[1]); gt.rotation.y=Math.PI/4; gt.scale.z=.72; gt.castShadow=true; scene.add(gt);
  for(const dx of [-13,13]){const silo=new THREE.Mesh(new THREE.CylinderGeometry(3,3,11,16),new THREE.MeshStandardMaterial({color:0xb8c4c4,roughness:.5,metalness:.35}));
  silo.position.set(GALPAO[0]+dx,gy+5.5,GALPAO[1]-4); silo.castShadow=true; scene.add(silo);}
}
// ---- H1 casa-varanda parametrica (construcoes-parametrica/, ordem 1) ----
// Modulo igual, pele diferente: pilotis, varanda na frente, telhado de
// duas aguas com beiral grande cobrindo a varanda, parede caiada de cor
// mineral, pano colorido na janela e placa da pessoa. Tabela de numeros
// nomeados; variacao por casa sorteada da tabela, sem asset. Cada casa
// funde as pecas em 2 malhas de cor por vertice (corpo + telhado, p/
// a epoca continuar levantando a casa), escala 1:1 em metros.
const H1 = { largura: [7, 9], profundidade: [5.6, 7], alturaParede: 2.7,
  pilotis: [0.8, 1.5], varanda: 1.8, beiral: 1.2, alturaTelhado: 2.0,
  chanceVarandaL: 0.3, chanceAnexo: 0.25 };
const H1_CORES = { // tinta mineral e cal de concha [PROPOSTA no catalogo]
  parede: [0xf2e8d5, 0xe8d9b0, 0xd9a066, 0x7fb3a3, 0xe0c084, 0xc96f4a, 0x9db8c9],
  telhado: [0xa8542f, 0xb8a06a, 0x5f7a6a, 0x8a4a34], // ceramica, palha, aluminio verde, ceramica escura
  pano: [0xc93a3a, 0xe0a51f, 0x3a6ac9, 0x7a3ac9, 0x2e9e6b],
  madeira: 0x7a5a38, madeiraEscura: 0x5a4028, basalto: 0x4c4a48, vidro: 0x2c4a55 };
const CONSTRUCOES = { casasH1: 0, varandaL: 0, anexos: 0 };
const matConstrucao = new THREE.MeshStandardMaterial({ vertexColors: true,
  roughness: 0.88, envMapIntensity: 0.4, side: THREE.DoubleSide });
// Funde pecas transformadas numa geometria so, cor por vertice.
function fundirPecas(pecas) {
  const pos = [], nor = [], cor = [], idx = []; let base = 0;
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const p of pecas) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
    m.makeRotationFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0));
    m.setPosition(p.x || 0, p.y || 0, p.z || 0); nm.getNormalMatrix(m);
    const pa = g.attributes.position, na = g.attributes.normal, c = new THREE.Color(p.cor);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      cor.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < pa.count; i++) idx.push(base + i);
    base += pa.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx); return g;
}
const caixaPeca = (pecas, w, h, d, cor, x, y, z, rx = 0, ry = 0, rz = 0) =>
  pecas.push({ geo: new THREE.BoxGeometry(w, h, d), cor, x, y, z, rx, ry, rz });
function casa(x, z, rot) { // H1 casa-varanda, frente = +z local
  const entre = ([a, b]) => a + rng() * (b - a);
  const escolhe = (lista) => lista[(rng() * lista.length) | 0];
  const w = entre(H1.largura), d = entre(H1.profundidade);
  const pil = entre(H1.pilotis), hp = H1.alturaParede, piso = pil + 0.18;
  const corParede = escolhe(H1_CORES.parede), corTelhado = escolhe(H1_CORES.telhado);
  const corPano = escolhe(H1_CORES.pano);
  const varandaL = rng() < H1.chanceVarandaL, anexo = rng() < H1.chanceAnexo;
  const corpoP = [], telhaP = [];
  // Pilotis de basalto e piso de madeira elevado (terreo livre p/ viver).
  for (const px of [-w / 2 + 0.5, 0, w / 2 - 0.5]) for (const pz of [-d / 2 + 0.5, d / 2 + H1.varanda - 0.4])
    caixaPeca(corpoP, 0.34, pil, 0.34, H1_CORES.basalto, px, pil / 2, pz);
  caixaPeca(corpoP, w + 0.3, 0.18, d + H1.varanda + 0.3, H1_CORES.madeira, 0, pil + 0.09, H1.varanda / 2);
  // Parede caiada, porta e janelas com pano da pessoa.
  caixaPeca(corpoP, w, hp, d, corParede, 0, piso + hp / 2, 0);
  const portaX = (rng() - 0.5) * w * 0.4;
  caixaPeca(corpoP, 0.95, 2.1, 0.1, H1_CORES.madeiraEscura, portaX, piso + 1.05, d / 2 + 0.05);
  caixaPeca(corpoP, 0.5, 0.35, 0.06, corPano, portaX + 0.85, piso + 1.9, d / 2 + 0.06); // placa
  for (const jx of [-w / 2 + 1.3, w / 2 - 1.3]) {
    if (Math.abs(jx - portaX) < 1.4) continue;
    caixaPeca(corpoP, 1.15, 1.25, 0.1, H1_CORES.vidro, jx, piso + 1.65, d / 2 + 0.05);
    caixaPeca(corpoP, 1.15, 0.55, 0.12, corPano, jx, piso + 1.95, d / 2 + 0.06); // pano na janela
  }
  for (const sx of [-1, 1]) // janela lateral
    caixaPeca(corpoP, 0.1, 1.1, 1.0, H1_CORES.vidro, sx * (w / 2 + 0.05), piso + 1.65, 0);
  // Varanda: postes na borda, guarda-corpo, banco e escada.
  const vz = d / 2 + H1.varanda - 0.25;
  for (const px of [-w / 2 + 0.35, w / 2 - 0.35])
    caixaPeca(corpoP, 0.18, hp + 0.55, 0.18, H1_CORES.madeiraEscura, px, piso + (hp + 0.55) / 2, vz);
  caixaPeca(corpoP, w - 0.5, 0.09, 0.09, H1_CORES.madeira, 0, piso + 0.95, vz);
  for (let i = 0; i < 7; i++) {
    const bx = -w / 2 + 0.7 + i * (w - 1.4) / 6;
    if (Math.abs(bx - portaX) < 0.8) continue; // vao da escada
    caixaPeca(corpoP, 0.07, 0.95, 0.07, H1_CORES.madeira, bx, piso + 0.48, vz);
  }
  caixaPeca(corpoP, 1.8, 0.09, 0.42, H1_CORES.madeira, -w / 2 + 1.4, piso + 0.45, d / 2 + 0.55); // banco
  for (let i = 0; i < 3; i++)
    caixaPeca(corpoP, 1.1, 0.12, 0.34, H1_CORES.madeira, portaX, piso - 0.25 - i * (pil / 3), vz + 0.35 + i * 0.32);
  if (varandaL) { // varanda vira a esquina: deck lateral + poste
    caixaPeca(corpoP, H1.varanda, 0.18, d * 0.7, H1_CORES.madeira, w / 2 + H1.varanda / 2, pil + 0.09, d * 0.1);
    caixaPeca(corpoP, 0.18, hp + 0.3, 0.18, H1_CORES.madeiraEscura, w / 2 + H1.varanda - 0.3, piso + (hp + 0.3) / 2, d * 0.4);
    CONSTRUCOES.varandaL++;
  }
  if (anexo) { // anexo de fogao/lenha encostado atras, telha de uma agua
    caixaPeca(corpoP, 2.2, 2.0, 1.8, corParede, -w / 2 + 1.4, 1.0, -d / 2 - 0.95);
    caixaPeca(telhaP, 2.7, 0.12, 2.3, corTelhado, -w / 2 + 1.4, 2.25, -d / 2 - 0.95, 0.32);
    caixaPeca(corpoP, 0.32, 1.1, 0.32, H1_CORES.basalto, -w / 2 + 0.8, 2.6, -d / 2 - 0.7); // chamine
    CONSTRUCOES.anexos++;
  }
  // Telhado de duas aguas: cumeeira no eixo x, agua da frente longa
  // cobrindo a varanda, beiral de 1,2 m dos lados e atras.
  const eave = piso + hp, ht = H1.alturaTelhado;
  const frenteZ = d / 2 + H1.varanda + 0.55, trasZ = -(d / 2 + H1.beiral);
  for (const [zEave, sinal] of [[frenteZ, 1], [trasZ, -1]]) {
    const corrida = Math.abs(zEave), comp = Math.hypot(corrida, ht);
    const ang = Math.atan2(ht, corrida);
    caixaPeca(telhaP, w + 2 * H1.beiral, 0.13, comp, corTelhado,
      0, eave + ht / 2, zEave / 2, sinal * ang);
  }
  caixaPeca(telhaP, w + 2 * H1.beiral, 0.16, 0.3, H1_CORES.madeiraEscura, 0, eave + ht + 0.05, 0); // cumeeira
  for (const sx of [-1, 1]) { // empena triangular na cor da parede
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      sx * w / 2, eave, -d / 2, sx * w / 2, eave, d / 2, sx * w / 2, eave + ht, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([sx, 0, 0, sx, 0, 0, sx, 0, 0], 3));
    telhaP.push({ geo: g, cor: corParede });
  }
  const g = new THREE.Group();
  const corpo = new THREE.Mesh(fundirPecas(corpoP), matConstrucao);
  corpo.castShadow = corpo.receiveShadow = true; g.add(corpo);
  const telhado = new THREE.Mesh(fundirPecas(telhaP), matConstrucao);
  telhado.castShadow = telhado.receiveShadow = true; g.add(telhado);
  g.position.set(x, altura(x, z) + 0.3, z); g.rotation.y = rot;
  scene.add(g); casasPos.push([x, z]); CONSTRUCOES.casasH1++;
  casasReg.push({g,corpo,telhado,h:eave,hash:((Math.sin(x*12.9898+z*78.233)*43758.5453)%1+1)%1});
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

contatosInstanciados(casasPos.map(([x, z]) => [x, z, 1.15]), 7.5, 0.62); // AO de contato: casa nao flutua
// ---- Vegetação em camadas fora de casa/rua/praça/rio/mar ----
const vegetacaoCortavel = []; // qualidade escala count, sem reamostrar
function camada(geo, mat, n, raioMin, raioMax, raioCasa, semente = 7, op = {}) {
  let s = semente * 2654435761 >>> 0;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const m = new THREE.InstancedMesh(geo, mat, n);
  const d = new THREE.Object3D(), cor = new THREE.Color(); let i = 0, guarda = 0;
  while (i < n && guarda++ < n * 40) {
    const a = rnd() * Math.PI * 2, r = raioMin + rnd() * (raioMax - raioMin);
    const x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85;
    if (!livreVegetacao(x, z, raioCasa)) continue;
    d.position.set(x, altura(x, z), z);
    d.rotation.set(0, rnd() * Math.PI * 2, 0);
    const esc = 0.75 + rnd() * 0.6; d.scale.set(esc, esc * (0.9 + rnd() * 0.4), esc);
    d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    if (op.cores) { const h = ((i * 2654435761) >>> 0) / 2 ** 32; // hash, nao rnd(): tronco/copa mesma semente nao podem divergir
      cor.set(op.cores[0]).lerp(new THREE.Color(op.cores[1]), h); m.setColorAt(i, cor); }
    if (op.coletar) op.coletar.push([x, z, esc]);
    i++;
  }
  m.count = i; m.castShadow = op.sombra !== false; m.receiveShadow = op.recebe !== false;
  m.computeBoundingSphere(); scene.add(m);
  vegetacaoCortavel.push({ mesh: m, total: i });
  return m;
}
function texturaFolha(tipo) { // cards procedurais: folha/grama sem asset
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); let sd = tipo === 'grama' ? 987654 : 24680;
  const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  x.clearRect(0, 0, 128, 128);
  if (tipo === 'grama') {
    for (let i = 0; i < 90; i++) { const bx = 8 + rnd() * 112;
      x.strokeStyle = `rgba(${45+rnd()*50|0},${105+rnd()*70|0},${35+rnd()*35|0},.95)`;
      x.lineWidth = 2.4; x.beginPath(); x.moveTo(bx, 128);
      x.quadraticCurveTo(bx + (rnd() - .5) * 18, 70, bx + (rnd() - .5) * 34, 12 + rnd() * 55); x.stroke(); }
  } else {
    for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 52;
      x.fillStyle = `rgba(${30+rnd()*45|0},${85+rnd()*75|0},${30+rnd()*35|0},.96)`;
      x.beginPath(); x.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.85,
        5 + rnd() * 9, 3 + rnd() * 6, rnd() * 3, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const geoTronco = new THREE.CylinderGeometry(0.2, 0.38, 5.4, 7); geoTronco.translate(0, 2.7, 0);
const geoCopa = new THREE.IcosahedronGeometry(3.5, 1); geoCopa.translate(0, 7.6, 0); geoCopa.scale(1, 0.82, 1);
const matTronco = new THREE.MeshStandardMaterial({ color: 0x5a4230, roughness: 1, envMapIntensity: 0.2 });
const matCopa = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true, envMapIntensity: 0.2 });
const pontosArvore = [];
camada(geoTronco, matTronco, 650, 215, 560, 10, 7, { coletar: pontosArvore });
camada(geoCopa, matCopa, 650, 215, 560, 10, 7, { cores: [0x245c2c, 0x5d8f35] });
// far canopy shell: copa larga achatada e dessaturada leva a mata ao
// horizonte sem desenhar arvore individual (estrategia StarKnightt).
const geoFar = new THREE.IcosahedronGeometry(5.2, 0); geoFar.translate(0, 6.2, 0); geoFar.scale(1.25, 0.55, 1.25);
camada(geoFar, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, envMapIntensity: 0.15 }),
  950, 250, 585, 8, 17, { sombra: false, recebe: false, cores: [0x2c5a3d, 0x6b8f57] });
const geoArbusto = new THREE.IcosahedronGeometry(1.5, 1); geoArbusto.translate(0, 1.15, 0);
camada(geoArbusto, matCopa, 2400, 55, 560, 9, 11, { sombra: false, cores: [0x2e6b34, 0x74a047] });
const geoTufo = new THREE.PlaneGeometry(1.15, 0.95); geoTufo.translate(0, 0.45, 0);
camada(geoTufo, new THREE.MeshStandardMaterial({ map: texturaFolha('grama'), alphaTest: 0.38,
  side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.15 }), 7500, 22, 560, 7, 13, { sombra: false });
// Juncos na margem do rio (fora da ponte): primeiro plano do frame heroi.
{
  const geoJunco = new THREE.PlaneGeometry(1.5, 1.7); geoJunco.translate(0, 0.8, 0);
  const juncos = new THREE.InstancedMesh(geoJunco, new THREE.MeshStandardMaterial({
    map: texturaFolha('grama'), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0xb9c98a }), 1300);
  const d = new THREE.Object3D(); let i = 0, guarda = 0, sd = 13579;
  const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  while (i < 1300 && guarda++ < 20000) {
    const x = -580 + rnd() * 1160; if (Math.abs(x) < 9) continue;
    const z = rioZ(x) + (rnd() < 0.5 ? -1 : 1) * (8.5 + rnd() * 5);
    if (!naFolha(x, z)) continue;
    d.position.set(x, altura(x, z) + 0.25, z); d.rotation.set(0, rnd() * 6.28, 0);
    d.scale.setScalar(0.8 + rnd() * 0.7); d.updateMatrix(); juncos.setMatrixAt(i++, d.matrix);
  }
  juncos.count = i; juncos.receiveShadow = true; scene.add(juncos);
  vegetacaoCortavel.push({ mesh: juncos, total: i });
}

// ---- Modelagem parametrica (metodo habilidade-modelagem-codigo/) ----
// Medida vira tabela de numeros, numero vira forma, sem asset novo:
// palmeiras inclinadas da orla, gramado de laminas e rochas com musgo.
// Escala 1:1 em metros, sem vento (decisao do autor), instanciado e
// cortavel por qualidade como o resto da vegetacao.
const PARAMETRICO = { palmeiras: 0, folhasPalmeira: 0, gramado: 0, rochas: 0,
  casasH1: CONSTRUCOES.casasH1, varandaL: CONSTRUCOES.varandaL, anexos: CONSTRUCOES.anexos };
const rndDe = (semente) => { let s = semente * 2654435761 >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32; };
// Palmeira: tronco curvo por fatias (altura, raio, inclinacao p/ o mar)
// e folha em fita arqueada que cai na ponta, dobra em V no meio.
const PALMEIRA = { altura: 9, inclinacao: 2.6, raioBase: 0.30, raioTopo: 0.16,
  aneis: 9, lados: 7, folhas: 11, folhaComprimento: 3.6, folhaLargura: 0.46 };
function geoTroncoPalmeira(P) {
  const pos = [], cor = [], idx = [];
  for (let i = 0; i <= P.aneis; i++) {
    const t = i / P.aneis, cx = P.inclinacao * t * t, cy = P.altura * t;
    const r = P.raioBase + (P.raioTopo - P.raioBase) * t;
    const anel = i % 2 ? 0.82 : 1; // anel do tronco: faixa escura alternada
    for (let j = 0; j < P.lados; j++) {
      const a = j / P.lados * Math.PI * 2;
      pos.push(cx + Math.cos(a) * r, cy, Math.sin(a) * r);
      cor.push(0.52 * anel, 0.42 * anel, 0.32 * anel);
    }
  }
  for (let i = 0; i < P.aneis; i++) for (let j = 0; j < P.lados; j++) {
    const a = i * P.lados + j, b = i * P.lados + (j + 1) % P.lados;
    idx.push(a, b, a + P.lados, b, b + P.lados, a + P.lados);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function geoFolhaPalmeira(P) {
  const seg = 7, pos = [], cor = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, x = P.folhaComprimento * t;
    const y = Math.sin(t * Math.PI * 0.72) * 0.85 - t * t * 1.35; // sobe e cai
    const w = P.folhaLargura * (1 - t * 0.92) * Math.sin(Math.min(1, t * 3) * Math.PI / 2);
    pos.push(x, y - w * 0.35, -w, x, y, 0, x, y - w * 0.35, w); // dobra em V
    const claro = 0.75 + t * 0.45;
    for (let k = 0; k < 3; k++) cor.push(0.16 * claro, 0.42 * claro, 0.18 * claro);
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < 2; k++) {
    const a = i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
{
  const rnd = rndDe(29), palmas = [];
  let guarda = 0;
  while (palmas.length < 96 && guarda++ < 6000) {
    const a = rnd() * Math.PI * 2, f = 0.895 + rnd() * 0.05; // faixa da orla
    const x = Math.cos(a) * 620 * f, z = Math.sin(a) * 430 * f, y = altura(x, z);
    if (y < -0.4 || y > 2.2 || distRio(x, z) < 20 || distRota(x, z) < 22) continue;
    if (palmas.some(([px, pz]) => Math.hypot(x - px, z - pz) < 10)) continue;
    palmas.push([x, z, a + (rnd() - 0.5) * 0.7, 0.8 + rnd() * 0.45]); // inclinada p/ o mar
  }
  const matPalma = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1,
    side: THREE.DoubleSide, envMapIntensity: 0.2 });
  const troncos = new THREE.InstancedMesh(geoTroncoPalmeira(PALMEIRA), matPalma, palmas.length);
  const folhas = new THREE.InstancedMesh(geoFolhaPalmeira(PALMEIRA), matPalma,
    palmas.length * PALMEIRA.folhas);
  const cocos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b7a2e, roughness: 0.9 }), palmas.length * 3);
  const d = new THREE.Object3D(), cor = new THREE.Color();
  palmas.forEach(([x, z, rumo, esc], i) => {
    const y = altura(x, z) - 0.15;
    d.position.set(x, y, z); d.rotation.set(0, -rumo, 0); d.scale.setScalar(esc);
    d.updateMatrix(); troncos.setMatrixAt(i, d.matrix);
    const topoX = x + Math.cos(rumo) * PALMEIRA.inclinacao * esc;
    const topoZ = z + Math.sin(rumo) * PALMEIRA.inclinacao * esc;
    const topoY = y + PALMEIRA.altura * esc;
    for (let k = 0; k < PALMEIRA.folhas; k++) {
      const az = k / PALMEIRA.folhas * Math.PI * 2 + (i % 7) * 0.31;
      d.position.set(topoX, topoY, topoZ);
      d.rotation.set(0, -az, -0.12 + (k % 3) * 0.16, 'YZX');
      d.scale.setScalar(esc * (0.85 + (k % 4) * 0.11)); d.updateMatrix();
      const fi = i * PALMEIRA.folhas + k;
      folhas.setMatrixAt(fi, d.matrix);
      cor.setHSL(0.31 + (k % 5) * 0.012, 0.55, 0.5 + (k % 3) * 0.07);
      folhas.setColorAt(fi, cor);
    }
    for (let k = 0; k < 3; k++) {
      d.position.set(topoX + Math.cos(k * 2.1 + i) * 0.3, topoY - 0.32,
        topoZ + Math.sin(k * 2.1 + i) * 0.3);
      d.rotation.set(0, 0, 0); d.scale.setScalar(esc); d.updateMatrix();
      cocos.setMatrixAt(i * 3 + k, d.matrix);
    }
  });
  for (const m of [troncos, folhas, cocos]) {
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
    vegetacaoCortavel.push({ mesh: m, total: m.count });
  }
  PARAMETRICO.palmeiras = palmas.length;
  PARAMETRICO.folhasPalmeira = palmas.length * PALMEIRA.folhas;
  contatosInstanciados(palmas.map(([x, z]) => [x, z, 1]), 3.4);
}
// Gramado: tufo de laminas (tabela: laminas, altura, largura, curva),
// cor escura na base e clara na ponta, como a grama do video de referencia.
const GRAMADO = { laminas: 7, altura: 0.58, largura: 0.055, curva: 0.22, tufos: 7000 };
function geoTufoLaminas(G) {
  const seg = 3, pos = [], cor = [], idx = []; let base = 0;
  for (let b = 0; b < G.laminas; b++) {
    const az = b / G.laminas * Math.PI * 2 + b * 0.7;
    const dx = Math.cos(az), dz = Math.sin(az), px = -dz, pz = dx;
    const alt = G.altura * (0.75 + (b % 3) * 0.18), afast = 0.09 + (b % 2) * 0.07;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, w = G.largura * (1 - t * 0.85);
      const cx = dx * (afast + G.curva * t * t), cz = dz * (afast + G.curva * t * t);
      pos.push(cx - px * w, alt * t, cz - pz * w, cx + px * w, alt * t, cz + pz * w);
      const claro = 0.45 + t * 0.75; // base na sombra, ponta no sol de 17h
      cor.push(0.13 * claro, 0.34 * claro, 0.12 * claro, 0.13 * claro, 0.34 * claro, 0.12 * claro);
    }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    base += (seg + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
{
  const rnd = rndDe(31);
  const gramado = new THREE.InstancedMesh(geoTufoLaminas(GRAMADO),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1,
      side: THREE.DoubleSide, envMapIntensity: 0.15 }), GRAMADO.tufos);
  const d = new THREE.Object3D(), cor = new THREE.Color();
  let i = 0, guarda = 0;
  while (i < GRAMADO.tufos && guarda++ < GRAMADO.tufos * 30) {
    const a = rnd() * Math.PI * 2, r = 18 + Math.pow(rnd(), 1.7) * 540; // denso perto, ralo longe
    const x = Math.cos(a) * r * 1.18, z = Math.sin(a) * r * 0.82;
    if (!naFolha(x, z) || altura(x, z) < -1.2 || distRio(x, z) < 10 || distRota(x, z) < 3.4
      || Math.hypot(x, z) < 30 || casasPos.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 7)) continue;
    d.position.set(x, altura(x, z) + 0.42, z);
    d.rotation.set(0, rnd() * Math.PI * 2, 0);
    d.scale.setScalar(0.75 + rnd() * 0.8); d.updateMatrix();
    gramado.setMatrixAt(i, d.matrix);
    cor.setHSL(0.27 + rnd() * 0.06, 0.5, 0.55 + rnd() * 0.2); gramado.setColorAt(i, cor);
    i++;
  }
  gramado.count = i; gramado.receiveShadow = true; gramado.computeBoundingSphere();
  scene.add(gramado); vegetacaoCortavel.push({ mesh: gramado, total: i });
  PARAMETRICO.gramado = i;
}
// Rochas organicas: icosaedro deslocado por ruido da direcao (mesma
// direcao, mesmo deslocamento: nao racha), achatada, musgo no topo e
// faixa molhada escura embaixo. Costa, margem do rio e campo.
const ROCHA = { detalhe: 1, rugosidade: 0.34, achatamento: 0.68, variantes: 3, total: 420 };
function geoRocha(variante) {
  const g = new THREE.IcosahedronGeometry(1, ROCHA.detalhe);
  const p = g.attributes.position, cor = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    const ruido = Math.sin(v.x * 5.1 + variante * 7.3) * Math.cos(v.y * 4.3 - variante * 3.1)
      + Math.sin(v.z * 6.2 + v.x * 3.7 + variante) * 0.6;
    const r = 1 + ruido * ROCHA.rugosidade * 0.5;
    p.setXYZ(i, v.x * r, v.y * r * ROCHA.achatamento, v.z * r);
    const musgo = Math.min(1, Math.max(0, (v.y - 0.25) * 1.8)) * (0.55 + 0.45 * Math.sin(v.x * 9 + variante));
    const molhado = v.y < -0.35 ? 0.55 : 1;
    cor.set([ (0.46 + (1 - musgo) * 0.08) * molhado + musgo * -0.22,
              (0.44) * molhado + musgo * 0.14,
              (0.40) * molhado + musgo * -0.2 ], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  g.computeVertexNormals(); return g;
}
{
  const rnd = rndDe(37), porVariante = [[], [], []];
  let guarda = 0, postas = 0;
  while (postas < ROCHA.total && guarda++ < ROCHA.total * 40) {
    const sorteio = rnd(); let x, z, esc;
    if (sorteio < 0.55) { // costa: pedra grande na linha da agua
      const a = rnd() * Math.PI * 2, f = 0.93 + rnd() * 0.055;
      x = Math.cos(a) * 620 * f; z = Math.sin(a) * 430 * f; esc = 1 + rnd() * 2.4;
      if (distRio(x, z) < 14) continue;
    } else if (sorteio < 0.85) { // margem do rio, fora da agua e da ponte
      x = -580 + rnd() * 1160; if (Math.abs(x) < 10) continue;
      z = rioZ(x) + (rnd() < 0.5 ? -1 : 1) * (9.5 + rnd() * 6.5); esc = 0.5 + rnd() * 1.3;
      if (!naFolha(x, z)) continue;
    } else { // campo, so em zona livre
      const a = rnd() * Math.PI * 2, r = 70 + rnd() * 430;
      x = Math.cos(a) * r * 1.18; z = Math.sin(a) * r * 0.82; esc = 0.6 + rnd() * 1.4;
      if (!livreVegetacao(x, z, 9)) continue;
    }
    if (altura(x, z) < -2.3) continue;
    porVariante[postas % ROCHA.variantes].push([x, z, esc, rnd() * Math.PI * 2]);
    postas++;
  }
  const matRocha = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95,
    flatShading: true, envMapIntensity: 0.25 });
  const d = new THREE.Object3D(), contatos = [];
  porVariante.forEach((lista, variante) => {
    const m = new THREE.InstancedMesh(geoRocha(variante), matRocha, lista.length);
    lista.forEach(([x, z, esc, rot], i) => {
      d.position.set(x, altura(x, z) + esc * 0.18, z);
      d.rotation.set(0, rot, 0); d.scale.set(esc, esc * (0.8 + (i % 3) * 0.18), esc);
      d.updateMatrix(); m.setMatrixAt(i, d.matrix);
      if (esc > 1.6) contatos.push([x, z, esc * 0.55]);
    });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
    vegetacaoCortavel.push({ mesh: m, total: lista.length });
  });
  PARAMETRICO.rochas = postas;
  contatosInstanciados(contatos, 3.2);
}

// Arvores deterministicas: moldura do frame heroi, rua e anel da praca.
const arvoresHeroi = [[-13, 178, 1.25], [14, 183, 1.15], [-9, 150, 1], [10, 126, 0.95],
  [-11, 96, 1.05], [11, 70, 0.9], [-24, 22, 1], [25, 18, 1], [-20, -24, 0.95], [21, -26, 1]];
for (const [x, z, esc] of arvoresHeroi) {
  for (const [geo, mat] of [[geoTronco, matTronco], [geoCopa, new THREE.MeshStandardMaterial({
      color: 0x356f31, roughness: 0.95, flatShading: true, envMapIntensity: 0.2 })]]) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, altura(x, z) + 0.45, z);
    m.scale.setScalar(esc); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  pontosArvore.push([x, z, esc]);
}
contatosInstanciados(pontosArvore, 4.6);

// Anthurium CC0: o glTF referencia textures/*.jpg e *.bin relativos, mas
// no Poly Haven os irmaos vivem em Models/jpg/1k/... e Models/gltf/8k/...
// (404 confirmado no log do Actions). setURLModifier mapeia os tres.
const gerenciadorPlanta = new THREE.LoadingManager();
gerenciadorPlanta.setURLModifier((url) => {
  const tex = url.match(/textures\/(anthurium_botany_01_\w+_1k\.jpg)$/);
  if (tex) return PH + 'Models/jpg/1k/anthurium_botany_01/' + tex[1];
  if (url.endsWith('anthurium_botany_01.bin'))
    return PH + 'Models/gltf/8k/anthurium_botany_01/anthurium_botany_01.bin';
  return url;
});
new GLTFLoader(gerenciadorPlanta).load(ASSETS.planta, (gltf) => {
  let postas = 0, guarda = 0;
  while (postas < 14 && guarda++ < 400) {
    const a = rng() * Math.PI * 2, r = 34 + rng() * 85;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85;
    if (!livreVegetacao(x, z, 9)) continue;
    const p = gltf.scene.clone();
    p.position.set(x, altura(x, z) + 0.5, z);
    p.scale.setScalar(1.05 + rng() * 0.45); p.rotation.y = rng() * Math.PI * 2;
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
  fardo.position.set(0, 1.15, -0.48); fardo.castShadow = true; fardo.visible=false; avatar.add(fardo); avatar.userData.fardo=fardo;
}
scene.add(avatar);

let solDir = new THREE.Vector3(-0.3, 0.8, -0.5), centroSombra = new THREE.Vector3(0, 0, 120), extensaoSombra = 170;
function seguirSombra(centro, extensao) {
  const snap = 4, cx = Math.round(centro.x / snap) * snap, cz = Math.round(centro.z / snap) * snap;
  if (Math.abs(cx - centroSombra.x) < 1 && Math.abs(cz - centroSombra.z) < 1
      && Math.abs(extensao - extensaoSombra) < 4) return;
  centroSombra.set(cx, 0, cz); extensaoSombra = extensao;
  Object.assign(sun.shadow.camera, { left: -extensao, right: extensao, top: extensao, bottom: -extensao });
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.copy(centroSombra);
  sun.position.copy(centroSombra).addScaledVector(solDir, 460);
}
// ---- Luz diurna fixa 17:00, câmera (a pé/terceira/órbita), vistas 1-8 ----
const HORA_FIXA = 17;
const jogador = new THREE.Vector3(0, 0, 190);
let yaw = Math.PI, pitch = -0.04, modo = 'pe', vistaNome = 'entrada de Kuralis', vistaAtiva = 0;
let flash=false, flashCarga=0, epoca=1, construindo=false;
let carregando=false, entregas=+(localStorage.getItem('talaroa:entrega:v1')||0);
let qualidade=['baixo','medio','alto'].includes(params.get('qualidade'))?params.get('qualidade'):'alto', distTerceira=7.5, zoomMapa=1; const NIVEIS_ZOOM=[1,1.7,2.8,4.5];
const orbita = { alvo: new THREE.Vector3(0, 4, 0), raio: 320 };
function alvoAtual(){return carregando?GALPAO:PRACA_PONTO;}
function atualizarHud() {
  hudText.textContent = vistaNome + ' — ' + (modo==='pe'?'a pé em Kuralis':modo==='terceira'?'avatar com fardo':'câmera livre');
  const [ax,az]=alvoAtual(), d=Math.round(Math.hypot(jogador.x-ax,jogador.z-az));
  objetivoEl.textContent = carregando
    ? `◆ Fardo do Estado (36 kg nas costas) · galpão da fibra a ${d} m · entregas ${entregas}`
    : `◆ A pé em Kuralis · ponto do Estado na praça a ${d} m`;
  $('jogoObjetivo').textContent = carregando?'Galpão da fibra':'Praça de Kuralis';
  $('jogoDist').textContent = (carregando?'galpão':'praça')+' a '+d+' m · 17:00';
  $('flashBtn').setAttribute('aria-pressed',flash);
  $('avatarBtn').setAttribute('aria-pressed',modo!=='pe');
  document.querySelectorAll('#sites button').forEach((b,i)=>b.setAttribute('aria-pressed',i+1===vistaAtiva));
  document.querySelectorAll('#qualidade button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.q===qualidade));
}
function aplicarLuz17() {
  // Visual diurno fixo 17:00 (hemisfério sul): sol baixo a WNW, sombra
  // longa do sol fica, glint no rio/mar. Sem ciclo, lua ou luz noturna.
  const frac = (HORA_FIXA - 6) / 12, alt = Math.sin(frac * Math.PI);
  const az = (90 - (HORA_FIXA - 6) * 15) * Math.PI / 180, elev = alt * 1.08;
  const dia = Math.min(1, Math.max(0, (alt + 0.05) / 0.4));
  solDir.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), -Math.cos(elev) * Math.cos(az)).normalize();
  sun.intensity = 3.6 * Math.min(1, alt / 0.25);
  sun.color.setHSL(0.09, 0.72 - dia * 0.35, 0.58 + dia * 0.24);
  sun.target.position.copy(centroSombra);
  sun.position.copy(centroSombra).addScaledVector(solDir, 460);
  hemi.intensity = 0.05 + dia * 0.16;
  scene.fog.color.setHSL(0.54, 0.3, 0.05 + dia * 0.72);
  scene.environmentIntensity = 0.05 + dia * 0.3;
  scene.backgroundIntensity = 0.08 + dia * 0.82;
  renderer.toneMappingExposure = 1.12 - dia * 0.06;
  matContato.opacity = 0.1 + dia * 0.13;
  atualizarHud();
}
const VISTAS = {
  1: ['praça do favo', () => { modo = 'pe'; jogador.set(0, 0, 34); yaw = Math.PI; pitch = -0.02; }],
  2: ['rota Y e ponte', () => { modo = 'pe'; jogador.set(0, 0, 168); yaw = Math.PI; pitch = -0.05; }],
  3: ['favo de cima', () => { modo = 'orbita'; orbita.alvo.set(0, 4, 0); orbita.raio = 330; yaw = 0.6; pitch = 0.85; }],
  4: ['rio e ponte', () => { modo = 'pe'; jogador.set(-46, 0, 152); yaw = Math.PI * 0.78; pitch = -0.08; }],
  5: ['agro hexagonal', () => { modo = 'orbita'; orbita.alvo.set(150, 4, -60); orbita.raio = 220; yaw = -0.8; pitch = 0.6; }],
  6: ['ponta da folha', () => { modo = 'orbita'; orbita.alvo.set(430, 6, 40); orbita.raio = 300; yaw = 1.8; pitch = 0.5; }],
  7: ['praça do favo de dia', () => { modo = 'terceira'; jogador.set(0, 0, 52); yaw = Math.PI; pitch = -0.06; }],
  8: ['folha inteira', () => { modo = 'orbita'; orbita.alvo.set(0, 0, 0); orbita.raio = 880; yaw = 0.35; pitch = 0.72; }],
};
function irVista(n) { const v = VISTAS[n]; if (v) { vistaNome = v[0]; vistaAtiva=n; v[1](); atualizarHud(); } }

const teclas = new Set();
function aplicarEpoca(){
  for(const c of casasReg){
    const t=Math.min(1,Math.max(0,(epoca-c.hash*0.55)/0.45));
    c.corpo.scale.y=Math.max(0.02,t); c.corpo.position.y=0; // origem no chao, pilotis sobem juntos
    c.telhado.visible=t>0.55; c.telhado.scale.y=Math.max(0.02,t); c.telhado.position.y=0; // beiral acompanha o topo do corpo
    c.g.visible=t>0.01;
  }
}
const eraNome=()=>epoca<0.3?'palafita':epoca<0.6?'madeira':epoca<0.85?'alvenaria hexagonal':'era Tupã';
function pegarEntregar(){
  if(modo==='orbita'){ modo='terceira'; atualizarHud(); return; }
  const [ax,az]=alvoAtual();
  if(Math.hypot(jogador.x-ax,jogador.z-az)>(carregando?14:9)){ atualizarHud(); return; }
  carregando=!carregando;
  if(!carregando){ entregas++; localStorage.setItem('talaroa:entrega:v1',entregas); }
  avatar.userData.fardo.visible=carregando;
  atualizarHud();
}
function alternarMapa(abrir){
  const f=$('mapaFundo'), quer=abrir??!f.classList.contains('aberto');
  f.classList.toggle('aberto',quer);
  if(quer) desenharMinimapa($('mapaGrande'));
}
addEventListener('keydown', (e) => {
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  const k = e.key.toLowerCase(); teclas.add(k);
  if(k===','||k==='.'){ epoca=Math.min(1,Math.max(0,epoca+(k==='.'?0.05:-0.05))); construindo=false;
    aplicarEpoca(); hudText.textContent='época '+Math.round(epoca*100)+'% · '+eraNome(); return; }
  if(e.repeat) return;
  if (k >= '1' && k <= '8') irVista(+k);
  else if (k === '0') irVista(8);
  else if (k === 'p') { modo = modo === 'pe' ? 'terceira' : 'pe'; atualizarHud(); }
  else if (k === 'o') { modo = modo === 'orbita' ? 'pe' : 'orbita'; atualizarHud(); }
  else if (k === 'g') { modo = modo === 'orbita' ? 'terceira' : 'orbita'; atualizarHud(); }
  else if (k === 'f') { flash=!flash; atualizarHud(); }
  else if (k === 't') { epoca=0; construindo=true; aplicarEpoca(); hudText.textContent='construindo Kuralis…'; }
  else if (k === 'v') alternarMapa();
  else if (k === 'escape') alternarMapa(false);
  else if (k === 'enter') pegarEntregar();
  else if (k === 'h') document.body.classList.toggle('sem-hud');
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => { teclas.clear(); olharId = null; soltarJoystick(); });
// Arrastar olha (mouse ou dedo). Cada ponteiro tem dono: o dedo do
// joystick nao gira a camera e o dedo que olha nao move o avatar.
let olharId = null, px = 0, py = 0;
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') { tocou = true; atualizarControlesMoveis(); }
  if (e.target !== renderer.domElement || olharId !== null) return;
  olharId = e.pointerId; px = e.clientX; py = e.clientY;
});
const fimOlhar = (e) => { if (e.pointerId === olharId) olharId = null; };
addEventListener('pointerup', fimOlhar);
addEventListener('pointercancel', fimOlhar);
addEventListener('pointermove', (e) => {
  if (e.pointerId !== olharId) return;
  yaw -= (e.clientX - px) * 0.0035;
  pitch = Math.max(-1.25, Math.min(1.35, pitch - (e.clientY - py) * 0.0035));
  px = e.clientX; py = e.clientY;
});
// ---- Celular no Baixo: joystick analogico (so qualidade baixo) ----
// PC nao muda: sem toque/ponteiro grosso o joystick nem aparece, e
// WASD/mouse seguem como sempre em qualquer qualidade.
let tocou = false, joyX = 0, joyY = 0, joyId = null;
const ponteiroGrosso = () => matchMedia('(pointer: coarse)').matches;
function atualizarControlesMoveis() {
  const ativo = qualidade === 'baixo' && (ponteiroGrosso() || tocou);
  document.body.classList.toggle('movel-baixo', ativo);
  if (!ativo) soltarJoystick();
}
function soltarJoystick() {
  joyX = 0; joyY = 0; joyId = null;
  const knob = $('joyKnob'); if (knob) knob.style.transform = 'translate(-50%,-50%)';
}
function moverJoystick(e) {
  const r = $('joystick').getBoundingClientRect(), raio = r.width / 2;
  let dx = (e.clientX - (r.left + raio)) / raio, dy = (e.clientY - (r.top + raio)) / raio;
  const mag = Math.hypot(dx, dy);
  if (mag > 1) { dx /= mag; dy /= mag; }
  const zonaMorta = 0.12, m = Math.min(1, mag);
  const escala = m <= zonaMorta ? 0 : (m - zonaMorta) / (1 - zonaMorta);
  joyX = m > 0 ? dx / (mag || 1) * escala : 0;
  joyY = m > 0 ? dy / (mag || 1) * escala : 0;
  $('joyKnob').style.transform =
    `translate(calc(-50% + ${dx * 36}px), calc(-50% + ${dy * 36}px))`;
}
$('joystick').addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  if (joyId !== null) return;
  joyId = e.pointerId; tocou = true;
  $('joystick').setPointerCapture(e.pointerId);
  moverJoystick(e);
});
$('joystick').addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyId) return;
  e.preventDefault(); moverJoystick(e);
});
const fimJoystick = (e) => { if (e.pointerId === joyId) soltarJoystick(); };
$('joystick').addEventListener('pointerup', fimJoystick);
$('joystick').addEventListener('pointercancel', fimJoystick);
addEventListener('wheel', (e) => {
  if (modo === 'orbita') orbita.raio = Math.min(1200, Math.max(18, orbita.raio * (1 + e.deltaY * 0.001)));
  else jogador.add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(e.deltaY * -0.02));
}, { passive: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---- Minimapa legado: moldura, zoom +/-, escala, norte, planta favo ----
function desenharMinimapa(canvas=$('minimapa')) {
  const ctx=canvas.getContext('2d'), W=canvas.width, H=canvas.height;
  const escalaBase=Math.min(W,H)/1420, u=escalaBase*zoomMapa;
  const jx=modo==='orbita'?orbita.alvo.x:jogador.x, jz=modo==='orbita'?orbita.alvo.z:jogador.z;
  const cx=zoomMapa>1?Math.max(-620+W/2/u,Math.min(620-W/2/u,jx)):0;
  const cz=zoomMapa>1?Math.max(-500+H/2/u,Math.min(500-H/2/u,jz)):0;
  const sx=(x)=>W/2+(x-cx)*u, sz=(z)=>H/2+(z-cz)*u;
  ctx.clearRect(0,0,W,H); ctx.fillStyle='#14405c'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#4a7d3a'; ctx.strokeStyle='#f3e6c4'; ctx.lineWidth=Math.max(1,W/180);
  ctx.beginPath(); ctx.ellipse(sx(0),sz(0),620*u,430*u,0,0,7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle='#7fd4d9'; ctx.lineWidth=Math.max(2,9*u); ctx.beginPath();
  for(let x=-620;x<=620;x+=30){const X=sx(x),Y=sz(rioZ(x)); x===-620?ctx.moveTo(X,Y):ctx.lineTo(X,Y);}
  ctx.stroke();
  ctx.strokeStyle='rgba(255,232,180,.65)'; ctx.lineWidth=1;
  for(const [x,z] of centros){ ctx.beginPath();
    for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/6,X=sx(x+Math.cos(a)*R_HEX),Y=sz(z+Math.sin(a)*R_HEX); i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);}
    ctx.closePath(); ctx.stroke(); }
  ctx.strokeStyle='rgba(217,179,106,.9)'; ctx.lineWidth=Math.max(1.5,W/120);
  for(const [x1,z1,x2,z2] of ROTA_Y){ctx.beginPath();ctx.moveTo(sx(x1),sz(z1));ctx.lineTo(sx(x2),sz(z2));ctx.stroke();}
  ctx.fillStyle='#ffd98a'; ctx.font=`bold ${Math.max(10,W/16)}px Georgia`;
  ctx.fillText('★ Praça',sx(0)+4,sz(0)-4);
  ctx.fillText('▦ Galpão',sx(GALPAO[0])+4,sz(GALPAO[1])-4);
  ctx.fillText('N',W-16,16);
  const metros=[256,128,64,32].find(m=>m*u<W*0.38)||32;
  ctx.strokeStyle='#f3e6c4'; ctx.lineWidth=2; ctx.beginPath();
  ctx.moveTo(10,H-12); ctx.lineTo(10+metros*u,H-12); ctx.stroke();
  ctx.fillStyle='#f3e6c4'; ctx.font=`${Math.max(9,W/20)}px Georgia`;
  ctx.fillText(metros+' m',10,H-16);
  ctx.fillText('praça a '+Math.round(Math.hypot(jogador.x,jogador.z))+' m',10,16);
  ctx.save(); ctx.translate(sx(jx),sz(jz)); ctx.rotate(Math.atan2(Math.sin(yaw),-Math.cos(yaw)));
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(4.5,5); ctx.lineTo(-4.5,5); ctx.closePath(); ctx.fill(); ctx.restore();
}
function passoZoom(dir){
  const i=NIVEIS_ZOOM.indexOf(zoomMapa);
  zoomMapa=NIVEIS_ZOOM[Math.min(NIVEIS_ZOOM.length-1,Math.max(0,i+dir))];
  desenharMinimapa(); if($('mapaFundo').classList.contains('aberto')) desenharMinimapa($('mapaGrande'));
}
// ---- Botoes legados: qualidade, vistas, laterais ----
const ICONES=['M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6','M12 21v-7M12 14L5 5M12 14l7-9',
 'M12 3l8 5v8l-8 5-8-5V8zM12 8l4 2.5v5L12 18l-4-2.5v-5z','M2 16c3-3 5 3 8 0s5 3 8 0l4 0M2 21c3-3 5 3 8 0s5 3 8 0l4 0M12 3v10M7 8h10',
 'M12 3l8 5v8l-8 5-8-5V8zM12 21v-8M12 13c-3 0-5-2-5-5 3 0 5 2 5 5zm0 0c3 0 5-2 5-5-3 0-5 2-5 5z',
 'M2 20l7-12 4 6 3-4 6 10z','M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M19.5 4.5l-2 2M6.5 17.5l-2 2',
 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18'];
for(let i=1;i<=8;i++){
  const b=document.createElement('button'); b.type='button'; b.className='placa';
  b.title=i+' · '+VISTAS[i][0]+(i===8?' (0)':''); b.setAttribute('aria-label',b.title); b.setAttribute('aria-pressed','false');
  b.innerHTML=`<svg viewBox="0 0 24 24"><path d="${ICONES[i-1]}"/></svg><span class="num">${i}</span>`;
  b.addEventListener('pointerdown',e=>e.stopPropagation());
  b.addEventListener('click',()=>{irVista(i); b.blur();});
  $('sites').append(b);
}
const QUAL={baixo:{dpr:1,sombra:1024},medio:{dpr:1.5,sombra:2048},alto:{dpr:2,sombra:4096}};
function aplicarQualidade(q){
  qualidade=q; const cfg=QUAL[q];
  renderer.setPixelRatio(Math.min(devicePixelRatio,cfg.dpr)); renderer.setSize(innerWidth,innerHeight);
  if(sun.shadow.mapSize.x!==cfg.sombra){ sun.shadow.mapSize.set(cfg.sombra,cfg.sombra);
    if(sun.shadow.map){sun.shadow.map.dispose(); sun.shadow.map=null;} }
  const fatorVeg = { baixo: 0.35, medio: 0.65, alto: 1 }[q];
  for (const v of vegetacaoCortavel) v.mesh.count = Math.max(1, Math.round(v.total * fatorVeg));
  $('qAviso').textContent=' · '+q; atualizarHud(); atualizarControlesMoveis();
}
for(const [q,rotulo] of [['baixo','Baixo'],['medio','Médio'],['alto','Alto']]){
  const b=document.createElement('button'); b.type='button'; b.dataset.q=q; b.textContent=rotulo;
  b.setAttribute('aria-pressed',q===qualidade);
  b.addEventListener('pointerdown',e=>e.stopPropagation());
  b.addEventListener('click',()=>{aplicarQualidade(q); b.blur();});
  $('qualidade').append(b);
}
const ligar=(id,fn)=>{const el=$(id); el.addEventListener('pointerdown',e=>e.stopPropagation());
  el.addEventListener('click',()=>{fn(); el.blur();});};
ligar('flashBtn',()=>{flash=!flash; atualizarHud();});
ligar('avatarBtn',()=>{modo=modo==='orbita'?'terceira':'orbita'; atualizarHud();});
ligar('acao',pegarEntregar);
ligar('zoomMais',()=>passoZoom(1)); ligar('zoomMenos',()=>passoZoom(-1));
ligar('mapaX',()=>alternarMapa(false));
$('minimapa').addEventListener('pointerdown',e=>e.stopPropagation());
$('minimapa').addEventListener('click',()=>alternarMapa(true));

aplicarQualidade(qualidade);
aplicarLuz17();
window.__motor2={backend:renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2',qualidade,parametrico:PARAMETRICO};
let antes = performance.now(), mapaTimer = 0, frames=0, fpsTimer=performance.now();
renderer.setAnimationLoop(() => {
  const agora = performance.now(), dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
  const frente = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const lado = new THREE.Vector3(frente.z, 0, -frente.x);
  const joyMag = Math.hypot(joyX, joyY);
  const andando=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>teclas.has(k)) || joyMag > 0;
  flashCarga=Math.min(1,Math.max(0,flashCarga+((flash&&andando)?dt/2:-dt/0.45)));
  if(construindo){ epoca=Math.min(1,epoca+dt/10); aplicarEpoca();
    if(epoca>=1){construindo=false; hudText.textContent='Kuralis construída · '+eraNome();} }
  const multFlash=1+flashCarga*4, multCarga=carregando?0.75:1;
  const v = (teclas.has('shift') ? 30 : 9) * dt * (modo === 'orbita' ? 4 : 1) * multFlash * multCarga;
  const alvo = modo === 'orbita' ? orbita.alvo : jogador;
  const diag = (teclas.has('w') || teclas.has('s')) && (teclas.has('a') || teclas.has('d')) ? Math.SQRT1_2 : 1;
  if (teclas.has('w') || teclas.has('arrowup')) alvo.addScaledVector(frente, v * diag);
  if (teclas.has('s') || teclas.has('arrowdown')) alvo.addScaledVector(frente, -v * diag);
  if (teclas.has('a') || teclas.has('arrowleft')) alvo.addScaledVector(lado, -v * diag);
  if (teclas.has('d') || teclas.has('arrowright')) alvo.addScaledVector(lado, v * diag);
  // Joystick (celular/Baixo): cima anda pra frente do olhar, lados
  // strafam; inclinacao = velocidade. Vale a pe, terceira e orbita.
  if (joyMag > 0) {
    alvo.addScaledVector(frente, -joyY * v);
    alvo.addScaledVector(lado, joyX * v);
  }
  if (modo === 'orbita') {
    if (teclas.has('q')) orbita.raio = Math.min(1200, orbita.raio + 220 * dt * (teclas.has('shift')?2:1));
    if (teclas.has('e')) orbita.raio = Math.max(18, orbita.raio - 220 * dt * (teclas.has('shift')?2:1));
    camera.position.set(
      orbita.alvo.x + Math.sin(yaw) * Math.cos(pitch) * orbita.raio,
      orbita.alvo.y + Math.sin(Math.max(0.06, pitch)) * orbita.raio,
      orbita.alvo.z + Math.cos(yaw) * Math.cos(pitch) * orbita.raio);
    camera.lookAt(orbita.alvo);
    avatar.visible = true;
    avatar.position.set(jogador.x, chaoY(jogador.x, jogador.z) + 0.45, jogador.z);
  } else {
    for (const [cx, cz] of (flashCarga>0.25?[]:casasPos)) { // colisao circular; Flash ignora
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
    if(modo==='terceira'){
      if(teclas.has('q')) distTerceira=Math.min(15,distTerceira+8*dt);
      if(teclas.has('e')) distTerceira=Math.max(4,distTerceira-8*dt);
      camera.position.set(jogador.x-frente.x*distTerceira, gy+1.2+distTerceira*0.32, jogador.z-frente.z*distTerceira);
    }
    camera.lookAt(camera.position.clone().add(new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))));
  }
  scene.fog.density = modo === 'orbita'
    ? Math.min(0.00105, Math.max(0.0003, 0.55 / (orbita.raio + 420))) : 0.00105;
  seguirSombra(modo === 'orbita' ? orbita.alvo : jogador,
    modo === 'orbita' ? Math.min(430, Math.max(170, orbita.raio * 0.9)) : 170);
  normalRio.offset.x -= dt * 0.045; normalMar.offset.x += dt * 0.004; normalMar.offset.y += dt * 0.0025;
  frames++;
  if (agora - mapaTimer > 200) { mapaTimer = agora; desenharMinimapa();
    if($('mapaFundo').classList.contains('aberto')) desenharMinimapa($('mapaGrande'));
    const fps=Math.round(frames*1000/Math.max(1,agora-fpsTimer)); frames=0; fpsTimer=agora;
    fpsEl.textContent='· '+fps+' FPS · '+(renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2')+' · '+qualidade
      +(flash?' · FLASH '+Math.round(flashCarga*100)+'%':'')+' · 17:00';
    atualizarHud();
    $('rosa').setAttribute('transform','rotate('+(-yaw*180/Math.PI+180)+')');
    const [ax,az]=alvoAtual();
    const rumoAlvo=Math.atan2(ax-jogador.x,-(az-jogador.z));
    $('objSeta').setAttribute('transform','rotate('+((rumoAlvo-yaw-Math.PI)*180/Math.PI)+')');
    const frac=modo==='orbita'?Math.log(orbita.raio/18)/Math.log(1200/18):0.15;
    $('medidorPino').style.bottom=(Math.min(1,Math.max(0,frac))*100)+'%';
  }
  renderer.render(scene, camera);
});
