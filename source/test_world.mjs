import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

const mathCode = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8');
const worldCode = fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8');

const combined = mathCode + worldCode;

const ctx = vm.createContext({
  console,
  Math,
  NaN,
  Infinity,
  Number,
  Array,
  Uint16Array,
  Float32Array,
  Uint32Array,
});

const suffix = `;globalThis.__W = { generateWorld, sampleTMap, groundHeight, cameraFloorY, ALT_TO_Y, CAM_MARGIN_Y, REF_SITES, noise2, fbm2, misturaNeve, misturaRocha, corAltitude, ruidoAltitude, decliveAltitude, corTerrenoBase, mascaraFibra, get tMapData() { return tMapData; } };`;

vm.runInContext(combined + suffix, ctx);

const { noise2, fbm2, generateWorld, sampleTMap, groundHeight, cameraFloorY, ALT_TO_Y, CAM_MARGIN_Y, REF_SITES,
  misturaNeve, misturaRocha, corAltitude, ruidoAltitude, decliveAltitude, corTerrenoBase, mascaraFibra } = ctx.__W;

let pass = 0, fail = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    pass++;
  } catch (e) {
    console.log(`✗ ${name}: ${e.message}`);
    fail++;
  }
}

console.log('=== Test World ===\n');

test('noise2 e fbm2 em [0,1]', () => {
  const vals = [];
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 100, y = Math.random() * 100;
    const n = noise2(x, y);
    const f = fbm2(x, y, 5);
    vals.push(n, f);
  }
  for (const v of vals) {
    assert(v >= -0.001 && v <= 1.001, `val out of range: ${v}`);
  }
});

const world = generateWorld();
const tMapData = ctx.__W.tMapData;

test('generateWorld: maxAlt em [4500,4800]', () => {
  let max = -Infinity;
  for (let i = 0; i < tMapData.length; i += 4) {
    max = Math.max(max, tMapData[i]);
  }
  assert(max >= 4500 && max <= 4800, `maxAlt ${max}`);
});

test('generateWorld: minAlt < -200', () => {
  let min = Infinity;
  for (let i = 0; i < tMapData.length; i += 4) {
    min = Math.min(min, tMapData[i]);
  }
  assert(min < -200, `minAlt ${min}`);
});

test('generateWorld: landRatio em [0.50,0.60]', () => {
  let count = 0;
  for (let i = 0; i < tMapData.length; i += 4) {
    if (tMapData[i] > 0) count++;
  }
  const ratio = count / (tMapData.length / 4);
  globalThis.metricsLandRatio = ratio;
  assert(ratio >= 0.50 && ratio <= 0.60, `landRatio ${ratio}`);
});

let riverCount = 0;
for (let i = 0; i < tMapData.length; i += 4) {
  if (tMapData[i + 2] > 0.3) riverCount++;
}
test(`river > 0.3 tem > 300 pixels`, () => {
  assert(riverCount > 300, `riverCount ${riverCount}`);
});

const INV_SQRT2 = 0.70710678;

function getMoist(u, v) {
  let sum = 0, count = 0;
  const du = 20, dv = 20;
  for (let i = -du; i <= du; i++) {
    for (let j = -dv; j <= dv; j++) {
      const xu = u + i, xv = v + j;
      const wx = (xu + xv) * INV_SQRT2, wz = (xv - xu) * INV_SQRT2;
      const wxI = Math.floor(wx / 0.5), wzI = Math.floor(wz / 0.5);
      const wxC = Math.max(0, Math.min(511, wxI)), wzC = Math.max(0, Math.min(511, wzI));
      const wxF = wx / 0.5 - wxI, wzF = wz / 0.5 - wzI;
      const wxN = Math.min(511, wxC + 1), wzN = Math.min(511, wzC + 1);
      const idx = (wxC * 512 + wzC) * 4;
      const nx = (wxN * 512 + wzC) * 4;
      const ny = (wxC * 512 + wzN) * 4;
      const nxy = (wxN * 512 + wzN) * 4;
      const w = 1 - wxF, wF = wxF, v2 = 1 - wzF, v2F = wzF;
      const moist = w * v2 * tMapData[idx + 1] + w * v2F * tMapData[nx + 1] + wF * v2 * tMapData[ny + 1] + wF * v2F * tMapData[nxy + 1];
      sum += moist;
      count++;
    }
  }
  return sum / count;
}

