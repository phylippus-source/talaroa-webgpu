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
  assert(src.includes('0.44 - 0.28 * k'));assert(src.includes('[0.08, 0.32, 0.55'));
  // patch de perto le a MESMA paleta do mesh global (senao a cor muda ao aproximar)
  assert(src.includes('[0.44 - 0.28 * kk, 0.55 - 0.05 * kk, 0.22]'));
  assert.equal((src.match(/\[0\.12, 0\.36, 0\.72\]/g)||[]).length,2)});
t('saturacao domada pos-grade: encosta rica sem fluorescente, rio azul sem ciano',()=>{
  // Replica o grade GLSL (extraido do fonte) e mede HSV das cores-chave.
  const g1=src.match(/saturacao\(c \* ([\d.]+), ([\d.]+)\)/);
  const g2=src.match(/c = saturacao\(c, ([\d.]+)\)/);
  assert(g1&&g2,'constantes do grade nao encontradas');
  const [exp,s1,s2]=[+g1[1],+g1[2],+g2[1]];
  const sat=(c,s)=>{const l=c[0]*0.2126+c[1]*0.7152+c[2]*0.0722;return c.map(v=>l+(v-l)*s)};
  const grade=c=>{c=sat(c.map(v=>v*exp),s1);
    c=c.map(v=>v*(2.51*v+0.03)/(v*(2.43*v+0.59)+0.14));
    c=sat(c,s2).map(v=>(v-0.5)*1.05+0.5);
    return c.map(v=>Math.pow(Math.min(1,Math.max(0,v)),0.90))};
  const hsv=c=>{const mx=Math.max(...c),mn=Math.min(...c),d=mx-mn;let h=0;
    if(d>0){if(mx===c[0])h=60*(((c[1]-c[2])/d)%6);
      else if(mx===c[1])h=60*((c[2]-c[0])/d+2);else h=60*((c[0]-c[1])/d+4)}
    return [h<0?h+360:h,mx?d/mx:0,mx]};
  const grama=src.match(/\[(\d\.\d+) - (\d\.\d+) \* k, (\d\.\d+) - (\d\.\d+) \* k, (\d\.\d+)\]/);
  assert(grama,'formula da grama nao encontrada');
  const [r0,dr,g0,dg,b]=grama.slice(1).map(Number);
  for(let k=0;k<=1.001;k+=0.1){const [h,s,v]=hsv(grade([r0-dr*k,g0-dg*k,b]));
    assert(h>=68&&h<=142,`grama k=${k.toFixed(1)} matiz ${h.toFixed(0)} fora de 68..142`);
    assert(s<=0.66&&v<=0.76,`grama k=${k.toFixed(1)} fluorescente S=${s.toFixed(2)} V=${v.toFixed(2)}`);
    assert(s>=0.40&&v>=0.65,`grama k=${k.toFixed(1)} lavada S=${s.toFixed(2)} V=${v.toFixed(2)}`)}
  const rio=grade([0.12,0.36,0.72]),[hr,sr,vr]=hsv(rio);
  assert(hr>=196,`rio ciano eletrico: matiz ${hr.toFixed(0)} < 196`);
  assert(sr>=0.65&&sr<=0.82&&vr<=0.84,`rio fora da faixa viva S=${sr.toFixed(2)} V=${vr.toFixed(2)}`);
  assert(rio[2]-rio[1]>=0.18,'rio sem separacao azul-verde pos-grade');
  const oceano=grade([0.08,0.32,0.55]);
  assert(hsv(oceano)[1]<0.92&&Math.min(...oceano)>0.03,'oceano saturado/clipado pos-grade')});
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
