import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const codigo = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/poi.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/missions.js'), 'utf8');
const { REF_SITES, TalaroaPOI, TalaroaMissions } = eval(codigo + `;({ REF_SITES, TalaroaPOI, TalaroaMissions })`);

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}

console.log('=== Test Game (POI + Missões) ===\n');

test('Lista inicial e integridade dos 8 POIs', () => {
  TalaroaPOI.reset();
  const list = TalaroaPOI.list();
  assert(list.length === 8, `lista tem ${list.length} itens`);
  const ids = new Set();
  for (const s of list) {
    assert(!ids.has(s.id), `ID duplicado: ${s.id}`);
    ids.add(s.id);
    assert(s.discovered === false, `${s.id} já descoberto após reset()`);
    assert(Math.abs(s.wx - REF_SITES[s.index].wx) < 0.001, `wx errado em ${s.id}`);
    assert(Math.abs(s.wz - REF_SITES[s.index].wz) < 0.001, `wz errado em ${s.id}`);
  }
});

test('Descoberta por proximidade e idempotência', () => {
  TalaroaPOI.reset();
  let onDiscoverCount = 0;
  const off = TalaroaPOI.onDiscover(() => { onDiscoverCount++; });
  const found = TalaroaPOI.check(REF_SITES[4].wx, REF_SITES[4].wz);
  assert(found.length === 1 && found[0].id === 'varzea_kuralis', `descoberto: ${found[0]?.id}`);
  assert(onDiscoverCount === 1, `onDiscover chamado ${onDiscoverCount} vez(es)`);
  const found2 = TalaroaPOI.check(REF_SITES[4].wx, REF_SITES[4].wz);
  assert(found2.length === 0, `check repetido retornou ${found2.length} itens`);
  assert(onDiscoverCount === 1, `onDiscover chamado ${onDiscoverCount} vez(es) após check repetido`);
  off();
});

test('nearest() distância e rumo', () => {
  TalaroaPOI.reset();
  const farX = 1000, farZ = 1000;
  let nearest = TalaroaPOI.nearest(farX, farZ, true);
  assert(nearest !== null, 'nearest retornou null com sítios não descobertos');
  assert(Number.isFinite(nearest.distKm) && nearest.distKm > 0, `distKm inválido: ${nearest.distKm}`);
  assert(Number.isFinite(nearest.bearingDeg) && nearest.bearingDeg >= 0 && nearest.bearingDeg < 360, `bearingDeg inválido: ${nearest.bearingDeg}`);
  assert(['N','NE','L','SE','S','SO','O','NO'].includes(nearest.cardinal), `cardinal inválido: ${nearest.cardinal}`);
  for (let i = 0; i < 8; i++) {
    TalaroaPOI.check(REF_SITES[i].wx, REF_SITES[i].wz);
  }
  nearest = TalaroaPOI.nearest(farX, farZ, true);
  assert(nearest === null, 'nearest não retornou null após descobrir todos');
});

test('Persistência e recuperação de JSON corrompido', () => {
  const storage = makeMemStorage();
  TalaroaPOI.setStorage(storage);
  TalaroaPOI.reset();
  TalaroaPOI.check(REF_SITES[0].wx, REF_SITES[0].wz);
  TalaroaPOI.check(REF_SITES[1].wx, REF_SITES[1].wz);
  assert(TalaroaPOI.getDiscoveredIds().length === 2, 'apenas 2 descobertos antes do load()');
  storage.setItem('talaroa_poi_v1', '{quebrado');
  TalaroaPOI.load();
  assert(TalaroaPOI.getDiscoveredIds().length === 0, 'load() com JSON corrompido limpou o estado');
});

test('Missões orientadas a dados (fluxo completo)', () => {
  TalaroaPOI.reset();
  TalaroaMissions.reset();
  let onCompleteCount = 0;
  const off = TalaroaMissions.onComplete(() => { onCompleteCount++; });
  assert(TalaroaMissions.getStats().completed === 0, 'missão inicial não completada');
  assert(TalaroaMissions.getStats().total === 5, `total de missões: ${TalaroaMissions.getStats().total}`);
  assert(TalaroaMissions.getStats().allDone === false, 'allDone inicial deve ser false');
  assert(TalaroaMissions.getActive().id === 'primeiro_olhar', 'missão ativa inicial incorreta');
  TalaroaPOI.check(REF_SITES[4].wx, REF_SITES[4].wz);
  TalaroaMissions.evaluate();
  assert(onCompleteCount === 1, `primeiro_olhar não completado após descobrir varzea_kuralis`);
  assert(TalaroaMissions.getActive().id === 'coracao_fibra', 'missão ativa após primeiro_olhar incorreta');
  TalaroaPOI.check(REF_SITES[7].wx, REF_SITES[7].wz);
  TalaroaMissions.evaluate();
  assert(onCompleteCount === 2, 'coracao_fibra não completado após descobrir barra_talavai');
  for (let i = 0; i < 8; i++) {
    if (i !== 4 && i !== 7) TalaroaPOI.check(REF_SITES[i].wx, REF_SITES[i].wz);
  }
  TalaroaMissions.evaluate();
  assert(onCompleteCount === 5, `não completaram todas as missões: ${onCompleteCount}/5`);
  assert(TalaroaMissions.getStats().allDone === true, 'allDone deve ser true após descobrir todos');
  assert(TalaroaMissions.getActive() === null, 'missão ativa deve ser null após completar todas');
  off();
});

test('Persistência e reset() de missões', () => {
  const storage = makeMemStorage();
  TalaroaPOI.setStorage(storage);
  TalaroaMissions.setStorage(storage);
  TalaroaPOI.reset();
  TalaroaMissions.reset();
  TalaroaPOI.check(REF_SITES[4].wx, REF_SITES[4].wz);
  TalaroaMissions.evaluate();
  assert(TalaroaMissions.getStats().completed === 1, 'deveria completar 1 missão (primeiro_olhar)');
  TalaroaMissions.load();
  assert(TalaroaMissions.getStats().completed === 1, 'load() não preservou missão completa');
  TalaroaPOI.reset();
  TalaroaMissions.reset();
  assert(TalaroaMissions.getStats().completed === 0, 'reset() não zerou missões completas');
});

function makeMemStorage() {
  const store = new Map();
  return {
    getItem(k) { return store.get(k) || null; },
    setItem(k, v) { store.set(k, v); },
    removeItem(k) { store.delete(k); }
  };
}

console.log(`\n${pass} verdes, ${fail} vermelhos`);
process.exit(fail > 0 ? 1 : 0);
