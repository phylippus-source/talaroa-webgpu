const canvas = document.getElementById('canvas');
const hudMsg = document.getElementById('hudText');
const fpsEl = document.getElementById('fps');
const errBox = document.getElementById('error');
// GPU reiniciou/contexto perdido (acontece no G52 sob calor/memoria):
// sem isto a tela congela sem explicacao. preventDefault habilita o
// restored, que recarrega limpo (entrega/qualidade ja persistem).
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  if (errBox) {
    errBox.style.display = 'block';
    errBox.textContent = 'Contexto gráfico perdido — recarregando a ilha…';
  }
});
canvas.addEventListener('webglcontextrestored', () => location.reload());
// Ilha pequena temporaria (26/12/2026): padrao ligado, ?ilha=grande
// volta ao pais de 550.000 km2 no mesmo index.html (atlas intacto).
if (typeof modoIlhaDaUrl !== 'undefined') modoIlhaPequena = modoIlhaDaUrl(location.search);
// Estado único do jogo (Etapa 0): substitui os antigos window.__joy/__joyUp/
// __joyDown/__cameraDist/__getDist/__talarAudio e as variáveis soltas de
// câmera/entrada. Tudo que outra frente precise ler ou comandar mora aqui.
// ready=false até o initGL montar a cena: comando externo de distancia
// (pinça, teclas 0/1-8) antes disso é ignorado, como era sem __cameraDist.

// Vistas de referência TEMPORÁRIAS (22/12/2026): foco na fatia vertical
// Kuralis + várzea — 6 vistas da fatia (teclas 1-6) + Monte Kura (7) e
// vista geral (8, também tecla 0) pra curiosidade. REF_SITES (cânone, em
// world.js) fica intacto: pluma e casas leem dele. Centros derivados de
// REF_SITES, sem copiar coordenada canônica. Reverter = apagar este bloco
// e restaurar teclado/botões/ativo p/ REF_SITES (originais no ORGANIZACAO.md).
// Sem rio/foz perto de Kuralis (river=0 num raio de 50 km da vila): a
// vista 4 é praia/costa, substituta honesta. Nomes são rótulos temporários
// de referência, não topônimos canonizados.
// VISTAS_FOCO_INICIO
const VISTAS_FOCO = [
  { grupo:'kuralis', name:'Chegada do mar', role:'costa, vila e serra da fatia',
    wx: REF_SITES[4].wx + 10, wz: REF_SITES[4].wz + 14, dist:640, yaw:0.78, pitch:0.46,
    icone:'M2 16c3-3 5 3 8 0s5 3 8 0l4 0M2 21c3-3 5 3 8 0s5 3 8 0l4 0M17 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7' },
  { grupo:'kuralis', name:'Vila de Kuralis', role:'casas e mata de perto',
    wx: REF_SITES[4].wx + 10, wz: REF_SITES[4].wz + 14, dist:56, yaw:-0.78, pitch:0.34,
    icone:'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6' },
  { grupo:'kuralis', name:'Várzea alta', role:'pé da serra, luz de frente',
    wx: REF_SITES[4].wx - 11, wz: REF_SITES[4].wz - 10, dist:420, yaw:-2.36, pitch:0.55,
    icone:'M2 20l7-12 4 6 3-4 6 10z' },
  { grupo:'kuralis', name:'Praia de Kuralis', role:'ao longo da costa',
    wx: REF_SITES[4].wx + 39, wz: REF_SITES[4].wz + 79, dist:260, yaw:2.36, pitch:0.34,
    icone:'M12 3a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8M12 11v7a3 3 0 0 0 6 0' },
  { grupo:'kuralis', name:'Sobrevoo da várzea', role:'rasante ao longo da costa',
    wx: REF_SITES[4].wx + 17, wz: REF_SITES[4].wz + 9, dist:560, yaw:-0.78, pitch:0.28,
    icone:'M3 15c4-5 8-5 9-1 1-4 5-4 9 1-4-1-7 0-9 3-2-3-5-4-9-3z' },
  { grupo:'kuralis', name:'Contra a luz', role:'vila com a serra ao fundo',
    wx: REF_SITES[4].wx + 10, wz: REF_SITES[4].wz + 14, dist:210, yaw:0.78, pitch:0.12,
    icone:'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 2v3M12 19v3M2 12h3M19 12h3M4 4l2 2M18 18l2 2M20 4l-2 2M6 18l-2 2' },
  { grupo:'ilha', name:'Monte Kura', role:'vulcão e geleiras',
    wx: REF_SITES[0].wx, wz: REF_SITES[0].wz, dist:420, yaw:0.78, pitch:0.42,
    icone:'M3 20l6-11h6l6 11zM10 9l2 3 2-3M11 5c-1-1 1-2 0-3M15 5c-1-1 1-2 0-3' },
  { grupo:'ilha', name:'Vista geral', role:'a ilha inteira',
    wx: 0, wz: 0, dist:950, yaw:0.78, pitch:0.85,
    icone:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18' }
];
// Qual vista acende no HUD: centros de Kuralis se repetem/aproximam, então
// raio sozinho acenderia várias. A última acionada vence se estiver perto;
// senão a mais próxima a <15 km; longe de todas, nenhuma (-1).
function indiceVistaAtiva(cx, cz, preferida) {
  const perto = i => i >= 0 && i < VISTAS_FOCO.length &&
    Math.hypot(cx - VISTAS_FOCO[i].wx, cz - VISTAS_FOCO[i].wz) < 15;
  if (perto(preferida)) return preferida;
  let melhor = -1, melhorD = 15;
  VISTAS_FOCO.forEach((v, i) => {
    const d = Math.hypot(cx - v.wx, cz - v.wz);
    if (d < melhorD) { melhorD = d; melhor = i; }
  });
  return melhor;
}
// VISTAS_FOCO_FIM

// Câmera exploradora (22/12/2026): DIST_MIN=12 km no mapa-mundo; casa
// e arvore do mapa sao metros reais (26/12/2026) e somem nessa
// distancia — rua de verdade e o recorte 1:1, nao o mapa geral.
// Alvo na altura do terreno (targetY em S, suavizado no moveCamera):
// pitch negativo = câmera abaixo do alvo olhando pro horizonte/céu, e a
// colisão (pisoCamera) impede enterrar. Funções puras entre sentinelas
// p/ test_camera.mjs provar clamp/colisão/velocidade/near sem DOM/WebGL.
// CAMERA_PURO_INICIO
const DIST_MIN = 12, DIST_MAX = 1400;
const PITCH_MIN = -0.35, PITCH_MAX = 1.45;
const clampDist = d => clamp(isFinite(d) ? d : DIST_MAX, DIST_MIN, DIST_MAX);
const clampPitch = p => clamp(isFinite(p) ? p : 0.85, PITCH_MIN, PITCH_MAX);
// Margem sobre o relevo proporcional à distância: colado no chão, 6 Y
// (500 m) flutuaria sobre os telhados; perto basta cobrir o micro-relevo
// do patch (+-0,28 Y) e o offset dele, com folga (0,72 Y a 12). O fator
// 0,06 (não 0,15) é de propósito: margem/dist = ângulo mínimo de olhar
// pra baixo no plano — 0,15 travaria a vista a ~8,5° pra baixo e o pitch
// de horizonte nunca apareceria; 0,06 deixa ~3,4°. Longe, 6 de sempre.
const margemPiso = dist => clamp(clampDist(dist) * 0.06, 0.08, CAM_MARGIN_Y);
// Piso da câmera amostrado ao redor (centro + 4 cardinais): numa encosta
// o ponto exato da câmera pode estar no vão e o relevo vizinho enterrar
// a vista. Raio cresce com a distância, teto 6 km.
function pisoCamera(wx, wz, dist) {
  const r = clamp(clampDist(dist) * 0.08, 0.6, 6);
  const m = margemPiso(dist);
  return Math.max(
    groundHeight(wx, wz), groundHeight(wx + r, wz), groundHeight(wx - r, wz),
    groundHeight(wx, wz + r), groundHeight(wx, wz - r)) + m;
}
// Piso do SEGMENTO camera->alvo (defeito dos prints 26/12): o piso no
// ponto da camera nao impede um morro ENTRE camera e dirigivel de tapar
// a vista. Amostra o relevo no caminho e devolve o Y minimo da camera
// p/ a linha de visada passar por cima (margem metade da do piso).
// Teto alvoY+dist: alem disso viraria vista de cima forcada.
function pisoSegmentoCamera(cx, cz, tx, tz, alvoY, dist) {
  const m = margemPiso(dist) * 0.5;
  let piso = -Infinity;
  for (let i = 1; i <= 8; i++) {
    const t = i / 9;
    const h = groundHeight(cx + (tx - cx) * t, cz + (tz - cz) * t) + m;
    piso = Math.max(piso, (h - t * alvoY) / (1 - t));
  }
  return Math.min(piso, alvoY + clampDist(dist));
}
// Alvo = média do centro + 4 pontos de borda (mesmo raio do piso).
// 4 cardinais, não 3: simetria sem viés de direção ao girar o yaw ou
// andar na diagonal; custo é 1 amostra bilinear a mais por frame
// (irrelevante perto do render) e a estabilidade do alvo em crista/vale
// e sobre o texel de 1,95 km é visivelmente maior. Média é pro ALVO;
// o PISO continua máximo (média no piso enterraria a câmera no ponto
// alto da borda).
// Foco do dirigivel (25/12/2026): o alvo Y era o TERRENO — centro XZ
// seguia o avatar, mas o olhar mirava o chao abaixo dele (pitch herdado
// da camera livre, dist 110: dirigivel pequeno e fora do centro, pior
// subindo: altM vira Y e o alvo nao). Centro visual = mesma conta do
// desenharDirigivel sem o balanco (balanco no alvo tremeria a camera).
function yCentroDirigivel(a) {
  return (isFinite(a.chaoYF) ? a.chaoYF : groundHeight(a.wx, a.wz)) + (a.altM || 0) * ALT_TO_Y + 0.16 * 10.46 + 0.18;
}
// Diferenca angular pelo caminho curto (transicao de embarque sem girar
// 350 graus p/ alinhar 10).
function diferencaAngular(alvo, atual) {
  let d = alvo - atual;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
// D4-3 (Claude): camera do dirigivel sem enjoo. Transicao de embarque
// com teto de giro 120 graus/s (k=dt*3,2 comecava meia-volta a 576/s).
const GIRO_CAM_MAX = 120 * Math.PI / 180;
function passoTransicaoCam(yaw, pitch, alvoYaw, alvoPitch, dt) {
  const d = clamp(isFinite(dt) ? dt : 0, 0, 0.05);
  const k = Math.min(1, d * 3.2), teto = GIRO_CAM_MAX * d;
  const dy = clamp((alvoYaw - yaw) * k, -teto, teto);
  const dp = clamp((alvoPitch - pitch) * k, -teto, teto);
  const y2 = yaw + dy, p2 = clampPitch(pitch + dp);
  return [y2, p2, Math.abs(alvoYaw - y2) < 0.01 && Math.abs(alvoPitch - p2) < 0.01];
}
// Seguir atras do nariz so sem comando lateral e sem toque ha 2 s:
// sem a trava, comando relativo a camera gira em circulo sem fim.
function deveSeguirDirigivel(o) {
  return !!(o.ativo && o.modo === 'dirigivel' && !o.flash && !o.camTrans
    && !(o.ponteiros > 0)
    && Math.abs(o.joyX || 0) < 0.35 && (o.segDesdeToque || 0) >= 2);
}
// Comando lateral p/ a trava: joystick manda; sem ele, A/D E setas
// (auditoria 26/12: setas giravam em circulo, trava so olhava a/d).
function lateralDirigivel(keys, joy) {
  if (joy) return joy.x;
  return (keys['a'] || keys['d'] || keys['arrowleft'] || keys['arrowright']) ? 1 : 0;
}
function passoSeguirCam(yaw, rumo, dt) {
  const d = clamp(isFinite(dt) ? dt : 0, 0, 0.05);
  return yaw + diferencaAngular(rumo + Math.PI, yaw) * Math.min(1, d * 0.8);
}
// Subindo, camera abaixa o pitch p/ manter o dirigivel enquadrado.
const pitchExtraSubida = vAlt => clamp(-(vAlt || 0) * 0.002, -0.08, 0.08);
// Chao filtrado tau 1,5 s p/ malha e camera (mesmo valor): desce suave,
// sobe na hora (max) p/ nunca furar o relevo em rampa a 9 km/s.
function chaoFiltradoDirigivel(a, dt) {
  const chao = groundHeight(a.wx, a.wz);
  const d = clamp(isFinite(dt) ? dt : 0, 0, 0.05);
  if (!isFinite(a.chaoYF)) a.chaoYF = chao;
  else a.chaoYF += (chao - a.chaoYF) * (1 - Math.exp(-d / 1.5));
  if (a.chaoYF < chao) a.chaoYF = chao;
  return a.chaoYF;
}
function alvoTerrenoY(wx, wz, dist) {
  const r = clamp(clampDist(dist) * 0.08, 0.6, 6);
  return (groundHeight(wx, wz) + groundHeight(wx + r, wz) + groundHeight(wx - r, wz)
    + groundHeight(wx, wz + r) + groundHeight(wx, wz - r)) / 5;
}
// Inclinação impossível de escalar (diretriz do autor): 70° no espaço
// visual do diorama (Y do render por km horizontal — é a encosta que se
// vê e se sobe em 1ª pessoa; na escala real seria ~13°, e a ilha de
// 550.000 km² não é reescalada pra acomodar câmera). Só bloqueia a
// SUBIDA no regime perto do chão; descer penhasco e voar orbital longe
// seguem livres. Medido no mundo real: a serra da várzea chega a ~47°
// visuais (escalável), >70° só em penhasco/costa íngreme.
const TAN_70 = Math.tan(70 * Math.PI / 180);
const regimePertoChao = (dist, pitch) => clampDist(dist) <= 80 && pitch <= 0.65;
function gradienteChao(wx, wz) {
  const h = 1; // km: abaixo do texel (1,95) o bilinear já suaviza
  return [(groundHeight(wx + h, wz) - groundHeight(wx - h, wz)) / (2 * h),
          (groundHeight(wx, wz + h) - groundHeight(wx, wz - h)) / (2 * h)];
}
function bloqueiaSubida(wx, wz, dx, dz, dist, pitch) {
  if (!regimePertoChao(dist, pitch)) return false;
  const len = Math.hypot(dx, dz);
  if (!(len > 0)) return false;
  const g = gradienteChao(wx, wz);
  return (g[0] * dx + g[1] * dz) / len > TAN_70; // subida Y/km na direção
}
// Varredura anti-túnel: substeps proporcionais ao deslocamento do frame,
// passo máximo ~3% da distância (0,35 km colado, teto 3 km longe). Nem
// Shift nem joystick atravessam serra/casa entre frames: cada substep
// testa inclinação e amostra o piso no caminho da câmera.
const passosVarredura = (deslocamento, dist) =>
  Math.max(1, Math.min(64, Math.ceil(Math.abs(deslocamento) /
    clamp(clampDist(dist) * 0.03, 0.35, 3))));
// Sobe na hora (nunca abaixo do piso), desce suavizado: sem isso a câmera
// treme seguindo cada ondulação do clamp ao raspar o relevo.
function suavizarCamY(anterior, desejado, piso, dt) {
  if (!isFinite(anterior)) return Math.max(desejado, piso);
  const y = desejado >= anterior ? desejado
    : anterior + (desejado - anterior) * Math.min(1, Math.max(0, dt) * 7);
  return Math.max(y, piso);
}
// Velocidade proporcional à distância: perto anda na rua (7,2 un/s a 12,
// casa a casa), longe voa como antes (teto 85, Shift x3 ~ os 260 antigos).
const velocidadeCamera = (dist, shift) =>
  clamp(clampDist(dist) * 0.6, 1.5, 85) * (shift ? 3 : 1);
// Near dinâmico: perto, near pequeno p/ não cortar parede/telhado; longe,
// 1 como hoje. Far fica 4000 sempre: o oceano é +-4000 e encolher o far
// cortaria o horizonte justamente na vista de horizonte.
const nearCamera = dist => clamp(clampDist(dist) * 0.02, 0.02, 1);
// FOV vertical base 51,6° (meia 0,45 rad). Em retrato isso é só ~24°
// horizontais: a 12 de distância nem uma casa (6,6) cabia na largura.
// Ao descer, a meia-FOV alarga até 0,62 rad (71° verticais) só em retrato,
// gradual em log(dist) entre DIST_MIN e o antigo mínimo 170 — paisagem e
// vista de longe ficam exatamente como estavam.
function meiaFov(dist, aspect) {
  const k = 1 - smoothstep(Math.log(DIST_MIN), Math.log(170), Math.log(clampDist(dist)));
  const retrato = clamp((1 - (isFinite(aspect) && aspect > 0 ? aspect : 1)) / 0.55, 0, 1);
  return 0.45 + 0.17 * k * retrato;
}
// Faixa da névoa como função da distância: de longe é a de sempre
// (120-420, idêntica a partir de dist 150); colado na vila começa a 9,6
// e fecha a 60 — a vila não apaga e o horizonte continua enevoado.
const faixaNevoa = dist => { const d = clampDist(dist),
  k = smoothstep(600, 900, d); // vista geral: faixa escala c/ dist
  return [mix(clamp(d * 0.8, 6, 120), d * 0.55, k),
          mix(clamp(d * 4, 60, 420), d * 2.2, k)]; }; // ilha nao lava a 950
// Patch de detalhe com tamanho mínimo: a 12 de distância, dist*1,1=13,2
// cobriria só o miolo e a borda cairia no meio da rua; 30 km cobre a
// vizinhança visível sem custo novo (mesma grade PATCH do nível).
const tamanhoPatch = dist => Math.max(30, clampDist(dist) * 1.1);
// Medidor de altura do HUD na faixa nova (log entre DIST_MIN e DIST_MAX).
const fracaoMedidor = dist =>
  clamp(Math.log(clampDist(dist) / DIST_MIN) / Math.log(DIST_MAX / DIST_MIN), 0, 1);
// Oclusão refinada (item 5/5): o piso de um obstáculo não liga/desliga na
// borda da planta — fora dela ele desce suave até a base numa folga curta,
// então a câmera desliza por cima da casa/copa em vez de saltar quando o
// ponto cruza a borda (a subida do suavizarCamY é imediata de propósito).
// Além da folga devolve -Infinity: longe do obstáculo não há parede
// invisível, quem manda é o piso do terreno (que já está acima da base).
const quedaBorda = (dFora, folga) =>
  folga > 0 ? 1 - smoothstep(0, folga, Math.max(0, dFora)) : (dFora <= 0 ? 1 : 0);
function pisoComBorda(baseY, topoY, dFora, folga) {
  if (!(topoY > baseY) || dFora >= folga) return -Infinity;
  return baseY + (topoY - baseY) * quedaBorda(dFora, folga);
}
// Distância fora de um retângulo centrado (0 dentro): a planta da casa é
// retangular e girada — o círculo antigo (r=3,4) deixava os cantos do
// telhado (meia-diagonal ~4,3) fora da colisão e inflava as laterais.
const distForaRetangulo = (lx, lz, hx, hz) =>
  Math.hypot(Math.max(Math.abs(lx) - hx, 0), Math.max(Math.abs(lz) - hz, 0));
// Escala real do mapa (26/12/2026, pedido do Phylippus): objeto do
// mapa-mundo em METROS reais sobre wx/wz em km — casa 7-9 m, arvore
// 6-38 m, sem inflar p/ leitura; de longe some/vira ponto de cidade
// (quem marca cidade e terreno/minimapa). Relevo altura real 1:1
// (exagero 12x do D4 desfeito por ele em 26/12/2026); dirigivel/deck
// seguem simbolo pilotavel 0,16 —
// excecao declarada, nao escala de casa/arvore. ESCALA_REAL_INICIO
const M_PARA_KM = 0.001;
const LARGURA_CASA_M = [[7.4,1.4],[7.0,1.2],[7.8,1.2],[7.2,1.4],[7.0,1.0]]; // [base,var] por tipo
const MORPH_X_CASA = [1.0, 0.86, 1.25, 0.92, 0.95]; // morph.x do shader
// Malha da casa tem telhado 6,6 m de largura: escala inst p/ largura alvo.
const escalaCasaReal = (tipo, larguraM) =>
  larguraM / (6.6 * (MORPH_X_CASA[tipo | 0] || 1)) * M_PARA_KM;
const larguraCasaM = (tipo, escala) =>
  6.6 * (MORPH_X_CASA[tipo | 0] || 1) * escala / M_PARA_KM;
const ALTURA_ARVORE_M = [[12,10],[25,13],[15,9],[6,5]]; // [base,var] por especie
const ESCALA_COPA = [[1, 1], [0.45, 1.9], [0.7, 1.35], [1.5, 0.55]]; // [xz, y] por espécie
// Cone tem topo 1,45: tamanho inst p/ altura alvo em metros reais.
const tamanhoArvoreReal = (especie, alturaM) =>
  alturaM / (1.45 * (ESCALA_COPA[especie] || ESCALA_COPA[0])[1]) * M_PARA_KM;
const alturaArvoreM = (especie, tamanho) =>
  1.45 * tamanho * (ESCALA_COPA[especie] || ESCALA_COPA[0])[1] / M_PARA_KM;
// ESCALA_REAL_FIM
// Piso da copa de árvore grande: cone real da geometria (raio 0,62 e topo
// 1,45 no espaço do cone, escalas por espécie iguais às do vertex shader).
// Dentro do raio o piso é a superfície do cone; fora, desce na folga até a
// base. Árvore com topo < 12 m não colide: câmera passa por cima dela
// pelo piso do terreno, sem virar parede invisivel.
function pisoCopaArvore(baseY, tamanho, especie, r) {
  const esc = ESCALA_COPA[especie] || ESCALA_COPA[0];
  const topo = 1.45 * tamanho * esc[1];
  if (!(topo >= 0.012) || !isFinite(r)) return -Infinity;
  const raio = 0.62 * tamanho * esc[0];
  if (r <= raio) return baseY + tamanho * esc[1] * (1.45 - 0.70 * (r / raio));
  return pisoComBorda(baseY, baseY + 0.75 * tamanho * esc[1],
    r - raio, Math.max(0.002, raio * 0.6));
}
// Toque refinado (item 5/5), lógica pura: pinça com limiar (dedos colados
// não viram zoom hipersensível — reancora quando a abertura passa de
// 24 px, sem salto), joystick com curva fina perto do centro e deflexão
// total valendo 1, inércia do arrasto decaindo sem oscilar e roda do
// mouse normalizada (linha/página do Firefox, pinça de trackpad ctrl).
const PINCA_MIN_PX = 24;
const alvoPinca = (camStart, pinchStart, d) =>
  clampDist((isFinite(camStart) ? camStart : DIST_MAX) *
    Math.max(1, pinchStart || 1) / Math.max(1, d || 1));
const JOY_DEADZONE = 0.15; // fração do raio; abaixo disso o joystick é neutro
const respostaJoystick = mag => {
  const m = isFinite(mag) ? mag : 0;
  if (m <= JOY_DEADZONE) return 0;
  return Math.pow((Math.min(1, m) - JOY_DEADZONE) / (1 - JOY_DEADZONE), 1.35);
};
const decairVelocidade = (v, dt) => {
  const r = (isFinite(v) ? v : 0) * Math.exp(-4.5 * Math.max(0, dt || 0));
  return Math.abs(r) < 0.02 ? 0 : r;
};
const passoRoda = (deltaY, deltaMode, ctrl) =>
  Math.exp((isFinite(deltaY) ? deltaY : 0) *
    (deltaMode === 1 ? 33 : deltaMode === 2 ? 400 : 1) * (ctrl ? 0.01 : 0.001));
// Godmode/Flash (frente 5 do recorte, 23/12/2026): modo explicito (tecla
// F / botao touch) de voo/corrida em altissima velocidade no mapa-mundo.
// A carga (0..1) e a rampa de aceleracao: parado ou desligado ela decai,
// correndo ela sobe em ~2,0 s — comecar a correr dentro do recorte 1:1
// acelera atraves das escalas (rua -> bairro -> mapa) sem salto lateral,
// e a velocidade interpola em log entre a do regime atual e a do Flash.
// Regime normal: passoCentroRecorteKm (frente 1) manda — t=1 andar na rua
// move o centro 0,6*distLocalM m/s, nao km/s do mapa; Shift multiplica
// DEPOIS da interpolacao (dentro dela o t=1 apagaria o Shift) e t=0
// devolve velocidadeCamera(dist, shift) intacta. Flash pleno ignora a
// escala do recorte (velocidade do mapa x5): o centro sai do gate radial
// e/ou sobe de altitude (distAlvoFlash) e o t da frente 1 desfaz a troca
// dentro do veu de nevoa — sem parede invisivel, sem corte seco.
const FLASH_MULT = 5;
const avancarCargaFlash = (carga, correndo, dt) => {
  const c = clamp(isFinite(carga) ? carga : 0, 0, 1);
  const d = Math.max(0, isFinite(dt) ? dt : 0);
  return correndo ? Math.min(1, c + d / 2.0) : Math.max(0, c - d / 0.45);
};
function velocidadeEfetivaKmS(dist, shift, cargaFlash, estadoRecorte) {
  const estado = estadoRecorte && isFinite(estadoRecorte.t)
    ? estadoRecorte : { t: 0, distLocalM: 640 };
  const normal = passoCentroRecorteKm(velocidadeCamera(dist, false), estado)
    * (shift ? 3 : 1);
  const carga = clamp(isFinite(cargaFlash) ? cargaFlash : 0, 0, 1);
  if (!(carga > 0)) return normal;
  const flash = velocidadeCamera(dist, false) * FLASH_MULT * (shift ? 1.6 : 1);
  return Math.exp(mix(Math.log(Math.max(normal, 1e-9)),
    Math.log(Math.max(flash, 1e-9)), carga));
}
// Retorno recorte->mapa por altitude: correndo de Flash dentro da troca
// (t>0), o alvo de distancia sobe sozinho ate passar do inicio da rampa
// (48) com folga — a camera ganha altura enquanto acelera e o veu da
// frente 1 esconde a troca de escala. Nunca baixa o alvo (pousar devagar
// continua manual: E/botao descer sem Flash) e so age com carga alta.
function distAlvoFlash(distTarget, cargaFlash, dt, tRecorte) {
  const alvo = clampDist(distTarget);
  const carga = clamp(isFinite(cargaFlash) ? cargaFlash : 0, 0, 1);
  if (carga <= 0.35 || !(tRecorte > 0.02)) return alvo;
  const subida = Math.max(alvo, DIST_MIN) *
    Math.exp(Math.max(0, isFinite(dt) ? dt : 0) * 1.6 * carga);
  return Math.max(alvo, Math.min(96, subida));
}
// Colisao fina do recorte (frente 5): obstaculo simples em metros locais
// — retangulo girado (casa/galpao/banca) ou cilindro (silo/arvore/poste).
// dx/dz = ponto menos centro do obstaculo, ja em metros locais; rot e a
// mesma convencao do shader/pisoCasas. Piso reusa pisoComBorda (borda
// suave: desliza por cima, sem salto nem parede invisivel longe).
function localObstaculo(dx, dz, rot) {
  const c = Math.cos(rot || 0), sn = Math.sin(rot || 0);
  return [c * dx - sn * dz, sn * dx + c * dz];
}
function pontoEmObstaculoLocal(dx, dz, rot, hx, hz, raio, margem) {
  const m = Math.max(0, margem || 0);
  if (raio > 0) return Math.hypot(dx, dz) < raio + m;
  const [lx, lz] = localObstaculo(dx, dz, rot);
  return Math.abs(lx) < hx + m && Math.abs(lz) < hz + m;
}
function pisoObstaculoLocal(dx, dz, rot, hx, hz, raio, baseY, topoY) {
  let dFora;
  if (raio > 0) dFora = Math.hypot(dx, dz) - raio;
  else {
    const [lx, lz] = localObstaculo(dx, dz, rot);
    dFora = distForaRetangulo(lx, lz, hx, hz);
  }
  return pisoComBorda(baseY, topoY, dFora, 1.4);
}
// CAMERA_PURO_FIM

// Avatar (23/12/2026): decisao do autor — carga do Estado entre
// portos-porta, hibrido Death Stranding: dirigivel na travessia longa
// no mapa-mundo, a pe com carga no recorte 1:1. PORTOS deriva de
// REF_SITES como VISTAS_FOCO/VILAS_CASA (world.js/heightmap intactos):
// Mandlav e Suralis reusam o centro das vilas existentes; Vantapo (NE,
// ponta nordeste fora da foz do Talavai) e Vespera (O-NO, costa seca)
// usam as coordenadas aprovadas pelo autor em 26/12/2026 (Vantapo r=0,
// Vespera desliza 4 km p/ terra firme via ajustarPortosTerra). Fisica
// pura/testavel entre sentinelas, sem DOM/WebGL.
// AVATAR_PURO_INICIO
const PORTOS = [
  { nome: 'Mandlav', wx: REF_SITES[3].wx + 8, wz: REF_SITES[3].wz + 4 },
  { nome: 'Suralis', wx: REF_SITES[5].wx + 57, wz: REF_SITES[5].wz - 14 },
  { nome: 'Vantapo', wx: 298, wz: -436 },
  { nome: 'Vespera', wx: -304, wz: -112 }
];
const CARGAS_ESTADO = [
  ['peças de turbina', 240], ['sementes', 180], ['medicamentos', 90],
  ['correio oficial', 60], ['livros', 150], ['componentes de rádio', 120]
];
const AVATAR = {
  // Corpo unico estilo Besiege: massa, empuxo, arrasto por direcao,
  // deriva de vento e torque de helice — sem junta quebravel por bloco.
  massaBaseKg: 900, empuxoKmS2: 2.7, // aceleracao sem carga
  arrastoFrente: 0.033, arrastoLateral: 0.11, arrastoVertical: 0.006,
  giroRadS: 0.55, ventoKmS: 0.35, // alisios SE->NW: vetor (-,-)
  subidaMS: 55, altMinM: 60, altMaxM: 1800, altPousoM: 85,
  raioPousoKm: 22, velPousoKmS: 3.2,
  torqueHelice: 0.55, molaRolagem: 2.4, amortRolagem: 1.7
};
// Um passo do dirigivel como corpo rigido unico: empuxo ao longo do
// nariz (rumo gira devagar p/ o comando, inercia maior com carga),
// arrasto quadratico menor de frente e maior de lado (deriva lateral
// morre rapido, avanco desliza), vento entra na velocidade relativa,
// massa = base + carga reduz empuxo/giro/subida e desloca o centro
// de massa p/ tras (arfagem de cruzeiro). Torque da helice rola o
// corpo proporcional ao empuxo; compensacao lateral (A/D) cancela.
function passoDirigivel(a, entrada, dt) {
  const d = clamp(isFinite(dt) ? dt : 0, 0, 0.05);
  const ix = clamp(isFinite(entrada.x) ? entrada.x : 0, -1, 1);
  const iz = clamp(isFinite(entrada.z) ? entrada.z : 0, -1, 1);
  const mag = Math.min(1, Math.hypot(ix, iz));
  const massa = AVATAR.massaBaseKg + Math.max(0, a.cargaKg || 0);
  const fatorMassa = AVATAR.massaBaseKg / massa;
  a.massaKg = massa;
  // Decolagem obvia no toque (conserto 23/12): pousado, empurrar o
  // joystick/WASD decola igual ao botao subir — antes o comando
  // horizontal era ignorado pousado e o dirigivel parecia grudado.
  const querVoar = entrada.subir > 0 || (mag > 0.35 && !(entrada.descer > 0));
  if (a.pousado && !querVoar) {
    a.empuxoNorm = 0; a.virada = (a.virada || 0) * Math.exp(-3 * d);
    a.vx *= Math.exp(-3 * d); a.vz *= Math.exp(-3 * d);
    a.vAlt = 0; a.altM = AVATAR.altMinM; a.tempoVoo = 0;
    a.rolagem = (a.rolagem || 0) * Math.exp(-3 * d);
  } else {
    if (a.pousado) { // impulso inicial: sai do chao ja subindo
      a.vAlt = Math.max(a.vAlt || 0, 16); a.tempoVoo = 0;
    }
    a.pousado = false; a.tempoVoo = (a.tempoVoo || 0) + d;
    // Giro do nariz p/ o comando, com inercia de massa/carga.
    let alinhamento = 0;
    if (mag > 0.01) {
      const rumoAlvo = Math.atan2(ix, iz);
      let erro = rumoAlvo - a.rumo;
      while (erro > Math.PI) erro -= Math.PI * 2;
      while (erro < -Math.PI) erro += Math.PI * 2;
      const giroMax = AVATAR.giroRadS * (0.55 + 0.45 * fatorMassa) * d;
      a.rumo += clamp(erro, -giroMax, giroMax);
      a.virada = clamp(erro / (Math.PI / 2), -1, 1); // p/ som: lado da curva
      alinhamento = Math.max(0, Math.cos(erro));
    }
    const hx = Math.sin(a.rumo), hz = Math.cos(a.rumo);
    const empuxo = AVATAR.empuxoKmS2 * fatorMassa * mag * alinhamento
      * (entrada.rapido ? 2.4 : 1);
    a.empuxoNorm = clamp(empuxo / AVATAR.empuxoKmS2, 0, 2.4); // p/ som do motor
    if (mag <= 0.01) a.virada = (a.virada || 0) * Math.exp(-2 * d);
    // Velocidade relativa ao vento, decomposta frente/lateral.
    const rvx = a.vx + AVATAR.ventoKmS, rvz = a.vz + AVATAR.ventoKmS;
    const vFrente = rvx * hx + rvz * hz;
    const vLateral = rvx * hz - rvz * hx;
    const arrF = AVATAR.arrastoFrente * vFrente * Math.abs(vFrente);
    const arrL = AVATAR.arrastoLateral * vLateral * Math.abs(vLateral);
    const ax = hx * (empuxo - arrF) + hz * -arrL;
    const az = hz * (empuxo - arrF) + hx * arrL;
    a.vx += ax * d; a.vz += az * d;
    // Vertical: sustentacao comandada contra arrasto e peso da carga.
    // Empurrando p/ voar sem comandar descer, sobe sozinho ate ~140 m
    // (piso de cruzeiro): decolar no joystick nao paira raspando o deck.
    let alvoVAlt = clamp((entrada.subir || 0) - (entrada.descer || 0), -1, 1)
      * AVATAR.subidaMS * (0.55 + 0.45 * fatorMassa);
    if (mag > 0.35 && !(entrada.descer > 0) && a.altM < 140)
      alvoVAlt = Math.max(alvoVAlt, 22 * (0.55 + 0.45 * fatorMassa));
    a.vAlt += ((alvoVAlt - a.vAlt) * 1.8
      - AVATAR.arrastoVertical * a.vAlt * Math.abs(a.vAlt)) * d;
    a.altM = clamp(a.altM + a.vAlt * d, AVATAR.altMinM, AVATAR.altMaxM);
    if (a.altM <= AVATAR.altMinM && a.vAlt < 0) a.vAlt = 0;
    // Torque da helice: rola com empuxo; compensacao do piloto cancela.
    const compensacao = clamp(isFinite(entrada.compensar) ? entrada.compensar : 0, -1, 1);
    a.compensacao = compensacao;
    const torque = AVATAR.torqueHelice * (empuxo / AVATAR.empuxoKmS2)
      - compensacao * 0.85;
    a.velRolagem = (a.velRolagem || 0) + (torque
      - AVATAR.molaRolagem * (a.rolagem || 0)
      - AVATAR.amortRolagem * (a.velRolagem || 0)) * d;
    a.rolagem = clamp((a.rolagem || 0) + a.velRolagem * d, -0.45, 0.45);
    // Centro de massa atras com carga: nariz sobe em cruzeiro.
    a.arfagemCarga = clamp((a.cargaKg || 0) / 240, 0, 1) * 0.07
      * clamp(Math.hypot(a.vx, a.vz) / 9, 0, 1);
  }
  a.wx = clamp(a.wx + a.vx * d, -520, 520);
  a.wz = clamp(a.wz + a.vz * d, -520, 520);
  if (!a.pousado && typeof groundHeight === 'function' && typeof ALT_TO_Y === 'number') {
    const soloM = Math.max(0, groundHeight(a.wx, a.wz) / ALT_TO_Y);
    const pisoVooM = Math.max(AVATAR.altMinM, soloM + 45);
    if (a.altM < pisoVooM) { a.altM = pisoVooM; if (a.vAlt < 0) a.vAlt = 0; }
  }
  const porto = portoProximo(a.wx, a.wz);
  const vel = Math.hypot(a.vx, a.vz);
  // Pouso so com intencao (conserto 23/12): descer comandado ou queda
  // de verdade, e nunca nos 2 s apos decolar sem descer — antes um
  // toque curto no subir re-pousava na hora (baixo+devagar+perto do
  // porto) e o avatar parecia preso no lugar.
  const querPousar = entrada.descer > 0 || a.vAlt < -3;
  if (!a.pousado && porto.distKm <= AVATAR.raioPousoKm &&
      a.altM <= AVATAR.altPousoM && vel <= AVATAR.velPousoKmS &&
      querPousar && !(entrada.subir > 0) &&
      (entrada.descer > 0 || (a.tempoVoo || 0) > 2)) {
    a.pousado = true; a.altM = AVATAR.altMinM; a.vAlt = 0; a.tempoVoo = 0;
  }
  a.portoPerto = porto.indice; a.distPortoKm = porto.distKm;
  return a;
}
function portoProximo(wx, wz) {
  let indice = 0, distKm = Infinity;
  PORTOS.forEach((p, i) => {
    const d = Math.hypot(wx - p.wx, wz - p.wz);
    if (d < distKm) { distKm = d; indice = i; }
  });
  return { indice, distKm };
}
const distPortoKm = (a, i) => Math.hypot(a.wx - PORTOS[i].wx, a.wz - PORTOS[i].wz);
// A pe no recorte: carga efetiva nas costas e um fardo (teto 45 kg —
// o resto da carga do Estado fica no dirigivel/deposito). Velocidade
// cai com peso e subida; descida devolve pouco e cobra equilibrio.
// Inclinacao = dy/dx real do chao na direcao do passo (-1..1).
const cargaCostasKg = cargaKg => clamp(isFinite(cargaKg) ? cargaKg : 0, 0, 45);
function velocidadePeMS(cargaKg, inclinacao) {
  const peso = cargaCostasKg(cargaKg) / 45;
  const inc = clamp(isFinite(inclinacao) ? inclinacao : 0, -1, 1);
  const subida = Math.max(0, inc), descida = Math.max(0, -inc);
  return clamp(4.6 * (1 - 0.38 * peso) - subida * (2.2 + 1.6 * peso)
    + descida * 0.5, 1.1, 5.0);
}
// Equilibrio: corpo inclina contra a encosta lateral e pra frente na
// subida, mais com carga; balanco e a oscilacao ao andar carregado.
function equilibrioPe(cargaKg, inclinacaoFrente, inclinacaoLateral, andando, tempo) {
  const peso = cargaCostasKg(cargaKg) / 45;
  const balanco = andando ? Math.sin((tempo || 0) * (5.2 - peso * 1.4))
    * (0.025 + peso * 0.075) : 0;
  return {
    inclinacao: clamp(-clamp(inclinacaoLateral || 0, -1, 1) * (0.34 + peso * 0.22)
      + balanco, -0.42, 0.42),
    arfagem: clamp(clamp(inclinacaoFrente || 0, -1, 1) * 0.34 + peso * 0.10,
      -0.12, 0.34),
    balanco
  };
}
// Corpo a pe, mesma logica Besiege: massa 78 kg + fardo, empuxo das
// pernas, arrasto maior de lado que de frente, gravidade da encosta
// puxando morro abaixo e centro de massa alto/atras com carga (giro
// mais lento, balanco maior em equilibrioPe). Velocidade emerge da
// fisica; velocidadePeMS vira teto de leitura p/ HUD/equilibrio.
function passoPe(a, entrada, dt) {
  const d = clamp(isFinite(dt) ? dt : 0, 0, 0.05);
  const massa = 78 + cargaCostasKg(a.cargaKg);
  a.peMassaKg = massa;
  const ix = clamp(isFinite(entrada.x) ? entrada.x : 0, -1, 1);
  const iz = clamp(isFinite(entrada.z) ? entrada.z : 0, -1, 1);
  const mag = Math.min(1, Math.hypot(ix, iz));
  if (mag > 0.01) {
    const rumoAlvo = Math.atan2(ix, iz);
    let erro = rumoAlvo - a.peRumo;
    while (erro > Math.PI) erro -= Math.PI * 2;
    while (erro < -Math.PI) erro += Math.PI * 2;
    const giroMax = (3.4 * 78 / massa) * d; // carga gira devagar
    a.peRumo += clamp(erro, -giroMax, giroMax);
  }
  const hx = Math.sin(a.peRumo), hz = Math.cos(a.peRumo);
  const empuxo = 6.2 * (78 / massa) * mag * (entrada.rapido ? 1.5 : 1);
  const vF = a.peVx * hx + a.peVz * hz;
  const vL = a.peVx * hz - a.peVz * hx;
  const arrF = 0.55 * vF + 0.055 * vF * Math.abs(vF);
  const arrL = 2.4 * vL + 0.35 * vL * Math.abs(vL);
  const gravX = -7.5 * clamp(entrada.inclinacaoX || 0, -1, 1);
  const gravZ = -7.5 * clamp(entrada.inclinacaoZ || 0, -1, 1);
  a.peVx += (hx * (empuxo - arrF) + hz * -arrL + gravX) * d;
  a.peVz += (hz * (empuxo - arrF) + hx * arrL + gravZ) * d;
  a.peVelMS = Math.hypot(a.peVx, a.peVz);
  return a;
}
// AVATAR_PURO_FIM

// Qualidade (molde Abyssal Garden): Baixo=Moto G52, Medio=PC modesto, Alto=PC forte.
const QUAL = {
  baixo: { rotulo:'Baixo', G:256, arvores:12000, dpr:1.25, pos:false, nuvens:90,  passaros:80,  pluma:90, patch:32, patchDist:380, lodPiso:0.15, lodPerto:420, lodLonge:1050, lodSome:1950, sombraPassos:8, vento:0.3, casas:40, luz:0.5, terreno:0.7, sombraMapa:0, sombraRaio:0, particulas:64, msaa:0 },
  medio: { rotulo:'Médio', G:320, arvores:30000, dpr:1.5,  pos:true,  nuvens:180, passaros:160, pluma:90, patch:64, patchDist:520, lodPiso:0.25, lodPerto:520, lodLonge:1250, lodSome:2150, sombraPassos:16, vento:0.7, casas:90, luz:0.8, terreno:0.9, sombraMapa:1024, sombraRaio:140, particulas:128, msaa:4 },
  alto:  { rotulo:'Alto',  G:448, arvores:75000, dpr:2,    pos:true,  nuvens:270, passaros:240, pluma:90, patch:96, patchDist:700, lodPiso:0.40, lodPerto:650, lodLonge:1500, lodSome:2350, sombraPassos:24, vento:1.0, casas:148, luz:1.0, terreno:1.0, sombraMapa:2048, sombraRaio:220, particulas:256, msaa:4 }
};
const QORDEM = { baixo:0, medio:1, alto:2 };
const QKEY = 'talaroa:qualidade:v1';
// LOD com impostores (22/12/2026): anéis por distância da CÂMERA ao objeto
// (não S.dist). Perto (<=lodPerto): geometria completa, fração 1. Médio:
// fração cai suave até lodPiso em lodLonge e a geometria achata/alarga até
// virar disco de copa (impostor contínuo, sem troca de malha = sem pop).
// Longe: fração desce do piso a 0 em lodSome, onde o culling corta de vez —
// quem apaga é esse fade, porque a névoa atual (dens 0.00038) só cobre
// ~25-40% a 750-1400 km e não esconde corte seco. De longe quem segura a
// leitura da floresta é a cor de mata assada no vértice do terreno.
// Calibração 22/12/2026: lodSome estendido (1500→1950 Baixo, idem nos
// outros p/ manter a ordem) — no zoom máximo top-down as células ficam a
// 1.384–1.590 da câmera e a cauda curta apagava a floresta (fração média
// 0,009 = ilha careca); cauda longa paga só onde d>lodLonge: zoom 0,088,
// vista geral +1,1% de instâncias, sítio idêntico.
// Funções puras (só QUAL/smoothstep) p/ test_lod.mjs extrair e provar.
// LOD_PURO_INICIO
function lodFracao(dist, q) {
  if (!isFinite(dist)) return 0;
  const d = Math.max(0, dist);
  if (d >= q.lodSome) return 0;
  if (d <= q.lodPerto) return 1;
  let f = 1 - (1 - q.lodPiso) * smoothstep(q.lodPerto, q.lodLonge, d);
  if (d > q.lodLonge) f *= 1 - smoothstep(q.lodLonge, q.lodSome, d);
  return f;
}
function lodImpostor(dist, q) {
  if (!isFinite(dist)) return 1;
  return smoothstep(q.lodPerto, q.lodLonge, Math.max(0, dist));
}
function decisaoLod(dist, nivel) {
  const q = QUAL[nivel] || QUAL.baixo;
  const fracao = lodFracao(dist, q);
  return { fracao, impostor: lodImpostor(dist, q), visivel: fracao > 0,
           anel: fracao >= 1 ? 2 : fracao > 0 ? 1 : 0 };
}
// Pluma do Monte Kura é marco: piso próprio de fração e sem lodSome —
// nunca some nem raleia demais (antes: 12/45 na vista geral Baixo, 2/45
// no zoom máximo, 0 além do lodSome). Reusa o padrão das casas (aneis
// x1,6); o piso do uLod já é a fração mínima da fórmula do shader, e
// lodSome gigante desliga o fade final. Baixo desenha os 90 blobs como
// os outros níveis: truncar em 45 cortava o topo da pluma justamente no
// Moto G52. Custo: +1.800 tri/frame no Baixo, ~0,8% das árvores.
const PLUMA_PISO = 0.60;
function lodPluma(q) {
  return { lodPerto: q.lodPerto * 1.6, lodLonge: q.lodLonge * 1.6, lodPiso: PLUMA_PISO, lodSome: 1e9 };
}
// LOD_PURO_FIM
// Luz (item 2/5 da fila de 22/12/2026): lógica de sky rays + céu
// procedural das skills MengTo adaptada ao WebGL2 próprio — sem Three.js,
// sem volumetria, sem draw call novo. O feixe é in-scattering analítico
// dentro da névoa que já existe (GLSL_NEVOA, compartilhada por terreno/
// árvore/casa): lacunas de copa projetadas ao longo da direção real do
// sol, moduladas por alinhamento com o sol (forward scattering + piso de
// luz salpicada), altura, distância, névoa, mata assada inferida da cor
// (verde escuro = copa; dourado seco e água quase não acendem) e foco
// geográfico na fatia úmida de Kuralis. Intensidade por nível em
// QUAL.luz (lido vivo: queda automática apaga o feixe sem reload);
// Baixo roda 1 oitava do padrão, Médio/Alto somam a 2ª (branch uniforme).
// O céu usa o raio real da câmera (base fwd/right/up): gradiente, disco
// e halo na direção SOL_DIR de verdade (gira com o yaw, some atrás da
// serra pelo depth) e horizonte da MESMA função da névoa (corHorizonte),
// com tom quente-úmido do barlavento só onde o centro está na fatia —
// bioma seco não lava. Tudo pré-grade: o grade continua único (cena no
// Baixo, pós no Médio/Alto) e o rebatimento assado do vértice não muda.
// Funções puras espelham as constantes do GLSL p/ test_besiege provar.
// LUZ_PURO_INICIO
function tomUmido(wx, wz) {
  const u = (wx - wz) * 0.70710678, v = (wx + wz) * 0.70710678;
  const du = (u - 100) / 150, dv = (v - 215) / 95; // mesma gaussiana da várzea (world.js)
  return Math.exp(-(du * du + dv * dv));
}
const focoFeixe = (wx, wz) => 0.12 + 0.88 * tomUmido(wx, wz);
function intensidadeFeixe({ dist, alturaY, dotSol, col, foco, nevoa, lacuna = 1, luz }) {
  const alinh = 0.30 + 0.70 * smoothstep(0.05, 0.75, dotSol);
  const altura = 1 - smoothstep(7, 30, alturaY);
  const distFade = smoothstep(4, 26, dist) * (1 - smoothstep(300, 650, dist));
  const agua = clamp((col[2] - col[0] - 0.12) * 6, 0, 1);
  const mata = clamp((col[1] - col[0]) * 3.2, 0, 1) * (1 - agua);
  return luz * alinh * altura * distFade * foco * (0.22 + 0.78 * mata)
    * (1 - agua * 0.85) * (0.55 + 0.45 * clamp(nevoa * 2.2, 0, 1)) * lacuna;
}
// LUZ_PURO_FIM
// Dia-noite fase 1 (23/12/2026): UM parametro, S.hora (0-24), alimenta
// tintaDia() e dela saem TODOS os uniforms de cor do frame — ceu
// (gradiente/disco/halo/lua/estrelas), nevoa (corHorizonte, a mesma do
// ceu), ambiente multiplicativo de terreno/arvore/casa/prop/recorte,
// agua (fresnel/glitter solar e lunar), feixe (escala do uLuz) e janela
// acesa das casas. Sem relight: shade assado do vertice nao muda, so a
// tinta global; sem passe/draw call novo, so uniform + cor. Trajetoria
// fechada p/ latitude ~25S: nasce 6h a leste (+x), poe 18h a oeste,
// meio-dia a 65 graus ao norte (-z); as 14h (padrao) o sol fica a ~4
// graus do SOL_DIR aprovado e a tinta e identidade EXATA (ambiente 1,
// cores atuais) — abrir o jogo nao muda o visual diurno. Lua cheia
// oposta ao sol (-solDir): luar azul legivel, nunca preto total.
// Padrao PAUSADO as 14h: ciclo so roda se ele ligar (N/botao), p/ nao
// surpreender com noite no meio da sessao; ?hora=18.5 fixa p/ testar.
// DIA_PURO_INICIO
const HORA_PADRAO = 14;
function tintaDia(hora, tom) {
  const th = (hora - 12) * Math.PI / 12; // 15 graus/hora
  const solDir = [-Math.sin(th), 0.9063 * Math.cos(th), -0.4226 * Math.cos(th)];
  const solY = solDir[1];
  const dia = smoothstep(0.10, 0.38, solY);
  const crep = (1 - dia) * smoothstep(-0.16, -0.02, solY);
  const noite = Math.max(0, 1 - dia - crep);
  const soma = dia + crep + noite || 1;
  const mistura = (cDia, cCrep, cNoite) => [0, 1, 2].map(i =>
    (cDia[i] * dia + cCrep[i] * crep + cNoite[i] * noite) / soma);
  const baseHorizonte = [0.42 + 0.03 * tom, 0.62 + 0.02 * tom, 0.82 - 0.02 * tom]; // azul fundo: horizonte nao e brando (26/12)
  const baseZenite = [0.05 + 0.03 * tom, 0.28 + 0.07 * tom, 0.72 - 0.02 * tom];
  const solForca = clamp(solY * 2.6 + 0.30, 0, 1);
  const lacunaEixoLen = Math.hypot(solDir[0], solDir[2]) || 1;
  return {
    solDir, tom, solForca, hora,
    // Eixo/projecao da lacunaCopa precomputados: normalize e divisao por
    // solDir.y saiam por fragmento; projecao grampeada onde o feixe ja
    // e zero (|solY|<0,03) p/ nunca subir Infinity como uniform.
    lacunaEixo: [solDir[0] / lacunaEixoLen, solDir[2] / lacunaEixoLen],
    lacunaProj: [solDir[0] / (Math.abs(solY) < 0.02 ? (solY < 0 ? -0.02 : 0.02) : solY),
                 solDir[2] / (Math.abs(solY) < 0.02 ? (solY < 0 ? -0.02 : 0.02) : solY)],
    ambiente: mistura([1, 1, 1], [0.92, 0.70, 0.55], [0.07, 0.09, 0.16]), // noite funda: contraste p/ janela quente (26/12)
    horizonte: mistura(baseHorizonte, [0.98, 0.55, 0.34], [0.025, 0.04, 0.08]),
    zenite: mistura(baseZenite, [0.30, 0.34, 0.62], [0.008, 0.015, 0.04]),
    nevoaAlta: mistura([0.36, 0.60, 0.72], [0.55, 0.45, 0.62], [0.04, 0.065, 0.12]),
    ceuBaixo: mistura([0.45, 0.65, 0.82], [0.95, 0.55, 0.36], [0.05, 0.09, 0.16]),
    ceuAlto: mistura([0.08, 0.32, 0.74], [0.32, 0.36, 0.60], [0.02, 0.04, 0.09]),
    solTinta: mistura([1, 1, 1], [1.05, 0.62, 0.38], [0.30, 0.35, 0.50]),
    // Feixe morre com sol baixo (lacunaCopa projeta por uSolDir.y: perto
    // de 0 o padrao explode) e acende dourado no crepusculo tardio.
    feixe: solForca * smoothstep(0.03, 0.16, solY) * (1.0 + 0.45 * crep),
    noite: 1 - smoothstep(-0.22, -0.05, solY), // estrela/lua: so noite funda
    janela: 1 - smoothstep(0.02, 0.22, solY), // acende antes do por
  };
}
// DIA_PURO_FIM
// Terreno (item 3/5 da fila de 22/12/2026): lógica de mistura de material
// de paisagem das skills MengTo (inclinação/margem/neve) adaptada ao
// WebGL2 próprio — sem Three.js, sem asset, sem draw call novo. O bioma
// por canto continua em world.js (corTerrenoBase/corAltitude, relevo e
// clima intactos); o que muda é ONDE a mistura acontece: declive, altitude,
// neve e peso da foz viajam num atributo vec4 (aMat) idêntico no mesh
// global e no patch, e as máscaras de rocha exposta/areia/molhado são
// resolvidas por pixel, quebradas pelo detalhe procedural em coordenadas
// do mundo — a transição não segue mais a resolução do vértice, então não
// há costura global×patch nem mancha dura ("vaca malhada"). Alvos de cor
// escalam pela luminância do vértice: o shade assado do global e a cor
// crua do patch mantêm a mesma relação com o entorno. QUAL.terreno (lido
// vivo) contém o detalhe por nível: Baixo reusa os taps que já pagava,
// Médio/Alto somam 1 oitava de noise (branch uniforme). Função pura
// espelha as constantes do GLSL p/ test_besiege provar.
// TERRENO_PURO_INICIO
function mascarasTerreno({ declive, alt, neve, foz, det = 0.5 }) {
  const d = declive + (det - 0.5) * 0.16; // detalhe quebra a faixa de rocha
  const a = alt + (det - 0.5) * 7; // e o contorno da margem (mesmo det nos 2 meshes)
  const rocha = smoothstep(0.26, 0.55, d) * 0.78
    * smoothstep(8, 60, alt) * (1 - neve * 0.85); // neve segura, rocha aparece onde ela escorrega
  const molhado = (1 - smoothstep(1.5, 9, a)) * smoothstep(-2, 0.5, a);
  const areia = (1 - smoothstep(20, 52, a)) * smoothstep(2, 10, a)
    * 0.55 * (1 - foz * 0.35); // foz NE fica lama/manguezal, não praia clara
  return { rocha, molhado, areia };
}
// TERRENO_PURO_FIM
// Construção modular (item 4/5 da fila de 22/12/2026): lógica de estruturas
// modulares + montagem em estágios das skills MengTo adaptada ao WebGL2
// próprio — sem Three.js, sem asset, sem draw call novo. A casa de diorama
// vira kit de módulos no MESMO mesh instanciado (atributo aMod por vértice):
// 0 fundação de pedra, 1 estrutura de madeira (paredes/postes/porta),
// 2 cobertura (palha/telha), 3 varanda e 4 silo (anexos alternativos).
// Cada instância carrega o hash da própria posição em inst2.w (antes
// padding zero; sem RNG novo, a vila não desloca) e o estágio deriva de
// hash + época global S.epoca (0..1): a casa nasce, levanta parede, recebe
// telhado e anexo em janelas sobrepostas, crescendo do âncora do módulo no
// vertex shader. É a preparação da Escala do Tempo (meta 8): hoje a época
// é um parâmetro simples (tecla T constrói em ~10 s, ,/. ajusta, ?epoca=
// fixa p/ testar no celular); o slider por sítio vem depois. Padrão 1 =
// vila pronta, como antes (+ anexos). Funções puras espelham as constantes
// do GLSL p/ test_besiege provar estágio, variante e altura de colisão.
// CONSTRUCAO_PURO_INICIO
const JANELAS_MODULO = [[0, 0.25], [0.22, 0.58], [0.55, 0.82], [0.80, 1], [0.80, 1]];
const ESTAGIOS_CASA = ['terreno', 'fundação', 'estrutura', 'cobertura', 'anexo', 'pronta'];
// Hash estável da posição, quantizado em 1/256: exato em float32, então o
// shader e a colisão (JS) leem o mesmo valor de inst2.w.
function hashCasa(wx, wz) {
  const s = Math.sin(wx * 127.1 + wz * 311.7) * 43758.5453;
  return Math.floor((s - Math.floor(s)) * 256) / 256;
}
// Progresso da obra: cada casa começa em hash*0,55 da época e constrói em
// 0,45 — época 0 = só terreno, época 1 = todas prontas, no meio a vila
// mistura fundação/estrutura/cobertura/pronta sem sincronia artificial.
const progressoCasa = (hash, epoca) =>
  clamp((clamp(isFinite(epoca) ? epoca : 1, 0, 1) - hash * 0.55) / 0.45, 0, 1);
const crescimentoModulo = (p, modulo) => {
  const j = JANELAS_MODULO[modulo] || JANELAS_MODULO[0];
  return smoothstep(j[0], j[1], clamp(p, 0, 1));
};
function estagioCasa(hash, epoca) {
  const p = progressoCasa(hash, epoca);
  return p <= 0 ? 0 : p < 0.25 ? 1 : p < 0.58 ? 2 : p < 0.82 ? 3 : p < 1 ? 4 : 5;
}
// Tipologia por bioma (frente 1 das casas, 23/12/2026): 5 tipos no MESMO
// mesh, morph no vertex shader (escala XZ + altura por faixa fundacao/
// parede/telhado) — silhueta legivel sem mesh novo: 0 Kuralis varzea
// (referencia + silo da fibra frequente), 1 Centralis serrana (bloco
// baixo de pedra, telha), 2 Suralis savana (larga, baixa, palha, varanda-
// sombra), 3 Vale Talavai/Tepuni (estreita, alta, telhado ingreme sobre
// arrimo), 4 Porto Marciano (palafita suspensa na foz). Tipo empacotado
// em inst2.y = tipo + (telha ? 0,5 : 0), exato em float32, sem atributo
// novo. MORPH = [sx, sz, fFundacao, fParede, fTelhado, beiral].
const MORPH_CASA = [
  [1.00, 1.00, 1.00, 1.00, 1.00, 1.00],
  [0.86, 0.92, 1.40, 0.85, 0.62, 0.94],
  [1.25, 1.15, 0.50, 0.80, 0.70, 1.08],
  [0.92, 0.85, 1.50, 1.15, 1.20, 0.96],
  [0.95, 0.90, 2.29, 0.95, 1.10, 1.10]
];
const TOPO_CASA = [4.90, 4.04, 3.49, 5.99, 5.92]; // altura pronta por tipo
// Anexo por tipo [limite varanda, limite silo] sobre v do hash: silo e da
// fibra (Kuralis), varanda-sombra e da savana/foz, Centralis quase nada.
const ANEXO_CASA = [[0.35,0.80],[0.30,0.30],[0.60,0.60],[0.45,0.55],[0.55,0.55]];
function varianteAnexo(hash, tipo) {
  const v = (hash * 13.73 + 0.37) % 1;
  const lim = ANEXO_CASA[tipo | 0] || ANEXO_CASA[0];
  if (v < lim[0]) return 'varanda';
  if (v >= lim[1]) return null;
  // Kuralis: faixa alta do anexo vira galpao agroindustrial, nao silo.
  return (tipo | 0) === 0 && v >= 0.65 ? 'galpao' : 'silo';
}
// Topo da casa (sem escala) p/ a colisão de telhado acompanhar a obra:
// terreno não colide, fundação é degrau, parede sem telhado é mais baixa,
// pronta volta aos 4,9 de sempre. Anexo colide à parte (pisoCasas).
function alturaCasa(hash, epoca, tipo) {
  const p = progressoCasa(hash, epoca);
  if (p <= 0) return 0;
  const m = MORPH_CASA[tipo | 0] || MORPH_CASA[0];
  const yF = 0.7 * m[2], yP = yF + 2.0 * m[3];
  let topo = yF * crescimentoModulo(p, 0);
  if (crescimentoModulo(p, 1) > 0) topo = Math.max(topo, yF + (yP - yF) * crescimentoModulo(p, 1));
  if (crescimentoModulo(p, 2) > 0) topo = Math.max(topo, yP + (TOPO_CASA[tipo | 0] - yP) * crescimentoModulo(p, 2));
  return topo;
}
// CONSTRUCAO_PURO_FIM
// Época inicial: ?epoca=0..1 fixa p/ julgar estágio no Moto G52 sem
// teclado; sem parâmetro, vila pronta (1), o visual aprovado de sempre.
function epocaInicial() {
  const v = parseFloat(new URLSearchParams(location.search).get('epoca'));
  return isFinite(v) ? clamp(v, 0, 1) : 1;
}
// Hora inicial (dia-noite fase 1): ?hora=18.5 fixa p/ julgar no celular
// sem teclado; sem parametro, 14h pausado = visual diurno aprovado.
function horaDaUrl() { // null = sem parametro (padrao/foto/entrada mandam)
  const v = parseFloat(new URLSearchParams(location.search).get('hora'));
  return isFinite(v) ? ((v % 24) + 24) % 24 : null;
}
function horaInicial() {
  const v = horaDaUrl();
  return v === null ? HORA_PADRAO : v;
}
const formatarHora = h => String(Math.floor(h)).padStart(2, '0') + ':' +
  String(Math.floor((h % 1) * 60)).padStart(2, '0');
// Queda automática (só desce, nunca sobe sozinha): julga janelas de ~333 ms
// de updateFps. Carência longa porque os primeiros segundos são aquecimento
// (compilação preguiçosa de shader no 1º draw, upload de textura/buffer,
// JIT, GC, resize da barra do navegador) — FPS baixo aí não é regime. Se
// nunca houve janela boa, a subida pode ser lenta: carência em dobro antes
// de concluir que o nível é pesado demais. Depois da carência, só cai com
// FPS baixo sustentado de verdade, nunca por um soluço isolado. Saldo de
// janelas ruins (auditoria 2): <28 soma 1, 28–31 mantém o saldo, >=32
// desconta 3 (não zera tudo) — assim alternância 27/29 acumula e cai, e
// 20 FPS com uma janela boa a cada ~5 s também, sem perder a histerese:
// recuperação boa de verdade limpa o saldo em ~2 s.
const Q_CARENCIA_MS = 15000;        // sem julgar nos 1os 15 s de frames
const Q_CARENCIA_SEM_BOM_MS = 30000; // idem, 30 s se nunca viu FPS bom
const Q_FPS_RUIM = 28, Q_FPS_BOM = 32, Q_FPS_PESSIMO = 15;
const Q_JANELAS_RUINS = 18;         // saldo 18 (~6 s abaixo de 28, sem desconto)
const Q_JANELAS_PESSIMAS = 9;       // ~3 s seguidos abaixo de 15
const Q_DESCONTO_BOM = 3;           // janela >=32 desconta 3 do saldo ruim
// A queda automática só mexe no dinâmico (DPR/pós/nuvens/LOD); geometria
// (terreno/árvores) só muda na próxima abertura. Se o gargalo for geometria,
// o 1º degrau pode não aliviar o FPS — por isso o 2º degrau na mesma sessão
// exige o dobro de julgamento, em vez de cair no embalo (auditoria 2).
const Q_JANELAS_RUINS_2 = 36;       // 2º degrau: saldo 36 (~12 s abaixo de 28)
const Q_JANELAS_PESSIMAS_2 = 18;    // 2º degrau: ~6 s seguidos abaixo de 15
const Q_COOLDOWN_MS = 20000;        // respiro entre duas quedas
function detectarQualidade() {
  const toque = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency || 0;
  if (toque) return mem >= 8 ? 'medio' : 'baixo';
  if ((mem >= 8 && cores >= 8) || (mem == null && cores >= 12)) return 'alto';
  if ((cores >= 4 && (mem == null || mem >= 4)) || mem >= 8) return 'medio';
  return 'baixo';
}
function lerQualidadeSalva() {
  try { const v = JSON.parse(localStorage.getItem(QKEY)); return v && typeof v === 'object' ? v : {}; }
  catch (_) { return {}; }
}
function salvarQualidade(patch) {
  try { localStorage.setItem(QKEY, JSON.stringify({ ...lerQualidadeSalva(), ...patch })); } catch (_) {}
}
// Qualidade explicita (clique manual salvo ou ?qualidade=) e escolha
// do autor: a queda automatica NAO derruba nem grava tetoAuto contra
// ela (26/12/2026: clicava Alto, via a imagem e logo caia pro Baixo,
// com teto de 30 dias vencendo o manual). Juiz automatico so vale p/
// nivel detectado pelo aparelho; quem escolheu, desescolhe no botao.
let qVeioDaUrl = false, qExplicita = false;
function qualidadeInicial() {
  const url = new URLSearchParams(location.search).get('qualidade');
  if (Object.hasOwn(QORDEM, url)) {
    qVeioDaUrl = true; qExplicita = true; return url;
  }
  const salvo = lerQualidadeSalva();
  const valido = v => Object.hasOwn(QORDEM, v) ? v : null;
  let teto = valido(salvo.tetoAuto);
  if (teto && Date.now() - (salvo.ts || 0) > 30 * 864e5) teto = null;
  const manual = valido(salvo.manual);
  if (manual) qExplicita = true;
  const base = manual || detectarQualidade();
  return teto && QORDEM[teto] < QORDEM[base] ? teto : base;
}

const S = {
  centerX: 0, centerZ: 0, yaw: 0.78, pitch: 0.85, dist: 950, distTarget: 950, ready: false,
  targetY: null, camY: null, dtFrame: 0, pisoVarredura: -Infinity, // alvo na altura do terreno + colisão suavizada
  dragging: false, dragPointerId: null, lastX: 0, lastY: 0, velYaw: 0, velPitch: 0, ultimoArrasto: 0,
  keys: {}, joy: null, joyUp: false, joyDown: false,
  pointers: new Map(), pinchStart: 0, pinchCamStart: 0, joyPointerId: null, joyReserva: null,
  audioOn: false, fps: 0, fpsFrames: 0, fpsWindowStart: 0,
  camPos: [0, 700, 0], vistaAtiva: 7, qualidade: qualidadeInicial(), qRuins: 0, qPessimos: 0, qInicio: 0, qViuBom: false, qCooldownAte: 0, qQuedas: 0,
  epoca: epocaInicial(), epocaAnim: false, // Escala do Tempo (item 4/5): época global da construção
  hora: horaInicial(), ciclo: false, // dia-noite fase 1: hora unica, ciclo pausado por padrao
  recorte: null, // recorte 1:1 (frente 1): estadoTransicaoRecorte por frame no frame(), t=0 mapa / 1 recorte
  recorteCelulas: null, // frente 2: {prontas, desejadas, fila, centro} do streaming 3x3 (HUD lê)
  flash: false, flashCarga: 0, // frente 5: godmode/Flash (tecla F/botao) + rampa de aceleracao
  recorteCamY: null, // frente 5: Y suavizado da camera local (desce sem tremer, piso manda)
  camTrans: null, // embarque no dirigivel: yaw/pitch deslizam p/ atras dele (arrasto cancela)
  mapaDestino: null, // cidade tocada no minimapa {nome,wx,wz,escolhido}; null = destino da carga
  pausadoMapa: false, primeiraPessoa: false, pitchOlho: 0, // 1a pessoa a pe (tecla P / ?entrada=kuralis)
  // mapa tela cheia no celular: relogio/fisica/render parados
  // Avatar: nasce pousado em Mandlav sem carga; objetivo inicial e
  // pegar carga do Estado ali e levar a Suralis. ativo=false = camera
  // exploradora livre de sempre (dirigivel continua visivel pousado).
  avatar: { ativo: false, modo: 'dirigivel', wx: -253.6295086, wz: 293.9137798, // = PORTOS[0] (literal: S e extraido por teste sem o bloco)
    vx: 0, vz: 0, altM: 60, vAlt: 0, rumo: 0.78, pousado: true,
    portoPerto: 0, distPortoKm: 0, cargaKg: 0, cargaNome: '',
    origem: 0, destino: 1, entregas: 0, depositoPraca: false,
    depositoKg: 0, depositoNome: '',
    peX: 0, peZ: 0, peRumo: 0, peInclinacao: 0, peBalanco: 0,
    rolagem: 0, velRolagem: 0, compensacao: 0, massaKg: 900, arfagemCarga: 0,
    peVx: 0, peVz: 0 }
};
// Consome o enquadramento guardado pela troca manual de qualidade
// (uma vez so; abertura normal nao tem nada guardado e nasce igual).
(function restaurarCameraSessao() {
  try {
    const salvo = JSON.parse(sessionStorage.getItem('talaroa:camera:v1') || 'null');
    sessionStorage.removeItem('talaroa:camera:v1');
    if (!salvo) return;
    if (isFinite(salvo.centerX)) S.centerX = clamp(salvo.centerX, -520, 520);
    if (isFinite(salvo.centerZ)) S.centerZ = clamp(salvo.centerZ, -520, 520);
    if (isFinite(salvo.yaw)) S.yaw = salvo.yaw;
    if (isFinite(salvo.pitch)) S.pitch = clampPitch(salvo.pitch);
    if (isFinite(salvo.dist)) S.dist = clampDist(salvo.dist);
    if (isFinite(salvo.distTarget)) S.distTarget = clampDist(salvo.distTarget);
    if (Number.isInteger(salvo.vistaAtiva) && VISTAS_FOCO[salvo.vistaAtiva])
      S.vistaAtiva = salvo.vistaAtiva;
    if (isFinite(salvo.hora)) S.hora = ((salvo.hora % 24) + 24) % 24;
    if (isFinite(salvo.epoca)) S.epoca = clamp(salvo.epoca, 0, 1);
  } catch (_) { /* sem storage: abertura normal */ }
})();
// Foto alvo da fatia Kuralis (?foto=kuralis): enquadramento fixo e
// conhecido p/ comparar print a print entre entregas. Vence a sessao
// restaurada; nao grava nada. Coordenada: centro na ancora/praca,
// camera local a 26 m ao sul olhando p/ o norte, 14h, epoca pronta.
if (typeof FOTO_ALVO_KURALIS !== 'undefined' &&
    new URLSearchParams(location.search).get('foto') === FOTO_ALVO_KURALIS.nome) {
  S.centerX = ANCORA_RECORTE.wx; S.centerZ = ANCORA_RECORTE.wz;
  S.dist = S.distTarget = FOTO_ALVO_KURALIS.dist;
  S.yaw = FOTO_ALVO_KURALIS.yaw; S.pitch = FOTO_ALVO_KURALIS.pitch;
  S.hora = FOTO_ALVO_KURALIS.hora; S.ciclo = false;
  S.epoca = FOTO_ALVO_KURALIS.epoca; S.avatar.ativo = false;
}
// Entrada 1a pessoa (?entrada=kuralis): avenida sul -> praca, olho
// 1,7 m, sem boneco na tela. Foto alvo acima continua intacta.
function entrarKuralisPrimeiraPessoa() {
  const e = ENTRADA_KURALIS, a = S.avatar;
  S.centerX = ANCORA_RECORTE.wx + e.x / 1000;
  S.centerZ = ANCORA_RECORTE.wz + e.z / 1000;
  S.dist = S.distTarget = e.dist; S.yaw = e.yaw; S.pitch = 0.12;
  S.pitchOlho = e.pitchOlho; S.hora = e.hora; S.ciclo = false;
  S.epoca = e.epoca; S.flash = false; S.primeiraPessoa = true;
  a.ativo = true; a.modo = 'pe'; a.peX = e.x; a.peZ = e.z;
  a.peRumo = Math.PI; a.peVx = 0; a.peVz = 0;
  document.body.classList.add('avatar-ativo');
  hudMsg.textContent = 'Primeira pessoa em Kuralis — WASD/joystick anda pela avenida sul ate a praca, arraste olha, P volta p/ 3a pessoa, G sai';
  // objetivo atualiza a 3 Hz no updateFps (objetivoEl ainda nao existe no boot)
}
if (typeof ENTRADA_KURALIS !== 'undefined' &&
    new URLSearchParams(location.search).get('entrada') === ENTRADA_KURALIS.nome)
  entrarKuralisPrimeiraPessoa();
// Ilha pequena sem foto/entrada explicitas: abre na vista da folha
// inteira (mar cercando, rio central, Kuralis unica cidade).
else if (typeof modoIlhaPequena !== 'undefined' && modoIlhaPequena &&
    new URLSearchParams(location.search).get('foto') !== 'kuralis') {
  S.centerX = ANCORA_RECORTE.wx; S.centerZ = ANCORA_RECORTE.wz;
  S.dist = S.distTarget = 78; S.yaw = 0.78; S.pitch = 0.72;
  S.hora = 14; S.ciclo = false; S.epoca = 1; S.avatar.ativo = false;
  S.vistaAtiva = 7;
  hudMsg.textContent = 'Ilha pequena temporária — folha com rio central, mar em volta, Kuralis única cidade · ?entrada=kuralis anda na rua · ?ilha=grande volta ao país';
}
// ?hora= vence sessao/foto/entrada: sem isto ?entrada=kuralis&hora=22
// abria 14h (a entrada sobrescrevia a hora inicial). URL e o pedido
// explicito de teste, manda por ultimo.
{ const hUrl = horaDaUrl(); if (hUrl !== null) { S.hora = hUrl; S.ciclo = false; } }
// FPS real: frames contados numa janela móvel de ~333 ms (atualiza ~3 Hz).
// Só números por frame; a string do HUD só é montada na atualização.
function updateFps(now) {
  if (!S.fpsWindowStart) { S.fpsWindowStart = now; return; }
  S.fpsFrames++;
  const elapsed = now - S.fpsWindowStart;
  if (elapsed >= 333) {
    S.fps = Math.round(S.fpsFrames * 1000 / elapsed);
    if (fpsEl) fpsEl.textContent = '· ' + S.fps + ' FPS · ' + QUAL[S.qualidade].rotulo +
      (S.flash ? ' · FLASH' + (S.flashCarga > 0.02 && S.flashCarga < 0.99
        ? ' ' + Math.round(S.flashCarga * 100) + '%' : '') : '') +
      (S.recorte && S.recorte.t > 0.01 ? ' · recorte ' + Math.round(S.recorte.t * 100) + '%' +
        (S.recorteCelulas ? ' · células ' + S.recorteCelulas.prontas + '/' + S.recorteCelulas.desejadas : '') : '') +
      ' · ' + formatarHora(S.hora) + (S.ciclo ? ' ▸' : '');
    if (elapsed < 2000) avaliarQueda(now); // janela longa = aba oculta: exibe, mas não julga
    atualizarObjetivo(); // 3 Hz junto do FPS: km inteiro, sem string por frame
    S.fpsFrames = 0; S.fpsWindowStart = now;
  }
}

function aplicarQualidade(nivel, origem) {
  S.qualidade = nivel; pintarBotoesQualidade();
  if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('q-baixo', nivel === 'baixo'); // D4-8 vinheta
  if (origem === 'manual') {
    salvarQualidade({ manual: nivel, tetoAuto: null, ts: 0 });
    // Geometria so muda no reload, mas a camera nao precisa voltar pra
    // vista geral: guarda o enquadramento (+hora/epoca) na sessao e o
    // boot consome uma vez (restaurarCameraSessao, abaixo do S).
    try {
      sessionStorage.setItem('talaroa:camera:v1', JSON.stringify({
        centerX: S.centerX, centerZ: S.centerZ, yaw: S.yaw, pitch: S.pitch,
        dist: S.dist, distTarget: S.distTarget, vistaAtiva: S.vistaAtiva,
        hora: S.hora, epoca: S.epoca }));
    } catch (_) { /* sem storage: reload como antes */ }
    location.reload();
  }
}
function avaliarQueda(now) {
  if (!S.qInicio) S.qInicio = now; // 1ª janela de FPS: generateWorld/initGL já rodaram
  if (qExplicita || S.qualidade === 'baixo' || document.hidden) {
    S.qRuins = S.qPessimos = 0; return; // escolha explicita nao cai
  }
  if (S.fps >= Q_FPS_BOM) S.qViuBom = true; // provou que aguenta o nível
  const carencia = S.qViuBom ? Q_CARENCIA_MS : Q_CARENCIA_SEM_BOM_MS;
  if (now - S.qInicio < carencia || now < S.qCooldownAte) { S.qRuins = S.qPessimos = 0; return; }
  if (S.fps < Q_FPS_PESSIMO) S.qPessimos++; else S.qPessimos = 0;
  if (S.fps < Q_FPS_RUIM) S.qRuins++;
  else if (S.fps >= Q_FPS_BOM) S.qRuins = Math.max(0, S.qRuins - Q_DESCONTO_BOM);
  // 28–31: mantém o saldo (nem acumula, nem perdoa)
  const limiarRuins = S.qQuedas ? Q_JANELAS_RUINS_2 : Q_JANELAS_RUINS;
  const limiarPessimas = S.qQuedas ? Q_JANELAS_PESSIMAS_2 : Q_JANELAS_PESSIMAS;
  if (S.qRuins >= limiarRuins || S.qPessimos >= limiarPessimas) {
    const novo = S.qualidade === 'alto' ? 'medio' : 'baixo';
    aplicarQualidade(novo, 'auto');
    if (!qVeioDaUrl) salvarQualidade({ tetoAuto: novo, ts: Date.now() });
    S.qQuedas++;
    S.qRuins = S.qPessimos = 0; S.qCooldownAte = now + Q_COOLDOWN_MS;
    const av = document.getElementById('qAviso');
    if (av) { av.textContent = ' · qualidade reduzida para ' + QUAL[novo].rotulo + ' (FPS baixo)'; }
  }
}
// Aba oculta não consome carência (auditoria 2): rAF pausa escondido, mas o
// relógio de qInicio corria — voltar depois de minutos julgava sem carência
// nenhuma, sobre o aquecimento da volta. Ao voltar, julgamento recomeça do
// zero: carência nova e janela de FPS nova (sem FPS fantasma do tempo fora).
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    S.qInicio = 0; S.qRuins = 0; S.qPessimos = 0;
    S.fpsWindowStart = 0; S.fpsFrames = 0;
  }
});
// Instrumentos do HUD: bússola, medidor de altura, pino do joystick e sítio ativo.
const hudEl = id => document.getElementById(id);
const rosaEl = hudEl('rosa'), pinoAltEl = hudEl('medidorPino'), pinoJoyEl = hudEl('joyPino');
const objSetaEl = hudEl('objSeta');
let hudChave = null, hudBotoesSites = null, hudVistaAtiva = -2;
function atualizarInstrumentos() {
  const jx = S.joy ? S.joy.x : 0, jy = S.joy ? S.joy.y : 0;
  // Cidade tocada no minimapa manda na seta; sem ela, porto da carga.
  const alvoPorto = S.mapaDestino ||
    PORTOS[S.avatar.cargaKg > 0 ? S.avatar.destino : S.avatar.origem];
  // Chave numerica comparada campo a campo (sem array/toFixed/join por
  // frame) e botoes das vistas em cache: querySelectorAll + 8
  // setAttribute por frame enquanto a camera anda era trabalho de DOM
  // no caminho quente; agora so escreve quando a vista ativa muda.
  const c = hudChave;
  if (c && Math.abs(c[0]-S.yaw)<0.005 && Math.abs(c[1]-S.pitch)<0.005 &&
      Math.abs(c[2]-S.dist)<0.005 && Math.abs(c[3]-S.centerX)<0.005 &&
      Math.abs(c[4]-S.centerZ)<0.005 && Math.abs(c[5]-jx)<0.005 &&
      Math.abs(c[6]-jy)<0.005 && c[7]===S.vistaAtiva &&
      Math.abs(c[8]-S.avatar.wx)<0.005 && Math.abs(c[9]-S.avatar.wz)<0.005 &&
      Math.abs(c[10]-alvoPorto.wx)<0.005 && Math.abs(c[11]-alvoPorto.wz)<0.005) return;
  if (!hudChave) hudChave = new Array(12);
  hudChave[0]=S.yaw; hudChave[1]=S.pitch; hudChave[2]=S.dist;
  hudChave[3]=S.centerX; hudChave[4]=S.centerZ; hudChave[5]=jx;
  hudChave[6]=jy; hudChave[7]=S.vistaAtiva; hudChave[8]=S.avatar.wx;
  hudChave[9]=S.avatar.wz; hudChave[10]=alvoPorto.wx; hudChave[11]=alvoPorto.wz;
  if (rosaEl) rosaEl.setAttribute('transform', 'rotate(' + (S.yaw * 180 / Math.PI) + ')');
  if (objSetaEl) {
    // Seta do objetivo na bussola: rumo ao porto-alvo relativo ao
    // olhar da camera (norte = -wz). Ajuste de sinal e numero, nao
    // redesenho, se o olho no G52 disser que espelhou.
    const dx = alvoPorto.wx - S.avatar.wx, dz = alvoPorto.wz - S.avatar.wz;
    const rumoAlvo = Math.atan2(dx, -dz);
    const rumoOlhar = Math.atan2(-Math.sin(S.yaw), Math.cos(S.yaw));
    objSetaEl.setAttribute('transform',
      'rotate(' + ((rumoAlvo - rumoOlhar) * 180 / Math.PI) + ')');
  }
  if (pinoAltEl) pinoAltEl.style.bottom = (100 * fracaoMedidor(S.dist)) + '%';
  if (pinoJoyEl) pinoJoyEl.style.transform = 'translate(' + (jx * 32) + 'px,' + (jy * 32) + 'px)';
  const ativa = indiceVistaAtiva(S.centerX, S.centerZ, S.vistaAtiva);
  if (ativa !== hudVistaAtiva) {
    hudVistaAtiva = ativa;
    if (!hudBotoesSites || !hudBotoesSites.length)
      hudBotoesSites = document.querySelectorAll('#sites button');
    hudBotoesSites.forEach((b, i) =>
      b.setAttribute('aria-pressed', i === ativa ? 'true' : 'false'));
  }
}
// Voa pra vista i de VISTAS_FOCO (tecla ou ícone). Centro/yaw/pitch saltam
// (como o centro já saltava); dist suaviza pelo distTarget. Antes do
// initGL (S.ready=false) a distância é ignorada, semântica atual das teclas.
function irParaVista(i) {
  const v = VISTAS_FOCO[i]; if (!v) return;
  if (modoIlhaPequena) { // so Kuralis/folha: vista geral = folha, resto = rua/praca
    const estavaAvatar0 = S.avatar.ativo;
    if (estavaAvatar0) alternarAvatar();
    S.centerX = ANCORA_RECORTE.wx; S.centerZ = ANCORA_RECORTE.wz;
    S.yaw = i === 7 ? 0.78 : 0; S.pitch = i === 7 ? 0.72 : 0.30;
    S.velYaw = 0; S.velPitch = 0; S.vistaAtiva = i;
    if (S.ready) S.distTarget = i === 7 ? 78 : 16;
    hudMsg.textContent = i === 7
      ? 'Folha inteira — mar cercando, rio central, Kuralis única cidade'
      : 'Kuralis — única cidade da ilha pequena';
    return;
  }
  // Pilotando/a pe, o centro segue o avatar a cada frame: saltar pra
  // vista sem desligar fazia a camera voltar sozinha no frame seguinte
  // (e a pe teleportava o personagem). Vista = camera livre, dito no HUD.
  const estavaAvatar = S.avatar.ativo;
  if (estavaAvatar) alternarAvatar();
  S.centerX = clamp(v.wx, -520, 520); S.centerZ = clamp(v.wz, -520, 520);
  S.yaw = v.yaw; S.pitch = clampPitch(v.pitch);
  S.velYaw = 0; S.velPitch = 0; // vista nova não herda o giro do arrasto anterior
  if (S.ready) { S.distTarget = clampDist(v.dist); S.targetY = alvoTerrenoY(S.centerX, S.centerZ, v.dist); }
  S.vistaAtiva = i;
  hudMsg.textContent = v.name + ' — ' + v.role +
    (estavaAvatar ? ' · avatar desligado (botão do dirigível volta a pilotar)' : '');
}
// Controle mínimo e reversível da época (sem UI nova): ,/. ajusta de 5 em
// 5%, T reconstrói a vila do terreno à pronta em ~10 s (moveCamera avança).
function ajustarEpoca(delta) {
  S.epocaAnim = false;
  S.epoca = clamp(S.epoca + delta, 0, 1);
  const era = S.epoca < 0.3 ? 'palafita' : S.epoca < 0.6 ? 'madeira'
    : S.epoca < 0.85 ? 'alvenaria hexagonal' : 'era Tupã';
  hudMsg.textContent = 'Época da vila: ' + Math.round(S.epoca * 100) +
    '% · ' + era + ' · ,/. ajusta · T constrói do zero';
}
// Godmode/Flash (frente 5): alterna o modo e reflete no botao touch/HUD.
// Ligar nao move a camera: so correndo (carga subindo) a velocidade e a
// altitude de retorno entram; desligar decai a carga sem salto.
// Dia-noite fase 1: N/botao #hora liga-pausa o ciclo (24h em 4 min);
// Shift+N avanca 1h e pausa p/ julgar a hora fixa. ?hora= idem na URL.
function alternarCiclo() {
  S.ciclo = !S.ciclo;
  const b = document.getElementById('hora');
  if (b) b.setAttribute('aria-pressed', S.ciclo ? 'true' : 'false');
  hudMsg.textContent = S.ciclo
    ? 'Ciclo dia-noite ligado — ' + formatarHora(S.hora) + ', 24h em 4 min · N/botão pausa'
    : 'Ciclo pausado às ' + formatarHora(S.hora) + ' · N/botão retoma · Shift+N avança 1h';
}
function avancarHora() {
  S.ciclo = false;
  S.hora = (S.hora + 1) % 24;
  const b = document.getElementById('hora');
  if (b) b.setAttribute('aria-pressed', 'false');
  hudMsg.textContent = 'Hora: ' + formatarHora(S.hora) + ' (pausado) · Shift+N avança · N liga o ciclo';
}
function alternarFlash() {
  S.flash = !S.flash;
  const b = document.getElementById('flash');
  if (b) b.setAttribute('aria-pressed', S.flash ? 'true' : 'false');
  hudMsg.textContent = S.flash
    ? 'Flash ligado — corra/voe rápido; no recorte, acelerar sobe de volta ao mapa-mundo · F desliga'
    : 'Flash desligado — descer devagar abre o recorte 1:1';
}
// Avatar: G/botao alterna entre camera exploradora livre e avatar
// (dirigivel no mapa, a pe no recorte pleno). Ativar centra a camera
// no avatar sem teleportar o avatar; desativar devolve a camera livre
// onde ela esta. Objetivo persistente em #objetivo (hudMsg e
// transitorio: vista/epoca/som sobrescrevem).
// Galpao da fibra: patio SE ortogonal (grande) x centro hexagonal
// (98,7,57) com interacao na borda sul (pequena).
const pontoGalpaoFibra = () => modoIlhaPequena ? [98.7, 67] : [96, 96];
const objetivoEl = document.getElementById('objetivo');
let objetivoChave = '';
function textoObjetivo() {
  const a = S.avatar;
  const fmtKm = d => d < 10 ? d.toFixed(1).replace('.', ',') + ' km'
    : Math.round(d) + ' km';
  if (a.modo === 'pe' && a.ativo) {
    const dPraca = Math.hypot(a.peX - 19, a.peZ - 19);
    const dGalpao = Math.hypot(a.peX - pontoGalpaoFibra()[0], a.peZ - pontoGalpaoFibra()[1]);
    const vel = a.peVelMS ? ' · ' + a.peVelMS.toFixed(1).replace('.', ',') + ' m/s' : '';
    if (a.cargaKg > 0 && a.cargaLocal)
      return '◆ Fardo do Estado (' + cargaCostasKg(a.cargaKg) +
        ' kg nas costas) · galpão da fibra a ' + Math.round(dGalpao) + ' m' + vel;
    if (a.cargaKg > 0)
      return '◆ Carga nas costas (' + cargaCostasKg(a.cargaKg) +
        ' kg) · deposite na praça a ' + Math.round(dPraca) + ' m' + vel;
    if (a.depositoPraca)
      return '◆ Carga depositada no ponto do Estado da praça a ' +
        Math.round(dPraca) + ' m · Enter perto dela retira' + vel;
    return '◆ A pé em Kuralis · ponto do Estado na praça a ' +
      Math.round(dPraca) + ' m' + vel;
  }
  // Conserto 23/12: o objetivo diz o que apertar AGORA em cada estado
  // (camera livre nao pilota: joystick move a camera, nao o dirigivel).
  if (!a.ativo && modoIlhaPequena)
    return '◆ Ilha pequena temporária · Kuralis única cidade · botão do avatar anda a pé · ?ilha=grande volta ao país';
  if (!a.ativo)
    return '◆ Toque no botão do dirigível (coluna esquerda) p/ pilotar · ' +
      (a.cargaKg > 0
        ? PORTOS[a.origem].nome + ' → ' + PORTOS[a.destino].nome +
          ' · ' + a.cargaKg + ' kg a bordo'
        : 'carga do Estado em ' + PORTOS[a.origem].nome);
  if (a.cargaLocal)
    return '◆ Fardo de fibra nas costas (' + a.cargaKg +
      ' kg) · desça em Kuralis e entregue no galpão da fibra';
  const voo = ' · alt ' + Math.round(a.altM) + ' m · ' +
    Math.hypot(a.vx, a.vz).toFixed(1).replace('.', ',') + ' km/s';
  if (a.cargaKg > 0) {
    const d = distPortoKm(a, a.destino);
    if (a.pousado && a.portoPerto === a.destino)
      return '◆ Pousado em ' + PORTOS[a.destino].nome +
        ' · botão caixa (ou Enter) entrega a carga';
    if (a.pousado)
      return '◆ Carga a bordo (' + a.cargaKg + ' kg) · empurre o ' +
        'joystick ou segure ↑ p/ decolar rumo a ' + PORTOS[a.destino].nome;
    return '◆ ' + PORTOS[a.origem].nome + ' → ' + PORTOS[a.destino].nome +
      ' · ' + fmtKm(d) + ' · ' + a.cargaKg + ' kg' + voo +
      ' · ↓ devagar perto do porto pousa';
  }
  const d = distPortoKm(a, a.origem);
  if (a.pousado && a.portoPerto === a.origem)
    return '◆ Pousado em ' + PORTOS[a.origem].nome +
      ' · botão caixa (ou Enter) pega a carga do Estado';
  if (a.pousado)
    return '◆ Pousado em ' + PORTOS[a.portoPerto].nome +
      ' · empurre o joystick ou segure ↑ p/ decolar';
  return '◆ Carga do Estado em ' + PORTOS[a.origem].nome + ' · ' +
    fmtKm(d) + voo + ' · ↓ devagar perto do porto pousa';
}
function atualizarObjetivo() {
  if (!objetivoEl) return;
  const texto = textoObjetivo();
  if (texto === objetivoChave) return;
  objetivoChave = texto;
  objetivoEl.textContent = texto;
}
function alternarAvatar() {
  const a = S.avatar;
  a.ativo = !a.ativo;
  if (!a.ativo) S.primeiraPessoa = false;
  const b = document.getElementById('avatar');
  if (b) b.setAttribute('aria-pressed', a.ativo ? 'true' : 'false');
  document.body.classList.toggle('avatar-ativo', a.ativo);
  if (a.ativo) {
    if (S.recorte && S.recorte.t > 0.85) {
      a.modo = 'pe';
      a.peX = S.recorte.centroLocal.x; a.peZ = S.recorte.centroLocal.z;
      hudMsg.textContent = 'Avatar a pé — joystick/WASD anda, carga pesa na subida · G sai';
    } else {
      a.modo = 'dirigivel';
      S.centerX = a.wx; S.centerZ = a.wz;
      // Perseguicao focada: atras do nariz, pitch de cruzeiro, perto o
      // bastante p/ o dirigivel (12 un) preencher a tela. Yaw/pitch
      // deslizam no moveCamera (sem salto); dist ja suaviza sozinha.
      // Camera fica atras: offset = -rumo => yaw = rumo + PI.
      S.camTrans = { yaw: S.yaw + diferencaAngular(a.rumo + Math.PI, S.yaw),
        pitch: 0.34 };
      S.velYaw = 0; S.velPitch = 0;
      if (S.ready) { S.distTarget = 42; }
      hudMsg.textContent = a.pousado
        ? 'Você pilota o dirigível pousado em ' + PORTOS[a.portoPerto].nome +
          ' — empurre o joystick ou segure ↑ p/ decolar · botão caixa pega/entrega'
        : 'Você pilota o dirigível — joystick/WASD voa com deriva, ↑/↓ sobe/desce';
    }
  } else {
    hudMsg.textContent = 'Câmera livre (joystick move a câmera) · botão do dirigível volta a pilotar';
  }
  const teclasEl = document.getElementById('teclas');
  if (teclasEl) {
    if (a.ativo && a.modo === 'dirigivel') {
      teclasEl.innerHTML = 'Arraste: olhar · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> voar · <kbd>↑</kbd> sobe · <kbd>↓</kbd> desce/pousa · <kbd>Shift</kbd> rápido · <kbd>Enter</kbd> pegar/entregar · <kbd>G</kbd> sair · <kbd>N</kbd> dia/noite · <kbd>H</kbd> ocultar';
    } else {
      teclasEl.innerHTML = 'Arraste: olhar · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> voar · <kbd>Q</kbd> sobe · <kbd>E</kbd> desce · <kbd>Shift</kbd> rápido · <kbd>F</kbd> Flash · <kbd>1</kbd>–<kbd>8</kbd> vistas · <kbd>0</kbd> geral · <kbd>T</kbd> construir · <kbd>,</kbd><kbd>.</kbd> época · <kbd>M</kbd> som · <kbd>N</kbd> dia/noite · <kbd>G</kbd> avatar · <kbd>Enter</kbd> pegar/entregar · <kbd>H</kbd> ocultar';
    }
  }
  atualizarObjetivo();
}
function interagirAvatar() {
  const a = S.avatar;
  if (!a.ativo) { alternarAvatar(); return; }
  if (a.modo === 'pe') {
    const dPraca = Math.hypot(a.peX - 19, a.peZ - 19);
    const dGalpao = Math.hypot(a.peX - pontoGalpaoFibra()[0], a.peZ - pontoGalpaoFibra()[1]);
    if (a.cargaKg > 0 && a.cargaLocal && dGalpao <= 9) {
      a.entregas++; a.cargaKg = 0; a.cargaLocal = false; a.cargaNome = '';
      hudMsg.textContent = 'Fardo entregue no galpão da fibra. ' +
        'O Estado agradece. Entregas: ' + a.entregas;
    } else if (a.cargaKg > 0 && !a.cargaLocal && dPraca <= 7) {
      // Guarda kg/nome reais: retirar devolve a MESMA carga (antes
      // depositar 240 kg e retirar criava 120 kg do nada).
      a.depositoPraca = true; a.depositoKg = a.cargaKg;
      a.depositoNome = a.cargaNome; a.cargaKg = 0; a.cargaNome = '';
      hudMsg.textContent = 'Carga depositada no ponto do Estado da praça';
    } else if (a.cargaKg <= 0 && dPraca <= 7 && a.depositoPraca) {
      a.depositoPraca = false;
      a.cargaKg = a.depositoKg > 0 ? a.depositoKg : 120; // save antigo sem kg
      a.cargaNome = a.depositoNome || 'carga do Estado';
      a.depositoKg = 0; a.depositoNome = ''; a.cargaLocal = false;
      hudMsg.textContent = 'Carga retirada do ponto do Estado · leve ao dirigível';
    } else if (a.cargaKg <= 0 && dPraca <= 7) {
      a.cargaKg = 36; a.cargaLocal = true; a.cargaNome = 'fardo de fibra';
      hudMsg.textContent = 'Fardo do Estado nas costas (36 kg) · ' +
        'entregue no galpão da fibra, a sudeste da praça';
    } else {
      hudMsg.textContent = a.cargaLocal
        ? 'Galpão da fibra a ' + Math.round(dGalpao) + ' m · Enter perto dele entrega'
        : 'Ponto do Estado na praça a ' + Math.round(dPraca) +
          ' m · Enter perto dela pega/entrega';
    }
    salvarEntrega(); atualizarObjetivo();
    return;
  }
  if (a.cargaLocal) { // fardo do recorte nao vira carga de porto
    hudMsg.textContent = 'Fardo de fibra é do recorte · desça em Kuralis e entregue no galpão';
    return;
  }
  if (!a.pousado) {
    hudMsg.textContent = 'Voando: ↓ devagar perto de um porto-porta pousa p/ pegar/entregar';
    return;
  }
  if (a.cargaKg <= 0 && a.portoPerto === a.origem) {
    const [nome, kg] = CARGAS_ESTADO[a.entregas % CARGAS_ESTADO.length];
    a.cargaNome = nome; a.cargaKg = kg;
    a.destino = (a.origem + 1) % PORTOS.length;
    hudMsg.textContent = 'Carga a bordo: ' + nome + ' (' + kg +
      ' kg) — destino ' + PORTOS[a.destino].nome +
      ' · empurre o joystick ou segure ↑ p/ decolar';
  } else if (a.cargaKg > 0 && a.portoPerto === a.destino) {
    const porto = PORTOS[a.destino].nome;
    a.entregas++; a.cargaKg = 0; a.cargaNome = '';
    a.origem = a.destino; a.destino = (a.origem + 1) % PORTOS.length;
    hudMsg.textContent = 'Carga entregue em ' + porto +
      '. O Estado agradece. Entregas: ' + a.entregas +
      ' · nova carga aqui mesmo';
  } else {
    hudMsg.textContent = a.cargaKg > 0
      ? 'Destino da carga é ' + PORTOS[a.destino].nome + ', não ' +
        PORTOS[a.portoPerto].nome
      : 'A carga do Estado está em ' + PORTOS[a.origem].nome;
  }
  salvarEntrega();
  atualizarObjetivo();
}

// Persistencia da entrega (padrao da qualidade): so nas transicoes,
// nunca por frame. ?entrega=mandlav-suralis forca a rota p/ teste.
function salvarEntrega() {
  try {
    const a = S.avatar;
    localStorage.setItem('talaroa:entrega:v1', JSON.stringify({
      origem: a.origem, destino: a.destino, cargaKg: a.cargaKg,
      cargaNome: a.cargaNome, cargaLocal: !!a.cargaLocal,
      depositoPraca: !!a.depositoPraca, depositoKg: a.depositoKg || 0,
      depositoNome: a.depositoNome || '',
      entregas: a.entregas, wx: a.wx, wz: a.wz, pousado: a.pousado
    }));
  } catch (e) { /* sem storage: entrega vive na sessao */ }
}
(function restaurarEntrega() {
  const a = S.avatar;
  try {
    const salvo = JSON.parse(localStorage.getItem('talaroa:entrega:v1') || 'null');
    if (salvo && PORTOS[salvo.origem] && PORTOS[salvo.destino]) {
      a.origem = salvo.origem; a.destino = salvo.destino;
      a.cargaKg = isFinite(salvo.cargaKg)
        ? clamp(salvo.cargaKg, 0, 1000) : 0;
      a.cargaNome = salvo.cargaNome || ''; a.cargaLocal = !!salvo.cargaLocal;
      a.depositoPraca = !!salvo.depositoPraca;
      a.depositoKg = isFinite(salvo.depositoKg)
        ? clamp(salvo.depositoKg, 0, 1000) : 0;
      a.depositoNome = salvo.depositoNome || '';
      // Fardo local nao sobrevive ao reload como carga a bordo do
      // dirigivel: volta pra praca, pegavel de novo a pe.
      if (a.cargaLocal) { a.cargaKg = 0; a.cargaNome = ''; a.cargaLocal = false; }
      a.entregas = isFinite(salvo.entregas)
        ? Math.max(0, Math.floor(salvo.entregas)) : 0;
      if (isFinite(salvo.wx) && isFinite(salvo.wz)) {
        a.wx = salvo.wx; a.wz = salvo.wz; a.pousado = !!salvo.pousado;
      }
    }
  } catch (e) { /* idem */ }
  const rota = new URLSearchParams(location.search).get('entrega');
  if (rota) {
    const [de, para] = rota.toLowerCase().split('-');
    const i = PORTOS.findIndex(p => p.nome.toLowerCase() === de);
    const j = PORTOS.findIndex(p => p.nome.toLowerCase() === para);
    if (i >= 0 && j >= 0 && i !== j) {
      a.origem = i; a.destino = j; a.cargaKg = 0; a.cargaLocal = false;
      a.depositoPraca = false; a.depositoKg = 0; a.depositoNome = '';
      a.wx = PORTOS[i].wx; a.wz = PORTOS[i].wz; a.pousado = true;
      a.vx = 0; a.vz = 0; a.altM = AVATAR.altMinM;
    }
  }
})();

// Ancora de pouso em terra firme (conserto 23/12): os centros de vila
// de Mandlav/Suralis e as ancoras provisorias de Vantapo/Vespera caem
// no mar (ou na montanha, Vespera) no heightmap atual — o dirigivel
// pousava sobre a agua. Apos o generateWorld, cada porto desliza p/ o
// ponto de terra firme mais proximo (alt 10..420 m, cercado de terra
// num anel de 7 km, declive baixo); sem terra no raio, fica onde esta.
// Nao muda posicao fina de canone: e o ponto de pouso, nao a cidade —
// e se o heightmap mudar no editor, a ancora se reajusta sozinha.
function ajustarPortosTerra() {
  const a = S.avatar;
  const pertoAntes = portoProximo(a.wx, a.wz).indice;
  for (const p of PORTOS) {
    let melhor = null;
    for (let r = 0; r <= 70; r += 2) {
      const nAng = r === 0 ? 1 : 24;
      for (let k = 0; k < nAng; k++) {
        const t = k / nAng * Math.PI * 2;
        const x = p.wx + Math.cos(t) * r, z = p.wz + Math.sin(t) * r;
        const sPorto = sampleTMap(x, z);
        const alt = sPorto.alt;
        if (alt < 10 || alt > 420 || sPorto.river > 0.20) continue;
        let cercado = true;
        for (let j = 0; j < 8 && cercado; j++) {
          const u = j / 8 * Math.PI * 2;
          if (sampleTMap(x + Math.cos(u) * 7, z + Math.sin(u) * 7).alt < 2)
            cercado = false;
        }
        if (!cercado) continue;
        const declive = Math.max(
          Math.abs(sampleTMap(x + 4, z).alt - sampleTMap(x - 4, z).alt),
          Math.abs(sampleTMap(x, z + 4).alt - sampleTMap(x, z - 4).alt)) / 8;
        const nota = r + Math.abs(alt - 60) * 0.03 + declive * 0.5;
        if (!melhor || nota < melhor.nota) melhor = { nota, x, z };
      }
      if (melhor && r > melhor.nota + 14) break; // anel ja passou do otimo
    }
    if (melhor) { p.wx = melhor.x; p.wz = melhor.z; }
  }
  if (a.pousado) { // estacionado segue a plataforma do porto dele
    a.wx = PORTOS[pertoAntes].wx; a.wz = PORTOS[pertoAntes].wz;
    a.portoPerto = pertoAntes; a.distPortoKm = 0;
  } else {
    const perto = portoProximo(a.wx, a.wz);
    a.portoPerto = perto.indice; a.distPortoKm = perto.distKm;
  }
  atualizarObjetivo();
}

// Som adaptativo (frente 1 do som, 23/12/2026): 5 camadas sintetizadas
// sobre UM buffer de ruido marrom compartilhado (sem asset externo) —
// mar/costa, vento de altitude, mata/varzea, vila do recorte 1:1 e vento
// de velocidade do Flash. Orcamento G52: 21 nos fixos criados uma vez no
// primeiro gesto (autoplay policy: nada soa antes do toque/tecla M),
// mix recalculado a 4 Hz fora do caminho quente e aplicado com
// setTargetAtTime (transicao suave de ganho/filtro, sem alocacao por
// frame; sampleTMap so nessas 4 amostras/s). Desligar rampa o master a
// zero e suspende o contexto; religar retoma os mesmos nos.
let somCamadas = null, somUltimoUpdate = 0, somGeracao = 0;
function criarSomAdaptativo() {
  const AC = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); // ambiente: latencia nao importa, buffer maior = menos CPU
  const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  const master = AC.createGain(); master.gain.value = 0;
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 6;
  master.connect(comp); comp.connect(AC.destination);
  const camada = (rate, tipo, freq, q) => {
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = rate;
    const filt = AC.createBiquadFilter(); filt.type = tipo; filt.frequency.value = freq; filt.Q.value = q;
    const gain = AC.createGain(); gain.gain.value = 0;
    src.connect(filt); filt.connect(gain); gain.connect(master); src.start();
    return { filt, gain };
  };
  const mar = camada(1, 'lowpass', 420, 0.5);       // ressaca grave da costa
  const vento = camada(0.7, 'bandpass', 500, 0.6);   // altitude / mapa aberto
  const mata = camada(1.8, 'highpass', 3200, 0.5);   // folhas e insetos da varzea
  const vila = camada(0.45, 'bandpass', 850, 0.9);   // murmurio proximo do recorte
  const flash = camada(2.4, 'bandpass', 700, 0.7);   // vento de velocidade
  // Dirigivel (25/12/2026): motor = 2 osciladores desafinados em
  // lowpass (ronco grave), helice = ruido em bandpass com tremolo de
  // pas, vento de velocidade = ruido bandpass alto. Pan estereo segue
  // a curva: virar muda lado e timbre. ~10 nos a mais, criados 1x.
  const panDir = AC.createStereoPanner ? AC.createStereoPanner() : null;
  const saidaDir = panDir || master;
  if (panDir) panDir.connect(master);
  const motorGain = AC.createGain(); motorGain.gain.value = 0;
  const motorFilt = AC.createBiquadFilter();
  motorFilt.type = 'lowpass'; motorFilt.frequency.value = 240; motorFilt.Q.value = 2.5;
  motorFilt.connect(motorGain); motorGain.connect(saidaDir);
  const motorOsc = [];
  for (const [tipo, mult] of [['sawtooth', 1], ['square', 0.5], ['sawtooth', 2.01]]) {
    const o = AC.createOscillator(); o.type = tipo; o.frequency.value = 52 * mult;
    const g = AC.createGain(); g.gain.value = mult === 1 ? 0.55 : 0.3;
    o.connect(g); g.connect(motorFilt); o.start();
    motorOsc.push({ o, mult });
  }
  const camadaDir = (rate, tipo, freq, q) => {
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    src.playbackRate.value = rate;
    const filt = AC.createBiquadFilter(); filt.type = tipo;
    filt.frequency.value = freq; filt.Q.value = q;
    const gain = AC.createGain(); gain.gain.value = 0;
    src.connect(filt); filt.connect(gain); gain.connect(saidaDir); src.start();
    return { src, filt, gain };
  };
  const helice = camadaDir(3.1, 'bandpass', 900, 1.1);
  const ventoVel = camadaDir(1.6, 'bandpass', 1400, 0.5);
  // Tremolo das pas: LFO na frequencia do bandpass da helice (o
  // "tu-tu-tu" acelera com o motor no mix).
  const pasLfo = AC.createOscillator(); pasLfo.frequency.value = 7;
  const pasLfoGain = AC.createGain(); pasLfoGain.gain.value = 0;
  pasLfo.connect(pasLfoGain); pasLfoGain.connect(helice.filt.frequency);
  pasLfo.start();
  // LFOs de respiracao: profundidade acompanha o ganho da camada no mix
  // (senao camada zerada vazaria pelo LFO somado ao parametro).
  const lfo = (freq, destino) => {
    const osc = AC.createOscillator(); osc.frequency.value = freq;
    const g = AC.createGain(); g.gain.value = 0;
    osc.connect(g); g.connect(destino.gain.gain); osc.start(); return g;
  };
  return { AC, master, mar, vento, mata, vila, flash,
    marLfo: lfo(0.09, mar), mataLfo: lfo(0.13, mata),
    panDir, motorGain, motorFilt, motorOsc, helice, ventoVel,
    pasLfo, pasLfoGain };
}
// Liga/desliga sincronizado: botao touch #som e tecla M chamam aqui; o
// estado visivel (aria-pressed + icone) e o S.audioOn andam juntos.
function alternarSom() {
  S.audioOn = !S.audioOn;
  somGeracao++; // invalida suspende pendente de um desligar anterior
  const b = document.getElementById('som');
  if (S.audioOn && !somCamadas) {
    try { somCamadas = criarSomAdaptativo(); }
    catch (_) { S.audioOn = false; hudMsg.textContent = 'Som indisponível neste navegador'; }
  }
  if (b) b.setAttribute('aria-pressed', S.audioOn ? 'true' : 'false');
  if (!somCamadas) return;
  const { AC, master } = somCamadas;
  if (S.audioOn) {
    if (AC.state === 'suspended') AC.resume();
    master.gain.setTargetAtTime(0.9, AC.currentTime, 0.4);
    somUltimoUpdate = 0; // mix do contexto atual ja no proximo frame
    hudMsg.textContent = 'Som ligado — mar, mata, vento e vila seguem o lugar · M/botão desliga';
  } else {
    const geracao = somGeracao;
    master.gain.setTargetAtTime(0, AC.currentTime, 0.15);
    setTimeout(() => { if (!S.audioOn && geracao === somGeracao) AC.suspend(); }, 600);
    hudMsg.textContent = 'Som desligado · M ou botão de som liga';
  }
}
// Mapa tela cheia no celular pausa o mundo; o som pausa junto (sem
// isto o motor seguiria no ultimo ganho enquanto o jogador le o mapa).
function pausarSomMapa(pausado) {
  if (!S.audioOn || !somCamadas) return;
  const { AC, master } = somCamadas;
  master.gain.setTargetAtTime(pausado ? 0 : 0.9, AC.currentTime, 0.15);
  if (!pausado) somUltimoUpdate = 0;
}
// Mix por contexto (4 Hz): costa pela altitude baixa/rio, mata pela
// umidade em janela de altitude, vento pela altitude e pela distancia
// da camera, vila pelo t do recorte, Flash pela carga (e abaixa as
// outras camadas). Ganhos somados ficam abaixo do compressor.
function atualizarSomAdaptativo(now) {
  const pilotando = S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash;
  // Pilotando o mix responde a 10 Hz (acelerar/curva audiveis na hora);
  // ambiente segue 4 Hz. Mesmo custo de nos, so parametros.
  if (!S.audioOn || !somCamadas ||
      now - somUltimoUpdate < (pilotando ? 100 : 250)) return;
  somUltimoUpdate = now;
  const c = somCamadas, t = c.AC.currentTime, tc = 0.9;
  const a = S.ready ? sampleTMap(S.centerX, S.centerZ) : { alt: 0, moist: 0.5, river: 0 };
  const rec = S.recorte ? clamp(S.recorte.t, 0, 1) : 0;
  const carga = clamp(S.flashCarga || 0, 0, 1);
  const perto = Math.max(smoothstep(420, 36, S.dist), rec);
  const costa = Math.max(smoothstep(140, 8, a.alt), clamp(a.river, 0, 1) * 0.55);
  const mata = smoothstep(0.34, 0.68, a.moist) * smoothstep(8, 60, a.alt) * smoothstep(1700, 750, a.alt);
  const alto = Math.max(smoothstep(550, 2200, a.alt), smoothstep(320, 1050, S.dist) * 0.55);
  const duck = 1 - 0.55 * carga;
  const gMar = 0.20 * costa * (0.45 + 0.55 * perto) * duck;
  const gMata = 0.06 * mata * (0.30 + 0.70 * perto) * duck;
  c.mar.gain.gain.setTargetAtTime(gMar, t, tc);
  c.marLfo.gain.setTargetAtTime(gMar * 0.45, t, tc);
  c.mar.filt.frequency.setTargetAtTime(340 + 260 * costa, t, tc);
  c.vento.gain.gain.setTargetAtTime((0.035 + 0.13 * alto + 0.05 * carga) * duck, t, tc);
  c.vento.filt.frequency.setTargetAtTime(380 + 700 * alto + 500 * carga, t, tc);
  c.mata.gain.gain.setTargetAtTime(gMata, t, tc);
  c.mataLfo.gain.setTargetAtTime(gMata * 0.5, t, tc);
  c.mata.filt.frequency.setTargetAtTime(2600 + 1200 * rec, t, tc);
  c.vila.gain.gain.setTargetAtTime(0.11 * rec * duck, t, tc);
  c.vila.filt.frequency.setTargetAtTime(700 + 300 * rec, t, tc);
  c.flash.gain.gain.setTargetAtTime(0.22 * carga, t, 0.25);
  c.flash.filt.frequency.setTargetAtTime(650 + 1750 * carga, t, 0.25);
  // --- Dirigivel: motor sobe com o empuxo comandado, helice com
  // empuxo+velocidade, vento com a velocidade, pan/timbre com a curva.
  const av = S.avatar, td = 0.14;
  const empuxo = pilotando ? clamp(av.empuxoNorm || 0, 0, 2.4) : 0;
  const vel = pilotando ? Math.hypot(av.vx, av.vz) : 0; // km/s do mapa
  const velN = clamp(vel / 9, 0, 1.6);
  const subida = pilotando ? clamp(Math.abs(av.vAlt || 0) / 55, 0, 1) : 0;
  const marcha = pilotando ? (av.pousado ? 0.16 : 0.34) : 0; // marcha lenta
  const giro = clamp(marcha + empuxo * 0.55 + subida * 0.25, 0, 1.9);
  const freqMotor = 46 + giro * 58; // ~53 Hz pousado, ~156 Hz a toda
  for (const m of c.motorOsc)
    m.o.frequency.setTargetAtTime(freqMotor * m.mult, t, td);
  c.motorFilt.frequency.setTargetAtTime(200 + giro * 520, t, td);
  c.motorGain.gain.setTargetAtTime(pilotando ? 0.05 + giro * 0.085 : 0, t, td);
  c.helice.gain.gain.setTargetAtTime(
    pilotando ? 0.015 + giro * 0.05 + velN * 0.02 : 0, t, td);
  c.helice.filt.frequency.setTargetAtTime(650 + giro * 950, t, td);
  c.helice.src.playbackRate.setTargetAtTime(2.4 + giro * 1.6, t, td);
  c.pasLfo.frequency.setTargetAtTime(5 + giro * 11, t, td);
  c.pasLfoGain.gain.setTargetAtTime(pilotando ? 160 + giro * 320 : 0, t, td);
  c.ventoVel.gain.gain.setTargetAtTime(0.16 * velN * velN, t, td);
  c.ventoVel.filt.frequency.setTargetAtTime(900 + velN * 1600, t, td);
  // Curva: pan pro lado de dentro + timbre abre/fecha (helice do lado
  // de fora trabalha mais). Rolagem soma um empurrao menor.
  const virada = pilotando ? clamp(av.virada || 0, -1, 1) : 0;
  if (c.panDir) c.panDir.pan.setTargetAtTime(
    clamp(virada * 0.55 - (av.rolagem || 0) * 0.5, -0.8, 0.8), t, td);
  c.motorFilt.Q.setTargetAtTime(2.5 + Math.abs(virada) * 3.5, t, td);
}
// Aba oculta nao gasta bateria tocando: suspende e retoma se estava ligado.
document.addEventListener('visibilitychange', () => {
  if (!somCamadas) return;
  if (document.hidden) somCamadas.AC.suspend();
  else if (S.audioOn) somCamadas.AC.resume();
});
function pintarBotoesQualidade() {
  document.querySelectorAll('#qualidade button').forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.nivel === S.qualidade ? 'true' : 'false'));
}
function showError(msg) {
  errBox.style.display = 'block';
  errBox.textContent = 'Erro: ' + msg;
}
// Atlas procedural estilo Besiege (autoral, canvas na carga, sem imagem externa):
// madeira c/ veios | pedra c/ junta / palha | telha, tiles 256 (Baixo) ou 512.
// Origens UV: madeira (0,0.5) pedra (0.5,0.5) palha (0,0) telha (0.5,0).
const { criarAtlasTexturas, tamanhoAtlasTexturas } = (() => {
  'use strict';

  // Aceita 'baixo'|'medio'|'alto' (com ou sem acento), o objeto QUAL[nivel]
  // (usa .rotulo) ou o tamanho do tile (256/512). Desconhecido cai no Baixo:
  // na dúvida, protege o Moto G52.
  function tamanhoTileAtlas(nivel) {
    if (typeof nivel === 'number') return nivel >= 512 ? 512 : 256;
    const nome = String((nivel && nivel.rotulo) || nivel || 'baixo')
      .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return (nome === 'medio' || nome === 'alto') ? 512 : 256;
  }
  function tamanhoAtlasTexturas(nivel) { return tamanhoTileAtlas(nivel) * 2; }

  // RNG determinístico (mulberry32): mesmo desenho a cada carga, sem
  // Math.random. Semente própria por tile p/ os padrões não se repetirem
  // entre materiais.
  function rngSemeado(semente) {
    let a = semente >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const faixa = (rnd, min, max) => min + rnd() * (max - min);
  const escolher = (rnd, lista) => lista[Math.floor(rnd() * lista.length) % lista.length];

  // Desenha a forma também nas cópias deslocadas de ±T que encostam no tile
  // (o recorte do quadrante, feito em gerarCanvasAtlasTexturas, apara o
  // resto). É isto que torna cada tile repetível sem emenda: o que sai por
  // uma borda entra pela oposta, pixel a pixel. `desenhar` pinta em
  // coordenadas do tile (0..T); cx/cy/raio só decidem quais cópias existem.
  function comWrap(ctx, T, cx, cy, raio, desenhar) {
    for (let dy = -T; dy <= T; dy += T) {
      if (cy + dy + raio < 0 || cy + dy - raio > T) continue;
      for (let dx = -T; dx <= T; dx += T) {
        if (cx + dx + raio < 0 || cx + dx - raio > T) continue;
        ctx.save();
        ctx.translate(dx, dy);
        desenhar();
        ctx.restore();
      }
    }
  }

  // Mancha pintada: elipse chapada translúcida, o "pincel" do visual.
  function mancha(ctx, T, rnd, cores, alfaMin, alfaMax, raioMin, raioMax) {
    const cx = rnd() * T, cy = rnd() * T;
    const rx = faixa(rnd, raioMin, raioMax), ry = rx * faixa(rnd, 0.45, 0.9);
    const rot = rnd() * Math.PI, cor = escolher(rnd, cores);
    ctx.globalAlpha = faixa(rnd, alfaMin, alfaMax);
    ctx.fillStyle = cor;
    comWrap(ctx, T, cx, cy, Math.max(rx, ry), () => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  // Salpico fino (grão de pedra/telha): pontinhos que quebram o chapado.
  function salpicos(ctx, T, s, rnd, quantidade, cores, alfa) {
    for (let i = 0; i < quantidade; i++) {
      const cx = rnd() * T, cy = rnd() * T, r = faixa(rnd, 0.8, 2.2) * s;
      ctx.globalAlpha = faixa(rnd, alfa * 0.4, alfa);
      ctx.fillStyle = escolher(rnd, cores);
      comWrap(ctx, T, cx, cy, r, () => {
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
  }

  // Linha ondulada vertical de ponta a ponta. O seno tem número inteiro de
  // ciclos no tile, então x(y=0) === x(y=T) com a mesma inclinação: emenda
  // vertical invisível. Estende um pouco além das bordas p/ a ponta do traço
  // não deixar marca; o recorte apara.
  function linhaVerticalOndulada(ctx, T, xBase, amp, ciclos, fase) {
    const passo = T / 32, margem = T / 16;
    ctx.beginPath();
    for (let y = -margem; y <= T + margem; y += passo) {
      const x = xBase + amp * Math.sin((y / T) * Math.PI * 2 * ciclos + fase);
      if (y === -margem) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Idem na horizontal (junta de palha, veio deitado se um dia precisar).
  function linhaHorizontalOndulada(ctx, T, yBase, amp, ciclos, fase) {
    const passo = T / 32, margem = T / 16;
    ctx.beginPath();
    for (let x = -margem; x <= T + margem; x += passo) {
      const y = yBase + amp * Math.sin((x / T) * Math.PI * 2 * ciclos + fase);
      if (x === -margem) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function retanguloArredondado(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // --- Madeira: 4 tábuas verticais, veios ondulados, nós concêntricos. -----
  function pintarMadeira(ctx, T, rnd) {
    const s = T / 256; // escala do traço: mesma composição em 256 e 512
    ctx.fillStyle = '#8f6238';
    ctx.fillRect(0, 0, T, T);
    const tabuas = 4, larg = T / tabuas;
    const tons = ['#96683c', '#8a5c34', '#9c6f40', '#916339'];
    for (let i = 0; i < tabuas; i++) { // tom próprio por tábua (4 divide o tile)
      ctx.fillStyle = tons[i % tons.length];
      ctx.fillRect(i * larg, 0, larg, T);
    }
    for (let i = 0; i < 22; i++)
      mancha(ctx, T, rnd, ['#7c5029', '#a57647', '#6f4623'], 0.08, 0.16, 18 * s, 52 * s);
    // Veios: linhas verticais onduladas dentro de cada tábua.
    for (let i = 0; i < tabuas; i++) {
      for (let j = 0; j < 15; j++) {
        const x = i * larg + faixa(rnd, 0.06, 0.94) * larg;
        const escuro = rnd() < 0.72;
        ctx.strokeStyle = escuro ? '#6b4423' : '#b98a56';
        ctx.globalAlpha = faixa(rnd, 0.18, 0.42);
        ctx.lineWidth = faixa(rnd, 0.9, 2.4) * s;
        const amp = faixa(rnd, 1.5, 4.5) * s, ciclos = 1 + Math.floor(rnd() * 3);
        const fase = rnd() * Math.PI * 2;
        comWrap(ctx, T, x, T / 2, amp + ctx.lineWidth, () =>
          linhaVerticalOndulada(ctx, T, x, amp, ciclos, fase));
      }
      // Uma faixa larga e suave por tábua (variação de veio grosso).
      const x = i * larg + faixa(rnd, 0.25, 0.75) * larg;
      ctx.strokeStyle = '#77502c';
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = faixa(rnd, 7, 13) * s;
      const amp = faixa(rnd, 2, 5) * s, fase = rnd() * Math.PI * 2;
      comWrap(ctx, T, x, T / 2, amp + ctx.lineWidth, () =>
        linhaVerticalOndulada(ctx, T, x, amp, 1, fase));
    }
    ctx.globalAlpha = 1;
    // Nós: anéis elípticos em volta de um centro escuro.
    for (let i = 0; i < 3; i++) {
      const cx = (Math.floor(rnd() * tabuas) + faixa(rnd, 0.3, 0.7)) * larg;
      const cy = rnd() * T, rx = faixa(rnd, 5, 9) * s, ry = rx * faixa(rnd, 1.4, 1.9);
      comWrap(ctx, T, cx, cy, ry * 2.2, () => {
        for (let anel = 3; anel >= 1; anel--) {
          ctx.strokeStyle = '#6b4423';
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1.6 * s;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * (0.55 + anel * 0.5), ry * (0.55 + anel * 0.5), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#4e3016';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.45, ry * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.globalAlpha = 1;
    // Poros: risquinhos verticais curtos.
    for (let i = 0; i < 220; i++) {
      const cx = rnd() * T, cy = rnd() * T, comp = faixa(rnd, 4, 11) * s;
      const desvio = faixa(rnd, -1, 1) * s; // sorteado fora: cópias do wrap idênticas
      ctx.strokeStyle = rnd() < 0.6 ? '#6f4623' : '#c49a68';
      ctx.globalAlpha = faixa(rnd, 0.15, 0.35);
      ctx.lineWidth = 1.1 * s;
      comWrap(ctx, T, cx, cy, comp, () => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - comp / 2);
        ctx.lineTo(cx + desvio, cy + comp / 2);
        ctx.stroke();
      });
    }
    ctx.globalAlpha = 1;
    // Junta das tábuas por cima de tudo: sulco escuro + fio de luz ao lado.
    // Com wrap: a junta em x=0 também pinta a metade que cai em x=T.
    for (let i = 0; i < tabuas; i++) {
      const x = i * larg, fase = i * 1.7;
      ctx.strokeStyle = '#54371c';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3 * s;
      comWrap(ctx, T, x, T / 2, 4 * s, () =>
        linhaVerticalOndulada(ctx, T, x, 1.2 * s, 2, fase));
      ctx.strokeStyle = '#c49a68';
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.4 * s;
      comWrap(ctx, T, x + 3.2 * s, T / 2, 4 * s, () =>
        linhaVerticalOndulada(ctx, T, x + 3.2 * s, 1.2 * s, 2, fase));
    }
    ctx.globalAlpha = 1;
  }

  // --- Pedra: blocos aparelhados com junta de argamassa escura. ------------
  function pintarPedra(ctx, T, rnd) {
    const s = T / 256;
    ctx.fillStyle = '#4c4741'; // argamassa aparece nas juntas
    ctx.fillRect(0, 0, T, T);
    for (let i = 0; i < 16; i++)
      mancha(ctx, T, rnd, ['#3f3b36', '#5a544c'], 0.10, 0.20, 14 * s, 44 * s);
    const fileiras = 4, alt = T / fileiras, larg = T / 2, junta = 7 * s;
    const tons = ['#8d8a82', '#7f7d76', '#98938a', '#86817a', '#918c80'];
    // Fileira ímpar deslocada de meio bloco; 4 fileiras (par) e bloco de T/2
    // fazem o padrão fechar nos dois eixos.
    for (let f = 0; f < fileiras; f++) {
      const desloc = (f % 2) * (larg / 2);
      for (let b = -1; b < 2; b++) {
        const x = b * larg + desloc + junta / 2, y = f * alt + junta / 2;
        const w = larg - junta, h = alt - junta, r = 9 * s;
        const tom = escolher(rnd, tons);
        comWrap(ctx, T, x + w / 2, y + h / 2, Math.max(w, h) / 2, () => {
          ctx.fillStyle = tom;
          retanguloArredondado(ctx, x, y, w, h, r);
          ctx.fill();
          // Chanfro pintado: luz em cima/esquerda, sombra embaixo/direita.
          ctx.lineWidth = 3 * s;
          ctx.strokeStyle = '#b5b0a4'; ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.moveTo(x + r, y + 2 * s); ctx.lineTo(x + w - r, y + 2 * s);
          ctx.moveTo(x + 2 * s, y + r); ctx.lineTo(x + 2 * s, y + h - r);
          ctx.stroke();
          ctx.strokeStyle = '#55524b'; ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.moveTo(x + r, y + h - 2 * s); ctx.lineTo(x + w - r, y + h - 2 * s);
          ctx.moveTo(x + w - 2 * s, y + r); ctx.lineTo(x + w - 2 * s, y + h - r);
          ctx.stroke();
          ctx.globalAlpha = 1;
        });
      }
    }
    for (let i = 0; i < 26; i++)
      mancha(ctx, T, rnd, ['#6e6a62', '#a8a398', '#7a766c'], 0.08, 0.16, 12 * s, 40 * s);
    salpicos(ctx, T, s, rnd, 520, ['#5d5a53', '#b0ab9e', '#6e6a62'], 0.35);
    // Trincas finas e quebradas.
    for (let i = 0; i < 5; i++) {
      let px = rnd() * T, py = rnd() * T;
      const pontos = [[px, py]];
      const passos = 4 + Math.floor(rnd() * 4);
      for (let p = 0; p < passos; p++) {
        px += faixa(rnd, -16, 16) * s; py += faixa(rnd, 4, 18) * s;
        pontos.push([px, py]);
      }
      ctx.strokeStyle = '#4a4741';
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.3 * s;
      comWrap(ctx, T, pontos[0][0], pontos[0][1], T * 0.22, () => {
        ctx.beginPath();
        pontos.forEach(([qx, qy], idx) => idx ? ctx.lineTo(qx, qy) : ctx.moveTo(qx, qy));
        ctx.stroke();
      });
    }
    ctx.globalAlpha = 1;
  }

  // --- Palha: feixes de fios com camadas e sombra de sobreposição. ---------
  function pintarPalha(ctx, T, rnd) {
    const s = T / 256;
    ctx.fillStyle = '#b98a3e';
    ctx.fillRect(0, 0, T, T);
    const camadas = 4, alt = T / camadas;
    const tons = ['#c19344', '#b98a3e', '#c99c4c', '#b3853a'];
    for (let i = 0; i < camadas; i++) {
      ctx.fillStyle = tons[i % tons.length];
      ctx.fillRect(0, i * alt, T, alt);
    }
    for (let i = 0; i < 18; i++)
      mancha(ctx, T, rnd, ['#9a712e', '#d9ad4f', '#8f6527'], 0.10, 0.18, 16 * s, 48 * s);
    // Fios: traços curtos quase verticais (sentido da água do telhado),
    // levemente inclinados, do claro ao escuro.
    const fios = ['#e3c06a', '#d9ad4f', '#c4933c', '#8f6527', '#f0d488', '#a87c33'];
    for (let i = 0; i < 460; i++) {
      const cx = rnd() * T, cy = rnd() * T;
      const comp = faixa(rnd, 0.10, 0.24) * T, incl = faixa(rnd, -0.16, 0.16);
      const dx = Math.sin(incl) * comp, dy = Math.cos(incl) * comp;
      ctx.strokeStyle = escolher(rnd, fios);
      ctx.globalAlpha = faixa(rnd, 0.35, 0.8);
      ctx.lineWidth = faixa(rnd, 1.8, 3.4) * s;
      comWrap(ctx, T, cx, cy, comp / 2, () => {
        ctx.beginPath();
        ctx.moveTo(cx - dx / 2, cy - dy / 2);
        ctx.lineTo(cx + dx / 2, cy + dy / 2);
        ctx.stroke();
      });
    }
    ctx.globalAlpha = 1;
    // Separação dos feixes: sulcos verticais suaves a cada T/8.
    for (let i = 0; i < 8; i++) {
      const x = i * T / 8, fase = i * 2.3;
      ctx.strokeStyle = '#7d5a22';
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 3 * s;
      comWrap(ctx, T, x, T / 2, 5 * s, () =>
        linhaVerticalOndulada(ctx, T, x, 2 * s, 2, fase));
    }
    ctx.globalAlpha = 1;
    // Sombra onde a camada de cima sobrepõe a de baixo + franja de pontas
    // cruzando a linha (para baixo = para o beiral). A linha em y=0/T é a
    // mesma nos dois lados da emenda.
    for (let i = 0; i < camadas; i++) {
      const y = i * alt, fase = i * 1.9;
      ctx.strokeStyle = '#6e4f1c';
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 7 * s;
      comWrap(ctx, T, T / 2, y + 4 * s, 8 * s, () =>
        linhaHorizontalOndulada(ctx, T, y + 4 * s, 2 * s, 3, fase));
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2 * s;
      for (let j = 0; j < 34; j++) {
        const cx = rnd() * T, comp = faixa(rnd, 7, 15) * s;
        const desvio = faixa(rnd, -2, 2) * s; // fora do wrap: cópias idênticas
        ctx.strokeStyle = escolher(rnd, fios);
        comWrap(ctx, T, cx, y, comp, () => {
          ctx.beginPath();
          ctx.moveTo(cx, y - comp * 0.3);
          ctx.lineTo(cx + desvio, y + comp * 0.7);
          ctx.stroke();
        });
      }
    }
    ctx.globalAlpha = 1;
  }

  // --- Telha: fileiras de peças terracota com borda arredondada. -----------
  function pintarTelha(ctx, T, rnd) {
    const s = T / 256;
    ctx.fillStyle = '#5d3426'; // fundo escuro = sulco entre peças
    ctx.fillRect(0, 0, T, T);
    const fileiras = 4, colunas = 4;
    const alt = T / fileiras, larg = T / colunas, junta = 4 * s;
    const tons = ['#b65a38', '#a94f30', '#c0663f', '#9c4a2e', '#b15533'];
    // Fileira ímpar deslocada de meia peça; 4x4 fecha o padrão nos dois eixos.
    // Cada peça vive dentro da sua fileira (borda arredondada + sombra logo
    // abaixo, ainda na fileira) para a emenda vertical ser exata.
    for (let f = 0; f < fileiras; f++) {
      const desloc = (f % 2) * (larg / 2);
      for (let c = -1; c < colunas; c++) {
        const x = c * larg + desloc + junta / 2, y = f * alt + junta / 2;
        const w = larg - junta, h = alt - junta;
        const tom = escolher(rnd, tons);
        comWrap(ctx, T, x + w / 2, y + h / 2, Math.max(w, h) / 2, () => {
          // Corpo da peça: retângulo com a base em arco (ponta da telha).
          ctx.fillStyle = tom;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y);
          ctx.lineTo(x + w, y + h - h * 0.30);
          ctx.quadraticCurveTo(x + w, y + h, x + w / 2, y + h);
          ctx.quadraticCurveTo(x, y + h, x, y + h - h * 0.30);
          ctx.closePath();
          ctx.fill();
          // Curvatura da peça canal: luz no meio, sombra nas laterais.
          ctx.fillStyle = '#e08a5c'; ctx.globalAlpha = 0.20;
          ctx.fillRect(x + w * 0.38, y, w * 0.24, h * 0.82);
          ctx.fillStyle = '#6e3520'; ctx.globalAlpha = 0.22;
          ctx.fillRect(x, y, w * 0.16, h * 0.82);
          ctx.fillRect(x + w * 0.84, y, w * 0.16, h * 0.82);
          // Borda inferior: sombra da sobreposição + fio de luz logo acima.
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = '#4e2818';
          ctx.lineWidth = 3.4 * s;
          ctx.beginPath();
          ctx.moveTo(x + 1 * s, y + h - h * 0.30);
          ctx.quadraticCurveTo(x + 1 * s, y + h - 1 * s, x + w / 2, y + h - 1 * s);
          ctx.quadraticCurveTo(x + w - 1 * s, y + h - 1 * s, x + w - 1 * s, y + h - h * 0.30);
          ctx.stroke();
          ctx.globalAlpha = 0.30;
          ctx.strokeStyle = '#eda173';
          ctx.lineWidth = 1.6 * s;
          ctx.beginPath();
          ctx.moveTo(x + 3 * s, y + h - h * 0.34);
          ctx.quadraticCurveTo(x + 3 * s, y + h - 5 * s, x + w / 2, y + h - 5 * s);
          ctx.quadraticCurveTo(x + w - 3 * s, y + h - 5 * s, x + w - 3 * s, y + h - h * 0.34);
          ctx.stroke();
          ctx.globalAlpha = 1;
        });
      }
    }
    for (let i = 0; i < 20; i++)
      mancha(ctx, T, rnd, ['#8a4028', '#cd7346', '#7c3a24'], 0.08, 0.15, 10 * s, 34 * s);
    salpicos(ctx, T, s, rnd, 260, ['#7c3a24', '#e09a6c', '#8a4028'], 0.3);
  }

  // Pinta o atlas inteiro num canvas novo. Devolve { canvas, tile, atlas }
  // para depuração (ex.: abrir o canvas numa aba); o uso normal é
  // criarAtlasTexturas, que faz o upload e não retém o canvas.
  function gerarCanvasAtlasTexturas(nivel) {
    const tile = tamanhoTileAtlas(nivel), atlas = tile * 2;
    const canvas = document.createElement('canvas');
    canvas.width = atlas;
    canvas.height = atlas;
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Posição no canvas: madeira/pedra em cima, palha/telha embaixo
    // (com o flip do upload, isso vira as origens UV documentadas no topo).
    const quadrantes = [
      [pintarMadeira, 0, 0, 0x4D4144],
      [pintarPedra, tile, 0, 0x504544],
      [pintarPalha, 0, tile, 0x50414C],
      [pintarTelha, tile, tile, 0x54454C]
    ];
    for (const [pintar, ox, oy, semente] of quadrantes) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, tile, tile);
      ctx.clip(); // nada vaza para o quadrante vizinho
      ctx.translate(ox, oy);
      pintar(ctx, tile, rngSemeado(semente));
      ctx.restore();
    }
    return { canvas, tile };
  }

  // Gera o atlas e devolve a textura WebGL pronta: RGBA8, mipmaps gerados,
  // REPEAT nos dois eixos, filtro trilinear e anisotropia se houver extensão
  // (4x no Baixo, até 8x no Médio/Alto — telhado em ângulo rasante agradece).
  // Restaura o binding e o UNPACK_FLIP_Y anteriores: chamar no initGL não
  // perturba a detailTex nem o pós-processamento.
  function criarAtlasTexturas(gl, nivel) {
    if (!gl) throw new Error('criarAtlasTexturas: contexto WebGL ausente');
    const { canvas, tile } = gerarCanvasAtlasTexturas(nivel);
    const tex = gl.createTexture();
    const anterior = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const flipAnterior = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); // topo do canvas = v=1
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipAnterior);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) {
      const teto = tile >= 512 ? 8 : 4;
      const maximo = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(teto, maximo));
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, anterior);
    return tex;
  }

  return { criarAtlasTexturas, tamanhoAtlasTexturas };
})();

function initGL(note) {
  hudMsg.textContent = note;
  // Medio/Alto: cena resolve MSAA no FBO e pos e um quad — AA do
  // framebuffer padrao seria segundo resolve tela cheia a toa.
  // Baixo (sem pos) mantem o AA do canvas, e o AA dele.
  const gl = canvas.getContext('webgl2', { alpha: false, stencil: false,
    antialias: !QUAL[S.qualidade].pos });
  if (!gl) throw new Error('sem WebGL2 neste navegador');
  // Luz do shade assado (vertice/chao local): fixa na fase 1, sem
  // relight. O sol do ceu/nevoa/agua/casa vem da tinta (tintaDia).
  const SOL_DIR = [-0.458, 0.815, -0.356]; // normalize(-0.45,0.8,-0.35)
  // Locations da tinta por programa + set unico: todo useProgram passa
  // por setTinta(U, tinta) e nenhum sistema le a hora por conta propria.
  const locsSombra = p => ({
    sombraTex: gl.getUniformLocation(p, 'uSombraTex'),
    sombraMat: gl.getUniformLocation(p, 'uSombraMat'),
    sombraForca: gl.getUniformLocation(p, 'uSombraForca'),
    sombraTexel: gl.getUniformLocation(p, 'uSombraTexel'),
    sombraTaps: gl.getUniformLocation(p, 'uSombraTaps') });
  const locsTinta = p => ({ ambiente: gl.getUniformLocation(p, 'uAmbiente'),
    horizonte: gl.getUniformLocation(p, 'uHorizonte'),
    zenite: gl.getUniformLocation(p, 'uZenite'),
    nevoaAlta: gl.getUniformLocation(p, 'uNevoaAlta'),
    ceuBaixo: gl.getUniformLocation(p, 'uCeuBaixo'),
    ceuAlto: gl.getUniformLocation(p, 'uCeuAlto'),
    solTinta: gl.getUniformLocation(p, 'uSolTinta'),
    solForca: gl.getUniformLocation(p, 'uSolForca'),
    noite: gl.getUniformLocation(p, 'uNoite'),
    janela: gl.getUniformLocation(p, 'uJanela'),
    lacunaEixo: gl.getUniformLocation(p, 'uLacunaEixo'),
    lacunaProj: gl.getUniformLocation(p, 'uLacunaProj') });
  function setTinta(U, tinta) {
    // Uniform persiste no programa: hora/tom iguais ao ultimo envio =
    // nada a subir (padrao 14h pausado nao paga 12 uploads x 7 programas
    // por frame; ciclo ligado muda a hora e envia como antes).
    if (U._tintaHora === tinta.hora && U._tintaTom === tinta.tom) return;
    U._tintaHora = tinta.hora; U._tintaTom = tinta.tom;
    gl.uniform3fv(U.solDir, tinta.solDir); gl.uniform1f(U.tom, tinta.tom);
    if (U.lacunaEixo) gl.uniform2fv(U.lacunaEixo, tinta.lacunaEixo);
    if (U.lacunaProj) gl.uniform2fv(U.lacunaProj, tinta.lacunaProj);
    if (U.ambiente) gl.uniform3fv(U.ambiente, tinta.ambiente);
    if (U.horizonte) gl.uniform3fv(U.horizonte, tinta.horizonte);
    if (U.zenite) gl.uniform3fv(U.zenite, tinta.zenite);
    if (U.nevoaAlta) gl.uniform3fv(U.nevoaAlta, tinta.nevoaAlta);
    if (U.ceuBaixo) gl.uniform3fv(U.ceuBaixo, tinta.ceuBaixo);
    if (U.ceuAlto) gl.uniform3fv(U.ceuAlto, tinta.ceuAlto);
    if (U.solTinta) gl.uniform3fv(U.solTinta, tinta.solTinta);
    if (U.solForca) gl.uniform1f(U.solForca, tinta.solForca);
    if (U.noite) gl.uniform1f(U.noite, tinta.noite);
    if (U.janela) gl.uniform1f(U.janela, tinta.janela);
  }
  // Horizonte unico: nevoa e ceu leem a MESMA funcao, entao a linha do
  // horizonte casa por construcao. uTom = tomUmido(centro): barlavento
  // de Kuralis quente-umido; fora da fatia, base mais azul e sol menos
  // quente (bioma seco nao lava). Separado do GLSL_NEVOA p/ o ceu nao
  // carregar nevoa/feixe que nao usa (string GLSL nao minifica).
  // Dia-noite fase 1: uniforms da tinta (tintaDia na CPU, um parametro
  // S.hora). Declarados aqui p/ todo programa herdar; quem nao usa, o
  // compilador otimiza fora e a location vem null (setTinta pula).
  // uHorizonte ja traz o tom umido; as 14h tudo e a cor aprovada.
  const GLSL_HORIZONTE = `
  uniform vec3 uSolDir; uniform float uTom;
  uniform vec3 uAmbiente; uniform vec3 uHorizonte; uniform vec3 uZenite;
  uniform vec3 uNevoaAlta; uniform vec3 uCeuBaixo; uniform vec3 uCeuAlto;
  uniform vec3 uSolTinta; uniform float uSolForca;
  uniform float uNoite; uniform float uJanela;
  vec3 corHorizonte(float sol){
    return mix(uHorizonte, vec3(1.00,0.85,0.62) * uSolTinta,
      sol * mix(0.38, 0.52, uTom) * uSolForca); // teto: horizonte nao estoura branco (print 07:47)
  }`;
  // Luz hemisférica local (auditoria Gemini C1-3): sol quente x sombra
  // azulada do ceu + bounce do chao, reusando uniforms da tinta (zero
  // uniform novo). Substitui o ambiente cinza neutro (0,50+0,62*diff)
  // que achatava rua/casa/mata no mesmo valor as 14h. Numeros do
  // auditor: parede em sombra ~[0,29,0,40,0,48], face ao sol ~1,0
  // quente; noite preserva leitura azul (ceu escuro + luar + piso).
  const GLSL_LUZ_LOCAL = `
  vec3 iluminarHemisferio(vec3 albedo, vec3 n){
    float ndl = max(dot(n, uSolDir), 0.0) * uSolForca;
    float ndlLua = max(dot(n, -uSolDir), 0.0) * 0.28 * uNoite;
    float hemi = n.y * 0.5 + 0.5;
    vec3 ceuFill = mix(uCeuBaixo, uCeuAlto, hemi) * mix(0.45, 0.56, uNoite);
    vec3 bounce = mix(vec3(0.28, 0.24, 0.16), vec3(0.20, 0.26, 0.14), uTom)
      * (1.0 - hemi) * uSolForca * 0.55;
    // Item 6: sol dourado do barlavento (espelho calorSolKuralis)
    vec3 sol = vec3(1.20 + 0.14 * uTom, 0.98 - 0.04 * uTom,
      0.70 - 0.22 * uTom) * uSolTinta * ndl * 1.08;
    vec3 crep = uSolTinta * vec3(0.22, 0.14, 0.06) * uSolForca
      * (1.0 - smoothstep(0.15, 0.60, uSolDir.y)); // crepusculo quente (F1)
    vec3 luar = vec3(0.68, 0.78, 0.96) * ndlLua;
    vec3 baseNoite = uAmbiente * 0.22 * uNoite;
    return albedo * (ceuFill + bounce + sol + crep + luar + baseNoite);
  }
  // Oclusao de contato analitica (auditoria Gemini C1-5): junta com o
  // solo escurece nos 3 niveis, custo ~0 (1 smoothstep). vLocalY =
  // altura do vertice sobre a base da instancia, em metros.
  float contatoAO(float yLocal){
    return mix(0.60, 1.0, smoothstep(0.0, 1.60, yLocal)); // item 6: contato mais fundo/largo
  }`;
  // Shadow map local (C1-5, so Medio/Alto; Baixo usa blob instanciado
  // e uSombraForca=0 corta tudo no gate uniforme). 1 tap Medio, cruz
  // PCF 5 taps Alto. Bias do auditor contra acne/peter-panning.
  const GLSL_SOMBRA_LOCAL = `
  uniform sampler2D uSombraTex; uniform mat4 uSombraMat;
  uniform float uSombraForca; uniform float uSombraTexel;
  uniform float uSombraTaps;
  float sombraLocal(vec3 wpos, vec3 n){
    if (uSombraForca < 0.01) return 0.0;
    vec4 sp = uSombraMat * vec4(wpos, 1.0);
    vec3 pc = sp.xyz / sp.w * 0.5 + 0.5;
    if (pc.x < 0.0 || pc.x > 1.0 || pc.y < 0.0 || pc.y > 1.0 ||
        pc.z > 1.0) return 0.0;
    float bias = max(0.004 * (1.0 - max(dot(n, uSolDir), 0.0)), 0.0012);
    vec2 offs[5] = vec2[5](vec2(0.0), vec2(1.0, 0.0), vec2(-1.0, 0.0),
      vec2(0.0, 1.0), vec2(0.0, -1.0));
    float soma = 0.0;
    for (int i = 0; i < 5; i++) {
      if (i > 0 && uSombraTaps < 1.5) break;
      soma += step(pc.z - bias,
        texture(uSombraTex, pc.xy + offs[i] * uSombraTexel).r);
    }
    return soma / (uSombraTaps > 1.5 ? 5.0 : 1.0) * uSombraForca;
  }`;
  const GLSL_NEVOA = `${GLSL_HORIZONTE}
  uniform vec3 uCamPos; uniform vec2 uNevoaFaixa;
  uniform float uLuz; uniform float uTempo;
  // Recorte 1:1 (frente 1): uRecorte=(t, veu) do estadoTransicaoRecorte,
  // uAncora=centro de Kuralis em km do mapa. Quem desenha geometria local
  // (metros) reusa nevoa() com uCamPos/uNevoaFaixa NAS UNIDADES DA CENA;
  // uRecorte e o mesmo nos dois regimes. fadeSimbolo espelha
  // RECORTE.fadeSimboloKm (18-44 km): casa/arvore-simbolo perto da ancora
  // dissolve p/ a cor do horizonte conforme t sobe; o terreno/oceano do
  // mapa apaga na mesma faixa no fragmento dele (apagaMapa, t 0,25-0,60)
  // p/ nao vazar pelo alfa do crossfade atras do chao local.
  uniform vec2 uRecorte; uniform vec2 uAncora;
  uniform vec2 uLacunaEixo; uniform vec2 uLacunaProj; // precomputados na CPU (tintaDia)
  float fadeSimbolo(vec3 wpos){
    // Gate uniforme: fora da troca (t=0, regime normal) nem a distancia
    // e calculada por fragmento; resultado identico (fator zero).
    return uRecorte.x > 0.001
      ? uRecorte.x * (1.0 - smoothstep(18.0, 44.0, distance(wpos.xz, uAncora)))
      : 0.0;
  }
  // Lacunas da copa: projeta o ponto ao longo do sol ate um plano de
  // copa (y=10) e le faixas onduladas nesse plano — o padrao desliza
  // com a altura na direcao do sol, que e o que faz o feixe inclinar
  // atraves de copa/telhado sem volumetria. Deriva lenta = vento na copa.
  float lacunaCopa(vec3 wpos){
    vec2 eixo = uLacunaEixo;
    vec2 perp = vec2(-eixo.y, eixo.x);
    vec2 q = wpos.xz + (10.0 - wpos.y) * uLacunaProj;
    float a = dot(q, perp), b = dot(q, eixo);
    float onda = sin(a * 1.55 + sin(b * 0.32 + uTempo * 0.05) * 1.9 + uTempo * 0.03);
    if (uLuz > 0.65) onda = onda * 0.72 + 0.28 * sin(a * 3.35 - b * 0.55 - uTempo * 0.04); // 2a oitava so Medio/Alto
    float lac = smoothstep(0.05, 0.95, 0.5 + 0.5 * onda);
    return lac * lac;
  }
  vec3 nevoa(vec3 col, vec3 wpos){
    vec3 vd = wpos - uCamPos;
    float dist = length(vd);
    vec3 dir = vd / max(dist, 0.001);
    // Height fog: wpos.y e km (alt m x 0,001) — limiares antigos
    // (0-55) eram da era do exagero 12x e estavam mortos. Vale
    // baixo +10%, neutro ~0,63 km, serra/Monte Kura -28%.
    float dens = 0.00038 * mix(1.10, 0.72, smoothstep(0.06, 1.9, wpos.y));
    dens *= 1.0 + uRecorte.y * 14.0; // era 36: lavava a aproximacao (prints 26/12) // veu do meio da troca: esconde a mudanca de escala
    float f = 1.0 - exp(-dist * dens);
    f *= smoothstep(uNevoaFaixa.x, uNevoaFaixa.y, dist); // faixa = faixaNevoa(S.dist)
    f = min(f, 0.92);
    float sd = max(dot(dir, uSolDir), 0.0); float sol = sd * sd * sd; sol *= sol; // pow(x,6) sem SFU
    vec3 cor = corHorizonte(sol);
    cor = mix(cor, uNevoaAlta, smoothstep(0.9, 3.2, wpos.y) * 0.45);
    // D4-5/D2: perspectiva aerea no mapa — longe azula por canal,
    // mesmo f3 do recorte (N1), em vez de cor de horizonte chapada.
    vec3 f3 = min(f * vec3(0.90, 1.0, 1.18), vec3(0.86));
    vec3 saida = mix(col, cor, f3);
    // Feixe de sol (sky rays analitico, espelho de intensidadeFeixe):
    // forward scattering contra a luz + piso de luz salpicada de costas
    // p/ o sol; morre alto (serra/neve), longe (vista geral) e sobre
    // agua (glitter ja e o feixe do mar). Aditivo pre-grade, por cima
    // do rebatimento assado, sem tocar nele.
    float alinh = 0.30 + 0.70 * smoothstep(0.05, 0.75, dot(dir, uSolDir));
    float altura = 1.0 - smoothstep(7.0, 30.0, wpos.y);
    float distFade = smoothstep(4.0, 26.0, dist) * (1.0 - smoothstep(300.0, 650.0, dist));
    if (uLuz > 0.01 && altura > 0.01 && distFade > 0.01) {
      float u = (wpos.x - wpos.z) * 0.70710678, v = (wpos.x + wpos.z) * 0.70710678;
      float du = (u - 100.0) / 150.0, dv = (v - 215.0) / 95.0;
      float foco = 0.12 + 0.88 * exp(-(du * du + dv * dv)); // fatia de Kuralis
      float agua = clamp((col.b - col.r - 0.12) * 6.0, 0.0, 1.0);
      float mata = clamp((col.g - col.r) * 3.2, 0.0, 1.0) * (1.0 - agua); // mata assada na cor
      float raio = uLuz * alinh * altura * distFade * foco * (0.22 + 0.78 * mata)
        * (1.0 - agua * 0.85) * (0.55 + 0.45 * clamp(f * 2.2, 0.0, 1.0)) * lacunaCopa(wpos);
      saida += vec3(1.00, 0.82, 0.52) * uSolTinta * raio * 0.55;
    }
    return saida;
  }`;
  const GLSL_GRADE = `
  vec3 saturacao(vec3 c, float s){
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(lum), c, s);
  }
  vec3 grade(vec3 c){
    // Exposicao/saturacao domadas (f3): 1.35 + 1.12/1.06 empurravam o canal
    // dominante p/ o ombro do ACES por canal, girando o matiz (rio 208->190
    // ciano eletrico, encosta verde-limao fluorescente no Moto G52). A paleta
    // dos biomas ja vem pre-compensada p/ estes valores; nao subir sem
    // revalidar os limites de saturacao em test_besiege.mjs.
    // F2 (Claude) + curva S na luminancia (Abyssal Garden W_POST)
    c = saturacao(c * 1.05, 1.05);
    c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
    float l0 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float lS = mix(l0, l0 * l0 * (3.0 - 2.0 * l0), 0.45);
    c *= lS / max(l0, 0.0001);
    c = mix(c, vec3(lS), smoothstep(0.55, 1.0, lS) * 0.10);
    c = mix(vec3(lS), c, 0.96) + vec3(0.006, 0.002, 0.0);
    // D4-5/D3: split-tone — sombra fria, luz quente (vale 14h e noite).
    c *= mix(vec3(0.96, 0.99, 1.05), vec3(1.04, 1.01, 0.95), smoothstep(0.15, 0.75, lS));
    c = max(c, vec3(0.014, 0.024, 0.040));
    return pow(clamp(c, 0.0, 1.0), vec3(0.96));
  }`;
  const GLSL_ATLAS = `
  uniform sampler2D uAtlas; uniform float uAtlasTexel;
  vec3 amostraAtlas(vec2 origem, vec2 uvLocal, vec2 repeticoes){
    vec2 escala = repeticoes * (0.5 - uAtlasTexel);
    vec2 uv = origem + uAtlasTexel * 0.5 + fract(uvLocal * repeticoes) * escala;
    return textureGrad(uAtlas, uv, dFdx(uvLocal) * escala, dFdy(uvLocal) * escala).rgb;
  }`;
  // Água estilo Far Cry (item 1/5 da fila de 22/12/2026): lógica Gerstner/
  // glitter/espuma das skills MengTo adaptada ao WebGL2 próprio — sem
  // Three.js, sem asset, sem draw call novo (mesmo programa do terreno:
  // oceano, mesh global e patch). Vertex: 2 swells longos de Gerstner
  // (lambda 31/17 km, únicos que a grade do Baixo — célula ~3,9 km global,
  // patch pior de longe — amostra sem facetar). Fragmento: derivada
  // analítica de 3-4 ondas p/ normal, glitter especular do sol, fresnel
  // de céu, espuma em renda na margem/quebra. Substitui o trio de noise
  // antigo (glint+foam+flow = 3 noises/pixel de água) por 1 noise + 1 tap
  // da textura de detalhe já existente: custo por pixel contido no Baixo,
  // que ainda pula a 4ª onda (vento<=0,5). Direção: alísios de SE sopram
  // p/ NW = (-0,707,-0,707), a mesma do balanço das árvores; na costa SE
  // de Kuralis a onda entra na praia (surf), não sai dela.
  const vs = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  layout(location=2) in vec4 aMat; // (declive, alt m, neve, foz) — world.js, igual nos 2 meshes
  layout(location=3) in float aRio; // mascara/profundidade do rio (0..1) em qualquer altitude
  uniform mat4 mvp; uniform float time; uniform float vento;
  out vec3 vcol; out vec3 vpos; out vec4 vmat; out float vrio;
  vec3 ondaGerstner(vec2 xz, vec2 dir, float k, float amp, float vel, float q){
    float fase=k*dot(dir,xz)-vel*time;
    return vec3(q*amp*dir.x*cos(fase), amp*sin(fase), q*amp*dir.y*cos(fase));
  }
  void main(){
    vcol=col; vmat=aMat; vrio=aRio; vec3 p=pos;
    bool agua=col.b>col.r+0.12 && col.b>col.g;
    // Só mar dentro do mapa: rio (vrio>0) e quad do oceano (+-4000, sem
    // vértice p/ deslocar) ficam parados; o fragmento dá normal/fluxo/glitter.
    if(agua && aRio<0.08 && pos.y<0.008 && abs(pos.x)<520.0 && abs(pos.z)<520.0){
      float amp=mix(0.6,1.1,vento); // QUAL.vento: Baixo mar calmo, Alto mar vivo
      p+=ondaGerstner(pos.xz,vec2(-0.7071,-0.7071),0.20,0.050*amp,0.55,0.38);
      p+=ondaGerstner(pos.xz,vec2(-0.94,-0.34),0.37,0.022*amp,0.78,0.30);
    }
    vpos=p; gl_Position=mvp*vec4(p,1.0);
  }`;
  const fs = `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vpos; in vec4 vmat; in float vrio; uniform sampler2D detail; uniform float time; uniform float vento; uniform float uGrade; uniform float uTerreno; out vec4 o;
  ${GLSL_NEVOA}${GLSL_GRADE}
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  // Derivada analítica da onda de Gerstner: devolve (dY/dx, dY/dz, crista).
  // O denominador 1-0,32*sin afia a crista e alarga o vale (assinatura
  // Gerstner) sem custo de geometria; declive é exagerado de propósito
  // nas ondas curtas — é ele que faz o glitter, não a altura real.
  vec3 derivadaOnda(vec2 xz, vec2 dir, float k, float declive, float vel, float peso){
    float fase=k*dot(dir,xz)-vel*time;
    float s=sin(fase);
    float agudo=1.0/(1.0-0.32*s);
    return vec3(dir*declive*cos(fase)*agudo, peso*(0.5+0.5*s)*agudo);
  }
  void main(){
    vec2 sp=gl_FragCoord.xy;
    float longeDet=smoothstep(280.0,750.0,length(uCamPos-vpos));
    float det=texture(detail,vpos.xz*0.004).a*0.45+(texture(detail,vpos.xz*0.03).b*0.35+texture(detail,vpos.xz*0.22).b*0.2)*(1.0-0.85*longeDet); // tiling some de longe (mar pontilhado)
    vec3 col=vcol*(0.92+0.16*det);
    vec3 luar=vec3(0.0);
    // D4-2 (Claude): corte de declive 0,42-0,68 apagava o rio na parede
    // da calha escavada; 0,70-0,90 mantem o canal sem pintar paredao
    // (declive 1,0 = 160 m/km segue seco). Longe o limiar baixa: a
    // 1,18 km/px o Talavai de 8,3 km le como fio de 7 px.
    float kRioLonge=smoothstep(300.0,1400.0,length(uCamPos-vpos));
    float ehRio=smoothstep(mix(0.08,0.02,kRioLonge),mix(0.26,0.10,kRioLonge),vrio)
      *(1.0-smoothstep(0.70,0.90,vmat.x));
    bool ehMarCol=vcol.b>vcol.r+0.12 && vcol.b>vcol.g;
    if(vmat.y>0.0 && ehRio<0.999){
      // Material de paisagem por pixel (espelho de mascarasTerreno):
      // rocha exposta por declive, areia/molhado por altura sobre a
      // agua, neve ja misturada no canto (altitude+declive+face S/SW
      // do Kura em world.js) so ganha grao/sombra azulada aqui. Alvos
      // escalam pela luminancia do canto: shade assado do global e cor
      // crua do patch mantem a relacao com o entorno (sem costura nova).
      float detT=det;
      if(uTerreno>0.75) detT=detT*0.75+noise(vpos.xz*0.55)*0.25*(1.0-0.85*longeDet); // 1 oitava so Medio/Alto (Baixo=0,7 nao passa: limiar era 0,65 e ligava no G52)
      float d=vmat.x+(detT-0.5)*0.16;
      float a=vmat.y+(detT-0.5)*7.0;
      float mRocha=smoothstep(0.26,0.55,d)*0.78*smoothstep(8.0,60.0,vmat.y)*(1.0-vmat.z*0.85);
      float mMolhado=(1.0-smoothstep(1.5,9.0,a))*smoothstep(-2.0,0.5,a);
      float mMolhadoRio=smoothstep(0.03,0.20,vrio)*(1.0-ehRio);
      float mAreia=(1.0-smoothstep(20.0,52.0,a))*smoothstep(2.0,10.0,a)*0.55*(1.0-vmat.w*0.35);
      float lum=dot(vcol,vec3(0.2126,0.7152,0.0722));
      float escala=clamp(lum/0.38,0.30,1.02); // teto ~1: areia/neve ja claras nao estouram
      // Detalhe contido por nivel e por material: mata/grama grao forte,
      // areia/neve grao fraco. Baixo (0,7) = amplitude de antes (+-0,08).
      float grao=1.0+(detT-0.5)*0.22*uTerreno*mix(1.0,0.45,max(mAreia,vmat.z));
      col=vcol*grao;
      vec3 corAreia=mix(vec3(0.93,0.78,0.52),vec3(0.36,0.29,0.20),vmat.w)*escala;
      col=mix(col,corAreia*grao,mAreia);
      // D4-2: margem clara de areia na faixa vrio 0,02-0,08 — separa o
      // jade (lum ~0,24) da varzea (~0,39) na vista alta.
      float mMargemAreia=smoothstep(0.02,0.05,vrio)*(1.0-smoothstep(0.05,0.08,vrio))
        *(1.0-ehRio)*(1.0-smoothstep(0.55,0.80,vmat.x));
      col=mix(col,corAreia*grao,mMargemAreia*0.85);
      // Rocha com estrato sutil por altitude (Conan/Ark): faixa larga,
      // quebrada pelo detalhe, sem virar zebra.
      float estrato=0.94+0.10*sin(vmat.y*0.045+detT*3.0);
      vec3 corRocha=mix(vec3(0.48,0.40,0.32),vec3(0.45,0.42,0.40),smoothstep(1700.0,2600.0,vmat.y))*escala*estrato;
      col=mix(col,corRocha*grao,mRocha);
      // Margem molhada: escurece e esfria a areia/pedra na linha d'agua e beira de rio.
      col=mix(col,col*vec3(0.52,0.60,0.64),max(mMolhado*0.85,mMolhadoRio*0.90));
      // Neve: sombra azulada nos graos baixos do detalhe, sem empurrar
      // b-r p/ a faixa da agua no canto (deteccao ja foi em vcol).
      col=mix(col,col*vec3(0.96,0.99,1.02),vmat.z*(1.0-detT)*0.5);
      if(uTerreno>0.75&&vmat.z>0.01) col+=vmat.z*pow(noise(vpos.xz*2.7),8.0)*0.10; // brilho de gelo Medio/Alto, so onde ha neve
    }
    if(ehRio>0.005 || (ehMarCol && vpos.y<0.018)){
      float mar=ehMarCol ? (1.0-smoothstep(0.007,0.018,vpos.y))*(1.0-ehRio) : 0.0;
      float pesoAgua=clamp(mar+ehRio,0.0,1.0);
      float raso=clamp((vcol.g-0.32)/0.20,0.0,1.0);
      vec3 V=uCamPos-vpos; float dCam=length(V); V/=max(dCam,0.001);
      float marFade=clamp(135.0/max(dCam,1.0),0.06,1.0); // longe: corta moire em todas as ondas
      float chopFade=marFade*marFade;
      vec2 fluxo=vec2(0.7071,-0.7071); // correnteza NE rumo a Barra do Talavai
      vec2 perp=vec2(0.7071,0.7071);
      float forca=mix(0.6,1.1,vento)*mix(0.70,1.0,mar);
      vec3 ondaRio=vec3(0.0);
      vec3 ondaMar=vec3(0.0);
      if(ehRio>0.005){
        // Far Cry 4: agua esmeralda-jade profunda (zero ciano estourado, zero cisalhamento).
        float prof=smoothstep(0.18,0.88,vrio);
        float caustica=1.0;
        if(uTerreno>0.75 && prof<0.92 && dCam<260.0){
          vec2 uvC=vpos.xz*0.42-fluxo*(time*0.55);
          caustica=0.92+0.16*noise(uvC)*(1.0-prof)*(1.0-smoothstep(120.0,260.0,dCam));
        }
        vec3 corRasa=vec3(0.08,0.31,0.28)*caustica;
        vec3 corFunda=vec3(0.015,0.11,0.17);
        vec3 corRio=mix(corRasa,corFunda,prof);
        corRio=mix(corRio,vec3(0.07,0.20,0.19),vmat.w*0.58);
        col=mix(col,corRio,ehRio);
        float dRio=smoothstep(0.10,0.26,vmat.x)*(1.0-smoothstep(0.32,0.50,vmat.x));
        float agRio=(1.0+dRio*0.65)*marFade;
        ondaRio=derivadaOnda(vpos.xz,fluxo,0.30,0.11*agRio,1.45,0.42)
               +derivadaOnda(vpos.xz,vec2(0.922,-0.387),0.82,0.11*agRio*marFade,2.05,0.34);
        if(vento>0.5) ondaRio+=derivadaOnda(vpos.xz,vec2(0.354,-0.935),1.65,0.09*chopFade,2.65,0.24);
      }
      if(mar>0.005){
        ondaMar=derivadaOnda(vpos.xz,vec2(-0.7071,-0.7071),0.20,0.10*marFade,0.55,0.34)
               +derivadaOnda(vpos.xz,vec2(-0.94,-0.34),0.55,0.13*marFade,0.95,0.28)
               +derivadaOnda(vpos.xz,vec2(-0.34,-0.94),1.35,0.15*chopFade,1.55,0.22);
        if(vento>0.5) ondaMar+=derivadaOnda(vpos.xz,vec2(-0.83,-0.55),3.10,0.12*chopFade,2.40,0.16);
      }
      vec3 onda=mix(ondaRio,ondaMar,mar/max(pesoAgua,1e-4));
      vec2 slope=onda.xy*forca;
      float crista=clamp(onda.z,0.0,1.15);
      vec3 N=normalize(vec3(-slope.x,1.0,-slope.y));
      col*=mix(1.0,0.97+0.20*(max(dot(N,uSolDir),0.0)-max(uSolDir.y,0.0)),pesoAgua);
      // Fresnel: contido no rio e atenuado a noite (evita halo ciano neon).
      float fv=1.0-max(dot(N,V),0.0); float fres=0.03+0.97*fv*fv*fv*fv*fv;
      vec3 ceu=mix(uCeuBaixo,uCeuAlto,clamp(N.y*0.5,0.0,1.0));
      float fresRio=clamp(fres*mix(0.24,0.44,uSolForca),0.0,0.44)*ehRio;
      float fresMar=clamp(fres*0.65,0.0,0.65)*mar;
      col=mix(col,ceu,clamp(fresRio+fresMar,0.0,0.65));
      // Glitter solar seguro p/ Adreno: contido no rio (evita estouro branco no bloom das 14h).
      vec3 Hs=V+uSolDir; Hs/=max(length(Hs),1e-4);
      float ndh=max(dot(N,Hs),1e-4);
      // Vista geral: glitter pow260 em onda periodica vira grade de
      // elipses (print Alto 26/12). Longe fica so o brilho largo.
      float glitterFade=1.0-smoothstep(220.0,520.0,dCam);
      float brilhoSol=pow(ndh,260.0)*mix(0.48,1.55,mar)*glitterFade
        +pow(ndh,34.0)*mix(0.05,0.16,mar)*(0.35+0.65*glitterFade);
      col+=vec3(1.0,0.89,0.68)*uSolTinta*uSolForca*min(brilhoSol,mix(0.55,2.0,mar))*pesoAgua;
      // Caminho da lua (lua = -solDir): prateado, somado pos-ambiente em luar.
      if(uNoite>0.01){
        vec3 Hl=V-uSolDir; Hl/=max(length(Hl),1e-4);
        float ndhL=max(dot(N,Hl),1e-4);
        luar=vec3(0.75,0.82,0.95)*uNoite*(pow(ndhL,260.0)*0.85+pow(ndhL,34.0)*0.10)*mix(0.55,1.0,mar)*pesoAgua;
      }
      if(ehRio>0.005){
        // Espuma fina so em corredeiras suaves e bordas (sem pintar paredao de branco).
        float profR=smoothstep(0.20,0.88,vrio);
        float corr=smoothstep(0.10,0.24,vmat.x)*(1.0-smoothstep(0.32,0.50,vmat.x))*profR;
        float margemRio=smoothstep(0.18,0.30,vrio)*(1.0-smoothstep(0.30,0.46,vrio));
        float estria=noise(vec2(dot(vpos.xz,perp)*0.65,dot(vpos.xz,fluxo)*0.16-time*1.15));
        float espumaRio=clamp((corr*0.65+margemRio*0.32)*smoothstep(0.56,0.86,estria),0.0,0.46)
          *ehRio*(1.0-smoothstep(120.0,420.0,dCam));
        col=mix(col,vec3(0.76,0.88,0.87),espumaRio*mix(0.35,1.0,uSolForca));
      }
      if(mar>0.005){
        float renda=noise(vpos.xz*0.85+vec2(time*0.22))*0.65
                   +texture(detail,vpos.xz*0.045+vec2(time*0.006)).b*0.35;
        float banda=0.5+0.5*sin(time*0.85-raso*16.0+renda*5.0);
        float margem=smoothstep(0.68,0.96,raso)*smoothstep(0.35,0.85,banda);
        float quebra=smoothstep(0.78,1.05,crista)*(0.25+0.75*raso);
        float espuma=clamp(margem*0.95+quebra*0.75,0.0,1.0)
                    *smoothstep(0.38,0.72,renda)*mar*(1.0-smoothstep(120.0,520.0,dCam));
        col=mix(col,vec3(0.94,0.98,1.0),espuma*0.82);
      }
    }
    // Ilha lavada na vista geral (print Alto): contraste de terra
    // antes da nevoa, sem mexer forca/cor alvo do pendulo.
    if(vmat.y>0.0 && ehRio<0.5){
      float lumT=dot(col,vec3(0.2126,0.7152,0.0722));
      col=mix(vec3(lumT),col,1.16)*0.96;
    }
    col=col*uAmbiente+luar; // tinta global pos-material, pre-nevoa
    col=nevoa(col,vpos);
    // Recorte 1:1: o mapa-mundo (terreno/oceano em km) nao tinha fade —
    // vazava pelo alfa do crossfade e aparecia como agua/terra atras do
    // chao local. Apaga p/ a cor do horizonte perto da ancora conforme t
    // sobe (mesma faixa 18-44 km do fadeSimbolo); longe da ancora e com
    // t baixo o mapa fica intacto.
    float apagaMapa = uRecorte.x > 0.25
      ? smoothstep(0.25, 0.60, uRecorte.x) * (1.0 - smoothstep(18.0, 44.0, distance(vpos.xz, uAncora)))
      : 0.0; // gate uniforme: t baixo nao paga distancia por fragmento
    col = mix(col, corHorizonte(0.2), apagaMapa * 0.96);
    if(uGrade>0.5) col=grade(col);
    float dith=(hash(sp)-0.5)/255.0;
    o=vec4(col+dith*uGrade,1.0);
  }`;
  const tfs = `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vpos; in vec2 vuv; in float vtronco; in float vr;
  uniform float alpha; uniform float uGrade; uniform float modo; uniform float uLodTipo; out vec4 o;
  ${GLSL_NEVOA}${GLSL_GRADE}${GLSL_ATLAS}
  void main(){
    vec3 col=vcol;
    if(modo>0.5 && vtronco>0.5) col=amostraAtlas(vec2(0.0,0.5),vuv,vec2(2.0,1.0))*vcol*1.5;
    col*=uAmbiente;
    if(modo>0.5) col=mix(col,corHorizonte(0.2),fadeSimbolo(vpos)*0.88);
    col=nevoa(col,vpos);
    if(uGrade>0.5) col=grade(col);
    float aOut=alpha;
    if(modo<0.5 && uLodTipo>1.5 && uLodTipo<2.5) aOut*=(1.0-smoothstep(0.25,1.0,vr)); // nuvem: borda macia sem disco rigido
    if(aOut<0.01) discard;
    o=vec4(col,aOut);
  }`;
  const tvs = `#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec4 inst; layout(location=2) in vec3 icol;
  uniform mat4 mvp; uniform float time; uniform float vento; uniform float modo;
  uniform vec3 uCamPos; uniform vec4 uLod; uniform float uLodTipo;
  out vec3 vcol; out vec3 vpos; out vec2 vuv; out float vtronco; out float vr;
  void main(){
    vr = clamp(length(pos.xz), 0.0, 1.0);
    // LOD: uLod=(perto,longe,piso,some). Arvore (tipo 0) e cortada por celula
    // na CPU; nuvem(2)/passaro(1)/pluma(3) por hash estavel da instancia —
    // nuvem hasheia o cluster de 3 p/ nao desmanchar o aglomerado.
    float distInst = distance(inst.xyz, uCamPos);
    float imp = smoothstep(uLod.x, uLod.y, distInst);
    if (uLodTipo > 0.5) {
      float fracao = 1.0 - (1.0 - uLod.z) * imp;
      if (distInst > uLod.y) fracao *= 1.0 - smoothstep(uLod.y, uLod.w, distInst);
      float hid = (uLodTipo > 1.5 && uLodTipo < 2.5)
        ? floor(float(gl_InstanceID) / 3.0) : float(gl_InstanceID);
      if (fract(hid * 0.6180339887) >= fracao) {
        vcol = vec3(0.0); vpos = inst.xyz; vuv = vec2(0.0); vtronco = 0.0;
        gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return;
      }
    }
    float species=inst.w<0.0?floor(-inst.w/10.0):0.0;
    float size=abs(inst.w)-species*10.0;
    vec3 p=pos*size;
    if(species>0.5 && species<1.5){ p.xz*=0.45; p.y*=1.9; }
    else if(species>1.5 && species<2.5){ p.xz*=0.7; p.y*=1.35; }
    else if(species>2.5){ p.xz*=1.5; p.y*=0.55; }
    // Sem impostor na arvore do mapa (26/12/2026): tamanho real nao
    // achata/alarga p/ leitura; nuvem/passaro/pluma encolhem um pouco.
    if (modo < 0.5) p *= mix(1.0, 0.75, imp);
    vec3 col=icol; vtronco=0.0; vuv=vec2(0.0);
    if(modo>0.5){
      float h1=fract(float(gl_InstanceID)*0.6180339887);
      float h2=fract(float(gl_InstanceID)*0.7548776662);
      float grad=clamp((pos.y-0.45)/1.0,0.0,1.0);
      col=icol*mix(0.72,1.28,grad);
      col=mix(vec3(dot(col,vec3(0.3333))),col,1.08);
      col*=0.88+0.24*h1;
      col=mix(col,col*vec3(1.10,1.02,0.82),h2*0.55);
      float tronco=step(pos.y,0.56)*step(length(pos.xz),0.13);
      vec3 corTronco=(species>0.5&&species<1.5)?vec3(0.46,0.33,0.19)
                    :(species>1.5&&species<2.5)?vec3(0.24,0.15,0.09):vec3(0.38,0.24,0.12);
      col=mix(col,corTronco*(0.85+0.30*h1),tronco);
      vtronco=tronco;
      vuv=tronco>0.5?vec2(atan(pos.z,pos.x)/6.2831853+0.5, clamp(pos.y/0.55,0.0,1.0)):vec2(0.0); // atan so no tronco (fs so le vuv nele)
      float peso=pow(clamp(pos.y/1.45,0.0,1.0),2.0);
      float fase=dot(inst.xz,vec2(-0.7071,-0.7071))*0.085-time*1.7;
      float rajada=sin(fase)+(vento>0.99?0.45*sin(fase*2.7+1.3):0.0);
      p.xz+=vec2(-0.7071,-0.7071)*rajada*0.10*size*peso*vento;
    }
    p+=inst.xyz;
    vcol=col; vpos=p; vec4 q=mvp*vec4(p,1.0); gl_Position=q;
  }`;
  function sh(type, src) { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function prog(v, f) { const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
  const terrainProg = prog(vs, fs);
  const terrainU = { mvp: gl.getUniformLocation(terrainProg, 'mvp'), detail: gl.getUniformLocation(terrainProg, 'detail'), time: gl.getUniformLocation(terrainProg, 'time'), vento: gl.getUniformLocation(terrainProg, 'vento'),
    camPos: gl.getUniformLocation(terrainProg, 'uCamPos'), solDir: gl.getUniformLocation(terrainProg, 'uSolDir'), grade: gl.getUniformLocation(terrainProg, 'uGrade'), nevoaFaixa: gl.getUniformLocation(terrainProg, 'uNevoaFaixa'),
    luz: gl.getUniformLocation(terrainProg, 'uLuz'), tempo: gl.getUniformLocation(terrainProg, 'uTempo'), tom: gl.getUniformLocation(terrainProg, 'uTom'),
    terreno: gl.getUniformLocation(terrainProg, 'uTerreno'),
    recorte: gl.getUniformLocation(terrainProg, 'uRecorte'), ancora: gl.getUniformLocation(terrainProg, 'uAncora'),
    ...locsTinta(terrainProg) };
  const atlasTex = criarAtlasTexturas(gl, S.qualidade);
  const atlasTexel = 1 / tamanhoAtlasTexturas(S.qualidade);
  const detailTex = (() => {
    const N = S.qualidade === 'alto' ? 512 : 256;
    const data = TalaroaDetailTex.buildDetailRGBA(N);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
  })();
  // Ceu procedural pelo raio real da camera (base fwd/right/up do mat4):
  // gradiente por elevacao do raio, disco/halo na direcao SOL_DIR de
  // verdade (gira com yaw/pitch, o depth da serra o esconde) e horizonte
  // da mesma corHorizonte da nevoa (GLSL_HORIZONTE). Disco pre-grade >1:
  // o grade unico (ACES) rola o ombro e o pos do Medio/Alto floresce dele.
  const skyProg = prog(`#version 300 es
  layout(location=0) in vec2 p; out vec2 uv;
  void main(){ uv=p; gl_Position=vec4(p,1.0,1.0); } // fundo exato: frame desenha o ceu apos os opacos (LEQUAL), so onde nada cobriu`,
  `#version 300 es
  precision highp float; in vec2 uv; uniform float uGrade;
  uniform vec3 uFwd; uniform vec3 uRight; uniform vec3 uUp;
  uniform float uAspect; uniform float uTanFov; out vec4 o;
  uniform sampler2D uDetail; uniform float uTempo; // N2 (D3)
  ${GLSL_HORIZONTE}${GLSL_GRADE}
  void main(){
    vec3 dir=normalize(uFwd+uRight*(uv.x*uAspect*uTanFov)+uUp*(uv.y*uTanFov));
    float cosSol=dot(dir,uSolDir);
    float cs6=max(cosSol,0.0); cs6=cs6*cs6*cs6; vec3 horizonte=corHorizonte(cs6*cs6);
    float elev=clamp(dir.y,0.0,1.0);
    vec3 zeniteDia=mix(uZenite,vec3(0.16,0.44,0.84),clamp(uSolForca*0.72,0.0,0.72));
    vec3 col=mix(horizonte,zeniteDia,pow(elev,0.55)); // faixa de horizonte estreita, sem lavado
    if(dir.y>0.01){ // nuvens procedurais macias (dia: branco-dourado / noite: azul-escuro)
      // N2 (D3 Claude): nuvem da detailTex residente (4 taps no lugar
      // de 16 hashes sin), andando com uTempo e com barriga de sombra.
      vec2 cp=dir.xz/max(dir.y,0.14)*1.35-uTempo*vec2(0.004);
      float a1=texture(uDetail,cp*0.083).a, a2=texture(uDetail,cp*0.31).a;
      float n=a1*0.45+a2*0.45+texture(uDetail,cp*0.8).b*0.25;
      float nuv=smoothstep(0.54,0.72,n)*smoothstep(0.02,0.22,dir.y);
      float aSol=texture(uDetail,(cp+uSolDir.xz*0.18)*0.31).a;
      vec3 corNuvDia=mix(vec3(0.86,0.90,0.96),vec3(1.0,0.96,0.88)*uSolTinta,0.42+0.35*clamp(cosSol,0.0,1.0));
      vec3 corNuvNoite=vec3(0.10,0.14,0.24);
      vec3 corNuv=mix(corNuvDia,corNuvNoite,uNoite);
      corNuv*=1.0-0.30*clamp((aSol-a2)*4.0,0.0,1.0)*(1.0-uNoite);
      col=mix(col,corNuv,nuv*mix(0.76,0.42,uNoite));
    }
    // Item 5: faixa quente de horizonte no barlavento umido (uTom) —
    // gradiente dourado baixo, zenite continua azul; noite nao acende.
    col+=vec3(0.16,0.09,0.02)*uTom*uSolForca*(1.0-smoothstep(0.0,0.20,dir.y))
      *(0.45+0.55*clamp(cosSol,0.0,1.0));
    col=mix(col,uNevoaAlta*0.92,1.0-smoothstep(-0.08,0.0,dir.y)); // sob o horizonte: nevoa azul-verde, nunca faixa branca
    col+=vec3(1.0,0.82,0.52)*uSolTinta*uSolForca*(pow(max(cosSol,0.0),10.0)*0.14*mix(0.7,1.15,uTom)
                             +pow(max(cosSol,0.0),90.0)*0.35)*0.65; // halo contido: nao estoura o horizonte
    float disco=smoothstep(0.99955,0.99985,cosSol); // raio ~1,6 grau (diorama)
    col=mix(col,vec3(1.35,1.18,0.92)*uSolTinta,disco*0.92*uSolForca);
    if(uNoite>0.01){ // lua cheia oposta ao sol + estrelas, so noite funda
      float cosLua=dot(dir,-uSolDir);
      col+=vec3(0.82,0.88,0.98)*uNoite*(pow(max(cosLua,0.0),350.0)*0.55
        +smoothstep(0.9993,0.9997,cosLua)*0.9); // halo lunar + disco
      vec3 g=floor(dir*180.0);
      float h=fract(sin(dot(g,vec3(12.9898,78.233,37.719)))*43758.5453);
      float d=length(fract(dir*180.0)-0.5);
      col+=vec3(0.90,0.93,1.0)*uNoite*smoothstep(0.02,0.25,dir.y)
        *step(0.997,h)*(1.0-smoothstep(0.0,0.10,d))*0.8;
    }
    if(uGrade>0.5) col=grade(col);
    o=vec4(col,1.0);
  }`);
  const skyBuf = (() => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW); return b; })();
  const treeProg = prog(tvs, tfs);
  const treeU = { mvp: gl.getUniformLocation(treeProg, 'mvp'), time: gl.getUniformLocation(treeProg, 'time'), alpha: gl.getUniformLocation(treeProg, 'alpha'),
    camPos: gl.getUniformLocation(treeProg, 'uCamPos'), solDir: gl.getUniformLocation(treeProg, 'uSolDir'), grade: gl.getUniformLocation(treeProg, 'uGrade'),
    vento: gl.getUniformLocation(treeProg, 'vento'), modo: gl.getUniformLocation(treeProg, 'modo'), nevoaFaixa: gl.getUniformLocation(treeProg, 'uNevoaFaixa'),
    luz: gl.getUniformLocation(treeProg, 'uLuz'), tempo: gl.getUniformLocation(treeProg, 'uTempo'), tom: gl.getUniformLocation(treeProg, 'uTom'),
    lod: gl.getUniformLocation(treeProg, 'uLod'), lodTipo: gl.getUniformLocation(treeProg, 'uLodTipo'),
    atlas: gl.getUniformLocation(treeProg, 'uAtlas'), atlasTexel: gl.getUniformLocation(treeProg, 'uAtlasTexel'),
    recorte: gl.getUniformLocation(treeProg, 'uRecorte'), ancora: gl.getUniformLocation(treeProg, 'uAncora'),
    ...locsTinta(treeProg) };
  const skyU = { grade: gl.getUniformLocation(skyProg, 'uGrade'),
    fwd: gl.getUniformLocation(skyProg, 'uFwd'), right: gl.getUniformLocation(skyProg, 'uRight'), up: gl.getUniformLocation(skyProg, 'uUp'),
    aspect: gl.getUniformLocation(skyProg, 'uAspect'), tanFov: gl.getUniformLocation(skyProg, 'uTanFov'),
    detail: gl.getUniformLocation(skyProg, 'uDetail'), tempo: gl.getUniformLocation(skyProg, 'uTempo'),
    solDir: gl.getUniformLocation(skyProg, 'uSolDir'), tom: gl.getUniformLocation(skyProg, 'uTom'),
    ...locsTinta(skyProg) };
  const Q = QUAL[S.qualidade];
  // Boot leve (ilha pequena): mesh/patch/arvores/casas/malhas do mapa
  // grande nao sao gerados — buffers dummy vazios p/ as referencias do
  // branch do mapa, que nunca desenha neste modo (?ilha=grande reload).
  const mapaLeve = modoIlhaPequena;
  const G = mapaLeve ? 0 : Q.G, verts = [], cols = [], mats = [], rios = [], idx = [];
  const at = (x, z) => { const gx = Math.min(511, Math.floor(x / G * 512)), gz = Math.min(511, Math.floor(z / G * 512)); const i = (gz * 512 + gx) * 4;
    return [tMapData[i], tMapData[i + 1], tMapData[i + 2], tMapData[i + 3]]; };
  for (let z = 0; z <= G; z++) for (let x = 0; x <= G; x++) {
    const wx = (x / G - 0.5) * 1000, wz = (z / G - 0.5) * 1000;
    const [alt, moist, river, rota] = at(x, z);
    verts.push(wx, Math.max(alt, -40) * ALT_TO_Y, wz);
    // Cor base unica (biomas/talhoes/mata assada em world.js); aqui so o
    // shade assado por vertice diferencia o mesh global do patch.
    let c = corTerrenoBase(alt, moist, river, wx, wz, rota), altCor = null;
    // Neve/rocha de altitude: mistura suave (world.js), sem corte binário.
    if (alt > 0) { altCor = corAltitude(c, alt, wx, wz); c = altCor.slice(0, 3); }
    const hx = at(Math.min(G, x + 1), z)[0] - at(Math.max(0, x - 1), z)[0];
    const hz = at(x, Math.min(G, z + 1))[0] - at(x, Math.max(0, z - 1))[0];
    let nx = -hx * ALT_TO_Y, ny = 2000 / G, nz = -hz * ALT_TO_Y; // normal real 1:1
    const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const diff = Math.max(0, nx * -0.45 + ny * 0.8 + nz * -0.35);
    let shadow = 1;
    if (alt > 0) {
      for (let step = 1; step <= Q.sombraPassos; step++) {
        const sx = x - step * 0.8, sz = z - step * 0.6;
        if (sx < 0 || sz < 0) break;
        const blocker = at(Math.floor(sx), Math.floor(sz))[0];
        const rayAlt = alt + step * (1000 / G) * 1.35;
        const over = blocker - rayAlt; if (over > 0) shadow = Math.min(shadow, 0.42 + 0.58 * Math.exp(-over / 260));
      }
    }
    let shade = alt < 0 ? 1 : (0.42 + 0.72 * diff) * shadow;
    // Piso de bounce em rocha/neve: sem ele, o flanco em sombra caía a
    // ~0,18 de luz e a rocha virava preto contra a neve ("vaca malhada").
    if (altCor) shade = Math.max(shade, 0.50 * Math.max(altCor[3], altCor[4]));
    cols.push(c[0] * shade * 1.02, c[1] * shade, c[2] * (shade * 0.92 + 0.10)); // sombra azulada
    // aMat do material por pixel: mesma fonte no patch (declive/neve do
    // corAltitude, altitude crua, peso da foz) — mascara igual nos dois.
    mats.push(altCor ? altCor[5] : 0, alt, altCor ? altCor[4] : 0, pesoFoz(wx, wz));
    // D4-2: maximo de 5 amostras em +-meia celula — o rio fino nao some
    // entre vertices do mesh global (so o canal visual, alt intacta).
    let rioMax = river;
    if (alt >= 0) {
      const meia = 0.5 / G;
      for (const [ox, oz] of [[meia, 0], [-meia, 0], [0, meia], [0, -meia]]) {
        const sx = clamp(x / G + ox, 0, 1) * 512, sz = clamp(z / G + oz, 0, 1) * 512;
        const gx2 = Math.min(511, Math.floor(sx)), gz2 = Math.min(511, Math.floor(sz));
        rioMax = Math.max(rioMax, tMapData[(gz2 * 512 + gx2) * 4 + 2]);
      }
    }
    rios.push(alt < 0 ? 0 : rioMax);
  }
  for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    const a = z * (G + 1) + x, b = a + 1, c2 = a + G + 1, d = c2 + 1;
    idx.push(a, c2, b, b, c2, d);
  }
  function buffer(data, type) { const b = gl.createBuffer();
    gl.bindBuffer(type || gl.ARRAY_BUFFER, b); gl.bufferData(type || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  const vbo = buffer(new Float32Array(verts)), cbo = buffer(new Float32Array(cols));
  const mbo = buffer(new Float32Array(mats)), rbo = buffer(new Float32Array(rios));
  const ibo = buffer(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  const PATCH = mapaLeve ? 1 : Q.patch;
  const patchVerts = new Float32Array((PATCH + 1) * (PATCH + 1) * 3);
  const patchCols = new Float32Array((PATCH + 1) * (PATCH + 1) * 3);
  const patchMats = new Float32Array((PATCH + 1) * (PATCH + 1) * 4);
  const patchRios = new Float32Array((PATCH + 1) * (PATCH + 1));
  const patchIdx = [];
  for (let z = 0; z < PATCH; z++) for (let x = 0; x < PATCH; x++) {
    const a = z * (PATCH + 1) + x, b = a + 1, c2 = a + PATCH + 1, d = c2 + 1;
    patchIdx.push(a, c2, b, b, c2, d);
  }
  const patchVbo = buffer(patchVerts), patchCbo = buffer(patchCols), patchMbo = buffer(patchMats), patchRbo = buffer(patchRios);
  const patchIbo = buffer(new Uint32Array(patchIdx), gl.ELEMENT_ARRAY_BUFFER);
  let patchCx = 1e9, patchCz = 1e9, patchSize = 0;
  function updatePatch(size) {
    if (mapaLeve) return;
    if (Math.abs(S.centerX - patchCx) < Math.max(size * 0.08, 1.2) && Math.abs(S.centerZ - patchCz) < Math.max(size * 0.08, 1.2) && Math.abs(size - patchSize) < Math.max(size * 0.15, 2)) return; // piso absoluto: perto, sem recomputar quase todo frame
    patchCx = S.centerX; patchCz = S.centerZ; patchSize = size;
    let n = 0, m = 0, ri = 0;
    for (let z = 0; z <= PATCH; z++) for (let x = 0; x <= PATCH; x++) {
      const wx = S.centerX + (x / PATCH - 0.5) * size, wz = S.centerZ + (z / PATCH - 0.5) * size;
      const s2 = sampleTMap(wx, wz);
      // Micro-relevo e offset afinam a ~0 na borda: sem degrau contra o
      // mesh global (o resto 0,01 e anti z-fighting, nao degrau visivel).
      const borda = smoothstep(1, 0.55, Math.max(Math.abs(x / PATCH - 0.5), Math.abs(z / PATCH - 0.5)) * 2);
      // D4-1 (Claude): sem o seno +-18 m do patch — periodo 3,7 km em
      // celula de ate 3,8 km (Baixo, dist 110) = ~1 amostra/onda = dente.
      const alt = s2.alt;
      patchVerts[n] = wx; patchVerts[n + 2] = wz;
      patchVerts[n + 1] = Math.max(alt, -40) * ALT_TO_Y + 0.001 + 0.002 * borda; // 1-3 m reais anti z-fighting
      // MESMA cor base do mesh global (s2.alt, sem micro-relevo): sem
      // shade assado, mas bioma/rio/agua/mata/talhao identicos.
      let c = corTerrenoBase(s2.alt, s2.moist, s2.river, wx, wz, s2.rota), altCor = null;
      // Mesma mistura suave do mesh global (s2.alt, sem o micro-relevo):
      // sem ela o patch redesenhava o corte binário por cima do Kura.
      if (s2.alt > 0) { altCor = corAltitude(c, s2.alt, wx, wz); c = altCor.slice(0, 3); }
      patchCols[n] = c[0]; patchCols[n + 1] = c[1]; patchCols[n + 2] = c[2];
      // aMat identico ao global (s2.alt cru, sem micro-relevo/offset).
      patchMats[m] = altCor ? altCor[5] : 0; patchMats[m + 1] = s2.alt;
      patchMats[m + 2] = altCor ? altCor[4] : 0; patchMats[m + 3] = pesoFoz(wx, wz);
      // D4-2: mesmo maximo de 5 amostras no patch (+-meia celula).
      let rioPatch = s2.river;
      if (s2.alt >= 0) {
        const meiaP = size / PATCH / 2;
        rioPatch = Math.max(rioPatch,
          sampleTMap(wx + meiaP, wz).river, sampleTMap(wx - meiaP, wz).river,
          sampleTMap(wx, wz + meiaP).river, sampleTMap(wx, wz - meiaP).river);
      }
      patchRios[ri] = s2.alt < 0 ? 0 : rioPatch;
      n += 3; m += 4; ri += 1;
    }
    // bufferSubData: buffers ja nasceram no tamanho cheio; bufferData
    // realocava na GPU a cada movimento do patch.
    gl.bindBuffer(gl.ARRAY_BUFFER, patchVbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patchVerts);
    gl.bindBuffer(gl.ARRAY_BUFFER, patchCbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patchCols);
    gl.bindBuffer(gl.ARRAY_BUFFER, patchMbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patchMats);
    gl.bindBuffer(gl.ARRAY_BUFFER, patchRbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, patchRios);
  }
  // Quad do oceano abaixo do fundo clampado do mesh (-40 m = -0,48 Y):
  // antes a -0,25 ele escondia tudo abaixo de ~-21 m e o gradiente
  // turquesa raso -> azul profundo do bioma era cortado no meio. A cor
  // profunda de corTerrenoBase converge p/ a cor deste quad, então a
  // borda do mapa (500 km, enevoada) e os vales do swell que mergulham
  // sob o plano não mostram costura.
  const oceanVerts = new Float32Array([-4000, -0.50, -4000, 4000, -0.50, -4000, -4000, -0.50, 4000, 4000, -0.50, 4000]);
  const oceanCols = new Float32Array([0.08, 0.32, 0.55, 0.08, 0.32, 0.55, 0.08, 0.32, 0.55, 0.08, 0.32, 0.55]);
  const oceanVbo = buffer(oceanVerts), oceanCbo = buffer(oceanCols);
  const oceanMbo = buffer(new Float32Array([0, -50, 0, 0, 0, -50, 0, 0, 0, -50, 0, 0, 0, -50, 0, 0])); // alt<0: material de terra nao liga
  const oceanRbo = buffer(new Float32Array([0, 0, 0, 0]));
  // Cone bipiramide INDEXADO: mesmos 18 triangulos de sempre, mas 20
  // vertices unicos em vez de 54 — o vertex shader (atan/sin/hash por
  // vertice) roda ~1/3 das vezes por instancia via cache pos-transform.
  // Ordem/winding identicos ao nao-indexado: tronco (base,base,topo),
  // piramide de cima e de baixo sobre o equador de 0,62.
  const cone = [], coneIdx = [];
  const seg = 6;
  for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2;
    cone.push(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); }        // 0-5 base tronco
  for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2;
    cone.push(Math.cos(a) * 0.09, 0.55, Math.sin(a) * 0.09); }     // 6-11 topo tronco
  for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2;
    cone.push(Math.cos(a) * 0.62, 0.75, Math.sin(a) * 0.62); }     // 12-17 equador
  cone.push(0, 1.45, 0, 0, 0.45, 0);                               // 18 topo, 19 fundo
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg;
    coneIdx.push(i, j, 6 + i, 12 + i, 12 + j, 18, 12 + i, 12 + j, 19); }
  const treeVbo = buffer(new Float32Array(cone));
  const treeIbo = buffer(new Uint16Array(coneIdx), gl.ELEMENT_ARRAY_BUFFER);
  // Blob (nuvem/pluma) indexado idem: 22 vertices unicos em vez de 120.
  const blob = [], blobIdx = [];
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2;
    blob.push(Math.cos(a), 0, Math.sin(a)); }
  blob.push(0, 0.28, 0, 0, -0.28, 0);                              // 20 topo, 21 fundo
  for (let i = 0; i < 20; i++) { const j = (i + 1) % 20;
    blobIdx.push(i, j, 20, j, i, 21); }
  const blobVbo = buffer(new Float32Array(blob));
  const blobIbo = buffer(new Uint16Array(blobIdx), gl.ELEMENT_ARRAY_BUFFER);
  const birdGeo = new Float32Array([
    0, 0, 0.7, -1.6, 0.35, -0.4, -0.15, 0, -0.2,
    0, 0, 0.7, 0.15, 0, -0.2, 1.6, 0.35, -0.4,
    0, 0, 0.7, -0.15, 0, -0.2, 0.15, 0, -0.2
  ]);
  const birdVbo = buffer(birdGeo);
  const COUNT = mapaLeve ? 0 : Q.arvores;
  const inst = new Float32Array(COUNT * 4), icol = new Float32Array(COUNT * 3);
  let placed = 0, guard = 0, seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  while (placed < COUNT && guard++ < COUNT * 30) {
    const gx = Math.floor(rnd() * 512), gz = Math.floor(rnd() * 512);
    const i = (gz * 512 + gx) * 4;
    const alt = tMapData[i], moist = tMapData[i + 1];
    if (alt < 20 || alt > 1900 || moist < 0.32 || tMapData[i + 2] > 0.16 || rnd() > moist) continue;
    const wx = (gx / 512 - 0.5) * 1000, wz = (gz / 512 - 0.5) * 1000;
    let size, col, species;
    if (alt < 120 && moist > 0.55) species = 1;
    else if (alt > 1300) species = 2;
    else if (moist < 0.48) species = 3;
    else species = 0;
    size = tamanhoArvoreReal(species,
      ALTURA_ARVORE_M[species][0] + rnd() * ALTURA_ARVORE_M[species][1]);
    col = species === 1 ? [0.07, 0.40, 0.22]
      : species === 2 ? [0.06, 0.28, 0.18]
      : species === 3 ? [0.42, 0.48, 0.15]
      : [0.10 + rnd() * 0.05, 0.40 + rnd() * 0.10, 0.12];
    if (species > 0) size = -(species * 10 + size);
    inst.set([wx, alt * ALT_TO_Y, wz, size], placed * 4);
    icol.set(col, placed * 3);
    placed++;
  }
  // Dentro do Distrito da Fibra a arvore vira arbusto/muda (0,3x): pos-passe
  // deterministico sobre o plantio pronto — zero consumo de RNG extra e
  // zero reordenacao, entao nuvens/passaros/pluma/casas nao deslocam.
  for (let i = 0; i < placed; i++) {
    const wx = inst[i * 4], wz = inst[i * 4 + 2], s = sampleTMap(wx, wz);
    if (mascaraFibra(s.alt, s.moist, wx, wz) > 0.45) {
      const w = inst[i * 4 + 3], sp = w < 0 ? Math.floor(-w / 10) : 0;
      const sz = (Math.abs(w) - sp * 10) * 0.3;
      inst[i * 4 + 3] = sp > 0 ? -(sp * 10 + sz) : sz;
    }
  }
  // Celulas espaciais 8x8 (125 km): instancias ordenadas por celula p/ o
  // frame desenhar so a fracao LOD de cada celula (offset no atributo,
  // sem reupload) e pular celula alem de lodSome. Ordem interna e a de
  // plantio (aleatoria), entao cortar a fracao raleia uniforme, sem buraco.
  const LOD_CEL = 8, celulaDe = (wx, wz) =>
    clamp(Math.floor((wz + 500) / 125), 0, 7) * LOD_CEL + clamp(Math.floor((wx + 500) / 125), 0, 7);
  const ordem = Array.from({ length: placed }, (_, i) => i)
    .sort((a, b) => celulaDe(inst[a * 4], inst[a * 4 + 2]) - celulaDe(inst[b * 4], inst[b * 4 + 2]));
  const instOrd = new Float32Array(placed * 4), icolOrd = new Float32Array(placed * 3);
  const celulasArvores = [];
  ordem.forEach((src, dst) => {
    instOrd.set(inst.subarray(src * 4, src * 4 + 4), dst * 4);
    icolOrd.set(icol.subarray(src * 3, src * 3 + 3), dst * 3);
    const cel = celulaDe(inst[src * 4], inst[src * 4 + 2]);
    const ultima = celulasArvores[celulasArvores.length - 1];
    if (!ultima || ultima.cel !== cel)
      celulasArvores.push({ cel, inicio: dst, total: 1,
        cx: (cel % LOD_CEL) * 125 - 437.5, cz: Math.floor(cel / LOD_CEL) * 125 - 437.5 });
    else ultima.total++;
  });
  const instBuf = buffer(instOrd);
  const icolBuf = buffer(icolOrd);
  // Hash espacial só das árvores grandes (topo >= 12 m) p/ a colisão da
  // câmera: célula de 4 km, consulta 3x3 em pisoArvores. Construído uma
  // vez sobre instOrd (a ordem desenhada); perto da câmera a fração LOD
  // da célula é 1, então toda árvore colidível está desenhada. Sem RNG,
  // sem draw call novo — só leitura das instâncias que já existem.
  const arvoresGrandes = new Map();
  const celulaColisao = (wx, wz) =>
    clamp(Math.floor((wx + 500) / 4), 0, 250) * 512 + clamp(Math.floor((wz + 500) / 4), 0, 250);
  for (let i = 0; i < placed; i++) {
    const w = instOrd[i * 4 + 3], sp = w < 0 ? Math.floor(-w / 10) : 0;
    const tam = Math.abs(w) - sp * 10;
    if (1.45 * tam * (ESCALA_COPA[sp] || ESCALA_COPA[0])[1] < 0.012) continue; // topo < 12 m nao colide
    const chave = celulaColisao(instOrd[i * 4], instOrd[i * 4 + 2]);
    if (!arvoresGrandes.has(chave)) arvoresGrandes.set(chave, []);
    arvoresGrandes.get(chave).push(i);
  }
  function pisoArvores(wx, wz) {
    let teto = -Infinity;
    const cx = clamp(Math.floor((wx + 500) / 4), 0, 250);
    const cz = clamp(Math.floor((wz + 500) / 4), 0, 250);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const lista = arvoresGrandes.get(gx * 512 + gz);
      if (!lista) continue;
      for (const i of lista) {
        const w = instOrd[i * 4 + 3], sp = w < 0 ? Math.floor(-w / 10) : 0;
        const r = Math.hypot(wx - instOrd[i * 4], wz - instOrd[i * 4 + 2]);
        teto = Math.max(teto,
          pisoCopaArvore(instOrd[i * 4 + 1], Math.abs(w) - sp * 10, sp, r));
      }
    }
    return teto;
  }
  const CLOUDS = 270;
  const cloudInst = new Float32Array(CLOUDS * 4), cloudCol = new Float32Array(CLOUDS * 3);
  for (let i = 0; !mapaLeve && i < CLOUDS; i += 3) {
    const cx = (rnd() - 0.5) * 1500, cy = 95 + rnd() * 30, cz = (rnd() - 0.5) * 1500, cs = 0.5 + rnd() * 1.0; // cumulo 1-3 km de largura
    for (let j = 0; j < 3; j++) {
      cloudInst.set([cx + (rnd() - 0.5) * cs * 1.6, cy + (rnd() - 0.5) * 5, cz + (rnd() - 0.5) * cs, cs * (0.55 + rnd() * 0.6)], (i + j) * 4);
      cloudCol.set([0.96, 0.98, 1.0], (i + j) * 3);
    }
  }
  const cloudInstBuf = buffer(cloudInst), cloudColBuf = buffer(cloudCol);
  const BIRDS = 240;
  const birdInst = new Float32Array(BIRDS * 4), birdCol = new Float32Array(BIRDS * 3);
  for (let i = 0; !mapaLeve && i < BIRDS; i++) {
    birdInst.set([(rnd() - 0.5) * 900, 34 + rnd() * 26, (rnd() - 0.5) * 900, 0.0002 + rnd() * 0.0002], i * 4); // envergadura ~1 m
    birdCol.set([0.12, 0.12, 0.16], i * 3);
  }
  const birdInstBuf = buffer(birdInst), birdColBuf = buffer(birdCol);
  const plumeInst = new Float32Array(90 * 4), plumeCol = new Float32Array(90 * 3);
  const kura = REF_SITES[0];
  for (let i = 0; !mapaLeve && i < 90; i++) {
    plumeInst.set([kura.wx + (rnd() - 0.5) * 8 + i * 0.35, 58 + i * 0.45, kura.wz + (rnd() - 0.5) * 8, 1.6 + i * 0.10], i * 4);
    plumeCol.set([0.86, 0.87, 0.88], i * 3); // vapor branco suave
  }
  const plumeInstBuf = buffer(plumeInst), plumeColBuf = buffer(plumeCol);
  const plumaCentro = [kura.wx + 15, 78, kura.wz]; // esfera r=55 p/ frustum culling

  // Casa modular (item 4/5): kit fundação/estrutura/cobertura/anexo no
  // mesmo mesh instanciado, atlas procedural de sempre. Escala em metros
  // reais (26/12/2026): 7-9 m de largura, silo/galpao/lote idem.
  // aMod diz o módulo de cada vértice; inst2.w é o hash da posição. O
  // estágio sai de hash + uEpoca (mesma conta de progressoCasa) e cada
  // módulo cresce do seu âncora na janela dele — montagem em estágios sem
  // draw call novo, sem reupload: época é só um uniform por frame.
  const casaProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec2 uv; layout(location=2) in vec3 nor;
  layout(location=3) in vec4 inst; layout(location=4) in vec4 inst2; layout(location=5) in float aMod;
  uniform mat4 mvp; uniform vec3 uCamPos; uniform vec4 uLod; uniform float uEpoca; uniform float uQual;
  out vec2 vuv; out vec3 vnor; out vec3 vpos; out vec3 vtom; out float vnovo;
  out vec3 vjanela; // (uv original, acende?) p/ janela emissiva a noite
  out vec2 vrep; // C1: repeticoes do tile por face cheia (D2 Claude)
  out float vBeiral; // C3: y local da parede p/ sombra do beiral
  void main(){
    float c=cos(inst.w), sn=sin(inst.w);
    float distCasa = distance(inst.xyz, uCamPos);
    if (distCasa >= uLod.w) { // culling: alem do alcance, nem rasteriza
      vuv=vec2(0.0); vnor=vec3(0.0,1.0,0.0); vpos=inst.xyz; vtom=vec3(1.0); vnovo=0.0; vjanela=vec3(0.0); vrep=vec2(1.0); vBeiral=0.0;
      gl_Position=vec4(0.0,0.0,-2.0,1.0); return;
    }
    float hash=inst2.w;
    float obra=clamp((uEpoca-hash*0.55)/0.45,0.0,1.0); // progressoCasa
    // aMod: parte inteira = modulo, fracao 0,5 = detalhe (postes/vigas):
    // orcamento do G52 (frente 5 das casas) — detalhe colapsa no Baixo
    // (uQual 0), fica no Medio/Alto. Colapso poupa raster, nao vertice:
    // quem manda no tamanho do mesh e o teto de 180 tri (ORGANIZACAO.md).
    float modulo=floor(aMod+0.001);
    float detalhe=step(0.4,fract(aMod))*step(uQual,0.5);
    float g; vec3 ancora;
    if (modulo<0.5)      { g=smoothstep(0.00,0.25,obra); ancora=vec3(0.0,0.0,0.0); }
    else if (modulo<1.5) { g=smoothstep(0.22,0.58,obra); ancora=vec3(0.0,0.7,0.0); }
    else if (modulo<2.5) { g=smoothstep(0.55,0.82,obra); ancora=vec3(0.0,2.7,0.0); }
    // Tipologia por bioma: tipo empacotado em inst2.y (tipo + telha/2).
    float tipo=floor(inst2.y+0.001);
    vec2 limAnexo = tipo<0.5?vec2(0.35,0.80):tipo<1.5?vec2(0.30,0.30):
      tipo<2.5?vec2(0.60,0.60):tipo<3.5?vec2(0.45,0.55):vec2(0.55,0.55);
    if (modulo>5.5) { // rua: lote/caminho (6) nasce com a fundacao,
      // cerca (7) fecha com o anexo; sem colisao, e leitura urbana.
      g = modulo<6.5 ? smoothstep(0.00,0.25,obra) : smoothstep(0.80,1.00,obra);
      ancora=vec3(0.0,0.0,0.0);
    } else if (modulo>2.5) { // anexo: varanda (3) ou silo (4), variante por tipo
      float v=fract(hash*13.73+0.37);
      float quer = modulo<3.5 ? step(v,limAnexo.x-0.0001)
        : modulo<4.5 ? step(limAnexo.x,v)*step(v,(tipo<0.5?0.65:limAnexo.y)-0.0001)
        : step(0.5,1.0-tipo)*step(0.65,v)*step(v,0.7999); // galpao: so Kuralis
      g=smoothstep(0.80,1.00,obra)*quer;
      ancora=vec3(modulo<3.5?3.4:modulo<4.5?4.35:4.6,0.0,0.0);
    }
    g*=1.0-detalhe;
    // Palafita: tipo 4 sempre; na Escala do Tempo toda casa comeca
    // palafita e assenta no chao quando a epoca passa do limiar do hash
    // (palafita -> madeira -> alvenaria hexagonal -> era Tupa).
    float palafita=max(step(3.5,tipo), step(uEpoca,0.22+hash*0.20));
    if (modulo<0.5) g*= fract(aMod)>0.1 ? palafita : 1.0-palafita;
    vec3 q=ancora+(pos-ancora)*g; // g=0 colapsa no ancora: modulo ausente
    // Morph da tipologia: escala XZ + altura por faixa (MORPH_CASA).
    vec3 morph = tipo<0.5?vec3(1.0,1.0,1.0):tipo<1.5?vec3(0.86,0.92,1.40):
      tipo<2.5?vec3(1.25,1.15,0.50):tipo<3.5?vec3(0.92,0.85,1.50):vec3(0.95,0.90,2.29);
    vec3 alturas = tipo<0.5?vec3(1.0,1.0,1.0):tipo<1.5?vec3(0.85,0.62,0.94):
      tipo<2.5?vec3(0.80,0.70,1.08):tipo<3.5?vec3(1.15,1.20,0.96):vec3(0.95,1.10,1.10);
    morph.z=mix(morph.z,2.29,palafita*step(tipo,3.5));
    float yF=0.7*morph.z, yP=yF+2.0*alturas.x;
    float faixaY = q.y<0.7?morph.z:q.y<2.7?alturas.x:alturas.y;
    q.y = q.y<0.7 ? q.y*morph.z : q.y<2.7 ? yF+(q.y-0.7)*alturas.x
          : yP+(q.y-2.7)*alturas.y;
    q.x*=morph.x; q.z*=morph.y*(modulo>1.5&&modulo<2.5?alturas.z:1.0);
    vec3 p=q*inst2.x; // metros reais (inst2.x ~0,001): sem impostor
    p=vec3(p.x*c+p.z*sn, p.y, -p.x*sn+p.z*c)+inst.xyz;
    vec3 nLoc=normalize(vec3(nor.x/morph.x, nor.y/max(faixaY,0.2), nor.z/morph.y));
    vnor=vec3(nLoc.x*c+nLoc.z*sn, nLoc.y, -nLoc.x*sn+nLoc.z*c);
    vuv=uv;
    float telha=step(0.25,fract(inst2.y));
    // Escala do Tempo no material: cedo tudo palha; alvenaria hexagonal
    // (epoca>0,6) telha na maioria e parede de pedra numa parte; era
    // Tupa (epoca>0,85) entra zinco claro numa parte das casas.
    if(uEpoca<0.30) telha=0.0;
    if(uEpoca>0.60&&fract(hash*3.71+0.07)>0.40) telha=1.0;
    if(uv.y<0.5) vuv.x+=telha*0.5; // palha -> telha
    if(uEpoca>0.60&&modulo>0.5&&modulo<1.5&&uv.y>=0.5&&uv.x<0.5
       &&fract(hash*5.13+0.29)>0.45) vuv.x+=0.5; // parede vira alvenaria
    // Material por tipo sem atlas novo: Centralis parede de pedra,
    // Marciano deck de madeira (remap de quadrante do atlas).
    if(tipo>0.5&&tipo<1.5&&modulo>0.5&&modulo<1.5&&uv.y>=0.5&&uv.x<0.5) vuv.x+=0.5;
    if(tipo>3.5&&modulo>2.5&&modulo<3.5&&uv.y>=0.5&&uv.x>=0.5) vuv.x-=0.5;
    vec3 tint = tipo<0.5?vec3(1.05,0.98,0.88):tipo<1.5?vec3(1.08,1.00,0.82):
      tipo<2.5?vec3(1.12,1.05,0.90):tipo<3.5?vec3(0.96,1.00,1.02):vec3(0.88,0.92,0.95);
    // Zinco: parte das coberturas de telha vira chapa cinza-azulada;
    // na era Tupa o zinco clareia e o tint esfria numa parte das casas.
    if((modulo>1.5&&modulo<2.5||modulo>2.5&&modulo<3.5)&&telha>0.5&&fract(hash*7.31+0.13)>0.72)
      tint*=vec3(0.72,0.80,0.92);
    if(uEpoca<0.30) tint*=vec3(0.92,0.85,0.75); // madeira escura de palafita
    if(uEpoca>0.85&&fract(hash*9.17+0.41)>0.55) tint*=vec3(0.95,1.02,1.08);
    vtom=tint*inst2.z; vpos=p;
    vnovo=(1.0-smoothstep(0.97,1.0,obra))*step(0.5,aMod); // madeira nova, mais clara
    // Janela = modulo 1 no sub-rect [0.62,0.55]-[0.94,0.95] do tile
    // madeira; o atributo uv ja e do ATLAS (casaFace grava TILE+sub*0.5),
    // entao no atributo a janela mora em x[0.31,0.47] y[0.775,0.975] —
    // a mascara testa ESSE espaco (testar o sub-rect deixava a janela
    // morta). ~72% das casas acendem (hash), sem geometria nova.
    // cantoJanela: so os vertices da face da janela (uv nos cantos) —
    // sem isso a parede modulo 1 acenderia um retangulo.
    float cantoJanela=step(abs(uv.x-0.31),0.005)+step(abs(uv.x-0.47),0.005);
    cantoJanela*=step(abs(uv.y-0.775),0.005)+step(abs(uv.y-0.975),0.005);
    vjanela=vec3(uv, step(0.5,modulo)*step(modulo,1.5)*min(cantoJanela,1.0)
      *step(fract(hash*7.13+0.31),0.72));
    // C1 (D2 Claude): face cheia (sub-rect E) repete o tile em escala
    // real — telha ~0,41x0,45m, tabua ~0,35m, pedra ~0,64m — em vez de
    // esticar 1 tile por face (efeito maquete). Porta/janela/detalhe
    // tem sub-rect proprio e ficam em 1x1.
    vrep=vec2(1.0);
    float cheio=step(abs(abs(fract(uv.y*2.0)-0.5)-0.488),0.004);
    if(cheio>0.5){
      if(vuv.y<0.5){ if(modulo<3.5||modulo>4.5) vrep=vec2(4.0,2.0); }
      else if((modulo>0.5&&modulo<1.5)||(modulo>4.5&&modulo<5.5)) vrep=vec2(vuv.x<0.5?4.0:5.0,1.0);
      else if(modulo<0.5) vrep=vec2(5.0,1.0);
      // C3 (D2 Claude, proposta): cor por casa em 4 faixas, metade da
      // intensidade p/ nao carnavalizar — cal/barro/verde gasto/madeira.
      if(modulo>0.5&&modulo<1.5){
        float faixa=fract(hash*11.3+0.2);
        vec3 corCasa=faixa<0.25?vec3(1.18,1.14,1.02)
          :faixa<0.5?vec3(1.10,0.86,0.70)
          :faixa<0.75?vec3(0.82,0.92,0.90):vec3(1.0);
        vtom*=mix(vec3(1.0),corCasa,0.5);
      }
    }
    vBeiral=(modulo>0.5&&modulo<1.5&&abs(nor.y)<0.5)?pos.y:0.0;
    gl_Position=mvp*vec4(p,1.0);
  }`, `#version 300 es
  precision highp float; in vec2 vuv; in vec3 vnor; in vec3 vpos; in vec3 vtom; in float vnovo;
  in vec3 vjanela; in vec2 vrep; in float vBeiral;
  uniform sampler2D uAtlas; uniform float uGrade; out vec4 o;
  ${GLSL_NEVOA}${GLSL_GRADE}
  void main(){
    vec3 n=normalize(vnor);
    float diff=max(dot(n,uSolDir),0.0)*uSolForca
      +max(dot(n,-uSolDir),0.0)*0.30*uNoite; // sol da hora + luar
    vec2 qAtlas=floor(vuv*2.0)*0.5, fAtlas=(vuv*2.0-qAtlas*2.0-0.012)/0.976;
    vec2 u2=vrep.x+vrep.y>2.5 ? qAtlas+(0.012+0.976*fract(fAtlas*vrep))*0.5 : vuv;
    vec3 alb=textureGrad(uAtlas,u2,dFdx(vuv)*vrep,dFdy(vuv)*vrep).rgb;
    vec3 col=alb*(0.50+0.62*diff)*vtom*(1.0+0.10*vnovo);
    // C3: faixa de sombra sob o beiral na parede (base ja tem contatoAO).
    col*=1.0-0.35*smoothstep(1.9,2.7,vBeiral)*(1.0-smoothstep(2.7,3.3,vBeiral));
    col*=uAmbiente;
    // Anti-flicker: borda da janela suavizada pela derivada de tela
    // (fwidth) — mascara dura de poucos px cintilava ao girar a
    // camera (aliasing sub-pixel), pior no Baixo sem MSAA.
    float aaJan=clamp(fwidth(vjanela.x)+fwidth(vjanela.y),0.004,0.05);
    float jan=vjanela.z*smoothstep(0.34-aaJan,0.34+aaJan,vjanela.x)
      *(1.0-smoothstep(0.44-aaJan,0.44+aaJan,vjanela.x))
      *smoothstep(0.805-aaJan,0.805+aaJan,vjanela.y)
      *(1.0-smoothstep(0.945-aaJan,0.945+aaJan,vjanela.y));
    // Halo quente: mascara larga e suave ao redor da janela, vaza p/
    // parede/moldura e alimenta o bloom (Medio/Alto); no Baixo o halo
    // desenhado segura a leitura sem pos. Cidade le a noite (26/12).
    float halo=vjanela.z*smoothstep(0.24,0.36,vjanela.x)*(1.0-smoothstep(0.42,0.56,vjanela.x))
      *smoothstep(0.70,0.82,vjanela.y)*(1.0-smoothstep(0.92,1.0,vjanela.y));
    col+=vec3(1.0,0.58,0.24)*halo*uJanela*0.38;
    col=mix(col,vec3(1.0,0.72,0.38)*1.9,jan*uJanela*0.95); // janela acesa emissiva
    col=mix(col,corHorizonte(0.2),fadeSimbolo(vpos)*0.88); // simbolo cede ao recorte
    col=nevoa(col,vpos);
    if(uGrade>0.5) col=grade(col);
    o=vec4(col,1.0);
  }`);
  const casaU = { mvp: gl.getUniformLocation(casaProg,'mvp'), atlas: gl.getUniformLocation(casaProg,'uAtlas'),
    camPos: gl.getUniformLocation(casaProg,'uCamPos'), solDir: gl.getUniformLocation(casaProg,'uSolDir'),
    grade: gl.getUniformLocation(casaProg,'uGrade'), lod: gl.getUniformLocation(casaProg,'uLod'), nevoaFaixa: gl.getUniformLocation(casaProg,'uNevoaFaixa'),
    luz: gl.getUniformLocation(casaProg,'uLuz'), tempo: gl.getUniformLocation(casaProg,'uTempo'), tom: gl.getUniformLocation(casaProg,'uTom'),
    epoca: gl.getUniformLocation(casaProg,'uEpoca'), qual: gl.getUniformLocation(casaProg,'uQual'),
    recorte: gl.getUniformLocation(casaProg,'uRecorte'), ancora: gl.getUniformLocation(casaProg,'uAncora'),
    ...locsTinta(casaProg) };
  const TILE = { madeira:[0,0.5], pedra:[0.5,0.5], palha:[0,0] };
  const casaPos=[], casaUv=[], casaNor=[], casaMod=[];
  function casaFace(pts, tile, sub, modulo) {
    const [a,b,c] = pts, u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    let n=[u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
    const nl=Math.hypot(...n)||1; n=n.map(x=>x/nl);
    const uvq = pts.length===4 ? [[0,0],[1,0],[1,1],[0,1]] : [[0,0],[1,0],[0.5,1]];
    const ordem = pts.length===4 ? [0,1,2, 0,2,3] : [0,1,2];
    for (const i of ordem) {
      casaPos.push(...pts[i]); casaNor.push(...n); casaMod.push(modulo);
      casaUv.push(TILE[tile][0]+(sub[0]+uvq[i][0]*(sub[2]-sub[0]))*0.5,
                  TILE[tile][1]+(sub[1]+uvq[i][1]*(sub[3]-sub[1]))*0.5);
    }
  }
  const E=[0.012,0.012,0.988,0.988];
  // Modulo 0 — fundacao de pedra: base, laje (chao da obra) e degrau da porta.
  casaFace([[-3.2,0,2.7],[3.2,0,2.7],[3.2,0.7,2.7],[-3.2,0.7,2.7]],'pedra',E,0);
  casaFace([[3.2,0,-2.7],[-3.2,0,-2.7],[-3.2,0.7,-2.7],[3.2,0.7,-2.7]],'pedra',E,0);
  casaFace([[3.2,0,2.7],[3.2,0,-2.7],[3.2,0.7,-2.7],[3.2,0.7,2.7]],'pedra',E,0);
  casaFace([[-3.2,0,-2.7],[-3.2,0,2.7],[-3.2,0.7,2.7],[-3.2,0.7,-2.7]],'pedra',E,0);
  casaFace([[-3.2,0.7,-2.7],[-3.2,0.7,2.7],[3.2,0.7,2.7],[3.2,0.7,-2.7]],'pedra',E,0);
  casaFace([[-1.0,0.35,2.7],[-1.0,0.35,3.35],[1.0,0.35,3.35],[1.0,0.35,2.7]],'pedra',E,0);
  casaFace([[-1.0,0,3.35],[1.0,0,3.35],[1.0,0.35,3.35],[-1.0,0.35,3.35]],'pedra',E,0);
  // Modulo 1 — estrutura de madeira: paredes, oitões, postes de canto
  // salientes, vigas do beiral, porta e janelas (relevo sobre a parede).
  casaFace([[-2.8,0.7,2.3],[2.8,0.7,2.3],[2.8,2.7,2.3],[-2.8,2.7,2.3]],'madeira',E,1);
  casaFace([[2.8,0.7,-2.3],[-2.8,0.7,-2.3],[-2.8,2.7,-2.3],[2.8,2.7,-2.3]],'madeira',E,1);
  casaFace([[2.8,0.7,2.3],[2.8,0.7,-2.3],[2.8,2.7,-2.3],[2.8,2.7,2.3]],'madeira',E,1);
  casaFace([[-2.8,0.7,-2.3],[-2.8,0.7,2.3],[-2.8,2.7,2.3],[-2.8,2.7,-2.3]],'madeira',E,1);
  casaFace([[2.8,2.7,2.3],[2.8,2.7,-2.3],[2.8,4.85,0]],'madeira',E,1);
  casaFace([[-2.8,2.7,-2.3],[-2.8,2.7,2.3],[-2.8,4.85,0]],'madeira',E,1);
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    const x=sx*2.8, z=sz*2.3, xf=x+sx*0.15, zf=z+sz*0.15;
    const faceZ=[[x-0.15,0.7,zf],[x+0.15,0.7,zf],[x+0.15,2.88,zf],[x-0.15,2.88,zf]];
    casaFace(sz>0?faceZ:faceZ.reverse(),'madeira',[0.4,0,0.6,1],1.5); // detalhe: some no Baixo
    const faceX=[[xf,0.7,z-0.15],[xf,0.7,z+0.15],[xf,2.88,z+0.15],[xf,2.88,z-0.15]];
    casaFace(sx>0?faceX.reverse():faceX,'madeira',[0.4,0,0.6,1],1.5);
  }
  casaFace([[-2.95,2.62,2.42],[2.95,2.62,2.42],[2.95,2.9,2.42],[-2.95,2.9,2.42]],'madeira',[0,0.42,1,0.58],1.5);
  casaFace([[2.95,2.62,-2.42],[-2.95,2.62,-2.42],[-2.95,2.9,-2.42],[2.95,2.9,-2.42]],'madeira',[0,0.42,1,0.58],1.5);
  casaFace([[-0.55,0.7,2.33],[0.55,0.7,2.33],[0.55,2.2,2.33],[-0.55,2.2,2.33]],'madeira',[0.06,0.04,0.30,0.96],1);
  for (const sx of [-1,1])
    casaFace([[sx*1.7-0.42,1.5,2.33],[sx*1.7+0.42,1.5,2.33],[sx*1.7+0.42,2.3,2.33],[sx*1.7-0.42,2.3,2.33]],
      'madeira',[0.62,0.55,0.94,0.95],1);
  // Modulo 2 — cobertura: duas aguas (palha vira telha por instancia) + cumeeira.
  casaFace([[-3.3,2.7,2.8],[3.3,2.7,2.8],[3.3,4.9,0],[-3.3,4.9,0]],'palha',E,2);
  casaFace([[3.3,2.7,-2.8],[-3.3,2.7,-2.8],[-3.3,4.9,0],[3.3,4.9,0]],'palha',E,2);
  casaFace([[-3.4,4.93,-0.2],[-3.4,4.93,0.2],[3.4,4.93,0.2],[3.4,4.93,-0.2]],'madeira',[0,0.42,1,0.58],2);
  // Modulo 3 — varanda (lean-to): base de pedra, postes e telhado de uma agua.
  casaFace([[2.8,0.5,-1.9],[2.8,0.5,1.9],[4.7,0.5,1.9],[4.7,0.5,-1.9]],'pedra',E,3);
  casaFace([[4.7,0,1.9],[4.7,0,-1.9],[4.7,0.5,-1.9],[4.7,0.5,1.9]],'pedra',E,3);
  casaFace([[2.8,0,1.9],[4.7,0,1.9],[4.7,0.5,1.9],[2.8,0.5,1.9]],'pedra',E,3);
  casaFace([[4.7,0,-1.9],[2.8,0,-1.9],[2.8,0.5,-1.9],[4.7,0.5,-1.9]],'pedra',E,3);
  for (const sz of [-1,1]) {
    const z=sz*1.65;
    const faceZ=[[4.3,0.5,z+sz*0.14],[4.6,0.5,z+sz*0.14],[4.6,2.02,z+sz*0.14],[4.3,2.02,z+sz*0.14]];
    casaFace(sz>0?faceZ:faceZ.reverse(),'madeira',[0.4,0,0.6,1],3);
    casaFace([[4.59,0.5,z-0.14],[4.59,0.5,z+0.14],[4.59,2.02,z+0.14],[4.59,2.02,z-0.14]],'madeira',[0.4,0,0.6,1],3);
  }
  casaFace([[2.65,2.65,-2.0],[2.65,2.65,2.0],[4.85,1.95,2.0],[4.85,1.95,-2.0]],'palha',E,3);
  // Modulo 4 — silo da fibra: prisma octogonal de pedra + cone de palha/telha.
  for (let k=0;k<8;k++) {
    const a0=k*Math.PI/4+Math.PI/8, a1=(k+1)*Math.PI/4+Math.PI/8;
    const px=a=>4.35+Math.cos(a)*1.15, pz=a=>Math.sin(a)*1.15;
    casaFace([[px(a1),0,pz(a1)],[px(a0),0,pz(a0)],[px(a0),4.4,pz(a0)],[px(a1),4.4,pz(a1)]],'pedra',E,4);
    casaFace([[4.35+Math.cos(a1)*1.38,4.4,Math.sin(a1)*1.38],
              [4.35+Math.cos(a0)*1.38,4.4,Math.sin(a0)*1.38],[4.35,5.95,0]],'palha',E,4);
  }
  // Kit modular refinado (frente 2): janela em todas as faces, moldura
  // da porta (detalhe), guarda-corpo da varanda (detalhe), chamine e
  // galpao agroindustrial (modulo 5, anexo alternativo de Kuralis).
  for (const sx of [-1,1]) {
    const f=[[sx*2.83,1.5,-0.42],[sx*2.83,1.5,0.42],[sx*2.83,2.3,0.42],[sx*2.83,2.3,-0.42]];
    casaFace(sx>0?f:f.reverse(),'madeira',[0.62,0.55,0.94,0.95],1);
  }
  casaFace([[0.42,1.5,-2.33],[-0.42,1.5,-2.33],[-0.42,2.3,-2.33],[0.42,2.3,-2.33]],
    'madeira',[0.62,0.55,0.94,0.95],1); // janela dos fundos
  casaFace([[-0.68,0.7,2.32],[0.68,0.7,2.32],[0.68,2.34,2.32],[-0.68,2.34,2.32]],
    'madeira',[0.4,0,0.6,1],1.5); // moldura atras da porta (detalhe)
  casaFace([[4.62,1.05,-1.9],[4.62,1.05,1.9],[4.62,1.45,1.9],[4.62,1.45,-1.9]],
    'madeira',[0.4,0.42,0.6,0.58],3.5); // guarda-corpo frente (detalhe)
  for (const sz of [-1,1])
    casaFace([[2.9,1.05,sz*1.9],[4.62,1.05,sz*1.9],[4.62,1.45,sz*1.9],[2.9,1.45,sz*1.9]],
      'madeira',[0.4,0.42,0.6,0.58],3.5);
  casaFace([[1.9,3.6,0.55],[2.5,3.6,0.55],[2.5,5.35,0.55],[1.9,5.35,0.55]],'pedra',E,2);
  casaFace([[2.5,3.6,-0.05],[2.5,3.6,0.55],[2.5,5.35,0.55],[2.5,5.35,-0.05]],'pedra',E,2);
  // Galpao (modulo 5): caixa larga baixa + telhado de duas aguas raso.
  casaFace([[3.0,0,2.2],[6.2,0,2.2],[6.2,2.2,2.2],[3.0,2.2,2.2]],'madeira',E,5);
  casaFace([[6.2,0,-2.2],[3.0,0,-2.2],[3.0,2.2,-2.2],[6.2,2.2,-2.2]],'madeira',E,5);
  casaFace([[6.2,0,2.2],[6.2,0,-2.2],[6.2,2.2,-2.2],[6.2,2.2,2.2]],'madeira',E,5);
  casaFace([[2.85,2.2,2.45],[6.35,2.2,2.45],[6.35,3.15,0],[2.85,3.15,0]],'palha',E,5);
  casaFace([[6.35,2.2,-2.45],[2.85,2.2,-2.45],[2.85,3.15,0],[6.35,3.15,0]],'palha',E,5);
  // Lote hexagonal (urbanismo canonico), caminho da porta e cerca, em
  // metros reais no mesmo mesh. Cerca e detalhe.
  for (let k=0;k<6;k++) {
    const a0=k*Math.PI/3, a1=(k+1)*Math.PI/3; // segmento k=1 centrado em +z: frente da porta
    const P=(r,a)=>[Math.cos(a)*r,0.12,Math.sin(a)*r];
    casaFace([P(6.15,a0),P(6.15,a1),P(6.85,a1),P(6.85,a0)],'pedra',E,6);
    if (k!==1) { // segmento da frente fica aberto p/ o caminho
      const Q=(r,a,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
      casaFace([Q(6.5,a0,0.12),Q(6.5,a1,0.12),Q(6.5,a1,0.67),Q(6.5,a0,0.67)],
        'madeira',[0.4,0.42,0.6,0.58],7.5);
    }
  }
  casaFace([[-0.9,0.13,2.7],[0.9,0.13,2.7],[0.9,0.13,6.85],[-0.9,0.13,6.85]],'pedra',E,6);
  // Palafita do tipo 4 (aMod 0,25): 4 postes + laje de deck; nos outros
  // tipos colapsa no shader e a fundacao solida aparece.
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    const x=sx*2.4, z=sz*1.8;
    const fz=[[x-0.14,0,z+sz*0.14],[x+0.14,0,z+sz*0.14],[x+0.14,0.7,z+sz*0.14],[x-0.14,0.7,z+sz*0.14]];
    casaFace(sz>0?fz:fz.reverse(),'madeira',[0.4,0,0.6,1],0.25);
    const fx=[[x+sx*0.14,0,z-0.14],[x+sx*0.14,0,z+0.14],[x+sx*0.14,0.7,z+0.14],[x+sx*0.14,0.7,z-0.14]];
    casaFace(sx>0?fx.reverse():fx,'madeira',[0.4,0,0.6,1],0.25);
  }
  casaFace([[-3.2,0.7,-2.7],[-3.2,0.7,2.7],[3.2,0.7,2.7],[3.2,0.7,-2.7]],'madeira',E,0.25);
  // Casa indexada por dedup EXATO de (pos,uv,nor,mod): mesmos
  // triangulos/atributos, vertex shader roda nos vertices unicos.
  const casaIdx=[], casaUnicos=new Map(), cPos=[], cUv=[], cNor=[], cMod=[];
  for (let i=0;i<casaPos.length/3;i++) {
    const chave=[casaPos[i*3],casaPos[i*3+1],casaPos[i*3+2],casaUv[i*2],casaUv[i*2+1],
      casaNor[i*3],casaNor[i*3+1],casaNor[i*3+2],casaMod[i]].join(',');
    let idx=casaUnicos.get(chave);
    if (idx===undefined) { idx=cPos.length/3; casaUnicos.set(chave,idx);
      cPos.push(casaPos[i*3],casaPos[i*3+1],casaPos[i*3+2]);
      cUv.push(casaUv[i*2],casaUv[i*2+1]);
      cNor.push(casaNor[i*3],casaNor[i*3+1],casaNor[i*3+2]);
      cMod.push(casaMod[i]); }
    casaIdx.push(idx);
  }
  const casaVbo=buffer(new Float32Array(cPos)), casaUvbo=buffer(new Float32Array(cUv)),
        casaNbo=buffer(new Float32Array(cNor)), casaModbo=buffer(new Float32Array(cMod));
  const casaIbo=buffer(new Uint16Array(casaIdx), gl.ELEMENT_ARRAY_BUFFER);
  const casaInst=[], casaInst2=[], centrosVila=[], casaTipo=[], casaVila=[];
  // Vilas por bioma (frente 1): [cx, cz, meta, raio, declMax, tipo,
  // altMin, altMax, rioMax]. Kuralis/Mandlav primeiro, nas posicoes de
  // sempre; Centralis nasce alto (alt mediana ~1400), Suralis desce a
  // costa SE seca, Vale no eixo do Talavai, Marciano na borda da foz.
  // Raio em km de bairro/vila real (26/12/2026): casa de 7-9 m nao
  // espalha por 44 km; cidade vira ponto no mapa geral.
  const VILAS_CASA = [
    [REF_SITES[4].wx+10, REF_SITES[4].wz+14, 48, 1.5, 0.70, 0, 8, 650, 0.25],
    [REF_SITES[3].wx+8,  REF_SITES[3].wz+4,  32, 1.2, 0.55, 0, 8, 650, 0.25],
    [REF_SITES[2].wx,    REF_SITES[2].wz,    20, 1.0, 1.20, 1, 900, 1900, 0.25],
    [REF_SITES[5].wx+57, REF_SITES[5].wz-14, 16, 1.2, 0.70, 2, 8, 650, 0.25],
    [-148, 124, 16, 1.0, 0.90, 3, 300, 900, 0.25], // margem: centro antigo caia no rio
    [REF_SITES[7].wx-25, REF_SITES[7].wz+25, 16, 0.9, 0.70, 4, -30, 120, 0.60]
  ];
  const TELHA_CASA = [0.45, 0.90, 0.00, 0.70, 0.20]; // prob. telha por tipo
  (mapaLeve ? [] : VILAS_CASA).forEach(([cx,cz,meta,raio,declMax,tipo,altMin,altMax,rioMax], vila) => {
    centrosVila.push([cx, cz]); let feitas=0, tent=0;
    while (feitas<meta && tent++<meta*300) {
      const ang=rnd()*Math.PI*2, r=raio*Math.sqrt(rnd());
      const wx=cx+Math.cos(ang)*r, wz=cz+Math.sin(ang)*r, t=sampleTMap(wx,wz);
      if (t.alt<altMin || t.alt>altMax || t.river>rioMax) continue;
      if (mascaraFibra(t.alt, t.moist, wx, wz) > 0.5) continue; // casa nao nasce em talhao (ultimo uso do RNG: nada desloca depois)
      const declive=Math.max(Math.abs(groundHeight(wx+0.01,wz)-groundHeight(wx-0.01,wz)),
                             Math.abs(groundHeight(wx,wz+0.01)-groundHeight(wx,wz-0.01)));
      if (declive>declMax) continue;
      let perto=false;
      for (let i=0;i<casaInst.length;i+=4)
        if (Math.hypot(casaInst[i]-wx,casaInst[i+2]-wz)<0.03){ perto=true; break; } // lote 30 m
      if (perto) continue;
      const rot=Math.atan2(cx-wx,cz-wz)+(rnd()-0.5)*0.6;
      casaInst.push(wx,groundHeight(wx,wz)-0.00035,wz,rot); // fundacao 0,35 m enterrada
      // inst2: escala real (largura 7-9 m), tipo+(telha?0,5:0), tom, hash.
      const larg=LARGURA_CASA_M[tipo];
      casaInst2.push(escalaCasaReal(tipo, larg[0]+rnd()*larg[1]),
        tipo+(rnd()<TELHA_CASA[tipo]?0.5:0),
        0.90+rnd()*0.18, hashCasa(wx, wz));
      casaTipo.push(tipo); casaVila.push(vila);
      feitas++;
    }
  });
  // Anexo nao invade o vizinho: espacamento minimo e 30 m e a ponta do
  // anexo chega a ~5x escala do centro. Se aponta p/ outra casa, troca o
  // hash pelo vizinho de grade sem anexo (estagio quase nao muda, sem RNG).
  for (let i = 0; i < casaInst.length / 4; i++) {
    if (!varianteAnexo(casaInst2[i * 4 + 3], casaTipo[i])) continue;
    const rot = casaInst[i * 4 + 3], escala = casaInst2[i * 4];
    const tipX = casaInst[i * 4] + Math.cos(rot) * 5.0 * escala;
    const tipZ = casaInst[i * 4 + 2] - Math.sin(rot) * 5.0 * escala;
    let invade = false;
    for (let j = 0; j < casaInst.length / 4 && !invade; j++) {
      if (j === i) continue;
      invade = Math.hypot(casaInst[j * 4] - tipX, casaInst[j * 4 + 2] - tipZ) < 4.4 * casaInst2[j * 4];
    }
    if (invade) for (let k = 1; k < 256; k++) {
      const h2 = ((casaInst2[i * 4 + 3] * 256 + k) % 256) / 256;
      if (!varianteAnexo(h2, casaTipo[i])) { casaInst2[i * 4 + 3] = h2; break; }
    }
  }
  // Interleave ponderado: o draw e prefixo (QUAL.casas), entao a ordem
  // de spawn esconderia as vilas novas fora do Alto. Cotas por ciclo
  // [Kuralis 4, Mandlav 2, demais 1] — toda vila aparece em todo nivel
  // e Kuralis continua a vila maior no Baixo (16 de 40).
  {
    const filas=VILAS_CASA.map((_,v)=>casaVila.map((vv,i)=>vv===v?i:-1).filter(i=>i>=0));
    const cotas=[4,2,1,1,1,1], ordem=[];
    while (ordem.length<casaTipo.length)
      filas.forEach((fila,v)=>{ for(let k=0;k<cotas[v]&&fila.length;k++) ordem.push(fila.shift()); });
    const perm=(arr,n)=>ordem.flatMap(i=>arr.slice(i*n,i*n+n));
    const i1=perm(casaInst,4), i2=perm(casaInst2,4), tp=ordem.map(i=>casaTipo[i]);
    casaInst.length=0; casaInst.push(...i1);
    casaInst2.length=0; casaInst2.push(...i2);
    casaTipo.length=0; casaTipo.push(...tp);
  }
  const casaInstBuf=buffer(new Float32Array(casaInst)), casaInst2Buf=buffer(new Float32Array(casaInst2));
  const casaTotal=casaInst.length/4;
  hudMsg.textContent = mapaLeve
    ? 'Kuralis — favo hexagonal, rio central, mar cercando · ?ilha=grande volta ao país'
    : placed.toLocaleString('pt-BR') + ' árvores';
  // Colisão com casas (só as desenhadas no nível): dentro da planta o
  // piso vira o telhado + margem — a câmera desliza por cima em vez de
  // entrar na parede. Sem gate de regime (item 5/5): longe/alto o teto
  // fica abaixo da câmera e não faz nada; o gate antigo deixava entrar
  // na casa a dist>80 com pitch baixo ou pitch alto colado. Quem limita
  // o custo é a distância aos centros de vila (casa nasce a <=1,5 km do
  // centro; além de 3 km não há planta nem folga p/ colidir). Planta é o
  // retângulo girado do telhado (3,4x2,85 m) com borda suave de 1,4 m:
  // aproximando, o piso sobe gradual — deslize, não salto. A altura
  // acompanha o estágio da obra (alturaCasa); anexo idem na zona dele.
  function pisoCasas(wx, wz) {
    let pertoVila = false;
    for (const [cx, cz] of centrosVila)
      if (Math.hypot(wx - cx, wz - cz) < 3) { pertoVila = true; break; }
    if (!pertoVila) return -Infinity;
    let teto = -Infinity;
    const total = Math.min(QUAL[S.qualidade].casas, casaTotal);
    for (let i = 0; i < total; i++) {
      const escala = casaInst2[i * 4], hash = casaInst2[i * 4 + 3], tipo = casaTipo[i];
      const morph = MORPH_CASA[tipo];
      const obra = progressoCasa(hash, S.epoca);
      if (obra <= 0) continue; // so terreno: nada p/ colidir
      const dx = wx - casaInst[i * 4], dz = wz - casaInst[i * 4 + 2];
      if (dx * dx + dz * dz > 0.01) continue; // >100 m: nem planta nem folga
      const base = casaInst[i * 4 + 1];
      const c = Math.cos(casaInst[i * 4 + 3]), sn = Math.sin(casaInst[i * 4 + 3]);
      const lx = (c * dx - sn * dz) / escala, lz = (sn * dx + c * dz) / escala;
      teto = Math.max(teto, pisoComBorda(base,
        base + alturaCasa(hash, S.epoca, tipo) * escala,
        distForaRetangulo(lx, lz, 3.4 * morph[0], 2.85 * morph[1]), 1.4));
      const gAnexo = crescimentoModulo(obra, 3);
      if (gAnexo > 0) {
        const variante = varianteAnexo(hash, tipo);
        if (variante === 'varanda')
          teto = Math.max(teto, pisoComBorda(base,
            base + (0.5 + 2.15 * gAnexo) * escala,
            distForaRetangulo(lx - 3.75 * morph[0], lz, 1.15 * morph[0], 2.05 * morph[1]), 1.0));
        else if (variante === 'galpao')
          teto = Math.max(teto, pisoComBorda(base,
            base + 3.15 * gAnexo * escala,
            distForaRetangulo(lx - 4.6 * morph[0], lz, 1.75 * morph[0], 2.45 * morph[1]), 1.0));
        else if (variante === 'silo')
          teto = Math.max(teto, pisoComBorda(base,
            base + 5.95 * gAnexo * escala,
            Math.hypot(lx - 4.35 * morph[0], lz) - 1.45, 1.0));
      }
    }
    return teto;
  }
  // Recorte 1:1 (frente 2): grade 3x3 de células de 512 m + chão local.
  // Slots fixos (9) com buffers pré-alocados no orçamento do nível da
  // abertura (orcamentoRecorte): descarregar = liberar slot, nunca
  // deletar/realocar buffer. Geração amortizada: no máximo
  // vertsFrame vértices por frame (nível vivo; a 1ª célula da fila sempre
  // gera, garantia de progresso se a queda ao vivo encolher o ritmo) —
  // na prática 1 célula/frame nos 3 níveis, centro primeiro, 3x3 cheio
  // em ~9 frames durante a descida, sem travar o G52. Datum congelado
  // aqui (initGL roda depois do generateWorld): reamostrar faria pular.
  const datumRecorteM = altAncoraRecorteM();
  const nivelSnapshotRecorte = S.qualidade; // geometria congela na abertura
  const orcRecorte = orcamentoRecorte(nivelSnapshotRecorte);
  const recSeg = orcRecorte.seg, recVertsCelula = orcRecorte.vertsCelula;
  const recTrisCelula = orcRecorte.trisCelula;
  const recSlots = Array.from({ length: orcRecorte.celulas },
    () => ({ chave: null, cx: 0, cz: 0, pronta: false }));
  const recMapa = new Map(); // chave 'cx,cz' -> índice do slot
  const recScratchPos = new Float32Array(recVertsCelula * 3);
  const recScratchCol = new Float32Array(recVertsCelula * 3);
  const recAlturas = new Float32Array(recVertsCelula);
  const recVbo = buffer(new Float32Array(orcRecorte.vertsChao * 3));
  const recCbo = buffer(new Float32Array(orcRecorte.vertsChao * 3));
  const recIbo = (() => {
    const idxRec = new Uint32Array(orcRecorte.trisChao * 3);
    let n = 0;
    for (let s = 0; s < orcRecorte.celulas; s++) {
      const base = s * recVertsCelula;
      for (let z = 0; z < recSeg; z++) for (let x = 0; x < recSeg; x++) {
        const a = base + z * (recSeg + 1) + x, b = a + 1, c2 = a + recSeg + 1, d = c2 + 1;
        idxRec[n++] = a; idxRec[n++] = c2; idxRec[n++] = b;
        idxRec[n++] = b; idxRec[n++] = c2; idxRec[n++] = d;
      }
    }
    return buffer(idxRec, gl.ELEMENT_ARRAY_BUFFER);
  })();
  // Chão local: vértice = alturaChaoLocalM (datum + relevo do mapa +
  // micro-relevo) e cor base do bioma no ponto correspondente (continuidade
  // com o mapa), shade pela inclinação da grade e tint sutil da semente da
  // célula (patchwork leve = streaming legível; frente 4 pode apagar).
  // Rua/calçada/lote/borda de célula são por pixel no fragmento (grade de
  // 64 m não resolve em vértice de 16 m no Baixo).
  function gerarCelulaRecorte(cel, slot) {
    const passo = RECORTE.celulaM / recSeg, lado = recSeg + 1;
    for (let iz = 0; iz < lado; iz++) for (let ix = 0; ix < lado; ix++) {
      const x = cel.origemX + ix * passo, z = cel.origemZ + iz * passo;
      recAlturas[iz * lado + ix] = alturaChaoLocalM(x, z, datumRecorteM);
    }
    const tint = 0.97 + 0.06 * hashCelulaRecorte(cel.cx, cel.cz, 1);
    // Cor do bioma uma vez por célula (centro): bioma varia em km, não em
    // 512 m — amostrar por vértice custava ~60% da geração no G52 à toa.
    // Variação fina vem do shade/noise por vértice e do bloco no fragmento.
    const wc = localParaMundo(cel.origemX + RECORTE.celulaM / 2,
      cel.origemZ + RECORTE.celulaM / 2);
    const sc = sampleTMap(wc.wx, wc.wz);
    const c = corTerrenoBase(sc.alt, sc.moist, sc.river, wc.wx, wc.wz, sc.rota);
    let n = 0;
    for (let iz = 0; iz < lado; iz++) for (let ix = 0; ix < lado; ix++) {
      const x = cel.origemX + ix * passo, z = cel.origemZ + iz * passo;
      const i = iz * lado + ix;
      const dhdx = (recAlturas[iz * lado + Math.min(recSeg, ix + 1)]
        - recAlturas[iz * lado + Math.max(0, ix - 1)]) / (2 * passo);
      const dhdz = (recAlturas[Math.min(recSeg, iz + 1) * lado + ix]
        - recAlturas[Math.max(0, iz - 1) * lado + ix]) / (2 * passo);
      const shade = clamp(0.92 + 0.18 * clamp(
        -dhdx * SOL_DIR[0] - dhdz * SOL_DIR[2], -0.6, 0.6), 0.80, 1.04) // declive sem faixa dura
        * tint * (0.94 + 0.12 * noise2(x * 0.08, z * 0.08, 1357));
      recScratchPos[n] = x; recScratchPos[n + 1] = recAlturas[i]; recScratchPos[n + 2] = z;
      const cv = modoIlhaPequena ? corIlhaPequena(x, z, recAlturas[i]) : c;
      recScratchCol[n] = cv[0] * shade * 1.04;
      recScratchCol[n + 1] = cv[1] * shade * 1.08;
      recScratchCol[n + 2] = cv[2] * shade;
      n += 3;
    }
    const off = slot * recVertsCelula * 3 * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, recVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, off, recScratchPos);
    gl.bindBuffer(gl.ARRAY_BUFFER, recCbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, off, recScratchCol);
  }
  // Um passo de streaming por frame. Fora da transição (t~0) não gera nada
  // e mantém o cache quente (voltar à vila é instantâneo); dentro, o plano
  // puro decide manter/descarregar/fila ao redor da célula do centro.
  function atualizarStreamingRecorte() {
    const prontas = () => recSlots.filter(s => s.pronta).length;
    if (!S.recorte || S.recorte.t <= 0.01) {
      // Recorte fechado (cena normal do mapa): estado ja fechado nao
      // realoca objeto nem filtra slots todo frame — prontas so muda
      // com o streaming aberto, que reescreve o objeto ao sair daqui.
      const atual = S.recorteCelulas;
      if (!atual || atual.fila !== 0 || atual.centro !== null)
        S.recorteCelulas = { prontas: prontas(), desejadas: orcRecorte.celulas,
          fila: 0, centro: null };
      return;
    }
    const plano = planoStreamingRecorte(S.recorte.celulaCentro, recMapa.keys());
    for (const chave of plano.descarregar) {
      const slot = recMapa.get(chave);
      limparEntornoSlot(slot); // frente 4: chunk procedural do slot colapsa
      recSlots[slot] = { chave: null, cx: 0, cz: 0, pronta: false };
      recMapa.delete(chave);
    }
    const vertsFrame = orcamentoRecorte(S.qualidade).vertsFrame; // vivo
    let gerados = 0;
    for (const cel of plano.fila) {
      if (gerados > 0 && gerados + recVertsCelula > vertsFrame) break;
      const slot = recSlots.findIndex(s => !s.chave);
      if (slot < 0) break; // sem slot livre: 3x3 já ocupa os 9 (não acontece)
      recSlots[slot] = { chave: cel.chave, cx: cel.cx, cz: cel.cz, pronta: false };
      recMapa.set(cel.chave, slot);
      gerarCelulaRecorte(cel, slot);
      sincronizarEntornoCelula(cel, slot); // frente 4 (definida abaixo; só roda no frame)
      recSlots[slot].pronta = true;
      gerados += recVertsCelula;
    }
    const restantes = plano.fila.filter(c => !recMapa.has(c.chave)).length;
    S.recorteCelulas = { prontas: prontas(), desejadas: orcRecorte.celulas,
      fila: restantes,
      centro: [S.recorte.celulaCentro.cx, S.recorte.celulaCentro.cz] };
  }
  // Programa do chão local: névoa em METROS com o horizonte compartilhado
  // (corHorizonte casa com céu/mapa), rua placeholder por pixel e alfa do
  // crossfade. Não reusa nevoa(): constantes dela são km + feixe da fatia.
  const recProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  uniform mat4 mvp; out vec3 vcol; out vec3 vpos;
  void main(){ vcol=col; vpos=pos; gl_Position=mvp*vec4(pos,1.0); }`,
  `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vpos;
  uniform float uGrade; uniform float uAlfa; uniform float uVeu;
  uniform float uEpoca; uniform float uTempo; uniform sampler2D detail; uniform float uTerreno;
  uniform vec3 uCamLocal; uniform vec2 uNevoaLocal; uniform vec2 uCentroLocal; uniform float uIlhaPequena;
  out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_SOMBRA_LOCAL}${GLSL_GRADE}
  float hashR(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  // Favo hexagonal R=38 pointy-top + rio da folha (espelho world.js).
  float segDist(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a,ba=b-a;
    float t=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*t); }
  vec3 hexInfo(vec2 p){ // centro da celula + distancia a borda
    float qf=(0.5773503*p.x-p.y/3.0)/38.0, rf=(0.6666667*p.y)/38.0;
    float q=floor(qf+0.5), r=floor(rf+0.5), sf=floor(-qf-rf+0.5);
    float dq=abs(q-qf), dr=abs(r-rf), ds=abs(sf+qf+rf);
    if(dq>dr&&dq>ds) q=-r-sf; else if(dr>ds) r=-q-sf;
    vec2 c=vec2(65.8179*(q+r*0.5),57.0*r); vec2 d=p-c;
    float dHex=max(abs(d.x),max(abs(0.5*d.x+0.8660254*d.y),
      abs(-0.5*d.x+0.8660254*d.y)))-32.909;
    return vec3(c,-dHex); }
  float rotaDist(vec2 p){ float d=1e5;
    d=min(d,segDist(p,vec2(0.0,190.0),vec2(0.0,152.0)));
    d=min(d,segDist(p,vec2(0.0,152.0),vec2(32.9,133.0)));
    d=min(d,segDist(p,vec2(32.9,133.0),vec2(32.9,95.0)));
    d=min(d,segDist(p,vec2(32.9,95.0),vec2(0.0,76.0)));
    d=min(d,segDist(p,vec2(0.0,152.0),vec2(-32.9,133.0)));
    d=min(d,segDist(p,vec2(-32.9,133.0),vec2(-32.9,95.0)));
    d=min(d,segDist(p,vec2(-32.9,95.0),vec2(0.0,76.0)));
    d=min(d,segDist(p,vec2(0.0,76.0),vec2(0.0,38.0)));
    return d; }
  vec2 rioDist(vec2 p){ // principal, vasos
    float eixo=170.0+45.0*sin(p.x/210.0)+20.0*sin(p.x/73.0);
    float vasos=min(min(segDist(p,vec2(-540.0,-300.0),vec2(-150.0,120.0)),
      segDist(p,vec2(540.0,-280.0),vec2(190.0,210.0))),
      min(segDist(p,vec2(-500.0,320.0),vec2(-240.0,140.0)),
      segDist(p,vec2(500.0,320.0),vec2(240.0,215.0))));
    return vec2(abs(p.y-eixo),vasos); }
  void main(){
    vec2 p=vpos.xz;
    float distCam=length(vpos-uCamLocal);
    float detalhe=1.0-smoothstep(180.0,460.0,distCam); // longe: sem shimmer
    // C2-2: detailTex multi-escala (ja residente, 0 VRAM extra) no
    // lugar do hashR em bloco (confetti 50 cm/2 m). 2 taps Baixo,
    // 3 Medio/Alto via uTerreno (mesmo limiar do terrainProg).
    vec2 pRot=vec2(p.x*0.80-p.y*0.60,p.x*0.60+p.y*0.80);
    vec4 tMac=texture(detail,p*0.025), tMic=texture(detail,pRot*0.14);
    float dMacro=tMac.a;  // G1: mottling (antes .r, que virou normal x)
    float dMicro=tMic.b;  // G1: altura (antes .g, que virou normal y)
    float dFino=(uTerreno>0.75&&detalhe>0.02)?textureLod(detail,p*0.38,1.0).b:dMicro;
    // Frente 4: fora da celula autoral o entorno e varzea trabalhada —
    // talhao/canal continuam a mesma grade/hash da faixa autoral (sem
    // costura na borda), rua vira caminho estreito, lote some. Forca cai
    // com a distancia da ancora e nasce com a epoca (antes: varzea/mata).
    float foraAutoral=smoothstep(248.0,312.0,max(abs(p.x),abs(p.y)));
    float raioAncora=length(p);
    // Ilha pequena: repintura anti-turquesa DESLIGADA (apagava rio/mar).
    float agua=uIlhaPequena>0.5?0.0:smoothstep(0.03,0.14,vcol.b-vcol.r);
    vec3 hex=hexInfo(p);
    float dBorda=hex.z, dRota=rotaDist(p);
    float urbanoFavo=1.0-smoothstep(300.0,400.0,raioAncora);
    vec2 dRioV=rioDist(p); float dRio=min(dRioV.x,dRioV.y);
    float rioMasc=max(1.0-smoothstep(8.0,12.0,dRioV.x),
      1.0-smoothstep(3.5,6.0,dRioV.y));
    // Quarteirao: variacao por celula hexagonal (pequena) ou bloco 64 m.
    vec2 bloco=uIlhaPequena>0.5?hex.xy*0.01:floor((p+32.0)/64.0);
    vec3 col=vcol*(0.90+0.20*hashR(bloco));
    // Print Alto 26/12: base turquesa de agua rasa lia como rio no
    // chao inteiro da vila. Recorte e terra firme: agua so canal/
    // tanque explicitos abaixo; base de bioma aquatico vira varzea.
    col=mix(col,vec3(0.30,0.44,0.20)*(0.90+0.20*hashR(bloco)),agua*0.94);
    col*=0.94+0.12*dMacro; // quebra repeticao do quarteirao
    col*=1.0+((dMicro-0.5)*0.14+(dFino-0.5)*0.08)*detalhe;
    // Fatia Kuralis item 1: grama de varzea manchada em matiz — placa
    // amarelada seca e placa verde-fundo umida, escala ~25 m, sem
    // custo novo (reusa tMac/tMic ja amostrados).
    float placaSeca=smoothstep(0.58,0.78,tMac.b*0.6+tMic.a*0.4);
    float placaUmida=smoothstep(0.58,0.78,(1.0-tMac.a)*0.6+tMic.b*0.4);
    col=mix(col,col*vec3(1.22,1.12,0.62),placaSeca*0.38*detalhe);
    col=mix(col,col*vec3(0.62,0.92,0.70),placaUmida*0.34*detalhe);
    // Lotes de 16 m dentro do quarteirao (so leitura urbana da autoral).
    vec2 dLote=abs(mod(p+8.0,16.0)-8.0);
    float lote=uIlhaPequena>0.5
      ? 1.0-smoothstep(0.10,0.38,abs(fract(dBorda/8.0)-0.5)*8.0)
      : 1.0-smoothstep(0.10,0.38,min(dLote.x,dLote.y));
    col*=1.0-0.13*lote*detalhe*(1.0-foraAutoral*0.85);
    // Rua de 64 em 64 (8 m) + avenidas em cruz na ancora (14 m): espelho
    // de mascaraRuaRecorte/RECORTE_GRADE do world.js.
    vec2 dRua=abs(mod(p+32.0,64.0)-32.0);
    // G2 (D2 Claude): beira de rua serrilhada pelo detailTex, nao a regua.
    dRua+=(tMic.b-0.5)*1.6;
    float bordaTalhao=smoothstep(164.0,176.0,max(abs(p.x),abs(p.y)));
    float mataFator=0.0; // p/ dapple de penumbra (C1-5) fora do if
    float aguaLocal=0.0; // item 7 (D4): canal/tanque com fresnel, glint e margem molhada
    float forcaTalhao=(uIlhaPequena>0.5?0.0:1.0)*mix(bordaTalhao,
      1.0-smoothstep(950.0,1650.0,raioAncora),foraAutoral)
      *(0.22+0.78*smoothstep(0.18,0.55,uEpoca))*(1.0-agua);
    if(forcaTalhao>0.01){
      vec2 talhao=floor((p+256.0)/64.0);
      float ht=hashR(talhao+7.0);
      vec3 corTalhao=ht<0.4?vec3(0.30,0.42,0.16)
        :ht<0.7?vec3(0.48,0.44,0.20):vec3(0.40,0.30,0.18);
      float fileira=0.5+0.5*sin((ht<0.5?p.x:p.y)*5.2);
      corTalhao*=0.88+0.24*fileira*max(detalhe,0.35);
      col=mix(col,corTalhao,forcaTalhao*0.92);
      // Mata de borda: parte dos blocos de 128 m fora da autoral fica
      // mata escura (as arvores instanciadas agrupam nas margens).
      // G2: borda da mata deslocada pelo ruido (ate ~8 m) — bloco
      // deixa de ser quadrado perfeito; arvore/capim divergem na margem.
      vec2 blocoMata=floor((p+64.0+(vec2(tMac.b,tMic.b)-0.5)*16.0)/128.0);
      float mata=step(0.72,hashR(blocoMata+53.0))*foraAutoral
        *(1.0-smoothstep(950.0,1650.0,raioAncora));
      vec3 corMata=vec3(0.13,0.30,0.13)
        *(0.80+0.40*dMacro*max(detalhe,0.4));
      col=mix(col,corMata,mata*0.75); mataFator=mata;
      vec2 dCanal=abs(mod(p+16.0,32.0)-16.0);
      float canal=1.0-smoothstep(1.0,1.7,min(dCanal.x,dCanal.y));
      float canalCentro=1.0-smoothstep(0.0,1.25,min(dCanal.x,dCanal.y));
      float margem=(1.0-smoothstep(1.7,2.6,min(dCanal.x,dCanal.y)))-canal;
      col=mix(col,col*vec3(0.45,0.52,0.48),margem*forcaTalhao*0.90); // margem molhada
      float lama=(1.0-smoothstep(1.55,2.05,min(dCanal.x,dCanal.y)))
        -canal; // fio de lama clara colado na agua
      col=mix(col,vec3(0.52,0.46,0.34),clamp(lama,0.0,1.0)*forcaTalhao*0.55);
      vec3 corCanal=mix(vec3(0.16,0.34,0.30),vec3(0.07,0.20,0.20),canalCentro); // sem azul saturado
      col=mix(col,corCanal,canal*forcaTalhao*0.96);
      aguaLocal=max(aguaLocal,canal*forcaTalhao);
    }
    // Centro autoral Kuralis (frente 3): patios agroindustriais e horta
    // nos quarteiroes, por cima do talhao. Rua/praca desenham depois.
    if(uIlhaPequena>0.5&&raioAncora<280.0){
      float patioFavo=0.0;
      patioFavo=max(patioFavo,1.0-smoothstep(26.0,32.0,length(p-vec2(98.7,57.0))));
      patioFavo=max(patioFavo,1.0-smoothstep(26.0,32.0,length(p-vec2(131.6,114.0))));
      patioFavo=max(patioFavo,1.0-smoothstep(26.0,32.0,length(p-vec2(65.8,114.0))));
      patioFavo=max(patioFavo,1.0-smoothstep(26.0,32.0,length(p-vec2(-98.7,-57.0))));
      patioFavo=max(patioFavo,1.0-smoothstep(26.0,32.0,length(p-vec2(-131.6,-114.0))));
      patioFavo=max(patioFavo,1.0-smoothstep(26.0,32.0,length(p-vec2(-65.8,-114.0))));
      col=mix(col,vec3(0.58,0.50,0.38)*(0.86+0.28*dMicro),patioFavo*0.85);
    }
    if(uIlhaPequena<0.5&&max(abs(p.x),abs(p.y))<256.0){
      float patio=max(
        step(68.0,p.x)*step(p.x,164.0)*step(68.0,p.y)*step(p.y,164.0),
        step(-164.0,p.x)*step(p.x,-68.0)*step(-132.0,p.y)*step(p.y,-52.0));
      col=mix(col,vec3(0.58,0.50,0.38)*(0.86+0.28*dMicro),patio*0.85);
      vec2 blocoH=floor((p+32.0)/64.0);
      float horta=step(0.58,hashR(blocoH+31.0))*(1.0-bordaTalhao)
        *smoothstep(36.0,48.0,length(p))*(1.0-smoothstep(160.0,176.0,length(p)))
        *smoothstep(8.0,11.0,min(dRua.x,dRua.y));
      float fileiraH=0.5+0.5*sin(p.x*4.4+hashR(blocoH)*6.28);
      col=mix(col,vec3(0.24,0.40,0.15)*(0.85+0.3*fileiraH),
        horta*0.45*max(detalhe,0.35));
    }
    // Fora da autoral a rua da grade afina p/ caminho de terra entre
    // talhoes (mesmo alinhamento, sem costura); avenida continua cheia.
    float ruaMeia=mix(4.0,1.9,foraAutoral);
    float ruaFavo=(1.0-smoothstep(2.4,4.4,dBorda))*urbanoFavo*(1.0-rioMasc);
    float rotaFavo=1.0-smoothstep(4.7,6.9,dRota);
    float rua=uIlhaPequena>0.5?max(ruaFavo,rotaFavo)
      :max(1.0-smoothstep(ruaMeia,ruaMeia+0.7,dRua.x),
           1.0-smoothstep(ruaMeia,ruaMeia+0.7,dRua.y));
    float avenida=uIlhaPequena>0.5?rotaFavo
      :max(1.0-smoothstep(7.0,7.8,abs(p.x)),1.0-smoothstep(7.0,7.8,abs(p.y)));
    if(uIlhaPequena<0.5) rua=max(rua,avenida)*(1.0-agua*0.9);
    float calcada=uIlhaPequena>0.5
      ? max(smoothstep(3.6,4.4,dBorda)*(1.0-smoothstep(5.4,6.2,dBorda))*urbanoFavo,
            smoothstep(5.9,6.9,dRota)*(1.0-smoothstep(7.9,8.7,dRota)))
      : max(smoothstep(3.7,4.3,dRua.x)*(1.0-smoothstep(5.3,6.1,dRua.x)),
            smoothstep(3.7,4.3,dRua.y)*(1.0-smoothstep(5.3,6.1,dRua.y)))
        *(1.0-foraAutoral);
    if(uIlhaPequena<0.5)
      calcada=max(calcada,max(smoothstep(6.7,7.3,abs(p.x))*(1.0-smoothstep(8.4,9.2,abs(p.x))),
                              smoothstep(6.7,7.3,abs(p.y))*(1.0-smoothstep(8.4,9.2,abs(p.y)))));
    col=mix(col,vec3(0.60,0.56,0.46),calcada*(1.0-rua)*0.85);
    vec3 terra=mix(vec3(0.30,0.23,0.16),vec3(0.46,0.37,0.26),
      smoothstep(0.35,0.75,tMic.a*0.55+tMac.b*0.45)); // terra em 2 tons
    col=mix(col,terra*(0.88+0.24*dMicro),rua*0.94); // terra batida
    // C2-2 rua pisada: trilho de roda compactado escurece ~12% e o
    // acostamento esverdeia (capim invadindo a borda).
    float dRuaMin=min(dRua.x,dRua.y);
    // Quadrado por multiplicacao, nunca pow(base,2.0): em GLSL pow e
    // indefinido p/ base negativa (dRuaMin<1.55) e vira NaN no Adreno
    // — faixa preta no eixo da rua que contamina col inteiro (C2-2).
    float qTrilho=(dRuaMin-1.55)/0.45;
    float qTrilhoF=(dBorda-1.4)/0.45;
    float trilho=uIlhaPequena>0.5?exp(-qTrilhoF*qTrilhoF)*ruaFavo
      :exp(-qTrilho*qTrilho)*rua;
    float qTrilhoAv=uIlhaPequena>0.5?abs(dRota-2.2)/0.55
      :min(abs(abs(p.x)-2.6),abs(abs(p.y)-2.6))/0.55;
    float trilhoAv=exp(-qTrilhoAv*qTrilhoAv)*avenida;
    col*=1.0-0.12*max(trilho,trilhoAv)*detalhe;
    float bordaRua=uIlhaPequena>0.5
      ? smoothstep(3.6,4.9,dBorda)*(1.0-smoothstep(4.9,6.0,dBorda))*urbanoFavo
      : smoothstep(ruaMeia-0.8,ruaMeia+0.5,dRuaMin)
        *(1.0-smoothstep(ruaMeia+0.5,ruaMeia+1.6,dRuaMin));
    col=mix(col,vec3(0.24,0.29,0.14),
      bordaRua*0.32*(1.0-foraAutoral*0.5)*detalhe);
    // Faixa central tracejada das avenidas (some com a distancia da vila).
    float faixa=uIlhaPequena>0.5
      ? (1.0-smoothstep(0.14,0.30,dRota))*step(mod(p.x+p.y,6.0),3.0)
      : max((1.0-smoothstep(0.14,0.30,abs(p.y)))*step(mod(p.x,6.0),3.0),
            (1.0-smoothstep(0.14,0.30,abs(p.x)))*step(mod(p.y,6.0),3.0));
    col=mix(col,vec3(0.85,0.82,0.70),faixa*avenida*0.75*detalhe
      *(1.0-0.75*smoothstep(650.0,1250.0,raioAncora)));
    // Praca central da ancora (raio 32 m): pedra clara, anel de borda.
    float rPraca=length(p);
    float sdfPraca=max(abs(p.x),max(abs(0.5*p.x+0.8660254*p.y),
      abs(-0.5*p.x+0.8660254*p.y))); // celula central do favo
    float pracaMask=uIlhaPequena>0.5?1.0-smoothstep(30.9,33.9,sdfPraca)
      :1.0-smoothstep(30.0,34.0,rPraca);
    col=mix(col,vec3(0.66,0.62,0.52)*mix(0.88,1.08,dMicro),
      pracaMask*0.80); // pedra gasta (C2-2)
    vec2 dJunta=abs(mod(p,2.0)-1.0); // junta sutil de lajes 2 m
    col*=1.0-0.10*(1.0-smoothstep(0.03,0.09,min(dJunta.x,dJunta.y)))
      *step(0.25,detalhe)*(1.0-smoothstep(28.0,32.0,rPraca));
    col*=1.0-0.18*(uIlhaPequena>0.5
      ?1.0-smoothstep(0.4,1.2,abs(sdfPraca-32.9))
      :1.0-smoothstep(0.4,1.2,abs(rPraca-32.0)));
    // Praca autoral (frente 3): tanque de irrigacao no centro (mastro
    // no meio), anel de pedra e caminhos diagonais p/ as bancas.
    float raioDiag=1.0-smoothstep(1.2,2.2,abs(abs(p.x)-abs(p.y)));
    col=mix(col,vec3(0.72,0.66,0.54),
      raioDiag*(1.0-smoothstep(28.0,32.0,rPraca))*0.5);
    col*=1.0-0.15*(1.0-smoothstep(0.3,0.9,abs(rPraca-18.0)));
    // Canal da grade passa no eixo da avenida (x=0): sem limpar,
    // fresnel da agua viva pintava a terra batida de turquesa.
    aguaLocal*=(1.0-rua)*smoothstep(28.0,34.0,rPraca);
    if(uIlhaPequena>0.5){ // rio analitico + mar da folha (sem repintura)
      float margemRio=clamp((1.0-smoothstep(11.0,20.0,dRio))-rioMasc,0.0,1.0);
      col=mix(col,col*vec3(0.42,0.50,0.46),margemRio*0.85);
      vec3 corRio=mix(vec3(0.05,0.30,0.36),vec3(0.10,0.42,0.44),
        smoothstep(0.0,10.0,dRio));
      col=mix(col,corRio,rioMasc*0.96*(1.0-rotaFavo*0.9));
      aguaLocal=max(aguaLocal,rioMasc*(1.0-rotaFavo*0.85));
      aguaLocal=max(aguaLocal,1.0-smoothstep(-2.6,-1.6,vpos.y));
    }
    float bordaTanque=smoothstep(5.0,5.5,rPraca)*(1.0-smoothstep(6.0,6.6,rPraca));
    col=mix(col,vec3(0.62,0.58,0.50),bordaTanque*0.92);
    float mTanque=(1.0-smoothstep(5.0,5.4,rPraca));
    col=mix(col,vec3(0.09,0.26,0.31),mTanque*0.88);
    float mTanqueBorda=(1.0-smoothstep(4.5,5.2,rPraca))-mTanque*0.5;
    col*=mix(1.0,0.78,clamp(mTanqueBorda,0.0,1.0)); // anel interno umido
    aguaLocal=max(aguaLocal,mTanque*0.92);
    // Borda da celula (512 m): linha teal discreta = streaming legivel
    // (frente 4: conteudo entrou nas vizinhas, debug enfraquecido).
    vec2 dCel=abs(mod(p+256.0,512.0)-256.0);
    float borda=1.0-smoothstep(0.35,1.0,min(dCel.x,dCel.y));
    col=mix(col,vec3(0.10,0.52,0.44),borda*0.16
      *(uIlhaPequena>0.5?0.0:1.0)*(1.0-smoothstep(420.0,760.0,distCam)));
    // C1-5: faixa adjacente a lote/calcada escurece (contato com
    // muro/casa) e o chao de mata ganha dapple claro/escuro organico
    // (penumbra de dossel sem FBO, mesmo padrao sin do feixe).
    // G2 (D2 Claude): manchas umidas e de terra no chao livre (canal
    // .a do detailTex estava sem uso); limiares sao chute a calibrar
    // no olho do G52.
    float livre=(1.0-rua)*(1.0-calcada)*(1.0-agua)*(1.0-pracaMask);
    col*=mix(vec3(1.0),vec3(0.72,0.75,0.70),smoothstep(0.52,0.68,tMac.a)*livre);
    col=mix(col,vec3(0.34,0.28,0.20),
      smoothstep(0.54,0.68,tMic.a*0.6+tMac.b*0.4)*livre*detalhe*0.5);
    float faixaAdj=clamp(lote*(1.0-foraAutoral)+calcada,0.0,1.0);
    col*=mix(1.0,0.84,faixaAdj*detalhe*(1.0-rua));
    float lacLocal=smoothstep(0.05,0.95,0.5+0.5*sin(
      dot(p,vec2(0.83,0.55))*1.35
      +sin(dot(p,vec2(-0.55,0.83))*0.42)*1.9));
    col*=mix(1.0,0.62+0.38*lacLocal,mataFator*0.85);
    col*=1.0-0.45*(distCam<560.0?sombraLocal(vpos,vec3(0.0,1.0,0.0)):0.0)*uSolForca;
    // G1 (D2 Claude): F3-A apagado — lia .g como altura, mas .g virou
    // normal y; o relevo agora vem do normal map abaixo, centrado.
    // Modulacao solar do chao (auditoria Gemini C1-3): altura do sol e
    // tint quente acendem o chao no crepusculo em vez de so a nevoa
    // mudar. uAmbiente fica: sem ele a formula do auditor dava
    // ~[0,69,0,76,0,84] a meia-noite (chao aceso); com ele, noite
    // segue [0,16,0,20,0,30] e as 14h o fator e ~[1,14,1,05,0,94].
    // F1 (Claude) + normal map rg do detailTex iluminado pelo sol (micro-relevo real no chao)
    vec2 nmA=detalhe>0.02?textureLod(detail,p*0.11,0.5).rg*2.0-1.0:vec2(0.0);
    vec2 nmB=(uTerreno>0.75&&detalhe>0.02)?textureLod(detail,p*0.43+vec2(0.37,0.19),1.0).rg*2.0-1.0:vec2(0.0);
    // G1: detail_tex ja grava -gx/-gy; negar de novo invertia o relevo.
    vec3 nChao=normalize(vec3(nmA.x*0.55+nmB.x*0.35,1.0,nmA.y*0.55+nmB.y*0.35));
    // G1: centrado na elevacao do sol — plano=1.0 em qualquer hora
    // (antes +10% as 14h, -20% a noite, desfazendo o F1).
    float nSol=1.0+0.38*uSolForca*(max(dot(nChao,uSolDir),0.0)-max(uSolDir.y,0.0));
    col*=nSol*uAmbiente*mix(mix(0.66,0.84,uNoite),1.08,smoothstep(0.0,0.85,uSolDir.y))
      *mix(vec3(0.82,0.90,1.0),vec3(1.02,0.99,0.92)*uSolTinta,uSolForca);
    if(uIlhaPequena>0.5&&distCam<1200.0){ // hillshade dos morros reais
      vec3 nGeo=cross(dFdy(vpos),dFdx(vpos));
      float nl=length(nGeo); nGeo=nl>1e-6?nGeo/nl:vec3(0.0,1.0,0.0);
      if(nGeo.y<0.0) nGeo=-nGeo;
      float declive=1.0-nGeo.y;
      float hs=clamp(dot(nGeo,uSolDir)/max(uSolDir.y,0.20),0.55,1.35);
      col*=mix(1.0,hs,smoothstep(0.015,0.16,declive)*0.55*uSolForca);
    }
    // Item 7 (D4): agua viva local (canal/tanque) — ondulacao barata,
    // fresnel de ceu e glint de sol, zero FBO novo.
    if(aguaLocal>0.01){
      vec3 Vw=normalize(uCamLocal-vpos);
      // D4-5/D1: ondas de 2,7-3,7 m cintilavam longe sem corte.
      float fadeOnda=1.0-smoothstep(40.0,160.0,distCam);
      float o1=(sin((p.x-uTempo*1.45)*1.7)*0.5+sin((p.y+uTempo*1.15)*2.3)*0.5)*fadeOnda;
      float o2=(tMic.r-0.5)*0.6+o1*0.30;
      vec3 Nw=normalize(vec3(o2*0.26,1.0,cos((p.x-p.y)*1.5-uTempo*1.6)*0.20));
      float fvW=1.0-max(dot(Nw,Vw),0.0);
      float fresW=0.04+0.96*fvW*fvW*fvW*fvW;
      vec3 reflexoCeu=mix(uCeuBaixo,uCeuAlto,0.35);
      col=mix(col,reflexoCeu*mix(0.35,1.0,uSolForca+uNoite*0.35),fresW*0.52*aguaLocal);
      // Fatia Kuralis item 4: reflexo falso barato — faixas verticais
      // escuras de mata/casa tremendo na correnteza + fio de corrente
      // clara descendo o canal. Sem FBO, so seno e detailTex.
      float faixaRefl=0.5+0.5*sin(p.x*2.6+sin(p.y*1.8+uTempo*0.7)*1.6);
      col*=1.0-0.30*smoothstep(0.62,0.92,faixaRefl)*aguaLocal
        *mix(0.35,1.0,uSolForca)*fadeOnda;
      float corrente=0.5+0.5*sin((p.x+p.y)*3.4-uTempo*2.6+tMic.r*5.0);
      col+=vec3(0.10,0.14,0.13)*smoothstep(0.78,0.97,corrente)
        *aguaLocal*fadeOnda*uSolForca;
      vec3 Hw=Vw+uSolDir; Hw/=max(length(Hw),1e-4);
      float ndhW=max(dot(Nw,Hw),1e-4);
      float g2=ndhW*ndhW; float g4=g2*g2; float g16=g4*g4; g16=g16*g16;
      col+=vec3(1.0,0.90,0.72)*uSolTinta*uSolForca*g16*g16*1.65*aguaLocal;
      float espumaL=smoothstep(0.66,0.92,0.5+0.5*o1)*(1.0-smoothstep(0.75,1.0,aguaLocal));
      col=mix(col,vec3(0.84,0.92,0.93)*uAmbiente,espumaL*0.32*aguaLocal*(1.0-mTanque));
    }
    // Noite: pocilga de luz quente na rua/avenida e fio quente no
    // canal/tanque (reflexo falso das janelas, sem FBO/luz nova).
    float luzRua=max(rua,avenida)*uJanela;
    col+=vec3(0.55,0.32,0.13)*luzRua*0.30*(0.6+0.4*dMicro);
    // Pocas dos postes da avenida (grade 32 m, lados +-8 m): rua
    // preta com poste apagado no print noite Alto 26/12.
    float pocaFavo=1e5;
    pocaFavo=min(pocaFavo,length(p-vec2(0.0,190.0)));
    pocaFavo=min(pocaFavo,length(p-vec2(0.0,152.0)));
    pocaFavo=min(pocaFavo,length(p-vec2(32.9,114.0)));
    pocaFavo=min(pocaFavo,length(p-vec2(-32.9,114.0)));
    pocaFavo=min(pocaFavo,length(p-vec2(0.0,76.0)));
    pocaFavo=min(pocaFavo,length(p-vec2(0.0,38.0)));
    float dzPoste=mod(p.y+16.0,32.0)-16.0;
    float dxPoste=min(abs(p.x-8.0),abs(p.x+8.0));
    float poca=exp(-(dxPoste*dxPoste+dzPoste*dzPoste)/60.0);
    float dzPosteX=mod(p.x+16.0,32.0)-16.0;
    float dxPosteX=min(abs(p.y-8.0),abs(p.y+8.0));
    poca=max(poca,exp(-(dxPosteX*dxPosteX+dzPosteX*dzPosteX)/60.0));
    col+=vec3(0.85,0.52,0.20)*(uIlhaPequena>0.5
      ?exp(-pocaFavo*pocaFavo/60.0):poca*avenida)*uJanela*0.42;
    col+=vec3(0.85,0.48,0.18)*aguaLocal*uJanela*0.20;
    // Nevoa em metros + veu da troca (esconde a materializacao do chao).
    vec3 dir=(vpos-uCamLocal)/max(distCam,0.001);
    float f=smoothstep(uNevoaLocal.x,uNevoaLocal.y,distCam)*0.62;
    // N1 (D3 Claude): nevoa azulada por canal — longe azula antes de
    // fechar, silhueta separa do fundo em vez de virar cor de horizonte.
    vec3 f3=min(f*vec3(0.90,1.0,1.18),vec3(0.86));
    col=mix(col,corHorizonte(pow(max(dot(dir,uSolDir),0.0),6.0)),f3);
    if(uGrade>0.5) col=grade(col);
    // Alfa do crossfade x fade radial na borda do 3x3 (sem parede: o chao
    // dissolve p/ o mapa e materializa a frente ao andar).
    float alfa=uAlfa*(1.0-smoothstep(640.0,780.0,length(p-uCentroLocal)));
    if(alfa<0.004) discard;
    o=vec4(col,alfa);
  }`);
  const recU = { mvp: gl.getUniformLocation(recProg, 'mvp'),
    grade: gl.getUniformLocation(recProg, 'uGrade'),
    alfa: gl.getUniformLocation(recProg, 'uAlfa'),
    veu: gl.getUniformLocation(recProg, 'uVeu'),
    epoca: gl.getUniformLocation(recProg, 'uEpoca'),
    tempo: gl.getUniformLocation(recProg, 'uTempo'),
    camLocal: gl.getUniformLocation(recProg, 'uCamLocal'),
    nevoaLocal: gl.getUniformLocation(recProg, 'uNevoaLocal'),
    centroLocal: gl.getUniformLocation(recProg, 'uCentroLocal'),
    solDir: gl.getUniformLocation(recProg, 'uSolDir'),
    tom: gl.getUniformLocation(recProg, 'uTom'),
    detail: gl.getUniformLocation(recProg, 'detail'),
    terreno: gl.getUniformLocation(recProg, 'uTerreno'),
    ilhaPequena: gl.getUniformLocation(recProg, 'uIlhaPequena'),
    ...locsSombra(recProg), ...locsTinta(recProg) };
  // MVP local (metros): mesma convencao do mat4 do mapa via
  // posicaoCameraLocal; near/far em metros, FOV herdado do mapa p/ o
  // enquadramento nao pular na troca. Colisao fina (frente 5): piso da
  // camera = chao local amostrado ao redor (alturaChaoLocalM, fonte
  // unica) + 1,7 m e topo dos obstaculos (casa/agro/arvore/mobilia dos
  // layouts autoral+procedural, borda suave de pisoObstaculoLocal) —
  // orbitar baixo desliza por cima do telhado, nunca atravessa a casa
  // nem enterra no chao. Y desce suavizado so no recorte pleno (na troca
  // o distLocalM muda rapido e suavizar atrasaria o enquadramento da F1).
  function mvpRecorte(aspect) {
    const centro = S.recorte.centroLocal;
    const alvoY = alturaChaoLocalM(centro.x, centro.z, datumRecorteM) + 1.3;
    let cam;
    if (S.primeiraPessoa && S.avatar.ativo && S.avatar.modo === 'pe' &&
        S.recorte.t > 0.85) {
      // Olho a 1,7 m sobre o chao local, alvo = olho + forward do
      // olhar (arrasto gira yaw/pitchOlho). Sem piso de orbita: quem
      // colide e o centro (frente 5), o olho nao entra na parede.
      const olhoY = alturaChaoLocalM(centro.x, centro.z, datumRecorteM) +
        ENTRADA_KURALIS.olhoM;
      const fwdOlho = olharPrimeiraPessoa(S.yaw, S.pitchOlho);
      cam = { pos: [centro.x, olhoY, centro.z],
        alvo: [centro.x + fwdOlho[0] * 10, olhoY + fwdOlho[1] * 10,
          centro.z + fwdOlho[2] * 10] };
      S.recorteCamY = olhoY;
    } else {
      cam = posicaoCameraLocal(S.recorte, S.yaw, S.pitch, alvoY);
      const piso = pisoCameraLocalRecorte(cam.pos[0], cam.pos[2]);
      cam.pos[1] = S.recorte.t > 0.85
        ? suavizarCamY(S.recorteCamY, cam.pos[1], piso, S.dtFrame)
        : Math.max(cam.pos[1], piso);
      S.recorteCamY = cam.pos[1];
    }
    let fwd = [cam.alvo[0] - cam.pos[0], cam.alvo[1] - cam.pos[1],
               cam.alvo[2] - cam.pos[2]];
    const fl = Math.hypot(...fwd) || 1; fwd = fwd.map(v => v / fl);
    let right = [-fwd[2], 0, fwd[0]];
    const rl = Math.hypot(...right) || 1; right = right.map(v => v / rl);
    const up = [right[1] * fwd[2] - right[2] * fwd[1],
                right[2] * fwd[0] - right[0] * fwd[2],
                right[0] * fwd[1] - right[1] * fwd[0]];
    // Ceu usa a MESMA base da camera do recorte: antes lia a orbita
    // do mapa (mat4) e o horizonte do ceu rolava contra o chao ao
    // girar em 1a pessoa. right horizontal = horizonte nivelado.
    baseCam = { fwd, right, up };
    const f = 1 / Math.tan(meiaFov(S.dist, aspect));
    const near = S.primeiraPessoa ? 0.08 : clamp(S.recorte.distLocalM * 0.01, 0.08, 1.5), far = 3200;
    const view = [
      right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0,
      right[2], up[2], -fwd[2], 0,
      -(right[0] * cam.pos[0] + right[1] * cam.pos[1] + right[2] * cam.pos[2]),
      -(up[0] * cam.pos[0] + up[1] * cam.pos[1] + up[2] * cam.pos[2]),
      fwd[0] * cam.pos[0] + fwd[1] * cam.pos[1] + fwd[2] * cam.pos[2], 1];
    const projDe = (n, fa) => [f / aspect, 0, 0, 0, 0, f, 0, 0,
      0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
    const multiplica = proj => {
      const out = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0; for (let k = 0; k < 4; k++) s += proj[k * 4 + r] * view[c * 4 + k];
        out[c * 4 + r] = s;
      }
      return out;
    };
    // Fundo (item 5): mesma camera, far de 60 km e near folgado — a
    // precisao de depth do recorte (near 0,08) nao paga o horizonte.
    return { mvp: multiplica(projDe(near, far)),
      mvpFundo: multiplica(projDe(40, 60000)),
      camPos: cam.pos, right, up };
  }
  // Recorte 1:1 (frente 3): centro autoral Kuralis 1:1 na celula (0,0).
  // Layout puro em world.js (layoutAutoralRecorte, prefixo por nivel);
  // aqui so assentamento em alturaChaoLocalM + render. Casas reusam o
  // MESMO mesh/atlas do kit modular (tipo 0 Kuralis, casa ~7-9 m) com
  // epoca/Escala do Tempo valendo igual (uEpoca, detalhe colapsa no
  // Baixo via uQual); props instanciados por tipo (arvore/agro/mobilia)
  // crescem com a obra; cercas fundidas numa malha estatica. Consumo da
  // reserva da frente 2: Baixo 94/160 instancias (sobram 66 p/ a F4),
  // tris contados em S.recorteAutoral. Nevoa/alfa iguais aos do chao
  // (metros, crossfade, fade radial 640-780) p/ nascer junto no veu.
  const GLSL_SAIDA_LOCAL = `
  uniform float uAlfa; uniform float uVeu; uniform vec3 uCamLocal;
  uniform vec2 uNevoaLocal; uniform vec2 uCentroLocal;
  vec4 saidaLocal(vec3 col, vec3 vpos){
    float distCam=length(vpos-uCamLocal);
    vec3 dir=(vpos-uCamLocal)/max(distCam,0.001);
    float f=smoothstep(uNevoaLocal.x,uNevoaLocal.y,distCam)*0.62;
    // N1 (D3 Claude): nevoa azulada por canal — longe azula antes de
    // fechar, silhueta separa do fundo em vez de virar cor de horizonte.
    vec3 f3=min(f*vec3(0.90,1.0,1.18),vec3(0.86));
    col=mix(col,corHorizonte(pow(max(dot(dir,uSolDir),0.0),6.0)),f3);
    float alfa=uAlfa*(1.0-smoothstep(640.0,780.0,length(vpos.xz-uCentroLocal)));
    return vec4(col,alfa);
  }`;
  const casaLocalProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec2 uv; layout(location=2) in vec3 nor;
  layout(location=3) in vec4 inst; layout(location=4) in vec4 inst2; layout(location=5) in float aMod;
  uniform mat4 mvp; uniform float uEpoca; uniform float uQual;
  out vec2 vuv; out vec3 vnor; out vec3 vpos; out vec3 vtom; out float vnovo;
  out float vLocalY;
  out vec3 vjanela;
  out vec2 vrep; // conserto C1 (D3): repeticoes do tile na casa 1:1
  out float vBeiral; // conserto C3 (D3): y local da parede
  out float vModulo; out float vHashCasa;
  void main(){
    float c=cos(inst.w), sn=sin(inst.w);
    float hash=inst2.w;
    float obra=clamp((uEpoca-hash*0.55)/0.45,0.0,1.0); // progressoCasa
    float modulo=floor(aMod+0.001);
    float detalhe=step(0.4,fract(aMod))*step(uQual,0.5); // colapsa no Baixo
    float g; vec3 ancora;
    if (modulo<0.5)      { g=smoothstep(0.00,0.25,obra); ancora=vec3(0.0,0.0,0.0); }
    else if (modulo<1.5) { g=smoothstep(0.22,0.58,obra); ancora=vec3(0.0,0.7,0.0); }
    else if (modulo<2.5) { g=smoothstep(0.55,0.82,obra); ancora=vec3(0.0,2.7,0.0); }
    else if (modulo>5.5) { // lote/caminho (6) com a fundacao, cerca (7) no fim
      g = modulo<6.5 ? smoothstep(0.00,0.25,obra) : smoothstep(0.80,1.00,obra);
      ancora=vec3(0.0,0.0,0.0);
    } else { // anexo Kuralis: varanda (3), silo (4) ou galpao (5) por hash
      float v=fract(hash*13.73+0.37);
      float quer = modulo<3.5 ? step(v,0.3499)
        : modulo<4.5 ? step(0.35,v)*step(v,0.6499)
        : step(0.65,v)*step(v,0.7999);
      g=smoothstep(0.80,1.00,obra)*quer;
      ancora=vec3(modulo<3.5?3.4:modulo<4.5?4.35:4.6,0.0,0.0);
    }
    g*=1.0-detalhe;
    // Escala do Tempo: toda casa comeca palafita e assenta no chao.
    float palafita=step(uEpoca,0.22+hash*0.20);
    if (modulo<0.5) g*= fract(aMod)>0.1 ? palafita : 1.0-palafita;
    vec3 q=ancora+(pos-ancora)*g;
    float morphZ=mix(1.0,2.29,palafita); // fundacao vira palafita alta
    float yF=0.7*morphZ, yP=yF+2.0;
    q.y = q.y<0.7 ? q.y*morphZ : q.y<2.7 ? yF+(q.y-0.7) : yP+(q.y-2.7);
    vec3 p=q*inst2.x;
    p=vec3(p.x*c+p.z*sn, p.y, -p.x*sn+p.z*c)+inst.xyz;
    vnor=vec3(nor.x*c+nor.z*sn, nor.y, -nor.x*sn+nor.z*c);
    vuv=uv;
    float telha=step(0.25,fract(inst2.y));
    if(uEpoca<0.30) telha=0.0;
    if(uEpoca>0.60&&fract(hash*3.71+0.07)>0.40) telha=1.0;
    if(uv.y<0.5) vuv.x+=telha*0.5; // palha -> telha
    if(uEpoca>0.60&&modulo>0.5&&modulo<1.5&&uv.y>=0.5&&uv.x<0.5
       &&fract(hash*5.13+0.29)>0.45) vuv.x+=0.5; // parede vira alvenaria
    vec3 tint=vec3(1.05,0.98,0.88);
    if((modulo>1.5&&modulo<2.5||modulo>2.5&&modulo<3.5)&&telha>0.5
       &&fract(hash*7.31+0.13)>0.72) tint*=vec3(0.72,0.80,0.92); // zinco
    if(uEpoca<0.30) tint*=vec3(0.92,0.85,0.75);
    if(uEpoca>0.85&&fract(hash*9.17+0.41)>0.55) tint*=vec3(0.95,1.02,1.08);
    vtom=tint*inst2.z; vpos=p; vLocalY=q.y*inst2.x;
    vnovo=(1.0-smoothstep(0.97,1.0,obra))*step(0.5,aMod);
    // cantoJanela idem casa-simbolo: uv do atributo ja e do atlas,
    // janela em x[0.31,0.47] y[0.775,0.975].
    float cantoJanela=step(abs(uv.x-0.31),0.005)+step(abs(uv.x-0.47),0.005);
    cantoJanela*=step(abs(uv.y-0.775),0.005)+step(abs(uv.y-0.975),0.005);
    vjanela=vec3(uv, step(0.5,modulo)*step(modulo,1.5)*min(cantoJanela,1.0)
      *step(fract(hash*7.13+0.31),0.88)); // mais janela acesa (print noite)
    // Conserto C1/C3 (D3 Claude): no D2 o bloco foi pro casaProg
    // (casa-simbolo do mapa) e a casa 1:1 seguiu maquete. Copiado
    // daqui; cor C3 compoe com o tint local (epoca/zinco), nao troca.
    vrep=vec2(1.0);
    float cheio=step(abs(abs(fract(uv.y*2.0)-0.5)-0.488),0.004);
    if(cheio>0.5){
      if(vuv.y<0.5){ if(modulo<3.5||modulo>4.5) vrep=vec2(4.0,2.0); }
      else if((modulo>0.5&&modulo<1.5)||(modulo>4.5&&modulo<5.5)) vrep=vec2(vuv.x<0.5?4.0:5.0,1.0);
      else if(modulo<0.5) vrep=vec2(5.0,1.0);
      if(modulo>0.5&&modulo<1.5){
        float faixa=fract(hash*11.3+0.2);
        vec3 corCasa=faixa<0.25?vec3(1.18,1.14,1.02)
          :faixa<0.5?vec3(1.12,0.84,0.66)
          :faixa<0.75?vec3(0.78,0.94,0.88):vec3(1.08,0.96,0.74);
        vtom*=mix(vec3(1.0),corCasa,0.85); // fatia Kuralis: cor de verdade
      }
    }
    vBeiral=(modulo>0.5&&modulo<1.5&&abs(nor.y)<0.5)?pos.y:0.0;
    vModulo=modulo; vHashCasa=hash;
    gl_Position=mvp*vec4(p,1.0);
  }`, `#version 300 es
  precision highp float; in vec2 vuv; in vec3 vnor; in vec3 vpos; in vec3 vtom; in float vnovo;
  in vec3 vjanela; in float vLocalY; in vec2 vrep; in float vBeiral;
  in float vModulo; in float vHashCasa;
  uniform sampler2D uAtlas; uniform float uGrade; out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_LUZ_LOCAL}${GLSL_SOMBRA_LOCAL}${GLSL_GRADE}${GLSL_SAIDA_LOCAL}
  void main(){
    vec3 n=normalize(vnor);
    vec2 qAtlas=floor(vuv*2.0)*0.5, fAtlas=(vuv*2.0-qAtlas*2.0-0.012)/0.976;
    vec2 u2=vrep.x+vrep.y>2.5 ? qAtlas+(0.012+0.976*fract(fAtlas*vrep))*0.5 : vuv;
    vec3 alb=textureGrad(uAtlas,u2,dFdx(vuv)*vrep,dFdy(vuv)*vrep).rgb;
    // Fatia Kuralis item 2: fileiras de telha (modulo 2), rodape de
    // pedra na base da parede, faixa clara sob o beiral. Sem geometria.
    float telhado=step(1.5,vModulo)*step(vModulo,2.5);
    float fileira=0.5+0.5*sin(vLocalY*14.0+fract(vHashCasa*3.3)*6.28);
    alb*=1.0-telhado*0.20*fileira;
    alb*=mix(vec3(1.0),vec3(0.55,0.50,0.44),
      (1.0-smoothstep(0.35,0.85,vLocalY))*step(0.5,vModulo)*step(vModulo,1.5)*0.8);
    vec3 col=iluminarHemisferio(alb*vtom*(1.0+0.10*vnovo),n)
      *contatoAO(vLocalY)
      *(1.0-0.42*smoothstep(1.9,2.7,vBeiral)*(1.0-smoothstep(2.7,3.3,vBeiral)))
      *(1.0-0.45*sombraLocal(vpos,n)*uSolForca);
    col*=1.0+0.16*smoothstep(2.55,2.7,vBeiral)*(1.0-smoothstep(2.7,2.9,vBeiral));
    // Anti-flicker: borda da janela suavizada pela derivada de tela
    // (fwidth) — mascara dura de poucos px cintilava ao girar a
    // camera (aliasing sub-pixel), pior no Baixo sem MSAA.
    float aaJan=clamp(fwidth(vjanela.x)+fwidth(vjanela.y),0.004,0.05);
    float jan=vjanela.z*smoothstep(0.34-aaJan,0.34+aaJan,vjanela.x)
      *(1.0-smoothstep(0.44-aaJan,0.44+aaJan,vjanela.x))
      *smoothstep(0.805-aaJan,0.805+aaJan,vjanela.y)
      *(1.0-smoothstep(0.945-aaJan,0.945+aaJan,vjanela.y));
    float moldura=vjanela.z*smoothstep(0.30,0.33,vjanela.x)*(1.0-smoothstep(0.45,0.48,vjanela.x))
      *smoothstep(0.77,0.795,vjanela.y)*(1.0-smoothstep(0.955,0.98,vjanela.y));
    col=mix(col,vec3(0.88,0.84,0.74)*uAmbiente,moldura*0.85); // moldura clara
    col=mix(col,vec3(0.16,0.28,0.36)*uAmbiente,jan*0.85); // vidro de dia
    col=mix(col,vec3(1.0,0.72,0.38)*1.7,jan*uJanela*0.95); // emissivo c/ bloom
    o=saidaLocal(col,vpos);
    if(o.a<0.004) discard;
    if(uGrade>0.5) o.rgb=grade(o.rgb);
  }`);
  const propProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col; layout(location=2) in vec3 nor;
  layout(location=3) in vec4 inst; layout(location=4) in vec4 inst2; layout(location=5) in float aTipo;
  uniform mat4 mvp; uniform float uEpoca; uniform float uTempo;
  out vec3 vcol; out vec3 vnor; out vec3 vpos; out float vLocalY;
  out float vCopa; out float vAlt; out float vTipo; // T2 (D3): folha/luz da copa
  void main(){
    float c=cos(inst.w), sn=sin(inst.w);
    float tipo=inst2.y, hash=inst2.w;
    float obra=clamp((uEpoca-hash*0.55)/0.45,0.0,1.0);
    // Crescimento com a epoca: arvore engrossa, agro sobe tarde,
    // mobilia entra no meio da obra; cerca fundida (tipo -1) sempre.
    float g = tipo<-0.5 ? 1.0
      : tipo<0.5 ? mix(0.30,1.0,smoothstep(0.10,0.95,obra))
      : tipo<2.5 ? smoothstep(0.72,1.0,obra)
      : smoothstep(0.45,0.85,obra);
    if (aTipo>=0.0 && abs(aTipo-tipo)>0.5) g=0.0; // sub-geometria alheia
    float xz = tipo>-0.5 && tipo<0.5 ? mix(0.45,1.0,g) : step(0.001,g);
    // T1 (D3 Claude): copa deixa de ser clone — jitter por vertice
    // (hash da instancia + posicao) e escala XZ/Y por arvore.
    float arv=(tipo>-0.5&&tipo<0.5)?1.0:0.0;
    float copa=arv*step(col.r+0.05,col.g);
    vec3 rj=fract(sin(vec3(dot(pos,vec3(12.9,78.2,37.7)),
      dot(pos,vec3(39.3,11.1,83.1)),dot(pos,vec3(73.1,52.2,9.4)))
      +hash*40.0)*43758.5)-0.5;
    vec3 pv=pos+copa*rj*vec3(1.35,0.85,1.35); // quebra losango (print Alto)
    vec2 escArv=mix(vec2(1.0),
      vec2(0.8+0.45*fract(hash*5.7),0.85+0.35*fract(hash*9.1)),arv);
    // Fatia Kuralis item 3: 3 especies de barlavento na mesma malha
    // (espelho especieArvoreKuralis), zero tri extra — orcamento Baixo
    // intacto. 0 guarda-sol larga/achatada, 1 emergente alta/estreita,
    // 2 palmeira de varzea inclinada com copa alta.
    float espV=fract(hash*13.17+0.11);
    float esp0=arv*step(espV,0.4499);
    float esp1=arv*step(0.45,espV)*step(espV,0.7499);
    float esp2=arv*step(0.75,espV);
    escArv*=vec2(1.0+0.30*esp0-0.22*esp1-0.30*esp2,
                 1.0-0.18*esp0+0.38*esp1+0.22*esp2);
    vec3 q=vec3(pv.x*xz*escArv.x, pv.y*g*escArv.y, pv.z*xz*escArv.x)*inst2.x;
    q.x+=esp2*g*inst2.x*smoothstep(0.0,3.8,pos.y)*1.1; // tronco inclinado
    q.y+=esp2*copa*g*inst2.x*0.9; // copa da palmeira sobe
    if (tipo>-0.5 && tipo<0.5 && pos.y>2.0) // copa balanca nos alisios
      q.xz+=vec2(-0.7071,-0.7071)*sin(uTempo*0.9+hash*6.283)*0.07*(pos.y/7.0)*inst2.x;
    vec3 p=vec3(q.x*c+q.z*sn, q.y, -q.x*sn+q.z*c)+inst.xyz;
    vnor=vec3(nor.x*c+nor.z*sn, nor.y, -nor.x*sn+nor.z*c);
    vcol=col*inst2.z;
    if (tipo>-0.5 && tipo<0.5 && pos.y>2.0) { // copa varia por arvore/especie
      vcol=mix(vcol, vcol*vec3(1.18,1.04,0.55), fract(hash*7.7)*0.7);
      vcol=mix(vcol, vcol*vec3(0.72,1.02,0.62), esp1*0.55); // emergente fundo
      vcol=mix(vcol, vcol*vec3(1.30,1.18,0.52), esp2*0.60); // palmeira clara
    }
    vpos=p; vLocalY=q.y; vCopa=copa; vAlt=pos.y; vTipo=tipo;
    gl_Position=mvp*vec4(p,1.0);
  }`, `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vnor; in vec3 vpos; in float vLocalY;
  in float vCopa; in float vAlt; in float vTipo;
  uniform float uGrade; out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_LUZ_LOCAL}${GLSL_SOMBRA_LOCAL}${GLSL_GRADE}${GLSL_SAIDA_LOCAL}
  void main(){
    vec3 n=normalize(vnor);
    // T2 (D3 Claude): mancha de folha perto, gradiente de altura na
    // copa e translucidez contra o sol (borda acende, miolo escuro).
    float dCam=length(vpos-uCamLocal);
    float folha=sin(vpos.x*5.1)*sin(vpos.y*6.3)*sin(vpos.z*4.7);
    vec3 alb=vcol*(1.0+0.35*folha*vCopa*(1.0-smoothstep(25.0,70.0,dCam)))
      *mix(1.0,mix(0.65,1.15,smoothstep(3.6,7.8,vAlt)),vCopa);
    float trs0=max(dot(normalize(vpos-uCamLocal),uSolDir),0.0);
    float trs=trs0*trs0*trs0*vCopa*uSolForca;
    vec3 corProp=(iluminarHemisferio(alb,n)*contatoAO(vLocalY)
      +alb*vec3(1.1,1.2,0.4)*trs*0.8)
      *(1.0-0.45*sombraLocal(vpos,n)*uSolForca);
    // Luminaria do poste (tipo 3, caixa clara no topo) acende a
    // noite: emissivo quente p/ bloom, sem luz nova (print 26/12).
    float luminaria=step(2.5,vTipo)*(1.0-step(3.5,vTipo))
      *smoothstep(5.15,5.35,vAlt)*step(0.6,vcol.r);
    corProp=mix(corProp,vec3(1.0,0.68,0.32)*1.6,luminaria*uJanela);
    o=saidaLocal(corProp,vpos);
    if(o.a<0.004) discard;
    if(uGrade>0.5) o.rgb=grade(o.rgb);
  }`);
  const uniformsLocal = p => ({ mvp: gl.getUniformLocation(p, 'mvp'),
    grade: gl.getUniformLocation(p, 'uGrade'),
    alfa: gl.getUniformLocation(p, 'uAlfa'),
    veu: gl.getUniformLocation(p, 'uVeu'),
    camLocal: gl.getUniformLocation(p, 'uCamLocal'),
    nevoaLocal: gl.getUniformLocation(p, 'uNevoaLocal'),
    centroLocal: gl.getUniformLocation(p, 'uCentroLocal'),
    solDir: gl.getUniformLocation(p, 'uSolDir'),
    tom: gl.getUniformLocation(p, 'uTom'),
    epoca: gl.getUniformLocation(p, 'uEpoca'),
    ...locsSombra(p), ...locsTinta(p) });
  const casaLocalU = { ...uniformsLocal(casaLocalProg),
    atlas: gl.getUniformLocation(casaLocalProg, 'uAtlas'),
    qual: gl.getUniformLocation(casaLocalProg, 'uQual') };
  const propU = { ...uniformsLocal(propProg),
    tempo: gl.getUniformLocation(propProg, 'uTempo') };
  // Geometria de prop por tipo (cor no vertice, normal por face):
  // malhas separadas p/ nao pagar vertice de tipo alheio alem do teto.
  function malhaProp(tipos) {
    const P = [], C = [], N = [], T = [];
    const face = (pts, cor, tipo) => {
      const [a, b, c2] = pts;
      const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
      const v = [c2[0]-a[0], c2[1]-a[1], c2[2]-a[2]];
      let n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      const nl = Math.hypot(...n) || 1; n = n.map(x => x / nl);
      for (const i of (pts.length === 4 ? [0,1,2,0,2,3] : [0,1,2])) {
        P.push(...pts[i]); C.push(...cor); N.push(...n); T.push(tipo);
      }
    };
    const caixa = (cx, cy, cz, sx, sy, sz, cor, tipo) => {
      const x0=cx-sx/2, x1=cx+sx/2, y0=cy-sy/2, y1=cy+sy/2, z0=cz-sz/2, z1=cz+sz/2;
      face([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]], cor, tipo);
      face([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]], cor, tipo);
      face([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]], cor, tipo);
      face([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]], cor, tipo);
      face([[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]], cor, tipo);
    };
    const prisma = (cx, cz, r0, r1, y0, y1, n, cor, tipo) => {
      for (let k = 0; k < n; k++) {
        const a0 = k * Math.PI * 2 / n + Math.PI / n;
        const a1 = (k + 1) * Math.PI * 2 / n + Math.PI / n;
        face([[cx+Math.cos(a1)*r0,y0,cz+Math.sin(a1)*r0],
              [cx+Math.cos(a0)*r0,y0,cz+Math.sin(a0)*r0],
              [cx+Math.cos(a0)*r1,y1,cz+Math.sin(a0)*r1],
              [cx+Math.cos(a1)*r1,y1,cz+Math.sin(a1)*r1]], cor, tipo);
      }
    };
    const cone = (cx, cz, r, y0, y1, n, cor, tipo) => {
      for (let k = 0; k < n; k++) {
        const a0 = k * Math.PI * 2 / n + Math.PI / n;
        const a1 = (k + 1) * Math.PI * 2 / n + Math.PI / n;
        face([[cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r],
              [cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],
              [cx,y1,cz]], cor, tipo);
      }
    };
    // Copa em bipiramide de 6 lados (antes octaedro de 4: silhueta de
    // losango de qualquer angulo). Fase gira o anel p/ as duas copas nao
    // alinharem as arestas. +4 tri/copa sobre o octaedro.
    // Auditoria Gemini C2-1: winding antigo apontava p/ dentro/baixo
    // (normal invertida: face ao sol na sombra, copa lia cristal).
    // Corrigido + normal esferica suave inclinada p/ cima (bent
    // normal ny+0,65) mata a faceta hexagonal de gema.
    const bipiramide = (cx, cy, cz, rx, ry, rz, fase, cor, tipo) => {
      const top=[cx,cy+ry,cz], bot=[cx,cy-ry,cz];
      const anel=[];
      for (let k = 0; k < 6; k++) {
        const a = fase + k * Math.PI / 3;
        anel.push([cx+Math.cos(a)*rx, cy, cz+Math.sin(a)*rz]);
      }
      const faceSuave = pts => {
        for (const q of pts) {
          let nx=(q[0]-cx)/rx, ny=(q[1]-cy)/ry+0.65, nz=(q[2]-cz)/rz;
          const nl=Math.hypot(nx,ny,nz)||1;
          P.push(q[0],q[1],q[2]); C.push(...cor);
          N.push(nx/nl,ny/nl,nz/nl); T.push(tipo);
        }
      };
      for (let k = 0; k < 6; k++) {
        faceSuave([anel[(k+1)%6], anel[k], top]);
        faceSuave([anel[k], anel[(k+1)%6], bot]);
      }
    };
    const MADEIRA=[0.42,0.30,0.19], MADEIRA_ESC=[0.30,0.21,0.13],
      PEDRA=[0.56,0.52,0.45], ZINCO=[0.62,0.68,0.72], ESCURO=[0.16,0.13,0.10];
    for (const tipo of tipos) {
      if (tipo === 0) { // arvore de varzea: tronco + copa dupla achatada
        // Copa em 4 lobulos organicos em camadas (sem bipiramide lisa unica)
        prisma(0, 0, 0.34, 0.24, 0, 3.8, 6, MADEIRA_ESC, 0);
        // T3 (D3 Claude): galhos do tronco pros lobulos da copa
        // (copa nao flutua mais num poste). +18 tri/arvore.
        for (const [bx, by, bz] of [[1.35,5.9,0.75],[-1.15,5.4,-0.65],
            [0.15,6.7,-0.2]]) {
          const A = [[0.16,3,0],[-0.08,3,0.14],[-0.08,3,-0.14]];
          for (let k = 0; k < 3; k++) { const a = A[k], b = A[(k+1)%3];
            face([b, a, [bx+a[0]*0.35, by, bz+a[2]*0.35],
              [bx+b[0]*0.35, by, bz+b[2]*0.35]], MADEIRA_ESC, 0); }
        }
        bipiramide(0, 5.1, 0, 2.75, 1.55, 2.6, 0, [0.15,0.29,0.14], 0);
        bipiramide(1.35, 6.2, 0.75, 1.85, 1.15, 1.75, Math.PI/5, [0.20,0.36,0.16], 0);
        bipiramide(-1.15, 5.7, -0.65, 1.75, 1.1, 1.65, Math.PI/3, [0.17,0.32,0.15], 0);
        bipiramide(0.15, 7.05, -0.2, 1.35, 0.95, 1.3, Math.PI/4, [0.24,0.41,0.18], 0);
      } else if (tipo === 1) { // silo grande da fibra com base, anéis e moldura na porta
        prisma(0, 0, 3.7, 3.65, 0, 1.2, 8, PEDRA, 1);
        prisma(0, 0, 3.4, 3.35, 1.2, 13, 8, [0.64,0.58,0.47], 1);
        prisma(0, 0, 3.52, 3.52, 4.4, 4.85, 8, MADEIRA_ESC, 1);
        prisma(0, 0, 3.50, 3.50, 9.2, 9.65, 8, MADEIRA_ESC, 1);
        cone(0, 0, 4.05, 13, 16.2, 8, [0.52,0.34,0.24], 1);
        caixa(0, 2.25, 3.46, 2.55, 4.5, 0.24, MADEIRA_ESC, 1);
        caixa(0, 2.15, 3.52, 1.95, 4.0, 0.22, [0.24,0.18,0.13], 1);
      } else if (tipo === 2) { // galpao agroindustrial 26x13 m
        caixa(0, 3, 0, 26, 6, 13, MADEIRA, 2);
        face([[-13.6,6,7.2],[13.6,6,7.2],[13.6,9.2,0],[-13.6,9.2,0]], ZINCO, 2);
        face([[13.6,6,-7.2],[-13.6,6,-7.2],[-13.6,9.2,0],[13.6,9.2,0]], ZINCO, 2);
        face([[13,6,6.5],[13,6,-6.5],[13,9.2,0]], MADEIRA_ESC, 2);
        face([[-13,6,-6.5],[-13,6,6.5],[-13,9.2,0]], MADEIRA_ESC, 2);
        face([[-4,0,6.56],[4,0,6.56],[4,4.6,6.56],[-4,4.6,6.56]], ESCURO, 2);
      } else if (tipo === 3) { // poste da avenida
        prisma(0, 0, 0.14, 0.11, 0, 5.4, 4, ESCURO, 3);
        caixa(0, 5.5, 0.55, 0.5, 0.22, 1.3, ESCURO, 3);
        caixa(0, 5.32, 1.05, 0.42, 0.18, 0.6, [0.85,0.82,0.70], 3);
      } else if (tipo === 4) { // banco da praca
        caixa(0, 0.48, 0, 2.2, 0.14, 0.65, MADEIRA, 4);
        caixa(-0.85, 0.22, 0, 0.16, 0.44, 0.55, PEDRA, 4);
        caixa(0.85, 0.22, 0, 0.16, 0.44, 0.55, PEDRA, 4);
        caixa(0, 0.85, -0.34, 2.2, 0.5, 0.1, MADEIRA, 4);
      } else if (tipo === 5) { // banca da praca
        caixa(0, 0.55, 0, 2.6, 1.1, 1.4, MADEIRA, 5);
        for (const sx of [-1,1]) for (const sz of [-1,1])
          prisma(sx*1.35, sz*0.85, 0.07, 0.07, 0, 2.45, 4, MADEIRA_ESC, 5);
        caixa(0, 2.52, 0, 3.3, 0.12, 2.3, [0.16,0.42,0.24], 5);
      } else if (tipo === 6) { // fardos de fibra empilhados com cintas de amarração
        caixa(0, 0.65, 0, 1.7, 1.3, 1.3, [0.64,0.52,0.30], 6);
        caixa(-0.45, 0.65, 0, 0.14, 1.34, 1.34, MADEIRA_ESC, 6);
        caixa(0.45, 0.65, 0, 0.14, 1.34, 1.34, MADEIRA_ESC, 6);
        caixa(0.25, 1.72, 0.08, 1.3, 0.92, 1.02, [0.72,0.59,0.35], 6);
        caixa(0.25, 1.72, 0.08, 0.12, 0.96, 1.06, MADEIRA_ESC, 6);
      } else if (tipo === 7) { // mastro do tanque da praca
        prisma(0, 0, 0.16, 0.10, 0, 9, 5, MADEIRA_ESC, 7);
        caixa(0, 0.35, 0, 1.6, 0.7, 1.6, PEDRA, 7);
        face([[0.1,8.9,0],[2.4,8.55,0],[2.4,7.9,0],[0.1,7.75,0]],
          [0.14,0.50,0.22], 7);
      }
    }
    return { bufs: [buffer(new Float32Array(P)), buffer(new Float32Array(C)),
        buffer(new Float32Array(N)), buffer(new Float32Array(T))],
      comps: [3, 3, 3, 1], tris: P.length / 9, verts: P.length / 3 };
  }
  const layoutAutoral = layoutAutoralRecorte(nivelSnapshotRecorte);
  const alturaAutoral = (x, z, afunda) =>
    alturaChaoLocalM(x, z, datumRecorteM) - afunda;
  // Frente 4: cada buffer de instancia ganha, depois do prefixo autoral,
  // 9 chunks procedurais (1 por slot de streaming, teto ENTORNO_CAPS).
  // Capacidade total <= reserva (Baixo 157/160); chunk vazio = escala 0
  // (colapsa, sem raster). Mesmo mesh/programa/draw da frente 3.
  const capsEntorno = ENTORNO_CAPS[nivelSnapshotRecorte]
    || ENTORNO_CAPS.baixo;
  const slotsEntorno = orcRecorte.celulas;
  // Culling por trecho (25/12, ideia instancia agrupada): autoral
  // ordenado por quadrante de 128 m (4x4 na celula) + 1 trecho por
  // slot de entorno (512 m). Draw por subfaixa via offset do atributo
  // instanciado (WebGL2 nao tem baseInstance); esfera conservadora
  // (meia-diagonal + margem de altura/extensao) — so pula trecho 100%
  // fora do frustum ou alem do fade radial 780 m: imagem identica.
  const quadTrecho = p => {
    const qx = Math.min(3, Math.max(0, Math.floor((p.x + 256) / 128)));
    const qz = Math.min(3, Math.max(0, Math.floor((p.z + 256) / 128)));
    return qz * 4 + qx;
  };
  const trechosAutorais = listaOrd => {
    const trechos = [];
    listaOrd.forEach((p, k) => {
      const q = quadTrecho(p), ult = trechos[trechos.length - 1];
      if (ult && ult.q === q) ult.n++;
      else { const cx = (q % 4) * 128 - 192,
          cz = Math.floor(q / 4) * 128 - 192;
        trechos.push({ q, inicio: k, n: 1, cx, cz, raio: 118,
          cy: alturaChaoLocalM(cx, cz, datumRecorteM) + 8 }); }
    });
    return trechos;
  };
  const instanciasProp = (lista, afunda, capChunk) => {
    const cap = lista.length + slotsEntorno * capChunk;
    const i1 = new Float32Array(cap * 4), i2 = new Float32Array(cap * 4);
    const ord = [...lista].sort((a, b) => quadTrecho(a) - quadTrecho(b));
    ord.forEach((p, k) => {
      i1.set([p.x, alturaAutoral(p.x, p.z, afunda), p.z, p.rot], k * 4);
      i2.set([p.escala, p.tipo, p.tom, p.hash], k * 4);
    });
    return { i1: buffer(i1), i2: buffer(i2), n: cap,
      nAutoral: lista.length, afunda, capChunk,
      trechos: trechosAutorais(ord) };
  };
  // Casas: hash escolhido p/ realizar o anexo da zona (varianteAnexo e
  // a mesma conta do shader), estagio variado. Vale p/ autoral e entorno.
  const preencherCasa = (c, i1, i2, k) => {
    let hash = Math.floor(c.hash * 256) / 256;
    for (let j = 0; j < 256; j++) {
      const cand = ((Math.floor(c.hash * 256) + j) % 256) / 256;
      if (varianteAnexo(cand, 0) === c.anexo) { hash = cand; break; }
    }
    i1.set([c.x, alturaAutoral(c.x, c.z, 0.12), c.z, c.rot], k * 4);
    i2.set([c.escala, c.telha ? 0.5 : 0, c.tom, hash], k * 4);
  };
  const casaLocalInst = (() => {
    const cap = layoutAutoral.casas.length + slotsEntorno * capsEntorno.casas;
    const i1 = new Float32Array(cap * 4), i2 = new Float32Array(cap * 4);
    const ord = [...layoutAutoral.casas]
      .sort((a, b) => quadTrecho(a) - quadTrecho(b));
    ord.forEach((c, k) => preencherCasa(c, i1, i2, k));
    return { i1: buffer(i1), i2: buffer(i2), n: cap,
      nAutoral: layoutAutoral.casas.length, capChunk: capsEntorno.casas,
      trechos: trechosAutorais(ord) };
  })();
  const malhaArvore = malhaProp([0]), malhaAgro = malhaProp([1, 2]);
  const malhaMobA = malhaProp([3, 4, 7]), malhaMobB = malhaProp([5, 6]);
  const instArvore = instanciasProp(layoutAutoral.arvores, 0.10,
    capsEntorno.arvores);
  const instAgro = instanciasProp(layoutAutoral.agro, 0.15,
    capsEntorno.agro);
  const instMobA = instanciasProp(
    layoutAutoral.mobilia.filter(p => [3, 4, 7].includes(p.tipo)), 0.03,
    capsEntorno.mobiliaA);
  const instMobB = instanciasProp(
    layoutAutoral.mobilia.filter(p => [5, 6].includes(p.tipo)), 0.03,
    capsEntorno.mobiliaB);
  // Cercas fundidas: trilhos seguindo o chao nas pontas + mourao
  // cruzado por segmento; anel da praca e mureta de pedra.
  const malhaCercas = (() => {
    const P = [], C = [], N = [], T = [];
    const quad = (pts, cor, n) => {
      for (const i of [0,1,2,0,2,3]) {
        P.push(...pts[i]); C.push(...cor); N.push(...n); T.push(-1);
      }
    };
    for (const s of layoutAutoral.cercas) {
      const y1 = alturaAutoral(s.x1, s.z1, 0.02);
      const y2 = alturaAutoral(s.x2, s.z2, 0.02);
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1;
      const len = Math.hypot(dx, dz) || 1;
      const n = [-dz / len, 0, dx / len];
      if (s.tipo === 1) { // mureta da praca
        quad([[s.x1,y1,s.z1],[s.x2,y2,s.z2],[s.x2,y2+0.55,s.z2],
              [s.x1,y1+0.55,s.z1]], [0.56,0.52,0.45], n);
        const ox = n[0] * 0.18, oz = n[2] * 0.18;
        quad([[s.x1-ox,y1+0.55,s.z1-oz],[s.x2-ox,y2+0.55,s.z2-oz],
              [s.x2+ox,y2+0.55,s.z2+oz],[s.x1+ox,y1+0.55,s.z1+oz]],
          [0.62,0.58,0.50], [0, 1, 0]);
      } else {
        for (const [h0, h1] of [[0.42, 0.56], [0.76, 0.90]])
          quad([[s.x1,y1+h0,s.z1],[s.x2,y2+h0,s.z2],[s.x2,y2+h1,s.z2],
                [s.x1,y1+h1,s.z1]], [0.38,0.27,0.17], n);
        const px = s.x1, pz = s.z1, py = y1;
        quad([[px-0.09,py,pz],[px+0.09,py,pz],[px+0.09,py+1.0,pz],
              [px-0.09,py+1.0,pz]], [0.30,0.21,0.13], [0, 0, 1]);
        quad([[px,py,pz-0.09],[px,py,pz+0.09],[px,py+1.0,pz+0.09],
              [px,py+1.0,pz-0.09]], [0.30,0.21,0.13], [1, 0, 0]);
      }
    }
    return { bufs: [buffer(new Float32Array(P)), buffer(new Float32Array(C)),
        buffer(new Float32Array(N)), buffer(new Float32Array(T))],
      comps: [3, 3, 3, 1], tris: P.length / 9, verts: P.length / 3,
      inst: { i1: buffer(new Float32Array([0, 0, 0, 0])),
        i2: buffer(new Float32Array([1, -1, 1, 0])), n: 1 } };
  })();
  // Sub-bosque 1:1 (auditoria Gemini C2-1): capim/samambaia/arbusto
  // em 3 laminas radiais opacas por tufo (6 tri), 1 draw, sem discard
  // nem BLEND no recorte pleno (Early-Z no Adreno 610). Fora do
  // ORCAMENTO_RECORTE p/ nao roubar slot de casas/agro. Assentamento
  // com snap de grade (6/6/8 m): so recalcula ao andar o snap.
  // Exclusoes espelham recProg (rua/avenida/praca/patios/canal) e
  // obstaculosRecorte (casa/anexo/silo/galpao/banca).
  const SUB_BOSQUE_CFG = {
    // F5 (D1 Claude): snap curto mata o brotamento; caps Medio/Alto
    // sobem p/ nao cortar fileira em campo aberto.
    baixo: { cap: 480,  passo: 1.90, raio: 26, snap: 2 },
    medio: { cap: 1600, passo: 1.45, raio: 36, snap: 3 },
    alto:  { cap: 4200, passo: 1.20, raio: 46, snap: 4 } };
  const sbCfg = SUB_BOSQUE_CFG[nivelSnapshotRecorte] || SUB_BOSQUE_CFG.baixo;
  const sbPos = [], sbDados = [], sbIdx = []; // sbDados = (fracH, lateral)
  // F4 (Claude) + Passo 3 (W_LEAF): 5 fitas curvas de 3 segmentos.
  // S1 (D2 Claude): indexado — 8 vertices/lamina (40/tufo, antes 90
  // sem indice) e largura unica wB*(1-t*0.96) (antes base/topo com
  // coeficientes distintos abriam costura entre segmentos).
  const SB_SEGS = 3;
  for (const [a, hMax, curv] of [[0.35, 0.56, 0.24], [1.75, 0.42, 0.32], [2.90, 0.62, 0.16],
                                 [4.10, 0.38, 0.34], [5.45, 0.50, 0.22]]) {
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, wB = 0.085;
    const base = sbPos.length / 3;
    for (let s = 0; s <= SB_SEGS; s++) {
      const t = s / SB_SEGS, r = curv * t * t;
      const y = hMax * Math.sin(t * Math.PI * 0.5), w = wB * (1 - t * 0.96);
      sbPos.push(dx * r - px * w, y, dz * r - pz * w,
                 dx * r + px * w, y, dz * r + pz * w);
      sbDados.push(t, -1, t, 1);
    }
    for (let s = 0; s < SB_SEGS; s++) {
      const b0 = base + s * 2;
      sbIdx.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2);
    }
  }
  const sbVbo = buffer(new Float32Array(sbPos));
  const sbDbo = buffer(new Float32Array(sbDados));
  const sbIbo = buffer(new Uint16Array(sbIdx), gl.ELEMENT_ARRAY_BUFFER);
  const sbI1Data = new Float32Array(sbCfg.cap * 4);
  const sbI2Data = new Float32Array(sbCfg.cap * 4);
  const sbI1Buf = buffer(sbI1Data), sbI2Buf = buffer(sbI2Data);
  let sbAtivos = 0, sbLastX = 1e9, sbLastZ = 1e9, sbTrechos = [];
  const subBosqueProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec2 aDados;
  layout(location=2) in vec4 inst; layout(location=3) in vec4 inst2;
  uniform mat4 mvp; uniform float uTempo; uniform float uEpoca;
  uniform float uVento; uniform float uRaio; uniform vec2 uCentroLocal;
  out vec3 vcol; out vec3 vnor; out vec3 vpos; out float vh;
  void main(){
    float tipo=inst2.y; float hash=inst2.w; // 0 capim 1 samambaia 2 arbusto
    float distFade=1.0-smoothstep(uRaio*0.68,uRaio,
      length(inst.xz-uCentroLocal));
    float ep=mix(0.55,1.0,smoothstep(0.0,0.45,uEpoca)); // varzea ja verde
    float c=cos(inst.w), sn=sin(inst.w);
    float escXZ=inst2.x*distFade*0.72, escY=inst2.z*distFade*ep*0.58;
    if (tipo>0.5 && tipo<1.5) { escXZ*=1.45; escY*=0.82; }
    else if (tipo>1.5) { escXZ*=1.75; escY*=1.18; }
    vec3 q=vec3(pos.x*escXZ, pos.y*escY, pos.z*escXZ);
    float hW=aDados.x*aDados.x; // vento alisios SE->NW, ponta balanca
    float fase=dot(inst.xz,vec2(-0.7071,-0.7071))*0.38
      -uTempo*(1.7+hash*0.5);
    float raj=sin(fase)+(uVento>0.6?0.40*sin(fase*2.3+1.1):0.0);
    q.xz+=vec2(-0.7071,-0.7071)*raj*(0.09+0.07*uVento)*hW*escY;
    vec3 p=vec3(q.x*c+q.z*sn, q.y, -q.x*sn+q.z*c)+inst.xyz;
    vec3 nl=normalize(vec3(pos.x*2.0,0.75,pos.z*2.0)); // F4: normal inclinada, lado claro/escuro
    vnor=vec3(nl.x*c+nl.z*sn, nl.y, -nl.x*sn+nl.z*c);
    vec3 corBase=tipo<0.5?vec3(0.18,0.28,0.13)
      :tipo<1.5?vec3(0.14,0.26,0.12):vec3(0.11,0.21,0.10);
    vec3 corPonta=tipo<0.5?vec3(0.31,0.39,0.22) // F2: ponta oliva
      :tipo<1.5?vec3(0.22,0.36,0.16):vec3(0.18,0.30,0.13);
    vcol=mix(corBase,corPonta,aDados.x)*(0.88+0.24*hash);
    vcol*=mix(vec3(1.10,0.98,0.80),vec3(0.90,1.03,1.08),fract(hash*7.31)); // F4 matiz por tufo
    vh=aDados.x; vpos=p;
    gl_Position=mvp*vec4(p,1.0);
  }`, `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vnor; in vec3 vpos; in float vh;
  uniform float uGrade; out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_LUZ_LOCAL}${GLSL_SOMBRA_LOCAL}${GLSL_GRADE}${GLSL_SAIDA_LOCAL}
  void main(){
    vec3 n=normalize(vnor);
    vec3 vd=normalize(vpos-uCamLocal);
    // Translucidez falsa contra o sol (efeito Far Cry 4 barato) sobre
    // a luz hemisferica do C1-3 (desvio: auditor previu diff proprio).
    // Passo 3 (translucidez + glint estilo W_LEAF Abyssal Garden)
    float backLit=max(dot(-vd,-uSolDir),0.0);
    float trs=pow(backLit,3.0)*vh*uSolForca;
    vec3 col=iluminarHemisferio(vcol,n)
      +vcol*vec3(1.15,1.08,0.48)*trs*1.25
      +vec3(0.08,0.12,0.06)*vh*vh*uSolForca*0.25;
    col*=mix(0.68,1.12,vh); // AO suave na raiz + ponta luminosa
    col*=1.0-0.45*sombraLocal(vpos,n)*uSolForca; // F3-B: capim na sombra da casa
    o=saidaLocal(col,vpos);
    if(o.a<0.004) discard;
    if(uGrade>0.5) o.rgb=grade(o.rgb);
  }`);
  const subBosqueU = { ...uniformsLocal(subBosqueProg),
    tempo: gl.getUniformLocation(subBosqueProg, 'uTempo'),
    vento: gl.getUniformLocation(subBosqueProg, 'uVento'),
    raio: gl.getUniformLocation(subBosqueProg, 'uRaio') };
  const hashSB = (x, z, sal = 0) => {
    const v = Math.sin(x * 127.1 + z * 311.7 + sal * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  function atualizarSubBosque(cx, cz) {
    if (Math.hypot(cx - sbLastX, cz - sbLastZ) < sbCfg.snap) return;
    sbLastX = cx; sbLastZ = cz;
    const passo = sbCfg.passo, rMax = sbCfg.raio;
    const i0=Math.floor((cx-rMax)/passo), i1=Math.ceil((cx+rMax)/passo);
    const j0=Math.floor((cz-rMax)/passo), j1=Math.ceil((cz+rMax)/passo);
    const modP = (v, m) => ((v % m) + m) % m;
    // Pre-filtro 1x por snap (desvio: generator por candidato pesava).
    const obst = [];
    for (const o of obstaculosRecorte())
      if (['casa','varanda','galpao','galpaoAnexo','silo',
           'siloAnexo','banca'].includes(o.tipo) &&
          Math.abs(o.x-cx) < rMax+o.alcance &&
          Math.abs(o.z-cz) < rMax+o.alcance) obst.push(o);
    let k = 0;
    for (let gz = j0; gz <= j1 && k < sbCfg.cap; gz++)
    for (let gx = i0; gx <= i1 && k < sbCfg.cap; gx++) {
      const x=(gx+0.15+hashSB(gx,gz,1)*0.70)*passo;
      const z=(gz+0.15+hashSB(gx,gz,2)*0.70)*passo;
      if (Math.hypot(x-cx,z-cz) > rMax) continue;
      if (modoIlhaPequena) { // favo: rua=borda hex, rota Y, praca hex
        if (!terraIlhaPequena(x, z)) continue; // capim nao nasce no mar/rio
        if (mascaraRuaFavo(x, z) > 0.05) continue;
        if (distRotaEntradaFavo(x, z) < 8.5) continue;
        const hexSb = celulaHexFavo(x, z);
        if (hexSb.q === 0 && hexSb.r === 0) continue; // praca
        if (pertoDe(x, z, [...FAVO_AGRO_SE, ...FAVO_AGRO_NW], 30)) continue;
      }
      const foraAut=smoothstep(248,312,Math.max(Math.abs(x),Math.abs(z)));
      const dRuaX=Math.abs(modP(x+32,64)-32), dRuaZ=Math.abs(modP(z+32,64)-32);
      const ruaMeia=mix(4.8,2.4,foraAut)+(foraAut<0.5?2.5:1.2);
      if (!modoIlhaPequena) {
        if (Math.min(dRuaX,dRuaZ) < ruaMeia) continue; // rua + calcada
        if (Math.min(Math.abs(x),Math.abs(z)) < 10.2) continue; // avenidas
        if (Math.hypot(x,z) < 35.5) continue; // praca
        if ((x>=66&&x<=166&&z>=66&&z<=166)||
            (x>=-166&&x<=-66&&z>=-134&&z<=-50)) continue; // patios
      }
      const dCan=modoIlhaPequena ? distRioIlha(x, z).min
        : Math.min(Math.abs(modP(x+16,32)-16), Math.abs(modP(z+16,32)-16));
      if (!modoIlhaPequena && dCan < 1.95) continue; // agua do canal
      let ocupado = false;
      for (const o of obst) {
        if (Math.abs(x-o.x)>o.alcance || Math.abs(z-o.z)>o.alcance) continue;
        if (pontoEmObstaculoLocal(x-o.x,z-o.z,o.rot,o.hx,o.hz,o.raio,2.2)) {
          ocupado = true; break;
        }
      }
      if (ocupado) continue;
      const hSel=hashSB(gx,gz,3), hEsc=hashSB(gx,gz,4);
      const margemCanal=modoIlhaPequena ? (dCan>=14 && dCan<24)
        : (dCan>=1.95 && dCan<3.9);
      const mata=modoIlhaPequena
        ? (Math.hypot(x, z) > 300 || distBordaHexFavo(x, z) < 9)
        : foraAut>0.3 &&
          hashSB(Math.floor((x+64)/128)+53,Math.floor((z+64)/128)+53,0)>=0.72;
      const tipo=mata ? (hSel<0.28?2:hSel<0.70?1:0)
        : margemCanal ? (hSel<0.65?1:0)
        : (hSel<0.10?2:hSel<0.30?1:0);
      sbI1Data.set([x, alturaChaoLocalM(x,z,datumRecorteM)-0.04, z,
        hashSB(gx,gz,5)*6.28318], k*4);
      // F4: hash desacoplado — tipo (sal 3), largura (4), brilho/matiz
      // (6) e altura (7) independentes; antes hSel mandava em tudo.
      const moita=0.65+0.70*hashSB(Math.floor(x/7),Math.floor(z/7),8);
      sbI2Data.set([(0.8+hEsc*0.65)*moita, tipo,
        (margemCanal?1.25:1.0)*(0.55+hashSB(gx,gz,7)*1.15)*moita,
        hashSB(gx,gz,6)], k*4);
      k++;
    }
    sbAtivos = k;
    // Culling por trecho: ordena os tufos por quadrante ao redor do
    // centro do snap (4 trechos); draw pula quadrante fora do frustum.
    sbTrechos = [];
    if (k > 0) {
      const ordem = Array.from({ length: k }, (_, i) => i).sort((a, b) =>
        ((sbI1Data[b*4+2] >= cz) * 2 + (sbI1Data[b*4] >= cx)) -
        ((sbI1Data[a*4+2] >= cz) * 2 + (sbI1Data[a*4] >= cx)));
      const t1 = new Float32Array(k * 4), t2 = new Float32Array(k * 4);
      ordem.forEach((de, para) => {
        t1.set(sbI1Data.subarray(de*4, de*4+4), para*4);
        t2.set(sbI2Data.subarray(de*4, de*4+4), para*4);
        const q = (t1[para*4+2] >= cz) * 2 + (t1[para*4] >= cx);
        const ult = sbTrechos[sbTrechos.length - 1];
        if (ult && ult.q === q) ult.n++;
        else sbTrechos.push({ q, inicio: para, n: 1,
          sx: q % 2 ? 1 : -1, sz: q >= 2 ? 1 : -1 });
      });
      sbI1Data.set(t1); sbI2Data.set(t2);
    }
    if (k > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, sbI1Buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sbI1Data.subarray(0, k*4));
      gl.bindBuffer(gl.ARRAY_BUFFER, sbI2Buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sbI2Data.subarray(0, k*4));
    }
  }
  function desenharSubBosque(mvp, camPos, faixaLocal, alfa, gGrade, tinta, tempo) {
    if (S.recorte.distLocalM > 140) return; // so perto
    atualizarSubBosque(S.recorte.centroLocal.x, S.recorte.centroLocal.z);
    if (sbAtivos <= 0) return;
    gl.useProgram(subBosqueProg);
    gl.uniformMatrix4fv(subBosqueU.mvp, false, mvp);
    gl.uniform1f(subBosqueU.grade, gGrade);
    gl.uniform1f(subBosqueU.alfa, alfa);
    gl.uniform1f(subBosqueU.veu, S.recorte.veu);
    gl.uniform3fv(subBosqueU.camLocal, camPos);
    gl.uniform2f(subBosqueU.nevoaLocal, faixaLocal[0], faixaLocal[1]);
    gl.uniform2f(subBosqueU.centroLocal,
      S.recorte.centroLocal.x, S.recorte.centroLocal.z);
    gl.uniform1f(subBosqueU.epoca, S.epoca);
    gl.uniform1f(subBosqueU.tempo, tempo);
    gl.uniform1f(subBosqueU.vento, QUAL[S.qualidade].vento);
    gl.uniform1f(subBosqueU.raio, sbCfg.raio - sbCfg.snap); // F5: nasce pequeno na borda
    setTinta(subBosqueU, tinta); setSombra(subBosqueU); // F3-B
    const comps=[3,2,4,4], bufs=[sbVbo,sbDbo,sbI1Buf,sbI2Buf];
    for (let a = 0; a < 4; a++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs[a]);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribDivisor(a, a >= 2 ? 1 : 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sbIbo);
    const planosSB = planosFrustum(mvp);
    const rQ = sbCfg.raio * 0.71 + 2; // meia-diagonal do quadrante + tufo/vento
    for (const t of sbTrechos) {
      if (!esferaVisivel(planosSB,
          sbLastX + t.sx * sbCfg.raio / 2, camPos[1],
          sbLastZ + t.sz * sbCfg.raio / 2, rQ)) continue;
      for (let a = 0; a < 4; a++) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bufs[a]);
        gl.vertexAttribPointer(a, comps[a], gl.FLOAT, false, 0,
          a >= 2 ? t.inicio * 16 : 0);
      }
      gl.drawElementsInstanced(gl.TRIANGLES, sbIdx.length,
        gl.UNSIGNED_SHORT, 0, t.n);
    }
    gl.vertexAttribDivisor(2, 0); gl.vertexAttribDivisor(3, 0);
    gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
  }
  S.recorteAutoral = { instancias: layoutAutoral.instancias,
    reserva: orcRecorte.instancias,
    tris: Math.round(casaLocalInst.nAutoral * casaPos.length / 9
      + instArvore.nAutoral * malhaArvore.tris
      + instAgro.nAutoral * malhaAgro.tris
      + instMobA.nAutoral * malhaMobA.tris
      + instMobB.nAutoral * malhaMobB.tris
      + malhaCercas.tris) };
  // Frente 4: sincroniza o chunk procedural de um slot com a celula que
  // o streaming gerou (layout puro por hash + amostra do bioma no centro;
  // assentamento em alturaChaoLocalM). Descarregar colapsa o chunk.
  // Chamadas pelo atualizarStreamingRecorte (frame, buffers ja prontos).
  const entornoPorSlot = new Array(slotsEntorno).fill(0);
  S.recorteEntorno = { instanciasAtivas: 0,
    capacidade: slotsEntorno * (capsEntorno.casas + capsEntorno.arvores
      + capsEntorno.agro + capsEntorno.mobiliaA + capsEntorno.mobiliaB),
    reservaSobra: orcRecorte.instancias - layoutAutoral.instancias,
    trisCapacidade: Math.round(slotsEntorno * (
      capsEntorno.casas * casaPos.length / 9
      + capsEntorno.arvores * malhaArvore.tris
      + capsEntorno.agro * malhaAgro.tris
      + capsEntorno.mobiliaA * malhaMobA.tris
      + capsEntorno.mobiliaB * malhaMobB.tris)) };
  function escreverChunk(inst, slot, lista, preencher) {
    if (!inst.capChunk) return;
    const i1 = new Float32Array(inst.capChunk * 4);
    const i2 = new Float32Array(inst.capChunk * 4);
    lista.slice(0, inst.capChunk).forEach((p, k) => preencher(p, i1, i2, k));
    const off = (inst.nAutoral + slot * inst.capChunk) * 16; // bytes
    gl.bindBuffer(gl.ARRAY_BUFFER, inst.i1);
    gl.bufferSubData(gl.ARRAY_BUFFER, off, i1);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst.i2);
    gl.bufferSubData(gl.ARRAY_BUFFER, off, i2);
  }
  const preencherProp = afunda => (p, i1, i2, k) => {
    i1.set([p.x, alturaAutoral(p.x, p.z, afunda), p.z, p.rot], k * 4);
    i2.set([p.escala, p.tipo, p.tom, p.hash], k * 4);
  };
  function sincronizarEntornoCelula(cel, slot) {
    const wc = localParaMundo(cel.origemX + RECORTE.celulaM / 2,
      cel.origemZ + RECORTE.celulaM / 2);
    const layout = layoutProceduralRecorte(cel.cx, cel.cz,
      nivelSnapshotRecorte, sampleTMap(wc.wx, wc.wz));
    escreverChunk(casaLocalInst, slot, layout.casas, preencherCasa);
    escreverChunk(instArvore, slot, layout.arvores,
      preencherProp(instArvore.afunda));
    escreverChunk(instAgro, slot, layout.agro,
      preencherProp(instAgro.afunda));
    escreverChunk(instMobA, slot, layout.mobiliaA,
      preencherProp(instMobA.afunda));
    escreverChunk(instMobB, slot, layout.mobiliaB,
      preencherProp(instMobB.afunda));
    entornoPorSlot[slot] = layout.instancias;
    obstaculosEntornoPorSlot[slot] = obstaculosDeLayout(layout); // frente 5
    S.recorteEntorno.instanciasAtivas =
      entornoPorSlot.reduce((s, v) => s + v, 0);
  }
  function limparEntornoSlot(slot) {
    for (const inst of [casaLocalInst, instArvore, instAgro, instMobA,
        instMobB])
      escreverChunk(inst, slot, [], preencherCasa);
    entornoPorSlot[slot] = 0;
    obstaculosEntornoPorSlot[slot] = null; // frente 5: colisao do slot sai junto
    S.recorteEntorno.instanciasAtivas =
      entornoPorSlot.reduce((s, v) => s + v, 0);
  }
  // Colisao fina do recorte (frente 5): obstaculos simples derivados dos
  // MESMOS layouts que desenham (autoral + procedural por slot) — caixa
  // girada p/ casa/galpao/banca/caixa, cilindro p/ silo/arvore/poste/
  // mastro. Base assentada uma vez (alturaChaoLocalM nao roda por frame
  // p/ cada obstaculo); topo acompanha a epoca (obra nao colide como
  // pronta). hx/hz/raio = planta p/ o piso da camera; *Centro = planta
  // que bloqueia o centro andando (tronco da arvore, nao a copa).
  // Cerca/banco ficam fora: baixos demais p/ camera (piso 1,7 m) e
  // atravessaveis a pe sem ler como parede invisivel.
  function obstaculoLocal(x, z, rot, hx, hz, raio, base, tipo, esc, hash,
      hxCentro, hzCentro, raioCentro) {
    return { x, z, rot, hx, hz, raio, base, tipo, esc, hash,
      hxCentro: hxCentro == null ? hx : hxCentro,
      hzCentro: hzCentro == null ? hz : hzCentro,
      raioCentro: raioCentro == null ? raio : raioCentro,
      alcance: Math.max(hx, hz, raio) + 2.5 };
  }
  function obstaculosDeLayout(layout) {
    const lista = [];
    for (const c of layout.casas || []) {
      const base = alturaAutoral(c.x, c.z, 0.12), esc = c.escala;
      lista.push(obstaculoLocal(c.x, c.z, c.rot, 3.4 * esc, 2.85 * esc, 0,
        base, 'casa', esc, c.hash));
      if (c.anexo) { // anexo na zona do kit (mesmos offsets do pisoCasas)
        const [lx, hx, hz, raio, tipo] = c.anexo === 'varanda'
          ? [3.75, 1.15, 2.05, 0, 'varanda']
          : c.anexo === 'galpao' ? [4.6, 1.75, 2.45, 0, 'galpaoAnexo']
          : [4.35, 0, 0, 1.45, 'siloAnexo'];
        const co = Math.cos(c.rot), sn = Math.sin(c.rot);
        lista.push(obstaculoLocal(c.x + lx * esc * co, c.z - lx * esc * sn,
          c.rot, hx * esc, hz * esc, raio * esc, base, tipo, esc, c.hash));
      }
    }
    const prop = (p, afunda) => {
      const base = alturaAutoral(p.x, p.z, afunda), esc = p.escala;
      if (p.tipo === 0) // arvore: copa p/ camera, tronco p/ centro
        lista.push(obstaculoLocal(p.x, p.z, p.rot, 0, 0, 2.7 * esc, base,
          'arvore', esc, p.hash, 0, 0, 0.55 * esc));
      else if (p.tipo === 1) // silo grande: r 3,4, cone ate 16,2
        lista.push(obstaculoLocal(p.x, p.z, p.rot, 0, 0, 3.95 * esc, base,
          'silo', esc, p.hash, 0, 0, 3.4 * esc));
      else if (p.tipo === 2) // galpao 26x13, topo 9,2
        lista.push(obstaculoLocal(p.x, p.z, p.rot, 13.6 * esc, 7.2 * esc, 0,
          base, 'galpao', esc, p.hash));
      else if (p.tipo === 3 || p.tipo === 7) // poste/mastro: cilindro fino
        lista.push(obstaculoLocal(p.x, p.z, p.rot, 0, 0,
          (p.tipo === 7 ? 0.5 : 0.45) * esc, base,
          p.tipo === 7 ? 'mastro' : 'poste', esc, p.hash));
      else if (p.tipo === 5) // banca da praca
        lista.push(obstaculoLocal(p.x, p.z, p.rot, 1.65 * esc, 1.15 * esc, 0,
          base, 'banca', esc, p.hash));
      else if (p.tipo === 6) // fardos empilhados
        lista.push(obstaculoLocal(p.x, p.z, p.rot, 0.95 * esc, 0.75 * esc, 0,
          base, 'caixa', esc, p.hash));
    };
    (layout.arvores || []).forEach(p => prop(p, 0.10));
    (layout.agro || []).forEach(p => prop(p, 0.15));
    (layout.mobilia || []).forEach(p => prop(p, 0.03));
    (layout.mobiliaA || []).forEach(p => prop(p, 0.03));
    (layout.mobiliaB || []).forEach(p => prop(p, 0.03));
    return lista;
  }
  // Altura atual do obstaculo sobre a base, acompanhando a epoca com as
  // mesmas janelas dos shaders (casa: alturaCasa; prop: crescimento g).
  function alturaObstaculoLocal(o) {
    const obra = progressoCasa(o.hash, S.epoca);
    if (o.tipo === 'casa') return alturaCasa(o.hash, S.epoca, 0) * o.esc;
    const gAnexo = crescimentoModulo(obra, 3);
    if (o.tipo === 'varanda') return (0.5 + 2.15 * gAnexo) * o.esc;
    if (o.tipo === 'galpaoAnexo') return 3.15 * gAnexo * o.esc;
    if (o.tipo === 'siloAnexo') return 5.95 * gAnexo * o.esc;
    const g = o.tipo === 'arvore'
      ? mix(0.30, 1, smoothstep(0.10, 0.95, obra))
      : (o.tipo === 'silo' || o.tipo === 'galpao')
        ? smoothstep(0.72, 1, obra) : smoothstep(0.45, 0.85, obra);
    const topo = { arvore: 7.7, silo: 16.2, galpao: 9.2, poste: 5.65,
      mastro: 9, banca: 2.58, caixa: 2.25 }[o.tipo] || 0;
    return topo * g * o.esc;
  }
  const obstaculosAutorais = obstaculosDeLayout(layoutAutoral);
  const obstaculosEntornoPorSlot = new Array(slotsEntorno).fill(null);
  function* obstaculosRecorte() {
    yield* obstaculosAutorais;
    for (const lista of obstaculosEntornoPorSlot)
      if (lista) yield* lista;
  }
  // Piso da camera local: chao amostrado (centro + 4 cardinais a 1 m,
  // encosta nao enterra a vista) + 1,7 m, ou topo do obstaculo + 0,55 m
  // de folga — o que for maior. So roda com o recorte desenhando.
  function pisoCameraLocalRecorte(x, z) {
    let piso = Math.max(
      alturaChaoLocalM(x, z, datumRecorteM),
      alturaChaoLocalM(x + 1, z, datumRecorteM),
      alturaChaoLocalM(x - 1, z, datumRecorteM),
      alturaChaoLocalM(x, z + 1, datumRecorteM),
      alturaChaoLocalM(x, z - 1, datumRecorteM)) + 1.7;
    for (const o of obstaculosRecorte()) {
      const dx = x - o.x, dz = z - o.z;
      if (Math.abs(dx) > o.alcance || Math.abs(dz) > o.alcance) continue;
      const altura = alturaObstaculoLocal(o);
      if (!(altura > 0.2)) continue;
      piso = Math.max(piso, pisoObstaculoLocal(dx, dz, o.rot, o.hx, o.hz,
        o.raio, o.base, o.base + altura) + 0.55);
    }
    return piso;
  }
  // Centro andando nao atravessa parede: ponto dentro da planta (com
  // margem de corpo 0,45 m) de obstaculo mais alto que o olho (1,55 m).
  function centroBloqueadoLocal(x, z) {
    for (const o of obstaculosRecorte()) {
      const dx = x - o.x, dz = z - o.z;
      if (Math.abs(dx) > o.alcance || Math.abs(dz) > o.alcance) continue;
      if (!(alturaObstaculoLocal(o) > 1.55)) continue;
      if (pontoEmObstaculoLocal(dx, dz, o.rot, o.hxCentro, o.hzCentro,
          o.raioCentro, 0.45)) return true;
    }
    return false;
  }
  // Trechos visiveis de um buffer de instancias: quadrantes autorais +
  // chunks de slot (centro = celula do slot). planos=null desliga o
  // frustum (so fade radial); margem extra p/ blob (raio+deslocamento).
  const trechosReuso = [];
  function trechosVisiveis(inst, planos, margem = 0, corteRadial = true) {
    trechosReuso.length = 0;
    if (!inst.trechos) { // cercas fundidas: 1 instancia, sem trecho
      trechosReuso.push([0, inst.n]);
      return trechosReuso;
    }
    const cl = S.recorte.centroLocal;
    const testa = (inicio, n, cx, cy, cz, raio) => {
      if (!n) return;
      const r = raio + margem;
      // Alem do fade radial (alfa 0 a 780 m do centro): pixel nenhum.
      if (corteRadial && Math.hypot(cx - cl.x, cz - cl.z) - r > 790) return;
      if (planos && !esferaVisivel(planos, cx, cy, cz, r)) return;
      trechosReuso.push([inicio, n]);
    };
    for (const t of inst.trechos)
      testa(t.inicio, t.n, t.cx, t.cy, t.cz, t.raio);
    if (inst.capChunk) for (let s = 0; s < slotsEntorno; s++) {
      const slot = recSlots[s];
      if (!slot.chave) continue; // chunk colapsado (escala 0)
      const cx = slot.cx * RECORTE.celulaM, cz = slot.cz * RECORTE.celulaM;
      if (slot.cyTrecho == null)
        slot.cyTrecho = alturaChaoLocalM(cx, cz, datumRecorteM) + 8;
      testa(inst.nAutoral + s * inst.capChunk, inst.capChunk,
        cx, slot.cyTrecho, cz, 385);
    }
    return trechosReuso;
  }
  function ligarMalhaLocal(malha, inst, inicio = 0) {
    const bufs = [malha.bufs[0], malha.bufs[1], malha.bufs[2],
      inst.i1, inst.i2, malha.bufs[3]];
    const comps = [malha.comps[0], malha.comps[1], malha.comps[2], 4, 4,
      malha.comps[3]];
    for (let a = 0; a < 6; a++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs[a]);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, comps[a], gl.FLOAT, false, 0,
        a === 3 || a === 4 ? inicio * 16 : 0);
      gl.vertexAttribDivisor(a, a === 3 || a === 4 ? 1 : 0);
    }
  }
  function desenharConteudoLocal(mvp, camPos, faixaLocal, alfa, gGrade, tinta, tempo) {
    // Autoral + entorno procedural (frente 4) nos mesmos draws; longe da
    // ancora quem apaga o autoral e o fade radial do shader (640-780 m
    // do centro), e o entorno ao redor do centro continua desenhando.
    const comum = (progLocal, U) => {
      gl.useProgram(progLocal);
      gl.uniformMatrix4fv(U.mvp, false, mvp);
      gl.uniform1f(U.grade, gGrade); gl.uniform1f(U.alfa, alfa);
      gl.uniform1f(U.veu, S.recorte.veu);
      gl.uniform3fv(U.camLocal, camPos);
      gl.uniform2f(U.nevoaLocal, faixaLocal[0], faixaLocal[1]);
      gl.uniform2f(U.centroLocal, S.recorte.centroLocal.x,
        S.recorte.centroLocal.z);
      setTinta(U, tinta); setSombra(U);
      gl.uniform1f(U.epoca, S.epoca);
    };
    const planos = planosFrustum(mvp);
    comum(propProg, propU);
    gl.uniform1f(propU.tempo, tempo);
    for (const [malha, inst] of [[malhaCercas, malhaCercas.inst],
        [malhaArvore, instArvore], [malhaAgro, instAgro],
        [malhaMobA, instMobA], [malhaMobB, instMobB]]) {
      if (!inst.n) continue;
      for (const [inicio, n] of trechosVisiveis(inst, planos)) {
        ligarMalhaLocal(malha, inst, inicio);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, malha.verts, n);
      }
    }
    comum(casaLocalProg, casaLocalU);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.uniform1i(casaLocalU.atlas, 2);
    gl.uniform1f(casaLocalU.qual, QORDEM[S.qualidade]);
    // Buffers sao os deduplicados (346 v); casaPos tem 504: drawArrays
    // com count 504 lia fora do buffer (INVALID_OPERATION, casa some).
    // Indexado igual a casa-simbolo do mapa.
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, casaIbo);
    for (const [inicio, n] of trechosVisiveis(casaLocalInst, planos)) {
      ligarMalhaLocal({ bufs: [casaVbo, casaUvbo, casaNbo, casaModbo],
        comps: [3, 2, 3, 1], verts: casaPos.length / 3 }, casaLocalInst,
        inicio);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, casaIbo);
      gl.drawElementsInstanced(gl.TRIANGLES, casaIdx.length,
        gl.UNSIGNED_SHORT, 0, n);
    }
    gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
    gl.disableVertexAttribArray(5);
    gl.vertexAttribDivisor(1, 0); gl.vertexAttribDivisor(2, 0);
  }
  // Desenha as celulas prontas por cima do mapa (crossfade por alfa).
  // Depth limpo antes: o depth do mapa e em km, nao comparavel com o
  // local em metros; dentro do recorte quem ordena e o depth local.
  // Sombras do recorte (auditoria Gemini C1-5), escada por nivel:
  // Baixo = blob instanciado (quad eliptico deslocado contra o sol,
  // zero FBO); Medio/Alto = shadow map ortogonal local (1024/2048,
  // +-140/220 m, snap por texel, 1/5 taps PCF). USAR_SOMBRA=false
  // reverte tudo (blob some, uSombraForca=0). Depth aproxima a
  // transformacao dos shaders de cor (sem palafita/detalhe): sombra
  // le silhueta, nao junta fina.
  const USAR_SOMBRA = true;
  const sombraEstado = { mat: new Float32Array([1,0,0,0, 0,1,0,0,
      0,0,1,0, 0,0,0,1]), forca: 0, texel: 1 / 1024, taps: 1 };
  const setSombra = U => {
    gl.uniform1i(U.sombraTex, 3);
    gl.uniformMatrix4fv(U.sombraMat, false, sombraEstado.mat);
    gl.uniform1f(U.sombraForca, sombraEstado.forca);
    gl.uniform1f(U.sombraTexel, sombraEstado.texel);
    gl.uniform1f(U.sombraTaps, sombraEstado.taps);
  };
  const sombraDummy = (() => { // textura completa p/ unidade 3 no Baixo
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, 1, 1, 0,
      gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  })();
  let sombraFbo = null, sombraTex = null, sombraTam = 0;
  const blobProg = prog(`#version 300 es
  layout(location=0) in vec2 quad;
  layout(location=3) in vec4 inst; layout(location=4) in vec4 inst2;
  uniform mat4 mvp; uniform vec3 uSolDir;
  uniform float uRaioBase; uniform float uAltBase;
  uniform vec4 uCentroRaio; // w>0: blob unico (personagem)
  out vec2 vuv;
  void main(){
    vec3 centro; float raio; float alt;
    if (uCentroRaio.w > 0.5) {
      centro = uCentroRaio.xyz; raio = uCentroRaio.w; alt = 1.7;
    } else {
      centro = inst.xyz; raio = uRaioBase * inst2.x;
      alt = uAltBase * inst2.x;
    }
    vec2 desl = -uSolDir.xz / max(uSolDir.y, 0.35) * alt * 0.45;
    vec3 p = vec3(centro.x + desl.x + quad.x * raio, centro.y + 0.05,
      centro.z + desl.y + quad.y * raio);
    vuv = quad * 0.5 + 0.5;
    gl_Position = mvp * vec4(p, 1.0);
  }`, `#version 300 es
  precision highp float; in vec2 vuv; uniform float uAlfaBlob; out vec4 o;
  void main(){
    float a = uAlfaBlob * (1.0 - smoothstep(0.12, 0.5, length(vuv - 0.5)));
    if (a < 0.004) discard;
    o = vec4(vec3(0.04, 0.08, 0.14), a);
  }`);
  const blobU = { mvp: gl.getUniformLocation(blobProg, 'mvp'),
    solDir: gl.getUniformLocation(blobProg, 'uSolDir'),
    raioBase: gl.getUniformLocation(blobProg, 'uRaioBase'),
    altBase: gl.getUniformLocation(blobProg, 'uAltBase'),
    centroRaio: gl.getUniformLocation(blobProg, 'uCentroRaio'),
    alfaBlob: gl.getUniformLocation(blobProg, 'uAlfaBlob') };
  const blobQuad = buffer(new Float32Array(
    [-1,-1, 1,-1, -1,1, 1,1]));
  function desenharBlobsLocal(mvp, tinta, alfa) {
    if (!USAR_SOMBRA || QORDEM[S.qualidade] > 0 ||
        tinta.solForca <= 0.05 || S.recorte.distLocalM > 600) return;
    gl.useProgram(blobProg);
    gl.uniformMatrix4fv(blobU.mvp, false, mvp);
    gl.uniform3fv(blobU.solDir, tinta.solDir);
    gl.uniform1f(blobU.alfaBlob, 0.28 * tinta.solForca * alfa);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
    gl.bindBuffer(gl.ARRAY_BUFFER, blobQuad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.enableVertexAttribArray(3); gl.enableVertexAttribArray(4);
    gl.vertexAttribDivisor(3, 1); gl.vertexAttribDivisor(4, 1);
    gl.uniform4f(blobU.centroRaio, 0, 0, 0, 0);
    const planosBlob = planosFrustum(mvp);
    for (const [inst, raio, alt] of [[casaLocalInst, 4.6, 5.0],
        [instArvore, 2.9, 7.7], [instAgro, 6.0, 9.0]]) {
      if (!inst.n) continue;
      gl.uniform1f(blobU.raioBase, raio);
      gl.uniform1f(blobU.altBase, alt);
      // Margem 28 m: raio do blob x escala + deslocamento contra o
      // sol; sem corte radial (blob nao tem fade no shader).
      for (const [inicio, n] of
          trechosVisiveis(inst, planosBlob, 28, false)) {
        gl.bindBuffer(gl.ARRAY_BUFFER, inst.i1);
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, inicio * 16);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst.i2);
        gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, inicio * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
    }
    if (!S.primeiraPessoa && S.avatar.ativo && S.avatar.modo === 'pe' && S.recorte.t > 0.85) {
      const local = mundoParaLocal(S.centerX, S.centerZ);
      const y = alturaChaoLocalM(local.x, local.z, datumRecorteM);
      gl.uniform4f(blobU.centroRaio, local.x, y, local.z, 0.55);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);
    gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
    gl.vertexAttribDivisor(3, 0); gl.vertexAttribDivisor(4, 0);
    if (alfa >= 0.999) gl.disable(gl.BLEND);
  }
  const GLSL_DEPTH_FS = `#version 300 es
  precision highp float; void main(){}`;
  const depthCasaProg = prog(`#version 300 es
  layout(location=0) in vec3 pos;
  layout(location=3) in vec4 inst; layout(location=4) in vec4 inst2;
  layout(location=5) in float aMod;
  uniform mat4 mvp; uniform float uEpoca;
  void main(){
    float c = cos(inst.w), sn = sin(inst.w);
    float obra = clamp((uEpoca - inst2.w * 0.55) / 0.45, 0.0, 1.0);
    float modulo = floor(aMod + 0.001);
    float g; vec3 ancora;
    if (modulo < 0.5)      { g = smoothstep(0.00, 0.25, obra); ancora = vec3(0.0); }
    else if (modulo < 1.5) { g = smoothstep(0.22, 0.58, obra); ancora = vec3(0.0, 0.7, 0.0); }
    else if (modulo < 2.5) { g = smoothstep(0.55, 0.82, obra); ancora = vec3(0.0, 2.7, 0.0); }
    else if (modulo > 5.5) { g = modulo < 6.5 ? smoothstep(0.00, 0.25, obra)
        : smoothstep(0.80, 1.00, obra); ancora = vec3(0.0); }
    else { // C2 (D2 Claude): mesmo 'quer' do shader visivel — sem ele
      // toda casa projetava varanda+silo+galpao mesmo invisiveis.
      float tipo = floor(inst2.y + 0.001);
      vec2 limAnexo = tipo<0.5?vec2(0.35,0.80):tipo<1.5?vec2(0.30,0.30):
        tipo<2.5?vec2(0.60,0.60):tipo<3.5?vec2(0.45,0.55):vec2(0.55,0.55);
      float v = fract(inst2.w * 13.73 + 0.37);
      float quer = modulo < 3.5 ? step(v, limAnexo.x - 0.0001)
        : modulo < 4.5 ? step(limAnexo.x, v) * step(v, (tipo<0.5?0.65:limAnexo.y) - 0.0001)
        : step(0.5, 1.0 - tipo) * step(0.65, v) * step(v, 0.7999);
      g = smoothstep(0.80, 1.00, obra) * quer;
      ancora = vec3(modulo < 3.5 ? 3.4 : modulo < 4.5 ? 4.35 : 4.6, 0.0, 0.0); }
    vec3 q = (ancora + (pos - ancora) * g) * inst2.x;
    vec3 p = vec3(q.x * c + q.z * sn, q.y, -q.x * sn + q.z * c) + inst.xyz;
    gl_Position = mvp * vec4(p, 1.0);
  }`, GLSL_DEPTH_FS);
  const depthPropProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  layout(location=3) in vec4 inst; layout(location=4) in vec4 inst2;
  layout(location=5) in float aTipo;
  uniform mat4 mvp; uniform float uEpoca;
  void main(){
    float c = cos(inst.w), sn = sin(inst.w);
    float tipo = inst2.y;
    float obra = clamp((uEpoca - inst2.w * 0.55) / 0.45, 0.0, 1.0);
    float g = tipo < -0.5 ? 1.0
      : tipo < 0.5 ? mix(0.30, 1.0, smoothstep(0.10, 0.95, obra))
      : tipo < 2.5 ? smoothstep(0.72, 1.0, obra)
      : smoothstep(0.45, 0.85, obra);
    if (aTipo >= 0.0 && abs(aTipo - tipo) > 0.5) g = 0.0;
    float xz = tipo > -0.5 && tipo < 0.5 ? mix(0.45, 1.0, g) : step(0.001, g);
    float hash = inst2.w;
    // T1 (D3 Claude): copa deixa de ser clone — jitter por vertice
    // (hash da instancia + posicao) e escala XZ/Y por arvore.
    float arv=(tipo>-0.5&&tipo<0.5)?1.0:0.0;
    float copa=arv*step(col.r+0.05,col.g);
    vec3 rj=fract(sin(vec3(dot(pos,vec3(12.9,78.2,37.7)),
      dot(pos,vec3(39.3,11.1,83.1)),dot(pos,vec3(73.1,52.2,9.4)))
      +hash*40.0)*43758.5)-0.5;
    vec3 pv=pos+copa*rj*vec3(1.35,0.85,1.35); // quebra losango (print Alto)
    vec2 escArv=mix(vec2(1.0),
      vec2(0.8+0.45*fract(hash*5.7),0.85+0.35*fract(hash*9.1)),arv);
    vec3 q = vec3(pv.x * xz * escArv.x, pv.y * g * escArv.y,
      pv.z * xz * escArv.x) * inst2.x;
    vec3 p = vec3(q.x * c + q.z * sn, q.y, -q.x * sn + q.z * c) + inst.xyz;
    gl_Position = mvp * vec4(p, 1.0);
  }`, GLSL_DEPTH_FS);
  const depthAvatarProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=3) in float parte;
  uniform mat4 mvp; uniform vec3 uPos; uniform vec2 uRumo;
  uniform float uCarga;
  void main(){
    vec3 q = pos * (parte > 0.5 ? uCarga : 1.0);
    vec3 p = vec3(q.x * uRumo.x - q.z * uRumo.y, q.y,
      q.x * uRumo.y + q.z * uRumo.x) + uPos;
    gl_Position = mvp * vec4(p, 1.0);
  }`, GLSL_DEPTH_FS);
  const depthCasaU = { mvp: gl.getUniformLocation(depthCasaProg, 'mvp'),
    epoca: gl.getUniformLocation(depthCasaProg, 'uEpoca') };
  const depthPropU = { mvp: gl.getUniformLocation(depthPropProg, 'mvp'),
    epoca: gl.getUniformLocation(depthPropProg, 'uEpoca') };
  const depthAvatarU = {
    mvp: gl.getUniformLocation(depthAvatarProg, 'mvp'),
    pos: gl.getUniformLocation(depthAvatarProg, 'uPos'),
    rumo: gl.getUniformLocation(depthAvatarProg, 'uRumo'),
    carga: gl.getUniformLocation(depthAvatarProg, 'uCarga') };
  function prepararSombraLocal(tinta, alvoFbo) {
    sombraEstado.forca = 0;
    const qual = QUAL[S.qualidade];
    if (!USAR_SOMBRA || !qual.sombraMapa || S.recorte.t <= 0.5 ||
        S.recorte.distLocalM > 600 ||
        tinta.solForca <= 0.05 || tinta.solDir[1] <= 0.1) return;
    const tam = qual.sombraMapa, raio = qual.sombraRaio;
    if (sombraTam !== tam) {
      if (sombraFbo) gl.deleteFramebuffer(sombraFbo);
      if (sombraTex) gl.deleteTexture(sombraTex);
      sombraTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, sombraTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, tam, tam, 0,
        gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      sombraFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, sombraFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT,
        gl.TEXTURE_2D, sombraTex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !==
          gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, alvoFbo);
        sombraTam = 0; return; // GPU recusou: sem sombra, sem fingir
      }
      sombraTam = tam;
    }
    const centro = [S.recorte.centroLocal.x,
      alturaChaoLocalM(S.recorte.centroLocal.x,
        S.recorte.centroLocal.z, datumRecorteM),
      S.recorte.centroLocal.z];
    const sol = tinta.solDir;
    const olho = [centro[0] + sol[0] * raio * 1.5,
      centro[1] + sol[1] * raio * 1.5, centro[2] + sol[2] * raio * 1.5];
    let fwd = [-sol[0], -sol[1], -sol[2]];
    let right = [fwd[2], 0, -fwd[0]]; // cross(up, fwd) simplificado
    const rl = Math.hypot(...right) || 1;
    right = right.map(v => v / rl);
    const up = [right[1] * fwd[2] - right[2] * fwd[1],
      right[2] * fwd[0] - right[0] * fwd[2],
      right[0] * fwd[1] - right[1] * fwd[0]];
    const view = [right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0,
      right[2], up[2], -fwd[2], 0,
      -(right[0] * olho[0] + right[1] * olho[1] + right[2] * olho[2]),
      -(up[0] * olho[0] + up[1] * olho[1] + up[2] * olho[2]),
      fwd[0] * olho[0] + fwd[1] * olho[1] + fwd[2] * olho[2], 1];
    // Snap por texel: centro em espaco da luz arredondado ao texel,
    // translacao da view corrigida — sombra nao treme ao andar.
    const texelM = 2 * raio / tam;
    const cx = view[0] * centro[0] + view[4] * centro[1] +
      view[8] * centro[2] + view[12];
    const cy = view[1] * centro[0] + view[5] * centro[1] +
      view[9] * centro[2] + view[13];
    view[12] += Math.round(cx / texelM) * texelM - cx;
    view[13] += Math.round(cy / texelM) * texelM - cy;
    const near = raio * 0.5, far = raio * 2.8;
    const proj = [1 / raio, 0, 0, 0, 0, 1 / raio, 0, 0,
      0, 0, -2 / (far - near), 0,
      0, 0, -(far + near) / (far - near), 1];
    const luz = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let soma = 0;
      for (let k = 0; k < 4; k++) soma += proj[k * 4 + r] * view[c * 4 + k];
      luz[c * 4 + r] = soma;
    }
    // Cache: centro snapado ao texel + sol/epoca/avatar quantizados —
    // camera parada (14h pausado) nao redesenha o shadow map.
    const avLocal = S.avatar.ativo && S.avatar.modo === 'pe'
      ? mundoParaLocal(S.centerX, S.centerZ) : null;
    const chaveSombra = [Math.round(cx / texelM), Math.round(cy / texelM),
      tam, Math.round(sol[0] * 200), Math.round(sol[1] * 200),
      Math.round(sol[2] * 200), Math.round(S.epoca * 50),
      avLocal ? Math.round(avLocal.x / 2) : 0,
      avLocal ? Math.round(avLocal.z / 2) : 0,
      S.avatar.cargaKg > 0 ? 1 : 0].join('|');
    if (chaveSombra === prepararSombraLocal._chave && sombraTex) {
      sombraEstado.mat = luz;
      sombraEstado.forca = 1;
      sombraEstado.texel = 1 / tam;
      sombraEstado.taps = QORDEM[S.qualidade] > 1 ? 5 : 1;
      return;
    }
    prepararSombraLocal._chave = chaveSombra;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sombraFbo);
    gl.viewport(0, 0, tam, tam);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    // Culling por trecho no depth: frustum ortogonal da luz (+-raio);
    // caster fora da caixa nao escreve no mapa de qualquer jeito.
    const planosLuz = planosFrustum(luz);
    gl.useProgram(depthPropProg);
    gl.uniformMatrix4fv(depthPropU.mvp, false, luz);
    gl.uniform1f(depthPropU.epoca, S.epoca);
    for (const [malha, inst] of [[malhaCercas, malhaCercas.inst],
        [malhaArvore, instArvore], [malhaAgro, instAgro],
        [malhaMobA, instMobA], [malhaMobB, instMobB]]) {
      if (!inst.n) continue;
      for (const [inicio, n] of trechosVisiveis(inst, planosLuz, 0, false)) {
        ligarMalhaLocal(malha, inst, inicio);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, malha.verts, n);
      }
    }
    gl.useProgram(depthCasaProg);
    gl.uniformMatrix4fv(depthCasaU.mvp, false, luz);
    gl.uniform1f(depthCasaU.epoca, S.epoca);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, casaIbo);
    for (const [inicio, n] of
        trechosVisiveis(casaLocalInst, planosLuz, 0, false)) {
      ligarMalhaLocal({ bufs: [casaVbo, casaUvbo, casaNbo, casaModbo],
        comps: [3, 2, 3, 1], verts: casaPos.length / 3 }, casaLocalInst,
        inicio);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, casaIbo);
      gl.drawElementsInstanced(gl.TRIANGLES, casaIdx.length,
        gl.UNSIGNED_SHORT, 0, n);
    }
    if (!S.primeiraPessoa && S.avatar.ativo && S.avatar.modo === 'pe' && S.recorte.t > 0.85) {
      const local = mundoParaLocal(S.centerX, S.centerZ);
      const y = alturaChaoLocalM(local.x, local.z, datumRecorteM);
      gl.useProgram(depthAvatarProg);
      gl.uniformMatrix4fv(depthAvatarU.mvp, false, luz);
      gl.uniform3f(depthAvatarU.pos, local.x, y, local.z);
      gl.uniform2f(depthAvatarU.rumo, Math.sin(S.avatar.peRumo),
        Math.cos(S.avatar.peRumo));
      gl.uniform1f(depthAvatarU.carga, S.avatar.cargaKg > 0 ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, malhaPersonagem.bufs[0]);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, malhaPersonagem.bufs[3]);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(3, 0);
      gl.drawArrays(gl.TRIANGLES, 0, malhaPersonagem.verts);
    }
    gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4);
    gl.disableVertexAttribArray(5);
    gl.vertexAttribDivisor(1, 0); gl.vertexAttribDivisor(2, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, alvoFbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    sombraEstado.mat = luz;
    sombraEstado.forca = 1;
    sombraEstado.texel = 1 / tam;
    sombraEstado.taps = QORDEM[S.qualidade] > 1 ? 5 : 1;
  }
  // Particulas atmosfericas de perto (auditoria Gemini C1-6): poeira
  // de luz/polen na caixa 36x12x36 m ao redor da camera, seed estatico
  // de 256 vec4 (4 KB), zero JS/frame — wrapping e deriva no vertex
  // shader, billboard pela base da camera. Contagens 64/128/256 por
  // nivel (QUAL.particulas); alfa <=0,35, fade perto da lente, somem
  // a noite (uSolForca=0). Aditivo no barlavento umido (uTom>0,3),
  // normal na poeira seca (Suralis/Centralis).
  const particulasProg = prog(`#version 300 es
  layout(location=0) in vec4 seed;
  uniform mat4 mvp; uniform vec3 uCamLocal;
  uniform vec3 uRight; uniform vec3 uUp; uniform float uTempo;
  uniform vec3 uSolDir;
  out vec2 vuv; out float vDist; out float vAlinh;
  void main(){
    vec3 box = vec3(36.0, 12.0, 36.0);
    vec3 centro = vec3(uCamLocal.x, uCamLocal.y - 3.0, uCamLocal.z);
    vec3 drift = vec3(-0.7, 0.18, -0.7) * uTempo * (0.4 + seed.w)
      + vec3(sin(uTempo * 0.7 + seed.w * 6.28) * 0.6, 0.0, 0.0);
    vec3 p = mod(seed.xyz * box + drift - centro + box * 0.5, box)
      - box * 0.5 + centro;
    vec2 quad = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1))
      * 2.0 - 1.0;
    float raio = mix(0.015, 0.035, seed.w); // polen, nao bolha de 28 cm (print Alto)
    vec3 pos = p + (uRight * quad.x + uUp * quad.y) * raio;
    vuv = quad * 0.5 + 0.5;
    vDist = length(p - uCamLocal);
    // Item 6: polen acende olhando contra o sol (forward scattering)
    vAlinh = max(dot((p - uCamLocal) / max(vDist, 0.001), uSolDir), 0.0);
    gl_Position = mvp * vec4(pos, 1.0);
  }`, `#version 300 es
  precision highp float; in vec2 vuv; in float vDist; in float vAlinh;
  uniform float uSolForca; uniform float uTom; uniform float uAlfaPart;
  out vec4 o;
  void main(){
    float a = 0.14 * uAlfaPart * uSolForca * (0.25 + 0.75 * uTom)
      * (0.55 + 0.45 * vAlinh * vAlinh)
      * (1.0 - smoothstep(0.0, 0.5, length(vuv - 0.5)))
      * smoothstep(1.2, 4.0, vDist) * (1.0 - smoothstep(13.0, 18.0, vDist));
    if (a < 0.004) discard;
    vec3 cor = mix(vec3(0.72, 0.66, 0.52), vec3(0.88, 0.70, 0.38), max(uTom, vAlinh));
    o = vec4(cor, a);
  }`);
  const particulasU = {
    mvp: gl.getUniformLocation(particulasProg, 'mvp'),
    camLocal: gl.getUniformLocation(particulasProg, 'uCamLocal'),
    right: gl.getUniformLocation(particulasProg, 'uRight'),
    up: gl.getUniformLocation(particulasProg, 'uUp'),
    tempo: gl.getUniformLocation(particulasProg, 'uTempo'),
    solForca: gl.getUniformLocation(particulasProg, 'uSolForca'),
    tom: gl.getUniformLocation(particulasProg, 'uTom'),
    alfaPart: gl.getUniformLocation(particulasProg, 'uAlfaPart'),
    solDir: gl.getUniformLocation(particulasProg, 'uSolDir') };
  const particulasSeed = (() => {
    const dados = new Float32Array(256 * 4);
    let estado = 0x9e3779b9; // mulberry32: seed estavel entre sessoes
    const rnd = () => {
      estado = (estado + 0x6d2b79f5) >>> 0;
      let t = estado;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < dados.length; i++) dados[i] = rnd();
    return buffer(dados);
  })();
  function desenharParticulasLocal(mvp, camPos, right, up, tinta, alfa,
      tempo) {
    if (tinta.solForca <= 0.02 || S.recorte.distLocalM > 140) return;
    gl.useProgram(particulasProg);
    gl.uniformMatrix4fv(particulasU.mvp, false, mvp);
    gl.uniform3fv(particulasU.camLocal, camPos);
    gl.uniform3fv(particulasU.right, right);
    gl.uniform3fv(particulasU.up, up);
    gl.uniform1f(particulasU.tempo, tempo);
    gl.uniform1f(particulasU.solForca, tinta.solForca);
    gl.uniform1f(particulasU.tom, tinta.tom);
    gl.uniform1f(particulasU.alfaPart, alfa);
    gl.uniform3fv(particulasU.solDir, tinta.solDir);
    gl.enable(gl.BLEND);
    if (tinta.tom > 0.3) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, particulasSeed);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4,
      QUAL[S.qualidade].particulas);
    gl.vertexAttribDivisor(0, 0);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  // Fundo do recorte (item 5 fatia Kuralis): aneis 360 graus lendo o
  // heightmap oficial (sampleTMap + corTerrenoBase, mesma fonte do
  // mapa grandao) em metros locais ao redor da ancora. Perto casa com
  // a borda do chao 1:1, longe e silhueta sob nevoa por distancia.
  // Malha estatica 1x (~1,9k tri, igual nos 3 niveis: Baixo manda e
  // sobra), 1 draw apos o conteudo local e antes do ceu — depth do
  // recorte recorta o anel onde a vila esta na frente.
  const fundoProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  uniform mat4 mvp; out vec3 vcol; out vec3 vpos;
  void main(){ vcol=col; vpos=pos; gl_Position=mvp*vec4(pos,1.0); }`,
  `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vpos;
  uniform float uGrade; uniform vec3 uCamLocal; uniform float uDatumM; out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_GRADE}
  void main(){
    vec3 vd=vpos-uCamLocal; float dist=length(vd);
    vec3 dir=vd/max(dist,0.001);
    // Espelho de nevoaFundoKuralis (kuralis.js): borda casa com o chao
    // local enevoado, longe fecha sem apagar a silhueta.
    float fBase=0.18+0.70*(1.0-exp(-max(dist-600.0,0.0)/14000.0));
    // Height fog: vpos.y e relativo ao datum; +uDatumM = altitude
    // absoluta, mesmo pesoAltNevoaKuralis do kuralis.js.
    float pesoAlt=mix(1.10,0.72,smoothstep(60.0,1900.0,vpos.y+uDatumM));
    float f=1.0-pow(1.0-fBase,pesoAlt);
    vec3 f3=min(f*vec3(0.90,1.0,1.18),vec3(0.92));
    // Altitude azula/clareia (perspectiva aerea vertical): topo da
    // serra aproxima do ceu em vez de faixa verde chapada.
    vec3 base=mix(vcol*uAmbiente,uNevoaAlta,0.20+0.25*smoothstep(150.0,1600.0,vpos.y)); // noite: base escurece junto (sem parede verde-oliva)
    float sd=max(dot(dir,uSolDir),0.0); float sol=sd*sd*sd; sol*=sol; vec3 col=mix(base,corHorizonte(sol),f3);
    if(uGrade>0.5) col=grade(col);
    // Depth remapeado p/ colado no far: o fundo desenha ANTES do chao
    // local e nunca pinta por cima dele (near/far proprios tornavam o
    // depth incomparavel e a rampa turquesa cobria a rua, print 26/12);
    // ceu z=1 LEQUAL nao cobre onde o fundo desenhou.
    gl_FragDepth=0.99995+0.00004*gl_FragCoord.z;
    o=vec4(col,1.0);
  }`);
  const fundoU = { mvp: gl.getUniformLocation(fundoProg, 'mvp'),
    grade: gl.getUniformLocation(fundoProg, 'uGrade'),
    camLocal: gl.getUniformLocation(fundoProg, 'uCamLocal'),
    datumM: gl.getUniformLocation(fundoProg, 'uDatumM'),
    solDir: gl.getUniformLocation(fundoProg, 'uSolDir'),
    tom: gl.getUniformLocation(fundoProg, 'uTom'),
    ...locsTinta(fundoProg) };
  const fundoMalha = (() => {
    // Ilha pequena: disco de mar curto (sem amostrar o pais); grande:
    // aneis oficiais do heightmap.
    const SEG = modoIlhaPequena ? 64 : 96;
    const aneis = modoIlhaPequena ? [680, 950, 1400, 2200, 3400]
      : ANEIS_FUNDO_KURALIS;
    const pos = [], col = [], idx = [];
    for (let a = 0; a < aneis.length; a++) for (let i = 0; i <= SEG; i++) {
      const ang = i / SEG * Math.PI * 2, r = aneis[a];
      const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      if (modoIlhaPequena) {
        const k = a / (aneis.length - 1);
        pos.push(x, ILHA_PEQUENA.marYM, z);
        col.push(mix(0.07, 0.03, k), mix(0.30, 0.16, k), mix(0.42, 0.32, k));
        if (a > 0 && i < SEG) {
          const b0 = (a - 1) * (SEG + 1) + i, b1 = a * (SEG + 1) + i;
          idx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
        }
        continue;
      }
      const w = localParaMundo(x, z), sm = sampleTMap(w.wx, w.wz);
      // Altitude media em cruz (raio ~6% do anel): texel de 1,95 km
      // amostrado seco virava faceta/rampa entre aneis (print 26/12).
      const dKm = Math.max(0.15, r * 0.00006);
      const altMedia = (sm.alt +
        sampleTMap(w.wx + dKm, w.wz).alt + sampleTMap(w.wx - dKm, w.wz).alt +
        sampleTMap(w.wx, w.wz + dKm).alt + sampleTMap(w.wx, w.wz - dKm).alt) / 5;
      // Oceano vira plano do mar (alt negativa nao cava buraco no fundo)
      const alt = Math.max(altMedia, 0) - datumRecorteM;
      const y = modoIlhaPequena ? ILHA_PEQUENA.marYM
        : suavizarAltFundoKuralis(alt) * exageroFundoKuralis(r) - (a === 0 ? 3 : 0);
      const c = corTerrenoBase(sm.alt, sm.moist, sm.river, w.wx, w.wz, sm.rota);
      const cf = corFundoKuralis(c);
      pos.push(x, y, z); col.push(cf[0], cf[1], cf[2]);
      if (a > 0 && i < SEG) {
        const b0 = (a - 1) * (SEG + 1) + i, b1 = a * (SEG + 1) + i;
        idx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
      }
    }
    return { pos: buffer(new Float32Array(pos)),
      col: buffer(new Float32Array(col)),
      idx: buffer(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER),
      n: idx.length };
  })();
  // Superficie de agua da ilha pequena: fita do rio principal e dos
  // vasos em y=rioYM (-0,9 m) + disco do mar em y=marYM. O aterro da
  // rota cobre a fita no cruzamento (depth), virando ponte.
  const aguaProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  uniform mat4 mvp; out vec3 vcol; out vec3 vpos;
  void main(){ vcol=col; vpos=pos; gl_Position=mvp*vec4(pos,1.0); }`,
  `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vpos;
  uniform float uGrade; uniform float uTempo;
  uniform vec3 uCamLocal; uniform vec2 uNevoaLocal; out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_GRADE}
  void main(){
    vec3 vd=vpos-uCamLocal; float dist=length(vd);
    vec3 Vw=-vd/max(dist,0.001);
    float fadeOnda=1.0-smoothstep(60.0,420.0,dist);
    float o1=(sin((vpos.x-uTempo*1.3)*1.4)*0.5
      +sin((vpos.z+uTempo*1.0)*1.9)*0.5)*fadeOnda;
    vec3 Nw=normalize(vec3(o1*0.16,1.0,
      cos((vpos.x-vpos.z)*1.2-uTempo*1.4)*0.13*fadeOnda));
    float fv=1.0-max(dot(Nw,Vw),0.0);
    float fres=0.04+0.96*fv*fv*fv*fv;
    vec3 col=mix(vcol*uAmbiente,mix(uCeuBaixo,uCeuAlto,0.35)
      *mix(0.35,1.0,uSolForca+uNoite*0.35),fres*0.55);
    vec3 Hw=Vw+uSolDir; Hw/=max(length(Hw),1e-4);
    float ndh=max(dot(Nw,Hw),1e-4); float g2=ndh*ndh; float g4=g2*g2;
    float g16=g4*g4; g16=g16*g16;
    col+=vec3(1.0,0.90,0.72)*uSolTinta*uSolForca*g16*g16*1.4;
    col+=vec3(0.85,0.48,0.18)*uJanela*0.10;
    float f=smoothstep(uNevoaLocal.x,uNevoaLocal.y,dist)*0.62;
    vec3 dir=vd/max(dist,0.001);
    col=mix(col,corHorizonte(pow(max(dot(dir,uSolDir),0.0),6.0)),
      min(f*vec3(0.90,1.0,1.18),vec3(0.86)));
    if(uGrade>0.5) col=grade(col);
    o=vec4(col,1.0);
  }`);
  const aguaU = { mvp: gl.getUniformLocation(aguaProg, 'mvp'),
    grade: gl.getUniformLocation(aguaProg, 'uGrade'),
    tempo: gl.getUniformLocation(aguaProg, 'uTempo'),
    camLocal: gl.getUniformLocation(aguaProg, 'uCamLocal'),
    nevoaLocal: gl.getUniformLocation(aguaProg, 'uNevoaLocal'),
    solDir: gl.getUniformLocation(aguaProg, 'uSolDir'),
    tom: gl.getUniformLocation(aguaProg, 'uTom'),
    ...locsTinta(aguaProg) };
  const aguaMalha = (() => {
    const pos = [], col = [], idx = [];
    if (!modoIlhaPequena)
      return { pos: buffer(new Float32Array(0)),
        col: buffer(new Float32Array(0)),
        idx: buffer(new Uint32Array(0), gl.ELEMENT_ARRAY_BUFFER), n: 0 };
    const fita = (pontos, meia, cor) => {
      const base = pos.length / 3;
      pontos.forEach(([x, z], i) => {
        const [px, pz] = pontos[Math.max(0, i - 1)];
        const [qx, qz] = pontos[Math.min(pontos.length - 1, i + 1)];
        let dx = qx - px, dz = qz - pz;
        const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        pos.push(x - dz * meia, ILHA_PEQUENA.rioYM, z + dx * meia,
                 x + dz * meia, ILHA_PEQUENA.rioYM, z - dx * meia);
        col.push(...cor, ...cor);
        if (i > 0) { const b = base + (i - 1) * 2;
          idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      });
    };
    const rioPts = [];
    for (let x = -640; x <= 640; x += 16) rioPts.push([x, eixoRioIlha(x)]);
    fita(rioPts, 11, [0.06, 0.34, 0.40]);
    for (const [x0, z0, x1, z1] of [[-540, -300, -150, 120],
        [540, -280, 190, 210], [-500, 320, -240, 140],
        [500, 320, 240, 215]]) {
      const pts = [];
      for (let i = 0; i <= 24; i++)
        pts.push([mix(x0, x1, i / 24), mix(z0, z1, i / 24)]);
      fita(pts, 4.5, [0.08, 0.38, 0.42]);
    }
    // Disco do mar: aneis ate 3 km, cor escurecendo p/ o horizonte.
    const SEG = 64, aneis = [0, 300, 700, 1200, 2000, 3000];
    const baseDisco = pos.length / 3;
    aneis.forEach((r, a) => {
      const k = a / (aneis.length - 1);
      const cor = [mix(0.08, 0.03, k), mix(0.34, 0.17, k), mix(0.46, 0.33, k)];
      for (let i = 0; i <= SEG; i++) {
        const ang = i / SEG * Math.PI * 2;
        pos.push(Math.cos(ang) * r, ILHA_PEQUENA.marYM, Math.sin(ang) * r);
        col.push(...cor);
        if (a > 0 && i < SEG) {
          const b0 = baseDisco + (a - 1) * (SEG + 1) + i;
          const b1 = baseDisco + a * (SEG + 1) + i;
          idx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
        }
      }
    });
    return { pos: buffer(new Float32Array(pos)),
      col: buffer(new Float32Array(col)),
      idx: buffer(new Uint32Array(idx), gl.ELEMENT_ARRAY_BUFFER),
      n: idx.length };
  })();
  function desenharAguaIlha(mvp, camPos, faixaLocal, gGrade, tinta, tempo) {
    if (!aguaMalha.n) return;
    gl.useProgram(aguaProg);
    gl.uniformMatrix4fv(aguaU.mvp, false, mvp);
    gl.uniform1f(aguaU.grade, gGrade);
    gl.uniform1f(aguaU.tempo, tempo);
    gl.uniform3fv(aguaU.camLocal, camPos);
    gl.uniform2f(aguaU.nevoaLocal, faixaLocal[0], faixaLocal[1]);
    setTinta(aguaU, tinta);
    gl.bindBuffer(gl.ARRAY_BUFFER, aguaMalha.pos);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, aguaMalha.col);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 0);
    gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, aguaMalha.idx);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1);
    gl.drawElements(gl.TRIANGLES, aguaMalha.n, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  function desenharFundoRecorte(mvpFundo, camPos, gGrade, tinta) {
    gl.useProgram(fundoProg);
    gl.uniformMatrix4fv(fundoU.mvp, false, mvpFundo);
    gl.uniform1f(fundoU.grade, gGrade);
    gl.uniform3fv(fundoU.camLocal, camPos);
    gl.uniform1f(fundoU.datumM, datumRecorteM);
    setTinta(fundoU, tinta);
    gl.bindBuffer(gl.ARRAY_BUFFER, fundoMalha.pos);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, fundoMalha.col);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 0);
    gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fundoMalha.idx);
    gl.drawElements(gl.TRIANGLES, fundoMalha.n, gl.UNSIGNED_INT, 0);
  }
  function desenharRecorte(aspect, gGrade, tinta, tempo, alvoFbo = null) {
    if (!S.recorte) return;
    // Opcao 1 (sem crossfade fantasma): troca seca no pico da nevoa (t=0.5),
    // recorte sempre 100% opaco — elimina xray e overdraw de BLEND no G52.
    if (S.recorte.t < 0.5 || !recSlots.some(s => s.pronta)) return;
    const alfa = 1.0;
    const { mvp, mvpFundo, camPos, right, up } = mvpRecorte(aspect);
    // N1 (D3 Claude): faixa local esticada (world.js intocado) — a pe
    // a nevoa fechava a 240 m com chao ate 780 m; agora abre 1,5x e
    // fecha no minimo a 420 m.
    const fbNevoa = faixaNevoaLocalM(S.recorte.distLocalM);
    const faixaLocal = [Math.max(fbNevoa[0] * 2.2, 70), Math.max(fbNevoa[1] * 1.6, 700)]; // prints 26/12: aproximacao lavada
    prepararSombraLocal(tinta, alvoFbo); // Medio/Alto; Baixo: forca=0
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,
      sombraEstado.forca > 0 ? sombraTex : sombraDummy);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    desenharFundoRecorte(mvpFundo, camPos, gGrade, tinta); // item 5: serra oficial 360, atras de tudo (depth remapeado)
    // Alfa cheio (t>=0,72): BLEND desligado — no Adreno o blend tela
    // cheia forca leitura-modificacao-escrita do framebuffer a toa.
    if (alfa >= 0.999) gl.disable(gl.BLEND);
    else { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    gl.useProgram(recProg);
    gl.uniformMatrix4fv(recU.mvp, false, mvp);
    gl.uniform1f(recU.grade, gGrade);
    gl.uniform1f(recU.alfa, alfa);
    gl.uniform1f(recU.veu, S.recorte.veu);
    gl.uniform1f(recU.epoca, S.epoca); // talhao/canal nascem com a epoca
    gl.uniform1f(recU.tempo, tempo);
    gl.activeTexture(gl.TEXTURE1); // C2-2: detailTex ja residente
    gl.bindTexture(gl.TEXTURE_2D, detailTex);
    gl.uniform1i(recU.detail, 1);
    gl.uniform1f(recU.terreno, QUAL[S.qualidade].terreno);
    gl.uniform1f(recU.ilhaPequena, modoIlhaPequena ? 1 : 0);
    gl.uniform3fv(recU.camLocal, camPos);
    gl.uniform2f(recU.nevoaLocal, faixaLocal[0], faixaLocal[1]);
    gl.uniform2f(recU.centroLocal, S.recorte.centroLocal.x, S.recorte.centroLocal.z);
    setTinta(recU, tinta); setSombra(recU);
    gl.bindBuffer(gl.ARRAY_BUFFER, recVbo);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, recCbo);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 0);
    gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, recIbo);
    for (let s = 0; s < recSlots.length; s++) {
      if (!recSlots[s].pronta) continue;
      gl.drawElements(gl.TRIANGLES, recTrisCelula * 3, gl.UNSIGNED_INT,
        s * recTrisCelula * 3 * 4);
    }
    desenharAguaIlha(mvp, camPos, faixaLocal, gGrade, tinta, tempo);
    desenharBlobsLocal(mvp, tinta, alfa); // Baixo: apos chao, antes casas/arvores
    desenharConteudoLocal(mvp, camPos, faixaLocal, alfa, gGrade, tinta, tempo);
    desenharSubBosque(mvp, camPos, faixaLocal, alfa, gGrade, tinta, tempo); // C2-1
    if (!S.primeiraPessoa && S.avatar.ativo && S.avatar.modo === 'pe' && S.recorte.t > 0.85) {
      const local = mundoParaLocal(S.centerX, S.centerZ);
      const y = alturaChaoLocalM(local.x, local.z, datumRecorteM);
      desenharAvatar(malhaPersonagem, mvp, [local.x, y, local.z],
        S.avatar.peRumo, 1, S.avatar.peInclinacao || 0,
        S.avatar.peArfagem || 0, S.avatar.cargaKg, gGrade, tinta, 1);
    }
    desenharParticulasLocal(mvp, camPos, right, up, tinta, alfa, tempo);
    gl.disable(gl.BLEND);
  }
  // Avatar render: um programa simples de cor por vertice p/ os dois
  // regimes (dirigivel-simbolo no mapa, personagem 1:1 no recorte).
  // Geometria local com nariz/frente em +x; uRumo gira p/ o heading,
  // uInclinacao rola no eixo do corpo (deriva/equilibrio), uArfagem
  // levanta o nariz subindo. Parte 1 = carga (colapsa sem carga).
  // Orcamento: 1 draw por regime, so com avatar na tela. Dirigivel
  // refeito 23/12 (autor: "visualmente feio"): ~1,5k tri no Baixo,
  // ~2,6k no Alto — nada perto do terreno (131k tri no Baixo).
  // Codigos de parte: 0 solido c/ veio, 1 carga (colapsa sem carga),
  // 2-4 pas das 3 helices (giram no vertex), 5-7 disco translucido
  // da helice, 10 envelope pintado, 11 vidro, 12 pintura lisa.
  const avatarProg = prog(`#version 300 es
  layout(location=0) in vec3 pos; layout(location=1) in vec3 col;
  layout(location=2) in vec3 nor; layout(location=3) in float parte;
  uniform mat4 mvp; uniform vec3 uPos; uniform vec2 uRumo;
  uniform float uEscala; uniform float uInclinacao; uniform float uArfagem;
  uniform float uCarga; uniform float uContato;
  uniform float uTempo; uniform float uGiro;
  out vec3 vcol; out vec3 vnor; out vec3 vlocal;
  out float vparte; out float vraio;
  vec3 gira(vec3 q){
    float cp=cos(uArfagem), sp=sin(uArfagem);
    q=vec3(q.x*cp-q.y*sp, q.x*sp+q.y*cp, q.z);
    float cr=cos(uInclinacao), sr=sin(uInclinacao);
    q=vec3(q.x, q.y*cr-q.z*sr, q.y*sr+q.z*cr);
    return vec3(q.x*uRumo.x-q.z*uRumo.y, q.y, q.x*uRumo.y+q.z*uRumo.x);
  }
  vec3 centroHelice(float p){
    if (p<2.5||(p>4.5&&p<5.5)) return vec3(0.3,-6.2,7.2);
    if (p<3.5||(p>5.5&&p<6.5)) return vec3(0.3,-6.2,-7.2);
    return vec3(-25.9,-5.8,0.0);
  }
  void main(){
    vec3 q=pos*((parte>0.5&&parte<1.5)?uCarga:1.0);
    vec3 n0=nor; vraio=0.0;
    if (parte>1.5&&parte<7.5) {
      vec3 c=centroHelice(parte);
      vraio=length(pos.yz-c.yz)/1.38;
      if (parte<4.5) { // pas giram em torno do eixo x do cubo
        float ang=uTempo*(3.0+27.0*uGiro)+parte*2.1;
        float ca=cos(ang), sa=sin(ang);
        vec2 d=q.yz-c.yz;
        q.yz=c.yz+vec2(d.x*ca-d.y*sa, d.x*sa+d.y*ca);
        n0.yz=vec2(n0.y*ca-n0.z*sa, n0.y*sa+n0.z*ca);
      }
    }
    vcol=col; vnor=gira(n0); vlocal=pos; vparte=parte;
    gl_Position=mvp*vec4(uPos+gira(q)*uEscala,1.0);
  }`, `#version 300 es
  precision highp float; in vec3 vcol; in vec3 vnor; in vec3 vlocal;
  in float vparte; in float vraio;
  uniform float uGrade; uniform float uEscala; uniform float uContato;
  uniform float uGiro; out vec4 o;
  ${GLSL_HORIZONTE}${GLSL_LUZ_LOCAL}${GLSL_GRADE}
  void main(){
    vec3 n=normalize(vnor);
    vec3 vw=vlocal*uEscala; // mundo: dirigivel em metros, personagem em m
    vec3 albedo=vcol;
    float alfa=1.0;
    if (vparte<1.5) { // madeira/escuro/carga: veio + tabua Besiege
      float veio=0.92+0.08*sin(vw.x*6.0+vw.y*3.0+vw.z*4.0);
      float tabua=0.94+0.06*step(0.5,fract(vw.y*2.2+vw.x*0.6));
      albedo*=veio*tabua;
    }
    if (vparte>9.5&&vparte<10.5) { // envelope: pintura do Estado
      float lado=smoothstep(3.0,5.5,abs(vlocal.z));
      vec3 verde=vec3(0.13,0.40,0.18), latao=vec3(0.85,0.66,0.35);
      // faixa longitudinal verde + filete de latao, so nos flancos
      float faixa=(1.0-smoothstep(0.45,0.8,abs(vlocal.y+0.9)))*lado;
      albedo=mix(albedo,verde,faixa*0.92);
      float filete=(1.0-smoothstep(0.05,0.16,abs(abs(vlocal.y+0.9)-0.85)))*lado;
      albedo=mix(albedo,latao,filete*0.85);
      // cocar lateral: anel verde, centro de latao
      float d=length(vec2(vlocal.x-1.0,vlocal.y-1.7));
      float anel=(1.0-smoothstep(2.75,2.95,d))*smoothstep(2.05,2.3,d)*lado;
      albedo=mix(albedo,verde,anel*0.95);
      albedo=mix(albedo,latao,(1.0-smoothstep(1.0,1.25,d))*lado*0.95);
      // nariz e cauda verdes, costuras de painel discretas
      albedo=mix(albedo,verde,smoothstep(29.0,36.0,vlocal.x)*0.85);
      albedo=mix(albedo,verde,smoothstep(27.0,34.0,-vlocal.x)*0.85);
      float ang=atan(vlocal.z,vlocal.y);
      float costura=smoothstep(0.462,0.5,abs(fract(ang*2.8648)-0.5));
      float anelCostura=smoothstep(0.462,0.5,
        abs(fract((vlocal.x+37.5)/7.5)-0.5));
      albedo*=1.0-0.05*max(costura,anelCostura);
    }
    if (vparte>10.5&&vparte<11.5) { // vidro: montantes + reflexo
      float montante=smoothstep(0.42,0.5,abs(fract(vlocal.x*0.85)-0.5));
      albedo*=1.0-0.55*montante;
    }
    vec3 col=iluminarHemisferio(albedo,n)
      *mix(1.0,contatoAO(vlocal.y*uEscala),uContato);
    if (vparte>9.5) { // brilho especular falso (sem camera no prog)
      vec3 h=normalize(uSolDir+vec3(0.0,0.65,0.0));
      float spec=pow(max(dot(n,h),0.0),vparte<11.5?42.0:24.0);
      col+=vec3(1.0,0.95,0.82)*spec*uSolForca
        *(vparte<10.5?0.16:vparte<11.5?0.55:0.22);
    }
    if (vparte>10.5&&vparte<11.5) // cabine acesa ao entardecer/noite
      col+=vec3(1.0,0.62,0.25)*uJanela*0.30;
    if (vparte>1.5&&vparte<4.5) alfa=mix(1.0,0.38,uGiro); // pas
    if (vparte>4.5&&vparte<7.5) { // disco da helice
      float anelPonta=smoothstep(0.82,0.97,vraio)
        *(1.0-smoothstep(0.97,1.0,vraio));
      alfa=(0.04+0.15*uGiro)*(1.0-smoothstep(0.55,1.0,vraio))
        +0.10*uGiro*anelPonta;
      col=mix(col,vec3(0.9,0.92,0.85),0.35);
    }
    o=vec4(col,alfa);
    if(uGrade>0.5) o.rgb=grade(o.rgb);
  }`);
  const avatarU = { mvp: gl.getUniformLocation(avatarProg, 'mvp'),
    pos: gl.getUniformLocation(avatarProg, 'uPos'),
    rumo: gl.getUniformLocation(avatarProg, 'uRumo'),
    escala: gl.getUniformLocation(avatarProg, 'uEscala'),
    inclinacao: gl.getUniformLocation(avatarProg, 'uInclinacao'),
    arfagem: gl.getUniformLocation(avatarProg, 'uArfagem'),
    carga: gl.getUniformLocation(avatarProg, 'uCarga'),
    contato: gl.getUniformLocation(avatarProg, 'uContato'),
    tempo: gl.getUniformLocation(avatarProg, 'uTempo'),
    giro: gl.getUniformLocation(avatarProg, 'uGiro'),
    grade: gl.getUniformLocation(avatarProg, 'uGrade'),
    solDir: gl.getUniformLocation(avatarProg, 'uSolDir'),
    tom: gl.getUniformLocation(avatarProg, 'uTom'),
    ...locsTinta(avatarProg) };
  function malhaAvatar(montar) {
    const P = [], C = [], N = [], T = [];
    const face = (pts, cor, parte = 0) => {
      const u = [pts[1][0]-pts[0][0], pts[1][1]-pts[0][1], pts[1][2]-pts[0][2]];
      const v = [pts[2][0]-pts[0][0], pts[2][1]-pts[0][1], pts[2][2]-pts[0][2]];
      let n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
      const nl = Math.hypot(...n) || 1; n = n.map(x => x / nl);
      for (const i of (pts.length === 4 ? [0,1,2,0,2,3] : [0,1,2])) {
        P.push(...pts[i]); C.push(...cor); N.push(...n); T.push(parte);
      }
    };
    const caixa = (cx, cy, cz, sx, sy, sz, cor, parte = 0) => {
      const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
      face([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],cor,parte);
      face([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],cor,parte);
      face([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],cor,parte);
      face([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],cor,parte);
      face([[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]],cor,parte);
      face([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],cor,parte);
    };
    // faceN: cor e normal por vertice (envelope suave, pintura
    // interpolada) — face() continua p/ o resto (normal da face).
    const faceN = (pts, cores, normais, parte = 0) => {
      for (const i of (pts.length === 4 ? [0,1,2,0,2,3] : [0,1,2])) {
        P.push(...pts[i]); C.push(...cores[i]);
        N.push(...normais[i]); T.push(parte);
      }
    };
    montar(face, caixa, faceN);
    return { bufs: [buffer(new Float32Array(P)), buffer(new Float32Array(C)),
      buffer(new Float32Array(N)), buffer(new Float32Array(T))],
      verts: P.length / 3, tris: P.length / 9 };
  }
  const VERDE_AV = [0.16,0.42,0.20], CREME_AV = [0.92,0.85,0.66],
    MADEIRA_AV = [0.42,0.30,0.19], ESCURO_AV = [0.16,0.13,0.10],
    LATAO_AV = [0.85,0.66,0.35];
  const VIDRO_AV = [0.10,0.23,0.28], OCRE_AV = [0.78,0.52,0.20];
  const malhaDirigivel = mapaLeve ? malhaAvatar(() => {}) : malhaAvatar((face, caixa, faceN) => {
    // Escala (23/12, autor): Zeppelin NT LZ N07, 75 m, envelope
    // Ø14,2 m, gondola 11,6 m, helice Ø2,7 m, lemes em Y invertido,
    // malha procedural em metros reais (nariz +x, centro do envelope
    // na origem, patins em y=-10,46), zero asset externo, tamanho
    // fixo de mundo 0,16 (ver desenharDirigivel).
    // Visual (23/12, autor: "visualmente feio"): envelope ogival
    // suave (Catmull-Rom sobre o perfil NT, normais analiticas,
    // pintura verde/creme + cocar no shader), gondola arredondada
    // com vidro panoramico, lemes extrudados, nacelas em loft,
    // helices de 3 pas girando com disco translucido. Segmentos por
    // nivel (troca de qualidade recarrega a pagina): envelope
    // 20x14 Baixo / 26x18 Medio / 32x24 Alto.
    const CFG = { baixo: [20, 14], medio: [26, 18], alto: [32, 24] };
    const [ANEIS, SEG] = CFG[S.qualidade] || CFG.baixo;
    const mistura = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const norm3 = v => { const l = Math.hypot(...v) || 1;
      return v.map(x => x / l); };
    const sub3 = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
    const cruz3 = (a, b) => [a[1]*b[2]-a[2]*b[1],
      a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    // Viga orientada entre dois pontos (escoras, bracos, patins).
    const viga = (p0, p1, esp, cor, parte = 0) => {
      const d = norm3(sub3(p1, p0));
      let u = cruz3(d, [0, 0, 1]);
      if (Math.hypot(...u) < 0.01) u = cruz3(d, [0, 1, 0]);
      u = norm3(u); const v = cruz3(d, u), h = esp / 2;
      const canto = (p, su, sv) => [p[0]+u[0]*h*su+v[0]*h*sv,
        p[1]+u[1]*h*su+v[1]*h*sv, p[2]+u[2]*h*su+v[2]*h*sv];
      const lados = [[1,1,1,-1,u], [1,-1,-1,-1,v],
        [-1,-1,-1,1,u.map(x => -x)], [-1,1,1,1,v.map(x => -x)]];
      for (const [au, av, bu, bv, n] of lados)
        faceN([canto(p0,au,av), canto(p0,bu,bv),
               canto(p1,bu,bv), canto(p1,au,av)],
          [cor, cor, cor, cor], [n, n, n, n], parte);
    };
    // --- Envelope: perfil NT interpolado, normal analitica ---
    const perfil = [[37.5,0.4],[35,3.2],[30,5.4],[22,6.7],[12,7.1],
      [0,7.0],[-12,6.4],[-22,5.2],[-30,3.6],[-35,1.9],[-37.5,0.5]];
    const raioEm = x => {
      let i = 0;
      while (i < perfil.length - 2 && x < perfil[i + 1][0]) i++;
      const p1 = perfil[i], p2 = perfil[i + 1];
      const p0 = perfil[Math.max(0, i - 1)];
      const p3 = perfil[Math.min(perfil.length - 1, i + 2)];
      const t = clamp((p1[0] - x) / (p1[0] - p2[0]), 0, 1), t2 = t * t;
      const r = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2*p0[1] - 5*p1[1] + 4*p2[1] - p3[1]) * t2 +
        (-p0[1] + 3*p1[1] - 3*p2[1] + p3[1]) * t2 * t);
      return Math.max(0.25, r);
    };
    const TOPO = [0.96,0.91,0.75], FLANCO = [0.89,0.85,0.67],
      VENTRE = [0.22,0.45,0.23];
    const pontoEnv = (x, a) => {
      const r = raioEm(x), ca = Math.cos(a), sa = Math.sin(a);
      const dr = (raioEm(x + 0.4) - raioEm(x - 0.4)) / 0.8;
      return { p: [x, ca * r, sa * r],
        n: norm3([-dr, ca, sa]),
        cor: ca > 0 ? mistura(FLANCO, TOPO, ca)
                     : mistura(FLANCO, VENTRE, Math.min(1, -ca * 1.5)) };
    };
    const xs = [];
    for (let i = 0; i < ANEIS; i++)
      xs.push(37.5 * Math.cos(Math.PI * (i + 0.5) / ANEIS));
    for (let i = 0; i < ANEIS - 1; i++)
      for (let k = 0; k < SEG; k++) {
        const a0 = k / SEG * Math.PI * 2, a1 = (k + 1) / SEG * Math.PI * 2;
        const q = [pontoEnv(xs[i], a0), pontoEnv(xs[i], a1),
                   pontoEnv(xs[i + 1], a1), pontoEnv(xs[i + 1], a0)];
        faceN(q.map(o => o.p), q.map(o => o.cor), q.map(o => o.n), 10);
      }
    for (const [xPonta, xAnel, corPonta] of
        [[37.5, xs[0], LATAO_AV], [-37.5, xs[ANEIS - 1], VERDE_AV]])
      for (let k = 0; k < SEG; k++) {
        const a0 = k / SEG * Math.PI * 2, a1 = (k + 1) / SEG * Math.PI * 2;
        const q0 = pontoEnv(xAnel, a0), q1 = pontoEnv(xAnel, a1);
        faceN([[xPonta,0,0], q0.p, q1.p], [corPonta, q0.cor, q1.cor],
          [norm3([Math.sign(xPonta),0,0]), q0.n, q1.n], 10);
      }
    caixa(37.7, 0, 0, 0.9, 0.34, 0.34, LATAO_AV, 12); // espigao de amarracao
    // --- Lemes em Y invertido, extrudados com espessura ---
    const leme3d = (pts, cor) => {
      const n = norm3(cruz3(sub3(pts[1], pts[0]), sub3(pts[3], pts[0])));
      const off = s => pts.map(p => [p[0]+n[0]*0.11*s,
        p[1]+n[1]*0.11*s, p[2]+n[2]*0.11*s]);
      const frente = off(1), tras = off(-1);
      faceN(frente, [cor,cor,cor,cor], [n,n,n,n], 12);
      const nn = n.map(x => -x);
      faceN([...tras].reverse(), [cor,cor,cor,cor], [nn,nn,nn,nn], 12);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        const en = norm3(cruz3(sub3(pts[j], pts[i]), n));
        faceN([frente[i], frente[j], tras[j], tras[i]],
          [LATAO_AV,LATAO_AV,LATAO_AV,LATAO_AV], [en,en,en,en], 12);
      }
    };
    // dorsal: raiz creme + ponta verde (largura total c/ diagonais
    // 19,5 m: pontas em z=+-9,75, como no NT)
    leme3d([[-24,3.0,0],[-27.5,5.6,0],[-33,5.4,0],[-36.5,1.0,0]], CREME_AV);
    leme3d([[-27.5,5.6,0],[-29,7.9,0],[-34.5,7.9,0],[-33,5.4,0]], VERDE_AV);
    for (const sz of [-1, 1]) {
      leme3d([[-24,-3.0,sz*2.6],[-27.5,-5.2,sz*6.4],
              [-33,-5.0,sz*6.2],[-36.5,-1.0,sz*1.2]], CREME_AV);
      leme3d([[-27.5,-5.2,sz*6.4],[-29,-7.4,sz*9.75],
              [-34.5,-7.4,sz*9.75],[-33,-5.0,sz*6.2]], VERDE_AV);
    }
    // --- Loft generico ao longo de x (gondola, vidro, nacelas) ---
    const loft = (secoes, seg, corEm, parte) => {
      // secoes: [x, meiaLargura, yTopo, yFundo]; secao supereliptica
      const ponto = (s, a) => {
        const [x, ml, yt, yf] = s, cy = (yt + yf) / 2, ry = (yt - yf) / 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const z = ml * Math.sign(ca) * Math.pow(Math.abs(ca), 0.65);
        const y = cy + ry * Math.sign(sa) * Math.pow(Math.abs(sa), 0.8);
        return { p: [x, y, z],
          n: norm3([0, sa / Math.max(ry, 0.01), ca / Math.max(ml, 0.01)]),
          cor: corEm(sa, x) };
      };
      for (let i = 0; i < secoes.length - 1; i++)
        for (let k = 0; k < seg; k++) {
          const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
          const q = [ponto(secoes[i], a0), ponto(secoes[i], a1),
                     ponto(secoes[i + 1], a1), ponto(secoes[i + 1], a0)];
          faceN(q.map(o => o.p), q.map(o => o.cor), q.map(o => o.n), parte);
        }
      for (const [s, sinal] of [[secoes[0], 1],
          [secoes[secoes.length - 1], -1]])
        for (let k = 0; k < seg; k++) {
          const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
          const q0 = ponto(s, a0), q1 = ponto(s, a1);
          const centro = [s[0], (s[2] + s[3]) / 2, 0];
          faceN([centro, q0.p, q1.p],
            [corEm(0, s[0]), q0.cor, q1.cor],
            [[sinal,0,0], q0.n, q1.n], parte);
        }
    };
    // Gondola NT de 11,6 m sob o envelope dianteiro (x 17,8..6,2):
    // casco creme, ventre verde, faixa de vidro panoramica por cima.
    loft([[17.8,0.55,-7.9,-9.6],[17.0,1.28,-7.55,-10.05],
          [14.5,1.45,-7.45,-10.25],[9.5,1.45,-7.45,-10.25],
          [7.0,1.28,-7.6,-10.0],[6.2,0.6,-8.0,-9.5]], 12,
      sa => sa < -0.45 ? mistura(CREME_AV, VERDE_AV,
              Math.min(1, (-sa - 0.45) * 2.2)) : CREME_AV, 12);
    loft([[17.3,0.72,-8.0,-9.15],[16.6,1.36,-7.95,-9.2],
          [14.5,1.5,-7.9,-9.25],[9.5,1.5,-7.9,-9.25],
          [7.6,1.36,-7.95,-9.2],[6.8,0.8,-8.05,-9.1]], 12,
      () => VIDRO_AV, 11); // vidro (montantes e brilho no shader)
    loft([[16.5,0.7,-6.85,-7.7],[14.5,1.05,-6.8,-7.75],
          [9.5,1.05,-6.8,-7.75],[7.5,0.7,-6.9,-7.7]], 10,
      () => VERDE_AV, 12); // carenagem gondola-envelope
    caixa(12,-7.82,0, 11.8,0.16,3.02, LATAO_AV, 12); // friso de latao
    for (const sz of [-1, 1]) { // escoras gondola -> envelope
      viga([15,-7.7,sz*1.15], [15,-5.1,sz*4.7], 0.3, ESCURO_AV);
      viga([8,-7.7,sz*1.15], [8,-5.3,sz*4.55], 0.3, ESCURO_AV);
      viga([16.8,-8.6,sz*0.9], [19,-5.6,sz*3.9], 0.2, ESCURO_AV);
      // patins de pouso
      viga([16.4,-10.38,sz*0.95], [7.2,-10.38,sz*0.95], 0.16, ESCURO_AV);
      viga([15.2,-10.15,sz*0.95], [15.2,-10.38,sz*0.95], 0.16, ESCURO_AV);
      viga([8.4,-10.15,sz*0.95], [8.4,-10.38,sz*0.95], 0.16, ESCURO_AV);
    }
    // --- Motores: nacela em loft + bracos + helice de 3 pas ---
    const helice = (cubo, partePa, parteDisco) => {
      for (let b = 0; b < 3; b++) {
        const a = b * Math.PI * 2 / 3 + 0.5;
        const dir = [0, Math.cos(a), Math.sin(a)];
        const tan = [0, -Math.sin(a), Math.cos(a)];
        const pt = (r, w) => [cubo[0], cubo[1]+dir[1]*r+tan[1]*w,
          cubo[2]+dir[2]*r+tan[2]*w];
        const est = [[0.22,0.17],[0.85,0.21],[1.35,0.09]];
        for (let i = 0; i < 2; i++) {
          const [r0, w0] = est[i], [r1, w1] = est[i + 1];
          const cor0 = MADEIRA_AV, cor1 = i === 1 ? LATAO_AV : MADEIRA_AV;
          for (const s of [1, -1])
            faceN([pt(r0,-w0*s), pt(r0,w0*s), pt(r1,w1*s), pt(r1,-w1*s)],
              [cor0, cor0, cor1, cor1],
              [[-s,0,0],[-s,0,0],[-s,0,0],[-s,0,0]], partePa);
        }
      }
      caixa(cubo[0]+0.12, cubo[1], cubo[2], 0.55,0.5,0.5, LATAO_AV, 12);
      const SEG_D = 20; // disco translucido (desenhado por ultimo)
      for (let k = 0; k < SEG_D; k++) {
        const a0 = k / SEG_D * Math.PI * 2, a1 = (k + 1) / SEG_D * Math.PI * 2;
        const p = a => [cubo[0], cubo[1]+Math.cos(a)*1.38,
          cubo[2]+Math.sin(a)*1.38];
        faceN([cubo, p(a0), p(a1)],
          [[0.85,0.88,0.8],[0.85,0.88,0.8],[0.85,0.88,0.8]],
          [[-1,0,0],[-1,0,0],[-1,0,0]], parteDisco);
      }
    };
    for (const sz of [-1, 1]) {
      viga([2,-5.3,sz*4.3], [2,-6.2,sz*6.9], 0.45, ESCURO_AV); // braco
      viga([5.5,-7.9,sz*1.3], [2,-6.5,sz*6.8], 0.2, ESCURO_AV); // tirante
      viga([2,-4.6,sz*5.2], [2,-6.0,sz*6.9], 0.18, ESCURO_AV);
    }
    // Carga do Estado sob a popa da gondola (parte 1: some sem
    // carga), caixa ocre com tampa, cintas e cantos de latao.
    caixa(4.5,-9.4,0, 3.4,1.7,2.4, OCRE_AV, 1);
    caixa(4.5,-8.48,0, 3.55,0.22,2.55, MADEIRA_AV, 1); // tampa
    caixa(3.6,-9.4,0, 0.4,1.78,2.5, ESCURO_AV, 1);
    caixa(5.4,-9.4,0, 0.4,1.78,2.5, ESCURO_AV, 1);
    caixa(4.5,-9.4,0, 3.5,0.34,2.5, ESCURO_AV, 1); // cinta horizontal
    for (const sx of [2.95,6.05]) for (const sz of [-1.05,1.05])
      caixa(sx,-10.05,sz, 0.34,0.5,0.34, LATAO_AV, 1);
    viga([6.2,-9.7,0], [4.8,-8.55,0], 0.18, ESCURO_AV, 1); // gancho
    // Nacelas e helices por ultimo (disco translucido fecha o draw).
    const nacelaLoft = (cx, cy, cz) => {
      const aneisN = [[1.9,0.16],[1.2,0.52],[0.2,0.62],[-0.9,0.5],[-1.55,0.24]];
      const seg = 10;
      const ponto = (s, a) => {
        const ca = Math.cos(a), sa = Math.sin(a);
        return { p: [cx+s[0], cy+sa*s[1], cz+ca*s[1]],
          n: norm3([-0.25, sa, ca]),
          cor: sa < -0.3 ? MADEIRA_AV : VERDE_AV };
      };
      for (let i = 0; i < aneisN.length - 1; i++)
        for (let k = 0; k < seg; k++) {
          const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
          const q = [ponto(aneisN[i], a0), ponto(aneisN[i], a1),
                     ponto(aneisN[i + 1], a1), ponto(aneisN[i + 1], a0)];
          faceN(q.map(o => o.p), q.map(o => o.cor), q.map(o => o.n), 12);
        }
    };
    nacelaLoft(2, -6.2, 7.2); helice([0.3,-6.2,7.2], 2, 5);
    nacelaLoft(2, -6.2, -7.2); helice([0.3,-6.2,-7.2], 3, 6);
    viga([-22,-4.4,0], [-24,-5.7,0], 0.35, ESCURO_AV); // suporte cauda
    nacelaLoft(-24.2, -5.8, 0); helice([-25.9,-5.8,0], 4, 7);
  });
  // Plataformas de pouso dos portos-porta (conserto 23/12): deck
  // octogonal em terra firme com anel de latao, mastro de amarracao
  // com bandeira verde e caixas do Estado ao lado. Coordenadas de
  // mundo assadas apos o ajustarPortosTerra (initGL roda depois);
  // 1 draw extra so, ~150 tri/porto, some longe e no recorte pleno.
  const malhaPortos = mapaLeve ? malhaAvatar(() => {}) : malhaAvatar((face, caixa) => {
    for (const p of PORTOS) {
      const gy = groundHeight(p.wx, p.wz), topo = gy + 0.9, fundo = gy - 1.6;
      const R = 8.5, pt = (r, k, y) => {
        const t = k / 8 * Math.PI * 2 + Math.PI / 8;
        return [p.wx + Math.cos(t) * r, y, p.wz + Math.sin(t) * r];
      };
      for (let k = 0; k < 8; k++) {
        face([[p.wx, topo, p.wz], pt(R, k + 1, topo), pt(R, k, topo)],
          [0.55,0.48,0.38]); // deck
        face([pt(R, k, topo), pt(R, k + 1, topo),
              pt(R, k + 1, fundo), pt(R, k, fundo)], MADEIRA_AV); // saia
        face([pt(6.2, k, topo + 0.06), pt(6.2, k + 1, topo + 0.06),
              pt(7.0, k + 1, topo + 0.06), pt(7.0, k, topo + 0.06)],
          LATAO_AV); // anel de pouso
      }
      for (const sx of [-4.2,4.2]) for (const sz of [-4.2,4.2])
        caixa(p.wx + sx, gy - 1.2, p.wz + sz, 0.7,4.4,0.7, ESCURO_AV);
      caixa(p.wx + 6.0, gy + 4.5, p.wz + 6.0, 0.5,9,0.5, ESCURO_AV); // mastro
      caixa(p.wx + 6.0, gy + 8.2, p.wz + 6.0, 3.4,0.35,0.35, MADEIRA_AV);
      caixa(p.wx + 7.2, gy + 7.6, p.wz + 6.0, 2.2,1.1,0.12, VERDE_AV); // bandeira
      caixa(p.wx - 6.0, gy + 1.6, p.wz + 5.0, 2.6,1.8,2.6, OCRE_AV); // caixas
      caixa(p.wx - 6.0, gy + 3.1, p.wz + 5.0, 1.9,1.2,1.9, MADEIRA_AV);
    }
  });
  // FRONTEIRAS das cidades na vista geral 3D (26/12/2026, "ative
  // fronteiras"): faixa sobre o terreno nos dois raios do campo
  // entravel — anel interno 10 km (1:1 cheio) e externo 34 km
  // (limite andavel/gate), com marcos radiais cruzando o externo.
  // Kuralis construida: faixa SOLIDA dourada; demais reservadas:
  // faixa TRACEJADA creme (segmento sim, segmento nao). Mesma
  // leitura do minimapa/mapa grande. Coordenadas de mundo assadas
  // (initGL depois do generateWorld/ajustarPortosTerra), 1 draw,
  // ~2,4k tri no total; some no recorte pleno (a pe nao e mapa).
  const malhaFronteiras = mapaLeve ? malhaAvatar(() => {}) : malhaAvatar(face => {
    const cidades = [...PORTOS.map(p => ({ ...p, construido: false })),
      { nome: 'Kuralis', wx: ANCORA_RECORTE.wx, wz: ANCORA_RECORTE.wz,
        construido: true },
      { nome: 'Centralis', wx: REF_SITES[2].wx, wz: REF_SITES[2].wz,
        construido: false }];
    const DOURADO = [1.0, 0.82, 0.42], CREME = [0.95, 0.90, 0.77];
    const SEG = 96; // segmentos por anel (3,75 graus: curva lisa)
    const ponto = (c, raio, k) => {
      const a = k / SEG * Math.PI * 2;
      const wx = c.wx + Math.cos(a) * raio, wz = c.wz + Math.sin(a) * raio;
      return [wx, groundHeight(wx, wz) + 0.35, wz]; // 350 m sobre o chao
    };
    const faixa = (c, raio, largura, cor) => {
      for (let k = 0; k < SEG; k++) {
        if (!c.construido && k % 3 === 2) continue; // tracejado
        // Anel nao boia no mar (print vista geral): segmento com
        // centro submerso some; fronteira le na terra da cidade.
        const am = (k + 0.5) / SEG * Math.PI * 2;
        if (sampleTMap(c.wx + Math.cos(am) * raio,
            c.wz + Math.sin(am) * raio).alt < 2) continue;
        face([ponto(c, raio - largura / 2, k),
              ponto(c, raio - largura / 2, k + 1),
              ponto(c, raio + largura / 2, k + 1),
              ponto(c, raio + largura / 2, k)], cor, 8);
      }
    };
    for (const c of cidades) {
      const cor = c.construido ? DOURADO : CREME;
      faixa(c, RECORTE.raioZeroKm, 1.7, cor);  // fronteira externa
      faixa(c, RECORTE.raioCheioKm, 1.1, cor); // fronteira do 1:1 cheio
      for (let k = 0; k < 12; k++) { // marcos radiais de 30 em 30 graus
        const a = k / 12 * Math.PI * 2;
        if (sampleTMap(c.wx + Math.cos(a) * RECORTE.raioZeroKm,
            c.wz + Math.sin(a) * RECORTE.raioZeroKm).alt < 2) continue;
        const dir = [Math.cos(a), Math.sin(a)], perp = [-dir[1], dir[0]];
        const canto = (r, lado) => {
          const wx = c.wx + dir[0] * r + perp[0] * lado;
          const wz = c.wz + dir[1] * r + perp[1] * lado;
          return [wx, groundHeight(wx, wz) + 0.4, wz];
        };
        face([canto(RECORTE.raioZeroKm - 2.4, -0.45),
              canto(RECORTE.raioZeroKm - 2.4, 0.45),
              canto(RECORTE.raioZeroKm + 2.4, 0.45),
              canto(RECORTE.raioZeroKm + 2.4, -0.45)], cor, 8);
      }
    }
  });
  function desenharFronteiras(mvp, gGrade, tinta) {
    if (S.recorte && S.recorte.t > 0.85) return; // recorte pleno: a pe
    desenharAvatar(malhaFronteiras, mvp, [0, 0, 0], Math.PI / 2, 1, 0, 0, 0,
      gGrade, tinta);
  }
  const malhaPersonagem = malhaAvatar((face, caixa) => {
    // Personagem 1:1 (~1,75 m), frente +x, carga empilhada nas costas
    // (-x) como parte 1: some sem carga. Geometria simples Besiege.
    const PELE = [0.72,0.50,0.36], CALCA = [0.30,0.26,0.20];
    caixa(0,0.42,0.13, 0.20,0.84,0.17, CALCA); // perna D
    caixa(0,0.42,-0.13, 0.20,0.84,0.17, CALCA); // perna E
    caixa(0.04,0.05,0.13, 0.30,0.10,0.18, ESCURO_AV); // bota D
    caixa(0.04,0.05,-0.13, 0.30,0.10,0.18, ESCURO_AV); // bota E
    caixa(0,1.12,0, 0.34,0.62,0.52, VERDE_AV); // torso/jaqueta
    caixa(0,1.12,0.34, 0.20,0.58,0.16, VERDE_AV); // braco D
    caixa(0,1.12,-0.34, 0.20,0.58,0.16, VERDE_AV); // braco E
    caixa(0,1.58,0, 0.30,0.34,0.30, PELE); // cabeca
    caixa(0,1.79,0, 0.44,0.08,0.44, MADEIRA_AV); // chapeu
    caixa(0,1.86,0, 0.30,0.10,0.30, MADEIRA_AV);
    caixa(-0.34,1.02,0, 0.34,0.52,0.52, [0.72,0.60,0.34], 1); // fardo
    caixa(-0.36,1.48,0, 0.30,0.40,0.44, [0.80,0.68,0.40], 1); // fardo alto
    caixa(-0.34,1.02,0, 0.38,0.08,0.56, MADEIRA_AV, 1); // cinta
    caixa(-0.36,1.48,0, 0.34,0.07,0.48, MADEIRA_AV, 1);
  });
  function desenharAvatar(malha, mvp, pos, rumo, escala, inclinacao,
      arfagem, carga, gGrade, tinta, contato = 0, tempo = 0, giro = 0) {
    gl.useProgram(avatarProg);
    gl.uniformMatrix4fv(avatarU.mvp, false, mvp);
    gl.uniform3fv(avatarU.pos, pos);
    gl.uniform2f(avatarU.rumo, Math.sin(rumo), Math.cos(rumo));
    gl.uniform1f(avatarU.escala, escala);
    gl.uniform1f(avatarU.inclinacao, inclinacao);
    gl.uniform1f(avatarU.arfagem, arfagem);
    gl.uniform1f(avatarU.carga, carga > 0 ? 1 : 0);
    gl.uniform1f(avatarU.contato, contato);
    gl.uniform1f(avatarU.tempo, tempo);
    gl.uniform1f(avatarU.giro, giro);
    gl.uniform1f(avatarU.grade, gGrade);
    setTinta(avatarU, tinta);
    const comps = [3, 3, 3, 1];
    for (let a = 0; a < 4; a++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, malha.bufs[a]);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, comps[a], gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(a, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, malha.verts);
    gl.disableVertexAttribArray(3);
  }
  function desenharPortos(mvp, gGrade, tinta) {
    if (S.recorte && S.recorte.t > 0.85) return; // recorte pleno: a pe
    if (S.dist > 650) return; // longe demais p/ ler: zero custo
    // Malha ja em coordenadas de mundo: rumo PI/2 = identidade no gira.
    desenharAvatar(malhaPortos, mvp, [0, 0, 0], Math.PI / 2, 1, 0, 0, 0,
      gGrade, tinta);
  }
  function desenharDirigivel(mvp, gGrade, tinta, tempo, planos) {
    const a = S.avatar;
    if (S.recorte && S.recorte.t > 0.85) return; // recorte pleno: a pe
    // Escala fixa de mundo (redesenho 23/12): malha em metros reais do
    // Zeppelin NT (75 m) x 0,16 = 12 unidades de comprimento, Ø2,3,
    // altura total 2,8 — cabe dentro do anel de pouso do porto
    // (Ø12,4-14) sobre o deck Ø17, que assim representa um patio de
    // ~106 m (1 unidade = 6,25 m nesta ancora). Casas-símbolo seguem
    // exageradas de proposito (vila legivel); o dirigivel nao cresce
    // mais com a distancia da camera. Antes: clamp(dist*0.075,2.4,16)
    // dava 16,5 de comprimento e 10,3 de altura em Mandlav (dist 110).
    const escala = 0.16;
    // Centro sobe escala*10,46 (patins locais -10,46 m) + 0,18 p/
    // pousar no deck da plataforma (topo gy+0,9, altMin 60 m x
    // ALT_TO_Y = 0,72). Fisica/altitude intocadas.
    const y = (isFinite(a.chaoYF) ? a.chaoYF : groundHeight(a.wx, a.wz)) + a.altM * ALT_TO_Y +
      escala * 10.46 + 0.18 +
      Math.sin(tempo * 0.7) * 0.06 * (a.pousado ? 0.3 : 1);
    if (planos && !esferaVisivel(planos, a.wx, y, a.wz, escala * 40)) return;
    // Helices: marcha lenta pousado, giro cheio em cruzeiro. BLEND
    // so neste draw (disco translucido desenhado por ultimo na
    // malha; resto opaco com alfa 1).
    const giro = a.pousado ? 0.12
      : clamp(0.35 + Math.hypot(a.vx, a.vz) * 0.08, 0, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    desenharAvatar(malhaDirigivel, mvp, [a.wx, y, a.wz], a.rumo, escala,
      a.rolagem || 0,
      clamp(a.vAlt * 0.0022, -0.14, 0.14) + (a.arfagemCarga || 0),
      a.cargaKg, gGrade, tinta, 0, tempo, giro);
    gl.disable(gl.BLEND);
  }
  let baseCam = { fwd: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0] }; // p/ o raio do ceu procedural
  function mat4(aspect) {
    // Alvo na altura do terreno (suavizado no moveCamera; snap na vista):
    // olhar pra vila, nao pro nivel do mar. Far fixo 4000 (oceano +-4000).
    const alvoY = isFinite(S.targetY) ? S.targetY
      : (S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash)
        ? yCentroDirigivel(S.avatar)
        : alvoTerrenoY(S.centerX, S.centerZ, S.dist);
    const f = 1 / Math.tan(meiaFov(S.dist, aspect)), near = nearCamera(S.dist), far = 4000;
    const pitchEf = S.pitch + ((S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash)
      ? (S.pitchExtra || 0) : 0);
    const cp = Math.cos(pitchEf), sp = Math.sin(pitchEf), cy = Math.cos(S.yaw), sy = Math.sin(S.yaw);
    const cam = [S.centerX + S.dist * cp * sy, alvoY + S.dist * sp, S.centerZ + S.dist * cp * cy];
    // Colisao com o terreno/agua: piso amostrado ao redor com margem
    // proporcional a distancia; sobe na hora, desce suavizado (sem tremer).
    const pisoSeg = (S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash)
      ? pisoSegmentoCamera(cam[0], cam[2], S.centerX, S.centerZ, alvoY, S.dist)
      : -Infinity;
    const piso = Math.max(pisoSeg, pisoCamera(cam[0], cam[2], S.dist),
      pisoCasas(cam[0], cam[2]) + margemPiso(S.dist),
      pisoArvores(cam[0], cam[2]) + margemPiso(S.dist),
      isFinite(S.pisoVarredura) ? S.pisoVarredura : -Infinity);
    cam[1] = suavizarCamY(S.camY, cam[1], piso, S.dtFrame);
    S.camY = cam[1];
    S.camPos = cam;
    let fwd = [S.centerX - cam[0], alvoY - cam[1], S.centerZ - cam[2]];
    const fl = Math.hypot(...fwd); fwd = fwd.map(v => v / fl);
    let right = [-fwd[2], 0, fwd[0]];
    const rl = Math.hypot(...right) || 1; right = right.map(v => v / rl);
    const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    baseCam = { fwd, right, up };
    const view = [
      right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0,
      -(right[0] * cam[0] + right[1] * cam[1] + right[2] * cam[2]),
      -(up[0] * cam[0] + up[1] * cam[1] + up[2] * cam[2]),
      fwd[0] * cam[0] + fwd[1] * cam[1] + fwd[2] * cam[2], 1];
    const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0; for (let k = 0; k < 4; k++) s += proj[k * 4 + r] * view[c * 4 + k];
      out[c * 4 + r] = s;
    }
    return out;
  }
  canvas.onpointermove = e => {
    // So o dedo dono do arrasto gira a camera: movimento de outro dedo
    // (joystick, botao, pinca) que vaze pro canvas nao pode roubar o
    // lastX/lastY nem saltar a vista no meio do multitouch.
    if (!S.dragging || e.pointerId !== S.dragPointerId) return;
    const dYaw = -(e.clientX - S.lastX) * 0.005;
    let dPitch = (e.clientY - S.lastY) * 0.005;
    // Arrasto horizontal dominante nao vaza pitch: girar p/ se
    // reorientar mantem o horizonte nivelado (roll percebido 26/12).
    if (S.primeiraPessoa && Math.abs(e.clientX - S.lastX) > 3 * Math.abs(e.clientY - S.lastY))
      dPitch = 0;
    S.yaw += dYaw;
    if (S.primeiraPessoa) // arrastar p/ cima levanta o olhar
      S.pitchOlho = clamp(S.pitchOlho - dPitch, -0.65, 0.65);
    else S.pitch = clampPitch(S.pitch + dPitch);
    // Velocidade do arrasto p/ inércia ao soltar (moveCamera decai):
    // média móvel sobre o dt real do evento, teto 2,5 rad/s — flick
    // gira um pouco e para, sem girar a ilha inteira nem oscilar.
    const agora = performance.now();
    const dtEv = clamp((agora - S.ultimoArrasto) / 1000, 0.008, 0.1);
    S.ultimoArrasto = agora;
    S.velYaw = clamp(S.velYaw * 0.6 + (dYaw / dtEv) * 0.4, -2.5, 2.5);
    S.velPitch = clamp(S.velPitch * 0.6 + (dPitch / dtEv) * 0.4, -2.5, 2.5);
    S.lastX = e.clientX; S.lastY = e.clientY;
  };
  // passive:false explicito: sem ele o navegador pode tratar a roda
  // como passiva e o preventDefault nao segurar o zoom da pagina.
  canvas.addEventListener('wheel', e => { e.preventDefault(); S.distTarget = clampDist(S.distTarget * passoRoda(e.deltaY, e.deltaMode, e.ctrlKey)); }, { passive: false }); // multiplicativo: mesma sensacao perto do minimo
  S.ready = true; // a partir daqui comandos externos podem mexer em S.distTarget (antes: window.__cameraDist)
  const keyName = e => e.code && e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; S.keys[keyName(e)] = true; if (['arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) e.preventDefault(); });
  addEventListener('keyup', e => S.keys[keyName(e)] = false);
  // Sem isto, trocar de app/aba com tecla ou joystick ativos deixa o estado
  // preso (keyup/pointerup nunca chegam) e a câmera anda sozinha ao voltar.
  const clearKeys = () => { for (const k in S.keys) S.keys[k] = false; };
  addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearKeys(); });
  canvas.tabIndex = 0; canvas.focus();
  let lastT = 0;
  function moveCamera(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0); lastT = now;
    S.dtFrame = dt;
    // Inércia do arrasto: só sem dedo no canvas (pinça/arrasto mandam);
    // pitch que bate no clamp zera a velocidade dele, sem ficar empurrando.
    if (!S.dragging && S.pointers.size === 0 && (S.velYaw || S.velPitch)) {
      S.yaw += S.velYaw * dt;
      if (S.primeiraPessoa) {
        S.pitchOlho = clamp(S.pitchOlho - S.velPitch * dt, -0.65, 0.65);
      } else {
        const pNovo = clampPitch(S.pitch + S.velPitch * dt);
        if (pNovo === PITCH_MIN || pNovo === PITCH_MAX) S.velPitch = 0;
        S.pitch = pNovo;
      }
      S.velYaw = decairVelocidade(S.velYaw, dt);
      S.velPitch = decairVelocidade(S.velPitch, dt);
    }
    // Transicao de embarque: desliza yaw/pitch p/ atras do dirigivel;
    // dedo no canvas cancela na hora (orbita do jogador manda).
    if (S.camTrans) {
      if (S.dragging || S.pointers.size > 0) S.camTrans = null;
      else {
        const [y2, p2, pronto] = passoTransicaoCam(S.yaw, S.pitch,
          S.camTrans.yaw, S.camTrans.pitch, dt);
        S.yaw = y2; S.pitch = p2;
        if (pronto) S.camTrans = null;
      }
    }
    // Tecla T: a vila se constrói do terreno à pronta em ~10 s.
    if (S.ciclo) S.hora = (S.hora + dt / 10) % 24; // 24h em 240 s
    if (S.epocaAnim) {
      S.epoca = Math.min(1, S.epoca + dt / 10);
      if (S.epoca >= 1) { S.epocaAnim = false; hudMsg.textContent = 'Vila pronta — época 100% · ,/. volta no tempo'; }
    }
    // Velocidade nos dois regimes (frente 5): normal interpola mapa x
    // recorte via passoCentroRecorteKm (rua anda em m/s, nao km/s);
    // Flash (tecla F/botao) rampa a carga correndo e a velocidade sobe
    // em log ate a do mapa x5 — atravessa o recorte e cai no regime
    // grande sem parede. Joystick mantem o x2,2 conhecido do Moto G52
    // no regime normal e amortece p/ x1,15 no Flash pleno (senao o
    // godmode no toque viraria teleporte ilegivel).
    const movendo = !!(S.keys['w'] || S.keys['s'] || S.keys['a'] ||
      S.keys['d'] || S.keys['arrowup'] || S.keys['arrowdown'] ||
      S.keys['arrowleft'] || S.keys['arrowright'] ||
      (S.joy && Math.hypot(S.joy.x, S.joy.y) > 0.05));
    S.flashCarga = avancarCargaFlash(S.flashCarga, S.flash && movendo, dt);
    const passo = velocidadeEfetivaKmS(S.dist, S.keys['shift'],
      S.flashCarga, S.recorte) * dt;
    const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
    const rx = Math.cos(S.yaw), rz = -Math.sin(S.yaw);
    let dx = 0, dz = 0;
    if (S.keys['w'] || S.keys['arrowup']) { dx += fx * passo; dz += fz * passo; }
    if (S.keys['s'] || S.keys['arrowdown']) { dx -= fx * passo; dz -= fz * passo; }
    if (S.keys['a'] || S.keys['arrowleft']) { dx -= rx * passo; dz -= rz * passo; }
    if (S.keys['d'] || S.keys['arrowright']) { dx += rx * passo; dz += rz * passo; }
    if (S.joy) {
      const multJoy = mix(2.2, 1.15, S.flashCarga);
      dx += (fx * -S.joy.y + rx * S.joy.x) * passo * multJoy;
      dz += (fz * -S.joy.y + rz * S.joy.x) * passo * multJoy;
    }
    // Avatar a pe: recorte pleno troca o regime sozinho (desceu em
    // Kuralis = personagem; subiu/saiu = dirigivel de volta no centro).
    // Passo em m/s convertido p/ km do centro; colisao fina do centro
    // (frente 5) continua valendo nos substeps abaixo.
    if (S.avatar.ativo && !S.flash) {
      const tRec = S.recorte ? S.recorte.t : 0;
      if (tRec > 0.85 && S.avatar.modo !== 'pe') {
        S.avatar.modo = 'pe';
        hudMsg.textContent = 'Avatar a pé em Kuralis — carga pesa na subida · G sai';
      } else if (tRec < 0.5 && S.avatar.modo === 'pe') {
        S.avatar.modo = 'dirigivel';
        S.avatar.wx = S.centerX; S.avatar.wz = S.centerZ;
        S.camTrans = { yaw: S.yaw + diferencaAngular(S.avatar.rumo + Math.PI, S.yaw),
          pitch: 0.34 };
        S.avatar.altM = Math.max(S.avatar.altM, 180); S.avatar.pousado = false;
        hudMsg.textContent = 'De volta ao dirigível';
      }
    }
    if (S.avatar.ativo && S.avatar.modo === 'pe' && !S.flash) {
      let ix = 0, iz = 0;
      if (S.keys['w'] || S.keys['arrowup']) { ix += fx; iz += fz; }
      if (S.keys['s'] || S.keys['arrowdown']) { ix -= fx; iz -= fz; }
      if (S.keys['a'] || S.keys['arrowleft']) { ix -= rx; iz -= rz; }
      if (S.keys['d'] || S.keys['arrowright']) { ix += rx; iz += rz; }
      if (S.joy) { ix += fx * -S.joy.y + rx * S.joy.x; iz += fz * -S.joy.y + rz * S.joy.x; }
      const mag = Math.hypot(ix, iz);
      const grad = gradienteChao(S.centerX, S.centerZ); // Y/km -> dy/dx = /12
      passoPe(S.avatar, { x: ix, z: iz, rapido: !!S.keys['shift'],
        inclinacaoX: grad[0] / 12, inclinacaoZ: grad[1] / 12 }, dt);
      if (mag > 0.01) {
        const ux = ix / mag, uz = iz / mag;
        const incFrente = (grad[0] * ux + grad[1] * uz) / 12;
        const incLateral = (grad[0] * -uz + grad[1] * ux) / 12;
        const eq = equilibrioPe(S.avatar.cargaKg, incFrente, incLateral,
          true, now / 1000);
        S.avatar.peInclinacao = eq.inclinacao;
        S.avatar.peArfagem = eq.arfagem;
        dx = S.avatar.peVx * dt / 1000; dz = S.avatar.peVz * dt / 1000;
      } else {
        dx = S.avatar.peVx * dt / 1000; dz = S.avatar.peVz * dt / 1000;
        const eq = equilibrioPe(S.avatar.cargaKg, 0,
          (grad[0] * -Math.cos(S.avatar.peRumo) +
           grad[1] * Math.sin(S.avatar.peRumo)) / 12, false, now / 1000);
        S.avatar.peInclinacao = eq.inclinacao;
        S.avatar.peArfagem = eq.arfagem;
      }
      const local = mundoParaLocal(S.centerX, S.centerZ);
      S.avatar.peX = local.x; S.avatar.peZ = local.z;
    }
    // Avatar dirigivel: WASD/joystick viram comando de voo (nao move o
    // centro direto); a fisica com deriva move o avatar e o centro da
    // camera segue. Flash ligado devolve a camera livre (godmode) sem
    // mover o dirigivel estacionado. Q/botao subir decola e sobe,
    // E/botao descer desce e pousa perto de porto; zoom fica na
    // pinca/roda enquanto o avatar manda.
    if (S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash) {
      let ix = 0, iz = 0;
      if (S.keys['w'] || S.keys['arrowup']) { ix += fx; iz += fz; }
      if (S.keys['s'] || S.keys['arrowdown']) { ix -= fx; iz -= fz; }
      if (S.keys['a'] || S.keys['arrowleft']) { ix -= rx; iz -= rz; }
      if (S.keys['d'] || S.keys['arrowright']) { ix += rx; iz += rz; }
      if (S.joy) { ix += fx * -S.joy.y + rx * S.joy.x; iz += fz * -S.joy.y + rz * S.joy.x; }
      const estavaPousado = S.avatar.pousado;
      passoDirigivel(S.avatar, { x: ix, z: iz, rapido: !!S.keys['shift'],
        compensar: clamp(ix * rx + iz * rz, -1, 1),
        subir: (S.keys['q'] || S.joyUp) ? 1 : 0,
        descer: (S.keys['e'] || S.joyDown) ? 1 : 0 }, dt);
      if (S.avatar.pousado && !estavaPousado)
        hudMsg.textContent = 'Pousado em ' + PORTOS[S.avatar.portoPerto].nome +
          ' · botão caixa (ou Enter) pega ou entrega a carga';
      else if (!S.avatar.pousado && estavaPousado)
        hudMsg.textContent = 'Decolou — joystick/WASD voa, ↑ sobe, ' +
          '↓ desce e pousa devagar perto do porto';
      // D4-3: antecipacao alvo+velocidade*0,25 s, chao filtrado e
      // pitch de subida; seguir atras do nariz com trava anti-circulo.
      chaoFiltradoDirigivel(S.avatar, dt);
      S.pitchExtra = pitchExtraSubida(S.avatar.vAlt);
      if (deveSeguirDirigivel({ ativo: true, modo: 'dirigivel', flash: S.flash,
          camTrans: S.camTrans,
          joyX: lateralDirigivel(S.keys, S.joy),
          ponteiros: S.pointers.size,
          segDesdeToque: (now - S.ultimoArrasto) / 1000 }))
        S.yaw = passoSeguirCam(S.yaw, S.avatar.rumo, dt);
      S.centerX = S.avatar.wx + S.avatar.vx * 0.25;
      S.centerZ = S.avatar.wz + S.avatar.vz * 0.25;
      dx = 0; dz = 0; // centro ja seguiu o avatar; substeps nao andam
    }
    // Deslocamento em substeps (varredura): velocidade proporcional não
    // é desculpa pra colisão furada — cada substep testa a inclinação
    // de 70° (com deslize pela encosta) e amostra o piso da câmera no
    // caminho, então nem Shift atravessa serra/casa entre frames.
    S.pisoVarredura = -Infinity;
    const nPassos = passosVarredura(Math.hypot(dx, dz), S.dist);
    const offX = S.dist * Math.cos(S.pitch) * Math.sin(S.yaw);
    const offZ = S.dist * Math.cos(S.pitch) * Math.cos(S.yaw);
    // Godmode voando (carga alta) nao e barrado pela inclinacao de 70
    // graus nem pela parede da casa — e o Flash atravessando; o piso da
    // camera (mat4/mvpRecorte) continua impedindo enterrar. Regime
    // normal preserva os dois bloqueios, com deslize por eixo.
    const voandoFlash = S.flashCarga > 0.25;
    const colideCentro = S.recorte && S.recorte.t > 0.5 && !voandoFlash;
    for (let i = 0; i < nPassos && (dx || dz); i++) {
      let sx = dx / nPassos, sz = dz / nPassos;
      if (!voandoFlash &&
          bloqueiaSubida(S.centerX + sx, S.centerZ + sz, sx, sz, S.dist, S.pitch)) {
        if (!bloqueiaSubida(S.centerX + sx, S.centerZ, sx, 0, S.dist, S.pitch)) sz = 0;
        else if (!bloqueiaSubida(S.centerX, S.centerZ + sz, 0, sz, S.dist, S.pitch)) sx = 0;
        else continue; // parede de frente: este substep não anda
      }
      if (colideCentro) { // frente 5: centro nao atravessa casa/prop 1:1
        const cur = mundoParaLocal(S.centerX, S.centerZ);
        // Ja nasceu dentro (desceu sobre a casa): sair e livre, sem travar.
        if (!centroBloqueadoLocal(cur.x, cur.z) &&
            centroBloqueadoLocal(cur.x + sx * 1000, cur.z + sz * 1000)) {
          if (!centroBloqueadoLocal(cur.x + sx * 1000, cur.z)) sz = 0;
          else if (!centroBloqueadoLocal(cur.x, cur.z + sz * 1000)) sx = 0;
          else continue; // parede de frente: este substep não anda
        }
      }
      S.centerX = clamp(S.centerX + sx, -520, 520);
      S.centerZ = clamp(S.centerZ + sz, -520, 520);
      const camX = S.centerX + offX, camZ = S.centerZ + offZ;
      S.pisoVarredura = Math.max(S.pisoVarredura,
        pisoCamera(camX, camZ, S.dist),
        pisoCasas(camX, camZ) + margemPiso(S.dist),
        pisoArvores(camX, camZ) + margemPiso(S.dist));
    }
    // Zoom E/Q e botoes subir/descer multiplicativo (exp): descer de 170
    // a 12 leva ~2,2 s, subir de 12 a 1400 ~4 s, sem disparar perto.
    // Flash acelera so a SUBIDA (acelerar/subir fecha o recorte e volta
    // ao mapa-mundo); descer continua devagar mesmo no Flash — pouso
    // devagar e o que abre o recorte 1:1. Correndo de Flash dentro da
    // troca, a altitude sobe sozinha (distAlvoFlash), salvo se o jogador
    // esta comandando descer.
    const taxaDescer = 1.2 * (S.keys['shift'] ? 2 : 1);
    const taxaSubir = taxaDescer * (S.flash ? 2.2 : 1);
    const avatarVoa = S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash;
    // Dirigivel largado (G/Flash no meio da descida): chao filtrado
    // continua assentando, senao ele fica flutuando sobre o relevo.
    if (!avatarVoa && S.avatar.modo === 'dirigivel') chaoFiltradoDirigivel(S.avatar, dt);
    // Botao/tecla de SUBIR afasta/sobe e o de DESCER aproxima/desce,
    // igual ao dirigivel (Q/↑ sobe, E/↓ desce): antes o par estava
    // trocado so na camera livre e o ↑ descia pra rua.
    if (!avatarVoa && (S.keys['e'] || S.joyDown)) S.distTarget = clampDist(S.distTarget * Math.exp(-dt * taxaDescer));
    if (!avatarVoa && (S.keys['q'] || S.joyUp)) S.distTarget = clampDist(S.distTarget * Math.exp(dt * taxaSubir));
    if (S.flash && movendo && !(S.keys['e'] || S.joyDown))
      S.distTarget = distAlvoFlash(S.distTarget, S.flashCarga, dt,
        S.recorte ? S.recorte.t : 0);
    // 1a pessoa nao sai do recorte pleno por zoom (roda/pinca/Q): sair
    // da transicao devolvia o terreno do mapa inclinado/turquesa por
    // cima da rua (print 26/12, recorte 80%). P volta p/ 3a e libera.
    if (S.primeiraPessoa) S.distTarget = Math.min(S.distTarget, 14);
    if (modoIlhaPequena) { // centro/dist presos na folha: continente nao volta no zoom
      S.distTarget = Math.min(S.distTarget, 90);
      S.centerX = clamp(S.centerX, ANCORA_RECORTE.wx - 0.85, ANCORA_RECORTE.wx + 0.85);
      S.centerZ = clamp(S.centerZ, ANCORA_RECORTE.wz - 0.85, ANCORA_RECORTE.wz + 0.85);
      if (S.avatar.ativo && S.avatar.modo === 'dirigivel') S.avatar.modo = 'pe';
    }
    S.dist = clampDist(S.dist + (S.distTarget - S.dist) * Math.min(1, dt * 6));
    // Alvo segue o terreno: media de bordas + suavizacao temporal (o
    // bilinear de texel 1,95 km tremeria cru ao andar na rua); snap no
    // 1o frame e ao trocar de vista.
    // Pilotando, o alvo e o CENTRO do dirigivel (lookAt nele em
    // qualquer orbita/zoom/altitude); fora dele, terreno como sempre.
    const chao = (S.avatar.ativo && S.avatar.modo === 'dirigivel' && !S.flash)
      ? yCentroDirigivel(S.avatar)
      : alvoTerrenoY(S.centerX, S.centerZ, S.dist);
    S.targetY = isFinite(S.targetY)
      ? S.targetY + (chao - S.targetY) * Math.min(1, dt * 8) : chao;
  }

  // Bloom novo (auditoria Gemini C1-7): bright-pass com limiar
  // (smoothstep 0,82-1,40 — preserva janela ambar ~1,06 e disco
  // solar 1,35, sombra fica seca) + blur reduzido, no lugar dos 33
  // taps full-res sem limiar que lavavam o meio-tom. Medio: blur
  // separavel 5-tap a 1/4 res (~12x menos banda). Alto: Dual-Kawase
  // 1/2->1/4->1/8->1/4->1/2 aditivo, halo sem anel. Baixo intocado
  // (pos=false, zero FBO).
  const QUAD_VS = `#version 300 es
  layout(location=0) in vec2 p; out vec2 uv;
  void main(){ uv=p*0.5+0.5; gl_Position=vec4(p,0.0,1.0); }`;
  const brightProg = prog(QUAD_VS, `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D tex; out vec4 o;
  void main(){
    vec3 c = texture(tex, uv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    o = vec4(c * smoothstep(0.95, 1.65, lum), 1.0);
  }`);
  const blurProg = prog(QUAD_VS, `#version 300 es
  precision highp float; in vec2 uv;
  uniform sampler2D tex; uniform vec2 uDir; out vec4 o;
  void main(){
    vec3 c = texture(tex, uv).rgb * 0.375;
    c += (texture(tex, uv + uDir).rgb +
          texture(tex, uv - uDir).rgb) * 0.25;
    c += (texture(tex, uv + uDir * 2.0).rgb +
          texture(tex, uv - uDir * 2.0).rgb) * 0.0625;
    o = vec4(c, 1.0);
  }`);
  const kawaseProg = prog(QUAD_VS, `#version 300 es
  precision highp float; in vec2 uv;
  uniform sampler2D tex; uniform vec2 uTexel;
  uniform float uModo; uniform float uBright; out vec4 o;
  vec3 amostra(vec2 p){
    vec3 c = texture(tex, p).rgb;
    if (uBright > 0.5) {
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c *= smoothstep(0.95, 1.65, lum);
    }
    return c;
  }
  void main(){
    vec3 c;
    if (uModo < 0.5) { // down: 4 taps diagonais
      c = (amostra(uv + uTexel * vec2(0.5, 0.5)) +
           amostra(uv + uTexel * vec2(-0.5, 0.5)) +
           amostra(uv + uTexel * vec2(0.5, -0.5)) +
           amostra(uv + uTexel * vec2(-0.5, -0.5))) * 0.25;
    } else { // up: 8 taps (cruz 2x + diagonais 1x) / 12
      c = (amostra(uv + uTexel * vec2(-1.0, 0.0)) +
           amostra(uv + uTexel * vec2(1.0, 0.0)) +
           amostra(uv + uTexel * vec2(0.0, -1.0)) +
           amostra(uv + uTexel * vec2(0.0, 1.0))) * 2.0
        + amostra(uv + uTexel * vec2(-0.5, -0.5))
        + amostra(uv + uTexel * vec2(0.5, -0.5))
        + amostra(uv + uTexel * vec2(-0.5, 0.5))
        + amostra(uv + uTexel * vec2(0.5, 0.5));
      c /= 12.0;
    }
    o = vec4(c, 1.0);
  }`);
  const postProg = prog(QUAD_VS, `#version 300 es
  precision highp float; in vec2 uv;
  uniform sampler2D tex; uniform sampler2D bloomTex;
  uniform float uBloomForca; out vec4 o;
  ${GLSL_GRADE}
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
  void main(){
    vec3 c = texture(tex, uv).rgb +
      texture(bloomTex, uv).rgb * uBloomForca;
    vec2 q = uv - 0.5;
    float vig = 1.0 - dot(q, q) * 0.42;
    c *= vig;
    float dither = ign(gl_FragCoord.xy) + ign(gl_FragCoord.xy + 37.0) - 1.0;
    o = vec4(grade(c) + dither / 255.0, 1.0);
  }`);
  const brightU = { tex: gl.getUniformLocation(brightProg, 'tex') };
  const blurU = { tex: gl.getUniformLocation(blurProg, 'tex'),
    dir: gl.getUniformLocation(blurProg, 'uDir') };
  const kawaseU = { tex: gl.getUniformLocation(kawaseProg, 'tex'),
    texel: gl.getUniformLocation(kawaseProg, 'uTexel'),
    modo: gl.getUniformLocation(kawaseProg, 'uModo'),
    bright: gl.getUniformLocation(kawaseProg, 'uBright') };
  const postU = { tex: gl.getUniformLocation(postProg, 'tex'),
    bloomTex: gl.getUniformLocation(postProg, 'bloomTex'),
    bloomForca: gl.getUniformLocation(postProg, 'uBloomForca') };
  let bloomAlvos = [], bloomChave = '';
  function ensureBloom(w, h) {
    const alto = QORDEM[S.qualidade] > 1;
    const chave = w + 'x' + h + (alto ? 'A' : 'M') + (fboHdr ? 'H' : 'L');
    if (bloomChave === chave) return bloomAlvos.length > 0;
    for (const a of bloomAlvos) {
      gl.deleteFramebuffer(a.fbo); gl.deleteTexture(a.tex);
    }
    bloomAlvos = []; bloomChave = chave;
    const escalas = alto ? [2, 4, 8] : [4, 4]; // Medio: ping-pong 1/4
    for (const esc of escalas) {
      const aw = Math.max(1, Math.floor(w / esc));
      const ah = Math.max(1, Math.floor(h / esc));
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (fboHdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, aw, ah,
        0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, aw, ah, 0,
        gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fboAlvo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboAlvo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !==
          gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        for (const a of bloomAlvos) {
          gl.deleteFramebuffer(a.fbo); gl.deleteTexture(a.tex);
        }
        gl.deleteFramebuffer(fboAlvo); gl.deleteTexture(tex);
        bloomAlvos = []; return false; // sem bloom, composicao seca
      }
      bloomAlvos.push({ fbo: fboAlvo, tex, w: aw, h: ah });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return true;
  }
  function desenharBloom() {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    const fonte = tex => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    };
    const ok = ensureBloom(canvas.width, canvas.height);
    let bloomTexFinal = fboTex, forca = 0;
    if (ok && QORDEM[S.qualidade] > 1) { // Alto: Dual-Kawase 3 niveis
      gl.useProgram(kawaseProg); gl.uniform1i(kawaseU.tex, 0);
      let entrada = fboTex, ew = canvas.width, eh = canvas.height;
      bloomAlvos.forEach((alvo, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, alvo.fbo);
        gl.viewport(0, 0, alvo.w, alvo.h);
        fonte(entrada);
        gl.uniform2f(kawaseU.texel, 1 / ew, 1 / eh);
        gl.uniform1f(kawaseU.modo, 0);
        gl.uniform1f(kawaseU.bright, i === 0 ? 1 : 0);
        quad();
        entrada = alvo.tex; ew = alvo.w; eh = alvo.h;
      });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // up aditivo
      gl.uniform1f(kawaseU.modo, 1); gl.uniform1f(kawaseU.bright, 0);
      for (let i = bloomAlvos.length - 2; i >= 0; i--) {
        const alvo = bloomAlvos[i], menor = bloomAlvos[i + 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, alvo.fbo);
        gl.viewport(0, 0, alvo.w, alvo.h);
        fonte(menor.tex);
        gl.uniform2f(kawaseU.texel, 1 / menor.w, 1 / menor.h);
        quad();
      }
      gl.disable(gl.BLEND);
      bloomTexFinal = bloomAlvos[0].tex; forca = 0.22;
    } else if (ok) { // Medio: bright + blur separavel a 1/4
      const [a, b] = bloomAlvos;
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo);
      gl.viewport(0, 0, a.w, a.h);
      gl.useProgram(brightProg); gl.uniform1i(brightU.tex, 0);
      fonte(fboTex); quad();
      gl.useProgram(blurProg); gl.uniform1i(blurU.tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo);
      fonte(a.tex); gl.uniform2f(blurU.dir, 1 / a.w, 0); quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.fbo);
      fonte(b.tex); gl.uniform2f(blurU.dir, 0, 1 / a.h); quad();
      bloomTexFinal = a.tex; forca = 0.20;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(postProg);
    fonte(fboTex); gl.uniform1i(postU.tex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomTexFinal);
    gl.uniform1i(postU.bloomTex, 1);
    gl.uniform1f(postU.bloomForca, forca);
    quad();
  }
  let fbo = null, fboTex = null, fboDepth = null, fboW = 0, fboH = 0, fboOk = false, fboHdr = false;
  // D4-7 (Claude): MSAA no Medio/Alto. A cena desenha num FBO
  // multisample (cor+depth renderbuffer) e resolve por blit p/ a
  // textura do pos antes do bloom — antialias do canvas nao vale
  // aqui porque o pos le textura, nao o framebuffer padrao.
  // Baixo (pos:false) nem entra: G52 nao paga MSAA.
  let fboMsaa = null, msaaCor = null, msaaDepth = null, fboSamples = 0;
  const fboCena = () => fboMsaa || fbo;
  function ensureFbo(w, h, samples) {
    const quer = Math.min(samples || 0, gl.getParameter(gl.MAX_SAMPLES) || 0);
    if (fbo && fboW === w && fboH === h && fboSamples === quer) return fboOk; // GPU recusou: nao fingir ok nos quadros seguintes
    if (fbo) gl.deleteFramebuffer(fbo);
    if (fboTex) gl.deleteTexture(fboTex);
    if (fboDepth) gl.deleteRenderbuffer(fboDepth);
    if (fboMsaa) gl.deleteFramebuffer(fboMsaa);
    if (msaaCor) gl.deleteRenderbuffer(msaaCor);
    if (msaaDepth) gl.deleteRenderbuffer(msaaDepth);
    fboMsaa = msaaCor = msaaDepth = null; fboSamples = quer;
    fboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fboTex);
    const hdr = gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear');
    fboHdr = !!hdr;
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    fboDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fboDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fboDepth);
    let ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (ok && quer > 1) {
      msaaCor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msaaCor);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, quer, hdr ? gl.RGBA16F : gl.RGBA8, w, h);
      msaaDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msaaDepth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, quer, gl.DEPTH_COMPONENT24, w, h);
      fboMsaa = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fboMsaa);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msaaCor);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msaaDepth);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        // GPU sem MSAA neste formato (ex.: RGBA16F 4x recusado):
        // cena direto na textura, sem fingir. fboSamples GUARDA o
        // pedido (quer) como chave de cache da recusa — zerar aqui
        // fazia o guarda fboSamples===quer falhar no frame seguinte
        // e recriar TODOS os FBOs todo frame: imagem aparecia, FPS
        // desabava e o juiz rebaixava ate o Baixo (26/12/2026).
        gl.deleteFramebuffer(fboMsaa); gl.deleteRenderbuffer(msaaCor);
        gl.deleteRenderbuffer(msaaDepth);
        fboMsaa = msaaCor = msaaDepth = null;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    fboW = w; fboH = h;
    return (fboOk = ok);
  }
  function resolverMsaa() {
    if (!fboMsaa) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboMsaa);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
    gl.blitFramebuffer(0, 0, fboW, fboH, 0, 0, fboW, fboH,
      gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // Frustum culling por esfera (planos do MVP): celula de arvore, pluma,
  // nuvem, passaro, vila e dirigivel fora da vista nem viram draw call —
  // antes toda celula com fracao LOD>0 desenhava (em Mandlav a dist 110
  // eram 48 celulas e 10.249 instancias, 75% atras/fora da tela retrato).
  // Esfera conservadora: so pula o que esta 100% fora, imagem identica.
  const planosReuso = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
  function planosFrustum(m) {
    // Mesmos 6 planos de sempre, escritos no array reusado: zero
    // alocacao por frame (o consumidor le dentro do proprio frame).
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        // Linha 3 do MVP column-major e m[3+4j] (nao m[12+j], que e a
        // coluna de translacao — erro meu na 1a versao reusada, cullava
        // esfera na frente da camera; test_lod guarda agora).
        planosReuso[i * 2][j] = m[3 + 4 * j] + m[i + 4 * j];
        planosReuso[i * 2 + 1][j] = m[3 + 4 * j] - m[i + 4 * j];
      }
    }
    for (const p of planosReuso) {
      const l = Math.hypot(p[0], p[1], p[2]) || 1;
      p[0] /= l; p[1] /= l; p[2] /= l; p[3] /= l;
    }
    return planosReuso;
  }
  function esferaVisivel(planos, x, y, z, r) {
    for (const p of planos)
      if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false;
    return true;
  }
  let tintaCache = null; // hora pausada + tom estavel = mesma tinta
  function frame(now) {
    requestAnimationFrame(frame);
    // Mapa tela cheia (celular): pausa de verdade — sem moveCamera
    // (relogio do dia + fisica do avatar moram la), sem render (o
    // ultimo quadro fica atras do fundo escuro) e sem julgar FPS.
    if (S.pausadoMapa) {
      if (typeof TalaroaMinimapa !== 'undefined') TalaroaMinimapa.tick(now);
      return;
    }
    S.recorte = estadoTransicaoRecorte(S.dist, S.centerX, S.centerZ); // frente 1: t/veu do frame
    atualizarStreamingRecorte(); // frente 2: 3x3 amortizado (antes do HUD ler as células)
    updateFps(now);
    moveCamera(now);
    atualizarSomAdaptativo(now);
    atualizarInstrumentos();
    if (typeof TalaroaGameHUD !== 'undefined') TalaroaGameHUD.tick(S.centerX, S.centerZ, now);
    if (typeof TalaroaMinimapa !== 'undefined') TalaroaMinimapa.tick(now);
    const qual = QUAL[S.qualidade]; // 1 lookup/frame, nao ~20
    // Teto de pixels: Alto dpr 2 num monitor 1080p renderizava 4K
    // com MSAA HDR+bloom+75k arvores = 1 FPS no print do autor.
    const dprTeto = Math.sqrt(2073600 / // teto 2,07 Mpx (pos Medio/Alto)
      Math.max(1, innerWidth * innerHeight));
    const dpr = Math.min(devicePixelRatio || 1, qual.dpr,
      Math.max(1, dprTeto));
    const cw = Math.floor(innerWidth * dpr), ch = Math.floor(innerHeight * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const usePost = qual.pos && ensureFbo(canvas.width, canvas.height, qual.msaa);
    if (usePost) gl.bindFramebuffer(gl.FRAMEBUFFER, fboCena());
    gl.enable(gl.DEPTH_TEST);
    const gGrade = usePost ? 0 : 1; // grade uma vez so: cena (Baixo) ou pos
    const tom = tomUmido(S.centerX, S.centerZ); // tom quente-umido segue o centro (fatia de Kuralis)
    // Cache da tinta: ciclo pausado (padrao 14h) e tom quase igual nao
    // realocam objeto+arrays todo frame; setTinta ja cacheava o upload.
    if (!tintaCache || tintaCache.hora !== S.hora ||
        Math.abs(tintaCache.tom - tom) > 0.002)
      tintaCache = tintaDia(S.hora, tom); // dia-noite fase 1: um parametro p/ tudo
    const tinta = tintaCache;
    const luz = qual.luz * tinta.feixe, tempoSeg = now / 1000; // feixe morre a noite
    gl.clearColor(tinta.horizonte[0], tinta.horizonte[1], tinta.horizonte[2], 1); // = base do corHorizonte
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const m = mat4(canvas.width / canvas.height);
    const planos = planosFrustum(m);
    const faixa = faixaNevoaRecorte(S.dist, S.recorte, faixaNevoa(S.dist));
    // Recorte pleno (auditoria Gemini C1-2): dentro da rua o mapa-mundo
    // atras do chao opaco era ~155k tri + camada tela cheia jogados
    // fora. Pula mapa inteiro; so o ceu desenha, DEPOIS do recorte
    // (z=1 LEQUAL preenche o discard alem de 780 m). Restricao de
    // seguranca distLocalM<=180: nevoa local fecha a 240 m e esconde a
    // borda radial 640-780 m do chao.
    // Ilha pequena: mapa grande NUNCA desenha (boot leve nem o gera).
    const recortePleno = modoIlhaPequena ||
      (S.recorte.t >= 0.5 && recSlots.some(s => s.pronta));
    const desenharCeu = () => {
      gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
      gl.useProgram(skyProg);
      gl.uniform1f(skyU.grade, gGrade);
      gl.uniform3fv(skyU.fwd, baseCam.fwd); gl.uniform3fv(skyU.right, baseCam.right); gl.uniform3fv(skyU.up, baseCam.up);
      gl.uniform1f(skyU.aspect, canvas.width / canvas.height);
      gl.uniform1f(skyU.tanFov, Math.tan(meiaFov(S.dist, canvas.width / canvas.height)));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, detailTex);
      gl.uniform1i(skyU.detail, 1); gl.uniform1f(skyU.tempo, tempoSeg);
      setTinta(skyU, tinta);
      gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true); gl.depthFunc(gl.LESS);
    };
    // Ordem frente->fundo entre opacos (imagem identica, depth decide):
    // patch, terreno global, oceano, arvores, passaros, casas, dirigivel
    // e so entao o ceu (z=1, LEQUAL, sem escrever depth) nos pixels que
    // nada cobriu; transparentes (nuvem/pluma) por cima do ceu. Antes o
    // ceu + oceano + global eram sombreados em tela cheia sob o patch —
    // o fragmento pesado do terreno rodava ~2,5x por pixel em Mandlav.
    if (!recortePleno) {
    gl.useProgram(terrainProg);
    gl.uniformMatrix4fv(terrainU.mvp, false, m);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, detailTex);
    gl.uniform1i(terrainU.detail, 1);
    gl.uniform1f(terrainU.time, now / 1000);
    gl.uniform1f(terrainU.vento, qual.vento); // vivo: queda automática acalma o mar sem reload
    gl.uniform3fv(terrainU.camPos, S.camPos); setTinta(terrainU, tinta); gl.uniform1f(terrainU.grade, gGrade); gl.uniform2f(terrainU.nevoaFaixa, faixa[0], faixa[1]);
    gl.uniform1f(terrainU.luz, luz); gl.uniform1f(terrainU.tempo, tempoSeg);
    gl.uniform1f(terrainU.terreno, qual.terreno); // vivo: queda automatica contem o detalhe
    gl.uniform2f(terrainU.recorte, S.recorte.t, S.recorte.veu); gl.uniform2f(terrainU.ancora, ANCORA_RECORTE.wx, ANCORA_RECORTE.wz);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cbo); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mbo); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, rbo); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 0);
    if (S.dist < qual.patchDist) {
      updatePatch(tamanhoPatch(S.dist));
      gl.bindBuffer(gl.ARRAY_BUFFER, patchVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, patchCbo); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, patchMbo); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, patchRbo); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, patchIbo);
      gl.drawElements(gl.TRIANGLES, patchIdx.length, gl.UNSIGNED_INT, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cbo); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mbo); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, rbo); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, oceanVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, oceanCbo); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, oceanMbo); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, oceanRbo); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(3);
    gl.useProgram(treeProg);
    gl.uniformMatrix4fv(treeU.mvp, false, m);
    gl.uniform1f(treeU.time, now / 1000);
    gl.uniform1f(treeU.alpha, 1);
    gl.uniform3fv(treeU.camPos, S.camPos); setTinta(treeU, tinta); gl.uniform1f(treeU.grade, gGrade); gl.uniform2f(treeU.nevoaFaixa, faixa[0], faixa[1]);
    gl.uniform1f(treeU.luz, luz); gl.uniform1f(treeU.tempo, tempoSeg);
    gl.uniform1f(treeU.modo, 1); gl.uniform1f(treeU.vento, qual.vento);
    gl.uniform2f(treeU.recorte, S.recorte.t, S.recorte.veu); gl.uniform2f(treeU.ancora, ANCORA_RECORTE.wx, ANCORA_RECORTE.wz);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.uniform1i(treeU.atlas, 2); gl.uniform1f(treeU.atlasTexel, atlasTexel);
    gl.bindBuffer(gl.ARRAY_BUFFER, treeVbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.vertexAttribDivisor(1, 1); gl.vertexAttribDivisor(2, 1);
    const qLod = qual;
    gl.uniform4f(treeU.lod, qLod.lodPerto, qLod.lodLonge, qLod.lodPiso, qLod.lodSome);
    gl.uniform1f(treeU.lodTipo, 0); // arvore: fracao por celula na CPU
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, treeIbo);
    // Arvore real (6-38 m) e subpixel alem de ~6 km da camera, e a
    // camera do mapa nunca chega a menos de 12 km do centro: nao paga
    // vertice a toa no G52. Mata de longe e cor do terreno.
    for (const cel of S.dist < 6 ? celulasArvores : []) {
      // Esfera da celula (125x125 km, copas ate ~23 Y): fora do frustum
      // nem draw call — era o maior custo de vertice da cena do avatar.
      if (!esferaVisivel(planos, cel.cx, 11, cel.cz, 98)) continue;
      const dCel = Math.hypot(cel.cx - S.camPos[0], S.camPos[1] - 8, cel.cz - S.camPos[2]);
      const fracao = decisaoLod(dCel, S.qualidade).fracao;
      if (fracao <= 0) continue; // culling da celula inteira
      const n = Math.max(1, Math.floor(cel.total * fracao));
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, cel.inicio * 16);
      gl.bindBuffer(gl.ARRAY_BUFFER, icolBuf);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, cel.inicio * 12);
      gl.drawElementsInstanced(gl.TRIANGLES, coneIdx.length, gl.UNSIGNED_SHORT, 0, n);
    }
    gl.uniform1f(treeU.modo, 0); gl.uniform1f(treeU.lodTipo, 1); // passaro: hash individual
    if (esferaVisivel(planos, 0, 47, 0, 680)) {
      gl.bindBuffer(gl.ARRAY_BUFFER, birdVbo); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, birdInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, birdColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, birdGeo.length / 3, Math.min(BIRDS, qual.passaros));
    }
    gl.useProgram(casaProg);
    gl.uniformMatrix4fv(casaU.mvp,false,m);
    gl.uniform3fv(casaU.camPos,S.camPos); setTinta(casaU, tinta); gl.uniform1f(casaU.grade,gGrade); gl.uniform2f(casaU.nevoaFaixa,faixa[0],faixa[1]);
    gl.uniform1f(casaU.luz,luz); gl.uniform1f(casaU.tempo,tempoSeg);
    gl.uniform4f(casaU.lod, qLod.lodPerto * 1.6, qLod.lodLonge * 1.6, qLod.lodPiso, qLod.lodSome * 1.6);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,atlasTex);
    gl.uniform1i(casaU.atlas,2);
    gl.bindBuffer(gl.ARRAY_BUFFER,casaVbo);  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,casaUvbo); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(1,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,casaNbo);  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,3,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(2,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,casaInstBuf);  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(3,1);
    gl.bindBuffer(gl.ARRAY_BUFFER,casaInst2Buf); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4,4,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(4,1);
    gl.bindBuffer(gl.ARRAY_BUFFER,casaModbo); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5,1,gl.FLOAT,false,0,0); gl.vertexAttribDivisor(5,0);
    gl.uniform1f(casaU.epoca,S.epoca); // epoca global da construcao (item 4/5)
    gl.uniform1f(casaU.qual,QORDEM[S.qualidade]); // detalhe da casa colapsa no Baixo (orcamento G52)
    gl.uniform2f(casaU.recorte,S.recorte.t,S.recorte.veu); gl.uniform2f(casaU.ancora,ANCORA_RECORTE.wx,ANCORA_RECORTE.wz);
    // Culling de CPU por centro de vila: unico que zera o custo das casas
    // (early-out no shader so poupa raster). Raro de disparar — casa e
    // barata — mas vista do outro lado da ilha nao paga vertice a toa.
    const vilaPerto = S.dist < 6 && centrosVila.some(([cx,cz]) =>
      Math.hypot(cx-S.camPos[0],cz-S.camPos[2]) < 2400 &&
      esferaVisivel(planos, cx, 4, cz, 58)); // casa 7-9 m: subpixel longe
    if (vilaPerto) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, casaIbo);
      gl.drawElementsInstanced(gl.TRIANGLES,casaIdx.length,gl.UNSIGNED_SHORT,0,Math.min(qual.casas,casaTotal));
    }
    gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4); gl.disableVertexAttribArray(5);
    gl.vertexAttribDivisor(1, 0); gl.vertexAttribDivisor(2, 0);
    desenharPortos(m, gGrade, tinta); // plataformas de pouso em terra
    desenharFronteiras(m, gGrade, tinta); // fronteiras das cidades (vista geral)
    desenharDirigivel(m, gGrade, tinta, tempoSeg, planos); // avatar: simbolo no mapa
    // Ceu por ultimo entre os opacos: z=1 + LEQUAL + sem escrever depth
    // = fragmento so onde nada cobriu (antes era tela cheia sob tudo).
    desenharCeu();
    // Transparentes sobre o ceu (blend correto contra o fundo real):
    // nuvem e pluma reusam o treeProg; uniforms persistem no programa,
    // so modo/lod/alpha e os atributos instanciados sao remontados.
    gl.useProgram(treeProg);
    gl.uniform1f(treeU.modo, 0); gl.uniform1f(treeU.alpha, 0.38 * (1 - 0.75 * smoothstep(600, 950, S.dist))); // nuvem vira veu na vista geral, nao pontinho
    gl.uniform4f(treeU.lod, qLod.lodPerto, qLod.lodLonge, qLod.lodPiso, qLod.lodSome);
    gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.vertexAttribDivisor(1, 1); gl.vertexAttribDivisor(2, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, blobVbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, blobIbo);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (esferaVisivel(planos, 0, 110, 0, 1180)) {
      gl.uniform1f(treeU.lodTipo, 2); // nuvem: hash por cluster
      gl.bindBuffer(gl.ARRAY_BUFFER, cloudInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, cloudColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
      gl.drawElementsInstanced(gl.TRIANGLES, blobIdx.length, gl.UNSIGNED_SHORT, 0, Math.min(CLOUDS, qual.nuvens));
    }
    if (esferaVisivel(planos, plumaCentro[0], plumaCentro[1], plumaCentro[2], 55)) {
      gl.uniform1f(treeU.lodTipo, 3); // pluma: marco com piso proprio (lodPluma)
      const lp = lodPluma(qLod); gl.uniform4f(treeU.lod, lp.lodPerto, lp.lodLonge, lp.lodPiso, lp.lodSome);
      gl.uniform1f(treeU.alpha, 0.45);
      gl.bindBuffer(gl.ARRAY_BUFFER, plumeInstBuf); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, plumeColBuf); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
      gl.drawElementsInstanced(gl.TRIANGLES, blobIdx.length, gl.UNSIGNED_SHORT, 0, qual.pluma);
    }
    gl.uniform1f(treeU.alpha, 1); gl.disable(gl.BLEND);
    } // fim do mapa-mundo (pulado no recorte pleno)
    desenharRecorte(canvas.width / canvas.height, gGrade, tinta, tempoSeg, usePost ? fboCena() : null); // frente 2/3: chão 1:1 + centro autoral por cima do mapa
    if (recortePleno) desenharCeu(); // ceu apos o recorte opaco: preenche alem da borda do chao
    if (usePost) { resolverMsaa(); desenharBloom(); } // D4-7 resolve + C1-7 bloom
  }
  requestAnimationFrame(frame);
}


async function init() {
  hudMsg.textContent = modoIlhaPequena ? 'Gerando Kuralis…' : 'Gerando a ilha…';
  await new Promise(r => setTimeout(r, 30));
  if (!modoIlhaPequena) {
    // Boot leve da ilha pequena pula o pais inteiro (~20 MB +
    // generateWorld); ?ilha=grande recarrega e gera tudo como antes.
    if (typeof loadHeightmap === 'function') await loadHeightmap();
    generateWorld();
    ajustarPortosTerra(); // plataforma em terra antes de desenhar/pousar
  }
  initGL('Talaroa-explorer');
  if (typeof TalaroaEra !== 'undefined') {
    const mapEraEpoca = [0.15, 0.40, 0.65, 0.85, 1.0];
    TalaroaEra.onChange((_, idx) => {
      S.epocaAnim = false;
      S.epoca = mapEraEpoca[idx] !== undefined ? mapEraEpoca[idx] : 0.85;
      if (hudMsg) {
        const cur = TalaroaEra.getCurrent();
        if (cur) hudMsg.textContent = cur.label + ' (' + cur.year + ') — ' + cur.desc;
      }
    });
  }
  if (typeof TalaroaGameHUD !== 'undefined') TalaroaGameHUD.mount();
  // Minimapa: base 1 vez sobre o terreno ja gerado; cidades = portos-
  // porta + Kuralis (ancora do recorte) + Centralis (planalto).
  if (typeof TalaroaMinimapa !== 'undefined') TalaroaMinimapa.mount({
    ilhaPequena: modoIlhaPequena,
    // Campo entravel: gate do RECORTE (10 km cheio, 34 km zero) em
    // cada cidade; so Kuralis construido, demais reservado.
    cidades: modoIlhaPequena
      ? [{ nome: 'Kuralis', wx: ANCORA_RECORTE.wx, wz: ANCORA_RECORTE.wz,
          campo: { cheioKm: RECORTE.raioCheioKm, zeroKm: RECORTE.raioZeroKm,
            construido: true } }]
      : [...PORTOS,
      { nome: 'Kuralis', wx: ANCORA_RECORTE.wx, wz: ANCORA_RECORTE.wz,
        campo: { cheioKm: RECORTE.raioCheioKm, zeroKm: RECORTE.raioZeroKm,
          construido: true } },
      { nome: 'Centralis', wx: REF_SITES[2].wx, wz: REF_SITES[2].wz }]
      .map(c => c.campo ? c : { ...c, campo: {
        cheioKm: RECORTE.raioCheioKm, zeroKm: RECORTE.raioZeroKm,
        construido: false } }),
    amostrar: modoIlhaPequena ? (wx, wz) => {
        const l = mundoParaLocal(wx, wz);
        const h = alturaIlhaPequenaM(l.x, l.z);
        return { alt: h, moist: 0.7,
          river: distRioIlha(l.x, l.z).min < 14 && h < 0.2 ? 0.9 : 0, rota: 0 };
      } : sampleTMap, cor: corTerrenoBase,
    estado: () => {
      // A pe, quem anda e o centro (avatar.wx fica no pouso) e o rumo
      // do corpo e peRumo (pi = norte) — converte p/ convencao do
      // mapa (0 = norte, pi/2 = leste), igual ao rumo da camera.
      const aPe = S.avatar.ativo && S.avatar.modo === 'pe';
      const rec = S.recorte;
      return {
        wx: aPe ? S.centerX : S.avatar.ativo ? S.avatar.wx : S.centerX,
        wz: aPe ? S.centerZ : S.avatar.ativo ? S.avatar.wz : S.centerZ,
        rumo: aPe ? Math.PI - S.avatar.peRumo
          : S.avatar.ativo ? Math.PI - S.avatar.rumo
          : Math.atan2(-Math.sin(S.yaw), Math.cos(S.yaw)),
        destino: S.mapaDestino || (modoIlhaPequena
          ? { nome: 'Kuralis', wx: ANCORA_RECORTE.wx, wz: ANCORA_RECORTE.wz }
          : PORTOS[S.avatar.cargaKg > 0 ? S.avatar.destino : S.avatar.origem]),
        // Planta local so no recorte de verdade (t>0,5, mesmo limiar
        // que devolve o avatar ao dirigivel): posicao em metros
        // locais, celula central do 3x3 e gate radial do world.js.
        local: rec && rec.t > 0.5 ? {
          favo: modoIlhaPequena,
          x: rec.centroLocal.x, z: rec.centroLocal.z,
          celula: rec.celulaCentro, celulaM: RECORTE.celulaM,
          raioCheioM: RECORTE.raioCheioKm * 1000,
          raioZeroM: RECORTE.raioZeroKm * 1000
        } : null
      };
    },
    aoEscolher: cidade => {
      S.mapaDestino = cidade
        ? { nome: cidade.nome, wx: cidade.wx, wz: cidade.wz, escolhido: true }
        : null;
      hudMsg.textContent = cidade
        ? 'Destino: ' + cidade.nome + ' — a bússola aponta pra lá (toque de novo no mapa limpa)'
        : 'Destino limpo — a bússola volta ao porto da carga';
    },
    pausar: v => {
      S.pausadoMapa = v;
      if (v) resetInput(); // tecla/joystick presos nao andam ao voltar
      pausarSomMapa(v);
    }
  });
}

// --- Controles do canvas: arrastar (1 ponteiro) x pinça (>=2 ponteiros) ---
// Mapa de ponteiros ativos no canvas. Com >=2, o arrasto fica suspenso e só a
// pinça age; ao voltar a 1, o arrasto retoma da posição atual do dedo que
// sobrou (S.lastX/S.lastY reancorados), sem matar nem saltar a câmera.
const pinchDist = () => { const [a, b] = [...S.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const pinchBaseline = () => { S.pinchStart = pinchDist(); S.pinchCamStart = S.ready ? S.distTarget : 950; };
// Estado preso: blur/aba oculta podem engolir keyup/pointerup; zera tudo.
// (As teclas em si são limpas no listener dentro de initGL.)
const botoesSegurar = []; // {el, flag, ativos:Set} p/ resetInput limpar junto
function resetInput() {
  S.pointers.clear(); S.dragging = false; S.dragPointerId = null; S.pinchStart = 0;
  S.velYaw = 0; S.velPitch = 0;
  S.joyPointerId = null; S.joyReserva = null; S.joy = null; S.joyUp = false; S.joyDown = false;
  for (const b of botoesSegurar) { b.ativos.clear(); b.el.classList.remove('segurando'); }
}
addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) resetInput(); });
canvas.addEventListener('pointerdown', e => {
  S.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  S.velYaw = 0; S.velPitch = 0; // dedo novo segura a câmera: inércia morre
  if (S.pointers.size === 1) {
    S.dragging = true; S.dragPointerId = e.pointerId;
    S.lastX = e.clientX; S.lastY = e.clientY;
    S.ultimoArrasto = performance.now();
  } else { S.dragging = false; S.dragPointerId = null; pinchBaseline(); }
});
canvas.addEventListener('pointermove', e => {
  const p = S.pointers.get(e.pointerId);
  if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (S.pointers.size >= 2) {
    S.dragging = false; S.dragPointerId = null;
    const d = pinchDist();
    if (d > 0) {
      // Dedos colados (<24 px): não zooma nem ancora — reancora quando a
      // abertura cruza o limiar, com o distTarget ainda intacto (sem salto
      // ao trocar/adicionar dedos, o par é sempre os 2 primeiros do mapa).
      if (S.pinchStart < PINCA_MIN_PX) { if (d >= PINCA_MIN_PX) pinchBaseline(); }
      else if (S.ready) S.distTarget = alvoPinca(S.pinchCamStart, S.pinchStart, d);
    }
  }
});
const endCanvasPointer = e => {
  if (!S.pointers.delete(e.pointerId)) return; // ponteiro já limpo (ex.: blur)
  if (S.pointers.size === 1) {
    const [[id, p]] = [...S.pointers.entries()];
    S.dragging = true; S.dragPointerId = id;
    S.lastX = p.x; S.lastY = p.y; S.pinchStart = 0;
    S.velYaw = 0; S.velPitch = 0; S.ultimoArrasto = performance.now();
  } else if (S.pointers.size >= 2) { S.dragging = false; S.dragPointerId = null; pinchBaseline(); } // novo par: reancora, sem salto
  else {
    S.dragging = false; S.dragPointerId = null; S.pinchStart = 0;
    // Segurou parado antes de soltar: sem inércia fantasma do último move.
    if (performance.now() - S.ultimoArrasto > 120) { S.velYaw = 0; S.velPitch = 0; }
  }
};
canvas.addEventListener('pointerup', endCanvasPointer);
canvas.addEventListener('pointercancel', endCanvasPointer);
canvas.addEventListener('lostpointercapture', endCanvasPointer); // idempotente: delete falha se já saiu
addEventListener('keydown', e => {
  // Atalho do navegador/sistema (Ctrl/Meta/Alt+tecla) nao e comando do
  // jogo; campo editavel idem. Segurar a tecla nao repete acao de
  // alternar/vista (H piscava o HUD, T reiniciava a obra sem parar);
  // ,/. repete de proposito (ajuste continuo de epoca).
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' ||
      e.target.tagName === 'SELECT' || e.target.isContentEditable)) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest &&
      e.target.closest('button')) return; // botao focado: Enter/Espaco clica nele
  if (e.key.toLowerCase() === 'g' && !e.repeat) alternarAvatar();
  else if (e.key === 'Enter' && !e.repeat) interagirAvatar();
  else if (e.key === '0' && !e.repeat) irParaVista(7); // 0 = alias da vista geral (tecla 8)
  else if (e.key >= '1' && e.key <= '8' && !e.repeat) irParaVista(Number(e.key) - 1);
  else if (e.key.toLowerCase() === 'm' && !e.repeat) alternarSom();
  else if (e.key.toLowerCase() === 'p' && !e.repeat) {
    if (S.primeiraPessoa) { S.primeiraPessoa = false;
      hudMsg.textContent = 'Terceira pessoa — P volta p/ primeira pessoa'; }
    else if (S.avatar.ativo && S.avatar.modo === 'pe' &&
        S.recorte && S.recorte.t > 0.85) { S.primeiraPessoa = true;
      S.pitchOlho = ENTRADA_KURALIS.pitchOlho;
      hudMsg.textContent = 'Primeira pessoa — arraste olha, WASD/joystick anda, P volta'; }
    else entrarKuralisPrimeiraPessoa();
  }
  else if (e.key.toLowerCase() === 'v' && !e.repeat &&
      typeof TalaroaMinimapa !== 'undefined') TalaroaMinimapa.alternar();
  else if (e.key === 'Escape' && typeof TalaroaMinimapa !== 'undefined' &&
      TalaroaMinimapa.estaAberto()) TalaroaMinimapa.fechar();
  else if (e.key.toLowerCase() === 'h' && !e.repeat) document.body.classList.toggle('sem-hud');
  else if (e.key.toLowerCase() === 'f' && !e.repeat) alternarFlash();
  else if (e.key.toLowerCase() === 'n' && !e.repeat) { if (e.shiftKey) avancarHora(); else alternarCiclo(); }
  else if (e.key === ',' || e.key === '.') ajustarEpoca(e.key === '.' ? 0.05 : -0.05);
  else if (e.key.toLowerCase() === 't' && !e.repeat) {
    S.epoca = 0; S.epocaAnim = true;
    hudMsg.textContent = 'Construindo a vila — fundação, estrutura, cobertura, anexo…';
  }
});

const sitesEl = document.getElementById('sites');
if (sitesEl) {
  // Ícones das vistas temporárias (1-6 Kuralis, 7 Monte Kura, 8 geral),
  // com número visível: no toque não há hover p/ ler o title.
  VISTAS_FOCO.forEach((v, i) => {
    const b = document.createElement('button'); b.className = 'placa';
    b.title = (i + 1) + ' · ' + v.name + (i === 7 ? ' (0)' : '');
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', i === 7 ? 'true' : 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + v.icone + '"/></svg>' +
      '<span class="num" aria-hidden="true">' + (i + 1) + '</span>';
    // Toque x arrasto: click só voa se o dedo quase não andou desde o
    // pointerdown (arrastar a lista/rolar sobre o ícone não dispara);
    // click de teclado não tem pointerdown e passa direto.
    let toqueX = null, toqueY = null;
    b.addEventListener('pointerdown', e => { toqueX = e.clientX; toqueY = e.clientY; });
    b.addEventListener('click', e => {
      const arrastou = toqueX !== null &&
        Math.hypot(e.clientX - toqueX, e.clientY - toqueY) > 12;
      toqueX = toqueY = null;
      if (!arrastou) { irParaVista(i); b.blur(); }
    });
    sitesEl.appendChild(b);
  });
}
const qualEl = document.getElementById('qualidade');
if (qualEl) ['baixo','medio','alto'].forEach(nivel => {
  const b = document.createElement('button'); b.textContent = QUAL[nivel].rotulo; b.dataset.nivel = nivel;
  // click, não pointerdown: tocar e arrastar pra fora cancela (antes o
  // pointerdown já trocava o nível e recarregava a página no meio do gesto).
  b.addEventListener('click', () => { if (nivel !== S.qualidade) aplicarQualidade(nivel, 'manual'); });
  qualEl.appendChild(b);
});
pintarBotoesQualidade();
document.body.classList.toggle('q-baixo', S.qualidade === 'baixo'); // D4-8 vinheta inicial
// Clique devolve o foco pro jogo (blur): sem isso Espaco/Enter
// seguintes re-disparavam o ultimo botao tocado em vez de jogar.
const ligarBotao = (id, fn) => {
  const el = document.getElementById(id);
  if (!el) return;
  // Ativa no pointerdown (dedo proprio), nao no click: com um dedo
  // segurando o joystick/subir, o toque do outro dedo nao pode esperar
  // soltar nem ser cancelado por escorregar 1px do botao. O click
  // seguinte do mesmo toque e ignorado; click de teclado (Enter/Espaco,
  // sem pointerdown) continua valendo.
  let ultimoToque = -1e9;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    ultimoToque = performance.now(); fn(); el.blur();
  }, { passive: false });
  el.addEventListener('click', () => {
    if (performance.now() - ultimoToque < 700) return;
    fn(); el.blur();
  });
};
ligarBotao('flash', alternarFlash);
ligarBotao('som', alternarSom);
ligarBotao('hora', alternarCiclo);
ligarBotao('avatar', alternarAvatar);
ligarBotao('acao', interagirAvatar);
const joyEl = document.getElementById('joystick');
if (joyEl) {
  let joyRect = null; // medido 1x por gesto, nao a cada pointermove
  addEventListener('resize', () => { joyRect = null; });
  const setJoy = e => {
    const r = joyRect || (joyRect = joyEl.getBoundingClientRect());
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const mag = Math.hypot(dx, dy);
    // Deadzone + curva fina (respostaJoystick): sem salto ao sair da zona
    // morta, controle fino perto do centro, deflexão total continua 1 e
    // diagonal não passa de 1. O pino do HUD segue o valor já curvado.
    const s = mag > 0 ? respostaJoystick(mag) / mag : 0;
    if (!S.joy) S.joy = { x: 0, y: 0 };
    S.joy.x = dx * s; S.joy.y = dy * s;
  };
  // Captura robusta: só o ponteiro dono move/solta; um segundo dedo fica
  // de reserva (posição acompanhada) e assume sem re-toque quando o dono
  // solta — trocar de polegar no meio do movimento não mata o comando.
  joyEl.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    if (S.joyPointerId === null) {
      S.joyPointerId = e.pointerId;
      try { joyEl.setPointerCapture(e.pointerId); } catch (_) {}
      setJoy(e);
    } else if (e.pointerId !== S.joyPointerId) {
      S.joyReserva = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY };
      try { joyEl.setPointerCapture(e.pointerId); } catch (_) {}
    }
  }, { passive: false });
  joyEl.addEventListener('pointermove', e => {
    if (e.pointerId === S.joyPointerId) { e.preventDefault(); setJoy(e); }
    else if (S.joyReserva && e.pointerId === S.joyReserva.id) {
      S.joyReserva.clientX = e.clientX; S.joyReserva.clientY = e.clientY;
    }
  }, { passive: false });
  const endJoy = e => {
    if (S.joyReserva && e.pointerId === S.joyReserva.id) S.joyReserva = null;
    if (e.pointerId !== S.joyPointerId) return;
    if (S.joyReserva) {
      S.joyPointerId = S.joyReserva.id;
      const reserva = S.joyReserva; S.joyReserva = null;
      setJoy(reserva);
    } else { S.joyPointerId = null; S.joy = null; joyRect = null; }
  };
  joyEl.addEventListener('pointerup', endJoy);
  joyEl.addEventListener('pointercancel', endJoy);
  joyEl.addEventListener('lostpointercapture', endJoy);
  const upEl = document.getElementById('up'), downEl = document.getElementById('down');
  // Segurar de verdade (multitouch 23/12): o botao CAPTURA o dedo dele
  // e so solta no pointerup/cancel desse pointerId. Antes ele soltava
  // a captura implicita e dependia de pointerleave num alvo de 44px:
  // com o outro polegar empurrando o joystick, o dedo do subir
  // escorregava/assentava pra fora do botao, o leave disparava e o
  // comando morria — nao dava pra subir e andar pra frente ao mesmo
  // tempo. Com captura, escorregar nao desliga e o movimento nao vaza
  // pro arrasto da camera no canvas.
  const bindZoomBtn = (el, flag) => {
    if (!el) return;
    // Conjunto de ponteiros: dois dedos no botão, um solta e o outro
    // continua segurando (antes qualquer pointerup desligava).
    const ativos = new Set();
    botoesSegurar.push({ el, flag, ativos });
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      ativos.add(e.pointerId); S[flag] = true;
      el.classList.add('segurando');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
    }, { passive: false });
    const off = e => {
      if (!ativos.delete(e.pointerId)) return;
      S[flag] = ativos.size > 0;
      if (!S[flag]) el.classList.remove('segurando');
    };
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
  };
  bindZoomBtn(upEl, 'joyUp');
  bindZoomBtn(downEl, 'joyDown');
}
// Toque longo em controle/canvas nao abre menu de contexto no meio do
// gesto (segurar subir/joystick no G52); fora dos controles, intacto.
addEventListener('contextmenu', e => {
  if (e.target && e.target.closest &&
      e.target.closest('#canvas,#joystick,#up,#down,#flash,#som,#hora,#avatar,#acao,#sites,#qualidade'))
    e.preventDefault();
});
init().catch(e => showError(e.message || String(e)));
