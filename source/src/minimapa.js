// Minimapa (26/12/2026): canvas 2D, mapa-base desenhado 1 vez na
// abertura com os dados do terreno que ja existem (sampleTMap +
// corTerrenoBase via opts), pontos redesenhados 5x/s. 0 draw/triangulo
// 3D. Norte fixo (menos confusao que mapa girando): +wx = leste (x do
// canvas), +wz = sul (y do canvas), norte = -wz pra cima.
// Celular (pointer coarse): icone ~48px; abrir = tela cheia, fundo
// escuro ofuscando o jogo atras e PAUSA de verdade (opts.pausar — o
// main para relogio do dia, fisica e render). PC (pointer fine):
// minimapa ~180px no canto, abrir grande sem pausar.
// Tocar cidade no mapa grande vira destino (opts.aoEscolher; a bussola
// do main aponta pra ela); tocar de novo limpa e volta o destino da
// carga. Sem DOM no load: helpers puros testaveis em node.
// Mapa LOCAL (26/12/2026, pedido do Phylippus): dentro do recorte 1:1
// de Kuralis o minimapa vira planta da area carregada (3x3 celulas de
// 512 m = 1.536 m ao redor da celula do jogador, streaming acompanha)
// com praca/galpao/ruas/canais, posicao+seta e a leitura de ate onde
// andar sem sair do 1:1 (cheio ate 10 km da praca, desfaz ate 34 km —
// gate do world.js). No mapa grande, botao alterna local x ilha (a
// ilha continua sendo onde toca cidade/destino); fora do recorte, so
// ilha, comportamento aprovado intacto.
const TalaroaMinimapa = (function () {
  // Extensao do mapa em km do mundo (quadrado, norte pra cima). Cobre
  // Vantapo (wz -436) a Mandlav (wz ~294) e Vespera (wx -304) a
  // Suralis (wx ~368) com margem de oceano.
  const EXT = 520; // meio-lado: wx/wz em [-520, 520]
  const BASE_PX = 320; // resolucao do mapa-base (1 vez): 3,25 km/px
  const TICK_MS = 200; // pontos 5x/s

  // Mundo (km) -> fracao [0,1] do canvas; inversa exata.
  const mundoParaFracao = (wx, wz) => ({
    fx: (wx + EXT) / (2 * EXT), fy: (wz + EXT) / (2 * EXT) });
  const fracaoParaMundo = (fx, fy) => ({
    wx: fx * 2 * EXT - EXT, wz: fy * 2 * EXT - EXT });
  // Cidade mais perto de um toque (fracao do canvas), dentro do raio
  // em fracao; null se nenhuma. Toque generoso: dedo nao e mouse.
  function cidadePerto(cidades, fx, fy, raioFracao) {
    let melhor = null, melhorD = raioFracao;
    for (const c of cidades || []) {
      const p = mundoParaFracao(c.wx, c.wz);
      const d = Math.hypot(p.fx - fx, p.fy - fy);
      if (d <= melhorD) { melhorD = d; melhor = c; }
    }
    return melhor;
  }
  // Sombra de relevo (serras leem sem 3D): luz do noroeste, fator
  // multiplicativo da cor a partir do gradiente de altitude (m/km).
  const sombraRelevo = (gx, gz) =>
    Math.max(0.42, Math.min(1.45, 1 - (gx + gz) * 0.011));
  // Cor do pixel do mapa-base: cor do terreno (bioma/rio/oceano) com
  // sombra de relevo em terra, rio reforcado (linha fina some em
  // 3,25 km/px sem reforco) e costa escurecida na transicao alt<0.
  // Paleta cartografica PROPRIA do mapa 2D (26/12/2026, defeito
  // relatado: sem rio/mar/serra/borda legiveis). corTerrenoBase e
  // pre-grade (ACES empurra exposicao no 3D); crua no canvas fica
  // apagada, mar teal e terra verde com a mesma luminancia somem no
  // mini de 180/48 px. Aqui: mar azul por profundidade, plataforma
  // clara, costa com borda, terra hipsometrica (verde->amarelo->
  // marrom->cinza->neve) com sombra de relevo forte, rio azul vivo.
  const RAMPA_TERRA = [ // [alt m, r,g,b]
    [0, 0.55, 0.72, 0.38], [200, 0.38, 0.62, 0.30],
    [600, 0.55, 0.62, 0.32], [1200, 0.72, 0.60, 0.36],
    [2000, 0.62, 0.48, 0.34], [3000, 0.55, 0.50, 0.48],
    [4000, 0.85, 0.87, 0.90], [4700, 0.97, 0.98, 1.0]];
  function corAltitudeMapa(alt) {
    for (let i = 1; i < RAMPA_TERRA.length; i++) {
      if (alt <= RAMPA_TERRA[i][0]) {
        const [a0, r0, g0, b0] = RAMPA_TERRA[i - 1];
        const [a1, r1, g1, b1] = RAMPA_TERRA[i];
        const k = (alt - a0) / (a1 - a0);
        return [r0 + (r1 - r0) * k, g0 + (g1 - g0) * k, b0 + (b1 - b0) * k];
      }
    }
    return RAMPA_TERRA[RAMPA_TERRA.length - 1].slice(1);
  }
  function corPixel(amostra, corBase, gx, gz, vizinhoTerra, vizinhoMar) {
    let r, g, b;
    if (amostra.alt < 0) { // mar: raso claro -> fundo azul-marinho
      const d = Math.min(1, -amostra.alt / 900);
      r = 0.30 - 0.24 * d; g = 0.62 - 0.34 * d; b = 0.85 - 0.25 * d;
      if (vizinhoTerra) { r = 0.62; g = 0.85; b = 0.92; } // plataforma/borda
    } else {
      [r, g, b] = corAltitudeMapa(amostra.alt);
      // Bioma entra so como tempero (umidade escurece a mata).
      const s = sombraRelevo(gx, gz);
      r *= s; g *= s; b *= s;
      if (vizinhoMar) { r = 0.93; g = 0.82; b = 0.55; } // areia da costa
      if (amostra.river > 0.30) { r = 0.08; g = 0.38; b = 0.92; }
      else if (amostra.river > 0.15) {
        const k = (amostra.river - 0.15) / 0.15 * 0.85;
        r += (0.08 - r) * k; g += (0.38 - g) * k; b += (0.92 - b) * k;
      }
    }
    const c255 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
    return [c255(r), c255(g), c255(b)];
  }
  // Sobreposicao entre retangulos {left,top,right,bottom} (area).
  const areaCruzada = (a, b) => Math.max(0,
    Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  // Posicao do minimapa: abaixo do HUD (canto esquerdo); se cruzar
  // botoes (paisagem baixa), tenta ao lado do HUD e acima da bussola.
  // Escolhe o candidato com menor area cruzada com os bloqueios.
  function posicaoMini(hud, tamanho, vw, vh, bloqueios) {
    const candidatos = [
      { left: hud.left, top: hud.bottom + 8 },
      { left: hud.right + 8, top: hud.top },
      { left: vw - tamanho - 14, top: vh - tamanho - 100 },
      { left: 14, top: vh - tamanho - 128 }
    ];
    let melhor = null, melhorArea = Infinity;
    for (const c of candidatos) {
      const r = { left: Math.max(8, Math.min(c.left, vw - tamanho - 8)),
        top: Math.max(8, Math.min(c.top, vh - tamanho - 8)) };
      r.right = r.left + tamanho; r.bottom = r.top + tamanho;
      let area = 0;
      for (const b of bloqueios || []) area += areaCruzada(r, b);
      if (area < melhorArea) { melhorArea = area; melhor = r; }
      if (area === 0) break;
    }
    return melhor;
  }

  // --- Mapa local do recorte 1:1 (metros locais, origem = praca) ---
  // Espelha RECORTE/RECORTE_GRADE/layoutAutoralRecorte do world.js:
  // celula 512 m, 3x3 carregado, praca r=32 na origem, avenidas em
  // cruz x=0/z=0, ruas de 64 em 64, canais nos talhoes fora da
  // autoral (linhas x/z = 16 mod 32), galpao da fibra em (96,88).
  const LOCAL = { celulaM: 512, raioCelulas: 1, pracaRaioM: 32,
    galpao: { x: 96, z: 88 }, raioCheioM: 10000, raioZeroM: 34000 };
  // Favo hexagonal da ilha pequena (R=38 pointy-top, praca = celula
  // central, rota Y de entrada) — espelho de FAVO no world.js.
  const FAVO_R = 38;
  const centroHexMapa = (q, r) => ({
    x: FAVO_R * Math.sqrt(3) * (q + r / 2), z: FAVO_R * 1.5 * r });
  const verticesHexMapa = (cx, cz, raio) => {
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (90 + k * 60) * Math.PI / 180;
      pts.push([cx + Math.cos(a) * raio, cz + Math.sin(a) * raio]);
    }
    return pts;
  };
  const ROTA_FAVO_MAPA = [[0, 190], [0, 152], [32.9, 133], [32.9, 95],
    [0, 76], [0, 38]];
  const ROTA_FAVO_MAPA_W = [[0, 190], [0, 152], [-32.9, 133],
    [-32.9, 95], [0, 76], [0, 38]];
  // Limite da area 1:1 carregada: 3x3 ao redor da celula do jogador.
  // Ela ACOMPANHA o jogador (streaming): cruzar a borda troca a celula
  // central, nao sai do 1:1 — quem limita o 1:1 e o gate radial.
  function limiteLocal(celula, celulaM) {
    const c = celulaM || LOCAL.celulaM;
    const cx = celula ? celula.cx : 0, cz = celula ? celula.cz : 0;
    const meio = c * (LOCAL.raioCelulas + 0.5); // 768 m
    return { x0: cx * c - meio, z0: cz * c - meio,
      x1: cx * c + meio, z1: cz * c + meio, ladoM: meio * 2 };
  }
  // Local (m) -> fracao [0,1] da vista (limite + margem p/ ver o fora).
  function localParaFracao(x, z, limite, margemFracao) {
    const m = (margemFracao == null ? 0.08 : margemFracao) * limite.ladoM;
    const lado = limite.ladoM + 2 * m;
    return { fx: (x - limite.x0 + m) / lado, fy: (z - limite.z0 + m) / lado };
  }
  // Metros ate a borda da area carregada (negativo = ja fora dela).
  const distanciaBordaLocal = (x, z, limite) => Math.min(
    x - limite.x0, limite.x1 - x, z - limite.z0, limite.z1 - z);
  // Leitura "ate onde andar sem sair do 1:1": distancia a praca e
  // quanto falta pro fim do 1:1 cheio (gate comeca a desfazer).
  function leituraLocal(x, z, raioCheioM, raioZeroM) {
    const distPracaM = Math.hypot(x, z);
    const cheio = raioCheioM || LOCAL.raioCheioM;
    const zero = raioZeroM || LOCAL.raioZeroM;
    return { distPracaM, restaCheioM: cheio - distPracaM,
      dentroCheio: distPracaM <= cheio, dentroRecorte: distPracaM < zero };
  }
  // Qual mapa desenhar: mini sempre local dentro do recorte; grande
  // segue a escolha do botao (padrao local dentro, ilha fora).
  function modoMapa(temLocal, ehGrande, modoEscolhido) {
    if (!temLocal) return 'ilha';
    if (!ehGrande) return 'local';
    return modoEscolhido === 'ilha' ? 'ilha' : 'local';
  }

  let o = null, base = null, mini = null, grande = null, fundo = null;
  let botaoModo = null, dicaEl = null, modoGrande = 'ilha';
  let aberto = false, ultimo = 0, montado = false;
  let zoomIlha = 1, zoomLocal = 1, vistaGrande = null; // zoom +/-
  const NIVEIS_ZOOM = [1, 1.7, 2.8, 4.5];
  function proximoZoom(atual, direcao) {
    let i = NIVEIS_ZOOM.indexOf(atual);
    if (i < 0) i = 0;
    i = Math.max(0, Math.min(NIVEIS_ZOOM.length - 1, i + direcao));
    return NIVEIS_ZOOM[i];
  }
  // Vista com zoom centrada no jogador, grampeada na extensao.
  function vistaZoom(centroJogador, meioTotal, zoom, centroMapa) {
    const meio = meioTotal / zoom;
    const folga = Math.max(0, meioTotal - meio);
    const c = Math.max(centroMapa - folga,
      Math.min(centroMapa + folga, centroJogador));
    return { centro: c, meio };
  }
  // POI por cidade: porto nas portas, praca/armazem no interior.
  const POI_CIDADE = { Mandlav: '⚓ porto', Suralis: '⚓ porto',
    Vantapo: '⚓ porto', Vespera: '⚓ porto',
    Kuralis: '★ praça · ▦ armazém', Centralis: '★ praça central' };
  const dedo = () => typeof matchMedia === 'function' &&
    !matchMedia('(pointer:fine)').matches; // celular: icone + tela cheia

  function gerarBase() {
    base = document.createElement('canvas');
    base.width = base.height = BASE_PX;
    const ctx = base.getContext('2d');
    const img = ctx.createImageData(BASE_PX, BASE_PX);
    const passoKm = 2 * EXT / BASE_PX;
    const alt = new Float32Array(BASE_PX * BASE_PX);
    const amostras = new Array(BASE_PX * BASE_PX);
    for (let y = 0; y < BASE_PX; y++) for (let x = 0; x < BASE_PX; x++) {
      const m = fracaoParaMundo((x + 0.5) / BASE_PX, (y + 0.5) / BASE_PX);
      const a = o.amostrar(m.wx, m.wz);
      amostras[y * BASE_PX + x] = a; alt[y * BASE_PX + x] = a.alt;
    }
    // corTerrenoBase e cara (varios exp/pixel): grade grossa 160x160
    // interpolada — bioma e suave, rio/costa/relevo vem da amostra
    // fina. Sem isto a base custava ~0,8 s de boot (medido em node).
    const COR_PX = 160, corGrade = new Float32Array(COR_PX * COR_PX * 3);
    for (let y = 0; y < COR_PX; y++) for (let x = 0; x < COR_PX; x++) {
      const m = fracaoParaMundo((x + 0.5) / COR_PX, (y + 0.5) / COR_PX);
      const a = o.amostrar(m.wx, m.wz);
      const c = o.cor(a.alt, a.moist, a.river, m.wx, m.wz);
      const i = (y * COR_PX + x) * 3;
      corGrade[i] = c[0]; corGrade[i + 1] = c[1]; corGrade[i + 2] = c[2];
    }
    const corEm = (fx, fy) => {
      const gx = Math.max(0, Math.min(COR_PX - 1.001, fx * COR_PX - 0.5));
      const gy = Math.max(0, Math.min(COR_PX - 1.001, fy * COR_PX - 0.5));
      const x0 = Math.floor(gx), y0 = Math.floor(gy);
      const tx = gx - x0, ty = gy - y0, c = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const i00 = (y0 * COR_PX + x0) * 3 + k;
        c[k] = corGrade[i00] * (1 - tx) * (1 - ty) +
          corGrade[i00 + 3] * tx * (1 - ty) +
          corGrade[i00 + COR_PX * 3] * (1 - tx) * ty +
          corGrade[i00 + COR_PX * 3 + 3] * tx * ty;
      }
      return c;
    };
    for (let y = 0; y < BASE_PX; y++) for (let x = 0; x < BASE_PX; x++) {
      const i = y * BASE_PX + x, a = amostras[i];
      const gx = ((alt[y * BASE_PX + Math.min(BASE_PX - 1, x + 1)] -
        alt[y * BASE_PX + Math.max(0, x - 1)]) / (2 * passoKm));
      const gz = ((alt[Math.min(BASE_PX - 1, y + 1) * BASE_PX + x] -
        alt[Math.max(0, y - 1) * BASE_PX + x]) / (2 * passoKm));
      const vizinhoTerra = a.alt < 0 && (
        alt[y * BASE_PX + Math.min(BASE_PX - 1, x + 1)] >= 0 ||
        alt[y * BASE_PX + Math.max(0, x - 1)] >= 0 ||
        alt[Math.min(BASE_PX - 1, y + 1) * BASE_PX + x] >= 0 ||
        alt[Math.max(0, y - 1) * BASE_PX + x] >= 0);
      const vizinhoMar = a.alt >= 0 && (
        alt[y * BASE_PX + Math.min(BASE_PX - 1, x + 1)] < 0 ||
        alt[y * BASE_PX + Math.max(0, x - 1)] < 0 ||
        alt[Math.min(BASE_PX - 1, y + 1) * BASE_PX + x] < 0 ||
        alt[Math.max(0, y - 1) * BASE_PX + x] < 0);
      // Rio dilatado: maximo 3x3 — fio de 1 px some no mini.
      let rio = a.river;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = Math.max(0, Math.min(BASE_PX - 1, x + dx));
        const ny = Math.max(0, Math.min(BASE_PX - 1, y + dy));
        rio = Math.max(rio, amostras[ny * BASE_PX + nx].river);
      }
      let [r, g, b] = corPixel({ alt: a.alt, river: rio },
        corEm((x + 0.5) / BASE_PX, (y + 0.5) / BASE_PX), gx, gz,
        vizinhoTerra, vizinhoMar);
      // Curva de nivel a cada 500 m: serra le como mapa, nao mancha.
      if (a.alt >= 500 && rio <= 0.30) {
        const faixa = Math.floor(a.alt / 500);
        const viz = alt[y * BASE_PX + Math.min(BASE_PX - 1, x + 1)];
        if (Math.floor(Math.max(0, viz) / 500) !== faixa) {
          r = Math.round(r * 0.55); g = Math.round(g * 0.55);
          b = Math.round(b * 0.55);
        }
      }
      img.data[i * 4] = r; img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Campo entravel de cada cidade (pedido 26/12/2026): gate radial
  // do recorte 1:1 — cheio ate raioCheioKm, desfazendo ate
  // raioZeroKm (RECORTE do world.js: 10/34 km). So Kuralis tem o
  // recorte construido hoje; nas outras o campo e o reservado pela
  // mesma regra (borda tracejada, sem fingir cidade pronta).
  const campoEntravel = cidade => ({
    cheioKm: (cidade.campo && cidade.campo.cheioKm) || 10,
    zeroKm: (cidade.campo && cidade.campo.zeroKm) || 34,
    construido: !!(cidade.campo && cidade.campo.construido) });
  // Fronteira da cidade (26/12/2026, "ative fronteiras"): o limite
  // andavel vira fronteira demarcada — anel duplo com halo escuro,
  // marcos radiais de 30 em 30 graus e rotulo. Construida (Kuralis)
  // traco SOLIDO dourado; reservada traco TRACEJADO creme (campo
  // guardado pela regra, cidade ainda nao construida ali). Mesma
  // leitura no minimapa, no mapa grande e nos aneis 3D do main.js.
  const fronteiraCidade = cidade => {
    const campo = campoEntravel(cidade);
    return { ...campo, marcos: 12,
      traco: campo.construido ? 'solido' : 'tracejado',
      rotulo: 'fronteira ' + cidade.nome +
        (campo.construido ? ' · construída' : ' · reservada') };
  };
  // Rotulo de cada cidade: lado do texto p/ nao cobrir a vizinha.
  const ROTULO = { Mandlav: [1, 0], Suralis: [-1, 1], Vantapo: [-1, 0],
    Vespera: [1, 0], Kuralis: [1, 1], Centralis: [1, 0] };

  // Seta do jogador (rumo: 0 = norte, pi/2 = leste; norte = -z/-wz).
  function desenharSeta(ctx, x, y, rumo, t, W) {
    const ang = Math.atan2(-Math.cos(rumo), Math.sin(rumo));
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(t, 0); ctx.lineTo(-t * 0.75, t * 0.55);
    ctx.lineTo(-t * 0.4, 0); ctx.lineTo(-t * 0.75, -t * 0.55);
    ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = Math.max(1, W * 0.003);
    ctx.strokeStyle = '#5a3d14'; ctx.stroke();
    ctx.restore();
  }
  function rotulo(ctx, txt, x, y, W, grande, alinhamento) {
    ctx.font = 'bold ' + (grande ? Math.max(12, W * 0.032)
      : Math.max(8.5, W * 0.05)) + 'px Georgia,serif';
    ctx.textAlign = alinhamento || 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
    ctx.strokeText(txt, x, y);
    ctx.fillStyle = '#f3e6c4'; ctx.fillText(txt, x, y);
  }

  function desenharIlha(canvas, ehGrande, est) {
    if (!base || !canvas.width) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const vx = vistaZoom(est.wx, EXT, zoomIlha, 0);
    const vz = vistaZoom(est.wz, EXT, zoomIlha, 0);
    const u = W / (2 * vx.meio); // px por km (zoom entra aqui)
    const px = (wx, wz) => [(wx - (vx.centro - vx.meio)) * u,
      (wz - (vz.centro - vz.meio)) * u];
    if (ehGrande) vistaGrande = { vx, vz };
    ctx.imageSmoothingEnabled = true;
    const bp = BASE_PX / (2 * EXT); // px da base por km
    ctx.drawImage(base, (vx.centro - vx.meio + EXT) * bp,
      (vz.centro - vz.meio + EXT) * bp, 2 * vx.meio * bp, 2 * vz.meio * bp,
      0, 0, W, W);
    // FRONTEIRAS ativas (26/12/2026): limite andavel de cada cidade
    // bem demarcado — disco do campo + anel duplo (halo escuro sob
    // traco claro, le sobre mar/terra/serra) nos dois raios, marcos
    // radiais cruzando o anel externo e rotulo no mapa grande.
    // Solido dourado = construida (Kuralis); tracejado creme =
    // reservada. Anel interno = 1:1 cheio 10 km; externo = fim do
    // gate/andavel 34 km.
    const anelFronteira = (cx, cy, raioPx, fr, largura) => {
      const tracejado = fr.traco === 'tracejado';
      for (const [cor, extra] of [['rgba(20,12,4,.9)', 2.2], [null, 0]]) {
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, raioPx), 0, 7);
        if (tracejado) ctx.setLineDash(
          [Math.max(4, W * 0.011), Math.max(3, W * 0.008)]);
        ctx.strokeStyle = cor || (fr.construido ? '#ffd27f' : '#f3e6c4');
        ctx.lineWidth = largura + extra;
        ctx.stroke(); ctx.setLineDash([]);
      }
    };
    for (const c of o.cidades) {
      const fr = fronteiraCidade(c);
      const [cx, cy] = px(c.wx, c.wz);
      ctx.beginPath(); ctx.arc(cx, cy, fr.zeroKm * u, 0, 7);
      ctx.fillStyle = fr.construido
        ? 'rgba(255,210,127,.15)' : 'rgba(255,255,255,.08)';
      ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, fr.cheioKm * u), 0, 7);
      ctx.fillStyle = fr.construido
        ? 'rgba(255,210,127,.40)' : 'rgba(255,255,255,.18)';
      ctx.fill();
      anelFronteira(cx, cy, fr.zeroKm * u, fr, Math.max(2.5, W * 0.006));
      anelFronteira(cx, cy, fr.cheioKm * u, fr, Math.max(2.5, W * 0.006));
      // Marcos da fronteira: tracos radiais cruzando o anel externo.
      ctx.strokeStyle = fr.construido ? '#ffd27f' : '#f3e6c4';
      ctx.lineWidth = Math.max(2, W * 0.005);
      ctx.beginPath();
      for (let k = 0; k < fr.marcos; k++) {
        const a = k / fr.marcos * Math.PI * 2;
        const r0 = (fr.zeroKm - 2.2) * u, r1 = (fr.zeroKm + 2.2) * u;
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }
      ctx.stroke();
      if (ehGrande) // rotulo sobre o anel externo, lado norte da cidade
        rotulo(ctx, fr.rotulo, cx, cy - fr.zeroKm * u - W * 0.02,
          W, true, 'center');
    }
    if (ehGrande) { // legenda das fronteiras, canto inferior direito
      rotulo(ctx, '— construída · - - reservada · 10/34 km',
        W * 0.96, W * 0.955, W, true, 'right');
    }
    const [jx, jy] = px(est.wx, est.wz);
    const destino = est.destino || null;
    if (destino) { // linha + km ate o destino (carga ou cidade tocada)
      const [dx, dy] = px(destino.wx, destino.wz);
      ctx.strokeStyle = 'rgba(255,210,127,.95)';
      ctx.lineWidth = Math.max(1.5, W * 0.004);
      ctx.setLineDash([W * 0.016, W * 0.011]);
      ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(dx, dy); ctx.stroke();
      ctx.setLineDash([]);
      if (ehGrande || !dedo()) {
        const km = Math.round(Math.hypot(destino.wx - est.wx, destino.wz - est.wz));
        ctx.font = 'bold ' + Math.max(10, W * 0.032) + 'px Georgia,serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
        const txt = km + ' km';
        ctx.strokeText(txt, (jx + dx) / 2, (jy + dy) / 2);
        ctx.fillStyle = '#ffd27f';
        ctx.fillText(txt, (jx + dx) / 2, (jy + dy) / 2);
      }
    }
    for (const c of o.cidades) {
      const [cx, cy] = px(c.wx, c.wz);
      const ehDestino = destino && destino.nome === c.nome;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.5, W * (ehGrande ? 0.009 : 0.014)), 0, 7);
      ctx.fillStyle = ehDestino ? '#ffd27f' : '#f3e6c4';
      ctx.fill();
      ctx.lineWidth = Math.max(1, W * 0.003);
      ctx.strokeStyle = '#5a3d14'; ctx.stroke();
      if (ehDestino) {
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(5, W * 0.018), 0, 7);
        ctx.strokeStyle = '#ffd27f'; ctx.stroke();
      }
      if (ehGrande || !dedo()) { // nome (+ km no grande); icone nao rotula
        const [lado, abaixo] = ROTULO[c.nome] || [1, 0];
        const km = Math.round(Math.hypot(c.wx - est.wx, c.wz - est.wz));
        const txt = ehGrande ? c.nome + ' · ' + km + ' km' : c.nome;
        ctx.font = 'bold ' + (ehGrande ? Math.max(12, W * 0.034)
          : Math.max(7.5, W * 0.042)) + 'px Georgia,serif';
        ctx.textAlign = lado > 0 ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
        const tx = cx + lado * W * 0.016, ty = cy + abaixo * W * 0.02;
        ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = ehDestino ? '#ffd27f' : '#f3e6c4';
        ctx.fillText(txt, tx, ty);
        if (ehGrande && POI_CIDADE[c.nome])
          rotulo(ctx, POI_CIDADE[c.nome], tx, ty + W * 0.034, W, true,
            lado > 0 ? 'left' : 'right');
      }
    }
    // Referencias 2D: graticula de 100 km, marcos nomeados, escala
    // e moldura — sem isto o mapa e mancha sem borda (defeito 26/12).
    ctx.strokeStyle = 'rgba(243,230,196,.18)';
    ctx.lineWidth = Math.max(1, W * 0.0015);
    ctx.beginPath();
    for (let km = -500; km <= 500; km += 100) {
      const [gx2] = px(km, 0); ctx.moveTo(gx2, 0); ctx.lineTo(gx2, W);
      const [, gy2] = px(0, km); ctx.moveTo(0, gy2); ctx.lineTo(W, gy2);
    }
    ctx.stroke();
    if (ehGrande) { // minimapa 180px: marcos encavalavam (print Alto)
      const marco = (txt, wx, wz, cor) => {
        const [mx, my] = px(wx, wz);
        ctx.font = 'italic bold ' + (ehGrande ? Math.max(11, W * 0.028)
          : Math.max(8, W * 0.045)) + 'px Georgia,serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.8)';
        ctx.strokeText(txt, mx, my);
        ctx.fillStyle = cor; ctx.fillText(txt, mx, my);
      };
      marco('Monte Kura', -180, 235, '#ffffff');
      marco('Rio Talavai', 60, -95, '#bfe3ff');
      marco('OCEANO', -430, -430, 'rgba(210,235,255,.9)');
      marco('OCEANO', 430, 430, 'rgba(210,235,255,.9)');
    }
    if (ehGrande || !dedo()) {
      // Escala 100 km, canto inferior esquerdo.
      const escKm = [100, 50, 20, 10].find(k => k * u < W * 0.38) || 10;
      const esc = escKm * u, ex = W * 0.04, ey = W * 0.955;
      ctx.fillStyle = '#f3e6c4'; ctx.fillRect(ex, ey, esc / 2, Math.max(3, W * 0.008));
      ctx.fillStyle = '#5a3d14'; ctx.fillRect(ex + esc / 2, ey, esc / 2, Math.max(3, W * 0.008));
      ctx.strokeStyle = '#f3e6c4'; ctx.lineWidth = 1;
      ctx.strokeRect(ex, ey, esc, Math.max(3, W * 0.008));
      rotulo(ctx, escKm + ' km', ex + esc / 2, ey - W * 0.026, W, ehGrande, 'center');
    }
    ctx.strokeStyle = 'rgba(90,61,20,.9)';
    ctx.lineWidth = Math.max(2, W * 0.006);
    ctx.strokeRect(0, 0, W, W); // moldura/borda do mapa
    desenharSeta(ctx, jx, jy, est.rumo,
      Math.max(6, W * (ehGrande ? 0.026 : 0.05)), W);
    // Norte fixo.
    ctx.font = 'bold ' + Math.max(10, W * 0.04) + 'px Georgia,serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
    ctx.strokeText('N', W * 0.965, W * 0.012);
    ctx.fillStyle = '#f3e6c4'; ctx.fillText('N', W * 0.965, W * 0.012);
  }

  // Planta local de Kuralis: limite 3x3 em destaque, fora esmaecido.
  function desenharLocal(canvas, ehGrande, est) {
    if (!canvas.width) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, loc = est.local;
    const limite = limiteLocal(loc.celula, loc.celulaM);
    const MARGEM = 0.08;
    const ladoTotal = limite.ladoM * (1 + 2 * MARGEM);
    const vx = vistaZoom(loc.x, ladoTotal / 2, zoomLocal,
      (limite.x0 + limite.x1) / 2);
    const vz = vistaZoom(loc.z, ladoTotal / 2, zoomLocal,
      (limite.z0 + limite.z1) / 2);
    const px = (x, z) => [(x - (vx.centro - vx.meio)) / (2 * vx.meio) * W,
      (z - (vz.centro - vz.meio)) / (2 * vz.meio) * W];
    const u = W / (2 * vx.meio); // px por metro (zoom entra aqui)
    const rotulos = ehGrande || !dedo(); // icone 48px: so formas+seta
    // Fora da area carregada: fundo escuro (nao e 1:1 detalhado aqui).
    ctx.fillStyle = '#16241c'; ctx.fillRect(0, 0, W, W);
    const [bx0, by0] = px(limite.x0, limite.z0);
    const [bx1, by1] = px(limite.x1, limite.z1);
    ctx.fillStyle = loc.favo ? '#14405c' : '#3d5c33'; // mar x varzea
    ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    const [ax0, ay0] = px(-256, -256), [ax1, ay1] = px(256, 256);
    let avx = px(0, 0)[0];
    if (loc.favo) {
      ctx.save();
      ctx.beginPath(); ctx.rect(bx0, by0, bx1 - bx0, by1 - by0); ctx.clip();
      // Folha da ilha (superelipse aproximada) sobre o mar.
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = i / 72 * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const rx = 620 * Math.sign(ca) * Math.pow(Math.abs(ca), 0.77);
        const rz = 430 * Math.sign(sa) * Math.pow(Math.abs(sa), 0.77);
        const [fx, fy] = px(rx, rz);
        if (i === 0) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
      }
      ctx.closePath();
      ctx.fillStyle = '#3d5c33'; ctx.fill();
      ctx.strokeStyle = 'rgba(217,201,163,.8)';
      ctx.lineWidth = Math.max(1, 3 * u); ctx.stroke();
      // Rio central + vasos.
      ctx.strokeStyle = 'rgba(64,170,190,.95)';
      ctx.lineWidth = Math.max(1.5, 13 * u);
      ctx.beginPath();
      for (let x = -620; x <= 620; x += 20) {
        const z = 170 + 45 * Math.sin(x / 210) + 20 * Math.sin(x / 73);
        const [rx2, ry2] = px(x, z);
        if (x === -620) ctx.moveTo(rx2, ry2); else ctx.lineTo(rx2, ry2);
      }
      ctx.stroke();
      ctx.lineWidth = Math.max(1, 6 * u);
      ctx.beginPath();
      for (const [x0, z0, x1, z1] of [[-540, -300, -150, 120],
          [540, -280, 190, 210], [-500, 320, -240, 140],
          [500, 320, 240, 215]]) {
        const [vx0, vy0] = px(x0, z0), [vx1, vy1] = px(x1, z1);
        ctx.moveTo(vx0, vy0); ctx.lineTo(vx1, vy1);
      }
      ctx.stroke();
      // Hexagonos do favo (ruas = bordas), so na area urbana.
      ctx.strokeStyle = 'rgba(196,178,140,.8)';
      ctx.lineWidth = Math.max(1, 4 * u);
      ctx.beginPath();
      for (let q = -7; q <= 7; q++) for (let r = -7; r <= 7; r++) {
        const c = centroHexMapa(q, r);
        if (Math.hypot(c.x, c.z) > 400) continue;
        verticesHexMapa(c.x, c.z, FAVO_R).forEach(([hx, hz], k) => {
          const [hpx, hpy] = px(hx, hz);
          if (k === 0) ctx.moveTo(hpx, hpy); else ctx.lineTo(hpx, hpy);
        });
        ctx.closePath();
      }
      ctx.stroke();
      // Rota de entrada em Y.
      ctx.strokeStyle = '#e3d3a8';
      ctx.lineWidth = Math.max(1.5, 10 * u);
      for (const rota of [ROTA_FAVO_MAPA, ROTA_FAVO_MAPA_W]) {
        ctx.beginPath();
        rota.forEach(([rx3, rz3], k) => {
          const [rpx, rpy] = px(rx3, rz3);
          if (k === 0) ctx.moveTo(rpx, rpy); else ctx.lineTo(rpx, rpy);
        });
        ctx.stroke();
      }
      ctx.restore();
    } else {
    // Talhoes fora da autoral: xadrez de 64 m (mesma grade do chao).
    ctx.save();
    ctx.beginPath(); ctx.rect(bx0, by0, bx1 - bx0, by1 - by0); ctx.clip();
    for (let gx = Math.floor(limite.x0 / 64); gx * 64 < limite.x1; gx++)
      for (let gz = Math.floor(limite.z0 / 64); gz * 64 < limite.z1; gz++) {
        if (Math.max(Math.abs(gx * 64 + 32), Math.abs(gz * 64 + 32)) < 192)
          continue; // miolo autoral nao e talhao
        if ((gx + gz) % 2) continue;
        const [tx, ty] = px(gx * 64, gz * 64);
        ctx.fillStyle = 'rgba(122,110,52,.35)';
        ctx.fillRect(tx, ty, 64 * u, 64 * u);
      }
    // Canais dos talhoes (linhas 16 mod 32), so fora do miolo autoral:
    // desenha cheio e o miolo e repintado por cima logo abaixo.
    ctx.strokeStyle = 'rgba(64,170,190,.85)';
    ctx.lineWidth = Math.max(1, 2.4 * u);
    ctx.beginPath();
    for (let v = Math.ceil((limite.x0 - 16) / 32) * 32 + 16; v < limite.x1; v += 32) {
      const [lx] = px(v, 0); ctx.moveTo(lx, by0); ctx.lineTo(lx, by1);
      const [, ly] = px(0, v); ctx.moveTo(bx0, ly); ctx.lineTo(bx1, ly);
    }
    ctx.stroke();
    // Miolo autoral (celula 0,0): solo urbano + patios.
    ctx.fillStyle = '#4a6b3a'; ctx.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0);
    ctx.fillStyle = 'rgba(148,128,97,.8)'; // patio SE + NW
    let [qx, qy] = px(68, 68); ctx.fillRect(qx, qy, 96 * u, 96 * u);
    [qx, qy] = px(-164, -132); ctx.fillRect(qx, qy, 96 * u, 80 * u);
    ctx.fillStyle = 'rgba(52,96,44,.8)'; // pomar SW
    [qx, qy] = px(-124, 68); ctx.fillRect(qx, qy, 56 * u, 56 * u);
    // Ruas de 64 em 64 + avenidas em cruz na praca.
    ctx.strokeStyle = 'rgba(196,178,140,.75)';
    ctx.lineWidth = Math.max(1, 5 * u);
    ctx.beginPath();
    for (let v = Math.ceil(limite.x0 / 64) * 64; v < limite.x1; v += 64) {
      const [lx] = px(v, 0); ctx.moveTo(lx, by0); ctx.lineTo(lx, by1);
      const [, ly] = px(0, v); ctx.moveTo(bx0, ly); ctx.lineTo(bx1, ly);
    }
    ctx.stroke();
    ctx.strokeStyle = '#e3d3a8'; ctx.lineWidth = Math.max(1.5, 11 * u);
    ctx.beginPath();
    ctx.moveTo(avx, by0); ctx.lineTo(avx, by1);
    let [, avy] = px(0, 0); ctx.moveTo(bx0, avy); ctx.lineTo(bx1, avy);
    ctx.stroke();
    ctx.restore();
    }
    // Celulas de 512 m (grade do streaming) + autoral tracejada.
    ctx.strokeStyle = 'rgba(243,230,196,.35)';
    ctx.lineWidth = Math.max(1, W * 0.002);
    ctx.beginPath();
    for (let i = 1; i < 3; i++) {
      const vx = bx0 + (bx1 - bx0) * i / 3, vy = by0 + (by1 - by0) * i / 3;
      ctx.moveTo(vx, by0); ctx.lineTo(vx, by1);
      ctx.moveTo(bx0, vy); ctx.lineTo(bx1, vy);
    }
    ctx.stroke();
    ctx.setLineDash([W * 0.014, W * 0.01]);
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.strokeRect(ax0, ay0, ax1 - ax0, ay1 - ay0);
    ctx.setLineDash([]);
    // Praca (hexagonal no favo, r=32 no grande) + galpao + silos.
    const [pcx, pcy] = px(0, 0);
    ctx.beginPath();
    if (loc.favo) {
      verticesHexMapa(0, 0, FAVO_R).forEach(([hx, hz], k) => {
        const [hpx, hpy] = px(hx, hz);
        if (k === 0) ctx.moveTo(hpx, hpy); else ctx.lineTo(hpx, hpy);
      });
      ctx.closePath();
    } else ctx.arc(pcx, pcy, Math.max(3, LOCAL.pracaRaioM * u), 0, 7);
    ctx.fillStyle = '#d9c9a3'; ctx.fill();
    ctx.lineWidth = Math.max(1, W * 0.003); ctx.strokeStyle = '#5a3d14';
    ctx.stroke();
    const galpaoMapa = loc.favo ? { x: 98.7, z: 57 } : LOCAL.galpao;
    const [ggx, ggy] = px(galpaoMapa.x, galpaoMapa.z);
    ctx.fillStyle = '#b8b0a0';
    ctx.fillRect(ggx - 13 * u, ggy - 6.5 * u, 26 * u, 13 * u);
    ctx.strokeRect(ggx - 13 * u, ggy - 6.5 * u, 26 * u, 13 * u);
    for (const [sx, sz] of (loc.favo
        ? [[131.6, 114], [65.8, 114], [-131.6, -114]]
        : [[146, 80], [146, 100], [146, 120]])) {
      const [dx2, dy2] = px(sx, sz);
      ctx.beginPath(); ctx.arc(dx2, dy2, Math.max(2, 5 * u), 0, 7);
      ctx.fillStyle = '#cfd4d6'; ctx.fill(); ctx.stroke();
    }
    if (rotulos) {
      rotulo(ctx, '★ Praça', pcx + 36 * u, pcy - 10 * u, W, ehGrande);
      if (ehGrande) {
        rotulo(ctx, '◎ tanque', pcx + 36 * u, pcy + 14 * u, W, ehGrande);
        rotulo(ctx, '▦ Armazém', ggx + 16 * u, ggy, W, ehGrande);
      }
      if (ehGrande) {
        const [pomx, pomy] = loc.favo ? px(-98.7, 57) : px(-96, 96);
        rotulo(ctx, '♣ pomar', pomx, pomy, W, true, 'center');
        const [silx, sily] = loc.favo ? px(131.6, 114) : px(146, 100);
        rotulo(ctx, 'silos', silx + 10 * u, sily, W, true);
      }
      if (ehGrande) {
        rotulo(ctx, loc.favo ? 'rota Y' : 'avenida',
          avx + 9 * u, by0 + (by1 - by0) * 0.18, W, true);
        const [cnx, cny] = loc.favo ? px(-300, 150)
          : px(limite.x0 + 16, limite.z1 - 90);
        rotulo(ctx, loc.favo ? 'rio' : 'canal', cnx + 6 * u, cny, W, true);
        rotulo(ctx, loc.favo ? 'favo hexagonal R 38 m'
          : 'célula autoral 512 m', ax0 + 6, ay1 - W * 0.02, W, true);
      }
    }
    // LIMITE andavel: fora hachurado (nao anda em 1:1 ali), moldura
    // grossa dourada + cantos reforcados.
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, W);
    ctx.rect(bx0, by0, bx1 - bx0, by1 - by0); ctx.clip('evenodd');
    ctx.strokeStyle = 'rgba(255,210,127,.28)';
    ctx.lineWidth = Math.max(1, W * 0.003);
    ctx.beginPath();
    for (let d = -W; d < W; d += Math.max(10, W * 0.035)) {
      ctx.moveTo(d, 0); ctx.lineTo(d + W, W);
    }
    ctx.stroke(); ctx.restore();
    ctx.strokeStyle = '#ffd27f';
    ctx.lineWidth = Math.max(3, W * 0.011);
    ctx.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    ctx.lineWidth = Math.max(5, W * 0.018);
    const canto = Math.max(14, W * 0.06);
    ctx.beginPath();
    for (const [cx2, cy2, sx, sy] of [[bx0, by0, 1, 1], [bx1, by0, -1, 1],
        [bx0, by1, 1, -1], [bx1, by1, -1, -1]]) {
      ctx.moveTo(cx2 + sx * canto, cy2); ctx.lineTo(cx2, cy2);
      ctx.lineTo(cx2, cy2 + sy * canto);
    }
    ctx.stroke();
    // Fronteira dupla + marcos nos lados (mesma leitura da ilha):
    // linha interna fina e tracos cruzando a moldura de 128 em 128 m.
    ctx.strokeStyle = 'rgba(20,12,4,.85)';
    ctx.lineWidth = Math.max(1.5, W * 0.004);
    const recuo = Math.max(4, W * 0.012);
    ctx.strokeRect(bx0 + recuo, by0 + recuo,
      bx1 - bx0 - 2 * recuo, by1 - by0 - 2 * recuo);
    ctx.strokeStyle = '#ffd27f';
    ctx.lineWidth = Math.max(2, W * 0.005);
    ctx.beginPath();
    for (let v = Math.ceil(limite.x0 / 128) * 128; v <= limite.x1; v += 128) {
      const [mx] = px(v, 0), t = Math.max(5, W * 0.016);
      ctx.moveTo(mx, by0 - t); ctx.lineTo(mx, by0 + t);
      ctx.moveTo(mx, by1 - t); ctx.lineTo(mx, by1 + t);
      const [, my] = px(0, v);
      ctx.moveTo(bx0 - t, my); ctx.lineTo(bx0 + t, my);
      ctx.moveTo(bx1 - t, my); ctx.lineTo(bx1 + t, my);
    }
    ctx.stroke();
    if (rotulos && ehGrande) // pequena: moldura dourada ja diz
      rotulo(ctx, 'FRONTEIRA do 1:1 carregado · 3×3 · 1.536 m',
        W / 2, Math.max(W * 0.028, by0 - W * 0.022), W, ehGrande, 'center');
    // Jogador: halo + seta com rumo.
    const [jx, jy] = px(loc.x, loc.z);
    ctx.beginPath();
    ctx.arc(jx, jy, Math.max(5, W * (ehGrande ? 0.02 : 0.045)), 0, 7);
    ctx.fillStyle = 'rgba(255,210,127,.35)'; ctx.fill();
    desenharSeta(ctx, jx, jy, est.rumo,
      Math.max(7, W * (ehGrande ? 0.028 : 0.075)), W);
    // Norte fixo + escala 256 m (meia celula).
    ctx.font = 'bold ' + Math.max(10, W * 0.04) + 'px Georgia,serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
    ctx.strokeText('N', W * 0.965, W * 0.012);
    ctx.fillStyle = '#f3e6c4'; ctx.fillText('N', W * 0.965, W * 0.012);
    if (rotulos) {
      const escM = [256, 128, 64, 32].find(k => k * u < W * 0.38) || 32;
      const esc = escM * u, ex = W * 0.04, ey = W * 0.955;
      ctx.strokeStyle = '#f3e6c4'; ctx.lineWidth = Math.max(2, W * 0.005);
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + esc, ey); ctx.stroke();
      rotulo(ctx, escM + ' m', ex + esc / 2, ey - W * 0.028, W, ehGrande, 'center');
      // Leitura: onde esta e ate onde o 1:1 aguenta.
      const lei = leituraLocal(loc.x, loc.z, loc.raioCheioM, loc.raioZeroM);
      const borda = Math.round(distanciaBordaLocal(loc.x, loc.z, limite));
      const fmt = m => m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km'
        : Math.round(m) + ' m';
      const linha1 = ehGrande
        ? 'Kuralis 1:1 · praça a ' + fmt(lei.distPracaM) +
          ' · borda carregada a ' + fmt(Math.max(0, borda))
        : 'praça a ' + fmt(lei.distPracaM);
      const linha2 = lei.dentroCheio
        ? '1:1 cheio por mais ' + fmt(lei.restaCheioM) + ' (até 10 km da praça)'
        : 'saindo do 1:1: desfaz até 34 km da praça';
      rotulo(ctx, linha1, W * 0.04, W * (ehGrande ? 0.045 : 0.055), W, ehGrande);
      if (ehGrande) rotulo(ctx, linha2, W * 0.04, W * 0.085, W, true);
    }
  }

  function desenhar(canvas, ehGrande) {
    if (!canvas.width) return;
    const est = o.estado();
    if (!base && est.local) { desenharLocal(canvas, ehGrande, est); return; }
    if (modoMapa(!!est.local, ehGrande, modoGrande) === 'local')
      desenharLocal(canvas, ehGrande, est);
    else desenharIlha(canvas, ehGrande, est);
  }

  function dimensionar() {
    if (!mini) return;
    const cel = dedo(), tamanho = cel ? 48 : 180;
    const hud = document.getElementById('hud');
    const hudR = hud ? hud.getBoundingClientRect()
      : { left: 14, top: 14, right: 200, bottom: 100 };
    const bloqueios = ['qualidade', 'sites', 'joystick', 'avatar', 'acao',
      'flash', 'som', 'hora', 'up', 'down', 'bussola', 'jogoHud']
      .map(id => document.getElementById(id))
      .filter(e => e && e.getBoundingClientRect().width > 0)
      .map(e => e.getBoundingClientRect());
    const pos = posicaoMini(hudR, tamanho, innerWidth, innerHeight, bloqueios);
    const chavePos = pos.left + ',' + pos.top + ',' + tamanho;
    if (chavePos !== dimensionar._chave) { // sem escrita de estilo a 5 Hz
      dimensionar._chave = chavePos;
      mini.style.left = pos.left + 'px'; mini.style.top = pos.top + 'px';
      mini.style.width = mini.style.height = tamanho + 'px';
      if (mount._zoomMini) {
        mount._zoomMini.style.left = (pos.left + tamanho + 6) + 'px';
        mount._zoomMini.style.top = pos.top + 'px';
      }
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const pxMini = Math.round(tamanho * dpr);
    if (mini.width !== pxMini) mini.width = mini.height = pxMini;
    if (aberto && grande) {
      const lado = grande.clientWidth;
      const pxGrande = Math.round(lado * dpr);
      if (lado && grande.width !== pxGrande)
        grande.width = grande.height = pxGrande;
    }
  }

  // Botao/dica do mapa grande acompanham o modo (local x ilha).
  function atualizarModoUI() {
    if (!botaoModo) return;
    const temLocal = !!(o && o.estado().local);
    botaoModo.style.display = temLocal && !o.ilhaPequena ? 'block' : 'none';
    botaoModo.textContent = modoGrande === 'local'
      ? 'Ver ilha · destino' : 'Ver Kuralis 1:1';
    if (dicaEl) dicaEl.textContent = temLocal && modoGrande === 'local'
      ? 'FRONTEIRA dourada = área 1:1 carregada (3×3 · 1.536 m), ela acompanha você · 1:1 cheio até 10 km da praça'
      : 'Fronteiras: sólida dourada = construída · tracejada = reservada · toque numa cidade p/ destino';
  }

  function abrir(v) {
    if (!montado || aberto === v) return;
    aberto = v;
    fundo.style.display = v ? 'flex' : 'none';
    o.pausar(v && dedo()); // so no celular o mundo para
    if (v) {
      // Dentro do recorte abre na planta local; fora, na ilha.
      modoGrande = o.estado().local ? 'local' : 'ilha';
      atualizarModoUI(); dimensionar(); desenhar(grande, true);
    }
  }

  function mount(opts) {
    if (montado || typeof document === 'undefined') return;
    o = opts;
    if (!o.ilhaPequena) gerarBase(); // boot leve: sem base do pais
    const css = document.createElement('style');
    css.textContent =
      '#minimapa{position:fixed;z-index:9;border-radius:10px;cursor:pointer;' +
      'border:1px solid var(--latao);box-shadow:0 0 0 3px var(--mar),' +
      '0 0 0 4px var(--latao2),0 6px 18px rgba(0,0,0,.35);touch-action:none}' +
      '#mapaFundo{display:none;position:fixed;inset:0;z-index:30;' +
      'background:rgba(3,8,14,.85);align-items:center;justify-content:center;' +
      'touch-action:none}' +
      '#mapao{width:min(96vw,82dvh);height:min(96vw,82dvh);border-radius:12px;' +
      'border:1px solid var(--latao);box-shadow:0 0 0 3px var(--mar),' +
      '0 0 0 4px var(--latao2),0 10px 30px rgba(0,0,0,.5);touch-action:none}' +
      '#mapaX{position:absolute;top:calc(14px + env(safe-area-inset-top));' +
      'right:calc(14px + env(safe-area-inset-right));width:56px;height:56px;' +
      'border-radius:50%;border:2px solid var(--latao);background:var(--mar);' +
      'color:var(--latao);font:bold 26px Georgia,serif;cursor:pointer;' +
      'touch-action:none}' +
      '#mapaModo{position:absolute;top:calc(14px + env(safe-area-inset-top));' +
      'left:calc(14px + env(safe-area-inset-left));min-height:48px;' +
      'padding:10px 16px;border-radius:24px;border:2px solid var(--latao);' +
      'background:var(--mar);color:var(--latao);' +
      'font:bold 15px Georgia,serif;cursor:pointer;touch-action:none}' +
      '#mapaDica{position:absolute;left:50%;transform:translateX(-50%);' +
      'bottom:calc(12px + env(safe-area-inset-bottom));color:var(--pergaminho);' +
      'font:13px Georgia,serif;text-align:center;pointer-events:none;' +
      'text-shadow:0 1px 3px #000}' +
      // sem-hud esconde o icone/minimapa; o mapa aberto fica (fechar
      // sempre alcancavel — pausado sem saida seria armadilha).
      'body.sem-hud #minimapa{display:none!important}' +
      '.mapaZoom{position:fixed;z-index:31;display:flex;flex-direction:column;gap:6px}' +
      '.mapaZoom button{width:44px;height:44px;border-radius:50%;' +
      'border:2px solid var(--latao);background:var(--mar);color:var(--latao);' +
      'font:bold 24px Georgia,serif;cursor:pointer;touch-action:none}' +
      '#mapaZoomMini{z-index:10}.mapaZoomMini button{width:30px;height:30px;font-size:18px}' +
      'body.sem-hud #mapaZoomMini{display:none!important}';
    document.head.appendChild(css);
    mini = document.createElement('canvas');
    mini.id = 'minimapa';
    mini.setAttribute('role', 'button');
    mini.setAttribute('aria-label', 'Abrir mapa de Talaroa');
    mini.title = 'Mapa (V)';
    fundo = document.createElement('div');
    fundo.id = 'mapaFundo';
    grande = document.createElement('canvas');
    grande.id = 'mapao';
    grande.setAttribute('aria-label', 'Mapa de Talaroa: toque numa cidade para virar destino');
    const x = document.createElement('button');
    x.id = 'mapaX'; x.type = 'button'; x.textContent = '✕';
    x.setAttribute('aria-label', 'Fechar mapa');
    const dica = document.createElement('div');
    dica.id = 'mapaDica'; dicaEl = dica;
    dica.textContent = 'Toque numa cidade: vira destino e a bússola aponta · toque de novo limpa';
    botaoModo = document.createElement('button');
    botaoModo.id = 'mapaModo'; botaoModo.type = 'button';
    botaoModo.style.display = 'none';
    botaoModo.setAttribute('aria-label', 'Alternar mapa local de Kuralis e mapa da ilha');
    const fazerZoom = (id, classe) => {
      const caixa = document.createElement('div');
      caixa.id = id; caixa.className = 'mapaZoom ' + classe;
      for (const [txt, dir, rot] of [['+', 1, 'Aproximar mapa'],
          ['−', -1, 'Afastar mapa']]) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = txt;
        b.setAttribute('aria-label', rot);
        b.addEventListener('click', e => {
          e.stopPropagation(); e.preventDefault();
          const local = modoMapa(!!o.estado().local, aberto, modoGrande) === 'local';
          if (local) zoomLocal = proximoZoom(zoomLocal, dir);
          else zoomIlha = proximoZoom(zoomIlha, dir);
          desenhar(mini, false);
          if (aberto) desenhar(grande, true);
        });
        caixa.appendChild(b);
      }
      return caixa;
    };
    const zoomMini = fazerZoom('mapaZoomMini', 'mapaZoomMini');
    const zoomGrande = fazerZoom('mapaZoomGrande', '');
    zoomGrande.style.right = 'calc(14px + env(safe-area-inset-right))';
    zoomGrande.style.bottom = 'calc(64px + env(safe-area-inset-bottom))';
    fundo.append(grande, x, botaoModo, dica, zoomGrande);
    document.body.append(mini, fundo, zoomMini);
    mount._zoomMini = zoomMini;
    // Toque nao vaza pro jogo: handlers proprios com stopPropagation
    // nos dois canvas (pointerdown/up/move + wheel), toque = pointerup
    // com dedo quase parado (arrasto nao dispara).
    const ligarToque = (canvas, aoTocar) => {
      let tx = null, ty = null;
      for (const ev of ['pointerdown', 'pointermove', 'wheel'])
        canvas.addEventListener(ev, e => {
          e.stopPropagation(); e.preventDefault();
          if (ev === 'pointerdown') { tx = e.clientX; ty = e.clientY; }
        }, { passive: false });
      canvas.addEventListener('pointerup', e => {
        e.stopPropagation(); e.preventDefault();
        const parado = tx !== null &&
          Math.hypot(e.clientX - tx, e.clientY - ty) <= 12;
        tx = ty = null;
        if (parado) aoTocar(e);
      });
      canvas.addEventListener('pointercancel', e => {
        e.stopPropagation(); tx = ty = null;
      });
    };
    ligarToque(mini, () => abrir(true));
    ligarToque(grande, e => {
      if (modoMapa(!!o.estado().local, true, modoGrande) === 'local')
        return; // planta local nao escolhe cidade; ilha sim (botao)
      const r = grande.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const fy = (e.clientY - r.top) / r.height;
      // Raio de toque ~30px de tela, em fracao do mapa.
      const v = vistaGrande;
      const wxT = v ? v.vx.centro - v.vx.meio + fx * 2 * v.vx.meio
        : fx * 2 * EXT - EXT;
      const wzT = v ? v.vz.centro - v.vz.meio + fy * 2 * v.vz.meio
        : fy * 2 * EXT - EXT;
      const fT = mundoParaFracao(wxT, wzT);
      const cidade = cidadePerto(o.cidades, fT.fx, fT.fy,
        30 / r.width / zoomIlha);
      if (!cidade) return;
      const atual = o.estado().destino;
      const limpar = atual && atual.nome === cidade.nome && atual.escolhido;
      o.aoEscolher(limpar ? null : cidade);
      desenhar(grande, true);
    });
    for (const ev of ['pointerdown', 'pointerup', 'pointermove', 'wheel'])
      fundo.addEventListener(ev, e => {
        e.stopPropagation();
        if (ev === 'pointerdown' && e.target === fundo) abrir(false);
      }, { passive: false });
    x.addEventListener('click', e => { e.stopPropagation(); abrir(false); });
    botaoModo.addEventListener('click', e => {
      e.stopPropagation();
      modoGrande = modoGrande === 'local' ? 'ilha' : 'local';
      atualizarModoUI(); desenhar(grande, true);
    });
    addEventListener('resize', () => { dimensionar(); desenhar(mini, false); });
    montado = true;
    dimensionar();
    desenhar(mini, false);
  }

  function tick(nowMs) {
    if (!montado) return;
    if (typeof nowMs === 'number' && nowMs - ultimo < TICK_MS) return;
    ultimo = typeof nowMs === 'number' ? nowMs : Date.now();
    dimensionar(); // HUD muda de altura com o objetivo; reposiciona
    desenhar(mini, false);
    if (aberto) { atualizarModoUI(); desenhar(grande, true); }
  }

  return { mount, tick, abrir, alternar: () => abrir(!aberto),
    fechar: () => abrir(false), estaAberto: () => aberto,
    _puro: { EXT, mundoParaFracao, fracaoParaMundo, cidadePerto,
      sombraRelevo, corPixel, corAltitudeMapa, areaCruzada, posicaoMini,
      LOCAL, limiteLocal, localParaFracao, distanciaBordaLocal,
      leituraLocal, modoMapa, campoEntravel, fronteiraCidade,
      proximoZoom, vistaZoom, POI_CIDADE, FAVO_R, centroHexMapa,
      verticesHexMapa, ROTA_FAVO_MAPA } };
})();
