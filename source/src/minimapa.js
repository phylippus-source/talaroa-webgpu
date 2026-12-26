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
    Math.max(0.55, Math.min(1.35, 1 - (gx + gz) * 0.006));
  // Cor do pixel do mapa-base: cor do terreno (bioma/rio/oceano) com
  // sombra de relevo em terra, rio reforcado (linha fina some em
  // 3,25 km/px sem reforco) e costa escurecida na transicao alt<0.
  function corPixel(amostra, corBase, gx, gz, vizinhoTerra) {
    let [r, g, b] = corBase;
    if (amostra.alt >= 0) {
      const s = sombraRelevo(gx, gz);
      r *= s; g *= s; b *= s;
      if (amostra.river > 0.35) { r = 0.10; g = 0.34; b = 0.68; }
      else if (amostra.river > 0.18) {
        const k = (amostra.river - 0.18) / 0.17 * 0.7;
        r += (0.10 - r) * k; g += (0.34 - g) * k; b += (0.68 - b) * k;
      }
      if (amostra.alt > 2400) { // rocha/neve das serras altas
        const k = Math.min(1, (amostra.alt - 2400) / 1600);
        r += (0.92 - r) * k; g += (0.93 - g) * k; b += (0.95 - b) * k;
      }
    } else if (vizinhoTerra) { r *= 0.55; g *= 0.62; b *= 0.66; } // costa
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

  let o = null, base = null, mini = null, grande = null, fundo = null;
  let aberto = false, ultimo = 0, montado = false;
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
      const [r, g, b] = corPixel(a,
        corEm((x + 0.5) / BASE_PX, (y + 0.5) / BASE_PX), gx, gz, vizinhoTerra);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Rotulo de cada cidade: lado do texto p/ nao cobrir a vizinha.
  const ROTULO = { Mandlav: [1, 0], Suralis: [-1, 1], Vantapo: [-1, 0],
    Vespera: [1, 0], Kuralis: [1, 1], Centralis: [1, 0] };

  function desenhar(canvas, ehGrande) {
    if (!base || !canvas.width) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, u = W / (2 * EXT); // px por km
    const px = (wx, wz) => [(wx + EXT) * u, (wz + EXT) * u];
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(base, 0, 0, W, W);
    const est = o.estado();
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
          : Math.max(8.5, W * 0.052)) + 'px Georgia,serif';
        ctx.textAlign = lado > 0 ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
        const tx = cx + lado * W * 0.016, ty = cy + abaixo * W * 0.02;
        ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = ehDestino ? '#ffd27f' : '#f3e6c4';
        ctx.fillText(txt, tx, ty);
      }
    }
    // Seta do jogador com direcao (rumo: atan2(dx,-dz), norte = -wz).
    const ang = Math.atan2(-Math.cos(est.rumo), Math.sin(est.rumo));
    const t = Math.max(6, W * (ehGrande ? 0.026 : 0.05));
    ctx.save(); ctx.translate(jx, jy); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(t, 0); ctx.lineTo(-t * 0.75, t * 0.55);
    ctx.lineTo(-t * 0.4, 0); ctx.lineTo(-t * 0.75, -t * 0.55);
    ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = Math.max(1, W * 0.003);
    ctx.strokeStyle = '#5a3d14'; ctx.stroke();
    ctx.restore();
    // Norte fixo.
    ctx.font = 'bold ' + Math.max(10, W * 0.04) + 'px Georgia,serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(3,16,24,.85)';
    ctx.strokeText('N', W / 2, W * 0.012);
    ctx.fillStyle = '#f3e6c4'; ctx.fillText('N', W / 2, W * 0.012);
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

  function abrir(v) {
    if (!montado || aberto === v) return;
    aberto = v;
    fundo.style.display = v ? 'flex' : 'none';
    o.pausar(v && dedo()); // so no celular o mundo para
    if (v) { dimensionar(); desenhar(grande, true); }
  }

  function mount(opts) {
    if (montado || typeof document === 'undefined') return;
    o = opts;
    gerarBase(); // 1 vez: dados do terreno ja existem (pos generateWorld)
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
      '#mapaDica{position:absolute;left:50%;transform:translateX(-50%);' +
      'bottom:calc(12px + env(safe-area-inset-bottom));color:var(--pergaminho);' +
      'font:13px Georgia,serif;text-align:center;pointer-events:none;' +
      'text-shadow:0 1px 3px #000}' +
      // sem-hud esconde o icone/minimapa; o mapa aberto fica (fechar
      // sempre alcancavel — pausado sem saida seria armadilha).
      'body.sem-hud #minimapa{display:none!important}';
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
    dica.id = 'mapaDica';
    dica.textContent = 'Toque numa cidade: vira destino e a bússola aponta · toque de novo limpa';
    fundo.append(grande, x, dica);
    document.body.append(mini, fundo);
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
      const r = grande.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const fy = (e.clientY - r.top) / r.height;
      // Raio de toque ~30px de tela, em fracao do mapa.
      const cidade = cidadePerto(o.cidades, fx, fy, 30 / r.width);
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
    if (aberto) desenhar(grande, true);
  }

  return { mount, tick, abrir, alternar: () => abrir(!aberto),
    fechar: () => abrir(false), estaAberto: () => aberto,
    _puro: { EXT, mundoParaFracao, fracaoParaMundo, cidadePerto,
      sombraRelevo, corPixel, areaCruzada, posicaoMini } };
})();
