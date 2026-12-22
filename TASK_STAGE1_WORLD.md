# STAGE 1 OF 2: Foundation, Math & Volume 1 Tectonic World (`talaroa-webgpu`)

You are working inside the Git repository root `talaroa-webgpu/`. Do NOT modify anything outside this directory.

## CRITICAL RULES (READ FIRST)
1. **Windows PowerShell 5.1:** **NEVER use `&&`** in shell commands! Use `;` or run one command per bash call.
2. **NO ES `import`/`export` in `source/src/*.js`:** Just like `..\abyssal-garden\source\`, `build.mjs` concatenates `['quality.js', 'math.js', 'shaders.js', 'world.js', 'main.js']` inside one shared async IIFE scope. Every file in `source/src/` declares top-level globals (`const`, `let`, `function`) with NO `import` and NO `export`.
3. **NO STUBS OR PLACEHOLDERS:** Every function must be 100% implemented and passing `node source/test_world.mjs`. Zero `// TODO`, zero `// Implementation details would be...`.
4. **STRICT FILE SCOPE:** Create **ONLY** the 6 files listed below. Do NOT create `shaders.js`, `main.js`, or `template.html` yet (Stage 2 creates those on the next turn).
5. **Do NOT waste turns running `npm install` in Stage 1** — Stage 2 installs `esbuild` and builds `index.html`. Just create `source/package.json` and `source/build.mjs` and verify Stage 1 with `node source/test_world.mjs`.

---

## Files to Create (ONLY these 6)

### 1. `source/package.json`
```json
{
  "name": "talaroa-webgpu",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "node build.mjs",
    "build:readable": "node build.mjs --readable"
  },
  "devDependencies": {
    "esbuild": "^0.28.2"
  }
}
```

### 2. `source/build.mjs`
Clean single-file bundler (exact pattern from `..\abyssal-garden\source\build.mjs`):
- Reads `FILES = ['quality.js', 'math.js', 'shaders.js', 'world.js', 'main.js']` from `./src/`.
- Joins them with `'\n'`.
- Wraps inside an async IIFE with top-level fatal error handler displaying inside `#error`:
  `const wrap = (body) => "(async()=>{" + body + "\n})().catch(e=>{console.error(e);const el=document.getElementById('error');if(el){el.style.display='block';el.textContent='Failed to start: '+e.message;}});";`
- Reads `./template.html`.
- If `--readable` is passed: injects `wrap(js)` replacing `/*SCRIPT*/`.
- Otherwise:
  - Runs `minWgsl` on `` /*wgsl*/`([^`]*)` `` template literals (strips `//` comments, collapses whitespace, trims spaces around `[{}()\[\];,:=+\-*\/<>&|!%@]` while preserving strings safely).
  - Minifies JS with `esbuild.transformSync(wrap(js), { minify: true, target: 'es2022', legalComments: 'none' }).code.trim()`.
  - Minifies inline `<style>...</style>` CSS with `esbuild.transformSync(css, { loader: 'css', minify: true }).code.trim()`.
  - Collapses HTML whitespace (`/>\s+</g -> '><'`) and replaces `/*SCRIPT*/`.
- Writes `../index.html` and prints KB + gzipped KB using `node:zlib` `gzipSync(..., { level: 9 })`.

### 3. `source/src/quality.js`
Pure global constants, safe to load in BOTH browser and Node (no crash when `window`/`navigator`/`localStorage` are absent):
- `const HAS_DOM = typeof window !== 'undefined' && typeof navigator !== 'undefined';`
- `const mob = HAS_DOM && typeof matchMedia === 'function' ? matchMedia('(pointer:coarse)').matches : false;`
- `const mem = HAS_DOM ? (navigator.deviceMemory || 0) : 8;`
- Safe `keep(k, v)` helper wrapped in `try/catch` (no-op without `localStorage`).
- Load saved `localStorage.talaroa` (`"level,pixels,detail"`) and `localStorage.talaroaLoad` crash watchdog: if `bad && LV < 2`, bump `LV` and persist.
- Default `LV`: `mob ? 2 : (mem > 0 && mem <= 4 ? 2 : 0)` (Moto G52 / Adreno 610 = `LV=2`).
- Global constants:
  - `const AA = LV > 1 ? 1 : 4;`
  - `const TMAP = LV > 1 ? 512 : 1024;`
  - `const WORLD_KM = 1600;` (covers `-800` to `+800` km on X and Z)
  - `const CLIP_N = LV > 1 ? 64 : 96;` (even integer grid resolution per clipmap ring)
  - `const CLIP_RINGS = 6;`
  - `const OCEAN_R = LV > 1 ? 48 : 72;`
  - `const OCEAN_A = LV > 1 ? 72 : 108;`
  - `const RAY_STEPS = LV > 1 ? 0 : 6;`
  - `const PLUME_N = LV > 1 ? 24 : 48;`
  - `const PIX_MIN = 280000;`
  - `const PIX_MAX = LV > 1 ? 921600 : 3686400;`
  - `const PIX_DEFAULT = LV > 1 ? 518400 : 2073600;`

