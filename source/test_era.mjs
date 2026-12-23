import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const codigo = fs.readFileSync(path.join(__dirname, 'src/era.js'), 'utf8');
const TalaroaEra = eval(codigo);

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}

console.log('=== Test Era ===\n');

test('Lista das 5 eras ordenadas e padrão "atlas" no índice 3', () => {
  TalaroaEra.reset();
  const eras = TalaroaEra.list();
  assert(eras.length === 5, `lista tem ${eras.length} itens`);
  assert(eras[0].id === 'origens', 'primeira era não é "origens"');
  assert(eras[1].id === 'portos', 'segunda era não é "portos"');
  assert(eras[2].id === 'industrial', 'terceira era não é "industrial"');
  assert(eras[3].id === 'atlas', 'quarta era não é "atlas"');
  assert(eras[4].id === 'pos_tupa', 'quinta era não é "pos_tupa"');
  assert(TalaroaEra.getIndex() === 3, `índice inicial não é 3, é ${TalaroaEra.getIndex()}`);
});

test('setIndex com clamp e setEra("inexistente") retorna null', () => {
  TalaroaEra.reset();
  TalaroaEra.setIndex(-5);
  assert(TalaroaEra.getIndex() === 0, 'clamp negativo falhou');
  TalaroaEra.setIndex(99);
  assert(TalaroaEra.getIndex() === 4, 'clamp positivo falhou');
  const result = TalaroaEra.setEra('inexistente');
  assert(result === null, 'setEra("inexistente") não retornou null');
});

test('next() e prev() com clamp nas pontas', () => {
  TalaroaEra.reset();
  let count = 0;
  const off = TalaroaEra.onChange(() => count++);
  for (let i = 0; i < 10; i++) {
    TalaroaEra.next();
  }
  assert(TalaroaEra.getIndex() === 4, 'next() ultrapassou o limite');
  assert(count === 1, `next() disparou ${count} vez(es) em vez de 1`);
  count = 0;
  for (let i = 0; i < 10; i++) {
    TalaroaEra.prev();
  }
  assert(TalaroaEra.getIndex() === 0, 'prev() ultrapassou o limite inferior');
  assert(count === 4, `prev() disparou ${count} vez(es) em vez de 4`);
  off();
});

test('onChange dispara apenas quando o índice muda e unsubscribe() remove o listener', () => {
  TalaroaEra.reset();
  let count = 0;
  const off = TalaroaEra.onChange(() => count++);
  TalaroaEra.setIndex(3);
  assert(count === 0, 'onChange chamado sem mudança de índice');
  TalaroaEra.setIndex(0);
  assert(count === 1, 'onChange não chamado ao mudar de 3 para 0');
  off();
  TalaroaEra.setIndex(4);
  assert(count === 1, 'onChange chamado após unsubscribe()');
});

test('getSiteEra / setSiteEra / clearSiteEra com override e fallback global', () => {
  TalaroaEra.reset();
  const site = 'site_teste';
  const globalEra = TalaroaEra.getCurrent();
  const siteEra = TalaroaEra.getSiteEra(site);
  assert(siteEra.id === globalEra.id, 'getSiteEra não retornou fallback global');
  TalaroaEra.setSiteEra(site, 0);
  const overridden = TalaroaEra.getSiteEra(site);
  assert(overridden.id === 'origens', 'setSiteEra não sobrescreveu corretamente');
  assert(overridden.year === -1200, 'ano do override incorreto');
  TalaroaEra.clearSiteEra(site);
  const fallback = TalaroaEra.getSiteEra(site);
  assert(fallback.id === globalEra.id, 'clearSiteEra não restaurou fallback global');
});

test('Persistência em storage mock, recuperação de JSON corrompido e reset()', () => {
  const store = {};
  const mock = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  TalaroaEra.setStorage(mock);
  TalaroaEra.reset();
  TalaroaEra.setIndex(2);
  TalaroaEra.setSiteEra('siteA', 1);
  TalaroaEra.load();
  assert(TalaroaEra.getIndex() === 2, 'load() não recuperou índice');
  assert(TalaroaEra.getSiteEra('siteA').id === 'portos', 'load() não recuperou siteEras');
  mock.setItem('talaroa_era_v1', '{corrompido');
  TalaroaEra.load();
  assert(TalaroaEra.getIndex() === 3, 'load() com JSON corrompido não resetou');
  TalaroaEra.reset();
  assert(TalaroaEra.getIndex() === 3, 'reset() não voltou ao índice inicial');
  assert(TalaroaEra.getSiteEra('siteA').id === 'atlas', 'reset() não limpou siteEras');
});

console.log(`\n${pass} verdes, ${fail} vermelhos`);
process.exit(fail > 0 ? 1 : 0);
