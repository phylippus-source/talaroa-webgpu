import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(__dirname, 'src/main.js'), 'utf8');

// Só a construção modular (lógica pura): estágio por hash+época,
// crescimento dos módulos e altura de colisão. As asserções visuais/
// de string/draw call dos outros testes saíram na poda.
const trecho = src.slice(src.indexOf('const QUAL'), src.indexOf('function lerQualidadeSalva'));
const { hashCasa, progressoCasa, crescimentoModulo, estagioCasa, alturaCasa, ESTAGIOS_CASA } = eval(
  fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8') + trecho +
  ';({hashCasa,progressoCasa,crescimentoModulo,estagioCasa,alturaCasa,ESTAGIOS_CASA})');

let pass = 0;
const t = (n, f) => { f(); pass++; console.log('✓', n); };

t('construcao modular: estagio por hash+epoca, crescimento dos modulos, altura de colisao', () => {
  // Epoca 0 = so terreno; epoca 1 = todas prontas; no meio, mistura real.
  const hashes = Array.from({ length: 256 }, (_, i) => i / 256);
  assert(hashes.every(h => progressoCasa(h, 0) === 0 && progressoCasa(h, 1) === 1));
  assert(hashes.every(h => estagioCasa(h, 0) === 0 && estagioCasa(h, 1) === 5));
  assert.deepEqual(ESTAGIOS_CASA, ['terreno', 'fundação', 'estrutura', 'cobertura', 'anexo', 'pronta']);
  const meio = new Set(hashes.map(h => estagioCasa(h, 0.55)));
  assert(meio.size >= 4, 'epoca media sem mistura de estagios: ' + [...meio]);
  for (const h of hashes) {
    let ant = -1;
    for (let e = 0; e <= 1.001; e += 0.02) {
      const p = progressoCasa(h, e);
      assert(p >= ant && p >= 0 && p <= 1, 'progresso nao monotonico');
      ant = p;
    }
  }
  // Janelas dos modulos: fundacao pronta antes da cobertura nascer,
  // anexo so no fim, tudo 0 no terreno e 1 na pronta.
  assert.equal(crescimentoModulo(0.25, 0), 1);
  assert.equal(crescimentoModulo(0.55, 2), 0);
  assert.equal(crescimentoModulo(0.79, 3), 0);
  assert.equal(crescimentoModulo(0.79, 4), 0);
  for (let m = 0; m < 5; m++) {
    assert.equal(crescimentoModulo(0, m), 0);
    assert.equal(crescimentoModulo(1, m), 1);
  }
  // Hash da posicao: estavel, em [0,1), quantizado p/ float32 exato.
  for (const [x, z] of [[232.7, 95.3], [0, 0], [-311.1, 70.7]]) {
    const h = hashCasa(x, z);
    assert(h >= 0 && h < 1 && h === hashCasa(x, z));
    assert(Math.abs(h * 256 - Math.round(h * 256)) < 1e-9, 'hash nao quantizado');
  }
  // Colisao acompanha a obra: terreno livre, fundacao baixa, pronta 4,9.
  assert(hashes.every(h => alturaCasa(h, 0) === 0));
  assert(hashes.every(h => Math.abs(alturaCasa(h, 1) - 4.9) < 1e-9), 'pronta nao volta a 4,9');
  assert(alturaCasa(0, 0.09) < 0.7 && alturaCasa(0, 0.09) > 0.4, 'fundacao com altura de parede');
  for (const h of hashes) {
    let ant = 0;
    for (let e = 0; e <= 1.001; e += 0.02) {
      const a = alturaCasa(h, e);
      assert(a >= ant - 1e-12, 'altura de colisao regrediu');
      ant = a;
    }
  }
});
// Bug real 23/12 (G52): pousado, joystick era ignorado e toque curto
// no subir re-pousava na hora — dirigivel "grudado". Fluxo completo
// pousado -> decolagem (joystick) -> voo -> pouso (descer) na fisica
// pura real, com REF_SITES minimo (so as ancoras dos portos importam).
t('dirigivel: joystick decola pousado, toque no subir nao re-pousa, descer pousa', () => {
  const bloco = src.slice(src.indexOf('// AVATAR_PURO_INICIO'),
    src.indexOf('// AVATAR_PURO_FIM'));
  const REF = Array.from({ length: 8 }, (_, i) => ({ wx: i * 100, wz: i * 50 }));
  const { PORTOS, passoDirigivel } = eval(
    fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8') +
    ';const REF_SITES=' + JSON.stringify(REF) + ';' + bloco +
    ';({PORTOS,passoDirigivel})');
  const novo = () => ({ wx: PORTOS[0].wx, wz: PORTOS[0].wz, vx: 0, vz: 0,
    altM: 60, vAlt: 0, rumo: 0, pousado: true, cargaKg: 240 });
  const dt = 1 / 30;
  // Pousado sem comando: fica pousado e parado.
  let a = novo();
  for (let i = 0; i < 90; i++) passoDirigivel(a, { x: 0, z: 0 }, dt);
  assert(a.pousado && a.wx === PORTOS[0].wx, 'pousado andou sozinho');
  // Joystick empurrado pousado: decola e sai do lugar (o bug do G52).
  for (let i = 0; i < 90; i++) passoDirigivel(a, { x: 0, z: 1 }, dt);
  assert(!a.pousado, 'joystick nao decolou o dirigivel pousado');
  assert(Math.hypot(a.wx - PORTOS[0].wx, a.wz - PORTOS[0].wz) > 3,
    'decolou mas nao saiu do lugar');
  assert(a.altM > 85, 'nao ganhou altura: ' + a.altM);
  // Toque curto no subir (0,2 s) e solta: nao re-pousa na hora.
  a = novo();
  for (let i = 0; i < 6; i++) passoDirigivel(a, { x: 0, z: 0, subir: 1 }, dt);
  for (let i = 0; i < 90; i++) passoDirigivel(a, { x: 0, z: 0 }, dt);
  assert(!a.pousado && a.altM > 60, 'toque no subir re-pousou: alt=' + a.altM);
  // Descer comandado perto do porto, devagar: pousa.
  a = novo(); a.pousado = false; a.altM = 120; a.vAlt = 0;
  for (let i = 0; i < 300 && !a.pousado; i++)
    passoDirigivel(a, { x: 0, z: 0, descer: 1 }, dt);
  assert(a.pousado && a.altM === 60, 'descer nao pousou no porto');
});
console.log(pass + ' testes Besiege verdes');
