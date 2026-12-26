import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('src/kuralis.js', import.meta.url), 'utf-8');
const puro = src.slice(src.indexOf('KURALIS_PURO_INICIO'), src.indexOf('// KURALIS_PURO_FIM'));
const C = vm.runInNewContext('//' + puro +
  ';({ FOTO_ALVO_KURALIS, especieArvoreKuralis, paletaCasaKuralis })');
test('foto alvo fixa: praca, 14h, recorte pleno', () => {
  assert.equal(C.FOTO_ALVO_KURALIS.hora, 14);
  assert.equal(C.FOTO_ALVO_KURALIS.dist, 14);
  assert.equal(C.FOTO_ALVO_KURALIS.epoca, 1);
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
