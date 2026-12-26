import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

// Harness: eval no contexto principal extraindo math+world REAIS.
// NÃO usar vm.createContext: o generateWorld dentro do vm sofre deopt
// (~60x: ~47 s contra ~0,76 s fora) e a suíte inteira pagava isso.
const codigo = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8');
const W = eval(codigo + `;({ noise2, fbm2, generateWorld, sampleTMap, groundHeight,
    cameraFloorY, ALT_TO_Y, CAM_MARGIN_Y, REF_SITES, misturaNeve, misturaRocha,
    corAltitude, ruidoAltitude, decliveAltitude, corTerrenoBase, mascaraFibra,
    suavizarBilateral, terraplenar, perfilRota, get tMapData() { return tMapData; } })`);
const { noise2, fbm2, generateWorld, sampleTMap, groundHeight, cameraFloorY,
  ALT_TO_Y, CAM_MARGIN_Y, REF_SITES, misturaNeve, misturaRocha, corAltitude,
  ruidoAltitude, decliveAltitude, corTerrenoBase, mascaraFibra, suavizarBilateral, terraplenar, perfilRota } = W;

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}

console.log('=== Test World ===\n');

const world = generateWorld();
const tMapData = W.tMapData;

// Umidade média numa janela (u,v) — barlavento Kuralis x sotavento Suralis.
const INV_SQRT2 = 0.70710678;
function getMoist(u, v) {
  let sum = 0, count = 0;
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
    const xu = u + i, xv = v + j;
    const wx = (xu + xv) * INV_SQRT2, wz = (xv - xu) * INV_SQRT2;
    const wxI = Math.floor(wx / 0.5), wzI = Math.floor(wz / 0.5);
    const wxC = Math.max(0, Math.min(511, wxI)), wzC = Math.max(0, Math.min(511, wzI));
    const wxF = wx / 0.5 - wxI, wzF = wz / 0.5 - wzI;
    const wxN = Math.min(511, wxC + 1), wzN = Math.min(511, wzC + 1);
    const idx = (wxC * 512 + wzC) * 4, nx = (wxN * 512 + wzC) * 4;
    const ny = (wxC * 512 + wzN) * 4, nxy = (wxN * 512 + wzN) * 4;
    const w = 1 - wxF, v2 = 1 - wzF;
    sum += w * v2 * tMapData[idx + 1] + w * wzF * tMapData[nx + 1]
      + wxF * v2 * tMapData[ny + 1] + wxF * wzF * tMapData[nxy + 1];
    count++;
  }
  return sum / count;
}

test('cânone do relevo: métricas, umidade, sem NaN, hash FNV e noise determinístico', () => {
  let maxAlt = -Infinity, minAlt = Infinity, terra = 0, rio = 0;
  for (let i = 0; i < tMapData.length; i += 4) {
    maxAlt = Math.max(maxAlt, tMapData[i]);
    minAlt = Math.min(minAlt, tMapData[i]);
    if (tMapData[i] > 0) terra++;
    if (tMapData[i + 2] > 0.3) rio++;
  }
  for (let i = 0; i < tMapData.length; i++)
    assert(Number.isFinite(tMapData[i]), `NaN/Infinity em ${i}: ${tMapData[i]}`);
  const landRatio = terra / (tMapData.length / 4);
  assert(maxAlt >= 4500 && maxAlt <= 4800, `maxAlt ${maxAlt}`);
  assert(minAlt < -200, `minAlt ${minAlt}`);
  assert(landRatio >= 0.50 && landRatio <= 0.60, `landRatio ${landRatio}`);
  assert(rio > 300, `riverCount ${rio}`);
  const kuralisMoist = getMoist(100, 215), suralisMoist = getMoist(270, 170);
  assert(kuralisMoist > suralisMoist, `Kuralis ${kuralisMoist} <= Suralis ${suralisMoist}`);
  // Hash FNV-1a 32 sobre os bytes do tMapData: trava o cânone exato.
  // Mudou o relevo de propósito? Atualize o valor conscientemente.
  let h = 0x811c9dc5 >>> 0;
  const bytes = new Uint8Array(tMapData.buffer, tMapData.byteOffset, tMapData.byteLength);
  for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  assert.equal(h, 0x1b57ccde,
    `hash do tMapData mudou: 0x${h.toString(16).padStart(8, '0')} (cânone 0x1b57ccde)`);
  // noise/fbm em [0,1] e determinísticos por seed.
  for (let i = 0; i < 200; i++) {
    const x = i * 0.37, y = i * 0.73;
    for (const v of [noise2(x, y), fbm2(x, y, 5)])
      assert(v >= -0.001 && v <= 1.001, `noise/fbm fora de [0,1]: ${v}`);
  }
  assert(noise2(3.7, 9.1, 42) === noise2(3.7, 9.1, 42));
  assert(fbm2(3.7, 9.1, 5, 42) === fbm2(3.7, 9.1, 5, 42));
  // hash2 faz seed|1: seeds adjacentes par/ímpar (42 e 43) colidem de
  // propósito no desenho atual — mudar isso mudaria o mundo gerado.
  assert(noise2(3.7, 9.1, 42) !== noise2(3.7, 9.1, 44));
  console.log(`  maxAlt=${maxAlt} minAlt=${minAlt} landRatio=${landRatio.toFixed(4)} ` +
    `rio=${rio} Kuralis=${kuralisMoist.toFixed(4)} Suralis=${suralisMoist.toFixed(4)} ` +
    `hash=0x${h.toString(16).padStart(8, '0')}`);
});

