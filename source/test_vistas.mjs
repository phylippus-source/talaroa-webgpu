// Testes das vistas temporárias de foco (6 Kuralis + 2 ilha, 22/12/2026).
// Extrai o bloco entre sentinelas do main.js e roda sobre math+world reais.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const math = readFileSync(new URL('./src/math.js', import.meta.url), 'utf8');
const world = readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
const ini = main.indexOf('// VISTAS_FOCO_INICIO'), fim = main.indexOf('// VISTAS_FOCO_FIM');
let pass = 0, fail = 0;
const ok = (nome, cond) => { console.log((cond ? '✓ ' : '✗ ') + nome); cond ? pass++ : fail++; };

ok('bloco VISTAS_FOCO entre sentinelas, antes de QUAL (eval do test_qualidade)',
  ini > 0 && fim > ini && ini < main.indexOf('const QUAL'));
const ctx = vm.createContext({});
vm.runInContext(math + world + main.slice(ini, fim) +
  ';globalThis.__V = { VISTAS_FOCO, indiceVistaAtiva, REF_SITES };', ctx);
const { VISTAS_FOCO: V, indiceVistaAtiva, REF_SITES } = ctx.__V;

ok('8 vistas: 6 kuralis + 2 ilha, nesta ordem',
  V.length === 8 && V.slice(0, 6).every(v => v.grupo === 'kuralis') &&
  V.slice(6).every(v => v.grupo === 'ilha'));
ok('vista 7 = Monte Kura canônico, vista 8 = geral (0,0 dist 950)',
  V[6].wx === REF_SITES[0].wx && V[6].wz === REF_SITES[0].wz &&
  V[7].wx === 0 && V[7].wz === 0 && V[7].dist === 950);
ok('centros de Kuralis a <=90 km do sítio canônico (pega erro de sinal)',
  V.slice(0, 6).every(v => Math.hypot(v.wx - REF_SITES[4].wx, v.wz - REF_SITES[4].wz) <= 90));
ok('nomes e ícones únicos e não-vazios',
  new Set(V.map(v => v.name)).size === 8 && new Set(V.map(v => v.icone)).size === 8 &&
  V.every(v => v.name && v.role && v.icone));
ok('câmera dentro dos clamps da exploradora (dist 12-1400, pitch -0,35-1,45, centro no mapa)',
  V.every(v => v.dist >= 12 && v.dist <= 1400 && v.pitch >= -0.35 && v.pitch <= 1.45 &&
    Math.abs(v.wx) <= 500 && Math.abs(v.wz) <= 500 && Math.abs(v.yaw) <= Math.PI));
ok('vista 2 desce perto da vila (dist < 170 antigo) e vista 6 olha o horizonte',
  V[1].dist < 170 && V[5].pitch < 0.15);
ok('ativo: centro exato acende a própria vista; longe, nenhuma',
  V.every((v, i) => indiceVistaAtiva(v.wx, v.wz, i) === i) &&
  indiceVistaAtiva(0, 400, 0) === -1);
ok('ativo: mesmo centro, a última acionada vence (vistas 1/2/6 na vila)',
  indiceVistaAtiva(V[0].wx, V[0].wz, 5) === 5 &&
  indiceVistaAtiva(V[0].wx, V[0].wz, 1) === 1);
ok('ativo: preferida longe perde pra vizinha perto; no máximo uma acesa',
  indiceVistaAtiva(V[3].wx, V[3].wz, 0) === 3);
ok('teclado e ícones leem VISTAS_FOCO, não REF_SITES[i-1]; REF_SITES intacto (8 sítios)',
  main.includes("irParaVista(Number(e.key) - 1)") && main.includes('irParaVista(7)') &&
  !main.includes('REF_SITES[i - 1]') && REF_SITES.length === 8);

console.log(`\n${pass} testes de vistas verdes, ${fail} falhas`);
process.exit(fail ? 1 : 0);
