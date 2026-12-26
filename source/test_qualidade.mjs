import fs from 'node:fs'; import assert from 'node:assert';
const src = fs.readFileSync('src/main.js','utf8');
// extrai QUAL/QORDEM/detectarQualidade do fonte real
const trecho = src.slice(src.indexOf('const QUAL'), src.indexOf('function lerQualidadeSalva'));
let toque=false, mem, cores=0;
const matchMedia=()=>({matches:toque});
const navigator={get deviceMemory(){return mem}, get hardwareConcurrency(){return cores}};
const {QUAL,detectarQualidade}=eval(trecho+';({QUAL,detectarQualidade})');
let pass=0; const t=(n,f)=>{f();pass++;console.log('✓',n)};
t('detectarQualidade (6 casos) e níveis crescem em custo',()=>{
  toque=true;mem=4;cores=8;assert.equal(detectarQualidade(),'baixo'); // Moto G52
  toque=true;mem=8;assert.equal(detectarQualidade(),'medio');
  toque=false;mem=8;cores=16;assert.equal(detectarQualidade(),'alto'); // Ryzen 32GB (mem teto 8)
  toque=false;mem=8;cores=4;assert.equal(detectarQualidade(),'medio'); // PC modesto
  toque=false;mem=2;cores=2;assert.equal(detectarQualidade(),'baixo'); // PC fraco
  toque=false;mem=undefined;cores=16;assert.equal(detectarQualidade(),'alto'); // Firefox sem deviceMemory
  assert(QUAL.baixo.G<QUAL.medio.G&&QUAL.medio.G<QUAL.alto.G);
  assert(QUAL.baixo.arvores<QUAL.medio.arvores&&QUAL.medio.arvores<QUAL.alto.arvores);
  assert.equal(QUAL.baixo.pos,false);assert.equal(QUAL.alto.dpr,2);
  assert.equal(QUAL.baixo.msaa,0);assert(QUAL.medio.msaa>=4&&QUAL.alto.msaa>=4)});
