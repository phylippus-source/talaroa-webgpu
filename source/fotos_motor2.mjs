// Fotos do motor2 para revisao visual (workflow fotos-motor2): so 17h fixo,
// vistas 1, 6 (orla) e 0, 1920x1080. WebGL2 FORCADO (?webgl), GPU por software: pega
// quebra, HUD e asset que nao carrega. NAO prova FPS, beleza nem WebGPU.
// Uso: node source/fotos_motor2.mjs [raiz] [saida]
// Offline: THREE_DIR=<pacote three> serve o CDN do disco. CHROME_PATH e
// PW_BASE (de onde resolver o playwright) sao opcionais.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const raiz = path.resolve(process.argv[2] || '.');
const out = path.resolve(process.argv[3] || 'fotos');
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now();
const log = (s) => {
  const linha = `[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`;
  console.log(linha);
  fs.appendFileSync(path.join(out, 'log.txt'), linha + '\n');
};
const falhar = (s) => { log('FALHA ' + s); process.exit(1); };
setTimeout(() => falhar('limite interno de 7 min'), 7 * 60_000);
process.on('uncaughtException', (e) => falhar(e.message));
process.on('unhandledRejection', (e) => falhar(e.message || String(e)));

const { chromium } = createRequire(process.env.PW_BASE || import.meta.url)('playwright');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(raiz, p);
  if (!f.startsWith(raiz) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/motor2/`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : 'chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
log(`commit ${process.env.GITHUB_SHA || '(local)'} · WebGL2 FORCADO por ?webgl · SwiftShader · 1920x1080`);

const quebrados = new Set();
for (const hora of [17]) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  if (process.env.THREE_DIR) {
    await page.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**', (r) => r.fulfill({
      path: path.join(process.env.THREE_DIR, new URL(r.request().url()).pathname.split('three@0.188.0')[1]),
      contentType: 'text/javascript',
    }));
  }
  const quebrou = (s) => { if (!s.includes('favicon')) { quebrados.add(s); log('REQUISICAO ' + s); } };
  page.on('requestfailed', (r) => quebrou(`${r.failure()?.errorText} ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) quebrou(`HTTP ${r.status()} ${r.url()}`);
    else if (r.url().includes('polyhaven')) log(`asset ok ${r.url().split('/').pop()}`);
  });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log(`console ${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => falhar('erro de pagina: ' + e.message));

  await page.goto(`${base}?webgl&qualidade=alto`);
  await page.waitForFunction(() => window.__motor2, null, { timeout: 90_000 });
  const backend = await page.evaluate(() => window.__motor2.backend);
  if (backend !== 'WebGL2') falhar(`backend ${backend}, esperado WebGL2`);
  log(`${hora}h: backend ${backend} confirmado`);
  await page.waitForLoadState('networkidle', { timeout: 90_000 });
  await page.waitForTimeout(12_000);
  log(`ceu ${JSON.stringify(await page.evaluate(() => window.__motor2.ceu || null))}`);
  for (const vista of ['1', '6', '0']) {
    await page.keyboard.press(vista);
    await page.waitForTimeout(8_000);
    const nome = `${hora}h_vista${vista}.png`;
    await page.screenshot({ path: path.join(out, nome), timeout: 120_000 });
    log(`foto ${nome} · ${await page.textContent('#hud')
      .then((t) => t.split('Arraste')[0].replace(/\s+/g, ' ').trim())}`);
  }
  await page.close();
}
await browser.close();
srv.close();
if (quebrados.size) falhar(`${quebrados.size} requisicao(oes) quebrada(s); fotos salvas`);
log('OK');
process.exit(0);
