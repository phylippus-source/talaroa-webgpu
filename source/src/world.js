const GEO = { seed: 4700 };
const INV_SQRT2 = 0.70710678;
// tMapData: 512x512 texels x [alt (m), umidade, rio, rota]. Canal 3:
// mascara das rotas jogaveis D4-9 (0 fora, 1 no eixo). Stride fixo.
let tMapData = new Float32Array(512 * 512 * 4);
let _hmImg = null;

async function loadHeightmap() {
    if (typeof TALAROA_HM_B64 === 'undefined' || !TALAROA_HM_B64) return false;
    try {
        const res = await fetch('data:image/png;base64,' + TALAROA_HM_B64);
        const blob = await res.blob();
        const bmp = await createImageBitmap(blob);
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bmp, 0, 0, 512, 512);
        const px = ctx.getImageData(0, 0, 512, 512).data;
        const out = new Uint8Array(512 * 512);
        for (let i = 0; i < 512 * 512; i++) out[i] = px[i * 4];
        _hmImg = out;
        return true;
    } catch (e) {
        console.warn('Heightmap load fallback to procedural:', e);
        return false;
    }
}

function bay(u, v, uc, vc, ru, rv, k) {
    return k * Math.exp(-(((u - uc) / ru) ** 2 + ((v - vc) / rv) ** 2));
}

// D4-4 (Claude): bilateral 3x3, 3 passes, so alt>0 — apaga o degrau de
// 19 m do PNG 8 bits nas cotas baixas sem achatar serra/falesia/Kura:
// peso espacial exp(-d2/2) x peso de altura exp(-dh2/(2*60^2)), mistura
// w=1-smoothstep(600,1600,alt) (acima de 1600 m, intocado).
function suavizarBilateral(altMap, TMAP) {
    let src = altMap;
    for (let pass = 0; pass < 3; pass++) {
        const dst = new Float32Array(src);
        for (let z = 1; z < TMAP - 1; z++) for (let x = 1; x < TMAP - 1; x++) {
            const i = z * TMAP + x, a = src[i];
            if (a <= 0) continue;
            const w = 1 - smoothstep(600, 1600, a);
            if (w <= 0) continue;
            let soma = 0, pesos = 0;
            for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
                const b = src[i + dz * TMAP + dx];
                if (b <= 0) continue;
                const dh = b - a;
                const peso = Math.exp(-(dx * dx + dz * dz) / 2)
                    * Math.exp(-(dh * dh) / (2 * 60 * 60));
                soma += b * peso; pesos += peso;
            }
            if (pesos > 0) dst[i] = a + (soma / pesos - a) * w;
        }
        src = dst;
    }
    altMap.set(src);
    return altMap;
}

// D4-6 (Claude): terraplenagem so no caminho da imagem real.
// Platos nas 6 cidades (4 portos + Kuralis + Centralis, decisao do
// autor): nucleo de 10 km puxado 88% p/ a mediana local, margem
// suave ate 22 km — cidade le assentada sem achatar a ilha.
// Terracos: bandas de 50 m com piso plano e talude curto onde a
// encosta e media (60-1100 m); serra alta e planicie ficam fora.
// Oceano (alt<=1) nunca e levantado: plato nao cria terra nova.
// Centro cru das cidades costeiras cai no mar no HM real (portos ja
// deslizam ate 70 km p/ terra em ajustarPortosTerra): plato e rota
// usam o mesmo deslize, senao terraplenam oceano. Sem terra no raio
// (Vantapo, 138 km da costa no HM), mantem o centro canonico.
function centroTerra(altMap, TMAP, cx, cz, altMax) {
    const km = 1000 / TMAP;
    const altEm = (wx, wz) => {
        const x = clamp(Math.round((wx / 1000 + 0.5) * TMAP - 0.5), 0, TMAP - 1);
        const z = clamp(Math.round((wz / 1000 + 0.5) * TMAP - 0.5), 0, TMAP - 1);
        return altMap[z * TMAP + x];
    };
    if (altEm(cx, cz) > 1) return [cx, cz];
    for (let r = 2; r <= 70; r += 2) for (let k = 0; k < 24; k++) {
        const t = k / 24 * Math.PI * 2;
        const x = cx + Math.cos(t) * r, z = cz + Math.sin(t) * r;
        const a = altEm(x, z);
        if (a >= 10 && a <= altMax) return [x, z];
    }
    return [cx, cz];
}
function terraplenar(altMap, TMAP) {
    const centros = [
        [REF_SITES[3].wx + 8, REF_SITES[3].wz + 4],   // Mandlav
        [REF_SITES[5].wx + 57, REF_SITES[5].wz - 14], // Suralis
        [298, -436],                                  // Vantapo
        [-304, -112],                                 // Vespera
        [REF_SITES[4].wx + 10, REF_SITES[4].wz + 14], // Kuralis
        [REF_SITES[2].wx, REF_SITES[2].wz]            // Centralis
    ].map(([cx, cz], i) => centroTerra(altMap, TMAP, cx, cz, i === 5 ? 2600 : 600));
    const kmTexel = 1000 / TMAP;
    const wxDe = x => ((x + 0.5) / TMAP - 0.5) * 1000;
    const wzDe = z => ((z + 0.5) / TMAP - 0.5) * 1000;
    // Alvo de cada plato: mediana da terra num raio de 14 km.
    const alvos = centros.map(([cx, cz]) => {
        const vals = [];
        const r = Math.ceil(14 / kmTexel);
        const gx = Math.round((cx / 1000 + 0.5) * TMAP), gz = Math.round((cz / 1000 + 0.5) * TMAP);
        for (let z = Math.max(0, gz - r); z <= Math.min(TMAP - 1, gz + r); z++)
            for (let x = Math.max(0, gx - r); x <= Math.min(TMAP - 1, gx + r); x++) {
                if (Math.hypot(wxDe(x) - cx, wzDe(z) - cz) > 14) continue;
                const a = altMap[z * TMAP + x];
                if (a > 1) vals.push(a);
            }
        vals.sort((a, b) => a - b);
        return vals.length ? vals[Math.floor(vals.length / 2)] : 30;
    });
    const src = new Float32Array(altMap);
    for (let z = 1; z < TMAP - 1; z++) for (let x = 1; x < TMAP - 1; x++) {
        const i = z * TMAP + x, a = src[i];
        if (a <= 1) continue;
        let alt = a;
        // Terracos em encosta media.
        if (a > 60 && a < 1100) {
            const decl = Math.max(Math.abs(src[i + 1] - a), Math.abs(src[i + TMAP] - a));
            const peso = 0.38 * smoothstep(6, 22, decl) * (1 - smoothstep(70, 130, decl))
                * smoothstep(60, 140, a) * (1 - smoothstep(800, 1100, a));
            if (peso > 0) {
                const t = a / 50, piso = Math.floor(t);
                const degrau = (piso + smoothstep(0.35, 0.65, t - piso)) * 50;
                alt = a + (degrau - a) * peso;
            }
        }
        // Platos urbanos por cima do terraco.
        const wx = wxDe(x), wz = wzDe(z);
        for (let c = 0; c < centros.length; c++) {
            const d = Math.hypot(wx - centros[c][0], wz - centros[c][1]);
            if (d >= 22) continue;
            const peso = 0.88 * (1 - smoothstep(10, 22, d));
            alt = alt + (alvos[c] - alt) * peso;
        }
        altMap[i] = Math.max(3, alt);
    }
    return altMap;
}

// D4-9 (Claude): rotas jogaveis entre as 6 cidades, so no caminho da
// imagem real. Dijkstra na grade 512 com custo de declive (agua e
// serra alta quase proibidas, rio paga pedagio de ponte), depois o
// perfil do caminho e cortado p/ rampa maxima de 80 m/km (decisao
// do autor: rota jogavel, nao so desenho) e o corredor e escavado
// no altMap/tMapData com mascara no canal 3. Fallback procedural
// nao traca rota: hash 0x1b57ccde intacto.
const ROTAS_CIDADES = () => [
    [REF_SITES[3].wx + 8, REF_SITES[3].wz + 4],   // 0 Mandlav
    [REF_SITES[5].wx + 57, REF_SITES[5].wz - 14], // 1 Suralis
    [298, -436],                                  // 2 Vantapo
    [-304, -112],                                 // 3 Vespera
    [REF_SITES[4].wx + 10, REF_SITES[4].wz + 14], // 4 Kuralis
    [REF_SITES[2].wx, REF_SITES[2].wz]            // 5 Centralis
];
const ROTAS_ARESTAS = [[0, 4], [4, 5], [5, 1], [5, 3], [5, 2], [1, 2]];
function dijkstraRota(altMap, TMAP, de, para) {
    const N = TMAP * TMAP, km = 1000 / TMAP;
    const dist = new Float64Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const heap = [], heapD = [];
    const push = (i, d) => { heap.push(i); heapD.push(d);
        let c = heap.length - 1;
        while (c > 0) { const pai = (c - 1) >> 1;
            if (heapD[pai] <= heapD[c]) break;
            [heap[pai], heap[c]] = [heap[c], heap[pai]];
            [heapD[pai], heapD[c]] = [heapD[c], heapD[pai]]; c = pai; } };
    const pop = () => { const topo = heap[0], ult = heap.pop(), ultD = heapD.pop();
        if (heap.length) { heap[0] = ult; heapD[0] = ultD; let c = 0;
            for (;;) { let m = c; const e = 2 * c + 1, d = e + 1;
                if (e < heap.length && heapD[e] < heapD[m]) m = e;
                if (d < heap.length && heapD[d] < heapD[m]) m = d;
                if (m === c) break;
                [heap[m], heap[c]] = [heap[c], heap[m]];
                [heapD[m], heapD[c]] = [heapD[c], heapD[m]]; c = m; } }
        return topo; };
    dist[de] = 0; push(de, 0);
    while (heap.length) {
        const cur = pop();
        if (cur === para) break;
        const cx = cur % TMAP, cz = (cur - cx) / TMAP, a0 = altMap[cur];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dz) continue;
            const nx = cx + dx, nz = cz + dz;
            if (nx < 0 || nx >= TMAP || nz < 0 || nz >= TMAP) continue;
            const ni = nz * TMAP + nx, a1 = altMap[ni];
            const passoKm = km * Math.hypot(dx, dz);
            const decl = Math.abs(a1 - a0) / passoKm; // m/km
            let custo = passoKm * (1 + 4 * (decl / 80) ** 2);
            if (a1 <= 1) custo += passoKm * 400;             // agua: so se nao houver terra
            if (a1 > 1800) custo += passoKm * (a1 - 1800) / 25; // serra alta
            if (tMapData[ni * 4 + 2] > 0.35) custo += passoKm * 6; // ponte no rio
            const nd = dist[cur] + custo;
            if (nd < dist[ni]) { dist[ni] = nd; prev[ni] = cur; push(ni, nd); }
        }
    }
    if (!isFinite(dist[para])) return null;
    const caminho = [];
    for (let i = para; i !== -1; i = prev[i]) caminho.push(i);
    return caminho.reverse();
}
// Perfil cortado: suaviza e impoe |dAlt| <= 80 m/km passo a passo.
function perfilRota(alts, passosKm) {
    const n = alts.length, suave = new Float64Array(n);
    for (let i = 0; i < n; i++) {
        let soma = 0, q = 0;
        for (let k = -4; k <= 4; k++) {
            const j = Math.min(n - 1, Math.max(0, i + k));
            soma += alts[j]; q++;
        }
        suave[i] = soma / q;
    }
    for (let rep = 0; rep < 3; rep++) {
        for (let i = 1; i < n; i++) {
            const teto = 80 * passosKm[i];
            suave[i] = clamp(suave[i], suave[i - 1] - teto, suave[i - 1] + teto);
        }
        for (let i = n - 2; i >= 0; i--) {
            const teto = 80 * passosKm[i + 1];
            suave[i] = clamp(suave[i], suave[i + 1] - teto, suave[i + 1] + teto);
        }
    }
    return suave;
}
function tracarRotas(altMap, TMAP) {
    const cidades = ROTAS_CIDADES().map(([cx, cz], i) =>
        centroTerra(altMap, TMAP, cx, cz, i === 5 ? 2600 : 600)), km = 1000 / TMAP;
    const celula = ([wx, wz]) => {
        const x = clamp(Math.round((wx / 1000 + 0.5) * TMAP - 0.5), 0, TMAP - 1);
        const z = clamp(Math.round((wz / 1000 + 0.5) * TMAP - 0.5), 0, TMAP - 1);
        return z * TMAP + x;
    };
    let tracadas = 0;
    for (const [ia, ib] of ROTAS_ARESTAS) {
        const caminho = dijkstraRota(altMap, TMAP, celula(cidades[ia]), celula(cidades[ib]));
        if (!caminho || caminho.length < 2) continue;
        tracadas++;
        const passos = caminho.map((c, i) => {
            if (!i) return km;
            const p = caminho[i - 1];
            return km * Math.hypot((c % TMAP) - (p % TMAP),
                Math.floor(c / TMAP) - Math.floor(p / TMAP));
        });
        const perfil = perfilRota(caminho.map(c => Math.max(altMap[c], 4)), passos);
        caminho.forEach((c, i) => {
            const cx = c % TMAP, cz = Math.floor(c / TMAP);
            for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
                const nx = cx + dx, nz = cz + dz;
                if (nx < 0 || nx >= TMAP || nz < 0 || nz >= TMAP) continue;
                const ni = nz * TMAP + nx, d = Math.hypot(dx, dz);
                if (d > 2.2 || altMap[ni] <= 1) continue; // nao escava oceano
                // Ponte: texel de rio nao e escavado nem levantado
                // (levantar margem criava pico com rio, test_river).
                if (tMapData[ni * 4 + 2] <= 0.18) {
                    const peso = d <= 1.01 ? 1 : 0.50;
                    const nova = altMap[ni] + (perfil[i] - altMap[ni]) * peso;
                    altMap[ni] = Math.max(3, nova);
                    tMapData[ni * 4] = altMap[ni];
                }
                tMapData[ni * 4 + 3] = Math.max(tMapData[ni * 4 + 3],
                    d <= 1.01 ? 1 : 0.5);
            }
        });
    }
    // Cruzamentos de rotas com perfis diferentes deixam degrau no
    // eixo: relaxa texels do eixo contra vizinhos do eixo.
    for (let rep = 0; rep < 6; rep++) {
        const antes = new Float32Array(altMap);
        for (let z = 1; z < TMAP - 1; z++) for (let x = 1; x < TMAP - 1; x++) {
            const i = z * TMAP + x;
            if (tMapData[i * 4 + 3] < 1 || tMapData[i * 4 + 2] > 0.18) continue;
            let soma = antes[i], q = 1;
            for (const j of [i - 1, i + 1, i - TMAP, i + TMAP])
                if (tMapData[j * 4 + 3] >= 1) { soma += antes[j]; q++; }
            altMap[i] = Math.max(3, antes[i] + (soma / q - antes[i]) * 0.6);
            tMapData[i * 4] = altMap[i];
        }
    }
    return tracadas;
}

