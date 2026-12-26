import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const codigo = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8');
const W = eval(codigo + `;({ ILHA_PEQUENA, modoIlhaDaUrl, mascaraFolhaIlha,
  eixoRioIlha, distRioIlha, alturaIlhaPequenaM, areaIlhaPequenaKm2,
  terraIlhaPequena, estadoTransicaoRecorte, REF_SITES,
  get modoIlhaPequena() { return modoIlhaPequena; },
  set modoIlhaPequena(v) { modoIlhaPequena = v; } })`);

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}
console.log('=== Test Ilha Pequena ===\n');

test('flag: padrao pequeno, ?ilha=grande volta, lixo cai no padrao', () => {
  assert.equal(W.modoIlhaDaUrl(''), true);
  assert.equal(W.modoIlhaDaUrl('?ilha=pequena'), true);
  assert.equal(W.modoIlhaDaUrl('?ilha=grande'), false);
  assert.equal(W.modoIlhaDaUrl('?hora=14&ilha=grande&qualidade=alto'), false);
  assert.equal(W.modoIlhaDaUrl('?ilha=lixo'), true);
});

test('area menor que Paqueta (~1,7 km2) e nao sumiu', () => {
  const area = W.areaIlhaPequenaKm2();
  console.log(`  area=${area.toFixed(3)} km2`);
  assert(area > 0.5 && area < 1.7, `area ${area}`);
});

test('mar cercando: anel fora da folha todo abaixo do mar', () => {
  for (let i = 0; i < 360; i++) {
    const a = i / 360 * Math.PI * 2;
    const x = Math.cos(a) * 900, z = Math.sin(a) * 700;
    assert(W.alturaIlhaPequenaM(x, z) < W.ILHA_PEQUENA.marYM,
      `terra fora da folha em ${x},${z}`);
  }
  assert(W.alturaIlhaPequenaM(0, 0) > 0, 'praca em terra');
});

test('rio central continuo ligando os dois mares', () => {
  for (let x = -560; x <= 560; x += 20) {
    if (Math.abs(x) < 16) continue; // aterro da avenida
    const z = W.eixoRioIlha(x);
    assert(W.alturaIlhaPequenaM(x, z) < W.ILHA_PEQUENA.rioYM,
      `rio interrompido em x=${x} h=${W.alturaIlhaPequenaM(x, z)}`);
  }
});

test('unica cidade Kuralis; canone das outras intacto', () => {
  assert.deepEqual(W.ILHA_PEQUENA.cidades, ['Kuralis']);
  assert.equal(W.REF_SITES.length, 8);
});

test('reversivel: modo ligado forca recorte pleno; desligado, original', () => {
  W.modoIlhaPequena = true;
  const pequeno = W.estadoTransicaoRecorte(950, 0, 0);
  assert.equal(pequeno.t, 1);
  assert(pequeno.distLocalM <= 2400);
  W.modoIlhaPequena = false;
  const grande = W.estadoTransicaoRecorte(950, 0, 0);
  assert.equal(grande.t, 0);
});

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
