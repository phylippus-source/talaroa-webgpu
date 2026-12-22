import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import url from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

const qualityCode = fs.readFileSync(path.join(__dirname, 'src/quality.js'), 'utf8');
const mathCode = fs.readFileSync(path.join(__dirname, 'src/math.js'), 'utf8');
const worldCode = fs.readFileSync(path.join(__dirname, 'src/world.js'), 'utf8');
const meshesCode = fs.readFileSync(path.join(__dirname, 'src/meshes.js'), 'utf8');

const combined = qualityCode + mathCode + worldCode + meshesCode;

const ctx = vm.createContext({
  console,
  Math,
  NaN,
  Infinity,
  Number,
  Array,
  Uint16Array,
  Float32Array,
  Uint32Array,
});

const suffix = `;globalThis.__W = { TMAP, WORLD_KM, generateWorld, sampleTMap, buildClipmapMesh, buildRadialOceanMesh, REF_SITES, noise2, fbm2, f32ToF16, f16ToF32, get tMapData() { return tMapData; }, get tMapF16() { return tMapF16; } };`;

vm.runInContext(combined + suffix, ctx);

const { noise2, fbm2, f32ToF16, f16ToF32, generateWorld, buildClipmapMesh, buildRadialOceanMesh, REF_SITES } = ctx.__W;