### 4. `source/src/math.js`
Pure global math helpers (no `import`/`export`):
- `const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);`
- `const mix = (a, b, t) => a + (b - a) * t;`
- `const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };`
- `mulberry32(seed)` seeded PRNG returning function `() => [0, 1)`.
- **Normalized** 2D integer hash `hash2(ix, iy, seed = 0)` using `Math.imul` bit-mixing returning float strictly in `[0, 1)` (NEVER return raw large ints!).
- `noise2(x, y, seed = 0)` smooth bilinear value noise returning strictly in `[0, 1]`.
- `fbm2(x, y, oct = 5, seed = 0)` normalized fBm returning strictly in `[0, 1]`.
- `ridged2(x, y, oct = 5, seed = 0)` normalized ridged multifractal `(1 - |2*noise - 1|)^2` returning strictly in `[0, 1]`.
- `warp2(x, y, amp, freq, seed = 0)` returning `[wx, wz]`.
- **Exact IEEE-754 float16 encoder** `f32ToF16(v)` returning integer `0..65535` using a shared 1-element `Float32Array` + `Uint32Array` bit view (handles `0`, `-0`, normals, subnormals, rounding, clamps to `[-65504, 65504]`, handles `NaN`/`Inf` safely).
- `f16ToF32(h)` exact inverse helper (for `test_world.mjs` verification).
- Vector/matrix helpers (column-major `Float32Array(16)` for WebGPU):
  - `vec3Norm(x, y, z)` -> `[nx, ny, nz]`
  - `mat4Mul(out, a, b)` -> `out`
  - `mat4LookAt(out, ex, ey, ez, tx, ty, tz, ux = 0, uy = 1, uz = 0)` -> `out` (right-handed view matrix)
  - `mat4ProjRevZ(out, fovYRad, aspect, near)` -> `out` (reverse-Z infinite far plane for WebGPU NDC `z ∈ [0, 1]`: `near` maps to `1`, `infinity` maps to `0`, `out[10] = 0`, `out[11] = -1`, `out[14] = near`)

### 5. `source/src/world.js`
Pure global Volume 1 tectonic terrain generator (NO roads, NO railways, NO buildings — virgin natural map ONLY):
- Global config:
  `const GEO = { seed: 4700, vertScale: 4.0, windAngleDeg: 135, moistureGain: 1.0, sunElevDeg: 32, sunAzimDeg: 55 };`
- Buffers:
  - `let tMapData = new Float32Array(TMAP * TMAP * 4);`
  - `let tMapF16 = new Uint16Array(TMAP * TMAP * 4);`
- **Coordinate System:**
  - `wx ∈ [-800, +800] km` (`+X` East), `wz ∈ [-800, +800] km` (`-Z` North, `+Z` South).
  - Rotate into island-aligned axes `(u, v)` along **NE–SW** spine:
    - Unit NE vector: `NE = (INV_SQRT2, -INV_SQRT2)` (`u > 0` = NE, `u < 0` = SW).
    - Unit SE vector: `SE = (INV_SQRT2, +INV_SQRT2)` (`v > 0` = SE, `v < 0` = NW).
    - `u = (wx - wz) * 0.70710678` (spine length `±550 km` → ~1,100 km).
    - `v = (wx + wz) * 0.70710678` (width `±300 km` → ~600 km).
