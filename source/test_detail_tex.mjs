import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
eval(fs.readFileSync(path.join(__dirname, 'src/detail_tex.js'), 'utf8'));
const D = globalThis.TalaroaDetailTex;

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}

console.log('=== Test DetailTex ===\n');

test('heightAt e mottlingAt ficam em [0, 1] e são periódicos (tileable)', () => {
  const h0 = D.heightAt(0.15, 0.27);
  const h1 = D.heightAt(1.15, 2.27);
  assert(h0 >= 0 && h0 <= 1, 'heightAt fora de [0,1]');
  assert(Math.abs(h0 - h1) < 1e-6, `não periódico: ${h0} vs ${h1}`);
  const m0 = D.mottlingAt(0.31, 0.77);
  const m1 = D.mottlingAt(1.31, 3.77);
  assert(m0 >= 0 && m0 <= 1, 'mottlingAt fora de [0,1]');
  assert(Math.abs(m0 - m1) < 1e-6, `mottling não periódico: ${m0} vs ${m1}`);
});

test('buildDetailRGBA(64) gera RGBA8 variado e sem NaN', () => {
  const data = D.buildDetailRGBA(64);
  assert(data instanceof Uint8Array && data.length === 64 * 64 * 4, 'tamanho inválido');
  let minB = 255, maxB = 0, minA = 255, maxA = 0, minR = 255, maxR = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < minR) minR = data[i]; if (data[i] > maxR) maxR = data[i];
    if (data[i + 2] < minB) minB = data[i + 2]; if (data[i + 2] > maxB) maxB = data[i + 2];
    if (data[i + 3] < minA) minA = data[i + 3]; if (data[i + 3] > maxA) maxA = data[i + 3];
  }
  assert(maxB - minB > 40, `altura B sem contraste: ${minB}..${maxB}`);
  assert(maxA - minA > 30, `mottling A sem contraste: ${minA}..${maxA}`);
  assert(maxR - minR > 20, `normal R sem variação: ${minR}..${maxR}`);
});

test('Determinismo entre chamadas iguais', () => {
  const a = D.buildDetailRGBA(64);
  const b = D.buildDetailRGBA(64);
  assert.deepEqual(a, b);
});

console.log(`\n${pass} verdes, ${fail} vermelhos`);
process.exit(fail ? 1 : 0);