let pass = 0, fail = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✓ ${name}`);
    pass++;
  } catch (e) {
    console.log(`✗ ${name}: ${e.message}`);
    fail++;
  }
}

console.log('=== Test World ===\n');

test('noise2 e fbm2 em [0,1]', () => {
  const vals = [];
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * 100, y = Math.random() * 100;
    const n = noise2(x, y);
    const f = fbm2(x, y, 5);
    vals.push(n, f);
  }
  for (const v of vals) {
    assert(v >= -0.001 && v <= 1.001, `val out of range: ${v}`);
  }
});

test('f32ToF16 / f16ToF32 erro relativo < 0.5%', () => {
  const tests = [-800, 0.5, 1, 3500, 4700];
  for (const v of tests) {
    const f16 = f32ToF16(v);
    const back = f16ToF32(f16);
    const err = Math.abs(v - back) / (Math.abs(v) || 1);
    assert(err < 0.005, `err ${err} for ${v}`);
  }
});

const world = generateWorld();
const tMapData = ctx.__W.tMapData;
const tMapF16 = ctx.__W.tMapF16;

test('generateWorld: maxAlt em [4500,4800]', () => {
  let max = -Infinity;
  for (let i = 0; i < tMapData.length; i += 4) {
    max = Math.max(max, tMapData[i]);
  }
  assert(max >= 4500 && max <= 4800, `maxAlt ${max}`);
});

test('generateWorld: minAlt < -200', () => {
  let min = Infinity;
  for (let i = 0; i < tMapData.length; i += 4) {
    min = Math.min(min, tMapData[i]);
  }
  assert(min < -200, `minAlt ${min}`);
});

test('generateWorld: landRatio em [0.18,0.50]', () => {
  let count = 0;
  for (let i = 0; i < tMapData.length; i += 4) {
    if (tMapData[i] > 0) count++;
  }
  const ratio = count / (tMapData.length / 4);
  globalThis.metricsLandRatio = ratio;
  assert(ratio >= 0.18 && ratio <= 0.50, `landRatio ${ratio}`);
});

let riverCount = 0;
for (let i = 0; i < tMapData.length; i += 4) {
  if (tMapData[i + 2] > 0.3) riverCount++;
}
test(`river > 0.3 tem > 300 pixels`, () => {
  assert(riverCount > 300, `riverCount ${riverCount}`);
});

const INV_SQRT2 = 0.70710678;

function getMoist(u, v) {
  let sum = 0, count = 0;
  const du = 20, dv = 20;
  for (let i = -du; i <= du; i++) {
    for (let j = -dv; j <= dv; j++) {
      const xu = u + i, xv = v + j;
      const wx = (xu + xv) * INV_SQRT2, wz = (xv - xu) * INV_SQRT2;
      const wxI = Math.floor(wx / 0.5), wzI = Math.floor(wz / 0.5);
      const wxC = Math.max(0, Math.min(511, wxI)), wzC = Math.max(0, Math.min(511, wzI));
      const wxF = wx / 0.5 - wxI, wzF = wz / 0.5 - wzI;
      const wxN = Math.min(511, wxC + 1), wzN = Math.min(511, wzC + 1);
      const idx = (wxC * 512 + wzC) * 4;
      const nx = (wxN * 512 + wzC) * 4;
      const ny = (wxC * 512 + wzN) * 4;
      const nxy = (wxN * 512 + wzN) * 4;
      const w = 1 - wxF, wF = wxF, v2 = 1 - wzF, v2F = wzF;
      const moist = w * v2 * tMapData[idx + 1] + w * v2F * tMapData[nx + 1] + wF * v2 * tMapData[ny + 1] + wF * v2F * tMapData[nxy + 1];
      sum += moist;
      count++;
    }
  }
  return sum / count;
}

const kuralis = { u: 100, v: 215 };
const suralis = { u: 270, v: 170 };

const kuralisMoist = getMoist(kuralis.u, kuralis.v);
const suralisMoist = getMoist(suralis.u, suralis.v);

test('Umidade Kuralis > Suralis', () => {
  assert(kuralisMoist > suralisMoist, `Kuralis ${kuralisMoist} <= Suralis ${suralisMoist}`);
});

test('Zero NaN/Infinity em tMapData', () => {
  for (let i = 0; i < tMapData.length; i++) {
    assert(!Number.isNaN(tMapData[i]), `NaN at ${i}`);
    assert(Number.isFinite(tMapData[i]), `Infinity at ${i}`);
  }
});

test('Zero NaN/Infinity em tMapF16', () => {
  for (let i = 0; i < tMapF16.length; i++) {
    assert(!Number.isNaN(tMapF16[i]), `NaN at ${i}`);
    assert(Number.isFinite(tMapF16[i]), `Infinity at ${i}`);
  }
});

const clipMesh = buildClipmapMesh();
const oceanMesh = buildRadialOceanMesh();

test('buildClipmapMesh retorna array não vazio', () => {
  assert(clipMesh.vertices.length > 0, 'vertices empty');
  assert(clipMesh.indices.length > 0, 'indices empty');
});

test('buildRadialOceanMesh retorna array não vazio', () => {
  assert(oceanMesh.vertices.length > 0, 'vertices empty');
  assert(oceanMesh.indices.length > 0, 'indices empty');
});

test('clipMesh índices válidos', () => {
  for (let i = 0; i < clipMesh.indices.length; i++) {
    assert(clipMesh.indices[i] < clipMesh.vertices.length / 4, `idx ${i} out of bounds`);
  }
});

test('oceanMesh índices válidos', () => {
  for (let i = 0; i < oceanMesh.indices.length; i++) {
    assert(oceanMesh.indices[i] < oceanMesh.vertices.length / 2, `idx ${i} out of bounds`);
  }
});

let firstClipNormalY = false;
let firstOceanNormalY = false;

for (let i = 0; i < clipMesh.indices.length; i += 6) {
  const p0 = [clipMesh.vertices[clipMesh.indices[i] * 4], clipMesh.vertices[clipMesh.indices[i] * 4 + 1], clipMesh.vertices[clipMesh.indices[i] * 4 + 1]];
  const p1 = [clipMesh.vertices[clipMesh.indices[i + 1] * 4], clipMesh.vertices[clipMesh.indices[i + 1] * 4 + 1], clipMesh.vertices[clipMesh.indices[i + 1] * 4 + 1]];
  const p2 = [clipMesh.vertices[clipMesh.indices[i + 2] * 4], clipMesh.vertices[clipMesh.indices[i + 2] * 4 + 1], clipMesh.vertices[clipMesh.indices[i + 2] * 4 + 1]];
  const x1 = p1[0] - p0[0], y1 = p1[1] - p0[1], z1 = p1[2] - p0[2];
  const x2 = p2[0] - p0[0], y2 = p2[1] - p0[1], z2 = p2[2] - p0[2];
  const ny = z1 * x2 - x1 * z2;
  if (i === 0 && ny > 0) firstClipNormalY = true;
}

for (let i = 0; i < oceanMesh.indices.length; i += 6) {
  const p0 = [oceanMesh.vertices[oceanMesh.indices[i] * 2], oceanMesh.vertices[oceanMesh.indices[i] * 2 + 1]];
  const p1 = [oceanMesh.vertices[oceanMesh.indices[i + 1] * 2], oceanMesh.vertices[oceanMesh.indices[i + 1] * 2 + 1]];
  const p2 = [oceanMesh.vertices[oceanMesh.indices[i + 2] * 2], oceanMesh.vertices[oceanMesh.indices[i + 2] * 2 + 1]];
  const x1 = p1[0] - p0[0], y1 = p1[1] - p0[1];
  const x2 = p2[0] - p0[0], y2 = p2[1] - p0[1];
  const ny = y1 * x2 - x1 * y2;
  if (!firstOceanNormalY && ny > 0) firstOceanNormalY = true;
}

test('primeiro triângulo clip normal +Y', () => {
  assert(firstClipNormalY, 'clip first triangle normal not +Y');
});

test('primeiro triângulo ocean normal +Y', () => {
  assert(firstOceanNormalY, 'ocean first triangle normal not +Y');
});

test('REF_SITES.length === 8', () => {
  assert(REF_SITES.length === 8, `REF_SITES.length ${REF_SITES.length}`);
});

console.log('\n=== Métricas ===');
console.log(`maxAlt: ${world.maxAlt}`);
console.log(`minAlt: ${world.minAlt}`);
console.log(`landRatio: ${metricsLandRatio}`);
console.log(`riverCount: ${riverCount}`);
console.log(`kuralisMoist: ${kuralisMoist}`);
console.log(`suralisMoist: ${suralisMoist}`);

const metrics = [
  { name: 'maxAlt', value: world.maxAlt },
  { name: 'minAlt', value: world.minAlt },
  { name: 'landRatio', value: metricsLandRatio },
  { name: 'riverCount', value: riverCount },
  { name: 'kuralisMoist', value: kuralisMoist },
  { name: 'suralisMoist', value: suralisMoist },
  { name: 'pass', value: pass },
  { name: 'fail', value: fail },
];

console.table(metrics);

process.exit(fail > 0 ? 1 : 0);
