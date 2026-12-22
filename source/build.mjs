import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import url from 'node:url';
import { transformSync } from 'esbuild';

url.pathToFileURL(process.cwd());

const FILES = ['quality.js', 'math.js', 'shaders.js', 'world.js', 'main.js'];

const readFiles = () => FILES.map(f => fs.readFileSync(path.join('./src/', f), 'utf-8')).join('\n');

const wrap = (body) => `(async()=>{${body}\n})().catch(e=>{console.error(e);const el=document.getElementById('error');if(el){el.style.display='block';el.textContent='Failed to start: '+e.message;}})`;

const readTemplate = () => fs.readFileSync('./template.html', 'utf-8');

const minWgsl = (s) => s.replace(/\/\*wgsl\*\/\s*([\s\S]*?)\s*\/\*wgsl\*\/\s*/g, (m, code) => {
  code = code.replace(/\/\/.*$/gm, '');
  code = code.replace(/\s+/g, ' ').trim();
  code = code.replace(/[\[\]{}()=+\-*\/<>&|!%@;,:]/g, c => ' ' + c + ' ');
  return '/*wgsl*/' + code.trim() + '/*wgsl*/';
});

const build = () => {
  const readable = process.argv.includes('--readable');
  const js = readFiles();
  const html = readTemplate();
  
  if (readable) {
    const wrapped = wrap(js);
    const result = html.replace(/\/\*SCRIPT\*\//g, wrapped);
    fs.writeFileSync('../index.html', result);
  } else {
    const minWgslBlocks = minWgsl(js);
    const minJs = transformSync(wrap(js), { minify: true, target: 'es2022', legalComments: 'none' }).code.trim();
    const styleMatches = html.match(/<style>([\s\S]*?)<\/style>/g) || [];
    const minCss = styleMatches.map(s => {
      const css = s.match(/<style>([\s\S]*?)<\/style>/)[1];
      const minified = transformSync(css, { loader: 'css', minify: true }).code.trim();
      return '<style>' + minified + '</style>';
    }).join('\n');
    const injected = html.replace(/\/\*SCRIPT\*\//g, minJs).replace(/<style>([\s\S]*?)<\/style>/g, minCss);
    const collapsed = injected.replace(/\/>\s+</g, '><');
    fs.writeFileSync('../index.html', collapsed);
  }
  
  const content = fs.readFileSync('../index.html');
  const sizeKB = (content.length / 1024).toFixed(2);
  const gzip = zlib.gzipSync(content, { level: 9 });
  const gzipKB = (gzip.length / 1024).toFixed(2);
  console.log(`Size: ${sizeKB} KB, Gzip: ${gzipKB} KB`);
};

build();
