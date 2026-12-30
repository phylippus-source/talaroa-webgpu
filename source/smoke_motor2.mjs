// Smoke automatico do motor2 SEM navegador embutido: Chromium headless
// (Playwright) + SwiftShader, lane WebGL2 forcada (?webgl) e qualidade
// baixa (?qualidade=baixo). Prova: abre sem erro de pagina, HUD presente,
// backend declarado, screenshot das vistas 1-8 com imagem nao chapada.
// NAO prova FPS, beleza, WebGPU real nem driver da RTX 3060 Ti.
//
// Uso:
//   npm i -D playwright three@0.188.0
//   npx playwright install chromium --only-shell
//   node source/smoke_motor2.mjs [raiz_do_repo] [pasta_prints] [--com-assets]
//
// Sem --com-assets, os assets Poly Haven sao abortados de proposito
// (fallback do jogo) p/ a captura ser deterministica e offline; o CDN do
// three.js e servido do node_modules local quando existe. Com
// --com-assets, CDN e assets vem da rede (proxy do ambiente e repassado).
// CHROME_PATH aponta um Chromium proprio; PLAYWRIGHT_BROWSERS_PATH e
// respeitado pelo Playwright.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const args = process.argv.slice(2).filter(a => a !== '--com-assets');
const comAssets = process.argv.includes('--com-assets');
const raiz = path.resolve(args[0] || '.');
const out = path.resolve(args[1] || 'prints-motor2');
fs.mkdirSync(out, { recursive: true });

let pw;
try { pw = await import('playwright'); }
catch { try { pw = createRequire('/opt/npm-tools/node_modules/x.js')('playwright'); }
  catch { console.error('FALHA playwright ausente: npm i -D playwright && npx playwright install chromium --only-shell'); process.exit(2); } }
const chromium = pw.chromium || pw.default.chromium;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.md': 'text/plain' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(raiz, p);
  if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/motor2/?webgl&qualidade=baixo`;

const proxy = process.env.https_proxy || process.env.HTTPS_PROXY || process.env.http_proxy;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
  proxy: comAssets && proxy ? { server: proxy } : undefined,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });

const threeLocal = [process.env.THREE_DIR, path.join(raiz, 'node_modules/three'), path.join(raiz, 'source/node_modules/three')]
  .find(d => d && fs.existsSync(path.join(d, 'build/three.webgpu.js')));
if (!comAssets && threeLocal) await page.route('**cdn.jsdelivr.net/**', async r => {
  const rel = new URL(r.request().url()).pathname.replace('/npm/three@0.188.0/', '');
  const f = path.join(threeLocal, rel);
  if (fs.existsSync(f)) await r.fulfill({ path: f, contentType: 'text/javascript' }); else await r.abort();
});
if (!comAssets) await page.route('**dl.polyhaven.org/**', r => r.abort());

const erros = [];
page.on('pageerror', e => erros.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });

let falhas = 0;
const ok = (nome, cond, info = '') => { if (!cond) falhas++; console.log(`${cond ? 'OK  ' : 'FALHA'} ${nome} ${info}`); };

async function stats(png) {
  return page.evaluate(async b64 => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = 128; c.height = 72;
    const x = c.getContext('2d');
    // quadrante inferior-direito: cena, longe do HUD/minimapa
    x.drawImage(im, im.width * 0.45, im.height * 0.35, im.width * 0.55, im.height * 0.65, 0, 0, 128, 72);
    const d = x.getImageData(0, 0, 128, 72).data; const l = []; const cores = new Set();
    for (let i = 0; i < d.length; i += 4) { l.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); cores.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); }
    const m = l.reduce((a, b) => a + b) / l.length;
    let verdes = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 1] > d[i] + 12 && d[i + 1] > d[i + 2] + 6) verdes++;
    return { brilho: Math.round(m), desvio: Math.round(Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length)), cores: cores.size,
      verde: Math.round(verdes / (d.length / 4) * 100) };
  }, png.toString('base64'));
}

try {
  const t0 = Date.now();
  await page.goto(url, { timeout: 90000, waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__motor2 && /WebGL2|WebGPU/.test(document.getElementById('fps')?.textContent || ''), null, { timeout: 90000 });
  const backend = await page.evaluate(() => window.__motor2.backend);
  ok('abre motor2 headless', true, `${Date.now() - t0}ms backend=${backend} assets=${comAssets ? 'rede' : 'abortados(fallback)'}`);
  ok('lane WebGL2 forcada', backend === 'WebGL2', backend);
  const hud = await page.evaluate(() => ['hud', 'qualidade', 'sites', 'minimapa', 'bussola', 'jogoHud']
    .filter(id => { const r = document.getElementById(id)?.getBoundingClientRect(); return !r || r.width === 0 || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }));
  ok('HUD dentro da tela', !hud.length, hud.join(','));
  for (const v of [1,2,3,4,5,6,7,8]) { // luz fixa 17h, vista 7 praca de dia
    await page.keyboard.press(String(v));
    await page.waitForTimeout(2500);
    const png = await page.screenshot({ path: path.join(out, `vista-${v}.png`), timeout: 90000 });
    const s = await stats(png);
    const nome = await page.textContent('#hudText');
    ok(`vista ${v} imagem nao chapada`, s.desvio > 8 && s.cores > 40, `${nome.split('—')[0].trim()} brilho=${s.brilho} desvio=${s.desvio} cores=${s.cores} verde=${s.verde}%`);
    if (v === 6) ok('vista 6 verde da orla (palmeira/gramado/musgo renderizam)', s.verde >= 3, `verde=${s.verde}%`);
  }
  const param = await page.evaluate(() => window.__motor2.parametrico);
  ok('parametrico presente (palmeiras/gramado/rochas)',
    param && param.palmeiras >= 60 && param.folhasPalmeira === param.palmeiras * 11
      && param.gramado >= 5000 && param.rochas >= 300, JSON.stringify(param));
  ok('casas H1 renderizam (casa-varanda parametrica)',
    param && param.casasH1 >= 20 && param.varandaL >= 1 && param.anexos >= 1,
    `casasH1=${param?.casasH1} varandaL=${param?.varandaL} anexos=${param?.anexos}`);
  ok('sem erro de pagina', !erros.length, erros[0]?.slice(0, 200) || '');
} catch (e) {
  ok('smoke motor2', false, e.message.split('\n')[0].slice(0, 200));
  try { await page.screenshot({ path: path.join(out, 'falha.png'), timeout: 30000 }); } catch {}
}
await browser.close(); srv.close();
console.log(falhas ? `SMOKE MOTOR2: ${falhas} falha(s)` : 'SMOKE MOTOR2: tudo OK (quebra/HUD/imagem; FPS/beleza/WebGPU real nao provados)');
process.exit(falhas ? 1 : 0);