const kuralis = { u: 100, v: 215 };
const suralis = { u: 270, v: 170 };

const kuralisMoist = getMoist(kuralis.u, kuralis.v);
const suralisMoist = getMoist(suralis.u, suralis.v);

test('Umidade Kuralis > Suralis', () => {
  assert(kuralisMoist > suralisMoist, `Kuralis ${kuralisMoist} <= Suralis ${suralisMoist}`);
});

test('Zero NaN/Infinity em tMapData', () => {
  for (let i = 0; i < tMapData.length; i++) {
    assert(!Number.isNaN(tMapData[i]), `NaN at ${i}`);
    assert(Number.isFinite(tMapData[i]), `Infinity at ${i}`);
  }
});

test('canal 3 do tMapData livre/zerado (ex-heat)', () => {
  for (let i = 3; i < tMapData.length; i += 4) {
    assert(tMapData[i] === 0, `canal 3 = ${tMapData[i]} em ${i}`);
  }
});

test('groundHeight: mar = 0, terra = alt*ALT_TO_Y, clamp fora do mapa', () => {
  assert(groundHeight(-490, -490) === 0, `oceano ${groundHeight(-490, -490)}`);
  const kura = REF_SITES[0];
  const alt = sampleTMap(kura.wx, kura.wz).alt;
  assert(Math.abs(groundHeight(kura.wx, kura.wz) - Math.max(alt, 0) * ALT_TO_Y) < 1e-9);
  assert(groundHeight(kura.wx, kura.wz) > 40, `Kura ${groundHeight(kura.wx, kura.wz)}`);
  assert(groundHeight(9999, 9999) === groundHeight(499, 499));
  assert(Number.isFinite(groundHeight(9999, -9999)));
});

test('cameraFloorY = groundHeight + margem', () => {
  assert(cameraFloorY(-490, -490) === CAM_MARGIN_Y);
  assert(Math.abs(cameraFloorY(0, 0) - (groundHeight(0, 0) + CAM_MARGIN_Y)) < 1e-9);
  assert(Math.abs(cameraFloorY(0, 0, 2) - (groundHeight(0, 0) + 2)) < 1e-9);
});

// --- Etapa 0 (frente de testes): bordas, grade e contrato estático ---
// Sem DOM: sampleTMap/groundHeight/cameraFloorY são puros sobre o tMapData;
// o medidor de FPS e o HUD são conferidos por leitura estática dos arquivos.

test('sampleTMap nas bordas/cantos/fora do mapa: finito, canais em faixa', () => {
  // Regressão: sem clamp de x1/z1, toda a borda z=+500 retornava NaN
  // (leitura fora do array) e a borda x=+500 lia o texel da linha seguinte.
  const pts = [[500, 500], [-500, -500], [500, -500], [-500, 500],
    [520, 520], [-520, -520], [520, -520], [-520, 520],
    [9999, 9999], [-9999, -9999], [9999, -9999], [-9999, 9999],
    [500, 0], [-500, 0], [0, 500], [0, -500], [0, 0]];
  for (const [x, z] of pts) {
    const s = sampleTMap(x, z);
    for (const k of ['alt', 'moist', 'river']) {
      assert(Number.isFinite(s[k]), `${k} não finito em ${x},${z}: ${s[k]}`);
    }
    assert(s.alt >= -800 && s.alt <= 4800, `alt fora da faixa em ${x},${z}: ${s.alt}`);
    assert(s.moist >= 0 && s.moist <= 1, `moist fora de [0,1] em ${x},${z}: ${s.moist}`);
    assert(s.river >= 0 && s.river <= 1, `river fora de [0,1] em ${x},${z}: ${s.river}`);
  }
});

test('sampleTMap: fora do mapa clampado na borda e determinístico', () => {
  assert(sampleTMap(9999, 9999).alt === sampleTMap(500, 500).alt);
  assert(sampleTMap(-9999, 0).alt === sampleTMap(-500, 0).alt);
  assert(sampleTMap(0, 9999).alt === sampleTMap(0, 500).alt);
  const a = sampleTMap(123.4, -56.7), b = sampleTMap(123.4, -56.7);
  assert(a.alt === b.alt && a.moist === b.moist && a.river === b.river);
});

