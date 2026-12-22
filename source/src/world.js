const GEO = { seed: 4700, vertScale: 4.0, windAngleDeg: 135, moistureGain: 1.0, sunElevDeg: 32, sunAzimDeg: 55 };
const INV_SQRT2 = 0.70710678;
// tMapData: 512x512 texels x [alt (m), umidade, rio, livre]. O canal 3 era
// o antigo "heat" (ninguém lia): removido o cálculo, o slot fica zerado e
// livre para uso futuro sem mudar o stride que main/testes assumem.
let tMapData = new Float32Array(512 * 512 * 4);

function bay(u, v, uc, vc, ru, rv, k) {
    return k * Math.exp(-(((u - uc) / ru) ** 2 + ((v - vc) / rv) ** 2));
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
            moist = Math.max(0, Math.min(1, moist * cfg.moistureGain));
            tMapData[i + 1] = moist;

            let vRift = -15 + 28 * Math.sin(u * 0.009) + 12 * Math.sin(u * 0.023 + 1.7);
            let sig = 2.5 + 6 * smoothstep(0, 520, u);
            let edge = smoothstep(-260, -240, u) * smoothstep(530, 500, u);
            let river = Math.exp(-(((v - vRift) / sig) ** 2)) * edge;
            for (let t = 0; t < 7; t++) {
                let u0 = -220 + t * 105;
                let side = t % 2 === 0 ? 1 : -1;
                let vTrib = vRift + side * Math.max(0, (u0 + 60 - u)) * 0.9 + 14 * Math.sin(u * 0.03 + t * 2.1);
                let along = smoothstep(u0 - 190, u0 - 120, u) * smoothstep(u0 + 90, u0 + 30, u);
                river = Math.max(river, Math.exp(-(((v - vTrib) / 3.6) ** 2)) * along * 0.85);
            }
            if (alt < 0) river = 0;
            tMapData[i + 2] = river;

            tMapData[i] = alt;
        }
    }

    return { maxAlt, minAlt };
}

function sampleTMap(wx, wz) {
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
    return { alt, moist, river };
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
const COR_ROCHA_ALT = [0.59, 0.56, 0.58]; // cinza quente claro (era 0.44/0.42/0.46)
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
function misturaNeve(alt, declive, ruido) {
    const altEfetiva = alt + (ruido - 0.5) * 750 - 500 * smoothstep(0.45, 1, declive);
    return smoothstep(2950, 4000, altEfetiva) * 0.97;
}
// Aplica encosta -> rocha de altitude -> neve sobre a cor base (vegetação/
// praia/rio). Retorna [r, g, b, rocha, neve]; rocha/neve servem ao piso
// de luz ambiente do main.js (bounce de neve/rocha clara).
function corAltitude(c, alt, wx, wz) {
    if (alt <= 0) return [c[0], c[1], c[2], 0, 0];
    const ruido = ruidoAltitude(wx, wz);
    const declive = decliveAltitude(wx, wz);
    const rocha = misturaRocha(alt, ruido);
    const neve = misturaNeve(alt, declive, ruido);
    const mistura = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
    // Rocha de encosta antes da neve: onde a neve é parcial, a encosta
    // aparece como faixa exposta; em altitude ela clareia p/ a rocha alta.
    const corEncosta = mistura([0.52, 0.42, 0.34], COR_ROCHA_ALT, rocha);
    let cor = mistura(c, corEncosta, smoothstep(0.34, 0.94, declive) * 0.70 * smoothstep(20, 180, alt));
    cor = mistura(cor, COR_ROCHA_ALT, rocha);
    // Neve de geleira: azulada nas línguas, quase branca no topo.
    // (b - r <= 0.11 de propósito: acima de 0.12 o shader de terreno
    // confundiria neve com água e ligaria espuma/glint.)
    const corNeve = [mix(0.84, 0.95, ruido), mix(0.90, 0.97, ruido), mix(0.95, 0.99, ruido)];
    cor = mistura(cor, corNeve, neve);
    return [cor[0], cor[1], cor[2], rocha, neve];
}

const REF_SITES = [
    { id: 'kura', name: 'Monte Kura', role: 'vulcão e geleiras', u: -275, v: 20, viewAltKm: 9, wx: (-275 + 20) * INV_SQRT2, wz: (20 - (-275)) * INV_SQRT2 },
    { id: 'fenda', name: 'Fenda de Mavakura', role: 'abismo subaquático', u: 100, v: -5, viewAltKm: 6, wx: (100 + (-5)) * INV_SQRT2, wz: (-5 - 100) * INV_SQRT2 },
    { id: 'centralis', name: 'Planalto Centralis', role: 'região de planalto', u: 70, v: -105, viewAltKm: 5, wx: (70 + (-105)) * INV_SQRT2, wz: (-105 - 70) * INV_SQRT2 },
    { id: 'mandlav', name: 'Baías de Mandlav', role: 'arquipélago costeiro', u: -390, v: 20, viewAltKm: 4, wx: (-390 + 20) * INV_SQRT2, wz: (20 - (-390)) * INV_SQRT2 },
    { id: 'kuralis', name: 'Várzea de Kuralis', role: 'zona úmida costeira', u: 100, v: 215, viewAltKm: 5, wx: (100 + 215) * INV_SQRT2, wz: (215 - 100) * INV_SQRT2 },
    { id: 'suralis', name: 'Savana de Suralis', role: 'ecossistema aberto', u: 270, v: 170, viewAltKm: 5, wx: (270 + 170) * INV_SQRT2, wz: (170 - 270) * INV_SQRT2 },
    { id: 'poente', name: 'Enseada do Poente', role: 'baía protegida', u: 125, v: -215, viewAltKm: 4, wx: (125 + (-215)) * INV_SQRT2, wz: (-215 - 125) * INV_SQRT2 },
    { id: 'talavai', name: 'Barra do Talavai', role: 'delta fluvial', u: 480, v: -5, viewAltKm: 4, wx: (480 + (-5)) * INV_SQRT2, wz: (-5 - 480) * INV_SQRT2 }
];

// --- Altura do chão (fonte única) ---
// ALT_TO_Y: metros de altitude -> Y do render. Todo o main.js usa esta
// constante; não voltar a espalhar o literal 0.012.
const ALT_TO_Y = 0.012;
const CAM_MARGIN_Y = 6; // ~500 m de folga sobre o relevo/água, na escala do render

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
