// Testes da câmera exploradora (22/12/2026): só a lógica que decide —
// clamp, colisão, velocidade. Extrai o bloco puro real do main.js entre
// sentinelas, sobre math+world reais, sem DOM/WebGL e sem generateWorld
// (tMap sintético basta p/ o piso).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const math = readFileSync(new URL('./src/math.js', import.meta.url), 'utf8');
const world = readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
const ini = main.indexOf('// CAMERA_PURO_INICIO'), fim = main.indexOf('// CAMERA_PURO_FIM');
assert(ini > 0 && fim > ini && ini < main.indexOf('const QUAL'),
  'bloco da câmera entre sentinelas, antes de QUAL');
const ctx = vm.createContext({});
vm.runInContext(math + world + main.slice(ini, fim) +
  `;globalThis.__C = { DIST_MIN, DIST_MAX, PITCH_MIN, PITCH_MAX, clampDist,
     clampPitch, margemPiso, pisoCamera, pisoSegmentoCamera, suavizarCamY, velocidadeCamera,
     bloqueiaSubida, passosVarredura, TAN_70,
     pisoComBorda, distForaRetangulo, pisoCopaArvore,
     PINCA_MIN_PX, alvoPinca, decairVelocidade, yCentroDirigivel, diferencaAngular,
     groundHeight, passoTransicaoCam, deveSeguirDirigivel, lateralDirigivel, passoSeguirCam, pitchExtraSubida, chaoFiltradoDirigivel, GIRO_CAM_MAX, get tMapData() { return tMapData; } };`, ctx);
const C = ctx.__C;
let pass = 0, fail = 0;
const t = (nome, f) => { try { f(); pass++; console.log('✓ ' + nome); }
  catch (e) { fail++; console.log('✗ ' + nome + ': ' + e.message); } };

t('clamps e velocidade proporcional: rua devagar, voo como antes, Shift x3', () => {
  assert(C.DIST_MIN >= 8 && C.DIST_MIN <= 20, 'DIST_MIN ' + C.DIST_MIN);
  assert.equal(C.DIST_MAX, 1400);
  assert.equal(C.clampDist(0), C.DIST_MIN);
  assert.equal(C.clampDist(1e9), C.DIST_MAX);
  assert.equal(C.clampDist(56), 56);
  assert.equal(C.clampDist(NaN), C.DIST_MAX);
  assert(C.PITCH_MIN <= 0 && C.PITCH_MIN >= -0.4, 'pitch min ' + C.PITCH_MIN);
  assert.equal(C.clampPitch(-2), C.PITCH_MIN);
  assert.equal(C.clampPitch(2), C.PITCH_MAX);
  assert.equal(C.clampPitch(0.18), 0.18); // vista 6 segue válida
  assert(C.velocidadeCamera(C.DIST_MIN, false) < 10, 'rua: ' + C.velocidadeCamera(12, false));
  assert.equal(C.velocidadeCamera(950, false), 85);
  assert.equal(C.velocidadeCamera(1400, true), 255);
  let ant = 0;
  for (let d = C.DIST_MIN; d <= 1400; d *= 1.3) {
    const v = C.velocidadeCamera(d, false);
    assert(v >= ant, 'velocidade caiu em ' + d); ant = v;
  }
});

t('piso do terreno e suavização: sobe na hora, desce sem tremer, nunca sob o piso', () => {
  // tMap zerado = mar: piso é só a margem
  assert.equal(C.groundHeight(0, 0), 0);
  assert(Math.abs(C.pisoCamera(0, 0, C.DIST_MIN) - C.margemPiso(C.DIST_MIN)) < 1e-9);
  assert(C.margemPiso(C.DIST_MIN) > 0.08 && C.margemPiso(C.DIST_MIN) <= 0.5,
    'margem perto cobre micro-relevo sem flutuar: ' + C.margemPiso(C.DIST_MIN));
  assert.equal(C.margemPiso(1400), 0.5); // longe, 500 m reais (relevo 1:1)
  // planalto sintético de 1000 m: piso acompanha o relevo em qualquer dist
  for (let i = 0; i < C.tMapData.length; i += 4) C.tMapData[i] = 1000;
  for (const d of [C.DIST_MIN, 56, 170, 950, 1400])
    assert(Math.abs(C.pisoCamera(10, -20, d) - (1 + C.margemPiso(d))) < 1e-9, // 1000 m = 1 km Y, sem 12x
      'piso a dist ' + d);
  assert.equal(C.suavizarCamY(null, 5, 8, 0.016), 8); // 1º frame já no piso
  assert.equal(C.suavizarCamY(5, 20, 8, 0.016), 20); // subida imediata
  const descida = C.suavizarCamY(20, 5, 3, 0.016);
  assert(descida < 20 && descida > 5, 'descida suavizada: ' + descida);
  assert.equal(C.suavizarCamY(20, 5, 19, 0.016), 19); // piso manda sempre
  let y = 30;
  for (let i = 0; i < 600; i++) y = C.suavizarCamY(y, 4, 3.5, 1 / 60);
  assert(Math.abs(y - 4) < 0.01, 'converge sem oscilar: ' + y);
});