function generateWorld(cfg = GEO) {
    const TMAP = 512;
    const WORLD_KM = 1000;
    let altMap = new Float32Array(TMAP * TMAP);
    let wx, wz, u, v, du, dv, d, mask, alt;
    let maxAlt = -Infinity, minAlt = Infinity;

    for (let z = 0; z < TMAP; z++) {
        for (let x = 0; x < TMAP; x++) {
            wx = ((x + 0.5) / TMAP - 0.5) * WORLD_KM;
            wz = ((z + 0.5) / TMAP - 0.5) * WORLD_KM;
            u = (wx - wz) * INV_SQRT2;
            v = (wx + wz) * INV_SQRT2;

            if (_hmImg) {
                const hv = _hmImg[z * TMAP + x] / 255;
                if (hv <= 0.035) {
                    alt = -735 + (hv / 0.035) * 735;
                } else {
                    // Direct linear height mapping — preserves full relief from the Nano Banana heightmap
                    alt = ((hv - 0.035) / 0.965) * 4700;
                    // D4-1 (Claude): ruido +-45 m so acima de 700 m — nas cotas
                    // baixas/medias ele serrilhava planicie/vale/costa (degrau
                    // do PNG 8 bits ja da detalhe); serra/Kura mantem textura.
                    alt += (fbm2(u * 0.07, v * 0.07, 4, cfg.seed + 17) - 0.5) * 90 * smoothstep(700, 1500, alt);
                }
            } else {
                du = 40 * (fbm2(u * 0.01, v * 0.01, 4, cfg.seed) - 0.5);
                dv = 40 * (fbm2(u * 0.01 + 50, v * 0.01 + 50, 4, cfg.seed + 7) - 0.5);

                d = Math.sqrt(((u + du) / 550) ** 2 + ((v + dv) / 300) ** 2);
                d += bay(u, v, -390, 20, 90, 75, 0.28) + bay(u, v, 125, -215, 85, 60, 0.24) + bay(u, v, 480, -5, 80, 70, 0.26) - bay(u, v, 190, 255, 90, 45, 0.28);

                mask = smoothstep(1.30, 0.90, d);
                alt = -735 + 1000 * mask;

                if (alt > 0) {
                    alt += (fbm2(u * 0.02, v * 0.02, 5, cfg.seed + 3) - 0.5) * 500;
                    let vOuter = 120 + 55 * (fbm2(u * 0.006, 3.7, 4, cfg.seed + 21) - 0.5) * 2;
                    alt += 3000 * Math.exp(-(((v - vOuter) / 45) ** 2)) * smoothstep(-420, -250, u) * smoothstep(540, 380, u) * (0.75 + 0.25 * ridged2(u * 0.03, v * 0.03, 4, cfg.seed + 5));
                    let vInner = -165 + 45 * (fbm2(u * 0.007 + 9, 8.1, 4, cfg.seed + 23) - 0.5) * 2;
                    alt += 1700 * Math.exp(-(((v - vInner) / 35) ** 2)) * smoothstep(-300, -100, u) * smoothstep(420, 250, u);
                    alt += 700 * Math.exp(-(((u - 70) / 110) ** 2 + ((v + 105) / 45) ** 2));
                    let r2 = (u + 275) ** 2 + (v - 20) ** 2;
                    alt += 5200 * Math.exp(-r2 / (2 * 17 * 17)) - 260 * Math.exp(-r2 / (2 * 2.5 * 2.5));
                    alt += 650 * ridged2(u * 0.045, v * 0.045, 5, cfg.seed + 11) * Math.exp(-(((v - vOuter) / 70) ** 2));
                    alt += 420 * ridged2(u * 0.06 + 30, v * 0.06, 5, cfg.seed + 13) * Math.exp(-(((v - vInner) / 55) ** 2));
                    alt += 260 * (fbm2(u * 0.08, v * 0.08, 5, cfg.seed + 17) - 0.5) * smoothstep(0, 900, alt);
                    alt += 90 * (fbm2(u * 0.22, v * 0.22, 4, cfg.seed + 19) - 0.5);
                    alt += 340 * ridged2(u * 0.035 + 40, v * 0.035, 5, cfg.seed + 29) * smoothstep(200, 1200, alt);
                    alt += 150 * (fbm2(u * 0.12 + 70, v * 0.12, 5, cfg.seed + 31) - 0.5) * smoothstep(0, 600, alt);
                    alt -= 120 * Math.pow(ridged2(u * 0.05 + 90, v * 0.05, 4, cfg.seed + 37), 3) * smoothstep(300, 1500, alt);
                    let vRift = -15 + 28 * Math.sin(u * 0.009) + 12 * Math.sin(u * 0.023 + 1.7);
                    let W = smoothstep(-290, -250, u) * smoothstep(530, 490, u);
                    let floor = 350 * (1 - smoothstep(-280, 500, u));
                    let carve = Math.exp(-(((v - vRift) / 22) ** 2)) * W;
                    alt = Math.max(0, alt * (1 - carve * 0.15) + floor * carve);
                }
            }

            altMap[z * TMAP + x] = alt;
            if (alt > maxAlt) maxAlt = alt;
            if (alt < minAlt) minAlt = alt;
        }
    }

    if (maxAlt > 2000) {
        let k = (4700 - 2000) / (maxAlt - 2000);
        for (let i = 0; i < altMap.length; i++) {
            if (altMap[i] > 2000) altMap[i] = 2000 + (altMap[i] - 2000) * k;
        }
    }

    // D4-4: so no caminho da imagem real — fallback procedural e seu
    // hash 0x1b57ccde ficam intocados (test_world trava).
    if (_hmImg) { suavizarBilateral(altMap, TMAP); terraplenar(altMap, TMAP); }

    function altAt(wxk, wzk) {
        let ix = Math.floor((wxk / WORLD_KM + 0.5) * TMAP - 0.5);
        let iz = Math.floor((wzk / WORLD_KM + 0.5) * TMAP - 0.5);
        ix = Math.max(0, Math.min(TMAP - 1, ix));
        iz = Math.max(0, Math.min(TMAP - 1, iz));
        return altMap[iz * TMAP + ix];
    }

    for (let z = 0; z < TMAP; z++) {
        for (let x = 0; x < TMAP; x++) {
            wx = ((x + 0.5) / TMAP - 0.5) * WORLD_KM;
            wz = ((z + 0.5) / TMAP - 0.5) * WORLD_KM;
            u = (wx - wz) * INV_SQRT2;
            v = (wx + wz) * INV_SQRT2;
            let i = (z * TMAP + x) * 4;

            let alt = altMap[z * TMAP + x];
            let upAlt = altAt(wx + 30 * INV_SQRT2, wz + 30 * INV_SQRT2);
            let moist = 0.5 + 0.25 * Math.max(-1, Math.min(1, (alt - upAlt) / 1000)) + 0.30 * Math.exp(-(((u - 100) / 110) ** 2 + ((v - 215) / 55) ** 2)) - 0.30 * Math.exp(-(((u - 270) / 90) ** 2 + ((v - 170) / 70) ** 2));
            moist = Math.max(0, Math.min(1, moist));
            tMapData[i + 1] = moist;

            let river = 0;
            if (!_hmImg) {
                let vRift = -15 + 28 * Math.sin(u * 0.009) + 12 * Math.sin(u * 0.023 + 1.7);
                let sig = 2.5 + 6 * smoothstep(0, 520, u);
                let edge = smoothstep(-260, -240, u) * smoothstep(530, 500, u);
                river = Math.exp(-(((v - vRift) / sig) ** 2)) * edge;
                for (let t = 0; t < 7; t++) {
                    let u0 = -220 + t * 105;
                    let side = t % 2 === 0 ? 1 : -1;
                    let vTrib = vRift + side * Math.max(0, (u0 + 60 - u)) * 0.9 + 14 * Math.sin(u * 0.03 + t * 2.1);
                    let along = smoothstep(u0 - 190, u0 - 120, u) * smoothstep(u0 + 90, u0 + 30, u);
                    river = Math.max(river, Math.exp(-(((v - vTrib) / 3.6) ** 2)) * along * 0.85);
                }
            }
            if (alt < 0) river = 0;
            tMapData[i + 2] = river;

            tMapData[i] = alt;
        }
    }

    if (_hmImg) {
        // Real heightmap: extract connected carved valley channels (Talavai & main delta)
        // across valley altitudes (g=10 is already ~20 m, so alt<18 missed the whole river).
        // Prunes isolated cliff pools/specks via BFS and caps carving to avoid canyon walls.
        const cand = new Float32Array(TMAP * TMAP);
        const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
        const rads = [2, 4, 7];
        for (let z = 4; z < TMAP - 4; z++) {
            for (let x = 4; x < TMAP - 4; x++) {
                const idx = z * TMAP + x;
                const a = altMap[idx];
                if (a < 0) continue; // ocean
                const gv = _hmImg[idx];
                const wxk = ((x + 0.5) / TMAP - 0.5) * WORLD_KM;
                const wzk = ((z + 0.5) / TMAP - 0.5) * WORLD_KM;
                const foz = pesoFoz(wxk, wzk);
                let rDelta = 0;
                if (gv <= 16 && foz > 0.12) {
                    rDelta = smoothstep(17, 10, gv) * 0.95 * smoothstep(0.12, 0.35, foz);
                }
                let best = 0;
                for (let d = 0; d < 4; d++) {
                    const dx = dirs[d][0], dy = dirs[d][1];
                    for (let ri = 0; ri < 3; ri++) {
                        const rad = rads[ri];
                        const xx1 = x + dx * rad, yy1 = z + dy * rad;
                        const xx2 = x - dx * rad, yy2 = z - dy * rad;
                        if (xx1 < 0 || xx1 >= TMAP || yy1 < 0 || yy1 >= TMAP ||
                            xx2 < 0 || xx2 >= TMAP || yy2 < 0 || yy2 >= TMAP) continue;
                        const p1 = _hmImg[yy1 * TMAP + xx1];
                        const p2 = _hmImg[yy2 * TMAP + xx2];
                        if (p1 > 8 && p2 > 8) {
                            const rise = Math.min(p1 - gv, p2 - gv);
                            if (rise > best) best = rise;
                        }
                    }
                }
                const altFade = 1 - smoothstep(560, 860, a);
                const thrLo = gv <= 28 ? 4.0 : 7.5;
                const rTrench = smoothstep(thrLo, thrLo + 12.0, best) * altFade;
                cand[idx] = Math.max(rDelta, rTrench);
            }
        }
        // Connected-component pruning: keep only real river systems (>= 100 texels)
        const vis = new Uint8Array(TMAP * TMAP);
        const clean = new Float32Array(TMAP * TMAP);
        const queue = new Int32Array(TMAP * TMAP);
        const comp = new Int32Array(TMAP * TMAP);
        for (let i = 0; i < TMAP * TMAP; i++) {
            if (vis[i] || cand[i] <= 0.18) continue;
            let qHead = 0, qTail = 0, cLen = 0;
            queue[qTail++] = i;
            vis[i] = 1;
            while (qHead < qTail) {
                const cur = queue[qHead++];
                comp[cLen++] = cur;
                const cx = cur % TMAP, cz = (cur - cx) / TMAP;
                for (let dy = -1; dy <= 1; dy++) {
                    const nz = cz + dy;
                    if (nz < 0 || nz >= TMAP) continue;
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const nx = cx + dx;
                        if (nx < 0 || nx >= TMAP) continue;
                        const ni = nz * TMAP + nx;
                        if (!vis[ni] && cand[ni] > 0.18) {
                            vis[ni] = 1;
                            queue[qTail++] = ni;
                        }
                    }
                }
            }
            if (cLen >= 100) {
                for (let k = 0; k < cLen; k++) clean[comp[k]] = cand[comp[k]];
            }
        }
        // Soften banks, boost riparian moisture only on dry banks, and carve gentle riverbed depth
        // without crossing the 28 m beach threshold or creating sheer vertical notches.
        for (let z = 1; z < TMAP - 1; z++) {
            for (let x = 1; x < TMAP - 1; x++) {
                const idx = z * TMAP + x;
                const origAlt = altMap[idx];
                if (origAlt < 0) continue;
                const c = clean[idx];
                const mxN = Math.max(clean[idx - 1], clean[idx + 1], clean[idx - TMAP], clean[idx + TMAP]);
                const avg = (c * 2 + clean[idx - 1] + clean[idx + 1] + clean[idx - TMAP] + clean[idx + TMAP]) / 6;
                const altClamp = 1 - smoothstep(680, 920, origAlt);
                const r = Math.min(1, Math.max(c, mxN * 0.45, avg * 1.1)) * altClamp;
                tMapData[idx * 4 + 2] = r;
                if (r > 0.05 && r <= 0.25) {
                    tMapData[idx * 4 + 1] = Math.min(1, tMapData[idx * 4 + 1] + r * 0.20);
                }
                if (r > 0.18 && origAlt > 14) {
                    const floorAlt = origAlt >= 28 ? 28 : 6;
                    const carved = Math.max(floorAlt, origAlt - Math.min(28, r * r * 30));
                    altMap[idx] = carved;
                    tMapData[idx * 4] = carved;
                }
            }
        }
        // D4-1: a suavizacao das margens pode destacar texels >0,18 do
        // sistema (altClamp varia) virando poca isolada; poda final <=20.
        vis.fill(0);
        for (let i = 0; i < TMAP * TMAP; i++) {
            if (vis[i] || tMapData[i * 4 + 2] <= 0.18) continue;
            let qHead = 0, qTail = 0, cLen = 0;
            queue[qTail++] = i; vis[i] = 1;
            while (qHead < qTail) {
                const cur = queue[qHead++]; comp[cLen++] = cur;
                const cx = cur % TMAP, cz = (cur - cx) / TMAP;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    const nx = cx + dx, nz = cz + dy;
                    if (nx < 0 || nx >= TMAP || nz < 0 || nz >= TMAP) continue;
                    const ni = nz * TMAP + nx;
                    if (!vis[ni] && tMapData[ni * 4 + 2] > 0.18) { vis[ni] = 1; queue[qTail++] = ni; }
                }
            }
            if (cLen <= 20) for (let k = 0; k < cLen; k++) tMapData[comp[k] * 4 + 2] = 0;
        }
        tracarRotas(altMap, TMAP); // D4-9: por ultimo, perfil manda no corredor
    }

    return { maxAlt, minAlt };
}

function sampleTMap(wx, wz) {
  // Ilha pequena (boot leve, sem generateWorld): amostra sintetica da
  // folha — som/minimapa/entorno leem altura/rio reais da ilha, nao zeros.
  if (typeof modoIlhaPequena !== 'undefined' && modoIlhaPequena &&
      typeof alturaIlhaPequenaM === 'function') {
    const l = mundoParaLocal(wx, wz);
    const d = distRioIlha(l.x, l.z);
    return { alt: alturaIlhaPequenaM(l.x, l.z), moist: 0.75,
      river: Math.max(1 - smoothstep(6, 20, d.principal),
                      1 - smoothstep(3, 10, d.vasos)),
      road: 1 - smoothstep(3, 8, distRotaEntradaFavo(l.x, l.z)),
      temp: 26, veg: 0.7 };
  }
    const TMAP = 512;
    const WORLD_KM = 1000;
    let gx = (wx / WORLD_KM + 0.5) * TMAP - 0.5;
    let gz = (wz / WORLD_KM + 0.5) * TMAP - 0.5;
    gx = Math.max(0, Math.min(TMAP - 1, gx));
    gz = Math.max(0, Math.min(TMAP - 1, gz));
    let x0 = Math.floor(gx), x1 = Math.min(TMAP - 1, x0 + 1);
    let z0 = Math.floor(gz), z1 = Math.min(TMAP - 1, z0 + 1);
    let fx = gx - x0, fz = gz - z0;
    let i00 = (z0 * TMAP + x0) * 4, i10 = (z0 * TMAP + x1) * 4, i01 = (z1 * TMAP + x0) * 4, i11 = (z1 * TMAP + x1) * 4;
    let t00 = (1 - fx) * (1 - fz), t10 = fx * (1 - fz), t01 = (1 - fx) * fz, t11 = fx * fz;
    let alt = t00 * tMapData[i00] + t10 * tMapData[i10] + t01 * tMapData[i01] + t11 * tMapData[i11];
    let moist = t00 * tMapData[i00 + 1] + t10 * tMapData[i10 + 1] + t01 * tMapData[i01 + 1] + t11 * tMapData[i11 + 1];
    let river = t00 * tMapData[i00 + 2] + t10 * tMapData[i10 + 2] + t01 * tMapData[i01 + 2] + t11 * tMapData[i11 + 2];
    let rota = t00 * tMapData[i00 + 3] + t10 * tMapData[i10 + 3] + t01 * tMapData[i01 + 3] + t11 * tMapData[i11 + 3];
    return { alt, moist, river, rota };
}