test('sampleTMap: continuidade (passo de 1 km não salta o relevo)', () => {
  // Salto máximo observado no src: ~93 m/km em z=0. Limite folgado só
  // para pegar leitura de texel errado/NaN, não para travar o desenho.
  for (let x = -499; x < 499; x++) {
    const d = Math.abs(sampleTMap(x + 1, 0).alt - sampleTMap(x, 0).alt);
    assert(d < 400, `salto de ${d} m entre ${x} e ${x + 1} em z=0`);
  }
  for (let z = -499; z < 499; z++) {
    const d = Math.abs(sampleTMap(0, z + 1).alt - sampleTMap(0, z).alt);
    assert(d < 400, `salto de ${d} m entre ${z} e ${z + 1} em x=0`);
  }
});

test('groundHeight/cameraFloorY: grade 41x41 + bordas, nunca sob o relevo/água', () => {
  for (let x = -500; x <= 500; x += 25) for (let z = -500; z <= 500; z += 25) {
    const g = groundHeight(x, z), f = cameraFloorY(x, z);
    const relevoY = Math.max(sampleTMap(x, z).alt, 0) * ALT_TO_Y;
    assert(Number.isFinite(g) && Number.isFinite(f), `não finito em ${x},${z}`);
    assert(g >= 0 && f >= CAM_MARGIN_Y, `abaixo do mar/margem em ${x},${z}: g=${g} f=${f}`);
    assert(Math.abs(g - relevoY) < 1e-9, `groundHeight != relevo em ${x},${z}`);
    assert(Math.abs(f - (g + CAM_MARGIN_Y)) < 1e-9, `floor != chão+margem em ${x},${z}`);
    assert(f > relevoY, `câmera dentro do relevo em ${x},${z}`);
  }
  for (const [x, z] of [[500, 500], [-500, 500], [520, 520], [9999, -9999], [-9999, 9999]]) {
    assert(Number.isFinite(groundHeight(x, z)), `groundHeight não finito em ${x},${z}`);
    assert(cameraFloorY(x, z) >= CAM_MARGIN_Y, `floor baixo em ${x},${z}`);
  }
});

test('cameraFloorY: água = só a margem; Kura acima do relevo renderizado', () => {
  assert(cameraFloorY(-499, -499) === CAM_MARGIN_Y, `oceano ${cameraFloorY(-499, -499)}`);
  assert(groundHeight(-499, -499) === 0, 'sobre água o chão é o nível do mar');
  const kura = REF_SITES[0];
  const relevoY = Math.max(sampleTMap(kura.wx, kura.wz).alt, 0) * ALT_TO_Y;
  assert(relevoY > 50, `relevo do Kura inesperado: ${relevoY}`);
  assert(cameraFloorY(kura.wx, kura.wz) > relevoY, 'floor não passa do pico renderizado');
  assert(Math.abs((cameraFloorY(kura.wx, kura.wz) - relevoY) - CAM_MARGIN_Y) < 1e-9,
    'margem sobre o Kura difere da margem sobre a água');
});

test('REF_SITES: 8 sítios finitos no mapa, nomes únicos, sem sobreposição', () => {
  assert(REF_SITES.length === 8, `sítios ${REF_SITES.length}`);
  assert(new Set(REF_SITES.map(s => s.name)).size === 8, 'nome de sítio duplicado');
  for (const s of REF_SITES) {
    assert(Number.isFinite(s.wx) && Number.isFinite(s.wz), `sítio ${s.name} não finito`);
    assert(Math.abs(s.wx) <= 500 && Math.abs(s.wz) <= 500, `sítio ${s.name} fora do mapa`);
    assert(Number.isFinite(sampleTMap(s.wx, s.wz).alt), `alt não finita em ${s.name}`);
  }
  let minD = Infinity;
  REF_SITES.forEach((a, i) => REF_SITES.forEach((b, j) => {
    if (j > i) minD = Math.min(minD, Math.hypot(a.wx - b.wx, a.wz - b.wz));
  }));
  assert(minD > 90, `sítios perto demais: ${minD} km (observado ~104)`);
});

