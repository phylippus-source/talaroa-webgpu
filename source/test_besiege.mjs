import fs from 'node:fs'; import assert from 'node:assert';
const src = fs.readFileSync('src/main.js','utf8');
let pass=0; const t=(n,f)=>{f();pass++;console.log('✓',n)};
// QUAL com vento/casas crescentes
const trecho = src.slice(src.indexOf('const QUAL'), src.indexOf('function lerQualidadeSalva'));
const {QUAL}=eval(trecho+';({QUAL})');
t('vento e casas por nivel',()=>{assert.equal(QUAL.baixo.vento,0.3);assert.equal(QUAL.medio.vento,0.7);
  assert.equal(QUAL.alto.vento,1.0);assert.deepEqual([QUAL.baixo.casas,QUAL.medio.casas,QUAL.alto.casas],[24,48,80])});
t('nevoa limpa e grade unico, sem fog constante antiga',()=>{
  assert(src.includes('vec3 nevoa(vec3 col, vec3 wpos)'));
  assert(src.includes('vec3 grade(vec3 c)'));
  assert(!src.includes('fog*0.6'));
  assert(src.includes('const gGrade = usePost ? 0 : 1'))});
t('paleta diorama e praia',()=>{assert(src.includes('[0.96, 0.80, 0.52]'));
  assert(src.includes('0.62 - 0.46 * k'));assert(src.includes('[0.04, 0.30, 0.55'))});
t('atlas procedural ligado',()=>{assert(src.includes('criarAtlasTexturas(gl, S.qualidade)'));
  assert(src.includes('amostraAtlas(vec2(0.0,0.5),vuv'))});
t('geometria da casa: 66 vertices, UV no atlas',()=>{
  const bloco = src.slice(src.indexOf('const TILE'), src.indexOf('const casaVbo'));
  const {casaPos,casaUv}=eval(bloco+';({casaPos,casaUv})');
  assert.equal(casaPos.length/3,66); assert.equal(casaUv.length/2,66);
  assert(casaUv.every(v=>v>=0&&v<=1))});
t('vegetacao diorama: tronco, variacao, rajada',()=>{
  assert(src.includes('gl_InstanceID'));assert(src.includes('corTronco'));
  assert(src.includes('rajada'));assert(src.includes('gl.uniform1f(treeU.modo, 0)'))});
console.log(pass+' testes Besiege verdes');