// --- Direção de arte: cor base única do terreno (biomas contínuos) ---
// Fonte ÚNICA da cor base p/ o mesh global e o patch de perto (antes cada
// um tinha sua paleta e elas divergiam: rio binário e água chapada no
// patch = costura visível). O shade assado (diffuse+sombra) continua só
// no global; cor base/rio/água/mata/talhão são idênticos nos dois.
// Não depende de qualidade/G/pós: mesma cor nos três níveis.
// Princípio (Conan/Ark/Far Cry em diorama): sol forte, mata densa escura
// nas bordas, contraste natureza orgânica x ocupação geométrica (talhões),
// água especular, névoa separando planos, cor natural levemente saturada.
// Paletas de referência sRGB convertidas à mão p/ o espaço pré-grade
// (a grade já empurra exposição/saturação; literal sRGB viraria neon).
// GUARDA-CORPO: o fragmento do terreno detecta água PELA COR
// (b > r + 0.12 && b > g). Toda cor de terra aqui mantém b - r <= 0.09,
// mesmo depois do shade azulado do mesh global. Não quebrar.
const misturaCor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// Distrito da Fibra: máscara geométrica dos talhões de cânhamo na várzea
// de Kuralis. Gaussiana na várzea úmida x janela de altitude/umidade x
// clareira da vila (centro derivado de REF_SITES[4] + (10,14), o mesmo
// das casas/vistas). Pura e determinística: quem planta/posiciona pode
// consultá-la sem consumir RNG.
function mascaraFibra(alt, moist, wx, wz) {
    const u = (wx - wz) * INV_SQRT2, v = (wx + wz) * INV_SQRT2;
    const gauss = Math.exp(-(((u - 100) / 95) ** 2 + ((v - 215) / 58) ** 2));
    const vila = Math.hypot(wx - (REF_SITES[4].wx + 10), wz - (REF_SITES[4].wz + 14));
    return gauss * smoothstep(24, 70, alt) * smoothstep(640, 430, alt)
        * smoothstep(0.54, 0.68, moist) * smoothstep(16, 30, vila);
}

// Peso da foz NE do Talavai (manguezal/lama/água barrenta). Extraído sem
// mudar a matemática: o material por pixel do main.js (aMat.w) lê o mesmo
// peso p/ não pintar areia clara sobre a lama da foz.
function pesoFoz(wx, wz) {
    const u = (wx - wz) * INV_SQRT2, v = (wx + wz) * INV_SQRT2;
    return smoothstep(335, 445, u) * smoothstep(115, 25, Math.abs(v + 5));
}

function corTerrenoBase(alt, moist, river, wx, wz, rota) {
    const u = (wx - wz) * INV_SQRT2, v = (wx + wz) * INV_SQRT2;
    // Pesos de bioma (contínuos, sem fronteira dura): posição em u/v
    // (u = eixo NE-SW da ilha, v = eixo SE-NW) + altitude + umidade.
    const kur = Math.exp(-(((u - 100) / 125) ** 2 + ((v - 215) / 75) ** 2)); // várzea úmida Kuralis
    const sur = Math.exp(-(((u - 270) / 115) ** 2 + ((v - 170) / 90) ** 2)); // savana seca Suralis
    const mand = Math.exp(-(((u + 390) / 145) ** 2 + ((v - 20) / 105) ** 2)); // baías de Mandlav
    const foz = pesoFoz(wx, wz); // foz NE do Talavai
    if (alt < 0) {
        const d = Math.min(1, -alt / 800);
        let c = [0.10 - 0.02 * d, 0.50 - 0.18 * d, 0.58 - 0.03 * d];
        c = misturaCor(c, [0.06, 0.40, 0.50], mand * 0.55); // baía teal profunda
        c = misturaCor(c, [0.09, 0.50, 0.54], kur * 0.45 * (1 - d)); // turquesa raso de Kuralis
        c = misturaCor(c, [0.15, 0.33, 0.34], foz * 0.65 * (1 - d * 0.5)); // água barrenta esverdeada
        if (alt > -45) { // espuma de praia (menos na foz barrenta)
            const f = (1 + alt / 45) * (1 - foz * 0.7);
            c = misturaCor(c, [0.82, 0.92, 0.95], f * 0.45);
        }
        return c;
    }
    if (alt < 28) { // praia de diorama, areia clara em Kuralis, lama na foz; rio contínuo até o mar
        let c = misturaCor([0.96, 0.80, 0.52], [0.89, 0.82, 0.64], kur * 0.5);
        c = misturaCor(c, [0.34, 0.27, 0.18], foz * 0.75);
        if (river > 0.18) {
            const r = Math.min(1, (river - 0.18) / 0.4);
            c = misturaCor(c, misturaCor([0.08, 0.31, 0.28], [0.09, 0.24, 0.22], foz * 0.7), r);
        }
        return c;
    }
    const k = clamp((moist - 0.25) / 0.5, 0, 1);
    // Grama base: seca oliva -> úmida verde rico (pré-compensada p/ grade).
    let c = misturaCor([0.46, 0.54, 0.20], [0.17, 0.47, 0.21], k);
    c = misturaCor(c, [0.20, 0.52, 0.18], kur * 0.45); // várzea viva
    const vale = Math.exp(-(((v + 15) / 40) ** 2)) * smoothstep(-280, -140, u) * smoothstep(520, 430, u);
    c = misturaCor(c, [0.42, 0.56, 0.24], vale * 0.50); // vale Talavai verde-claro seco
    c = misturaCor(c, [0.58, 0.46, 0.28], vale * smoothstep(260, 520, alt) * smoothstep(1100, 750, alt) * 0.45); // terraço
    const nw = smoothstep(-30, -170, v) * smoothstep(280, 80, u); // escudo NW / capital (v bem negativo)
    c = misturaCor(c, [0.58, 0.52, 0.24], nw * 0.55 * (1 - k * 0.45)); // dourado seco
    c = misturaCor(c, [0.60, 0.54, 0.24], sur * 0.60); // savana dourada aberta
    c = misturaCor(c, [0.16, 0.46, 0.22], mand * 0.40); // costa verde de Mandlav
    c = misturaCor(c, [0.10, 0.34, 0.16], foz * 0.65); // manguezal
    c = misturaCor(c, [0.32, 0.25, 0.17], foz * smoothstep(90, 35, alt) * 0.60); // lama da foz
    // Mata nublada do arco externo: alta + úmida, verde-azulada escura
    // (b - r = 0.09, no limite do guarda-corpo anti-água).
    const nublada = smoothstep(780, 1300, alt) * smoothstep(0.50, 0.72, moist) * smoothstep(2100, 1750, alt);
    c = misturaCor(c, [0.10, 0.30, 0.18], nublada * 0.55);
    // Rio: azul vivo (verde contido p/ não girar p/ ciano na grade);
    // na foz, barrento. Suave nos dois meshes (antes binário no patch).
    if (river > 0.18) {
        const r = Math.min(1, (river - 0.18) / 0.4);
        c = misturaCor(c, misturaCor([0.12, 0.36, 0.72], [0.15, 0.34, 0.36], foz * 0.7), r);
    }
    // Impostor pintado: mata assada onde a árvore nasce (alt 28..1900,
    // umidade > 0.32). De longe a fração de árvores cai e quem segura a
    // leitura de floresta é esta cor. Úmida profunda/azulada, seca oliva;
    // rala na savana/NW (mata aberta, árvore espaçada lê sozinha).
    if (alt <= 1900 && moist > 0.32 && river <= 0.18) {
        const fm = 0.42 * smoothstep(0.32, 0.75, moist) * (1 - sur * 0.45) * (1 - nw * 0.35);
        c = misturaCor(c, misturaCor([0.22, 0.38, 0.12], [0.09, 0.29, 0.15], k), fm);
    }
    // Distrito da Fibra: talhões geométricos pintados no vértice. Grade
    // em u/v = alinhada à costa (u) e à drenagem (v); parcela 15x10 km
    // (célula global do Baixo ~3,9 km: legível de longe, borrada de
    // perto até o patch resolver). Hash estável por parcela escolhe o
    // estágio; bordas/canais escuros entre parcelas (b - r = 0.08).
    // Em tons de cinza: mata escura x talhão médio x cidade clara.
    // Clareira da vila de Kuralis: chão claro de terra batida p/ a cidade
    // ler clara contra a mata escura e o talhão médio (regra tons de cinza).
    const vilaDist = Math.hypot(wx - (REF_SITES[4].wx + 10), wz - (REF_SITES[4].wz + 14));
    c = misturaCor(c, [0.52, 0.50, 0.32], smoothstep(20, 8, vilaDist) * 0.55);
    // D4-9: rota jogavel le como estrada de terra batida clara.
    if (rota > 0.05 && river <= 0.18)
        c = misturaCor(c, [0.62, 0.50, 0.32], Math.min(1, rota) * 0.78);
    const mf = mascaraFibra(alt, moist, wx, wz);
    if (mf > 0.02 && river <= 0.18) {
        const PU = 15, PV = 10, iu = Math.floor(u / PU), iv = Math.floor(v / PV);
        const h = hash2(iu, iv, 4711), h2 = hash2(iu, iv, 90210);
        let talhao = h < 0.30 ? [0.48, 0.66, 0.24] // cânhamo jovem
            : h < 0.65 ? [0.28, 0.52, 0.18] // maduro
            : h < 0.85 ? [0.62, 0.56, 0.28] // colheita
            : [0.44, 0.34, 0.20]; // pousio
        const varr = (0.92 + 0.16 * h2) * (0.97 + 0.03 * Math.sin(v * 2.2)); // variação + fileiras sutis
        talhao = talhao.map(x => x * varr);
        const bordaKm = Math.min(u - iu * PU, (iu + 1) * PU - u, v - iv * PV, (iv + 1) * PV - v);
        talhao = misturaCor(talhao, [0.10, 0.32, 0.18], (1 - smoothstep(0.7, 2.4, bordaKm)) * 0.85);
        c = misturaCor(c, talhao, Math.min(1, mf) * 0.92);
    }
    return c;
}

// --- Neve e rocha de altitude (transição suave, sem corte binário) ---
// Antes: alt > 3400 = neve branca, alt > 2200 = rocha escura, direto.
// Com a grade grossa do nível Baixo e o ruído do relevo, o Monte Kura
// virava manchas duras branco/preto ("vaca malhada"). Agora a cor de
// altitude é mistura contínua de três fatores:
//   altitude  — linha de neve/rocha larga (smoothstep de ~1050 m);
//   declive   — encosta íngreme expõe rocha e segura menos neve;
//   ruído     — desloca a linha de neve em ±375 m em línguas/geleiras,
//               na escala de ~25 km (vários vértices, sem salpico).
// O declive é medido em passo fixo de 3 km sobre o tMap, NÃO pelo
// tamanho da célula do mesh: a cor fica igual nos três níveis de
// qualidade e entre o mesh global e o patch de perto. (O slope antigo,
// hypot/900 sobre 2 células, saturava em 1 no Baixo e pintava a neve
// do flanco 100% de marrom.)
const COR_ROCHA_ALT = [0.45, 0.42, 0.40]; // basalto quente escuro: a grade (ACES) clareava o cinza 0,54 ate quase a neve (contraste ao sol 1,18x, rocha ao sol mais clara que neve em sombra = cinza uniforme); agora 1,30x ao sol, separacao de matiz contra a neve azulada
function ruidoAltitude(wx, wz) {
    return fbm2(wx * 0.04 + 27.3, wz * 0.04 + 11.9, 3, 4741);
}
function decliveAltitude(wx, wz) {
    const gx = (sampleTMap(wx + 3, wz).alt - sampleTMap(wx - 3, wz).alt) / 6;
    const gz = (sampleTMap(wx, wz + 3).alt - sampleTMap(wx, wz - 3).alt) / 6;
    return clamp(Math.hypot(gx, gz) / 160, 0, 1); // 160 m/km = parede do diorama
}
function misturaRocha(alt, ruido) {
    return smoothstep(1700, 2600, alt + (ruido - 0.5) * 450);
}
// vies (m): desloca a linha de neve por face — S/SW do Kura acumula
// (vies positivo, neve desce), N/NE expõe rocha. Com o ruído (±325 m),
// o limite fica irregular na faixa ~3.200-3.700 m, nunca anel perfeito.
function misturaNeve(alt, declive, ruido, vies = 0) {
    const altEfetiva = alt + (ruido - 0.5) * 650 - 500 * smoothstep(0.45, 1, declive) + vies;
    return smoothstep(2880, 3680, altEfetiva) * 0.97; // janela 70 m abaixo: compensa slope+ruido e devolve neve a face norte
}
// Aplica encosta -> rocha de altitude -> neve sobre a cor base (vegetação/
// praia/rio). Retorna [r, g, b, rocha, neve, declive]; rocha/neve servem
// ao piso de luz ambiente do main.js (bounce de neve/rocha clara) e
// declive/neve ao atributo aMat do material por pixel (item 3/5).
function corAltitude(c, alt, wx, wz) {
    if (alt <= 0) return [c[0], c[1], c[2], 0, 0, 0];
    const ruido = ruidoAltitude(wx, wz);
    const declive = decliveAltitude(wx, wz);
    const rocha = misturaRocha(alt, ruido);
    // Face S/SW do Monte Kura (sul = +wz, oeste = -wx): direção do ponto
    // em relação ao pico, passo fixo — mesma cor nos 3 níveis/meshes.
    const dx = wx - REF_SITES[0].wx, dz = wz - REF_SITES[0].wz;
    const distPico = Math.hypot(dx, dz);
    // Vies assimetrico: +380 m S/SW (acumula), so -190 m N/NE — simetrico
    // deixava o norte sem neve abaixo de 3.750 m (calota pelada, linha
    // 50% ~650 m acima da face SW); assimetria de geleira fica ~500 m.
    const bruto = clamp((dz - dx * 0.6) / Math.max(distPico, 1), -1, 1);
    const vies = distPico < 140
        ? (bruto > 0 ? 380 : 190) * bruto * smoothstep(140, 60, distPico)
        : 0;
    const neve = misturaNeve(alt, declive, ruido, vies);
    const mistura = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
    // Rocha de encosta antes da neve: onde a neve é parcial, a encosta
    // aparece como faixa exposta; em altitude ela clareia p/ a rocha alta.
    // Peso do canto reduzido (0,70 -> 0,35, item 3/5): quem completa a
    // rocha exposta é a máscara por pixel do main.js (declive via aMat);
    // somar os dois pesos cheios estourava p/ marrom chapado.
    const corEncosta = mistura([0.48, 0.39, 0.31], COR_ROCHA_ALT, rocha);
    let cor = mistura(c, corEncosta, smoothstep(0.34, 0.94, declive) * 0.35 * smoothstep(20, 180, alt));
    cor = mistura(cor, COR_ROCHA_ALT, rocha);
    // Neve de geleira: azulada nas línguas, quase branca no topo.
    // (b - r <= 0.11 de propósito: acima de 0.12 o shader de terreno
    // confundiria neve com água e ligaria espuma/glint.)
    const corNeve = [mix(0.82, 0.95, ruido), mix(0.89, 0.97, ruido), mix(0.93, 0.99, ruido)];
    cor = mistura(cor, corNeve, neve);
    return [cor[0], cor[1], cor[2], rocha, neve, declive];
}