test('noise2/fbm2 determinísticos por seed', () => {
  assert(noise2(3.7, 9.1, 42) === noise2(3.7, 9.1, 42));
  assert(fbm2(3.7, 9.1, 5, 42) === fbm2(3.7, 9.1, 5, 42));
  // hash2 faz seed|1: seeds adjacentes par/ímpar (42 e 43) colidem de
  // propósito no desenho atual — mudar isso mudaria o mundo gerado.
  assert(noise2(3.7, 9.1, 42) !== noise2(3.7, 9.1, 44));
});

// Contrato estático da Etapa 0: lê os arquivos-fonte (sem DOM) e garante
// que o código morto removido não volta e o medidor está ligado.
const mainCode = fs.readFileSync(path.join(__dirname, 'src/main.js'), 'utf8');
const templateCode = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const semComentarios = code => code.split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n');

test('[estático] template: título sem WebGPU, sem spans mortos, FPS presente', () => {
  const titulo = (templateCode.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  assert(!/webgpu/i.test(titulo), `título ainda cita WebGPU: ${titulo}`);
  for (const id of ['ms', 'altitude', 'coords']) {
    assert(!templateCode.includes(`id="${id}"`), `span morto #${id} de volta no template`);
  }
  assert(templateCode.includes('id="fps"'), 'span #fps do medidor sumiu');
  assert(/getElementById\(['"]fps['"]\)/.test(mainCode), 'main.js não lê o #fps (medidor desligado)');
});

test('[estático] código morto fora: tMapF16, canal heat e window.__*', () => {
  const codigo = semComentarios(mathCode + worldCode + mainCode);
  assert(!codigo.includes('tMapF16'), 'tMapF16 voltou');
  assert(!/\bheat\b/.test(codigo), 'canal heat voltou');
  assert(!codigo.includes('window.__'), 'window.__* voltou (estado é o objeto S)');
});

test('[estático] getUniformLocation fora do frame (cacheado na init)', () => {
  const ini = mainCode.indexOf('function frame');
  assert(ini >= 0, 'function frame não encontrada em main.js');
  const fim = mainCode.indexOf('requestAnimationFrame(frame)', ini);
  const corpo = semComentarios(mainCode.slice(ini, fim > ini ? fim : undefined));
  assert(!corpo.includes('getUniformLocation'),
    'getUniformLocation por frame de volta (cachear na criação do programa)');
});


// --- Neve/rocha de altitude: mistura suave, sem "vaca malhada" ---
test('misturaNeve: monotônica e suave em altitude (sem salto binário)', () => {
  for (const declive of [0, 0.5, 0.85, 1]) for (const ruido of [0, 0.5, 1]) {
    let anterior = -1;
    for (let alt = 1500; alt <= 4700; alt += 25) {
      const n = misturaNeve(alt, declive, ruido);
      assert(n >= 0 && n <= 0.97, `neve fora de [0,0.97]: ${n}`);
      assert(n >= anterior - 1e-12, `neve não monotônica em ${alt} m: ${anterior} -> ${n}`);
      if (anterior >= 0) assert(n - anterior < 0.05,
        `salto de neve ${anterior} -> ${n} em 25 m (alt ${alt}, declive ${declive}, ruído ${ruido})`);
      anterior = n;
    }
  }
  assert(misturaNeve(2500, 0, 1) === 0, 'neve abaixo de 2500 m mesmo com ruído máximo');
  assert(misturaNeve(4600, 0.1, 0.5) > 0.9, 'topo do Kura sem neve cheia');
});

test('misturaNeve: declive segura menos neve, ruído desloca a linha', () => {
  assert(misturaNeve(3800, 1, 0.5) < misturaNeve(3800, 0, 0.5) - 0.2,
    'encosta íngreme não expõe rocha');
  assert(misturaNeve(3400, 0.5, 1) > misturaNeve(3400, 0.5, 0) + 0.2,
    'ruído não desloca a linha de neve (línguas de geleira)');
});

test('misturaRocha: monotônica e suave, 0 na vegetação e 1 na alta montanha', () => {
  for (const ruido of [0, 0.5, 1]) {
    let anterior = -1;
    for (let alt = 0; alt <= 3500; alt += 25) {
      const r = misturaRocha(alt, ruido);
      assert(r >= anterior - 1e-12, `rocha não monotônica em ${alt} m`);
      if (anterior >= 0) assert(r - anterior < 0.05, `salto de rocha em ${alt} m`);
      anterior = r;
    }
  }
  assert(misturaRocha(1400, 1) === 0 && misturaRocha(2900, 0) === 1);
});

test('corAltitude: contínua, em [0,1] e contraste neve x rocha limitado', () => {
  const kura = REF_SITES[0];
  const base = [0.3, 0.6, 0.25];
  let anterior = null;
  for (let alt = 100; alt <= 4700; alt += 10) {
    const c = corAltitude(base, alt, kura.wx, kura.wz);
    for (let i = 0; i < 3; i++) assert(c[i] >= 0 && c[i] <= 1, `canal fora de [0,1]: ${c}`);
    assert(c[2] - c[0] <= 0.12, `neve confundível com água no shader: ${c}`);
    if (anterior) for (let i = 0; i < 3; i++)
      assert(Math.abs(c[i] - anterior[i]) < 0.03, `salto de cor em ${alt} m: ${anterior} -> ${c}`);
    anterior = c;
  }
  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  // Rocha alta exposta (declive do flanco, sem neve cheia) x neve do topo:
  const rochaAlta = corAltitude(base, 3000, kura.wx + 22, kura.wz);
  const neveTopo = corAltitude(base, 4600, kura.wx, kura.wz);
  // Auditoria 22/12/2026: rocha basalto quente 0,45/0,42/0,40. Cru o
  // contraste e ~2,1x, mas a grade ACES comprime p/ ~1,30x ao sol (antes
  // 1,18x e rocha ao sol mais clara que neve em sombra = cinza uniforme).
  // Limites: nem preto (vaca malhada) nem colado na neve (cinza uniforme).
  assert(lum(rochaAlta) > 0.38, `rocha de altitude escura demais: ${rochaAlta}`);
  const razao = lum(neveTopo) / lum(rochaAlta);
  assert(razao > 1.9 && razao < 2.3,
    `contraste neve/rocha fora da faixa: ${lum(neveTopo)} / ${lum(rochaAlta)}`);
  assert(ruidoAltitude(kura.wx, kura.wz) >= 0 && ruidoAltitude(kura.wx, kura.wz) <= 1);
  assert(decliveAltitude(kura.wx, kura.wz) < decliveAltitude(kura.wx + 15, kura.wz),
    'declive do flanco não passa o do topo');
});

test('[estático] sem corte binário de neve/rocha; corAltitude nos dois meshes', () => {
  const codigo = semComentarios(mainCode);
  assert(!/alt > 3400|alt > 2200/.test(codigo), 'corte binário 3400/2200 de volta');
  assert((codigo.match(/corAltitude\(/g) || []).length >= 2,
    'corAltitude precisa estar no mesh global E no patch de perto');
});

test('neve vies S/SW e cor base identica/deterministica', () => {
  assert(misturaNeve(3400, 0.3, 0.5, 380) > misturaNeve(3400, 0.3, 0.5, -380) + 0.3,
    'face S/SW nao acumula mais neve que N/NE');
  const a = corTerrenoBase(400, 0.76, 0, 260, 60), b = corTerrenoBase(400, 0.76, 0, 260, 60);
  assert.deepEqual(a, b, 'cor base nao deterministica (global x patch divergiriam)');
  assert(mascaraFibra(400, 0.76, 260, 60) > 0.5, 'mascara da fibra fora da varzea');
});

console.log('\n=== Métricas ===');
console.log(`maxAlt: ${world.maxAlt}`);
console.log(`minAlt: ${world.minAlt}`);
console.log(`landRatio: ${metricsLandRatio}`);
console.log(`riverCount: ${riverCount}`);
console.log(`kuralisMoist: ${kuralisMoist}`);
console.log(`suralisMoist: ${suralisMoist}`);

const metrics = [
  { name: 'maxAlt', value: world.maxAlt },
  { name: 'minAlt', value: world.minAlt },
  { name: 'landRatio', value: metricsLandRatio },
  { name: 'riverCount', value: riverCount },
  { name: 'kuralisMoist', value: kuralisMoist },
  { name: 'suralisMoist', value: suralisMoist },
  { name: 'pass', value: pass },
  { name: 'fail', value: fail },
];

console.table(metrics);

process.exit(fail > 0 ? 1 : 0);
