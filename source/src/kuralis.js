// Fatia Kuralis (26/12/2026): constantes e decisoes puras da foto alvo
// e das especies/paletas. Sem DOM/WebGL: main.js orquestra, aqui so
// numero e escolha deterministica por hash (testavel em test_kuralis).
// KURALIS_PURO_INICIO
// Foto alvo: camera fixa na avenida sul de Kuralis olhando p/ a praca,
// 14h, vila pronta. Centro = ancora do recorte (praca em 0,0 local);
// dist 14 km do mapa = recorte pleno, camera local a 26 m do centro.
// URL de comparacao print a print: ?foto=kuralis (qualidade livre).
const FOTO_ALVO_KURALIS = { nome: 'kuralis', dist: 14, yaw: 0,
  pitch: 0.12, hora: 14, epoca: 1 };
// Entrada em primeira pessoa (26/12/2026, prints do autor): nasce na
// avenida sul (x=0, margem dos talhoes/canal) a 190 m da praca,
// olho a 1,7 m, olhando p/ o norte (yaw 0 = -z, convencao da camera).
// Caminho: avenida sul -> praca (0,0). URL ?entrada=kuralis ou tecla P.
const ENTRADA_KURALIS = { nome: 'kuralis', x: 0, z: 190, olhoM: 1.7,
  yaw: 0, pitchOlho: 0.02, hora: 14, epoca: 1, dist: 12 }; // 12 = DIST_MIN, recorte pleno (14 era a borda da transicao)
// Forward do olhar 1a pessoa: yaw 0 = norte (-z), pitchOlho > 0 sobe.
const olharPrimeiraPessoa = (yaw, pitchOlho) => {
  const cp = Math.cos(pitchOlho || 0);
  return [-Math.sin(yaw || 0) * cp, Math.sin(pitchOlho || 0),
    -Math.cos(yaw || 0) * cp];
};
// 3 especies de barlavento por hash da instancia: 0 copa-guarda-sol
// larga e achatada, 1 emergente alta e estreita, 2 palmeira de varzea
// (tronco inclinado, copa alta amarelada). Mesma malha, zero tri extra.
const especieArvoreKuralis = hash => {
  const v = ((hash % 1) + 1) % 1;
  return v < 0.45 ? 0 : v < 0.75 ? 1 : 2;
};
// Paleta de parede da casa 1:1 (multiplicador sobre o atlas): cal,
// terracota, verde-agua e ocre de fibra. Espelho no shader casaLocal.
const PALETA_CASA_KURALIS = [[1.18,1.14,1.02],[1.12,0.84,0.66],
  [0.78,0.94,0.88],[1.08,0.96,0.74]];
const paletaCasaKuralis = hash =>
  PALETA_CASA_KURALIS[Math.floor((((hash % 1) + 1) % 1) * 4) % 4];
// Item 5 fundo: aneis do terreno oficial ao redor do recorte (m
// locais, 360 graus). Perto casa com a borda do chao 1:1 (640-780 m),
// longe vira silhueta. Exagero vertical so no fundo (serra de 1000 m
// a 20 km some sem ele); entra suave p/ nao levantar parede na emenda.
const ANEIS_FUNDO_KURALIS = [550, 800, 1200, 1800, 2700, 4000, 6000,
  9000, 13500, 20000, 30000, 45000];
const EXAGERO_FUNDO_KURALIS = 1; // altura real 1:1 tambem no fundo (26/12/2026)
const exageroFundoKuralis = raioM => 1 + (EXAGERO_FUNDO_KURALIS - 1) *
  Math.min(1, Math.max(0, (raioM - 600) / 2400));
// Nevoa do fundo (perspectiva aerea): 0,18 na borda, ~0,55 a 9 km
// (serra legivel), 0,88 longe derretendo na cor do horizonte do ceu
// — sem parede verde solida com topo reto (print 26/12 07:47: faixa
// verde gigante + horizonte branco). Alvo da nevoa e a MESMA
// corHorizonte do ceu (sem escurecer), senao a silhueta nunca casa
// com o ceu atras. Espelho no shader fundoProg.
// Height fog (26/12/2026): peso por altitude ABSOLUTA (m) sobre a
// profundidade optica — vale baixo (Talavai/Kuralis) +10%, neutro
// ~630 m, encosta alta/Monte Kura -28%. Contraste vale x serra fica
// na faixa legivel sem apagar a serra media. altM omitido = legado
// exato. Mesmo peso no mapa (nevoa(), wpos.y em km) e no fundoProg.
const pesoAltNevoaKuralis = altM => {
  const t = Math.min(1, Math.max(0, ((altM || 0) - 60) / 1840));
  return 1.10 - 0.38 * t * t * (3 - 2 * t); // mix(1.10,0.72,smoothstep)
};
const nevoaFundoKuralis = (distM, altM) => {
  const f = 0.18 + 0.70 *
    (1 - Math.exp(-Math.max(0, distM - 600) / 14000));
  return altM == null || !isFinite(altM) ? f
    : 1 - Math.pow(1 - f, pesoAltNevoaKuralis(altM));
};
// Cor do fundo: azul-verde enevoado, sempre mais escuro que o ceu.
// Teto por canal mata o branco de neve/rocha clara do corTerrenoBase
// em altitude (Kuralis e barlavento umido, nao tem neve).
const corFundoKuralis = c => [0.10 + Math.min(c[0], 0.55) * 0.38,
  0.08 + Math.min(c[1], 0.62) * 0.52, 0.10 + Math.min(c[2], 0.62) * 0.42]; // levantada/dessaturada: silhueta sem parede verde solida (print Alto)
// Altitude do fundo sem compressao: relevo 1:1 em todo o mapa
// (26/12/2026, exagero 12x desfeito pelo autor). Identidade de
// proposito — quem suaviza e a media em cruz dos aneis no main.js.
const suavizarAltFundoKuralis = alt => alt || 0;
// Item 6 luz: calor do sol no barlavento umido (tom 0..1) — sol
// dourado sem lavar o bioma seco. Espelho em GLSL_LUZ_LOCAL.
const calorSolKuralis = tom => {
  const t = Math.min(1, Math.max(0, tom || 0));
  return [1.20 + 0.14 * t, 0.98 - 0.04 * t, 0.70 - 0.22 * t];
};
// KURALIS_PURO_FIM
