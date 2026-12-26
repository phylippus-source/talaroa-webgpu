import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const codigo = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8');
const mainSrc = fs.readFileSync(path.join(__dirname, 'src/main.js'), 'utf8');
const W = eval(codigo + `;({ ILHA_PEQUENA, modoIlhaDaUrl, mascaraFolhaIlha,
  eixoRioIlha, distRioIlha, alturaIlhaPequenaM, areaIlhaPequenaKm2,
  terraIlhaPequena, estadoTransicaoRecorte, REF_SITES, FAVO,
  centroHexFavo, celulaHexFavo, distBordaHexFavo, distRotaEntradaFavo,
  mascaraRuaRecorte, layoutAutoralRecorte, layoutProceduralRecorte,
  MORROS_ILHA,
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

test('favo: praca e celula central, borda/vertice/vizinha certos', () => {
  const c = W.celulaHexFavo(0, 0);
  assert.equal(c.q, 0); assert.equal(c.r, 0);
  assert(Math.abs(c.dBorda - W.FAVO.apotema) < 1e-9);
  assert(W.distBordaHexFavo(32.9, 0) < 0.1, 'lado leste na borda');
  assert(W.distBordaHexFavo(0, 38) < 0.1, 'vertice sul na borda');
  const v = W.centroHexFavo(1, 0);
  assert(Math.abs(v.x - 65.818) < 0.01 && v.z === 0);
  assert(W.distBordaHexFavo(v.x, v.z) > 32, 'centro da vizinha longe da rua');
});

test('rota Y: entrada 190 bifurca e chega ao vertice da praca', () => {
  assert.equal(W.distRotaEntradaFavo(0, 190), 0);
  assert.equal(W.distRotaEntradaFavo(32.9, 114), 0);
  assert.equal(W.distRotaEntradaFavo(-32.9, 114), 0);
  assert.equal(W.distRotaEntradaFavo(0, 38), 0);
  assert(W.distRotaEntradaFavo(0, 114) > 20, 'miolo do Y fora da rota');
});

test('rua favo na pequena; grade ortogonal intacta na grande', () => {
  W.modoIlhaPequena = true;
  assert(W.mascaraRuaRecorte(32.9, 0) > 0.9, 'borda hex e rua');
  assert(W.mascaraRuaRecorte(65.8, 0) < 0.05, 'centro da celula nao e rua');
  assert(W.mascaraRuaRecorte(0, 170) > 0.9, 'rota Y e avenida');
  assert(W.mascaraRuaRecorte(-380, -190) < 0.05, 'morro sem rua');
  W.modoIlhaPequena = false;
  assert(W.mascaraRuaRecorte(0, 100) > 0.9, 'avenida em cruz na grande');
  assert(W.mascaraRuaRecorte(32, 32) < 0.05, 'miolo do quarteirao na grande');
});

test('casas favo: terra, fora de rua/rio/rota, caps respeitados', () => {
  W.modoIlhaPequena = true;
  for (const nivel of ['baixo', 'medio', 'alto']) {
    const L = W.layoutAutoralRecorte(nivel);
    assert(L.casas.length <= L.caps.casas);
    assert(L.instancias <= 174, 'reserva do recorte');
    for (const c of L.casas) {
      assert(W.terraIlhaPequena(c.x, c.z), `casa fora de terra ${c.x},${c.z}`);
      assert(W.mascaraRuaRecorte(c.x, c.z) <= 0.05, 'casa na rua');
      assert(W.distRotaEntradaFavo(c.x, c.z) >= 13, 'casa na rota');
    }
    assert(L.agro.length >= 6 && Math.abs(L.agro[0].x - 98.7) < 0.01,
      'galpao no centro hexagonal SE');
  }
  const E = W.layoutProceduralRecorte(1, 0, 'alto',
    { alt: 3, moist: 0.75, river: 0 });
  for (const c of E.casas)
    assert(W.terraIlhaPequena(c.x, c.z) &&
      W.mascaraRuaRecorte(c.x, c.z) <= 0.05, 'entorno favo limpo');
  W.modoIlhaPequena = false;
});

test('vasos chegam ao rio principal e escavam abaixo do nivel', () => {
  for (const [x, z] of [[-150, 120], [190, 210], [-240, 140], [240, 215]]) {
    assert(W.distRioIlha(x, z).principal < 30,
      `vaso nao chega em ${x},${z}: ${W.distRioIlha(x, z).principal}`);
    assert(W.alturaIlhaPequenaM(x, z) < W.ILHA_PEQUENA.rioYM,
      `foz do vaso acima do rio em ${x},${z}`);
  }
});

test('morros reais 18-25 m, praca/rota baixas, sem exagero', () => {
  let max = 0;
  for (let x = -620; x <= 620; x += 10)
    for (let z = -430; z <= 430; z += 10)
      max = Math.max(max, W.alturaIlhaPequenaM(x, z));
  assert(max > 18 && max < 25, `pico da folha ${max}`);
  for (const [x, z] of W.MORROS_ILHA)
    assert(W.alturaIlhaPequenaM(x, z) > 14, `morro baixo em ${x},${z}`);
  assert(W.alturaIlhaPequenaM(0, 0) < 4, 'praca baixa');
  assert(W.alturaIlhaPequenaM(0, 190) < 4, 'entrada baixa');
});

test('boot leve + teto de pixels + gates + fundo sem push em comentario', () => {
  assert(mainSrc.includes('if (!modoIlhaPequena) {'), 'boot leve');
  assert(mainSrc.includes('const mapaLeve = modoIlhaPequena;'));
  assert(mainSrc.includes('2073600'), 'teto 2,07 Mpx');
  assert(!mainSrc.includes('3400000'), 'teto antigo voltou');
  assert(mainSrc.includes('S.recorte.distLocalM > 600'), 'gate sombra');
  assert(mainSrc.includes('S.recorte.distLocalM > 140'), 'gate particulas');
  assert(!/\/\/[^\n]*pos\.push/.test(mainSrc), 'push em comentario');
  assert(mainSrc.includes('agua=uIlhaPequena>0.5?0.0'), 'anti-turquesa off');
  assert(mainSrc.includes('ILHA_PEQUENA.rioYM'), 'fita de agua y=-0,9');
});

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
