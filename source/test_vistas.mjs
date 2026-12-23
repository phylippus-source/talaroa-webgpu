// Testes das vistas temporárias de foco (6 Kuralis + 2 ilha, 22/12/2026).
// Extrai o bloco entre sentinelas do main.js e roda sobre math+world reais.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const math = readFileSync(new URL('./src/math.js', import.meta.url), 'utf8');
const world = readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
const ini = main.indexOf('// VISTAS_FOCO_INICIO'), fim = main.indexOf('// VISTAS_FOCO_FIM');
assert(ini > 0 && fim > ini && ini < main.indexOf('const QUAL'),
  'bloco VISTAS_FOCO entre sentinelas, antes de QUAL');
let pass = 0, fail = 0;
const ok = (nome, cond) => { console.log((cond ? '✓ ' : '✗ ') + nome); cond ? pass++ : fail++; };

const ctx = vm.createContext({});
vm.runInContext(math + world + main.slice(ini, fim) +
  ';globalThis.__V = { VISTAS_FOCO, indiceVistaAtiva, REF_SITES };', ctx);
const { VISTAS_FOCO: V, indiceVistaAtiva, REF_SITES } = ctx.__V;

ok('sanidade: centros de Kuralis a <=90 km do sítio canônico e câmera dentro dos clamps',
  V.slice(0, 6).every(v => Math.hypot(v.wx - REF_SITES[4].wx, v.wz - REF_SITES[4].wz) <= 90) &&
  V.every(v => v.dist >= 12 && v.dist <= 1400 && v.pitch >= -0.35 && v.pitch <= 1.45 &&
    Math.abs(v.wx) <= 500 && Math.abs(v.wz) <= 500 && Math.abs(v.yaw) <= Math.PI));
ok('ativo: exato acende a própria, longe nenhuma, última acionada vence, preferida longe perde',
  V.every((v, i) => indiceVistaAtiva(v.wx, v.wz, i) === i) &&
  indiceVistaAtiva(0, 400, 0) === -1 &&
  indiceVistaAtiva(V[0].wx, V[0].wz, 5) === 5 &&
  indiceVistaAtiva(V[0].wx, V[0].wz, 1) === 1 &&
  indiceVistaAtiva(V[3].wx, V[3].wz, 0) === 3);

console.log(`\n${pass} testes de vistas verdes, ${fail} falhas`);
process.exit(fail ? 1 : 0);
