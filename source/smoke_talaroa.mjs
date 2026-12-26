// Bateria curta. Uso: node source/smoke_talaroa.mjs <raiz_do_repo> [pasta_prints]
// Monta pagina de teste com source/ SEM o wrapper async (p/ enxergar S);
// o index.html publicado so e checado por abrir sem erro.
// Precisa do pacote playwright + Chrome/Chromium. FPS NAO e medido (GPU por software).
// Caso desktop: 1920x1080 Alto travado (sem queda automatica) + painel Medio x Alto.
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
  const fora = await page.evaluate(() => ['hud', 'joystick', 'up', 'down', 'avatar', 'qualidade', 'minimapa'].filter(id => {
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
// Minimapa: celular icone abre tela cheia e PAUSA (hora/avatar parados),
// tocar Kuralis vira destino, X fecha e retoma. PC abre sem pausar.
await caso('minimapa celular pausa', async () => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 },
    hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  await page.goto(alvo + '?qualidade=baixo&hora=14', { timeout: 90000 });
  await page.waitForFunction(() => typeof S !== 'undefined' && S.ready, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const icone = await page.evaluate(() => {
    const r = document.getElementById('minimapa')?.getBoundingClientRect();
    return r && { w: r.width, dentro: r.left >= 0 && r.top >= 0 &&
      r.right <= innerWidth && r.bottom <= innerHeight };
  });
  ok('icone minimapa ~48px na tela', icone && icone.w <= 56 && icone.dentro,
    JSON.stringify(icone));
  await page.evaluate(() => { S.ciclo = true; });
  await page.tap('#minimapa'); await page.waitForTimeout(600);
  const aberto = await page.evaluate(() => ({
    fundo: document.getElementById('mapaFundo').style.display,
    pausado: S.pausadoMapa, hora: S.hora, wx: S.avatar.wx }));
  await page.waitForTimeout(2500);
  const depois = await page.evaluate(() => ({ hora: S.hora, wx: S.avatar.wx }));
  ok('mapa tela cheia pausa relogio e fisica',
    aberto.fundo === 'flex' && aberto.pausado &&
    depois.hora === aberto.hora && depois.wx === aberto.wx,
    JSON.stringify({ aberto, depois }));
  await luz(page, 'mapa_celular');
  // toca Kuralis (233,95 km -> fracao do mapa) e confere o destino
  const alvoToque = await page.evaluate(() => {
    const r = document.getElementById('mapao').getBoundingClientRect();
    return { x: r.left + r.width * (233 + 520) / 1040,
      y: r.top + r.height * (95 + 520) / 1040 };
  });
  await page.touchscreen.tap(alvoToque.x, alvoToque.y);
  await page.waitForTimeout(400);
  const destino = await page.evaluate(() => S.mapaDestino?.nome);
  ok('tocar cidade vira destino', destino === 'Kuralis', 'destino=' + destino);
  await page.tap('#mapaX'); await page.waitForTimeout(600);
  const fechado = await page.evaluate(() => ({
    fundo: document.getElementById('mapaFundo').style.display,
    pausado: S.pausadoMapa }));
  ok('X fecha e retoma', fechado.fundo === 'none' && !fechado.pausado,
    JSON.stringify(fechado));
  ok('minimapa celular sem erro', !erros.length, erros[0]?.slice(0, 200) || '');
  await ctx.close();
});
// Desktop Alto (auditoria 26/12): sem travar a queda automatica, "Alto OK"
// pode ter sido Medio. Trava qCooldownAte e exige qualidade no fim.
async function abrirDesktop(q) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1, hasTouch: false });
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(alvo + q, { timeout: 180000 });
  await page.waitForFunction(() => typeof S !== 'undefined' && S.ready, null, { timeout: 180000 });
  await page.evaluate(() => { S.qCooldownAte = Infinity; }); // trava queda automatica
  await page.waitForTimeout(3000);
  return { page, erros };
}
await caso('desktop alto', async () => {
  const { page, erros } = await abrirDesktop('?qualidade=alto&hora=14');
  const est = await page.evaluate(() => {
    const gl = document.getElementById('canvas').getContext('webgl2');
    return { q: S.qualidade, pos: QUAL[S.qualidade].pos,
      sombra: QUAL[S.qualidade].sombraMapa, glErro: gl ? gl.getError() : -1 };
  });
  ok('desktop pos+sombra 2048+gl limpo', est.pos && est.sombra === 2048 && est.glErro === 0,
    JSON.stringify(est));
  const sobre = await page.evaluate(() => {
    const ids = ['hud', 'joystick', 'up', 'down', 'avatar', 'qualidade', 'minimapa'];
    const rs = ids.map(id => [id, document.getElementById(id)?.getBoundingClientRect()])
      .filter(([, r]) => r && r.width > 0);
    const fora = rs.filter(([, r]) => r.left < -1 || r.top < -1 ||
      r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([id]) => id);
    const cruzam = [];
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i][1], b = rs[j][1];
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
        cruzam.push(rs[i][0] + 'x' + rs[j][0]);
    }
    return { fora, cruzam };
  });
  ok('desktop HUD sem sobreposicao', !sobre.fora.length && !sobre.cruzam.length,
    JSON.stringify(sobre));
  // minimapa PC ~180px no canto; abre grande SEM pausar, Esc fecha
  const miniW = await page.evaluate(() =>
    document.getElementById('minimapa')?.getBoundingClientRect().width);
  await page.click('#minimapa'); await page.waitForTimeout(600);
  const mapaPc = await page.evaluate(() => ({
    fundo: document.getElementById('mapaFundo').style.display,
    pausado: S.pausadoMapa }));
  await luz(page, 'mapa_pc');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const mapaFechado = await page.evaluate(() =>
    document.getElementById('mapaFundo').style.display);
  ok('minimapa PC 180px abre sem pausar, Esc fecha',
    miniW >= 170 && miniW <= 190 && mapaPc.fundo === 'flex' &&
    !mapaPc.pausado && mapaFechado === 'none',
    JSON.stringify({ miniW, mapaPc, mapaFechado }));
  await luz(page, 'desktop_alto_14');
  // embarca e voa: lateral (A/D e setas) nao pode fazer a camera seguir
  await page.click('#avatar'); await page.waitForTimeout(4000);
  await page.keyboard.down('w'); await page.waitForTimeout(3000); await page.keyboard.up('w');
  // GPU simulada: a transicao de embarque (camTrans) ainda pode estar
  // deslizando o yaw quando a lateral comeca — medir ai acusa a trava
  // pelo deslize do embarque (falha pre-existente, sem minimapa tambem).
  await page.waitForFunction(() => !S.camTrans, null, { timeout: 60000 });
  for (const tecla of ['a', 'ArrowLeft']) {
    const yaw0 = await page.evaluate(() => S.yaw);
    await page.keyboard.down(tecla); await page.waitForTimeout(3000);
    await page.keyboard.up(tecla);
    const yaw1 = await page.evaluate(() => S.yaw);
    ok('lateral ' + tecla + ' camera nao segue', Math.abs(yaw1 - yaw0) < 0.05,
      `yaw ${yaw0.toFixed(2)}->${yaw1.toFixed(2)}`);
  }
  // mouse segurado parado 3 s: camera nao mexe (dedo parado nao trava)
  const yaw0 = await page.evaluate(() => S.yaw);
  await page.mouse.move(960, 540); await page.mouse.down();
  await page.waitForTimeout(3000); await page.mouse.up();
  const yaw1 = await page.evaluate(() => S.yaw);
  ok('mouse parado 3s camera nao mexe', Math.abs(yaw1 - yaw0) < 0.05,
    `yaw ${yaw0.toFixed(2)}->${yaw1.toFixed(2)}`);
  // roda do mouse: zoom muda dist; descer em Kuralis abre recorte
  const d0 = await page.evaluate(() => S.distTarget);
  await page.mouse.wheel(0, -600); await page.waitForTimeout(1500);
  const d1 = await page.evaluate(() => S.distTarget);
  ok('roda do mouse zoom', Math.abs(d1 - d0) > 0.5, `dist ${d0.toFixed(0)}->${d1.toFixed(0)}`);
  await page.evaluate(() => { S.avatar.ativo = false; S.centerX = ANCORA_RECORTE.wx;
    S.centerZ = ANCORA_RECORTE.wz; S.distTarget = S.dist = 12; });
  await page.waitForTimeout(8000);
  const t = await page.evaluate(() => S.recorte.t);
  ok('descer em Kuralis abre recorte', t > 0.85, `t=${t.toFixed(2)}`);
  const fim = await page.evaluate(() => S.qualidade);
  ok('desktop termina em alto', fim === 'alto', 'qualidade=' + fim);
  ok('desktop sem erro', !erros.length, erros[0]?.slice(0, 200) || '');
  await page.close();
  // painel Medio x Alto, 14h e 23h (poucos tokens: 1 imagem)
  const prints = [];
  for (const [q, h] of [['medio', 14], ['alto', 14], ['medio', 23], ['alto', 23]]) {
    const { page: pg } = await abrirDesktop(`?qualidade=${q}&hora=${h}`);
    const png = await pg.screenshot({ timeout: 180000 });
    prints.push(png.toString('base64'));
    await pg.close();
  }
  const painel = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const dataUrl = await painel.evaluate(async imgs => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 540;
    const x = c.getContext('2d');
    for (let i = 0; i < 4; i++) {
      const im = new Image(); im.src = 'data:image/png;base64,' + imgs[i]; await im.decode();
      x.drawImage(im, (i % 2) * 480, Math.floor(i / 2) * 270, 480, 270);
    }
    return c.toDataURL('image/png');
  }, prints);
  fs.writeFileSync(path.join(out, 'painel_medio_alto.png'),
    Buffer.from(dataUrl.split(',')[1], 'base64'));
  await painel.close();
  ok('painel medio x alto gerado', true, 'painel_medio_alto.png');
});
await browser.close();
console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK');
process.exit(falhas ? 1 : 0);
