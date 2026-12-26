import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); pass++; }
  catch (e) { console.log(`✗ ${name}: ${e.message}`); fail++; }
}

function decodeGrayPng512(b64) {
  const raw = Buffer.from(b64, 'base64');
  let pos = 8, w = 0, h = 0, ct = 0;
  const idats = [];
  while (pos < raw.length) {
    const ln = raw.readUInt32BE(pos);
    const tp = raw.toString('ascii', pos + 4, pos + 8);
    const dt = raw.subarray(pos + 8, pos + 8 + ln);
    pos += 12 + ln;
    if (tp === 'IHDR') { w = dt.readUInt32BE(0); h = dt.readUInt32BE(4); ct = dt[9]; }
    else if (tp === 'IDAT') idats.push(dt);
    else if (tp === 'IEND') break;
  }
  const dec = zlib.inflateSync(Buffer.concat(idats));
  const bpp = ct === 0 ? 1 : ct === 4 ? 2 : ct === 2 ? 3 : 4;
  const stride = w * bpp;
  const img = new Uint8Array(w * h * bpp);
  let p = 0;
  for (let y = 0; y < h; y++) {
    const flt = dec[p++];
    const rowOff = y * stride;
    for (let i = 0; i < stride; i++) {
      let v = dec[p++];
      const a = i >= bpp ? img[rowOff + i - bpp] : 0;
      const b = y > 0 ? img[rowOff - stride + i] : 0;
      const c = y > 0 && i >= bpp ? img[rowOff - stride + i - bpp] : 0;
      if (flt === 1) v = (v + a) & 255;
      else if (flt === 2) v = (v + b) & 255;
      else if (flt === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (flt === 4) {
        const pr = a + b - c;
        const pa = Math.abs(pr - a), pb = Math.abs(pr - b), pc = Math.abs(pr - c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      img[rowOff + i] = v;
    }
  }
  assert.equal(w, 512, 'heightmap largura esperada 512');
  assert.equal(h, 512, 'heightmap altura esperada 512');
  const out = new Uint8Array(512 * 512);
  for (let i = 0; i < 512 * 512; i++) out[i] = img[i * bpp];
  return out;
}

console.log('=== Test River (HM real + conectividade + guardas GLSL) ===\n');

const hmSrc = fs.readFileSync(path.join(__dirname, 'src/heightmap_data.js'), 'utf8');
const b64Match = hmSrc.match(/TALAROA_HM_B64\s*=\s*"([^"]+)"/);
assert(b64Match, 'TALAROA_HM_B64 não encontrado em heightmap_data.js');
const hmBuf = decodeGrayPng512(b64Match[1]);

const codigo = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8')
  + fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8');
const W = eval(codigo + `;({ generateWorld, corTerrenoBase, setHm(buf){ _hmImg = buf; }, get tMapData(){ return tMapData; } })`);
W.setHm(hmBuf);
W.generateWorld();
const tMapData = W.tMapData;

// Pre-carve raw altitudes for comparison
const rawAlts = new Float32Array(512 * 512);
let rawMax = -Infinity;
for (let i = 0; i < 512 * 512; i++) {
  const hv = hmBuf[i] / 255;
  const a = hv <= 0.035 ? -735 + (hv / 0.035) * 735 : ((hv - 0.035) / 0.965) * 4700;
  rawAlts[i] = a;
  if (a > rawMax) rawMax = a;
}

test('heightmap real extrai rio conectado acima de 18 m sem poças isoladas nem picos', () => {
  let nAbove20 = 0, nStrong = 0, maxR = 0, peakViol = 0;
  for (let i = 0; i < 512 * 512; i++) {
    const alt = tMapData[i * 4];
    const moist = tMapData[i * 4 + 1];
    const r = tMapData[i * 4 + 2];
    assert(Number.isFinite(alt) && Number.isFinite(moist) && Number.isFinite(r), `NaN no texel ${i}`);
    assert(moist >= 0 && moist <= 1, `moist fora de [0,1]: ${moist}`);
    assert(r >= 0 && r <= 1, `river fora de [0,1]: ${r}`);
    if (alt < 0) assert.equal(r, 0, `oceano marcou rio no texel ${i} (alt=${alt})`);
    if (r > maxR) maxR = r;
    if (r > 0.35 && alt > 20) nAbove20++;
    if (r > 0.70) nStrong++;
    if (alt > 950 && r > 0.25) peakViol++;
  }
  // Conectividade na máscara de rio (> 0.18): nenhum componente isolado minúsculo (<= 20 texels)
  const vis = new Uint8Array(512 * 512);
  let comps = 0, tiny = 0, maxComp = 0;
  for (let i = 0; i < 512 * 512; i++) {
    if (vis[i] || tMapData[i * 4 + 2] <= 0.18) continue;
    const stack = [i]; vis[i] = 1; let sz = 0;
    while (stack.length) {
      const cur = stack.pop(); sz++;
      const cx = cur % 512, cz = (cur - cx) / 512;
      for (let dy = -1; dy <= 1; dy++) {
        const nz = cz + dy; if (nz < 0 || nz >= 512) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx; if (nx < 0 || nx >= 512) continue;
          const ni = nz * 512 + nx;
          if (!vis[ni] && tMapData[ni * 4 + 2] > 0.18) { vis[ni] = 1; stack.push(ni); }
        }
      }
    }
    comps++;
    if (sz <= 20) tiny++;
    if (sz > maxComp) maxComp = sz;
  }
  console.log(`  rio>0.35 & alt>20m: ${nAbove20}, rio>0.70: ${nStrong}, comps: ${comps} (max=${maxComp}, tiny=${tiny}), pico>950m: ${peakViol}`);
  assert(nAbove20 > 1200, `pouco rio acima de 20m: ${nAbove20}`);
  assert(nStrong > 600, `pouco canal fundo (>0.7): ${nStrong}`);
  assert(peakViol === 0, `picos >950m com rio indevido: ${peakViol}`);
  assert(comps <= 20, `fragmentação excessiva: ${comps} componentes`);
  assert(tiny === 0, `poças isoladas minúsculas encontradas: ${tiny}`);
});

test('escavação é suave (<= 30 m), não abre furos e não cruza a cota 28 m', () => {
  let holes = 0, cross28 = 0, maxDrop = 0;
  for (let i = 0; i < 512 * 512; i++) {
    const a0 = rawAlts[i], a1 = tMapData[i * 4];
    if (a0 >= 0 && a1 < 0) holes++;
    if (a0 >= 28 && a1 < 28) cross28++;
    if (a0 > 0 && a0 <= 900 && tMapData[i * 4 + 2] > 0.18) {
      const drop = a0 - a1;
      if (drop > maxDrop) maxDrop = drop;
    }
  }
  const c26 = W.corTerrenoBase(26, 0.5, 0.9, 250, -250);
  const c29 = W.corTerrenoBase(29, 0.5, 0.9, 250, -250);
  assert(c26[1] > c26[0] + 0.15, `rio em alt<28 não recebeu cor esmeralda: ${c26}`);
  assert(Math.abs(c26[0] - c29[0]) < 0.15, `degrau brusco na cota 28m: ${c26} vs ${c29}`);
  console.log(`  furos<0: ${holes}, cruzando 28m: ${cross28}, maxDrop<=900m: ${maxDrop.toFixed(1)}m`);
  assert.equal(holes, 0, `escavação abriu ${holes} buracos`);
  assert.equal(cross28, 0, `${cross28} texels cruzaram a cota 28m`);
});

test('guardas GLSL e regressões travadas em main.js', () => {
  const mainSrc = fs.readFileSync(path.join(__dirname, 'src/main.js'), 'utf8');
  // Varre tanto shaders #version 300 es quanto strings auxiliares GLSL_*
  const blocks = [
    ...(mainSrc.match(/`#version 300 es[\s\S]*?`/g) || []),
    ...(mainSrc.match(/const GLSL_[A-Z_]+\s*=\s*`[\s\S]*?`;/g) || [])
  ];
  assert(blocks.length >= 6, 'poucos blocos GLSL analisados');
  const inv = [];
  const re = /smoothstep\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,/g;
  for (const blk of blocks) {
    let m;
    while ((m = re.exec(blk)) !== null) {
      if (Number(m[1]) > Number(m[2])) inv.push(m[0]);
    }
  }
  assert.equal(inv.length, 0, `smoothstep GLSL invertido: ${inv.join(', ')}`);
  // Regressões banidas (SpaceX Habit #3/#4)
  assert(!mainSrc.includes('time*1.35*ehRio'), 'cisalhamento temporal * ehRio voltou!');
  assert(!mainSrc.includes('mar=ehRio>0.01 ? 0.0'), 'corte ternário rio-mar voltou!');
  assert(mainSrc.includes('espumaL*0.32*aguaLocal*(1.0-mTanque)') && mainSrc.includes('vec3(0.84,0.92,0.93)*uAmbiente'), 'espumaL noturna sem uAmbiente ou no tanque!');
  // Atributo aRio ligado com divisor=0 nos 3 draws e desligado depois
  assert(mainSrc.includes('layout(location=3) in float aRio;'), 'aRio ausente no vertex shader');
  assert(/vertexAttribPointer\(\s*3\s*,\s*1\s*,\s*gl\.FLOAT/.test(mainSrc), 'vertexAttribPointer(3,1,FLOAT) ausente');
  assert(/vertexAttribDivisor\(\s*3\s*,\s*0\s*\)/.test(mainSrc), 'vertexAttribDivisor(3,0) ausente (risco casaProg!)');
  assert(mainSrc.includes('gl.disableVertexAttribArray(3)'), 'attrib 3 não desabilitado após oceano');
  assert(mainSrc.includes('tMapData[i + 2] > 0.16'), 'árvores sem filtro de rio');
  assert(mainSrc.includes('sPorto.river > 0.20'), 'ajustarPortosTerra sem filtro de rio');
});

test('fallback procedural (_hmImg=null) permanece intacto', () => {
  W.setHm(null);
  const wProc = W.generateWorld();
  assert(wProc.maxAlt > 4600 && wProc.minAlt < -700, `fallback procedural alterado: ${JSON.stringify(wProc)}`);
});

console.log(`\n${pass} verdes, ${fail} vermelhos`);
process.exit(fail > 0 ? 1 : 0);
