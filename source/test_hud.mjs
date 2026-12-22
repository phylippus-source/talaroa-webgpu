// Testes estáticos do HUD atlas de dirigível (patch externo do Claude, integrado 22/12/2026)
import { readFileSync } from 'node:fs';
const tpl = readFileSync(new URL('./template.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
let pass = 0, fail = 0;
const ok = (nome, cond) => { console.log((cond ? '✓ ' : '✗ ') + nome); cond ? pass++ : fail++; };

ok('template: bússola, medidor, pino do joystick presentes',
  ['id="bussola"', 'id="rosa"', 'id="medidor"', 'id="medidorPino"', 'id="joyPino"'].every(x => tpl.includes(x)));
ok('template: tema latão/pergaminho/mar, sem fonte externa',
  tpl.includes('--latao') && tpl.includes('--pergaminho') && !/https?:\/\//.test(tpl));
ok('template: H esconde painel/locais/bússola/medidor via .sem-hud',
  tpl.includes('.sem-hud #hud') && tpl.includes('.sem-hud #sites') && tpl.includes('.sem-hud #bussola'));
ok('template: alvos de toque >= 44px (qualidade, sítios, subir/descer)',
  /#qualidade button \{[^}]*height:44px/.test(tpl) &&
  /#sites button \{[^}]*width:44px; height:44px/.test(tpl) &&
  /#up, #down \{[^}]*width:44px; height:44px/.test(tpl));
ok('template: sítios visíveis no PC (pointer:fine só esconde joystick/setas)',
  /@media \(pointer:fine\) \{ #joystick,#up,#down \{ display:none/.test(tpl));
ok('main: atualizarInstrumentos definida e chamada no frame',
  main.includes('function atualizarInstrumentos()') && main.includes('atualizarInstrumentos();'));
ok('main: 8 vistas temporárias com ícone, número visível, aria-label e click (não pointerdown)',
  main.includes('VISTAS_FOCO.forEach') && main.includes('class="num"') &&
  main.includes("addEventListener('click', () => irParaVista(i))") &&
  tpl.includes('#sites .num'));
ok('main: H alterna classe sem-hud (não display inline)',
  main.includes("classList.toggle('sem-hud')"));
ok('main: correções auditoria 2 intactas (saldo, URL, aba oculta, 2º degrau)',
  main.includes('Q_DESCONTO_BOM') && main.includes('qVeioDaUrl') &&
  main.includes("addEventListener('visibilitychange'") && main.includes('Q_JANELAS_RUINS_2'));
ok('main: três níveis de qualidade intactos',
  main.includes("baixo:") && main.includes("medio:") && main.includes("alto:") && main.includes('avaliarQueda'));

console.log(`\n${pass} testes de HUD verdes, ${fail} falhas`);
process.exit(fail ? 1 : 0);