t('inclinação 70°: penhasco bloqueia subida perto, serra e voo livres', () => {
  assert(Math.abs(C.TAN_70 - Math.tan(70 * Math.PI / 180)) < 1e-12);
  // rampa sintética: alt cresce 6000 m por texel (1,95 km) em +x
  // -> gradiente real ~3,07 km/km = ~72° (acima de 70, bloqueia; relevo 1:1)
  for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++)
    C.tMapData[(z * 512 + x) * 4] = (x - 200) * 6000;
  assert(C.bloqueiaSubida(100, 0, 1, 0, 12, 0.3), 'subida 72° perto devia bloquear');
  assert(!C.bloqueiaSubida(100, 0, -1, 0, 12, 0.3), 'descida é livre');
  assert(!C.bloqueiaSubida(100, 0, 0, 1, 12, 0.3), 'contorno é livre');
  assert(!C.bloqueiaSubida(100, 0, 1, 0, 950, 0.85), 'voo orbital longe não bloqueia');
  assert(!C.bloqueiaSubida(100, 0, 1, 0, 12, 1.2), 'orbital de cima não é 1ª pessoa');
  // rampa de 3000 m/texel (~57° reais): abaixo de 70, sobe
  for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++)
    C.tMapData[(z * 512 + x) * 4] = (x - 200) * 3000;
  assert(!C.bloqueiaSubida(100, 0, 1, 0, 12, 0.3), '57° devia subir');
});

t('varredura: substeps proporcionais ao deslocamento, sem túnel', () => {
  assert.equal(C.passosVarredura(0, 12), 1);
  // perto + Shift + joystick no dt máximo: ~2,4 km/frame -> passo <=0,36
  const nPerto = C.passosVarredura(2.4, 12);
  assert(2.4 / nPerto <= 0.36 + 1e-9, 'passo perto: ' + 2.4 / nPerto);
  // longe + Shift + joystick: ~28 km/frame -> passo <=3 km
  const nLonge = C.passosVarredura(28, 950);
  assert(28 / nLonge <= 3 + 1e-9, 'passo longe: ' + 28 / nLonge);
  assert(C.passosVarredura(10, 12) > C.passosVarredura(1, 12));
});

t('oclusão refinada: borda suave da casa, copa grande colide, longe sem parede', () => {
  // dentro da planta: teto cheio; na folga desce contínuo; além: nada
  assert.equal(C.pisoComBorda(10, 16, 0, 1.4), 16);
  const meio = C.pisoComBorda(10, 16, 0.7, 1.4);
  assert(meio > 10 && meio < 16, 'meio da folga: ' + meio);
  assert.equal(C.pisoComBorda(10, 16, 1.4, 1.4), -Infinity);
  assert.equal(C.pisoComBorda(10, 16, 50, 1.4), -Infinity); // sem parede invisível longe
  let ant = C.pisoComBorda(10, 16, 0, 1.4);
  for (let d = 0.1; d < 1.4; d += 0.1) { // deslize monotônico, sem salto
    const y = C.pisoComBorda(10, 16, d, 1.4);
    assert(y <= ant + 1e-9 && ant - y < 1.5, 'salto na borda em ' + d);
    ant = y;
  }
  // planta retangular: canto do telhado (3,4x2,85) dentro, lateral fora
  assert.equal(C.distForaRetangulo(3.4, 2.85, 3.4, 2.85), 0);
  assert(C.distForaRetangulo(0, 4, 3.4, 2.85) > 1);
  // árvore real grande (espécie 1, 30 m): topo 0,03 km colide no centro/borda
  const tam30 = 30 / (1.45 * 1.9) * 0.001;
  const copa = C.pisoCopaArvore(5, tam30, 1, 0);
  assert(Math.abs(copa - 5.03) < 1e-9, 'topo da copa: ' + copa);
  const raio = 0.62 * tam30 * 0.45;
  assert(Math.abs(C.pisoCopaArvore(5, tam30, 1, raio) - (5 + 0.75 * tam30 * 1.9)) < 1e-9,
    'borda da copa contínua');
  assert.equal(C.pisoCopaArvore(5, tam30, 1, raio + 0.01), -Infinity);
  assert.equal(C.pisoCopaArvore(5, 8 / 1.45 * 0.001, 0, 0), -Infinity); // 8 m não colide
});

