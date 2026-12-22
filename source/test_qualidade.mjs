import fs from 'node:fs'; import assert from 'node:assert';
const src = fs.readFileSync('src/main.js','utf8');
// extrai QUAL/QORDEM/detectarQualidade do fonte real
const trecho = src.slice(src.indexOf('const QUAL'), src.indexOf('function lerQualidadeSalva'));
let toque=false, mem, cores=0;
const matchMedia=()=>({matches:toque});
const navigator={get deviceMemory(){return mem}, get hardwareConcurrency(){return cores}};
const {QUAL,detectarQualidade}=eval(trecho+';({QUAL,detectarQualidade})');
let pass=0; const t=(n,f)=>{f();pass++;console.log('✓',n)};
t('Moto G52 (toque, mem 4) = baixo',()=>{toque=true;mem=4;cores=8;assert.equal(detectarQualidade(),'baixo')});
t('toque 8GB = medio',()=>{toque=true;mem=8;assert.equal(detectarQualidade(),'medio')});
t('Ryzen 32GB (fino, mem teto 8, 16 threads) = alto',()=>{toque=false;mem=8;cores=16;assert.equal(detectarQualidade(),'alto')});
t('PC modesto (fino, mem 8, 4 threads) = medio',()=>{toque=false;mem=8;cores=4;assert.equal(detectarQualidade(),'medio')});
t('PC fraco = baixo',()=>{toque=false;mem=2;cores=2;assert.equal(detectarQualidade(),'baixo')});
t('Firefox sem deviceMemory, 16 threads = alto',()=>{toque=false;mem=undefined;cores=16;assert.equal(detectarQualidade(),'alto')});
t('niveis crescem em custo',()=>{assert(QUAL.baixo.G<QUAL.medio.G&&QUAL.medio.G<QUAL.alto.G);
  assert(QUAL.baixo.arvores<QUAL.medio.arvores&&QUAL.medio.arvores<QUAL.alto.arvores);
  assert.equal(QUAL.baixo.pos,false);assert.equal(QUAL.alto.dpr,2)});
t('FPS: placeholder e sem descarte silencioso',()=>{
  assert(fs.readFileSync('template.html','utf8').includes('· — FPS'));
  assert(!src.includes('elapsed < 2000) { // janela maior'));
  assert(src.indexOf('requestAnimationFrame(frame);\n    updateFps')>0)});