// --- Queda automática: extrai o juiz real (QUAL..avaliarQueda) com stubs ---
const trechoJuiz = src.slice(src.indexOf('const QUAL'), src.indexOf('function showError'));
function novoJuiz(nivel, search = '', storeInicial = null) { // nivel inicial via detectarQualidade (ou URL)
  if (nivel === 'alto') { toque = false; mem = 8; cores = 16; }
  else if (nivel === 'medio') { toque = true; mem = 8; cores = 8; }
  else { toque = true; mem = 4; cores = 8; }
  const store = storeInicial || {}, aviso = { textContent: '' }, ouvintes = {};
  const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const location = { search };
  const document = { hidden: false, getElementById: () => aviso, querySelectorAll: () => [],
    addEventListener: (ev, fn) => { (ouvintes[ev] ??= []).push(fn); } };
  const fpsEl = null;
  const juiz = eval(trechoJuiz + ';({S, avaliarQueda, updateFps, QKEY})');
  if (!search && !storeInicial) assert.equal(juiz.S.qualidade, nivel);
  let now = 1000; // 1ª janela de FPS (~333 ms após o 1º frame)
  juiz.alimentarJanelas = (fps, n) => {
    for (let i = 0; i < n; i++) { juiz.S.fps = fps; juiz.avaliarQueda(now); now += 333; }
  };
  juiz.alimentar = (fps, segundos) =>
    juiz.alimentarJanelas(fps, Math.round(segundos * 1000 / 333));
  juiz.avancar = ms => { now += ms; };
  juiz.ocultar = () => { document.hidden = true; (ouvintes.visibilitychange || []).forEach(f => f()); };
  juiz.voltar = () => { document.hidden = false; (ouvintes.visibilitychange || []).forEach(f => f()); };
  juiz.tetoSalvo = () => JSON.parse(store[juiz.QKEY] || '{}').tetoAuto;
  juiz.aviso = aviso;
  return juiz;
}
t('não cai na subida (inicial, lenta, histerese, nunca sobe sozinho) e nunca viu FPS bom cai após carência longa', () => {
  { // subida inicial: FPS sobe de baixo para 48 e NÃO cai (regressão G52)
    const j = novoJuiz('medio');
    j.alimentar(8, 4); j.alimentar(14, 4); j.alimentar(22, 3); j.alimentar(35, 2);
    j.alimentar(48, 20);
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.tetoSalvo(), undefined);
    assert.equal(j.aviso.textContent, '');
  }
  { // subida lenta: 18 s abaixo de 32, depois 48, e NÃO cai
    const j = novoJuiz('medio');
    j.alimentar(12, 12); j.alimentar(24, 6); j.alimentar(48, 15);
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.tetoSalvo(), undefined);
  }
  { // histerese: faixa 28–31 não acumula queda
    const j = novoJuiz('medio');
    j.alimentar(48, 16); j.alimentar(30, 20);
    assert.equal(j.S.qualidade, 'medio');
  }
  { // nunca sobe sozinho: baixo com 60 FPS continua baixo
    const j = novoJuiz('baixo');
    j.alimentar(60, 40);
    assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.tetoSalvo(), undefined);
  }
  { // nunca viu FPS bom e segue baixo: cai depois da carência longa
    const j = novoJuiz('medio');
    j.alimentar(20, 29); assert.equal(j.S.qualidade, 'medio');
    j.alimentar(20, 10); assert.equal(j.S.qualidade, 'baixo');
  }
});
t('queda sustentada cai, persiste teto, avisa e cooldown segura a segunda', () => {
  { // FPS baixo sustentado após a carência cai, persiste teto e avisa
    const j = novoJuiz('medio');
    j.alimentar(48, 16); assert.equal(j.S.qualidade, 'medio');
    j.alimentar(20, 5); assert.equal(j.S.qualidade, 'medio'); // ainda não sustentou ~6 s
    j.alimentar(20, 5);
    assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.tetoSalvo(), 'baixo');
    assert(j.aviso.textContent.includes('qualidade reduzida para Baixo'));
  }
  { // alto cai um degrau e o cooldown segura a segunda queda
    const j = novoJuiz('alto');
    j.alimentar(48, 16); j.alimentar(20, 8);
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.tetoSalvo(), 'medio');
    j.alimentar(20, 10); assert.equal(j.S.qualidade, 'medio'); // cooldown de 20 s
  }
});
t('soluço péssimo isolado não derruba; péssimo sustentado derruba', () => {
  const j = novoJuiz('medio');
  j.alimentar(48, 16); j.alimentar(10, 1); j.alimentar(48, 5);
  assert.equal(j.S.qualidade, 'medio');
  j.alimentar(10, 4); assert.equal(j.S.qualidade, 'baixo');
});
// --- Auditoria 2 (Claude, conferida contra 0873232) ---
t('auditoria2 saldo: alternância acumula, janela boa desconta 3, 20 FPS com janela boa cai', () => {
  { // alternância 27/29 acumula saldo e cai
    const j = novoJuiz('medio');
    j.alimentar(48, 16);
    for (let i = 0; i < 17; i++) { j.alimentarJanelas(27, 1); j.alimentarJanelas(29, 1); }
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.S.qRuins, 17);
    j.alimentarJanelas(27, 1);
    assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.tetoSalvo(), 'baixo');
  }
  { // janela boa desconta 3 do saldo, não zera tudo
    const j = novoJuiz('medio');
    j.alimentar(48, 16); j.alimentarJanelas(20, 10);
    assert.equal(j.S.qRuins, 10);
    j.alimentarJanelas(48, 1); assert.equal(j.S.qRuins, 7);
    j.alimentarJanelas(48, 3); assert.equal(j.S.qRuins, 0); // recuperação limpa
    assert.equal(j.S.qualidade, 'medio');
  }
  { // 20 FPS com janela boa a cada ~5 s cai eventualmente
    const j = novoJuiz('medio');
    j.alimentar(48, 16);
    j.alimentarJanelas(20, 14); j.alimentarJanelas(48, 1);
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.S.qRuins, 11);
    j.alimentarJanelas(20, 14); // saldo cruza 18 no meio do ciclo
    assert.equal(j.S.qualidade, 'baixo');
  }
});
t('escolha explicita nao cai: ?qualidade=alto e manual alto ficam, sem teto', () => {
  { // ?qualidade=alto e pedido explicito de teste: juiz nao derruba
    const j = novoJuiz('medio', '?qualidade=alto'); // aparelho medio, teste alto
    assert.equal(j.S.qualidade, 'alto');
    j.alimentar(48, 16); j.alimentar(10, 30);
    assert.equal(j.S.qualidade, 'alto');
    assert.equal(j.tetoSalvo(), undefined);
    assert.equal(j.aviso.textContent, '');
  }
  { // clique manual salvo (manual=alto) idem, mesmo com FPS pessimo
    const store = { 'talaroa:qualidade:v1': JSON.stringify({ manual: 'alto' }) };
    const j = novoJuiz('medio', '', store);
    assert.equal(j.S.qualidade, 'alto');
    j.alimentar(48, 16); j.alimentar(10, 30);
    assert.equal(j.S.qualidade, 'alto');
    assert.equal(j.tetoSalvo(), undefined);
  }
  { // ?qualidade inválido não marca teste e teto grava normal
    const j = novoJuiz('medio', '?qualidade=banana');
    assert.equal(j.S.qualidade, 'medio');
    j.alimentar(48, 16); j.alimentar(20, 8);
    assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.tetoSalvo(), 'baixo');
  }
});
t('auditoria2/3: aba oculta não consome carência; voltar zera o julgamento', () => {
  const j = novoJuiz('medio');
  j.alimentar(48, 16); j.alimentar(20, 3); // saldo acumulado, sem cair
  assert(j.S.qRuins > 0);
  j.ocultar(); j.avancar(10 * 60 * 1000); j.voltar();
  assert.equal(j.S.qInicio, 0); assert.equal(j.S.qRuins, 0);
  assert.equal(j.S.qPessimos, 0); assert.equal(j.S.fpsWindowStart, 0);
  assert.equal(j.S.fpsFrames, 0);
  j.alimentar(20, 14); assert.equal(j.S.qualidade, 'medio'); // carência nova
  j.alimentar(20, 8); assert.equal(j.S.qualidade, 'baixo');  // sustentado cai
});
t('auditoria2/4: 2º degrau exige o dobro (normal e péssimo)', () => {
  { // 2º degrau exige o dobro de julgamento do 1º
    const j = novoJuiz('alto');
    j.alimentarJanelas(48, 50); j.alimentarJanelas(20, 18);
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.S.qQuedas, 1);
    j.alimentarJanelas(48, 61); // atravessa o cooldown de 20 s
    j.alimentarJanelas(20, 18); // limiar do 1º degrau: NÃO cai de novo ainda
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.S.qRuins, 18);
    j.alimentarJanelas(20, 17);
    assert.equal(j.S.qualidade, 'medio'); assert.equal(j.S.qRuins, 35);
    j.alimentarJanelas(20, 1);
    assert.equal(j.S.qualidade, 'baixo'); assert.equal(j.S.qQuedas, 2);
    assert.equal(j.tetoSalvo(), 'baixo');
  }
  { // 2º degrau péssimo também exige o dobro
    const j = novoJuiz('alto');
    j.alimentarJanelas(48, 50); j.alimentarJanelas(20, 18);
    assert.equal(j.S.qualidade, 'medio');
    j.alimentarJanelas(48, 61);
    j.alimentarJanelas(10, 9); // limiar péssimo do 1º degrau: segura
    assert.equal(j.S.qualidade, 'medio');
    j.alimentarJanelas(10, 9);
    assert.equal(j.S.qualidade, 'baixo');
  }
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
t('ensureFbo: MSAA recusado fica em cache, nao recria FBO todo frame', () => {
  const trechoFbo = src.slice(src.indexOf('let fbo = null'), src.indexOf('function frame'));
  let checks = 0, criados = 0, apagados = 0;
  const gl = new Proxy({}, { get: (o, k) => {
    if (k === 'getExtension') return () => null;
    if (k === 'getParameter') return () => 4; // MAX_SAMPLES
    // base completa, MSAA incompleto (GPU recusa o formato)
    if (k === 'checkFramebufferStatus')
      return () => (++checks === 1 ? 'COMPLETO' : 'INCOMPLETO');
    if (k === 'FRAMEBUFFER_COMPLETE') return 'COMPLETO';
    if (String(k).startsWith('delete')) return () => { apagados++; };
    if (String(k).startsWith('create')) return () => { criados++; return {}; };
    return typeof k === 'string' && k === k.toUpperCase() ? k : () => {};
  }});
  const { ensureFbo, resolverMsaa } = eval(trechoFbo + ';({ensureFbo, resolverMsaa})');
  assert.equal(ensureFbo(1920, 1080, 4), true); // cena na textura, sem MSAA
  const criados1 = criados, apagados1 = apagados, checks1 = checks;
  assert.equal(ensureFbo(1920, 1080, 4), true);
  assert.equal(ensureFbo(1920, 1080, 4), true);
  // regressao 26/12: fboSamples zerado na recusa recriava tudo por frame
  assert.equal(criados, criados1); assert.equal(apagados, apagados1);
  assert.equal(checks, checks1);
  resolverMsaa(); // sem MSAA: no-op, sem erro
});
console.log(pass+' testes de qualidade verdes');