const REF_SITES = [
    { name: 'Monte Kura', role: 'vulcão e geleiras', wx: (-275 + 20) * INV_SQRT2, wz: (20 - (-275)) * INV_SQRT2 },
    { name: 'Fenda de Mavakura', role: 'abismo subaquático', wx: (100 + (-5)) * INV_SQRT2, wz: (-5 - 100) * INV_SQRT2 },
    { name: 'Planalto Centralis', role: 'região de planalto', wx: (70 + (-105)) * INV_SQRT2, wz: (-105 - 70) * INV_SQRT2 },
    { name: 'Baías de Mandlav', role: 'arquipélago costeiro', wx: (-390 + 20) * INV_SQRT2, wz: (20 - (-390)) * INV_SQRT2 },
    { name: 'Várzea de Kuralis', role: 'zona úmida costeira', wx: (100 + 215) * INV_SQRT2, wz: (215 - 100) * INV_SQRT2 },
    { name: 'Savana de Suralis', role: 'ecossistema aberto', wx: (270 + 170) * INV_SQRT2, wz: (170 - 270) * INV_SQRT2 },
    { name: 'Enseada do Poente', role: 'baía protegida', wx: (125 + (-215)) * INV_SQRT2, wz: (-215 - 125) * INV_SQRT2 },
    { name: 'Barra do Talavai', role: 'delta fluvial', wx: (480 + (-5)) * INV_SQRT2, wz: (-5 - 480) * INV_SQRT2 }
];

// --- Altura do chão (fonte única) ---
// ALT_TO_Y: metros de altitude -> Y do render (km). 0.001 = altura
// REAL 1:1 (26/12/2026: Phylippus desfez o exagero 12x do D4 dele;
// era 0.012). Todo o main.js usa esta constante.
const ALT_TO_Y = 0.001;
const CAM_MARGIN_Y = 0.5; // 500 m reais de folga sobre relevo/água

// Altura da superfície em (wx, wz) km, no Y do render: o terreno, ou o nível
// do mar onde alt < 0 (sobre água o chão é a superfície, não o fundo).
// Coordenadas são clampadas para dentro do mapa. Não inclui o micro-relevo
// cosmético do patch de perto (+-0,28 Y no máximo) nem a depressão submersa
// do mesh global: quem colide usa cameraFloorY, cuja margem cobre a diferença.
function groundHeight(wx, wz) {
    const alt = sampleTMap(clamp(wx, -499, 499), clamp(wz, -499, 499)).alt;
    return Math.max(alt, 0) * ALT_TO_Y;
}

// Altura mínima (Y do render) da câmera sobre o ponto (wx, wz) em km.
function cameraFloorY(wx, wz, margin = CAM_MARGIN_Y) {
    return groundHeight(wx, wz) + margin;
}

// --- Recorte 1:1: matemática de coordenadas/transição (frente 1, 23/12/2026) ---
// Dois regimes, um ponto de verdade: o mapa-mundo (wx/wz em km, Y do render
// = alt(m)*ALT_TO_Y (1:1), casa real 7-9 m) e o recorte 1:1 (x/z em METROS
// locais, casa ~8 m, rua e lote). A âncora é o centro da vila de Kuralis
// (REF_SITES[4] + (10,14) km — o mesmo centro das casas/vistas/máscara da
// fibra; REF_SITES[4] cru é o ponto da várzea, não o centro da vila).
// Eixos locais PARALELOS aos do mundo (x local = +wx = leste, z local =
// +wz = sul, sem rotação): conversão é translação + ×1000, então o centro
// da tela corresponde nos dois regimes sem pulo lateral — quem gira é o
// yaw da câmera, igual nos dois (posicaoCameraLocal usa a convenção do
// mat4). Origem local (0,0) = âncora; célula autoral (0,0) centrada nela
// ([-256,256) m), vizinhas procedurais em cx/cz -1..1 e além sem parede:
// celulaRecorte vale p/ qualquer x/z (floor), o 3x3 é só o raio carregado.
// Y local = metros acima do datum da âncora (altAncoraRecorteM, amostrado
// UMA vez depois do generateWorld e congelado por quem consome — reamostrar
// por frame faria o chão pular). Sem DOM/WebGL: tudo puro/testável.
// RECORTE_PURO_INICIO
const RECORTE = {
  celulaM: 512,          // lado da célula (autoral 512x512 m, 3x3 = 1536 m)
  distInicio: 48,        // dist do mapa (km) onde a transição começa (t=0)
  distFim: 14,           // dist do mapa onde o recorte manda (t=1; DIST_MIN=12)
  raioCheioKm: 10,       // centro da câmera a <=10 km da âncora: gate cheio
  raioZeroKm: 34,        // centro a >=34 km: sem recorte (outra vila/costa)
  distLocalInicioM: 640, // câmera local em tDist=0: bairro/célula inteira
  distLocalFimM: 26,     // câmera local em tDist=1: rua, casa de 8 m na tela
  fadeSimboloKm: [18, 44] // símbolos somem perto da âncora (raio da vila=44)
};
const ANCORA_RECORTE = { wx: REF_SITES[4].wx + 10, wz: REF_SITES[4].wz + 14 };
const ancoraRecorte = () => ({ wx: ANCORA_RECORTE.wx, wz: ANCORA_RECORTE.wz });
// Mundo (km) -> local (m) e volta: inversas exatas (erro só de float).
const mundoParaLocal = (wx, wz) => ({
  x: (wx - ANCORA_RECORTE.wx) * 1000, z: (wz - ANCORA_RECORTE.wz) * 1000 });
const localParaMundo = (x, z) => ({
  wx: ANCORA_RECORTE.wx + x / 1000, wz: ANCORA_RECORTE.wz + z / 1000 });
// Célula de um ponto local: cx/cz inteiros (0,0 = autoral), origem = canto
// mínimo em metros locais, dx/dz = posição dentro da célula em [0,512).
function celulaRecorte(x, z) {
  const c = RECORTE.celulaM;
  const cx = Math.floor((x + c / 2) / c), cz = Math.floor((z + c / 2) / c);
  const origemX = cx * c - c / 2, origemZ = cz * c - c / 2;
  return { cx, cz, origemX, origemZ, dx: x - origemX, dz: z - origemZ,
           autoral: cx === 0 && cz === 0 };
}
// Datum vertical: altitude real (m) da âncora. Só depois do generateWorld.
const altAncoraRecorteM = () => sampleTMap(ANCORA_RECORTE.wx, ANCORA_RECORTE.wz).alt;
// Y local (m acima do datum) do chão do mapa num ponto do mundo. O tMap tem
// texel de ~1,95 km: dentro do recorte isto é ~plano — micro-relevo/rua é
// da frente do terreno local, que soma sobre este datum sem mexer nele.
const alturaLocalM = (wx, wz, altAncoraM) => sampleTMap(wx, wz).alt - altAncoraM;
// Fator de transição t em [0,1]: 0 = mapa-mundo, 1 = recorte. Rampa em
// log(dist) (zoom é multiplicativo: mesma sensação por oitava) entre
// distInicio e distFim, multiplicada pelo gate radial do centro da câmera
// à âncora — descer longe de Kuralis não troca de regime, e andar pra fora
// baixo desfaz a troca suave (sem parede invisível, sem estado preso).
function fatorTransicaoRecorte(dist, distCentroAncoraKm) {
  const d = isFinite(dist) && dist > 0 ? dist : RECORTE.distInicio;
  const tDist = 1 - smoothstep(Math.log(RECORTE.distFim),
    Math.log(RECORTE.distInicio), Math.log(d));
  const dc = isFinite(distCentroAncoraKm) ? Math.max(0, distCentroAncoraKm) : Infinity;
  const gate = 1 - smoothstep(RECORTE.raioCheioKm, RECORTE.raioZeroKm, dc);
  return { t: clamp(tDist * gate, 0, 1), tDist, gate };
}
// Estado completo da transição p/ um frame (S.recorte no main.js). veu =
// 4t(1-t): pico no meio da troca, zero nos dois regimes puros — é ele que
// engrossa a névoa e esconde a troca de escala. distLocalM interpola em
// log entre bairro e rua pelo tDist (zoom), não pelo gate (posição).
function estadoTransicaoRecorte(dist, centerX, centerZ) {
  if (typeof modoIlhaPequena !== 'undefined' && modoIlhaPequena) {
    // Ilha pequena temporaria: recorte pleno sempre (mapa grandao nao
    // desenha); dist vira zoom local ate ver a folha inteira (~2,4 km).
    const cx0 = isFinite(centerX) ? centerX : ANCORA_RECORTE.wx;
    const cz0 = isFinite(centerZ) ? centerZ : ANCORA_RECORTE.wz;
    const centroLocal0 = mundoParaLocal(cx0, cz0);
    return { t: 1, tDist: 1, gate: 1, veu: 0, pesoMapa: 0, pesoRecorte: 1,
      ancora: ancoraRecorte(),
      distCentroAncoraKm: Math.hypot(cx0 - ANCORA_RECORTE.wx, cz0 - ANCORA_RECORTE.wz),
      centroLocal: centroLocal0, celulaCentro: celulaRecorte(centroLocal0.x, centroLocal0.z),
      distLocalM: clamp(26 * Math.pow(Math.max(12, dist || 12) / 12, 2.2), 26, 2400) };
  }
  const cx = isFinite(centerX) ? centerX : ANCORA_RECORTE.wx;
  const cz = isFinite(centerZ) ? centerZ : ANCORA_RECORTE.wz;
  const distCentroAncoraKm = Math.hypot(cx - ANCORA_RECORTE.wx, cz - ANCORA_RECORTE.wz);
  const { t, tDist, gate } = fatorTransicaoRecorte(dist, distCentroAncoraKm);
  const centroLocal = mundoParaLocal(cx, cz);
  return {
    t, tDist, gate, veu: clamp(4 * t * (1 - t), 0, 1),
    pesoMapa: 1 - t, pesoRecorte: t,
    ancora: ancoraRecorte(), distCentroAncoraKm, centroLocal,
    celulaCentro: celulaRecorte(centroLocal.x, centroLocal.z),
    distLocalM: RECORTE.distLocalInicioM *
      Math.pow(RECORTE.distLocalFimM / RECORTE.distLocalInicioM, tDist)
  };
}
// Câmera do recorte (metros locais) com a MESMA convenção do mat4 do mapa:
// pos = alvo + distLocal*[cos(pitch)sin(yaw), sin(pitch), cos(pitch)cos(yaw)].
// Mesmo yaw/pitch/centro correspondente = mesmo enquadramento, sem pulo.
function posicaoCameraLocal(estado, yaw, pitch, alvoYM = 0) {
  const alvo = [estado.centroLocal.x, alvoYM, estado.centroLocal.z];
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const d = estado.distLocalM;
  return { alvo, pos: [alvo[0] + d * cp * Math.sin(yaw), alvo[1] + d * sp,
                       alvo[2] + d * cp * Math.cos(yaw)] };
}
// Faixa de névoa durante a troca: aperta em direção a [0,12*dist, 0,9*dist]
// com força 0,72*veu (a densidade em si sobe no GLSL via uRecorte.y).
// Fora da transição devolve a faixa base intacta. Aceita t ou o estado.
function faixaNevoaRecorte(dist, estadoOuT, faixaBase) {
  const t = typeof estadoOuT === 'number' ? estadoOuT : estadoOuT.t;
  const veu = typeof estadoOuT === 'number'
    ? clamp(4 * t * (1 - t), 0, 1) : estadoOuT.veu;
  if (!(veu > 0) || !isFinite(dist)) return faixaBase;
  const k = 0.72 * veu, d = Math.max(1, dist);
  return [mix(faixaBase[0], Math.max(2, d * 0.12), k),
          mix(faixaBase[1], Math.max(16, d * 0.9), k)];
}
// Deslocamento local (m) -> deslocamento do centro no mapa (km): é como o
// movimento no recorte escreve de volta em S.centerX/Z sem pulo — andar
// 26 m na rua move o centro do mapa 0,026 km, e subir de volta encontra o
// mesmo ponto. O 3x3 carregado é ao redor de celulaCentro (não fixo na
// âncora): descer a 10 km dela cai em célula procedural distante, coerente
// com a geografia literal; a autoral (0,0) é onde a vista da vila desce.
const deltaLocalParaMundo = (dxM, dzM) => ({ dwx: dxM / 1000, dwz: dzM / 1000 });
// Velocidade do centro (km/s no mapa) durante a troca: interpola em log
// entre a velocidade do mapa (velocidadeCamera do main.js, passada por
// quem chama p/ não duplicar a fórmula) e a do recorte (0,6*distLocalM
// m/s, mesma proporção da câmera do mapa, convertido p/ km/s). t=0 devolve
// a do mapa intacta; t=1, andar na rua não atravessa a vila num frame.
function passoCentroRecorteKm(velMapaKmS, estado) {
  const velLocalKmS = estado.distLocalM * 0.6 / 1000;
  if (!(estado.t > 0)) return velMapaKmS;
  return Math.exp(mix(Math.log(Math.max(velMapaKmS, 1e-9)),
    Math.log(velLocalKmS), estado.t));
}
// RECORTE_PURO_FIM

// --- Recorte 1:1: grade de células + streaming (frente 2, 23/12/2026) ---
// A máquina, sem o conteúdo final: 3x3 células de 512 m ao redor da célula
// do centro da câmera (S.recorte.celulaCentro), carrega vizinha, descarrega
// atrás, sem parede (celulaRecorte vale p/ qualquer x/z). Geração
// determinística por célula: semente derivada de (cx,cz) via hash2, nunca
// RNG sequencial — mesma célula, mesmo resultado, em qualquer ordem de
// chegada. Centro autoral detalhado é a frente 3 e entorno procedural rico
// é a frente 4; aqui só chão 1:1 (micro-relevo sobre o datum) + grade/rua
// placeholder legível. Orçamento fechado por nível em ORCAMENTO_RECORTE:
// seg/instâncias são o teto que as frentes 3-5 consomem, não sugestão.
// RECORTE_CELULAS_PURO_INICIO
const RECORTE_GRADE = {
  raio: 1,          // 3x3 ao redor da célula do centro (1536x1536 m)
  quarteiraoM: 64,  // ruas em grade de 64 m (centros em múltiplos de 64)
  ruaMeiaM: 4,      // rua comum: 8 m de largura
  avenidaMeiaM: 7,  // avenidas em cruz na âncora (x=0 e z=0): 14 m
  pracaRaioM: 32    // praça central achatada na âncora (frente 3 detalha)
};
// Teto por nível (snapshot na abertura, como G/árvores: queda automática
// ao vivo não reconstrói malha; só o ritmo de geração lê o nível vivo).
// seg = segmentos por lado da célula (passo 16/10,7/8 m, todos alinham
// com a rua de 64 m). instancias/trisInstancia = reserva das frentes 3-4
// (casa local no teto de 180 tri já fechado p/ o G52).
const ORCAMENTO_RECORTE = {
  baixo: { seg: 32, vertsFrame: 1152, instancias: 160, trisInstancia: 180 },
  medio: { seg: 48, vertsFrame: 2600, instancias: 320, trisInstancia: 180 },
  alto:  { seg: 64, vertsFrame: 4500, instancias: 640, trisInstancia: 180 }
};
// Números derivados (não escritos à mão p/ não divergirem): células,
// vértices/triângulos do chão, reserva de props e bytes de buffer
// (posição+cor = 24 B/vértice, índice 12 B/tri, instância 32 B).
function orcamentoRecorte(nivel) {
  const b = ORCAMENTO_RECORTE[nivel] || ORCAMENTO_RECORTE.baixo;
  const celulas = (2 * RECORTE_GRADE.raio + 1) ** 2;
  const vertsCelula = (b.seg + 1) ** 2, trisCelula = 2 * b.seg * b.seg;
  const vertsChao = celulas * vertsCelula, trisChao = celulas * trisCelula;
  const trisProps = b.instancias * b.trisInstancia;
  const bytesChao = vertsChao * 24 + trisChao * 12;
  const bytesInstancias = b.instancias * 32;
  return { ...b, celulas, vertsCelula, trisCelula, vertsChao, trisChao,
    trisProps, trisTotal: trisChao + trisProps,
    bytesChao, bytesInstancias, bytesTotal: bytesChao + bytesInstancias };
}
const chaveCelulaRecorte = (cx, cz) => cx + ',' + cz;
// Semente estável da célula (uint32) e hash auxiliar por "sal" (variante
// de tint/posicionamento futuro): puros em (cx,cz), ordem não importa.
const sementeCelulaRecorte = (cx, cz) =>
  Math.floor(hash2(cx, cz, 0x51ab3) * 4294967296) >>> 0;