test('sampleTMap: bordas/cantos/fora do mapa, clamp e continuidade', () => {
  // Regressão: sem clamp de x1/z1, toda a borda z=+500 retornava NaN
  // (leitura fora do array) e a borda x=+500 lia o texel da linha seguinte.
  const pts = [[500, 500], [-500, -500], [500, -500], [-500, 500],
    [520, 520], [-520, -520], [520, -520], [-520, 520],
    [9999, 9999], [-9999, -9999], [9999, -9999], [-9999, 9999],
    [500, 0], [-500, 0], [0, 500], [0, -500], [0, 0]];
  for (const [x, z] of pts) {
    const s = sampleTMap(x, z);
    for (const k of ['alt', 'moist', 'river'])
      assert(Number.isFinite(s[k]), `${k} não finito em ${x},${z}: ${s[k]}`);
    assert(s.alt >= -800 && s.alt <= 4800, `alt fora da faixa em ${x},${z}: ${s.alt}`);
    assert(s.moist >= 0 && s.moist <= 1, `moist fora de [0,1] em ${x},${z}: ${s.moist}`);
    assert(s.river >= 0 && s.river <= 1, `river fora de [0,1] em ${x},${z}: ${s.river}`);
  }
  assert(sampleTMap(9999, 9999).alt === sampleTMap(500, 500).alt);
  assert(sampleTMap(-9999, 0).alt === sampleTMap(-500, 0).alt);
  assert(sampleTMap(0, 9999).alt === sampleTMap(0, 500).alt);
  const a = sampleTMap(123.4, -56.7), b = sampleTMap(123.4, -56.7);
  assert(a.alt === b.alt && a.moist === b.moist && a.river === b.river);
  // Continuidade: salto máximo observado ~93 m/km. Limite folgado só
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

test('groundHeight/cameraFloorY: grade, bordas, água e Kura', () => {
  assert(groundHeight(-490, -490) === 0, `oceano ${groundHeight(-490, -490)}`);
  const kura = REF_SITES[0];
  const alt = sampleTMap(kura.wx, kura.wz).alt;
  assert(Math.abs(groundHeight(kura.wx, kura.wz) - Math.max(alt, 0) * ALT_TO_Y) < 1e-9);
  assert(groundHeight(kura.wx, kura.wz) > 4, // 4575 m reais = 4,575 km Y
     `Kura ${groundHeight(kura.wx, kura.wz)}`);
  assert(groundHeight(9999, 9999) === groundHeight(499, 499));
  assert(Number.isFinite(groundHeight(9999, -9999)));
  assert(cameraFloorY(-490, -490) === CAM_MARGIN_Y);
  assert(Math.abs(cameraFloorY(0, 0) - (groundHeight(0, 0) + CAM_MARGIN_Y)) < 1e-9);
  assert(Math.abs(cameraFloorY(0, 0, 2) - (groundHeight(0, 0) + 2)) < 1e-9);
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
  assert(cameraFloorY(-499, -499) === CAM_MARGIN_Y, `oceano ${cameraFloorY(-499, -499)}`);
  assert(groundHeight(-499, -499) === 0, 'sobre água o chão é o nível do mar');
  const relevoY = Math.max(sampleTMap(kura.wx, kura.wz).alt, 0) * ALT_TO_Y;
  assert(relevoY > 4 && relevoY < 4.7, `relevo do Kura 1:1 inesperado: ${relevoY}`);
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

test('neve/rocha/corAltitude suaves (sem vaca malhada) + viés S/SW', () => {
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
  assert(misturaNeve(3800, 1, 0.5) < misturaNeve(3800, 0, 0.5) - 0.2,
    'encosta íngreme não expõe rocha');
  assert(misturaNeve(3400, 0.5, 1) > misturaNeve(3400, 0.5, 0) + 0.2,
    'ruído não desloca a linha de neve (línguas de geleira)');
  assert(misturaNeve(3400, 0.3, 0.5, 380) > misturaNeve(3400, 0.3, 0.5, -380) + 0.3,
    'face S/SW nao acumula mais neve que N/NE');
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

test('cor base determinística (global = patch) + máscara da fibra', () => {
  const a = corTerrenoBase(400, 0.76, 0, 260, 60), b = corTerrenoBase(400, 0.76, 0, 260, 60);
  assert.deepEqual(a, b, 'cor base nao deterministica (global x patch divergiriam)');
  assert(mascaraFibra(400, 0.76, 260, 60) > 0.5, 'mascara da fibra fora da varzea');
});

test('D4-4 bilateral: pico preservado, rugosidade <600 m cai >=40%', () => {
  const N = 64, m = new Float32Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++)
    m[z * N + x] = 300 + ((x + z) % 2 ? 30 : -30);
  m[32 * N + 32] = 4700;
  const rug = a => { let s = 0, n = 0;
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
      if (a[z * N + x] >= 600) continue;
      s += Math.abs(a[z * N + x] - a[z * N + x - 1]); n++; }
    return s / n; };
  const antes = rug(m);
  suavizarBilateral(m, N);
  assert(m[32 * N + 32] >= 4650, `pico ${m[32 * N + 32]}`);
  assert(rug(m) <= antes * 0.6, `rugosidade ${antes} -> ${rug(m)}`);
});

test('D4-6 terraplenagem: plato achata o nucleo, oceano intacto', () => {
  const N = 512, m = new Float32Array(N * N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++)
    m[z * N + x] = x < 40 ? -100 : 200 + ((x * 7 + z * 13) % 90);
  const antes = new Float32Array(m);
  terraplenar(m, N);
  // Centralis (REF_SITES[2]): variancia no nucleo de 6 km cai forte.
  const c = REF_SITES[2];
  const stats = a => { const v = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const wx = ((x + 0.5) / N - 0.5) * 1000, wz = ((z + 0.5) / N - 0.5) * 1000;
      if (Math.hypot(wx - c.wx, wz - c.wz) < 6) v.push(a[z * N + x]); }
    const med = v.reduce((s, x) => s + x, 0) / v.length;
    return Math.sqrt(v.reduce((s, x) => s + (x - med) ** 2, 0) / v.length); };
  assert(stats(m) < stats(antes) * 0.35, `desvio plato ${stats(antes)} -> ${stats(m)}`);
  for (let z = 0; z < N; z++) assert(m[z * N + 10] === -100, 'oceano levantado');
});

test('D4-9 perfil de rota: rampa maxima de 80 m/km', () => {
  const alts = [0, 500, 520, 1200, 300, 305, 900];
  const passos = alts.map(() => 1000 / 512);
  const p = perfilRota(alts, passos);
  for (let i = 1; i < p.length; i++)
    assert(Math.abs(p[i] - p[i - 1]) <= 80 * passos[i] + 1e-9,
      `rampa ${Math.abs(p[i] - p[i - 1]) / passos[i]} m/km no passo ${i}`);
});

console.log(`\n${pass} verdes, ${fail} vermelhos (maxAlt mundo=${world.maxAlt.toFixed(0)})`);
process.exit(fail > 0 ? 1 : 0);

