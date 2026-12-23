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
console.log(pass + ' teste Besiege verde');
