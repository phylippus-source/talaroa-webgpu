// Fatia Kuralis (26/12/2026): constantes e decisoes puras da foto alvo
// e das especies/paletas. Sem DOM/WebGL: main.js orquestra, aqui so
// numero e escolha deterministica por hash (testavel em test_kuralis).
// KURALIS_PURO_INICIO
// Foto alvo: camera fixa na avenida sul de Kuralis olhando p/ a praca,
// 14h, vila pronta. Centro = ancora do recorte (praca em 0,0 local);
// dist 14 km do mapa = recorte pleno, camera local a 26 m do centro.
// URL de comparacao print a print: ?foto=kuralis (qualidade livre).
const FOTO_ALVO_KURALIS = { nome: 'kuralis', dist: 14, yaw: 0,
  pitch: 0.22, hora: 14, epoca: 1 };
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
// KURALIS_PURO_FIM
