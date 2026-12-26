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
const EXAGERO_FUNDO_KURALIS = 2.6;
const exageroFundoKuralis = raioM => 1 + (EXAGERO_FUNDO_KURALIS - 1) *
  Math.min(1, Math.max(0, (raioM - 600) / 2400));
// Nevoa do fundo por distancia: 0,35 na borda ate 0,72 longe.
// Correcao 26/12: 0,78-0,93 pintava a serra da cor do ceu (invisivel
// na foto alvo). Espelho no shader fundoProg (main.js).
const nevoaFundoKuralis = distM => 0.35 + 0.37 *
  (1 - Math.exp(-Math.max(0, distM - 600) / 8000));
// Item 6 luz: calor do sol no barlavento umido (tom 0..1) — sol
// dourado sem lavar o bioma seco. Espelho em GLSL_LUZ_LOCAL.
const calorSolKuralis = tom => {
  const t = Math.min(1, Math.max(0, tom || 0));
  return [1.20 + 0.14 * t, 0.98 - 0.04 * t, 0.70 - 0.22 * t];
};
// KURALIS_PURO_FIM
