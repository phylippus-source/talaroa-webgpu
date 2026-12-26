// Talaroa-explorer — motor three.js WebGPU (fallback WebGL2 automático),
// aprovado pelo autor em 26/12/2026 e padrão do jogo. Alvo PC RTX 3060 Ti,
// assets CC0 Poly Haven. Legado preservado: ../?ilha=grande e ../?legado=1.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const $ = (id) => document.getElementById(id);
const hudText=$('hudText'), fpsEl=$('fps'), objetivoEl=$('objetivo');
const ASSETS = {
  ceu: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr',
  grama: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_diff_2k.jpg',
  gramaNormal: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/aerial_grass_rock/aerial_grass_rock_nor_gl_2k.jpg',
  planta: 'https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/anthurium_botany_01/anthurium_botany_01_1k.gltf',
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

{
  const gy=altura(GALPAO[0],GALPAO[1])+0.45;
  const galpao=new THREE.Mesh(new THREE.BoxGeometry(18,7,12),new THREE.MeshStandardMaterial({color:0x8a6a42,roughness:.9}));
  galpao.position.set(GALPAO[0],gy+3.5,GALPAO[1]); galpao.castShadow=galpao.receiveShadow=true; scene.add(galpao);
  const gt=new THREE.Mesh(new THREE.ConeGeometry(11,3.5,4),new THREE.MeshStandardMaterial({color:0xa8542f,roughness:.9}));
  gt.position.set(GALPAO[0],gy+8.7,GALPAO[1]); gt.rotation.y=Math.PI/4; gt.scale.z=.72; gt.castShadow=true; scene.add(gt);
  for(const dx of [-13,13]){const silo=new THREE.Mesh(new THREE.CylinderGeometry(3,3,11,16),new THREE.MeshStandardMaterial({color:0xb8c4c4,roughness:.5,metalness:.35}));
  silo.position.set(GALPAO[0]+dx,gy+5.5,GALPAO[1]-4); silo.castShadow=true; scene.add(silo);}
}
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
  casasReg.push({g,corpo,telhado,h,hash:((Math.sin(x*12.9898+z*78.233)*43758.5453)%1+1)%1});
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
  fardo.position.set(0, 1.15, -0.48); fardo.castShadow = true; fardo.visible=false; avatar.add(fardo); avatar.userData.fardo=fardo;
}
scene.add(avatar);

// ---- Hora, câmera (a pé/terceira/órbita), vistas 1-8 ----
let hora = Math.min(24, Math.max(0, parseFloat(params.get('hora')) || 14));
const jogador = new THREE.Vector3(0, 0, 190);
let yaw = Math.PI, pitch = -0.04, modo = 'pe', vistaNome = 'entrada de Kuralis', vistaAtiva = 0;
let flash=false, flashCarga=0, somLigado=false, audio=null, epoca=1, construindo=false;
let cicloHora=false, carregando=false, entregas=+(localStorage.getItem('talaroa:entrega:v1')||0);
let qualidade=['baixo','medio','alto'].includes(params.get('qualidade'))?params.get('qualidade'):'alto', distTerceira=7.5, zoomMapa=1; const NIVEIS_ZOOM=[1,1.7,2.8,4.5];
const orbita = { alvo: new THREE.Vector3(0, 4, 0), raio: 320 };
const horaTxt=()=>String(Math.floor(hora)).padStart(2,'0')+':'+String(Math.round((hora%1)*60)%60).padStart(2,'0');
function alvoAtual(){return carregando?GALPAO:PRACA_PONTO;}
function atualizarHud() {
  hudText.textContent = vistaNome + ' — ' + (modo==='pe'?'a pé em Kuralis':modo==='terceira'?'avatar com fardo':'câmera livre');
  const [ax,az]=alvoAtual(), d=Math.round(Math.hypot(jogador.x-ax,jogador.z-az));
  objetivoEl.textContent = carregando
    ? `◆ Fardo do Estado (36 kg nas costas) · galpão da fibra a ${d} m · entregas ${entregas}`
    : `◆ A pé em Kuralis · ponto do Estado na praça a ${d} m`;
  $('jogoObjetivo').textContent = carregando?'Galpão da fibra':'Praça de Kuralis';
  $('jogoDist').textContent = (carregando?'galpão':'praça')+' a '+d+' m · '+horaTxt();
  $('flashBtn').setAttribute('aria-pressed',flash); $('som').setAttribute('aria-pressed',somLigado);
  $('horaBtn').setAttribute('aria-pressed',cicloHora||hora>20||hora<6);
  $('avatarBtn').setAttribute('aria-pressed',modo!=='pe');
  document.querySelectorAll('#sites button').forEach((b,i)=>b.setAttribute('aria-pressed',i+1===vistaAtiva));
  document.querySelectorAll('#qualidade button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.q===qualidade));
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
  7: ['noite no favo', () => { modo = 'terceira'; jogador.set(0, 0, 52); yaw = Math.PI; pitch = -0.06; hora = 21.5; cicloHora=false; aplicarHora(); }],
  8: ['folha inteira', () => { modo = 'orbita'; orbita.alvo.set(0, 0, 0); orbita.raio = 880; yaw = 0.35; pitch = 0.72; }],
};
function irVista(n) { const v = VISTAS[n]; if (v) { vistaNome = v[0]; vistaAtiva=n; v[1](); atualizarHud(); } }

const teclas = new Set();
function aplicarEpoca(){
  for(const c of casasReg){
    const t=Math.min(1,Math.max(0,(epoca-c.hash*0.55)/0.45));
    c.corpo.scale.y=Math.max(0.02,t); c.corpo.position.y=c.h*t/2;
    c.telhado.visible=t>0.55; c.telhado.position.y=c.h*t+1.1;
    c.g.visible=t>0.01;
  }
}
const eraNome=()=>epoca<0.3?'palafita':epoca<0.6?'madeira':epoca<0.85?'alvenaria hexagonal':'era Tupã';
function alternarSom(){
  somLigado=!somLigado;
  if(somLigado&&!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    const len=audio.sampleRate*2, buf=audio.createBuffer(1,len,audio.sampleRate), d=buf.getChannelData(0);
    let last=0; for(let i=0;i<len;i++){const w=Math.random()*2-1; last=(last+0.02*w)/1.02; d[i]=last*3.2;}
    const src=audio.createBufferSource(); src.buffer=buf; src.loop=true;
    const filtro=audio.createBiquadFilter(); filtro.type='lowpass'; filtro.frequency.value=520;
    const ganho=audio.createGain(); ganho.gain.value=0.12;
    src.connect(filtro).connect(ganho).connect(audio.destination); src.start();
    audio._ganho=ganho;
  }
  if(audio){ if(somLigado) audio.resume(); else audio.suspend(); }
  atualizarHud();
}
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
  else if (k === 'm') alternarSom();
  else if (k === 't') { epoca=0; construindo=true; aplicarEpoca(); hudText.textContent='construindo Kuralis…'; }
  else if (k === 'v') alternarMapa();
  else if (k === 'escape') alternarMapa(false);
  else if (k === 'enter') pegarEntregar();
  else if (k === 'n') { if(e.shiftKey){ hora=(hora+1)%24; cicloHora=false; } else cicloHora=!cicloHora; aplicarHora(); }
  else if (k === 'h') document.body.classList.toggle('sem-hud');
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => { teclas.clear(); arrastando = false; });
let arrastando = false, px = 0, py = 0;
addEventListener('pointerdown', (e) => { if(e.target!==renderer.domElement) return; arrastando = true; px = e.clientX; py = e.clientY; });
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
 'M2 20l7-12 4 6 3-4 6 10z','M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z',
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
  $('qAviso').textContent=' · '+q; atualizarHud();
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
ligar('som',alternarSom);
ligar('horaBtn',()=>{cicloHora=!cicloHora; aplicarHora();});
ligar('avatarBtn',()=>{modo=modo==='orbita'?'terceira':'orbita'; atualizarHud();});
ligar('acao',pegarEntregar);
ligar('zoomMais',()=>passoZoom(1)); ligar('zoomMenos',()=>passoZoom(-1));
ligar('mapaX',()=>alternarMapa(false));
$('minimapa').addEventListener('pointerdown',e=>e.stopPropagation());
$('minimapa').addEventListener('click',()=>alternarMapa(true));

