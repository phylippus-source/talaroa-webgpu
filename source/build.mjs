import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { transformSync } from 'esbuild';


const FILES = ['math.js', 'heightmap_data.js', 'kuralis.js', 'world.js', 'poi.js', 'missions.js', 'era.js', 'detail_tex.js', 'hud_game.js', 'minimapa.js', 'editor.js', 'main.js'];

const readFiles = () => FILES.map(f => fs.readFileSync(path.join('./src/', f), 'utf-8')).join('\n');

const wrap = (body) => `(async()=>{${body}\n})().catch(e=>{console.error(e);const el=document.getElementById('error');if(el){el.style.display='block';el.textContent='Failed to start: '+e.message;}})`;

const readTemplate = () => fs.readFileSync('./template.html', 'utf-8');

const build = () => {
  const readable = process.argv.includes('--readable');
  const js = readFiles();
  const html = readTemplate();
  
  if (readable) {
    const wrapped = wrap(js);
    const result = html.replace(/\/\*SCRIPT\*\//g, () => wrapped);
    fs.writeFileSync('../index.html', result);
  } else {
    const minJs = transformSync(wrap(js), { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
    const styleMatches = html.match(/<style>([\s\S]*?)<\/style>/g) || [];
    const minCss = styleMatches.map(s => {
      const css = s.match(/<style>([\s\S]*?)<\/style>/)[1];
      const minified = transformSync(css, { loader: 'css', minify: true }).code.trim();
      return '<style>' + minified + '</style>';
    }).join('\n');
    const injected = html.replace(/\/\*SCRIPT\*\//g, () => minJs).replace(/<style>([\s\S]*?)<\/style>/g, () => minCss);
    const collapsed = injected.replace(/>\s+</g, '><');
    fs.writeFileSync('../index.html', collapsed);
  }
  
  // Guarda anti-tela-branca (23/12/2026): replace com string interpretava
  // $& do JS minificado e injetava /*SCRIPT*/ no meio do codigo — script
  // inteiro morria no parse e o G52 mostrava HUD sobre branco. Callback
  // acima resolve; esta checagem impede regressao silenciosa.
  const finalHtml = fs.readFileSync('../index.html', 'utf-8');
  if (finalHtml.includes('/*SCRIPT*/')) throw new Error('build: /*SCRIPT*/ vazou pro index.html');
  const scripts = [...finalHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const scriptFinal = scripts[scripts.length - 1];
  if (!scriptFinal) throw new Error('build: <script> nao encontrado no index.html');
  new Function(scriptFinal[1]); // parse: sintaxe quebrada nao publica
  const content = fs.readFileSync('../index.html');
  const sizeKB = (content.length / 1024).toFixed(2);
  const gzip = zlib.gzipSync(content, { level: 9 });
  const gzipKB = (gzip.length / 1024).toFixed(2);
  console.log(`Size: ${sizeKB} KB, Gzip: ${gzipKB} KB`);
};

build();