- **Volume 1 Tectonics inside `generateWorld(cfg = GEO)`:**
  1. **Organic elongated coastline** (domain-warped elliptical SDF `sqrt((u/545)^2 + (v/295)^2)` + carved coastal bays):
     - Deep sheltered **Baías de Mandlav** (SW end: `u ≈ -460..-320, v ≈ -40..+80`).
     - **Enseada do Poente** (NW cove: `u ≈ +60..+190, v ≈ -260..-170`).
     - **Baía de Vantapo** + **Barra do Talavai** estuary mouth (NE end: `u ≈ +420..+540, v ≈ -60..+50`).
     - **Pontal do Sotavento** peninsula jutting slightly on SE/S (`u ≈ +120..+260, v ≈ +210..+300`).
     - Land mask must yield land coverage ratio roughly `0.25..0.42` of the `1600×1600` km box (~500–650k km²!).
  2. **Two-Arc Relief + Longitudinal Graben (`Fenda de Mavakura`):**
     - **Fenda de Mavakura:** meandering longitudinal rift valley along `v_rift(u)` near `v ≈ -15 + 35*sin(u*0.0045)` running from Monte Kura (`u ≈ -280`) to NE estuary (`u ≈ +500`). Carves down to low elevation (`80–350 m` inland, gently sloping to `0 m` at the NE mouth).
     - **Outer Basalt Arc (SE side, `v ≈ +70..+175`):** high rugged plateau/ridge (**2,500–3,800 m**) facing SE trade winds, lowering smoothly near NE tip and SW bays.
     - **Inner Old Shield Arc (NW side, `v ≈ -170..-60`):** older eroded ridge (**1,200–2,200 m**) opening onto **Planalto Centralis** (`u ≈ -40..+180, v ≈ -160..-70`, broad plateau ~`700–1,200 m`).
     - **Várzea de Kuralis (SE windward plain, `u ≈ -20..+220, v ≈ +165..+265`):** fertile low-elevation alluvial plain (`20–240 m`).
     - **Savana de Suralis (SE/S drier flank, `u ≈ +180..+360, v ≈ +100..+240`):** rain-shadow lee plain/low hills.
  3. **Monte Kura (4,700 m):**
     - Stratovolcano centered at `(u ≈ -275, v ≈ +20)` (SW third of Cordilheira de Mavakura), broad volcanic cone with ridged radial flanks and tiny summit caldera dip.
     - Track `maxAlt` after terrain generation and calibrate gently if needed so `maxAlt` sits cleanly in **`[4580, 4740] m`**!
     - Underwater shelf drops smoothly to `-800 m` deep sea (`minAlt < -300`).
  4. **Moisture Channel `G (1)` — Orographic Wind + Rain Shadow:**
     - Simulate SE trade wind direction from `cfg.windAngleDeg` (default `135°` SE→NW) by marching 6–10 short upwind samples or evaluating barrier height upwind along the wind vector:
       - Strong windward uplift before/on **Outer Basalt Arc** → lush wet **Várzea de Kuralis** (`G ≈ 0.72..0.98`).
       - Lower leeward moisture across **Savana de Suralis** & inner shadow (`G ≈ 0.16..0.42`).
       - Moderate moisture on **Planalto Centralis** (`G ≈ 0.40..0.60`).
       - Ensure average `G` in Várzea de Kuralis (`u ∈ [0,200], v ∈ [170,255]`) is clearly higher than in Savana de Suralis (`u ∈ [210,360], v ∈ [130,225]`).
  5. **River Channel `B (2)` — Rio Talavai:**
     - Trace smooth curve along the bottom of **Fenda de Mavakura** from Monte Kura geothermal meltwater (`u ≈ -255`) down to **Barra do Talavai** (`u ≈ +510`, reaching sea level `0 m`), widening near the warm cyan NE estuary (plus 2–3 short cascades from the outer arc).
     - Carve riverbed gently into altitude channel `R` so water hugs the valley floor.
     - Store `0..1` river intensity in channel `B`. Make sure `river > 0.3` covers plenty of pixels (`> 400` on 512×512).
  6. **Volcanic Heat / Slope Channel `A (3)`:**
     - Compute terrain gradient slope normalized `[0, 1]` and blend in geothermal heat halo near Monte Kura crater/upper flanks.
  7. **Pack `tMapF16` (`Uint16Array`):** encode all 4 channels with `f32ToF16()` (note: verify `f16` range handles `-800..+4700` accurately!).