aplicarQualidade(qualidade);
aplicarHora();
window.__motor2={backend:renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2',qualidade};
let antes = performance.now(), mapaTimer = 0, frames=0, fpsTimer=performance.now();
renderer.setAnimationLoop(() => {
  const agora = performance.now(), dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
  const frente = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const lado = new THREE.Vector3(frente.z, 0, -frente.x);
  const andando=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].some(k=>teclas.has(k));
  flashCarga=Math.min(1,Math.max(0,flashCarga+((flash&&andando)?dt/2:-dt/0.45)));
  if(construindo){ epoca=Math.min(1,epoca+dt/10); aplicarEpoca();
    if(epoca>=1){construindo=false; hudText.textContent='Kuralis construída · '+eraNome();} }
  if(cicloHora){ hora=(hora+dt/10)%24; aplicarHora(); }
  const multFlash=1+flashCarga*4, multCarga=carregando?0.75:1;
  const v = (teclas.has('shift') ? 30 : 9) * dt * (modo === 'orbita' ? 4 : 1) * multFlash * multCarga;
  const alvo = modo === 'orbita' ? orbita.alvo : jogador;
  const diag = (teclas.has('w') || teclas.has('s')) && (teclas.has('a') || teclas.has('d')) ? Math.SQRT1_2 : 1;
  if (teclas.has('w') || teclas.has('arrowup')) alvo.addScaledVector(frente, v * diag);
  if (teclas.has('s') || teclas.has('arrowdown')) alvo.addScaledVector(frente, -v * diag);
  if (teclas.has('a') || teclas.has('arrowleft')) alvo.addScaledVector(lado, -v * diag);
  if (teclas.has('d') || teclas.has('arrowright')) alvo.addScaledVector(lado, v * diag);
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
  scene.fog.density = modo === 'orbita' ? Math.min(0.0016, Math.max(0.00035, 0.9 / (orbita.raio + 450))) : 0.0016;
  frames++;
  if (agora - mapaTimer > 200) { mapaTimer = agora; desenharMinimapa();
    if($('mapaFundo').classList.contains('aberto')) desenharMinimapa($('mapaGrande'));
    const fps=Math.round(frames*1000/Math.max(1,agora-fpsTimer)); frames=0; fpsTimer=agora;
    fpsEl.textContent='· '+fps+' FPS · '+(renderer.backend.isWebGPUBackend?'WebGPU':'WebGL2')+' · '+qualidade
      +(flash?' · FLASH '+Math.round(flashCarga*100)+'%':'')+' · '+horaTxt()+(cicloHora?' ▸':'');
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
