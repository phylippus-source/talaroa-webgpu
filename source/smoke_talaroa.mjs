// Bateria curta. Uso: node source/smoke_talaroa.mjs <raiz_do_repo> [pasta_prints]
// Monta pagina de teste com source/ SEM o wrapper async (p/ enxergar S);
// o index.html publicado so e checado por abrir sem erro.
// Precisa do pacote playwright + Chrome/Chromium. FPS NAO e medido (GPU por software).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
let pw; try { pw = await import('playwright'); }
catch { pw = createRequire('/opt/npm-tools/node_modules/x.js')('playwright'); }
const chromium = pw.chromium || pw.default.chromium;
const raiz = path.resolve(process.argv[2] || '.');
const fs = await import('node:fs'), os = await import('node:os');
const src = path.join(raiz, 'source');
const FILES = fs.readFileSync(path.join(src, 'build.mjs'), 'utf-8').match(/FILES = \[([^\]]+)\]/)[1].match(/[\w.]+\.js/g);
const js = FILES.map(f => fs.readFileSync(path.join(src, 'src', f), 'utf-8')).join('\n');
const teste = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tal-')), 'teste.html');
fs.writeFileSync(teste, fs.readFileSync(path.join(src, 'template.html'), 'utf-8').replace('/*SCRIPT*/', () => js));
const alvo = pathToFileURL(teste).href;
const publicado = pathToFileURL(path.join(raiz, 'index.html')).href;
const out = process.argv[3] || '.';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let falhas = 0;
const ok = (nome, cond, info = '') => { if (!cond) falhas++; console.log(`${cond ? 'OK  ' : 'FALHA'} ${nome} ${info}`); };
async function abrir(q) {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 }, hasTouch: true });
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(alvo + q, { timeout: 90000 });
  await page.waitForFunction(() => typeof S !== 'undefined' && S.ready, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  return { page, erros };
}
// brilho medio e desvio do centro da tela (via screenshot -> canvas 2D)
async function luz(page, nome) {
  const png = await page.screenshot({ path: path.join(out, nome + '.png'), timeout: 90000 });
  return page.evaluate(async b64 => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d'); x.drawImage(im, 0, im.height * 0.25, im.width, im.height * 0.5, 0, 0, 64, 64);
    const d = x.getImageData(0, 0, 64, 64).data; const l = [];
    for (let i = 0; i < d.length; i += 4) l.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
    const m = l.reduce((a, b) => a + b) / l.length;
    return { m: Math.round(m), dp: Math.round(Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length)) };
  }, png.toString('base64'));
}
async function caso(nome, fn) {
  try { await fn(); } catch (e) { ok(nome, false, e.message.split('\n')[0].slice(0, 160)); }
}
let dia;
await caso('publicado', async () => {
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } }); const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.goto(publicado + '?qualidade=baixo', { timeout: 90000 });
  await page.waitForTimeout(15000);
  const fps = await page.textContent('#fps'), err = await page.textContent('#error');
  ok('index.html publicado roda', !erros.length && !err.trim() && /FPS/.test(fps), erros[0] || err.slice(0, 150));
  await page.close();
});
for (const q of ['baixo', 'medio', 'alto']) await caso('abre ' + q, async () => {
  const { page, erros } = await abrir(`?qualidade=${q}&hora=14`);
  const l = await luz(page, 'dia_' + q); if (q === 'baixo') dia = l;
  ok('abre ' + q + ' sem erro', !erros.length, erros[0]?.slice(0, 200) || '');
  ok('imagem nao chapada ' + q, l.dp > 5, `brilho=${l.m} desvio=${l.dp}`);
  await page.close();
});
await caso('noite', async () => {
  const { page } = await abrir('?qualidade=baixo&hora=23');
  const n = await luz(page, 'noite');
  ok('noite mais escura', dia && n.m < dia.m * 0.7, `dia=${dia?.m} noite=${n.m}`);
  await page.close();
});
await caso('jogo', async () => {
  const { page, erros } = await abrir('?qualidade=baixo&hora=14');
  const fora = await page.evaluate(() => ['hud', 'joystick', 'up', 'down', 'avatar', 'qualidade'].filter(id => {
    const e = document.getElementById(id), r = e?.getBoundingClientRect();
    return !r || r.width === 0 || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }));
  ok('HUD dentro da tela', !fora.length, fora.join(','));
  await page.click('#avatar'); await page.waitForTimeout(4000);
  const a = await page.evaluate(() => ({ ativo: S.avatar.ativo, modo: S.avatar.modo, dist: S.dist, pitch: S.pitch,
    x: S.avatar.wx, z: S.avatar.wz }));
  ok('embarca no dirigivel', a.ativo && a.modo === 'dirigivel', `dist=${a.dist.toFixed(1)} pitch=${a.pitch.toFixed(2)}`);
  await page.keyboard.down('w'); await page.waitForTimeout(5000); await page.keyboard.up('w');
  const b = await page.evaluate(() => ({ x: S.avatar.wx, z: S.avatar.wz, pousado: S.avatar.pousado, alt: S.avatar.altM }));
  const km = Math.hypot(b.x - a.x, b.z - a.z);
  ok('decola e anda', !b.pousado && km > 0.5, `km=${km.toFixed(1)} alt=${b.alt.toFixed(0)}m`);
  await luz(page, 'voo');
  await page.evaluate(() => { S.avatar.ativo = false; S.centerX = ANCORA_RECORTE.wx; S.centerZ = ANCORA_RECORTE.wz;
    S.distTarget = S.dist = 12; });
  await page.waitForTimeout(8000);
  const t = await page.evaluate(() => S.recorte.t);
  const r = await luz(page, 'recorte');
  ok('recorte 1:1 abre', t > 0.85 && r.dp > 5, `t=${t.toFixed(2)} brilho=${r.m} desvio=${r.dp}`);
  ok('sem erro em jogo', !erros.length, erros[0]?.slice(0, 200) || '');
  await page.close();
});
await browser.close();
console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
