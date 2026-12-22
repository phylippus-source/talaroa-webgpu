# TASK: Build `talaroa-webgpu` — Pure WebGPU 3D Atlas of the Grande Ilha de Talaroa (Virgin Natural Map)

You are working inside the Git repository root `talaroa-webgpu/`. Do NOT modify anything outside this directory.
(You may read `..\abyssal-garden\source\build.mjs` and `..\abyssal-garden\source\src\quality.js` only if helpful for style conventions, though everything needed is specified below.)

## 1. Strict Scope: VIRGIN NATURAL MAP ONLY
- **NO** roads (`RT-`), **NO** railways (`FT-`), **NO** buildings, cities, ports, or artificial structures.
- Pure natural geology, climate/biomes, ocean, rivers, snow/glaciers, sky, and optional subtle volcanic steam at Monte Kura.
- Include **8 optional reference pins/labels** (world-space overlay projected to 2D HUD markers or tiny glowing beacons) that are **OFF by default** so the default view is completely virgin, toggleable in the HUD (`Reference Pins`).

## 2. Canon Geography — Volume 1 (Grande Ilha de Talaroa)
- **Scale & Orientation:** ~550,000 km², elongated along the **NE–SW axis (~1,100 km long)** and **SE–NW width (~550–650 km)**, located in the South Indian Ocean (~25°S 80°E).
  - Use world units in **kilometers** (e.g., `1 world unit = 1 km` horizontally in world space, with vertical height stored in meters and scaled consistently — e.g., `y_km = alt_m / 1000.0` or exaggerated gently via a live HUD slider `Vertical Scale` default `4.0x` so the 4,700 m peak and ridges read dramatically from dirigible altitude, with `1.0x` true-scale selectable!).
- **Coordinate convention:** `+X = East`, `-X = West`, `-Z = North`, `+Z = South`, `+Y = Up`. So the island spine runs along diagonal **SW (`-x, +z`) → NE (`+x, -z`)**.
- **Carved Coastline (procedural, organic, NO boxy edges):**
  - **SW:** Baías de Mandlav (deeply indented sheltered bays).
  - **NW:** Enseada do Poente (Vespera bay/cove).
  - **NE:** Baía de Vantapo + warm cyan estuary **Barra do Talavai / Porto Marciano** where the main river meets the sea.
  - **SE/S:** Pontal do Sotavento (headland/peninsula framing the drier southern savanna coast).
- **Two-Arc Tectonics + Longitudinal Graben:**
  - **Outer Basalt Arc (SE/S side):** High basaltic plateau/ridge (**2,500–3,800 m**) facing **SE trade winds**. Orographic uplift creates:
    - **Várzea de Kuralis (SE windward plain):** lush wet green coastal/alluvial plain (moisture `0.75–1.0`).
    - **Savana de Suralis (SE/S rain-shadow lee):** drier golden-olive savanna (moisture `0.15–0.45`).
  - **Fenda de Mavakura (SW → NE longitudinal rift/graben):** Deep valley between the outer and inner arcs carrying the **Rio Talavai** from Monte Kura's geothermal meltwater headwaters (SW) straight along the rift to the warm cyan NE estuary (**Barra do Talavai / Porto Marciano**).
  - **Inner Old Shield Arc (NW / center-NW):** Older eroded shield ridge (**1,200–2,200 m**) stepping onto the cooler, slightly drier **Planalto Centralis** (center-NW).
- **Monte Kura (4,700 m):**
  - Moderately active stratovolcano in the **SW third** of the Cordilheira de Mavakura.
  - Summit peak reaches **4,700 m** (clamped/calibrated so `tMap` accurately records `~4700`).
  - Small summit caldera + **snow/glaciers above 3,200–3,700 m** (biased lower/heavier on **S/SW shaded slopes**, southern hemisphere aspect!).
  - Subtle geothermal steam / volcanic plume above the summit crater — **capped at `<= 48` alpha-blended billboards** (or lightweight soft rising puffs) so mobile GPU fillrate never collapses.

## 3. Hardware Targets & Performance Guardrails
- **Desktop:** Ryzen 7 5800X3D + RTX 3060 Ti → `LV = 0` (`High`).
- **Mobile:** Motorola Moto G52 (Snapdragon 680 / Adreno 610, Chrome Android WebGPU) → `LV = 2` (`Low`, `pointer:coarse` defaults cleanly to `LV = 2`).
- **Mandatory Guardrails:**
  1. `AA = LV > 1 ? 1 : 4` (never force 4x MSAA on mobile!).
  2. `TMAP = LV > 1 ? 512 : 1024` (`rgba16float`, filterable by hardware in core WebGPU with linear clamp sampler).
  3. **Floating Origin:** All vertex positions sent to clipmap & ocean shaders are shifted relative to `camXZ` (snapped per ring step to eliminate vertex swimming/shimmer and eliminate `float32` jitter over 1,100+ km!).
  4. **Zero-copy analytical ocean depth/refraction:** Read ocean depth directly from `tMap` (`-alt_m`), rendering shallow turquoise/cyan estuary tint (especially around Barra do Talavai NE) and animated surf foam along the shoreline without an extra MSAA resolve/copy pass.
  5. **Low texture samples in fragment shader:** Heightfield ray-shadow uses **6 lightweight taps** toward the sun direction (skipped/reduced on `LV = 2`).
  6. **Dynamic resolution scaler (`pix` / `det`)** using `timestamp-query` when supported (graceful fallback to `performance.now()` frame delta), plus `localStorage.talaroaLoad` crash watchdog + `device.lost` recovery.