- `sampleTMap(wx, wz)`: bilinear lookup clamped safely to `[0, TMAP - 1]`, returning `{ alt, moist, river, heat }`.
- `buildClipmapMesh(N = CLIP_N, rings = CLIP_RINGS)`:
  - Generates real 2D concentric LOD rings covering `[-HALF, +HALF]` around camera origin `(0, 0)`.
  - Ring `0` is a solid `N × N` grid spanning `[-half0, +half0]` with `half0 = 24` km.
  - Each subsequent ring `r = 1..rings-1` is a hollow square frame of width `2 * half_r` (`half_r = half0 * 2^r`, so ring 5 spans `±768 km` -> 1,536 km total!) with inner hole `[-half_{r-1}, +half_{r-1}]` omitted cleanly so rings never overlap and have **zero gaps** (match vertices along ring boundaries using `morphWeight = 1.0` at outer perimeter of ring `r` so WGSL can snap seamlessly to ring `r+1`).
  - Vertex layout: `Float32Array` with **4 floats per vertex**: `[lx, lz, ringIdx, edgeMask]`.
  - Indices: `Uint32Array` with consistent CCW `+Y` normal winding (`(a, c, b)` / `(b, c, d)` verified so `(p1-p0) x (p2-p0)` has `+Y > 0`!).
  - Returns `{ vertices, indices, ringMeta, baseCellKm }`.
- `buildRadialOceanMesh(nr = OCEAN_R, na = OCEAN_A, maxRadiusKm = 1400)`:
  - Concentric rings around `(0, 0)` with quadratic spacing `r(i) = maxRadiusKm * (i / nr) * (i / nr)` for dense shoreline/near-camera waves and full horizon coverage.
  - Vertex layout: `Float32Array` with **2 floats per vertex**: `[lx, lz]`.
  - Indices: `Uint32Array` with consistent CCW `+Y` winding.
  - Returns `{ vertices, indices }`.
- `const REF_SITES`: 8 entries with `{ id, name, role, u, v, wx, wz, viewAltKm }` (computed dynamically using `(u, v)` -> `(wx, wz)`):
  1. `Monte Kura` (`4.700 m — vulcão e geleiras`)
  2. `Fenda de Mavakura` (`Rio Talavai — graben longitudinal`)
  3. `Planalto Centralis` (`escudo centro-noroeste — sítio futuro`)
  4. `Baías de Mandlav` (`SW — baías fechadas`)
  5. `Várzea de Kuralis` (`SE — barlavento úmido`)
  6. `Savana de Suralis` (`SE/S — sombra de chuva`)
  7. `Enseada do Poente` (`NW — costa oeste`)
  8. `Barra do Talavai` (`NE — foz azul-ciano / Baía de Vantapo`)

### 6. `source/test_world.mjs`
Standalone verification script executed via `node source/test_world.mjs`:
- Uses `node:fs` + `node:vm` to load `src/quality.js`, `src/math.js`, `src/world.js` into a shared VM context (matching how `build.mjs` concatenates them!).
- Asserts:
  1. `noise2` and `fbm2` outputs over 200 samples stay strictly inside `[0, 1]`.
  2. `f32ToF16` / `f16ToF32` round-trip error `< 0.5%` on `0, -800, 0.5, 1.0, 3500, 4700`.
  3. `generateWorld()` produces `maxAlt` in `[4500, 4800]`, `minAlt < -200`, land ratio (`alt > 0`) in `[0.18, 0.50]`.
  4. `river > 0.3` count `> 300` pixels.
  5. Avg moisture in Várzea de Kuralis > avg moisture in Savana de Suralis.
  6. `buildClipmapMesh()` and `buildRadialOceanMesh()` produce non-empty finite vertex/index arrays, valid index bounds (`< vtxCount`), and verify at least the first triangle has positive `+Y` cross-product normal!
  7. Zero `NaN` or `Infinity` anywhere in `tMapData` or `tMapF16`.
- Prints concise summary table (TMAP, land %, min/max alt, river px, moisture Kuralis vs Suralis, clipmap vtx/tri count, ocean vtx/tri count) and exits `0`.

---

## Verification Before Finishing
1. Run `node source/test_world.mjs` (NO `&&`!). Must exit with code `0`.
2. Double-check NO `import`/`export` exists in `source/src/quality.js`, `source/src/math.js`, or `source/src/world.js`.
3. Double-check NO stub comments remain anywhere.
4. Reply with a short summary of files created and the exact printed output of `node source/test_world.mjs`.
