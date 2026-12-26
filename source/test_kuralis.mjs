import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('src/kuralis.js', import.meta.url), 'utf-8');
const puro = src.slice(src.indexOf('KURALIS_PURO_INICIO'), src.indexOf('// KURALIS_PURO_FIM'));
const C = vm.runInNewContext('//' + puro +
  ';({ FOTO_ALVO_KURALIS, ENTRADA_KURALIS, olharPrimeiraPessoa, especieArvoreKuralis, paletaCasaKuralis, ANEIS_FUNDO_KURALIS, exageroFundoKuralis, nevoaFundoKuralis, corFundoKuralis, suavizarAltFundoKuralis, calorSolKuralis })');
test('foto alvo fixa: praca, 14h, recorte pleno', () => {
  assert.equal(C.FOTO_ALVO_KURALIS.hora, 14);
  assert.equal(C.FOTO_ALVO_KURALIS.dist, 14);
  assert.equal(C.FOTO_ALVO_KURALIS.epoca, 1);
  assert.equal(C.FOTO_ALVO_KURALIS.pitch, 0.12); // horizonte no quadro
});
test('especies cobrem as 3 faixas sem sair de 0..2', () => {
  const vistas = new Set();
  for (let i = 0; i < 100; i++) vistas.add(C.especieArvoreKuralis(i / 100));
  assert.deepEqual([...vistas].sort(), [0, 1, 2]);
});
test('paleta sempre uma das 4 cores', () => {
  for (let i = 0; i < 100; i++)
    assert.equal(C.paletaCasaKuralis(i / 100).length, 3);
});
test('fundo: aneis crescem, exagero e nevoa monotonos com teto', () => {
  for (let i = 1; i < C.ANEIS_FUNDO_KURALIS.length; i++)
    assert.ok(C.ANEIS_FUNDO_KURALIS[i] > C.ANEIS_FUNDO_KURALIS[i - 1]);
  assert.equal(C.exageroFundoKuralis(550), 1);
  assert.equal(C.exageroFundoKuralis(30000), 1); // altura real 1:1, sem exagero
  assert.ok(C.nevoaFundoKuralis(600) < C.nevoaFundoKuralis(20000));
  assert.ok(C.nevoaFundoKuralis(45000) >= 0.80); // longe derrete no ceu, sem parede verde
  assert.ok(C.nevoaFundoKuralis(9000) < 0.65); // serra media ainda legivel
  assert.ok(C.nevoaFundoKuralis(600) <= 0.20); // serra legivel, nao cor do ceu
});
test('luz: sol esquenta com o tom sem estourar', () => {
  const seco = C.calorSolKuralis(0), umido = C.calorSolKuralis(1);
  assert.ok(umido[0] > seco[0] && umido[2] < seco[2]);
  assert.ok(umido.every(v => v > 0.4 && v < 1.35));
});

test('entrada 1a pessoa: avenida sul, olho 1,7 m, olhar p/ norte', () => {
  assert.equal(C.ENTRADA_KURALIS.x, 0);
  assert.equal(C.ENTRADA_KURALIS.z, 190);
  assert.equal(C.ENTRADA_KURALIS.olhoM, 1.7);
  const f = C.olharPrimeiraPessoa(0, 0);
  assert.ok(Math.abs(f[0]) < 1e-9 && Math.abs(f[2] + 1) < 1e-9); // norte
  assert.ok(C.olharPrimeiraPessoa(0, 0.3)[1] > 0); // pitchOlho sobe
});

test('fundo nunca branco: azul-verde escuro mesmo com neve clara', () => {
  const c = C.corFundoKuralis([0.95, 0.97, 1.0]);
  assert.ok(c.every(v => v < 0.45));
  assert.ok(c[1] > c[2] && c[2] > c[0]); // verde > azul, sem turquesa
});
test('inclinacao suave: entrada plena e altitude do fundo real 1:1', () => {
  assert.equal(C.ENTRADA_KURALIS.dist, 12); // DIST_MIN: recorte pleno, sem transicao
  assert.ok(Math.abs(C.suavizarAltFundoKuralis(10) - 10) < 0.01); // perto: identidade
  assert.equal(C.suavizarAltFundoKuralis(1000), 1000); // sem compressao/exagero
  assert.ok(C.suavizarAltFundoKuralis(2000) > C.suavizarAltFundoKuralis(1000)); // monotona
  assert.ok(C.suavizarAltFundoKuralis(-100) < 0);
});