const hashCelulaRecorte = (cx, cz, sal = 0) =>
  hash2(cx + sal * 101, cz - sal * 57, 0x51ab3 + sal * 7919);
// As 9 células desejadas ao redor do centro, ordenadas por prioridade de
// geração: centro primeiro, depois anel por distância (desempate estável).
function celulasDesejadasRecorte(celulaCentro) {
  const c = RECORTE.celulaM, r = RECORTE_GRADE.raio, lista = [];
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const cx = celulaCentro.cx + dx, cz = celulaCentro.cz + dz;
    lista.push({ cx, cz, chave: chaveCelulaRecorte(cx, cz),
      origemX: cx * c - c / 2, origemZ: cz * c - c / 2,
      autoral: cx === 0 && cz === 0, semente: sementeCelulaRecorte(cx, cz),
      prioridade: dx * dx + dz * dz });
  }
  return lista.sort((a, b) => a.prioridade - b.prioridade || a.cz - b.cz || a.cx - b.cx);
}
// Plano de streaming p/ um frame: o que manter, o que descarregar (ficou
// atrás, fora do 3x3) e a fila de geração em ordem de prioridade.
// carregadas = iterável de chaves 'cx,cz' já prontas ou em slot.
function planoStreamingRecorte(celulaCentro, carregadas) {
  const desejadas = celulasDesejadasRecorte(celulaCentro);
  const quer = new Set(desejadas.map(c => c.chave));
  const tem = new Set(carregadas || []);
  return { desejadas,
    manter: desejadas.filter(c => tem.has(c.chave)).map(c => c.chave),
    descarregar: [...tem].filter(k => !quer.has(k)),
    fila: desejadas.filter(c => !tem.has(c.chave)) };
}
// Máscara de rua placeholder (0 fora, 1 no leito): grade global de 64 m +
// avenidas em cruz na âncora. É função do ponto local, não da célula —
// rua atravessa a borda da célula sem costura. O fragmento do main.js
// espelha estas constantes p/ desenhar leito/calçada/faixa por pixel.
function mascaraRuaRecorte(x, z) {
  // Ilha pequena: rua e o favo hexagonal (borda das celulas + rota Y),
  // sem grade ortogonal. Ilha grande mantem a grade aprovada abaixo.
  if (typeof modoIlhaPequena !== 'undefined' && modoIlhaPequena)
    return mascaraRuaFavo(x, z);
  const q = RECORTE_GRADE.quarteiraoM;
  const eixo = v => Math.abs(((v + q / 2) % q + q) % q - q / 2);
  const rua = Math.max(1 - smoothstep(RECORTE_GRADE.ruaMeiaM, RECORTE_GRADE.ruaMeiaM + 1.6, eixo(x)),
                       1 - smoothstep(RECORTE_GRADE.ruaMeiaM, RECORTE_GRADE.ruaMeiaM + 1.6, eixo(z)));
  const avenida = Math.max(1 - smoothstep(RECORTE_GRADE.avenidaMeiaM, RECORTE_GRADE.avenidaMeiaM + 1.8, Math.abs(x)),
                           1 - smoothstep(RECORTE_GRADE.avenidaMeiaM, RECORTE_GRADE.avenidaMeiaM + 1.8, Math.abs(z)));
  return Math.max(rua, avenida);
}
// Micro-relevo local (m): ruído contínuo em coordenadas locais globais
// (não por célula — sem degrau na borda), achatado no leito da rua e na
// praça da âncora. Amplitude ~±1,9 m: lê como terreno, não como serra.
function alturaMicroRecorte(x, z) {
  let h = (fbm2(x * 0.0075 + 13.7, z * 0.0075 - 4.2, 3, 481516) - 0.5) * 3.2
        + (noise2(x * 0.045, z * 0.045, 90210) - 0.5) * 0.5;
  h *= 1 - 0.92 * mascaraRuaRecorte(x, z);
  const praca = smoothstep(RECORTE_GRADE.pracaRaioM * 0.55,
    RECORTE_GRADE.pracaRaioM * 2, Math.hypot(x, z));
  return h * (0.12 + 0.88 * praca);
}
// Altura do chão local (m acima do datum congelado): relevo do mapa
// amostrado no ponto correspondente + micro-relevo. Fonte única p/
// vértice do chão, alvo/piso da câmera local e assentamento das
// frentes 3-4 — ninguém inventa outra altura.

// --- Ilha pequena temporaria (26/12/2026, ordem do autor) ---
// O jogo encolhe p/ menor que a Ilha de Paqueta/RJ (~1,7 km2): folha
// de ~1,24x0,86 km com rio central (vasos/tributarios), mar cercando
// e Kuralis como unica cidade. TEMPORARIO e reversivel: o cânone e o
// atlas continuam 550.000 km2 (generateWorld/heightmap/atlas intactos);
// padrao atual = pequena, ?ilha=grande volta ao mapa original no mesmo
// index.html, sem rebuild. Reverter definitivo = trocar o padrao em
// modoIlhaDaUrl e rebuildar. Geometria mora no recorte 1:1 (3x3 de
// 512 m ja comporta a folha): alturaChaoLocalM desvia p/ ca, casas/
// arvores/camera assentam pela mesma fonte unica de sempre.
// ILHA_PEQUENA_PURO_INICIO
let modoIlhaPequena = false;
const ILHA_PEQUENA = { aM: 620, bM: 430, marYM: -2.5, rioYM: -0.9,
  cidades: ['Kuralis'] };
// Parser puro da flag: padrao pequeno (pedido atual), grande so
// explicito; lixo cai no padrao seguro.
const modoIlhaDaUrl = search =>
  !/(?:^|[?&])ilha=grande(?:&|$)/.test(String(search || ''));
// Mascara da folha: superelipse apontada nas pontas do eixo longo
// (x = nervura central da folha). >0 terra, 0 costa, <0 mar.
function mascaraFolhaIlha(x, z) {
  const q = Math.pow(Math.abs(x) / ILHA_PEQUENA.aM, 2.6)
          + Math.pow(Math.abs(z) / ILHA_PEQUENA.bM, 2.6);
  return 1 - Math.pow(q, 0.38);
}
// Rio central: meandro ao sul da praca (z~170 m, nao corta o centro
// autoral), ligando os dois mares; avenida x=0 cruza em aterro/ponte.
const eixoRioIlha = x => 170 + 45 * Math.sin(x / 210) + 20 * Math.sin(x / 73);
function distSegmentoIlha(x, z, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
}
// Distancia ao rio principal e aos vasos (tributarios diagonais).
function distRioIlha(x, z) {
  const principal = Math.abs(z - eixoRioIlha(x));
  const vasos = Math.min(
    distSegmentoIlha(x, z, -540, -300, -150, 120),
    distSegmentoIlha(x, z, 540, -280, 190, 210),
    distSegmentoIlha(x, z, -500, 320, -240, 140),
    distSegmentoIlha(x, z, 500, 320, 240, 215));
  return { principal, vasos, min: Math.min(principal, vasos) };
}
// Morros da folha: [x, z, alturaM, sigmaM] — picos reais 18-25 m.
const MORROS_ILHA = [
  [-380, -190, 15, 150], [360, -210, 13, 140], [-460, 60, 11, 120],
  [470, 40, 12, 130], [-240, -300, 10, 110], [250, -310, 10.5, 115],
  [-520, -80, 8.5, 90], [540, -60, 9, 95]
];
function alturaIlhaPequenaM(x, z) {
  const m = mascaraFolhaIlha(x, z);
  if (m <= 0) // fundo do mar descendo da costa
    return mix(-2.8, -15, smoothstep(0, -0.45, m));
  // Morros gaussianos reais (picos 18-25 m, sigma >90 m: leem suaves
  // na grade de 8-16 m das celulas) sobre base baixa de varzea; centro
  // urbano achatado, praca/rota quase planas. Sem exagero vertical.
  let h = 2.2 * m
    + (fbm2(x * 0.004 + 3.1, z * 0.004 - 1.7, 3, 271828) - 0.5) * 3.2 * m
    + alturaMicroRecorte(x, z) * 0.5;
  for (const [mx, mz, mh, ms] of MORROS_ILHA) {
    const dx = x - mx, dz = z - mz;
    h += mh * Math.exp(-(dx * dx + dz * dz) / (2 * ms * ms));
  }
  const urbano = smoothstep(210, 340, Math.hypot(x, z));
  h = mix(Math.min(h, 2.4) * 0.55 + 0.9, h, urbano);
  const rota = 1 - smoothstep(10, 26, distRotaEntradaFavo(x, z));
  h = mix(h, Math.min(h, 1.6), rota * 0.8); // rota Y transitable
  h = mix(-1.2, h, smoothstep(0, 0.10, m)); // praia na borda
  // Calha do rio/vasos escavada ate abaixo do nivel do rio (vasos com
  // fator 1: chegam ao principal); aterro da rota (x~0) preserva a
  // travessia entrada->praca.
  const d = distRioIlha(x, z);
  const aterro = smoothstep(7, 15, Math.abs(x));
  const calha = Math.max(
    (1 - smoothstep(11, 27, d.principal)) * aterro,
    1 - smoothstep(6, 16, d.vasos));
  return mix(h, -2.3, clamp(calha, 0, 1) * smoothstep(-0.02, 0.05, m));
}
// Cor por vertice da folha (o fragmento refina rua/praca/agua).
function corIlhaPequena(x, z, h) {
  const d = distRioIlha(x, z);
  if (h < ILHA_PEQUENA.marYM + 0.4) { // mar raso -> fundo
    const k = clamp((-h - 2.5) / 12, 0, 1);
    return [mix(0.16, 0.03, k), mix(0.42, 0.16, k), mix(0.52, 0.34, k)];
  }
  if (d.min < 13 && h < 0.2) return [0.08, 0.34, 0.38]; // rio/vasos
  if (h < 0.6) return [0.80, 0.70, 0.46]; // areia da costa/margem
  const mata = fbm2(x * 0.005 - 6.2, z * 0.005 + 4.4, 3, 141421);
  const urbano = 1 - smoothstep(200, 330, Math.hypot(x, z));
  let verde = [mix(0.16, 0.30, mata), mix(0.38, 0.50, mata), 0.16];
  // Tintura hipsometrica: varzea verde -> oliva -> seco/rocha leve.
  const oliva = smoothstep(6, 13, h), seco = smoothstep(13, 21, h);
  verde = [mix(mix(verde[0], 0.34, oliva), 0.48, seco),
           mix(mix(verde[1], 0.40, oliva), 0.42, seco),
           mix(mix(verde[2], 0.18, oliva), 0.30, seco)];
  return [mix(verde[0], 0.34, urbano * 0.55),
          mix(verde[1], 0.44, urbano * 0.55),
          mix(verde[2], 0.20, urbano * 0.55)];
}
// Area de terra acima do mar (km2), integrada na grade de 10 m —
// e o numero que prova "menor que Paqueta" na unidade que se anda.
function areaIlhaPequenaKm2() {
  let terra = 0;
  for (let x = -ILHA_PEQUENA.aM; x <= ILHA_PEQUENA.aM; x += 10)
    for (let z = -ILHA_PEQUENA.bM; z <= ILHA_PEQUENA.bM; z += 10)
      if (alturaIlhaPequenaM(x, z) > ILHA_PEQUENA.marYM) terra++;
  return terra * 100 / 1e6;
}
const terraIlhaPequena = (x, z) =>
  alturaIlhaPequenaM(x, z) > 0.5 && distRioIlha(x, z).min > 18;
// --- Favo hexagonal de Kuralis (refacao 26/12/2026) ---
// Ruas = bordas de hexagonos pointy-top R=38 m (sem grade ortogonal);
// praca = celula central (0,0); rota de entrada pelos nos em Y a partir
// de (0,190) bifurcando ao redor da celula ao sul da praca. Matematica
// pura espelhada no fragmento do chao (main.js) e na planta do minimapa.
const FAVO = { R: 38, apotema: 38 * Math.sqrt(3) / 2,
  ruaMeiaM: 3.2, rotaMeiaM: 5.5, urbanoM: 300, urbanoFimM: 400 };