t('toque refinado: pinça sem salto e inércia que para', () => {
  assert.equal(C.PINCA_MIN_PX, 24);
  // reancorar no limiar: mesmo distTarget, abertura dobrada = metade da dist
  assert.equal(C.alvoPinca(200, 100, 100), 200);
  assert.equal(C.alvoPinca(200, 100, 200), 100);
  assert.equal(C.alvoPinca(200, 100, 50), 400);
  assert.equal(C.alvoPinca(12, 24, 10000), C.DIST_MIN); // clamp sempre
  // inércia decai sem trocar de sinal e para
  let v = 2;
  for (let i = 0; i < 240; i++) { const n = C.decairVelocidade(v, 1 / 60); assert(n >= 0 && n <= v); v = n; }
  assert.equal(v, 0);
});

t('foco do dirigivel: alvo Y sobe com a altitude, transicao pelo caminho curto', () => {
  for (let i = 0; i < C.tMapData.length; i += 4) C.tMapData[i] = 0;
  const baixo = C.yCentroDirigivel({ wx: 0, wz: 0, altM: 60 });
  const alto = C.yCentroDirigivel({ wx: 0, wz: 0, altM: 1800 });
  assert(alto > baixo + 1.7, 'alvo nao acompanhou a subida: ' + baixo + ' -> ' + alto);
  assert(Math.abs(C.diferencaAngular(0.1, Math.PI * 2 - 0.1) - 0.2) < 1e-9);
  assert(Math.abs(C.diferencaAngular(-3, 3) - (Math.PI * 2 - 6)) < 1e-9);
});

t('segmento camera-alvo: morro no meio levanta a camera, plano nao mexe', () => {
  for (let i = 0; i < C.tMapData.length; i += 4) C.tMapData[i] = 0;
  assert(C.pisoSegmentoCamera(-42, 0, 0, 0, 2, 42) < 2, 'plano levantou');
  // morro de 1000 m (1 Y real) no meio do caminho
  for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++)
    C.tMapData[(z * 512 + x) * 4] = Math.abs(x - 245) < 3 ? 1000 : 0;
  const piso = C.pisoSegmentoCamera(-42, 0, 0, 0, 2, 42);
  assert(piso > 0.4, 'morro no meio nao levantou a camera: ' + piso);
  assert(piso <= 2 + 42, 'teto alvoY+dist: ' + piso);
});

t('D4-3 camera dirigivel: giro <=120/s, trava lateral, pitch e chao filtrado', () => {
  const [y1] = C.passoTransicaoCam(0, 0.34, Math.PI, 0.34, 0.05);
  assert(Math.abs(y1) <= C.GIRO_CAM_MAX * 0.05 + 1e-9, 'giro embarque ' + y1);
  assert(!C.deveSeguirDirigivel({ ativo: true, modo: 'dirigivel', joyX: 0.5, segDesdeToque: 9 }),
    'lateral nao realimenta');
  assert(!C.deveSeguirDirigivel({ ativo: true, modo: 'dirigivel', joyX: 0, segDesdeToque: 1 }),
    'toque recente cancela seguir');
  assert(C.deveSeguirDirigivel({ ativo: true, modo: 'dirigivel', joyX: 0.1, segDesdeToque: 3 }));
  assert(!C.deveSeguirDirigivel({ ativo: true, modo: 'dirigivel', joyX: 0, segDesdeToque: 9, ponteiros: 1 }),
    'dedo parado segurando nao deixa seguir');
  assert.equal(C.lateralDirigivel({ arrowleft: true }, null), 1, 'seta esquerda trava');
  assert.equal(C.lateralDirigivel({ arrowright: true }, null), 1, 'seta direita trava');
  assert.equal(C.lateralDirigivel({ a: true }, null), 1);
  assert.equal(C.lateralDirigivel({}, null), 0);
  assert.equal(C.lateralDirigivel({ a: true }, { x: 0.1 }), 0.1, 'joystick manda');
  assert(Math.abs(C.passoSeguirCam(0, 0, 0.05)) > 0, 'segue p/ tras do nariz');
  assert.equal(C.pitchExtraSubida(1000), -0.08);
  assert.equal(C.pitchExtraSubida(-1000), 0.08);
  const a = { wx: 0, wz: 0, chaoYF: 10 };
  assert(C.chaoFiltradoDirigivel(a, 0.05) < 10, 'desce suave tau 1,5');
  const b = { wx: 0, wz: 0, chaoYF: -5 };
  assert.equal(C.chaoFiltradoDirigivel(b, 0.05), C.groundHeight(0, 0), 'sobe na hora, sem furar');
});

console.log(`\n${pass} testes de câmera verdes, ${fail} falhas`);
process.exit(fail ? 1 : 0);

