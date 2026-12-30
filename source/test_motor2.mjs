import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../motor2/index.html', import.meta.url), 'utf8');
const js = readFileSync(new URL('../motor2/main.js', import.meta.url), 'utf8');
assert.match(html, /three@0\.188\.0\/build\/three\.webgpu\.js/);
assert.match(js, /WebGPURenderer/);
assert.match(js, /AgXToneMapping/);
assert.match(js, /GLTFLoader/);
assert.match(js, /dl\.polyhaven\.org/);
assert.doesNotMatch(js, /megascans|fab\.com/i);
assert.match(js, /R_HEX = 38/);
assert.match(js, /livreCasa/);
assert.match(js, /livreVegetacao/);
assert.match(js, /naPonte/);
assert.match(js, /VISTAS/);
assert.match(js, /desenharMinimapa/);
assert.match(html, /id="minimapa"/);
for (const id of ['hud','objetivo','teclas','qualidade','sites','bussola','medidor','jogoHud','mapaFundo','zoomMais','flashBtn','avatarBtn','acao'])
  assert.match(html, new RegExp('id="'+id+'"'), 'HUD legado: '+id);
assert.match(html, /--latao:#d9b36a/);
assert.match(html, /pegar\/entregar/);
for (const fn of ['pegarEntregar','alternarMapa','aplicarEpoca','aplicarQualidade','passoZoom','NIVEIS_ZOOM'])
  assert.match(js, new RegExp(fn), 'comando legado: '+fn);
assert.doesNotMatch(js, /zepelim|dirigivel/i);
assert.match(html, /\.\.\/\?ilha=grande/);
const template = readFileSync(new URL('./template.html', import.meta.url), 'utf8');
const raiz = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(template, /location\.replace\('motor2\/'/);
assert.match(raiz, /location\.replace\('motor2\/'/);
assert.match(js, /forceWebGL: params\.has\('webgl'\)/);
assert.match(js, /params\.get\('qualidade'\)/);
assert.match(js, /window\.__motor2/);
const smoke = readFileSync(new URL('./smoke_motor2.mjs', import.meta.url), 'utf8');
assert.match(smoke, /swiftshader/);
assert.match(smoke, /vista-\$\{v\}\.png/);
console.log('motor2 ok');
// Lote visual 26/12: splat, far canopy, contato, agua, sol sul, anthurium.
for (const marca of ['vertexColors: true', 'grass_ground', 'grass_path_2', 'brown_mud',
  'far canopy', 'contatosInstanciados', 'texturaNormalAgua', 'fitaRio', 'seguirSombra',
  'setURLModifier', 'Models/jpg/1k/anthurium_botany_01/', 'Models/gltf/8k/anthurium_botany_01/',
  'vegetacaoCortavel', 'HORA_FIXA = 17', 'aplicarLuz17', 'praça do favo de dia'])
  assert.match(js, new RegExp(marca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'lote visual: ' + marca);
assert.doesNotMatch(js, /scale\.setScalar\(0\.0022\)/, 'anthurium nao pode voltar a escala invisivel');
assert.doesNotMatch(js, /alternarSom|AudioContext|cicloHora|horaBtn|luzPraca|params\.get\('hora'\)/, 'motor2 diurno fixo sem som/horario');
assert.doesNotMatch(html, /id="(som|horaBtn)"|dia\/noite/, 'HUD sem som/hora');
// Celular no Baixo: joystick so aparece baixo+toque, PC intacto.
for (const id of ['joystick','joyKnob','toqueHint'])
  assert.match(html, new RegExp('id="'+id+'"'), 'joystick movel: '+id);
assert.match(html, /body\.movel-baixo #joystick\{display:block\}/);
assert.match(js, /qualidade === 'baixo' && \(ponteiroGrosso\(\) \|\| tocou\)/);
assert.match(js, /matchMedia\('\(pointer: coarse\)'\)/);
assert.match(js, /atualizarControlesMoveis\(\);/);
assert.match(js, /setPointerCapture/);
assert.match(js, /alvo\.addScaledVector\(frente, -joyY \* v\)/);
assert.match(js, /alvo\.addScaledVector\(lado, joyX \* v\)/);
assert.match(js, /e\.pointerId !== olharId/, 'dedo do joystick nao gira camera');
// Modelagem parametrica: palmeiras da orla, gramado de laminas, rochas
// com musgo. Tabela de numeros, sem asset, sem vento, cortavel por qualidade.
for (const marca of ['PALMEIRA = { altura: 9', 'geoTroncoPalmeira', 'geoFolhaPalmeira',
  'inclinada p/ o mar', 'GRAMADO = { laminas: 7', 'geoTufoLaminas', 'base na sombra, ponta no sol',
  'ROCHA = { detalhe: 1', 'geoRocha', 'musgo no topo', 'PARAMETRICO', 'parametrico:PARAMETRICO'])
  assert.match(js, new RegExp(marca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'parametrico: ' + marca);
assert.match(js, /vegetacaoCortavel\.push\(\{ mesh: gramado, total: i \}\)/, 'gramado corta por qualidade');
assert.doesNotMatch(js, /sway|windTime|ventoTempo/i, 'sem vento por decisao do autor');
const smokeParametrico = readFileSync(new URL('./smoke_motor2.mjs', import.meta.url), 'utf8');
assert.match(smokeParametrico, /parametrico/, 'smoke confere contagem parametrica');
assert.match(smokeParametrico, /vista 6 verde da orla/, 'smoke renderiza palmeira/grama/rocha na ponta da folha');
// H1 casa-varanda (construcoes-parametrica ordem 1): pilotis, varanda,
// duas aguas com beiral, pano/placa, variacao varanda em L e anexo.
for (const marca of ['H1 = { largura: [7, 9]', 'pilotis: [0.8, 1.5]', 'beiral: 1.2',
  'H1 casa-varanda', 'fundirPecas', 'pano na janela', 'varanda vira a esquina',
  'anexo de fogao', 'duas aguas', 'CONSTRUCOES.casasH1', 'casasH1: CONSTRUCOES.casasH1'])
  assert.match(js, new RegExp(marca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'H1: ' + marca);
assert.doesNotMatch(js, /ConeGeometry\(Math\.hypot\(w, d\)/, 'casa caixa+cone generica saiu');
assert.match(smokeParametrico, /casas H1 renderizam/, 'smoke confere contagem H1');