const ROTA_ENTRADA_FAVO = [
  [[0, 190], [0, 152]],
  [[0, 152], [32.9, 133]], [[32.9, 133], [32.9, 95]], [[32.9, 95], [0, 76]],
  [[0, 152], [-32.9, 133]], [[-32.9, 133], [-32.9, 95]], [[-32.9, 95], [0, 76]],
  [[0, 76], [0, 38]]
];
function centroHexFavo(q, r) {
  return { x: FAVO.R * Math.sqrt(3) * (q + r / 2), z: FAVO.R * 1.5 * r };
}
function celulaHexFavo(x, z) {
  // Axial fracionario + cube rounding (pointy-top).
  const qf = (Math.sqrt(3) / 3 * x - z / 3) / FAVO.R;
  const rf = (2 / 3 * z) / FAVO.R;
  let q = Math.round(qf), r = Math.round(rf);
  const s = Math.round(-qf - rf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s + qf + rf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  const c = centroHexFavo(q, r);
  const dx = x - c.x, dz = z - c.z;
  const dHex = Math.max(Math.abs(dx),
    Math.abs(0.5 * dx + 0.8660254 * dz),
    Math.abs(-0.5 * dx + 0.8660254 * dz)) - FAVO.apotema;
  return { q, r, cx: c.x, cz: c.z, dx, dz, dBorda: -dHex };
}
const distBordaHexFavo = (x, z) => celulaHexFavo(x, z).dBorda;
function distRotaEntradaFavo(x, z) {
  let d = Infinity;
  for (const [[x0, z0], [x1, z1]] of ROTA_ENTRADA_FAVO)
    d = Math.min(d, distSegmentoIlha(x, z, x0, z0, x1, z1));
  return d;
}
// Mascara de rua do favo: banda da borda hexagonal (desvanece fora da
// area urbana p/ os lobos lerem mata/morro) + avenida da rota Y.
function mascaraRuaFavo(x, z) {
  const urbano = 1 - smoothstep(FAVO.urbanoM, FAVO.urbanoFimM, Math.hypot(x, z));
  const rua = (1 - smoothstep(FAVO.ruaMeiaM - 0.8, FAVO.ruaMeiaM + 1.2,
    distBordaHexFavo(x, z))) * urbano;
  const rota = 1 - smoothstep(FAVO.rotaMeiaM - 0.8, FAVO.rotaMeiaM + 1.4,
    distRotaEntradaFavo(x, z));
  return clamp(Math.max(rua, rota), 0, 1);
}
// Celulas reservadas (sem casa): praca central, agro SE/NW, pomar SW.
const FAVO_AGRO_SE = [[98.7, 57], [131.6, 114], [65.8, 114]];
const FAVO_AGRO_NW = [[-98.7, -57], [-131.6, -114], [-65.8, -114]];
const FAVO_POMAR = [-98.7, 57];
const pertoDe = (x, z, lista, raio) =>
  lista.some(([a, b]) => Math.hypot(x - a, z - b) < raio);

function layoutAutoralFavo(nivel) {
  const caps = AUTORAL_CAPS[nivel] || AUTORAL_CAPS.baixo;
  const h = (x, z, sal) => hash2(Math.round(x * 4) + sal * 101,
    Math.round(z * 4) - sal * 57, 0x3f3a + sal * 7919);
  // Casas no anel interno de cada celula: frente p/ a rua (borda),
  // centro ~11 m p/ dentro da borda; anel interno 2/lado, externo 1.
  const cand = [];
  for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) {
    if (q === 0 && r === 0) continue; // praca
    const c = centroHexFavo(q, r);
    const rc = Math.hypot(c.x, c.z);
    if (rc > 240) continue;
    if (pertoDe(c.x, c.z, [...FAVO_AGRO_SE, ...FAVO_AGRO_NW, FAVO_POMAR], 20))
      continue;
    for (let lado = 0; lado < 6; lado++) {
      const ang = lado * Math.PI / 3; // normais dos lados (pointy-top)
      const nx = Math.cos(ang), nz = Math.sin(ang);
      const offs = rc < 150 ? [-13, 13] : [0];
      for (const off of offs) {
        const x = c.x + nx * (FAVO.apotema - 11) - nz * off;
        const z = c.z + nz * (FAVO.apotema - 11) + nx * off;
        if (!terraIlhaPequena(x, z)) continue;
        if (distRotaEntradaFavo(x, z) < 13) continue;
        if (mascaraRuaFavo(x, z) > 0.05) continue;
        const rr = Math.hypot(x, z);
        const hb = h(x, z, 15);
        const pertoFibra = Math.hypot(x - 98.7, z - 57) < 120 ||
          Math.hypot(x + 98.7, z + 57) < 110;
        const anexo = rr < 72 ? (hb < 0.6 ? 'varanda' : null)
          : pertoFibra ? (hb < 0.45 ? 'silo' : hb < 0.7 ? 'galpao' : 'varanda')
          : (hb < 0.35 ? 'varanda' : hb < 0.6 ? 'silo'
            : hb < 0.75 ? 'galpao' : null);
        cand.push({ x, z, rot: Math.atan2(nx, nz),
          escala: 1.02 + 0.30 * h(x, z, 2), telha: h(x, z, 3) < 0.45,
          tom: 0.90 + 0.18 * h(x, z, 4), hash: h(x, z, 5), anexo,
          prioridade: rr / 650 + h(x, z, 1) * 0.6 });
      }
    }
  }
  cand.sort((a, b) => a.prioridade - b.prioridade);
  const casas = [];
  for (const c of cand) {
    if (casas.length >= caps.casas) break;
    if (casas.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 13)) continue;
    casas.push(c);
  }
  // Arvores: anel dentro da praca hexagonal, fileiras da rota Y,
  // pomar SW, jardins de celula externa e mata de borda/morro.
  const faixas = [[], [], [], []];
  const arv = (faixa, x, z, escala) => {
    if (!terraIlhaPequena(x, z) || mascaraRuaFavo(x, z) > 0.05) return;
    faixas[faixa].push({ x, z, rot: h(x, z, 6) * Math.PI * 2,
      escala: escala * (0.85 + 0.45 * h(x, z, 7)),
      tipo: AUTORAL_TIPO.arvore, tom: 0.85 + 0.35 * h(x, z, 8),
      hash: h(x, z, 9) });
  };
  for (let k = 0; k < 12; k++) {
    const a = (k * 30 + 15) * Math.PI / 180;
    arv(0, Math.cos(a) * 24, Math.sin(a) * 24, k % 2 ? 0.9 : 1.05);
  }
  for (const [[x0, z0], [x1, z1]] of ROTA_ENTRADA_FAVO) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    for (let t = 0.25; t < 1; t += 0.5) for (const s of [-1, 1])
      arv(1, x0 + dx * t - dz / len * 9 * s, z0 + dz * t + dx / len * 9 * s, 1.0);
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
    arv(2, FAVO_POMAR[0] + (i - 1.5) * 13, FAVO_POMAR[1] + (j - 1.5) * 13, 0.8);
  for (let q = -6; q <= 6; q++) for (let r = -6; r <= 6; r++) {
    const c = centroHexFavo(q, r), rc = Math.hypot(c.x, c.z);
    if (rc < 200 || rc > 460) continue;
    if (h(c.x, c.z, 21) < 0.45) continue;
    arv(3, c.x + (h(c.x, c.z, 22) - 0.5) * 24,
      c.z + (h(c.x, c.z, 23) - 0.5) * 24, 1.1);
  }
  const cotas = [8, Math.round(caps.arvores * 0.4),
    Math.round(caps.arvores * 0.2), caps.arvores];
  const arvores = [];
  faixas.forEach((faixa, i) => {
    let n = 0;
    for (const a of faixa) {
      if (arvores.length >= caps.arvores || n >= cotas[i]) break;
      if (arvores.some(o => Math.hypot(o.x - a.x, o.z - a.z) < 9)) continue;
      arvores.push(a); n++;
    }
  });
  for (const faixa of faixas) for (const a of faixa) {
    if (arvores.length >= caps.arvores) break;
    if (!arvores.includes(a) &&
        !arvores.some(o => Math.hypot(o.x - a.x, o.z - a.z) < 9)) arvores.push(a);
  }
  // Agro nos centros hexagonais, rotacoes multiplas de 60 graus.
  const agroTodos = [
    { x: 98.7, z: 57, rot: 0, escala: 1.0, tipo: AUTORAL_TIPO.galpao },
    { x: 131.6, z: 114, rot: 0, escala: 1.0, tipo: AUTORAL_TIPO.silo },
    { x: 65.8, z: 114, rot: Math.PI / 3, escala: 1.08, tipo: AUTORAL_TIPO.silo },
    { x: -98.7, z: -57, rot: Math.PI / 3, escala: 0.92, tipo: AUTORAL_TIPO.galpao },
    { x: -131.6, z: -114, rot: 0, escala: 0.95, tipo: AUTORAL_TIPO.silo },
    { x: -65.8, z: -114, rot: 2 * Math.PI / 3, escala: 1.02, tipo: AUTORAL_TIPO.silo },
    { x: 164.5, z: 57, rot: Math.PI / 3, escala: 0.8, tipo: AUTORAL_TIPO.galpao },
    { x: -164.5, z: -57, rot: 0, escala: 0.9, tipo: AUTORAL_TIPO.silo },
    { x: 98.7, z: 171, rot: 0, escala: 0.9, tipo: AUTORAL_TIPO.silo }
  ].map(p => ({ ...p, tom: 0.92 + 0.14 * h(p.x, p.z, 10), hash: h(p.x, p.z, 11) }));
  const agro = agroTodos.slice(0, caps.agro)
    .filter(p => terraIlhaPequena(p.x, p.z));
  // Mobilia: mastro/bancas/bancos na praca hexagonal, postes nos nos Y
  // e vertices urbanos, caixas junto ao agro alinhado.
  const mob = [];
  const addMob = (tipo, x, z, rot, escala) => mob.push({ x, z, rot, escala,
    tipo, tom: 0.9 + 0.2 * h(x, z, 12), hash: h(x, z, 13) });
  addMob(AUTORAL_TIPO.mastro, 0, 0, 0, 1.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    addMob(AUTORAL_TIPO.banca, sx * 19, sz * 19, Math.atan2(-sx, -sz), 1.0);
  for (let k = 0; k < 6; k++) {
    const a = (15 + k * 60) * Math.PI / 180;
    addMob(AUTORAL_TIPO.banco, Math.cos(a) * 16, Math.sin(a) * 16,
      Math.atan2(-Math.cos(a), -Math.sin(a)), 1.0);
  }
  for (const [x, z] of [[7, 190], [7, 152], [39.9, 133], [39.9, 95],
      [-39.9, 133], [-39.9, 95], [7, 76], [32.9, 19], [-32.9, 19],
      [32.9, -19], [-32.9, -19], [65.8, 38], [-65.8, -38]])
    addMob(AUTORAL_TIPO.poste, x, z, 0, 1.0);
  for (const [x, z] of [[82, 76], [116, 76], [82, 38], [116, 38],
      [-82, -38], [-116, -76], [148, 96], [84, 132], [-84, -132], [140, 140]])
    addMob(AUTORAL_TIPO.caixa, x, z, h(x, z, 14) * 0.8 - 0.4, 1.0);
  const mobilia = mob.slice(0, caps.mobilia);
  // Cercas hexagonais: praca (vao no vertice sul da rota), agro e pomar.
  const cercas = [];
  const cerca = (x1, z1, x2, z2, tipo) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 16));
    for (let i = 0; i < n; i++)
      cercas.push({ x1: x1 + (x2 - x1) * i / n, z1: z1 + (z2 - z1) * i / n,
        x2: x1 + (x2 - x1) * (i + 1) / n, z2: z1 + (z2 - z1) * (i + 1) / n, tipo });
  };
  const anelHex = (cx, cz, raio, tipo, vaos) => {
    for (let k = 0; k < 6; k++) {
      const a0 = (90 + k * 60) * Math.PI / 180;
      const a1 = (90 + (k + 1) * 60) * Math.PI / 180;
      const mx = cx + Math.cos((a0 + a1) / 2) * raio * 0.866;
      const mz = cz + Math.sin((a0 + a1) / 2) * raio * 0.866;
      if (vaos && vaos.some(([vx, vz]) => Math.hypot(mx - vx, mz - vz) < raio * 0.75))
        continue;
      cerca(cx + Math.cos(a0) * raio, cz + Math.sin(a0) * raio,
            cx + Math.cos(a1) * raio, cz + Math.sin(a1) * raio, tipo);
    }
  };
  anelHex(0, 0, 34, 1, [[0, 38]]);
  for (const [x, z] of [...FAVO_AGRO_SE, ...FAVO_AGRO_NW])
    anelHex(x, z, 34, 0, null);
  anelHex(FAVO_POMAR[0], FAVO_POMAR[1], 34, 0, [[-65.8, 57]]);
  return { casas, arvores, agro, mobilia, cercas, caps,
    instancias: casas.length + arvores.length + agro.length + mobilia.length };
}

function layoutProceduralFavo(cx, cz, nivel, amostra) {
  const caps = ENTORNO_CAPS[nivel] || ENTORNO_CAPS.baixo;
  const vazio = { casas: [], arvores: [], agro: [], mobiliaA: [],
    mobiliaB: [], caps, anel: Math.max(Math.abs(cx), Math.abs(cz)),
    fator: 0, instancias: 0 };
  if (cx === 0 && cz === 0) return vazio;
  const dCentro = Math.hypot(cx, cz);
  const fator = dCentro <= 1 ? 1 : dCentro <= 1.42 ? 0.85
    : dCentro <= 2 ? 0.70 : dCentro <= 2.83 ? 0.55 : 0.40;
  const ox = cx * RECORTE.celulaM - RECORTE.celulaM / 2;
  const oz = cz * RECORTE.celulaM - RECORTE.celulaM / 2;
  const hc = (sal, i) => hashCelulaRecorte(cx, cz, sal * 131 + i);
  const hp = (x, z, sal) => hash2(Math.round(x * 4) + sal * 101,
    Math.round(z * 4) - sal * 57, 0x51f4 + sal * 7919);
  const dentro = (x, z, margem) => x > ox + margem && x < ox + 512 - margem
    && z > oz + margem && z < oz + 512 - margem && terraIlhaPequena(x, z);
  const n = cap => Math.round(cap * fator);
  const alvo = { casas: n(caps.casas), arvores: n(caps.arvores),
    agro: n(caps.agro), mobiliaA: n(caps.mobiliaA), mobiliaB: n(caps.mobiliaB) };
  // Casas de frente p/ as bordas hexagonais, so na area urbana/terra.
  const candCasas = [];
  for (let q = -7; q <= 7; q++) for (let r = -7; r <= 7; r++) {
    const c = centroHexFavo(q, r);
    if (Math.hypot(c.x, c.z) > 380) continue;
    for (let lado = 0; lado < 6; lado++) {
      const ang = lado * Math.PI / 3;
      const nx = Math.cos(ang), nz = Math.sin(ang);
      const x = c.x + nx * (FAVO.apotema - 11);
      const z = c.z + nz * (FAVO.apotema - 11);
      if (!dentro(x, z, 20) || distRotaEntradaFavo(x, z) < 13) continue;
      if (mascaraRuaFavo(x, z) > 0.05) continue;
      candCasas.push({ x, z, rot: Math.atan2(nx, nz),
        prioridade: hp(x, z, 2) * 0.75 + clamp(Math.hypot(x, z) / 1400, 0, 0.25) });
    }
  }
  candCasas.sort((a, b) => a.prioridade - b.prioridade);
  const casas = [];
  for (const c of candCasas) {
    if (casas.length >= alvo.casas) break;
    if (casas.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 30)) continue;
    const hb = hp(c.x, c.z, 15);
    casas.push({ x: c.x, z: c.z, rot: c.rot,
      escala: 1.0 + 0.25 * hp(c.x, c.z, 2), telha: hp(c.x, c.z, 3) < 0.4,
      tom: 0.90 + 0.18 * hp(c.x, c.z, 4), hash: hp(c.x, c.z, 5),
      anexo: hb < 0.30 ? 'varanda' : hb < 0.55 ? 'silo'
        : hb < 0.75 ? 'galpao' : null });
  }
  // Mata: jitter livre, prioridade p/ borda hexagonal/margem e mancha fbm.
  const candArvores = [];
  let idx = 0;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++, idx++) {
    const x = ox + 16 + 32 * i + (hc(3, idx) - 0.5) * 20;
    const z = oz + 16 + 32 * j + (hc(4, idx) - 0.5) * 20;
    if (!dentro(x, z, 8) || mascaraRuaFavo(x, z) > 0.05) continue;
    candArvores.push({ x, z, prioridade: hc(5, idx)
      - (distBordaHexFavo(x, z) < 11 ? 0.3 : 0)
      - 0.25 * fbm2(x * 0.004 + 7.3, z * 0.004 - 2.1, 3, 61423) });
  }
  candArvores.sort((a, b) => a.prioridade - b.prioridade);
  const arvores = [];
  for (const t of candArvores) {
    if (arvores.length >= alvo.arvores) break;
    if (casas.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 13)) continue;
    if (arvores.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 12)) continue;
    arvores.push({ x: t.x, z: t.z, rot: hp(t.x, t.z, 6) * Math.PI * 2,
      escala: 0.85 + 0.5 * hp(t.x, t.z, 7), tipo: AUTORAL_TIPO.arvore,
      tom: 0.82 + 0.38 * hp(t.x, t.z, 8), hash: hp(t.x, t.z, 9) });
  }
  // Agro pequeno em centros hexagonais fora do miolo autoral.
  const candAgro = [];
  for (let q = -7; q <= 7; q++) for (let r = -7; r <= 7; r++) {
    const c = centroHexFavo(q, r);
    if (Math.hypot(c.x, c.z) < 260 || Math.hypot(c.x, c.z) > 460) continue;
    if (!dentro(c.x, c.z, 22) || mascaraRuaFavo(c.x, c.z) > 0.05) continue;
    candAgro.push({ x: c.x, z: c.z, prioridade: hp(c.x, c.z, 8) });
  }
  candAgro.sort((a, b) => a.prioridade - b.prioridade);
  const agro = [];
  for (const g of candAgro) {
    if (agro.length >= alvo.agro) break;
    if (casas.some(o => Math.hypot(o.x - g.x, o.z - g.z) < 20)) continue;
    if (agro.some(o => Math.hypot(o.x - g.x, o.z - g.z) < 48)) continue;
    const silo = hp(g.x, g.z, 10) < 0.55;
    agro.push({ x: g.x, z: g.z, rot: Math.floor(hp(g.x, g.z, 11) * 6) * Math.PI / 3,
      escala: silo ? 0.50 + 0.15 * hp(g.x, g.z, 12)
        : 0.45 + 0.15 * hp(g.x, g.z, 12),
      tipo: silo ? AUTORAL_TIPO.silo : AUTORAL_TIPO.galpao,
      tom: 0.92 + 0.14 * hp(g.x, g.z, 13), hash: hp(g.x, g.z, 14) });
  }
  // Postes em vertices hexagonais; caixas junto de casa/agro.
  const mobiliaA = [];
  const candPostes = [];
  for (let q = -7; q <= 7; q++) for (let r = -7; r <= 7; r++) {
    const c = centroHexFavo(q, r);
    const x = c.x, z = c.z + FAVO.R; // vertice sul da celula (no Y)
    if (!dentro(x, z, 6) || Math.hypot(x, z) > 380) continue;
    candPostes.push({ x, z, prioridade: hp(x, z, 16) });
  }
  candPostes.sort((a, b) => a.prioridade - b.prioridade);
  for (const c of candPostes.slice(0, alvo.mobiliaA))
    mobiliaA.push({ x: c.x, z: c.z, rot: 0, escala: 1,
      tipo: AUTORAL_TIPO.poste, tom: 0.9 + 0.2 * hp(c.x, c.z, 12),
      hash: hp(c.x, c.z, 13) });
  const mobiliaB = [];
  const ancoras = [...agro, ...casas];
  for (let k = 0; k < alvo.mobiliaB && ancoras.length; k++) {
    const base = ancoras[Math.floor(hc(10, k) * ancoras.length)];
    for (const [dx, dz] of [[11, 9], [-11, 9], [11, -9], [-11, -9]]) {
      const x = base.x + dx + hc(11, k) * 4, z = base.z + dz + hc(12, k) * 4;
      if (!dentro(x, z, 6) || mascaraRuaFavo(x, z) > 0.05) continue;
      mobiliaB.push({ x, z, rot: hp(x, z, 14) * 0.8 - 0.4, escala: 1,
        tipo: AUTORAL_TIPO.caixa, tom: 0.9 + 0.2 * hp(x, z, 12),
        hash: hp(x, z, 13) });
      break;
    }
  }
  return { casas, arvores, agro, mobiliaA, mobiliaB, caps,
    anel: Math.max(Math.abs(cx), Math.abs(cz)), fator,
    instancias: casas.length + arvores.length + agro.length
      + mobiliaA.length + mobiliaB.length };
}
// ILHA_PEQUENA_PURO_FIM

