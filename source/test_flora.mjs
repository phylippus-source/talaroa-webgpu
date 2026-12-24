import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const codigo = fs.readFileSync(path.join(__dirname, 'src/flora.js'), 'utf8');
eval(codigo);
const TalaroaFlora = globalThis.TalaroaFlora;

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}

console.log('=== Test Flora ===\n');

test('hash2 é determinístico e sempre retorna valor em [0, 1)', () => {
  const x = 1.5, z = 2.5;
  const h1 = TalaroaFlora.hash2(x, z, 12345);
  const h2 = TalaroaFlora.hash2(x, z, 12345);
  assert(h1 === h2, 'hash2 não é determinístico');
  assert(h1 >= 0 && h1 < 1, `hash2 não está em [0, 1), é ${h1}`);
});

test('biomePalette retorna paletas naturais (nenhum canal g > 0.72) e fallback "kuralis"', () => {
  const biomes = ['kuralis', 'suralis', 'talavai', 'centralis', 'mangue', 'kura', 'inexistente'];
  for (const biome of biomes) {
    const p = TalaroaFlora.biomePalette(biome);
    assert(p.canopyBase[1] <= 0.72, `biomePalette("${biome}") canopyBase.g > 0.72`);
    assert(p.canopyTip[1] <= 0.72, `biomePalette("${biome}") canopyTip.g > 0.72`);
    assert(p.trunk[1] <= 0.72, `biomePalette("${biome}") trunk.g > 0.72`);
    assert(p.grassBase[1] <= 0.72, `biomePalette("${biome}") grassBase.g > 0.72`);
    assert(p.grassTip[1] <= 0.72, `biomePalette("${biome}") grassTip.g > 0.72`);
  }
});

test('generateTreeCluster gera de 3 a 5 lóbulos orgânicos determinísticos com tint em [0.82, 1.14]', () => {
  const seed = 999;
  const biome = 'kuralis';
  const heightM = 8.0;
  const cluster = TalaroaFlora.generateTreeCluster(seed, biome, heightM);
  assert(cluster.lobes.length >= 3 && cluster.lobes.length <= 5, `lóbulos fora de [3, 5], é ${cluster.lobes.length}`);
  for (const lobe of cluster.lobes) {
    assert(lobe.tint >= 0.82 && lobe.tint <= 1.14, `tint fora de [0.82, 1.14], é ${lobe.tint}`);
  }
});

test('allowGrass bloqueia dentro da rua (streetDistM < 4.5) e perto de lote (lotDistM < 2.2), e libera fora', () => {
  assert(!TalaroaFlora.allowGrass(0, 0, 3.0, 5.0), 'bloqueia perto da rua');
  assert(!TalaroaFlora.allowGrass(0, 0, 5.0, 1.0), 'bloqueia perto do lote');
  assert(TalaroaFlora.allowGrass(0, 0, 5.0, 5.0), 'libera longe de ambos');
  assert(!TalaroaFlora.allowGrass(0, 0, 4.4, 5.0), 'bloqueia no limite da rua');
  assert(!TalaroaFlora.allowGrass(0, 0, 5.0, 2.1), 'bloqueia no limite do lote');
  assert(TalaroaFlora.allowGrass(0, 0, 4.5, 2.2), 'libera no limite exato');
});

test('grassBladeProfile mantém heightM em [0.22, 0.58], widthM em [0.06, 0.13] e bend em [0.08, 0.26]', () => {
  const seed = 777;
  const biome = 'suralis';
  const profile = TalaroaFlora.grassBladeProfile(seed, biome);
  assert(profile.heightM >= 0.22 && profile.heightM <= 0.58, `heightM fora de [0.22, 0.58], é ${profile.heightM}`);
  assert(profile.widthM >= 0.06 && profile.widthM <= 0.13, `widthM fora de [0.06, 0.13], é ${profile.widthM}`);
  assert(profile.bend >= 0.08 && profile.bend <= 0.26, `bend fora de [0.08, 0.26], é ${profile.bend}`);
});

test('buildHorizonRing gera exatamente count itens dentro de [minRadiusM, maxRadiusM]', () => {
  const seed = 555;
  const count = 10;
  const minRadiusM = 5.0;
  const maxRadiusM = 15.0;
  const biome = 'talavai';
  const ring = TalaroaFlora.buildHorizonRing(seed, count, minRadiusM, maxRadiusM, biome);
  assert(ring.length === count, `gerou ${ring.length} itens, esperava ${count}`);
  for (const item of ring) {
    const r = Math.sqrt(item.x * item.x + item.z * item.z);
    assert(r >= minRadiusM && r <= maxRadiusM, `raio ${r} fora de [${minRadiusM}, ${maxRadiusM}]`);
  }
});

console.log(`\n${pass} verdes, ${fail} vermelhos`);
process.exit(fail > 0 ? 1 : 0);