// --- Queda automática: extrai o juiz real (QUAL..avaliarQueda) com stubs ---
const trechoJuiz = src.slice(src.indexOf('const QUAL'), src.indexOf('function showError'));
function novoJuiz(nivel) { // nivel inicial via detectarQualidade
  if (nivel === 'alto') { toque = false; mem = 8; cores = 16; }
  else if (nivel === 'medio') { toque = true; mem = 8; cores = 8; }
  else { toque = true; mem = 4; cores = 8; }
  const store = {}, aviso = { textContent: '' };
  const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const location = { search: '' };
  const document = { hidden: false, getElementById: () => aviso, querySelectorAll: () => [] };
  const fpsEl = null;
  const juiz = eval(trechoJuiz + ';({S, avaliarQueda, QKEY})');
  assert.equal(juiz.S.qualidade, nivel);
  let now = 1000; // 1ª janela de FPS (~333 ms após o 1º frame)
  juiz.alimentar = (fps, segundos) => {
    for (let i = 0, n = Math.round(segundos * 1000 / 333); i < n; i++) {
      juiz.S.fps = fps; juiz.avaliarQueda(now); now += 333;
    }
  };
  juiz.tetoSalvo = () => JSON.parse(store[juiz.QKEY] || '{}').tetoAuto;
  juiz.aviso = aviso;
  return juiz;
}
t('subida inicial: FPS sobe de baixo para 48 e NÃO cai (regressão G52)', () => {
  const j = novoJuiz('medio');
  j.alimentar(8, 4); j.alimentar(14, 4); j.alimentar(22, 3); j.alimentar(35, 2);
  j.alimentar(48, 20);
  assert.equal(j.S.qualidade, 'medio'); assert.equal(j.tetoSalvo(), undefined);
  assert.equal(j.aviso.textContent, '');
});
t('subida lenta: 18 s abaixo de 32, depois 48, e NÃO cai', () => {
  const j = novoJuiz('medio');
  j.alimentar(12, 12); j.alimentar(24, 6); j.alimentar(48, 15);
  assert.equal(j.S.qualidade, 'medio'); assert.equal(j.tetoSalvo(), undefined);
});
t('FPS baixo sustentado após a carência cai, persiste teto e avisa', () => {
  const j = novoJuiz('medio');
  j.alimentar(48, 16); assert.equal(j.S.qualidade, 'medio');
  j.alimentar(20, 5); assert.equal(j.S.qualidade, 'medio'); // ainda não sustentou ~6 s
  j.alimentar(20, 5);
  assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.tetoSalvo(), 'baixo');
  assert(j.aviso.textContent.includes('qualidade reduzida para Baixo'));
});
t('soluço péssimo isolado não derruba; péssimo sustentado derruba', () => {
  const j = novoJuiz('medio');
  j.alimentar(48, 16); j.alimentar(10, 1); j.alimentar(48, 5);
  assert.equal(j.S.qualidade, 'medio');
  j.alimentar(10, 4); assert.equal(j.S.qualidade, 'baixo');
});
t('nunca viu FPS bom e segue baixo: cai depois da carência longa', () => {
  const j = novoJuiz('medio');
  j.alimentar(20, 29); assert.equal(j.S.qualidade, 'medio');
  j.alimentar(20, 10); assert.equal(j.S.qualidade, 'baixo');
});
t('histerese: faixa 28–31 não acumula queda', () => {
  const j = novoJuiz('medio');
  j.alimentar(48, 16); j.alimentar(30, 20);
  assert.equal(j.S.qualidade, 'medio');
});
t('alto cai um degrau e o cooldown segura a segunda queda', () => {
  const j = novoJuiz('alto');
  j.alimentar(48, 16); j.alimentar(20, 8);
  assert.equal(j.S.qualidade, 'medio'); assert.equal(j.tetoSalvo(), 'medio');
  j.alimentar(20, 10); assert.equal(j.S.qualidade, 'medio'); // cooldown de 20 s
});
t('nunca sobe sozinho: baixo com 60 FPS continua baixo', () => {
  const j = novoJuiz('baixo');
  j.alimentar(60, 40);
  assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.tetoSalvo(), undefined);
});
t('ensureFbo: GPU recusa FBO e quadros seguintes nao fingem ok; resize apaga antigos', () => {
  const trechoFbo = src.slice(src.indexOf('let fbo = null'), src.indexOf('function frame'));
  let completo = false; const apagados = [];
  const gl = new Proxy({}, { get: (o, k) => {
    if (k === 'getExtension') return () => null;
    if (k === 'checkFramebufferStatus') return () => completo ? 'COMPLETO' : 'INCOMPLETO';
    if (k === 'FRAMEBUFFER_COMPLETE') return 'COMPLETO';
    if (String(k).startsWith('delete')) return x => apagados.push(k);
    if (String(k).startsWith('create')) return () => ({});
    return typeof k === 'string' && k === k.toUpperCase() ? k : () => {};
  }});
  const { ensureFbo } = eval(trechoFbo + ';({ensureFbo})');
  assert.equal(ensureFbo(800, 600), false);
  assert.equal(ensureFbo(800, 600), false); // regressao: antes retornava true
  completo = true;
  assert.equal(ensureFbo(1024, 768), true); // resize recria e apaga os antigos
  assert.deepEqual(apagados.sort(), ['deleteFramebuffer', 'deleteRenderbuffer', 'deleteTexture']);
  assert.equal(ensureFbo(1024, 768), true);
});
console.log(pass+' testes de qualidade verdes');