function alturaChaoLocalM(x, z, altAncoraM) {
  if (modoIlhaPequena) return alturaIlhaPequenaM(x, z);
  const w = localParaMundo(x, z);
  return alturaLocalM(w.wx, w.wz, altAncoraM) + alturaMicroRecorte(x, z);
}
// Névoa do recorte em METROS (a nevoa() do mapa é em km e carrega feixe/
// foco da fatia: reusar com metros saturava). Faixa cresce com a
// distância local: na rua fecha ~240 m, no bairro abre até ~1100 m.
const faixaNevoaLocalM = distLocalM => modoIlhaPequena
  ? [clamp(distLocalM * 1.5, 70, 900), clamp(distLocalM * 9, 500, 4200)]
  : [clamp(distLocalM * 1.1, 35, 420), clamp(distLocalM * 8, 240, 1100)];
// Alfa do chão local no crossfade: nasce dentro do véu (t~0,5 é o pico
// da névoa da troca) e está pleno antes de t=1 — sem pop nos extremos.
const alfaRecorte = t => smoothstep(0.18, 0.72, clamp(isFinite(t) ? t : 0, 0, 1));
// RECORTE_CELULAS_PURO_FIM

// --- Recorte 1:1: centro autoral Kuralis (frente 3, 23/12/2026) ---
// Layout autoral da celula (0,0) em metros locais: vila agroindustrial
// trabalhada (Distrito da Fibra), nao selva nem diorama. Puro e
// deterministico (hash2 por posicao, nunca RNG sequencial): o mesmo
// layout em qualquer ordem/qualidade — nivel so muda o PREFIXO por
// prioridade (nucleo sempre presente, extra preenche pra fora).
// Alinhamento da frente 2 intacto: quarteiroes de 64 m, avenidas em
// cruz x=0/z=0, praca r=32; casa de frente p/ rua, lote de 16 m.
// Zonas: praca+anel de casas, nucleo habitado r<~176, patio
// agroindustrial SE (galpoes+silos da fibra) e NW, pomar SW, faixa de
// talhoes/canais na borda (|x| ou |z| > 168, pintada no chao pelo
// main.js). Frente 4 nao planta sobre esta celula; frente 5 usa
// casas/agro daqui p/ colisao local. Assentamento em altura e do
// main.js (alturaChaoLocalM, fonte unica).
// RECORTE_AUTORAL_PURO_INICIO
// Tetos por nivel (snapshot da abertura, como ORCAMENTO_RECORTE):
// instancias da celula autoral; o resto da reserva e da frente 4
// (Baixo: 94 de 160, sobram 66 p/ as 8 vizinhas).
const AUTORAL_CAPS = {
  baixo: { casas: 36, arvores: 30, agro: 6, mobilia: 22 },
  medio: { casas: 48, arvores: 44, agro: 8, mobilia: 32 },
  alto:  { casas: 60, arvores: 64, agro: 9, mobilia: 44 }
};
// Tipos de prop (aTipo no main.js): 0 arvore, 1 silo grande,
// 2 galpao grande, 3 poste, 4 banco, 5 banca, 6 caixa/fardo, 7 mastro.
const AUTORAL_TIPO = { arvore: 0, silo: 1, galpao: 2, poste: 3,
  banco: 4, banca: 5, caixa: 6, mastro: 7 };
// Retangulos sem casa (patios agro + pomar): [x0,z0,x1,z1].
const AUTORAL_SEM_CASA = [
  [60, 60, 172, 172],     // patio agroindustrial SE (Distrito da Fibra)
  [-172, -140, -60, -44], // patio NW (galpao + silos)
  [-124, 68, -68, 124]    // pomar SW (grade de arvores)
];
function layoutAutoralRecorte(nivel) {
  if (typeof modoIlhaPequena !== 'undefined' && modoIlhaPequena)
    return layoutAutoralFavo(nivel);
  const caps = AUTORAL_CAPS[nivel] || AUTORAL_CAPS.baixo;
  // sal desloca ix/iy (como hashCelulaRecorte): so mudar a semente do
  // hash2 mexe nos bits baixos e os hashes ficariam quase iguais.
  const h = (x, z, sal) => hash2(Math.round(x * 4) + sal * 101,
    Math.round(z * 4) - sal * 57, 0x3f3a + sal * 7919);
  // Casas: lotes na borda de cada quarteirao (centro 17 m da linha da
  // rua = calcada + caminho do kit), frente p/ rua, 3 lotes por lado.
  const candCasas = [];
  for (const bx of [-160, -96, -32, 32, 96, 160])
    for (const bz of [-160, -96, -32, 32, 96, 160])
      for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]])
        for (const off of [-16, 0, 16]) {
          const x = bx + nx * 17 + (nz !== 0 ? off : 0);
          const z = bz + nz * 17 + (nx !== 0 ? off : 0);
          const r = Math.hypot(x, z);
          if (r < 44 || Math.max(Math.abs(x), Math.abs(z)) > 176) continue;
          if (AUTORAL_SEM_CASA.some(([a, b, c, d]) =>
            x > a && x < c && z > b && z < d)) continue;
          if (mascaraRuaRecorte(x, z) > 0.05) continue;
          const ha = h(x, z, 1), hb = h(x, z, 15); // anexo desacoplado da prioridade
          // Anexo desejado por zona: varanda perto da praca, silo/galpao
          // perto do patio da fibra, mistura no resto (main.js escolhe o
          // hash que realiza a variante via varianteAnexo).
          const pertoFibra = Math.hypot(x - 116, z - 116) < 120 ||
            Math.hypot(x + 116, z + 92) < 100;
          const anexo = r < 72 ? (hb < 0.6 ? 'varanda' : null)
            : pertoFibra ? (hb < 0.45 ? 'silo' : hb < 0.7 ? 'galpao' : 'varanda')
            : (hb < 0.35 ? 'varanda' : hb < 0.6 ? 'silo'
              : hb < 0.75 ? 'galpao' : null);
          candCasas.push({ x, z, rot: Math.atan2(nx, nz),
            escala: 1.02 + 0.30 * h(x, z, 2), telha: h(x, z, 3) < 0.45,
            tom: 0.90 + 0.18 * h(x, z, 4), hash: h(x, z, 5), anexo,
            prioridade: r / 650 + ha * 0.6 });
        }
  candCasas.sort((a, b) => a.prioridade - b.prioridade);
  const casas = [];
  for (const c of candCasas) {
    if (casas.length >= caps.casas) break;
    if (casas.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 13)) continue;
    casas.push(c);
  }
  // Arvores de varzea trabalhada: anel da praca, fileiras nas avenidas,
  // pomar em grade, quebra-vento na borda dos talhoes. Cotas por faixa
  // p/ o Baixo ja mostrar todas as leituras, nao so o centro.
  const faixasArvore = [[], [], [], []];
  const arv = (faixa, x, z, escala) => faixasArvore[faixa].push({ x, z,
    rot: h(x, z, 6) * Math.PI * 2, escala: escala * (0.85 + 0.45 * h(x, z, 7)),
    tipo: AUTORAL_TIPO.arvore, tom: 0.85 + 0.35 * h(x, z, 8), hash: h(x, z, 9) });
  for (const graus of [25, 55, 125, 155, 205, 235, 305, 335]) {
    const a = graus * Math.PI / 180; // fora do leito das avenidas
    arv(0, Math.cos(a) * 25, Math.sin(a) * 25, graus % 60 < 30 ? 1.05 : 0.9);
  }
  for (const d of [44, 76, 108, 140, 172])
    for (const s of [-1, 1]) for (const lado of [-11, 11]) {
      arv(1, lado, s * d, 1.0); arv(1, s * d, lado, 1.0);
    }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
    arv(2, -96 + (i - 1.5) * 13, 96 + (j - 1.5) * 13, 0.8);
  for (let d = -176; d <= 176; d += 32) { // +16 da grade: fora dos cruzamentos
    arv(3, -184, d, 1.1); arv(3, 184, d, 1.1);
    arv(3, d, -184, 1.1); arv(3, d, 184, 1.1);
  }
  const cotasArvore = [8, Math.round(caps.arvores * 0.45),
    Math.round(caps.arvores * 0.2), caps.arvores];
  const arvores = [];
  faixasArvore.forEach((faixa, i) => {
    let n = 0;
    for (const a of faixa) {
      if (arvores.length >= caps.arvores || n >= cotasArvore[i]) break;
      if (arvores.some(o => Math.hypot(o.x - a.x, o.z - a.z) < 9)) continue;
      arvores.push(a); n++;
    }
  });
  for (const faixa of faixasArvore) for (const a of faixa) {
    if (arvores.length >= caps.arvores) break;
    if (!arvores.includes(a) &&
        !arvores.some(o => Math.hypot(o.x - a.x, o.z - a.z) < 9)) arvores.push(a);
  }
  // Agroindustrial: galpoes e silos grandes autorais (ordem = prioridade
  // do prefixo). Ruas x=128/z=128 atravessam o patio como vias internas.
  const agroTodos = [
    { x: 96, z: 88, rot: 0, escala: 1.0, tipo: AUTORAL_TIPO.galpao },
    { x: 146, z: 80, rot: 0, escala: 1.0, tipo: AUTORAL_TIPO.silo },
    { x: 146, z: 100, rot: 0, escala: 1.08, tipo: AUTORAL_TIPO.silo },
    { x: 146, z: 120, rot: 0, escala: 0.94, tipo: AUTORAL_TIPO.silo },
    { x: -104, z: -92, rot: Math.PI / 2, escala: 0.92, tipo: AUTORAL_TIPO.galpao },
    { x: -146, z: -76, rot: 0, escala: 0.95, tipo: AUTORAL_TIPO.silo },
    { x: 96, z: 148, rot: 0, escala: 0.8, tipo: AUTORAL_TIPO.galpao },
    { x: -146, z: -100, rot: 0, escala: 1.02, tipo: AUTORAL_TIPO.silo },
    { x: 146, z: 148, rot: 0, escala: 0.9, tipo: AUTORAL_TIPO.silo }
  ].map(p => ({ ...p, tom: 0.92 + 0.14 * h(p.x, p.z, 10), hash: h(p.x, p.z, 11) }));
  const agro = agroTodos.slice(0, caps.agro);
  // Mobilia urbana/agro: mastro da praca, bancas, bancos, postes das
  // avenidas, fardos de fibra nos patios. Ordem da lista = prioridade.
  const mob = [];
  const addMob = (tipo, x, z, rot, escala) => mob.push({ x, z, rot, escala,
    tipo, tom: 0.9 + 0.2 * h(x, z, 12), hash: h(x, z, 13) });
  addMob(AUTORAL_TIPO.mastro, 0, 0, 0, 1.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    addMob(AUTORAL_TIPO.banca, sx * 19, sz * 19, Math.atan2(-sx, -sz), 1.0);
  for (let k = 0; k < 6; k++) {
    const a = (15 + k * 60) * Math.PI / 180;
    addMob(AUTORAL_TIPO.banco, Math.cos(a) * 16, Math.sin(a) * 16,
      Math.atan2(-Math.cos(a), -Math.sin(a)), 1.0);
  }
  for (const d of [40, 104]) for (const s of [-1, 1]) {
    addMob(AUTORAL_TIPO.poste, 9.5, s * d, 0, 1.0);
    addMob(AUTORAL_TIPO.poste, s * d, -9.5, 0, 1.0);
  }
  for (const [x, z] of [[78, 116], [86, 118], [112, 116], [78, 140],
      [116, 140], [-84, -124], [-84, -60], [140, 140], [70, 84], [-124, -60]])
    addMob(AUTORAL_TIPO.caixa, x, z, h(x, z, 14) * 0.8 - 0.4, 1.0);
  for (const d of [72, 136, 168]) for (const s of [-1, 1]) {
    addMob(AUTORAL_TIPO.poste, -9.5, s * d, 0, 1.0);
    addMob(AUTORAL_TIPO.poste, s * d, 9.5, 0, 1.0);
  }
  const mobilia = mob.slice(0, caps.mobilia);
  // Cercas (geometria fundida no main.js, nao instanciada): perimetros
  // dos patios/pomar, anel baixo da praca e linhas da borda dos
  // talhoes, com vao onde rua/avenida atravessa. tipo 0 madeira, 1 pedra.
  const cercas = [];
  const cerca = (x1, z1, x2, z2, tipo) => {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 16));
    for (let i = 0; i < n; i++)
      cercas.push({ x1: x1 + (x2 - x1) * i / n, z1: z1 + (z2 - z1) * i / n,
        x2: x1 + (x2 - x1) * (i + 1) / n, z2: z1 + (z2 - z1) * (i + 1) / n, tipo });
  };
  const perimetro = (x0, z0, x1, z1, vaos) => {
    // vaos: [eixo, posicao] onde rua atravessa (vao de 16 m centrado).
    const lados = [[x0, z0, x1, z0], [x1, z0, x1, z1],
                   [x1, z1, x0, z1], [x0, z1, x0, z0]];
    for (const [ax, az, bx, bz] of lados) {
      const horiz = az === bz;
      const cortes = vaos.filter(([eixo, p]) =>
        horiz ? (eixo === 'x' && p > Math.min(ax, bx) && p < Math.max(ax, bx))
              : (eixo === 'z' && p > Math.min(az, bz) && p < Math.max(az, bz)))
        .map(([, p]) => p).sort((a, b) => horiz ? (ax < bx ? a - b : b - a)
                                                : (az < bz ? a - b : b - a));
      let ini = horiz ? ax : az;
      const fim = horiz ? bx : bz, dir = Math.sign(fim - ini) || 1;
      for (const p of [...cortes, fim]) {
        const ate = p === fim ? fim : p - dir * 8;
        if (Math.abs(ate - ini) > 2)
          cerca(horiz ? ini : ax, horiz ? az : ini,
                horiz ? ate : ax, horiz ? az : ate, 0);
        ini = p + dir * 8;
      }
    }
  };
  perimetro(68, 68, 164, 164, [['x', 128], ['z', 128]]);
  perimetro(-164, -132, -68, -52, [['x', -128], ['z', -64]]);
  perimetro(-124, 68, -68, 124, [['z', 96]]);
  for (let k = 0; k < 24; k++) { // anel da praca, vao nas avenidas
    const a0 = k * Math.PI / 12, a1 = (k + 1) * Math.PI / 12, am = (a0 + a1) / 2;
    if (Math.abs(Math.cos(am)) > 0.94 || Math.abs(Math.sin(am)) > 0.94) continue;
    cerca(Math.cos(a0) * 30.5, Math.sin(a0) * 30.5,
          Math.cos(a1) * 30.5, Math.sin(a1) * 30.5, 1);
  }
  for (const s of [-1, 1]) {
    perimetro(s * 180, -176, s * 180, 176, [['z', -128], ['z', -64],
      ['z', 0], ['z', 64], ['z', 128]]);
    perimetro(-176, s * 180, 176, s * 180, [['x', -128], ['x', -64],
      ['x', 0], ['x', 64], ['x', 128]]);
  }
  return { casas, arvores, agro, mobilia, cercas, caps,
    instancias: casas.length + arvores.length + agro.length + mobilia.length };
}
// RECORTE_AUTORAL_PURO_FIM

