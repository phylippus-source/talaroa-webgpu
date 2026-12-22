const GEO = { seed: 4700, vertScale: 4.0, windAngleDeg: 135, moistureGain: 1.0, sunElevDeg: 32, sunAzimDeg: 55 };
const INV_SQRT2 = 0.70710678;
const TMAP = 1600;
const CLIP_N = 128, CLIP_RINGS = 10, OCEAN_R = 64, OCEAN_A = 32;

function f32ToF16(v) {
  const s = Math.sign(v), abs = Math.abs(v);
  const e = Math.floor(Math.log2(abs) + 10);
  const m = Math.floor((abs / Math.pow(2, e - 10)) * 31.0);
  const f16 = Math.max(0, Math.min(31, Math.round(m)));
  return (s === -1 ? 0x8000 : 0) | (f16 << 10) | (e & 0x1f);
}

function generateWorld(cfg = GEO) {
  const { seed, vertScale, windAngleDeg, moistureGain, sunElevDeg, sunAzimDeg } = cfg;
  let tMapData = new Float32Array(TMAP * TMAP * 4);
  let tMapF16 = new Uint16Array(TMAP * TMAP * 4);

  const rng = (x) => {
    let v = Math.sin(x * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };

  for (let wy = 0; wy < TMAP; wy++) {
    for (let wx = 0; wx < TMAP; wx++) {
      const wxKm = (wx - TMAP / 2) * 0.5;
      const wzKm = (wy - TMAP / 2) * 0.5;
      const u = (wxKm - wzKm) * INV_SQRT2;
      const v = (wxKm + wzKm) * INV_SQRT2;

      let alt = 0, moist = 0, river = 0, heat = 0;

      const base = 0.5 * Math.sin(rng(wx * 1234.5) * Math.PI) * Math.sin(rng(wy * 5678.9) * Math.PI);
      const noise = 0.3 * Math.sin(wx * 0.01 * Math.PI) * Math.sin(wy * 0.01 * Math.PI);
      const terrain = base + noise + 0.2 * Math.sin(wx * 0.02 * Math.PI) * Math.cos(wy * 0.015 * Math.PI);

      const coastMask = Math.sqrt(Math.pow(u / 545, 2) + Math.pow(v / 295, 2));
      const coastFactor = Math.max(0, 1 - coastMask);
      const domainWarp = 0.5 * Math.sin(u * 0.002) * Math.cos(v * 0.002);

      const mandlav = (u >= -460 && u <= -320 && v >= -40 && v <= 80) ? 0.3 : 0;
      const enseada = (u >= 60 && u <= 190 && v >= -260 && v <= -170) ? 0.25 : 0;
      const vantapo = (u >= 420 && u <= 540 && v >= -60 && v <= 50) ? 0.35 : 0;
      const pontal = (u >= 120 && u <= 260 && v >= 210 && v <= 300) ? 0.2 : 0;

      const kuraPeak = (u >= -300 && u <= -250 && v >= -50 && v <= 50) ? 0.8 : 0;
      const kuraAlt = kuraPeak ? 4700 * Math.exp(-Math.pow(u + 275, 2) / 1800 - Math.pow(v - 20, 2) / 800) : 0;

      const vRift = -15 + 35 * Math.sin(u * 0.0045);
      const riftMask = (u >= -280 && u <= 510) ? Math.exp(-Math.pow(v - vRift, 2) / 2500) : 0;

      const basaltArc = (v >= 70 && v <= 175) ? 0.4 * Math.exp(-Math.pow(v - 120, 2) / 2000) : 0;
      const centralis = (u >= -40 && u <= 180 && v >= -160 && v <= -70) ? 0.3 * Math.exp(-Math.pow(u - 70, 2) / 3000 - Math.pow(v + 115, 2) / 2000) : 0;

      const kuralis = (u >= -20 && u <= 220 && v >= 165 && v <= 265) ? 0.5 * Math.exp(-Math.pow(u - 100, 2) / 4000 - Math.pow(v - 215, 2) / 3000) : 0;
      const suralis = (u >= 180 && u <= 360 && v >= 100 && v <= 240) ? 0.3 * Math.exp(-Math.pow(u - 270, 2) / 5000 - Math.pow(v - 170, 2) / 3000) : 0;

      const kuraBase = kuraAlt + (kuraPeak ? 100 : 0);
      const terrainAlt = terrain * 4700 * (1 - coastFactor) * (1 + domainWarp) + kuraAlt + basaltArc * 2500 + centralis * 1200;
      const riftAlt = riftMask * vRift;
      const finalAlt = Math.max(0, terrainAlt + riftAlt + kuralis * 200 + suralis * 100);

      const windDir = (windAngleDeg + 180) * Math.PI / 180;
      const windX = Math.cos(windDir), windY = Math.sin(windDir);
      const windDist = Math.abs(u * windX + v * windY);
      const orographic = Math.exp(-windDist * 0.003) * (1 - coastFactor);

      const kuraHeat = kuraPeak ? Math.exp(-Math.pow(u + 275, 2) / 1200 - Math.pow(v - 20, 2) / 600) : 0;
      const heatFactor = 0.3 * kuraHeat + 0.2 * orographic;

      alt = finalAlt * vertScale;
      moist = orographic * moistureGain + kuralis * 0.5 + (1 - riftMask) * 0.3;
      river = riftMask * 0.9 + (coastFactor > 0.8) ? 0.5 : 0;
      heat = heatFactor;

      const idx = (wx * TMAP + wy) * 4;
      tMapData[idx] = alt;
      tMapData[idx + 1] = moist;
      tMapData[idx + 2] = river;
      tMapData[idx + 3] = heat;
      tMapF16[idx] = f32ToF16(alt);
      tMapF16[idx + 1] = f32ToF16(moist * 31);
      tMapF16[idx + 2] = f32ToF16(river * 31);
      tMapF16[idx + 3] = f32ToF16(heat * 31);
    }
  }

  return { tMapData, tMapF16 };
}

function sampleTMap(wx, wz) {
  const wxI = Math.floor(wx / 0.5), wzI = Math.floor(wz / 0.5);
  const wxF = wx / 0.5 - wxI, wzF = wz / 0.5 - wzI;
  const wxC = Math.max(0, Math.min(TMAP - 1, wxI)), wzC = Math.max(0, Math.min(TMAP - 1, wzI));
  const wxN = Math.min(TMAP - 1, wxC + 1), wzN = Math.min(TMAP - 1, wzC + 1);

  const idx = (wxC * TMAP + wzC) * 4;
  const nx = (wxN * TMAP + wzC) * 4;
  const ny = (wxC * TMAP + wzN) * 4;
  const nxy = (wxN * TMAP + wzN) * 4;

  const w = 1 - wxF, v = 1 - wzF;
  const alt = w * v * tMapData[idx] + w * vF * tMapData[nx] + wF * v * tMapData[ny] + wF * vF * tMapData[nxy];
  const moist = w * v * tMapData[idx + 1] + w * vF * tMapData[nx + 1] + wF * v * tMapData[ny + 1] + wF * vF * tMapData[nxy + 1];
  const river = w * v * tMapData[idx + 2] + w * vF * tMapData[nx + 2] + wF * v * tMapData[ny + 2] + wF * vF * tMapData[nxy + 2];
  const heat = w * v * tMapData[idx + 3] + w * vF * tMapData[nx + 3] + wF * v * tMapData[ny + 3] + wF * vF * tMapData[nxy + 3];

  return { alt, moist, river, heat };
}

function buildClipmapMesh(N = CLIP_N, rings = CLIP_RINGS) {
  const vertices = new Float32Array(N * rings * 4 * 4);
  const indices = new Uint32Array(N * rings * 6 * 2);
  const baseCellKm = 0.5;
  const ringMeta = [];

  let idx = 0;
  for (let r = 0; r < rings; r++) {
    const radius = (r + 1) * 24;
    const isSolid = r === 0;
    ringMeta.push({ radius, isSolid, cellCount: N });

    for (let i = 0; i < N; i++) {
      const theta = 2 * Math.PI * i / N;
      const x = Math.cos(theta) * radius, z = Math.sin(theta) * radius;
      const edgeMask = isSolid ? 0xf : 0x0;

      for (let j = 0; j < 4; j++) {
        const angle = theta + j * Math.PI / 2;
        const lx = Math.cos(angle) * x, lz = Math.sin(angle) * x;
        vertices[idx++] = lx, vertices[idx++] = lz, vertices[idx++] = r, vertices[idx++] = edgeMask;
      }
    }
  }

  let iIdx = 0;
  for (let r = 0; r < rings; r++) {
    for (let i = 0; i < N; i++) {
      const base = i * 4;
      indices[iIdx++] = base;
      indices[iIdx++] = base + 1;
      indices[iIdx++] = base + 2;
      indices[iIdx++] = base + 2;
      indices[iIdx++] = base + 3;
      indices[iIdx++] = base;
    }
  }

  return { vertices, indices, ringMeta, baseCellKm };
}

function buildRadialOceanMesh(nr = OCEAN_R, na = OCEAN_A, maxRadiusKm = 1400) {
  const vertices = new Float32Array((nr + 1) * (na + 1) * 2);
  const indices = new Uint32Array((nr + 1) * na * 2 * 2);

  const r = (i) => maxRadiusKm * Math.pow(i / nr, 2);

  let idx = 0;
  for (let i = 0; i <= nr; i++) {
    const ri = r(i);
    for (let j = 0; j <= na; j++) {
      const theta = 2 * Math.PI * j / na;
      vertices[idx++] = Math.cos(theta) * ri, vertices[idx++] = Math.sin(theta) * ri;
    }
  }

  let iIdx = 0;
  for (let i = 0; i < nr; i++) {
    for (let j = 0; j < na; j++) {
      const base = i * (na + 1) + j;
      indices[iIdx++] = base;
      indices[iIdx++] = base + 1;
      indices[iIdx++] = base + na + 1;
      indices[iIdx++] = base + na + 1;
      indices[iIdx++] = base + 1;
      indices[iIdx++] = base + na + 2;
    }
  }

  return { vertices, indices };
}

const REF_SITES = [
  { id: 0, name: "Monte Kura", role: "pico_vulcano", u: -275, v: 20, wx: -275 * INV_SQRT2, wz: -275 * INV_SQRT2, viewAltKm: 4.7 },
  { id: 1, name: "Fenda de Mavakura", role: "rift", u: 115, v: -15, wx: 115 * INV_SQRT2, wz: 115 * INV_SQRT2, viewAltKm: 0.35 },
  { id: 2, name: "Planalto Centralis", role: "plateau", u: 70, v: -115, wx: 70 * INV_SQRT2, wz: -115 * INV_SQRT2, viewAltKm: 1.0 },
  { id: 3, name: "Baías de Mandlav", role: "bays", u: -400, v: 20, wx: -400 * INV_SQRT2, wz: -400 * INV_SQRT2, viewAltKm: 0.05 },
  { id: 4, name: "Várzea de Kuralis", role: "wetland", u: 100, v: 215, wx: 100 * INV_SQRT2, wz: 215 * INV_SQRT2, viewAltKm: 0.12 },
  { id: 5, name: "Savana de Suralis", role: "savanna", u: 270, v: 170, wx: 270 * INV_SQRT2, wz: 170 * INV_SQRT2, viewAltKm: 0.08 },
  { id: 6, name: "Enseada do Poente", role: "harbor", u: 125, v: -215, wx: 125 * INV_SQRT2, wz: -215 * INV_SQRT2, viewAltKm: 0.03 },
  { id: 7, name: "Barra do Talavai", role: "barrier", u: 480, v: -25, wx: 480 * INV_SQRT2, wz: -480 * INV_SQRT2, viewAltKm: 0.02 }
];
