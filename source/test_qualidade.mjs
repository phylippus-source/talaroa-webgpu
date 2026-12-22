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
console.log(pass+' testes de qualidade verdes');