// --- Recorte 1:1: entorno procedural por bioma (frente 4, 23/12/2026) ---
// As celulas vizinhas da autoral (e qualquer celula do 3x3 ao andar, sem
// parede) ganham entorno coerente com a varzea de Kuralis / Distrito da
// Fibra: casas esparsas do kit em 1:1 de frente p/ caminho, mata de borda
// e quebra-vento nas margens de canal, silo/galpao pequenos, postes e
// fardos. Talhao/canal/caminho em si sao pintados por pixel no chao
// (main.js, mesma grade/hash da faixa autoral, sem costura na borda);
// aqui so o layout instanciado. Puro e deterministico: hash da celula
// (hashCelulaRecorte, sal por tipo/indice) + hash de posicao, nunca RNG
// sequencial — mesma celula, mesmo layout, em qualquer ordem de chegada
// ou de streaming. Celula (0,0) devolve vazio: quem planta nela e a
// frente 3. Qualidade cai com a distancia do centro (Kuralis): anel
// ortogonal cheio, diagonal 0,85, aneis seguintes 0,70/0,55/0,40 —
// prefixo estavel por celula, sem pop ao cruzar fronteira. A amostra do
// bioma (alt/moist/river no centro da celula, quem chama amostra) so
// modula contagem: agua/rio sem casa, seco/serra com menos mata.
// Epoca/Escala do Tempo nao mora aqui: casa/prop reusam os shaders da
// frente 3 (uEpoca: palafita->obra->pronta, agro tarde, arvore cresce)
// e o talhao pintado nasce com a epoca no fragmento do chao.
// RECORTE_ENTORNO_PURO_INICIO
// Tetos POR CELULA (snapshot da abertura). Capacidade total desenhada =
// autoral + 9 slots x teto <= reserva da frente 2 em todo nivel:
// Baixo 94+9x7=157/160, Medio 132+9x20=312/320, Alto 174+9x51=633/640.
const ENTORNO_CAPS = {
  baixo: { casas: 2, arvores: 4, agro: 1, mobiliaA: 0, mobiliaB: 0 },
  medio: { casas: 4, arvores: 12, agro: 2, mobiliaA: 1, mobiliaB: 1 },
  alto:  { casas: 8, arvores: 32, agro: 4, mobiliaA: 4, mobiliaB: 3 }
};
function layoutProceduralRecorte(cx, cz, nivel, amostra) {
  if (typeof modoIlhaPequena !== 'undefined' && modoIlhaPequena)
    return layoutProceduralFavo(cx, cz, nivel, amostra);
  const caps = ENTORNO_CAPS[nivel] || ENTORNO_CAPS.baixo;
  const vazio = { casas: [], arvores: [], agro: [], mobiliaA: [],
    mobiliaB: [], caps, anel: Math.max(Math.abs(cx), Math.abs(cz)),
    fator: 0, instancias: 0 };
  if (cx === 0 && cz === 0) return vazio; // autoral e da frente 3
  const dCentro = Math.hypot(cx, cz);
  const fator = dCentro <= 1 ? 1 : dCentro <= 1.42 ? 0.85
    : dCentro <= 2 ? 0.70 : dCentro <= 2.83 ? 0.55 : 0.40;
  const a = amostra || { alt: 338, moist: 0.7, river: 0 };
  const agua = a.alt < 2 || a.river > 0.35;
  const modCasa = agua ? 0 : a.alt > 900 ? 0.5 : 1;
  const modArvore = agua ? 0.5 : a.moist < 0.35 ? 0.6 : a.alt > 900 ? 0.7 : 1;
  const n = (cap, mod) => Math.round(cap * fator * mod);
  const alvo = { casas: n(caps.casas, modCasa),
    arvores: n(caps.arvores, modArvore), agro: n(caps.agro, modCasa),
    mobiliaA: n(caps.mobiliaA, modCasa), mobiliaB: n(caps.mobiliaB, modCasa) };
  const ox = cx * RECORTE.celulaM - RECORTE.celulaM / 2;
  const oz = cz * RECORTE.celulaM - RECORTE.celulaM / 2;
  const hc = (sal, i) => hashCelulaRecorte(cx, cz, sal * 131 + i);
  const hp = (x, z, sal) => hash2(Math.round(x * 4) + sal * 101,
    Math.round(z * 4) - sal * 57, 0x51f4 + sal * 7919);
  const dentro = (x, z, margem) => x > ox + margem && x < ox + 512 - margem
    && z > oz + margem && z < oz + 512 - margem
    && (!modoIlhaPequena || terraIlhaPequena(x, z)); // nada nasce no mar/rio
  // Casas esparsas: lotes de frente p/ as ruas/caminhos da grade de 64 m
  // (centro 17 m da linha, como na autoral), prioridade por hash com
  // bonus p/ avenida (x=0/z=0 continuam) e p/ lado voltado a vila.
  const candCasas = [];
  let idx = 0;
  for (let i = 1; i < 8; i++) for (const lado of [-1, 1])
    for (let j = 0; j < 8; j++, idx++) {
      const x = ox + 64 * i + lado * 17;
      const z = oz + 32 + 64 * j + (hc(1, idx) - 0.5) * 12;
      if (!dentro(x, z, 20) || mascaraRuaRecorte(x, z) > 0.05) continue;
      candCasas.push({ x, z, rot: Math.atan2(-lado, 0),
        prioridade: hc(2, idx) * 0.75
          + clamp(Math.hypot(x, z) / 1400, 0, 0.25)
          - (Math.abs(ox + 64 * i) < 1 ? 0.25 : 0) });
    }
  for (let i = 1; i < 8; i++) for (const lado of [-1, 1])
    for (let j = 0; j < 8; j++, idx++) {
      const z = oz + 64 * i + lado * 17;
      const x = ox + 32 + 64 * j + (hc(1, idx) - 0.5) * 12;
      if (!dentro(x, z, 20) || mascaraRuaRecorte(x, z) > 0.05) continue;
      candCasas.push({ x, z, rot: Math.atan2(0, -lado),
        prioridade: hc(2, idx) * 0.75
          + clamp(Math.hypot(x, z) / 1400, 0, 0.25)
          - (Math.abs(oz + 64 * i) < 1 ? 0.25 : 0) });
    }
  candCasas.sort((p, q) => p.prioridade - q.prioridade);
  const casas = [];
  for (const c of candCasas) {
    if (casas.length >= alvo.casas) break;
    if (casas.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 30)) continue;
    const hb = hp(c.x, c.z, 15);
    casas.push({ x: c.x, z: c.z, rot: c.rot,
      escala: 1.0 + 0.25 * hp(c.x, c.z, 2), telha: hp(c.x, c.z, 3) < 0.4,
      tom: 0.90 + 0.18 * hp(c.x, c.z, 4), hash: hp(c.x, c.z, 5),
      anexo: hb < 0.30 ? 'varanda' : hb < 0.55 ? 'silo'
        : hb < 0.75 ? 'galpao' : null });
  }
  // Mata de borda / quebra-vento: grade de 32 m com jitter, prioridade
  // p/ margem de canal/caminho (multiplo de 64) e p/ mancha de mata
  // (fbm continuo em coordenadas globais: mancha atravessa a borda).
  const candArvores = [];
  idx = 0;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++, idx++) {
    const x = ox + 16 + 32 * i + (hc(3, idx) - 0.5) * 20;
    const z = oz + 16 + 32 * j + (hc(4, idx) - 0.5) * 20;
    if (!dentro(x, z, 8) || mascaraRuaRecorte(x, z) > 0.05) continue;
    const dGrade = Math.min(Math.abs(((x + 32) % 64 + 64) % 64 - 32),
      Math.abs(((z + 32) % 64 + 64) % 64 - 32));
    candArvores.push({ x, z, prioridade: hc(5, idx)
      - (dGrade < 11 ? 0.35 : 0)
      - 0.25 * fbm2(x * 0.004 + 7.3, z * 0.004 - 2.1, 3, 61423) });
  }
  candArvores.sort((p, q) => p.prioridade - q.prioridade);
  const arvores = [];
  for (const t of candArvores) {
    if (arvores.length >= alvo.arvores) break;
    if (casas.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 13)) continue;
    if (arvores.some(o => Math.hypot(o.x - t.x, o.z - t.z) < 12)) continue;
    arvores.push({ x: t.x, z: t.z, rot: hp(t.x, t.z, 6) * Math.PI * 2,
      escala: 0.85 + 0.5 * hp(t.x, t.z, 7), tipo: AUTORAL_TIPO.arvore,
      tom: 0.82 + 0.38 * hp(t.x, t.z, 8), hash: hp(t.x, t.z, 9) });
  }
  // Agro pequeno da fibra: silo/galpao perto de cruzamento de caminho,
  // escala menor que o patio autoral (fazenda, nao planta industrial).
  const candAgro = [];
  idx = 0;
  for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++, idx++) {
    const x = ox + 64 * i + (hc(6, idx) < 0.5 ? -26 : 26);
    const z = oz + 64 * j + (hc(7, idx) < 0.5 ? -26 : 26);
    if (!dentro(x, z, 22) || mascaraRuaRecorte(x, z) > 0.05) continue;
    candAgro.push({ x, z, prioridade: hc(8, idx) });
  }
  candAgro.sort((p, q) => p.prioridade - q.prioridade);
  const agro = [];
  for (const g of candAgro) {
    if (agro.length >= alvo.agro) break;
    if (casas.some(o => Math.hypot(o.x - g.x, o.z - g.z) < 20)) continue;
    if (agro.some(o => Math.hypot(o.x - g.x, o.z - g.z) < 48)) continue;
    const silo = hp(g.x, g.z, 10) < 0.55;
    agro.push({ x: g.x, z: g.z, rot: hp(g.x, g.z, 11) < 0.5 ? 0 : Math.PI / 2,
      escala: silo ? 0.50 + 0.15 * hp(g.x, g.z, 12)
        : 0.45 + 0.15 * hp(g.x, g.z, 12),
      tipo: silo ? AUTORAL_TIPO.silo : AUTORAL_TIPO.galpao,
      tom: 0.92 + 0.14 * hp(g.x, g.z, 13), hash: hp(g.x, g.z, 14) });
  }
  // Mobilia do entorno: poste ao longo da avenida/caminho central da
  // celula e fardo de fibra junto de agro/casa (so Medio/Alto; o Baixo
  // gasta a sobra em casa/mata/agro, que leem de longe).
  const mobiliaA = [];
  const eixoX = Math.abs(ox + 256) < 256; // celula cruza a avenida x=0?
  for (let k = 0; k < alvo.mobiliaA; k++) {
    const d = -176 + 128 * k + hc(9, k) * 24; // fora dos cruzamentos
    const x = eixoX ? 9.5 : ox + 256 + 9.5;
    const z = eixoX ? oz + 256 + d : oz + 256 + d;
    if (!dentro(x, z, 6)) continue;
    mobiliaA.push({ x, z, rot: 0, escala: 1, tipo: AUTORAL_TIPO.poste,
      tom: 0.9 + 0.2 * hp(x, z, 12), hash: hp(x, z, 13) });
  }
  const mobiliaB = [];
  const ancoras = [...agro, ...casas];
  for (let k = 0; k < alvo.mobiliaB && ancoras.length; k++) {
    const base = ancoras[Math.floor(hc(10, k) * ancoras.length)];
    for (const [dx, dz] of [[11, 9], [-11, 9], [11, -9], [-11, -9]]) {
      const x = base.x + dx + hc(11, k) * 4, z = base.z + dz + hc(12, k) * 4;
      if (!dentro(x, z, 6) || mascaraRuaRecorte(x, z) > 0.05) continue;
      mobiliaB.push({ x, z, rot: hp(x, z, 14) * 0.8 - 0.4, escala: 1,
        tipo: AUTORAL_TIPO.caixa, tom: 0.9 + 0.2 * hp(x, z, 12),
        hash: hp(x, z, 13) });
      break;
    }
  }
  return { casas, arvores, agro, mobiliaA, mobiliaB, caps,
    anel: Math.max(Math.abs(cx), Math.abs(cz)), fator,
    instancias: casas.length + arvores.length + agro.length
      + mobiliaA.length + mobiliaB.length };
}
// RECORTE_ENTORNO_PURO_FIM
