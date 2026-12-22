// Testes da câmera exploradora (22/12/2026): só a lógica que decide —
// clamp, colisão, velocidade, near/FOV/névoa. Extrai o bloco puro real
// do main.js entre sentinelas, sobre math+world reais, sem DOM/WebGL e
// sem generateWorld (tMap sintético basta p/ o piso).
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
     clampPitch, margemPiso, pisoCamera, suavizarCamY, velocidadeCamera,
     nearCamera, meiaFov, faixaNevoa, tamanhoPatch, fracaoMedidor,
     alvoTerrenoY, bloqueiaSubida, passosVarredura, TAN_70,
     quedaBorda, pisoComBorda, distForaRetangulo, pisoCopaArvore,
     PINCA_MIN_PX, alvoPinca, respostaJoystick, decairVelocidade, passoRoda,
     groundHeight, get tMapData() { return tMapData; } };`, ctx);
const C = ctx.__C;
let pass = 0, fail = 0;
const t = (nome, f) => { try { f(); pass++; console.log('✓ ' + nome); }
  catch (e) { fail++; console.log('✗ ' + nome + ': ' + e.message); } };

t('clamps: DIST_MIN honesto p/ os props (8-20), teto e pitch de horizonte', () => {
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
  // nenhum clamp de distância/pitch com literal antigo fora do bloco puro
  const fora = main.slice(0, ini) + main.slice(fim);
  assert(!/clamp\([^)]*,\s*170\s*,\s*1400\)/.test(fora), 'clamp 170-1400 residual');
  assert(!/clamp\([^)]*0\.15,\s*1\.45\)/.test(fora), 'clamp pitch antigo residual');
});

t('colisão: piso = terreno + margem proporcional, amostrado ao redor', () => {
  // tMap zerado = mar: piso é só a margem
  assert.equal(C.groundHeight(0, 0), 0);
  assert(Math.abs(C.pisoCamera(0, 0, C.DIST_MIN) - C.margemPiso(C.DIST_MIN)) < 1e-9);
  assert(C.margemPiso(C.DIST_MIN) > 0.28 && C.margemPiso(C.DIST_MIN) < 6,
    'margem perto cobre micro-relevo sem flutuar: ' + C.margemPiso(C.DIST_MIN));
  assert.equal(C.margemPiso(1400), 6); // longe, margem de sempre
  // planalto sintético de 1000 m: piso acompanha o relevo em qualquer dist
  for (let i = 0; i < C.tMapData.length; i += 4) C.tMapData[i] = 1000;
  for (const d of [C.DIST_MIN, 56, 170, 950, 1400])
    assert(Math.abs(C.pisoCamera(10, -20, d) - (12 + C.margemPiso(d))) < 1e-9,
      'piso a dist ' + d);
});

t('colisão suavizada: sobe na hora, desce sem tremer, nunca sob o piso', () => {
  assert.equal(C.suavizarCamY(null, 5, 8, 0.016), 8); // 1º frame já no piso
  assert.equal(C.suavizarCamY(5, 20, 8, 0.016), 20); // subida imediata
  const descida = C.suavizarCamY(20, 5, 3, 0.016);
  assert(descida < 20 && descida > 5, 'descida suavizada: ' + descida);
  assert.equal(C.suavizarCamY(20, 5, 19, 0.016), 19); // piso manda sempre
  let y = 30;
  for (let i = 0; i < 600; i++) y = C.suavizarCamY(y, 4, 3.5, 1 / 60);
  assert(Math.abs(y - 4) < 0.01, 'converge sem oscilar: ' + y);
});

t('velocidade proporcional: rua devagar, voo como antes, Shift x3', () => {
  assert(C.velocidadeCamera(C.DIST_MIN, false) < 10, 'rua: ' + C.velocidadeCamera(12, false));
  assert.equal(C.velocidadeCamera(950, false), 85);
  assert.equal(C.velocidadeCamera(1400, true), 255);
  let ant = 0;
  for (let d = C.DIST_MIN; d <= 1400; d *= 1.3) {
    const v = C.velocidadeCamera(d, false);
    assert(v >= ant, 'velocidade caiu em ' + d); ant = v;
  }
});

t('near dinâmico e far fixo no código (oceano +-4000 não corta)', () => {
  assert(Math.abs(C.nearCamera(C.DIST_MIN) - 0.24) < 1e-9);
  assert.equal(C.nearCamera(50), 1);
  assert.equal(C.nearCamera(1400), 1);
  assert(main.includes('near = nearCamera(S.dist), far = 4000'), 'far mexeu');
});

t('FOV: retrato alarga ao descer (casa cabe), paisagem/longe intactos', () => {
  const retrato = 0.45; // Moto G52 em pé, aprox.
  assert(Math.abs(C.meiaFov(950, retrato) - 0.45) < 1e-9);
  assert(Math.abs(C.meiaFov(170, retrato) - 0.45) < 1e-9);
  assert(Math.abs(C.meiaFov(C.DIST_MIN, 16 / 9) - 0.45) < 1e-9);
  const meia = C.meiaFov(C.DIST_MIN, retrato);
  assert(meia > 0.58 && meia <= 0.62, 'meia-FOV perto: ' + meia);
  const larguraVisivel = 2 * C.DIST_MIN * Math.tan(meia) * retrato;
  assert(larguraVisivel > 6.6, 'casa de 6,6 não cabe: ' + larguraVisivel);
  let ant = 0;
  for (let d = 1400; d >= C.DIST_MIN; d /= 1.3) { // descendo, FOV só alarga
    const m = C.meiaFov(d, retrato);
    assert(m >= ant - 1e-12, 'FOV estreitou descendo em ' + d); ant = m;
  }
});

t('névoa/patch/medidor: perto contidos, longe idênticos ao de antes', () => {
  assert.deepEqual([...C.faixaNevoa(950)], [120, 420]);
  assert.deepEqual([...C.faixaNevoa(170)], [120, 420]);
  const [iniPerto, fimPerto] = C.faixaNevoa(C.DIST_MIN);
  assert(iniPerto < 12 && fimPerto >= 50 && fimPerto < 420,
    'faixa perto: ' + iniPerto + '-' + fimPerto);
  assert.equal(C.tamanhoPatch(C.DIST_MIN), 30);
  assert(Math.abs(C.tamanhoPatch(200) - 220) < 1e-9);
  assert.equal(C.fracaoMedidor(C.DIST_MIN), 0);
  assert.equal(C.fracaoMedidor(C.DIST_MAX), 1);
  assert(C.fracaoMedidor(56) > 0 && C.fracaoMedidor(56) < C.fracaoMedidor(950));
});

t('LOD não encolheu: anéis do Baixo intactos (célula de 125 km)', () => {
  assert(main.includes('lodPerto:420, lodLonge:1050, lodSome:1950'),
    'anéis LOD do Baixo mudaram');
});

t('alvo = média centro+4 bordas; piso continua máximo', () => {
  // planalto sintético do teste de colisão ainda vale (1000 m -> Y 12)
  assert(Math.abs(C.alvoTerrenoY(10, -20, 12) - 12) < 1e-9);
  assert(Math.abs(C.alvoTerrenoY(10, -20, 950) - 12) < 1e-9);
});

t('inclinação 70°: penhasco bloqueia subida perto, serra e voo livres', () => {
  assert(Math.abs(C.TAN_70 - Math.tan(70 * Math.PI / 180)) < 1e-12);
  // rampa sintética: alt cresce 600 m por texel (1,95 km) em +x
  // -> gradiente visual ~3,7 Y/km = ~75° (acima de 70, bloqueia)
  for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++)
    C.tMapData[(z * 512 + x) * 4] = (x - 200) * 600;
  assert(C.bloqueiaSubida(100, 0, 1, 0, 12, 0.3), 'subida 75° perto devia bloquear');
  assert(!C.bloqueiaSubida(100, 0, -1, 0, 12, 0.3), 'descida é livre');
  assert(!C.bloqueiaSubida(100, 0, 0, 1, 12, 0.3), 'contorno é livre');
  assert(!C.bloqueiaSubida(100, 0, 1, 0, 950, 0.85), 'voo orbital longe não bloqueia');
  assert(!C.bloqueiaSubida(100, 0, 1, 0, 12, 1.2), 'orbital de cima não é 1ª pessoa');
  // rampa de 300 m/texel (~61° visuais): abaixo de 70, sobe
  for (let z = 0; z < 512; z++) for (let x = 0; x < 512; x++)
    C.tMapData[(z * 512 + x) * 4] = (x - 200) * 300;
  assert(!C.bloqueiaSubida(100, 0, 1, 0, 12, 0.3), '61° devia subir');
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
  // a varredura e a colisão com casas estão ligadas no movimento real
  assert(main.includes('S.pisoVarredura = Math.max(S.pisoVarredura'));
  assert(main.includes('function pisoCasas(wx, wz)'));
  assert(main.includes('bloqueiaSubida(S.centerX + sx'));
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
  // árvore grande (espécie 1, tam 3): topo ~8,3 colide no centro e na borda
  const copa = C.pisoCopaArvore(5, 3, 1, 0);
  assert(copa > 13 && copa < 13.6, 'topo da copa: ' + copa);
  const raio = 0.62 * 3 * 0.45;
  assert(Math.abs(C.pisoCopaArvore(5, 3, 1, raio) - (5 + 0.75 * 3 * 1.9)) < 1e-9,
    'borda da copa contínua');
  assert.equal(C.pisoCopaArvore(5, 3, 1, raio + 2), -Infinity);
  assert.equal(C.pisoCopaArvore(5, 1, 0, 0), -Infinity); // pequena/arbusto não colide
  // ligação real: sem gate de regime, hash de árvores no frame e na varredura
  assert(!main.includes("if (!regimePertoChao(S.dist, S.pitch)) return -Infinity"),
    'gate de regime voltou p/ casas');
  assert(main.includes('function pisoArvores(wx, wz)'));
  assert((main.match(/pisoArvores\(/g) || []).length >= 3, 'pisoArvores fora do frame/varredura');
  assert(main.includes('distForaRetangulo(lx, lz, 3.4, 2.85)'), 'planta retangular desligada');
});

t('toque refinado: pinça sem salto, joystick fino, inércia e roda', () => {
  assert.equal(C.PINCA_MIN_PX, 24);
  // reancorar no limiar: mesmo distTarget, abertura dobrada = metade da dist
  assert.equal(C.alvoPinca(200, 100, 100), 200);
  assert.equal(C.alvoPinca(200, 100, 200), 100);
  assert.equal(C.alvoPinca(200, 100, 50), 400);
  assert.equal(C.alvoPinca(12, 24, 10000), C.DIST_MIN); // clamp sempre
  assert(main.includes('S.pinchStart < PINCA_MIN_PX'), 'limiar da pinça desligado');
  // joystick: deadzone neutra, fino no meio, total = 1, monotônico
  assert.equal(C.respostaJoystick(0.1), 0);
  assert.equal(C.respostaJoystick(0.15), 0);
  assert(C.respostaJoystick(0.5) > 0.2 && C.respostaJoystick(0.5) < 0.5,
    'meio do curso fino: ' + C.respostaJoystick(0.5));
  assert.equal(C.respostaJoystick(1), 1);
  assert.equal(C.respostaJoystick(3), 1);
  // inércia decai sem trocar de sinal e para
  let v = 2;
  for (let i = 0; i < 240; i++) { const n = C.decairVelocidade(v, 1 / 60); assert(n >= 0 && n <= v); v = n; }
  assert.equal(v, 0);
  // roda: pixel, linha (Firefox) e pinça de trackpad na mesma escala
  assert(Math.abs(C.passoRoda(100, 0, false) - Math.exp(0.1)) < 1e-12);
  assert(Math.abs(C.passoRoda(3, 1, false) - Math.exp(0.099)) < 1e-12);
  assert(C.passoRoda(-10, 0, true) < C.passoRoda(-10, 0, false));
  // WASD/teclas/vistas intactos (a inércia não pode roubar o teclado)
  assert(main.includes("S.keys['w']") && main.includes("e.key === '0'") &&
    main.includes("ajustarEpoca(e.key === '.' ? 0.05 : -0.05)"));
});

console.log(`\n${pass} testes de câmera verdes, ${fail} falhas`);
process.exit(fail ? 1 : 0);