## 4. Required File Structure & Architecture
Create the following files:

```text
source/
├── package.json         # esbuild devDependency, scripts: "build" & "build:readable"
├── build.mjs            # Concat ['quality.js','math.js','shaders.js','world.js','main.js'] into async IIFE, minWgsl on /*wgsl*/`...`, esbuild minify JS+CSS -> ../index.html
├── template.html        # Canvas + dark emerald/cyan cyberpunk-clean collapsible HUD + mobile touch controls
└── src/
    ├── quality.js       # LV (0/1/2), crash watchdog, AA, TMAP, RING_N, dynamic pix defaults (safe Moto G52 cap)
    ├── math.js          # Seeded PRNG, 2D/3D hash/value noise, fBm, ridged, domainWarp, mat4/vec3 helpers, reverse-Z infinite-far proj
    ├── world.js         # Heightfield generator filling Float32Array tMapData (TMAP x TMAP x 4) for rgba16float upload + height sampler sampleTMap(x,z); concentric 2D clipmap LOD ring geometry; radial ocean mesh (r ~ k^2); 8 reference site descriptors (Mandlav, Tepuni, Talaroa Centralis, Vespera, Kuralis, Suralis, Vantapo, Porto Marciano)
    ├── shaders.js       # WGSL modules sharing common prefix vars (S_G, S_B) via JS + concatenation:
    │                      - Analytical Rayleigh + Mie sky dome + procedural fBm clouds + aerial perspective fog
    │                      - Terrain clipmap shader (basalt, cliffs, windward forest, rain-shadow savanna, plateau, beaches, Rio Talavai water surface, snow/glaciers biased S/SW, 6-step heightfield ray-shadow, subtle crater glow)
    │                      - Radial Gerstner ocean shader (4 waves damped near shore, Fresnel sky reflection, cyan estuary mixing at NE river mouth, shoreline surf foam)
    │                      - Capped volcanic steam plume (<=48 soft billboards above Monte Kura)
    │                      - Lightweight bloom (down/up Karis) + ACES tonemap + IGN dither post pass
    └── main.js          # WebGPU init + clear error UI, static tMap (rgba16float -> use Float16/Uint16Array half-float encoder so upload works cleanly on ALL WebGPU implementations without requiring float32-filterable!), reverse-Z render pass, dirigible camera (Desktop: WASD/QE/Shift + drag/pointerlock + wheel speed; Mobile: virtual joystick left + up/down right), keys 0 (overview) & 1-8 (smooth fly-to), collapsible HUD (coords km, altitude m, FPS/ms, Vertical Scale slider, Sun Angle/Time slider, Trade Wind Angle, Seed rebuild, Reference Pins toggle OFF by default, Export/Import JSON config)
```

### Important WebGPU Technical Note on `rgba16float` Upload
When uploading CPU data to an `rgba16float` texture via `queue.writeTexture`, each channel MUST be **IEEE-754 float16 (`Uint16Array`)**, NOT `Float32Array`! Write a tiny exact JS `f32ToF16(v)` helper in `math.js` (handle 0, normals, subnormals, clamp Inf/NaN safely) and upload a `Uint16Array(TMAP * TMAP * 4)` with `bytesPerRow: TMAP * 8`. That guarantees core WebGPU hardware linear filtering (`sClamp`) with zero extra extensions on both RTX 3060 Ti and Moto G52 (Adreno 610).

### Important Clipmap & Winding Note
- Keep consistent triangle winding (`cullMode: 'back'` or `'none'` where safest on seams, and verify front-face normals point `+Y`).
- Ensure every WGSL `struct` obeys 16-byte uniform alignment (`vec4f` groups only — no loose `f32` next to `vec3f` causing size mismatch!).
- Keep all bind group indices between `main.js` and `shaders.js` strictly identical.
- Make sure the terrain renders cleanly from BOTH high orbital overview (`y ~ 220–450 km`, key `0`) AND low dirigible cruising (`y ~ 3–20 km`, keys `1–8`).
- Put 2D reference pin labels in an HTML overlay layer inside `template.html` projected from world coordinates using the camera `vp` matrix (hidden by default; shown when `Reference Pins` toggle is enabled).

## 5. Self-Verification Before Finishing
1. Inside `source/`, ensure `esbuild` is installed (`npm install` if `node_modules/esbuild` is absent; or report clearly if network install isn't available).
2. Run `npm run build:readable` and `npm run build` in `source/`.
3. Verify `..\index.html` exists and is non-empty.
4. Run a syntax check on the generated JS (e.g., `node --input-type=module` or extracting the `<script>` tag to a temp file and running `node --check`) so zero JS syntax errors exist.
5. Double-check all WGSL shader strings for balanced braces, exact `@group/@binding` matches, `var<uniform>` byte sizes matching `Float32Array` sizes in `main.js`, and `f32ToF16` texture upload `bytesPerRow`.
6. Provide a concise final summary with file list, sizes, build output, and any caveats.
