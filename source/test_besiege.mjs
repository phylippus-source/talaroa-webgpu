import fs from 'node:fs'; import assert from 'node:assert';
const src = fs.readFileSync('src/main.js','utf8');
const worldSrc = fs.readFileSync('src/world.js','utf8');
const {corTerrenoBase, mascaraFibra, pesoFoz} = eval(fs.readFileSync('src/math.js','utf8') + worldSrc + ';({corTerrenoBase, mascaraFibra, pesoFoz})');
let pass=0; const t=(n,f)=>{f();pass++;console.log('✓',n)};
// QUAL com vento/casas crescentes
const trecho = src.slice(src.indexOf('const QUAL'), src.indexOf('function lerQualidadeSalva'));
const {QUAL,tomUmido,focoFeixe,intensidadeFeixe,mascarasTerreno,
  hashCasa,progressoCasa,crescimentoModulo,estagioCasa,varianteAnexo,alturaCasa,ESTAGIOS_CASA}=eval(
  fs.readFileSync('src/math.js','utf8')+trecho+
  ';({QUAL,tomUmido,focoFeixe,intensidadeFeixe,mascarasTerreno,hashCasa,progressoCasa,crescimentoModulo,estagioCasa,varianteAnexo,alturaCasa,ESTAGIOS_CASA})');
t('vento e casas por nivel',()=>{assert.equal(QUAL.baixo.vento,0.3);assert.equal(QUAL.medio.vento,0.7);
  assert.equal(QUAL.alto.vento,1.0);assert.deepEqual([QUAL.baixo.casas,QUAL.medio.casas,QUAL.alto.casas],[24,48,80])});
t('nevoa limpa e grade unico, sem fog constante antiga',()=>{
  assert(src.includes('vec3 nevoa(vec3 col, vec3 wpos)'));
  assert(src.includes('vec3 grade(vec3 c)'));
  assert(!src.includes('fog*0.6'));
  assert(src.includes('const gGrade = usePost ? 0 : 1'))});
t('paleta diorama e praia: cor base unica em world.js',()=>{
  assert(worldSrc.includes('[0.96, 0.80, 0.52]')); // praia
  assert(src.includes('[0.08, 0.32, 0.55')); // oceano distante
  // mesh global E patch chamam a MESMA funcao (sem paleta duplicada/costura)
  assert.equal((src.match(/corTerrenoBase\(/g)||[]).length,2);
  assert(!src.includes('0.44 - 0.28'),'paleta duplicada antiga de volta no main');
  assert.equal((worldSrc.match(/\[0\.12, 0\.36, 0\.72\]/g)||[]).length,1)});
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
  // Grama+mata assada reais via corTerrenoBase em ponto neutro (sem bioma
  // forte), varrendo umidade: mata umida escura e de proposito (V menor).
  for(let moist=0.25;moist<=0.751;moist+=0.05){const [h,s,v]=hsv(grade(corTerrenoBase(300,moist,0,0,300)));
    assert(h>=68&&h<=142,`grama moist=${moist.toFixed(2)} matiz ${h.toFixed(0)} fora de 68..142`);
    assert(s<=0.66&&v<=0.76,`grama moist=${moist.toFixed(2)} fluorescente S=${s.toFixed(2)} V=${v.toFixed(2)}`);
    assert(s>=0.40&&v>=0.55,`grama moist=${moist.toFixed(2)} lavada S=${s.toFixed(2)} V=${v.toFixed(2)}`)}
  const rio=grade([0.12,0.36,0.72]),[hr,sr,vr]=hsv(rio);
  assert(hr>=196,`rio ciano eletrico: matiz ${hr.toFixed(0)} < 196`);
  assert(sr>=0.65&&sr<=0.82&&vr<=0.84,`rio fora da faixa viva S=${sr.toFixed(2)} V=${vr.toFixed(2)}`);
  assert(rio[2]-rio[1]>=0.18,'rio sem separacao azul-verde pos-grade');
  const oceano=grade([0.08,0.32,0.55]);
  assert(hsv(oceano)[1]<0.92&&Math.min(...oceano)>0.03,'oceano saturado/clipado pos-grade')});
t('atlas procedural ligado',()=>{assert(src.includes('criarAtlasTexturas(gl, S.qualidade)'));
  assert(src.includes('amostraAtlas(vec2(0.0,0.5),vuv'))});
t('geometria da casa modular: 294 vertices, 5 modulos, UV no atlas',()=>{
  const bloco = src.slice(src.indexOf('const TILE'), src.indexOf('const casaVbo'));
  const {casaPos,casaUv,casaMod}=eval(bloco+';({casaPos,casaUv,casaMod})');
  assert.equal(casaPos.length/3,294); assert.equal(casaUv.length/2,294);
  assert.equal(casaMod.length,294);
  // fundacao/estrutura/cobertura/varanda/silo: nenhum modulo vazio
  assert.deepEqual([0,1,2,3,4].map(m=>casaMod.filter(v=>v===m).length),[42,108,18,54,72]);
  assert(casaUv.every(v=>v>=0&&v<=1))});
t('vegetacao diorama: tronco, variacao, rajada',()=>{
  assert(src.includes('gl_InstanceID'));assert(src.includes('corTronco'));
  assert(src.includes('rajada'));assert(src.includes('gl.uniform1f(treeU.modo, 0)'))});
t('fibra: mascara na varzea, fora na vila, terra nunca azul-dominante',()=>{
  assert(mascaraFibra(400,0.76,260,60)>0.5,'talhao nao acende na varzea de Kuralis');
  assert(mascaraFibra(337,0.76,232.7,95.3)<0.05,'talhao sobre a vila');
  for(let wx=-480;wx<480;wx+=24)for(let wz=-480;wz<480;wz+=24)
    for(const alt of [40,300,900,1600]){const c=corTerrenoBase(alt,0.7,0,wx,wz);
      assert(c[2]-c[0]<=0.10,`terra confundivel com agua em ${wx},${wz},${alt}: ${c}`)}});
t('agua Gerstner/glitter/espuma: mesmo programa, sem draw call novo',()=>{
  // Vertex desloca so mar dentro do mapa (rio e quad +-4000 parados);
  // fragmento deriva normal analitica, glitter do sol e espuma margem/quebra.
  assert(src.includes('ondaGerstner(pos.xz,vec2(-0.7071,-0.7071),0.20'));
  assert(src.includes('pos.y<0.10 && abs(pos.x)<520.0'));
  assert(src.includes('vec3 derivadaOnda('));
  assert(src.includes('pow(ndh,260.0)')); // glitter fechado
  assert(src.includes('float margem=')&&src.includes('float quebra='));
  assert(src.includes('float raso=clamp((vcol.g-0.32)/0.20')); // profundidade pela cor do bioma
  assert(src.includes('if(vento>0.5) onda+=derivadaOnda')); // Baixo pula a 4a onda
  assert(src.includes('gl.uniform1f(terrainU.vento, QUAL[S.qualidade].vento)'));
  assert(src.includes('-4000, -0.50, -4000')); // oceano sob o fundo clampado
  assert(!src.includes('foam*0.35'),'espuma de noise antiga de volta');
  assert.equal((src.match(/gl\.draw/g)||[]).length,10,'draw call novo na agua')});
t('luz: feixe na fatia de Kuralis, ceu pelo raio real, sem draw call novo',()=>{
  // Intensidade por nivel (lida viva no frame: queda automatica reduz).
  assert.deepEqual([QUAL.baixo.luz,QUAL.medio.luz,QUAL.alto.luz],[0.5,0.8,1.0]);
  assert(src.includes('const luz = QUAL[S.qualidade].luz'));
  // Tom quente-umido so no barlavento: vila de Kuralis x savana x capital NW.
  assert(tomUmido(232.7,95.3)>0.9,'tom umido nao acende em Kuralis');
  assert(tomUmido(311.1,-70.7)<0.3,'savana de Suralis lavada pelo tom umido');
  assert(tomUmido(-24.7,-123.7)<0.05,'capital NW lavada pelo tom umido');
  const mata=[0.09,0.29,0.15], seca=[0.60,0.54,0.24], agua=[0.09,0.50,0.54];
  const base={dist:120,alturaY:3,dotSol:0.47,nevoa:0.2,luz:QUAL.baixo.luz}; // vista 6, contra a luz
  const contra=intensidadeFeixe({...base,col:mata,foco:focoFeixe(232.7,95.3)});
  const salpicada=intensidadeFeixe({...base,dotSol:-0.34,col:mata,foco:focoFeixe(232.7,95.3)});
  assert(contra>0.15&&salpicada>0&&contra>2*salpicada,'forward scattering sem piso de salpicada');
  assert(Math.abs(intensidadeFeixe({...base,col:mata,foco:focoFeixe(232.7,95.3),luz:1})-2*contra)<1e-9,
    'Alto nao e o dobro do Baixo');
  assert(intensidadeFeixe({...base,col:seca,foco:focoFeixe(311.1,-70.7)})<contra/5,'feixe lava bioma seco');
  assert(intensidadeFeixe({...base,col:agua,foco:focoFeixe(232.7,95.3)})<contra/10,'feixe sobre agua (glitter ja cobre)');
  assert.equal(intensidadeFeixe({...base,dist:900,col:mata,foco:1}),0,'feixe na vista geral');
  assert.equal(intensidadeFeixe({...base,alturaY:40,col:mata,foco:1}),0,'feixe na serra/neve');
  const maxBaixo=intensidadeFeixe({dist:60,alturaY:0,dotSol:1,col:mata,foco:1,nevoa:1,luz:QUAL.baixo.luz});
  assert(maxBaixo*0.32<=0.12,'aditivo do Baixo estoura o teto pre-grade');
  // Ceu: raio real da camera + disco/halo em SOL_DIR + horizonte unico.
  assert.equal((src.match(/vec3 corHorizonte/g)||[]).length,1,'horizonte duplicado nevoa/ceu');
  assert(src.includes('vec3 dir=normalize(uFwd+uRight*(uv.x*uAspect*uTanFov)+uUp*(uv.y*uTanFov))'));
  assert(src.includes('float disco=smoothstep(0.99955,0.99985,cosSol)'));
  assert(!src.includes('vec2(-0.55,0.55'),'sol fixo em espaco de tela de volta');
  assert(src.includes('float lacunaCopa(vec3 wpos)'));
  assert(src.includes('if (uLuz > 0.65) onda ='),'Baixo pagando a 2a oitava do feixe');
  assert.equal((src.match(/gl\.draw/g)||[]).length,10,'draw call novo na luz')});
t('terreno: rocha por declive, margem por altura, neve segura, sem draw call novo',()=>{
  // Detalhe contido por nivel (lido vivo no frame).
  assert.deepEqual([QUAL.baixo.terreno,QUAL.medio.terreno,QUAL.alto.terreno],[0.7,0.9,1.0]);
  assert(src.includes('gl.uniform1f(terrainU.terreno, QUAL[S.qualidade].terreno)'));
  assert(src.includes('if(uTerreno>0.65) detT='),'Baixo pagando a oitava extra do terreno');
  // Rocha exposta: nada no plano, sobe suave com o declive, teto contido
  // (sem mancha dura), e a neve do Kura suprime onde ela segura.
  const plano=mascarasTerreno({declive:0.05,alt:600,neve:0,foz:0});
  const encosta=mascarasTerreno({declive:0.45,alt:600,neve:0,foz:0});
  const parede=mascarasTerreno({declive:0.9,alt:600,neve:0,foz:0});
  assert.equal(plano.rocha,0,'rocha exposta no plano');
  assert(encosta.rocha>0.3&&parede.rocha>encosta.rocha&&parede.rocha<=0.78,'rocha sem rampa/teto');
  let ant=0; for(let d=0;d<=1;d+=0.01){const r=mascarasTerreno({declive:d,alt:600,neve:0,foz:0}).rocha;
    assert(r>=ant-1e-12&&r-ant<0.05,'salto de rocha por declive'); ant=r}
  assert(mascarasTerreno({declive:0.9,alt:3600,neve:0.97,foz:0}).rocha<parede.rocha*0.25,
    'neve nao segura a rocha no topo');
  assert.equal(mascarasTerreno({declive:0.9,alt:4,neve:0,foz:0}).rocha,0,'rocha sobre a praia');
  // Margem: molhado so junto a linha d'agua, areia franja ate ~52 m e
  // some terra adentro; foz NE (lama) recebe menos areia clara.
  assert(mascarasTerreno({declive:0,alt:2,neve:0,foz:0}).molhado>0.7,'sem faixa molhada na margem');
  assert.equal(mascarasTerreno({declive:0,alt:40,neve:0,foz:0}).molhado,0,'molhado terra adentro');
  assert(mascarasTerreno({declive:0,alt:14,neve:0,foz:0}).areia>0.4,'sem franja de areia');
  assert.equal(mascarasTerreno({declive:0,alt:120,neve:0,foz:0}).areia,0,'areia no interior');
  assert(pesoFoz(335.9,-342.9)>0.9&&pesoFoz(232.7,95.3)<0.05,'peso da foz fora do lugar');
  assert(mascarasTerreno({declive:0,alt:14,neve:0,foz:1}).areia
    < mascarasTerreno({declive:0,alt:14,neve:0,foz:0}).areia*0.7,'areia clara sobre a lama da foz');
  // aMat identico nos dois meshes + oceano fora do material de terra.
  assert(src.includes('layout(location=2) in vec4 aMat'));
  assert(src.includes('patchMats[m] = altCor ? altCor[5] : 0'));
  assert(src.includes('mats.push(altCor ? altCor[5] : 0, alt, altCor ? altCor[4] : 0, pesoFoz(wx, wz))'));
  assert(src.includes('oceanMbo'));
  assert.equal((src.match(/gl\.draw/g)||[]).length,10,'draw call novo no terreno')});
t('construcao modular: estagio por hash+epoca, anexo, colisao, sem draw call novo',()=>{
  // Epoca 0 = so terreno; epoca 1 = todas prontas; no meio, mistura real.
  const hashes=Array.from({length:256},(_,i)=>i/256);
  assert(hashes.every(h=>progressoCasa(h,0)===0&&progressoCasa(h,1)===1));
  assert(hashes.every(h=>estagioCasa(h,0)===0&&estagioCasa(h,1)===5));
  assert.deepEqual(ESTAGIOS_CASA,['terreno','fundação','estrutura','cobertura','anexo','pronta']);
  const meio=new Set(hashes.map(h=>estagioCasa(h,0.55)));
  assert(meio.size>=4,'epoca media sem mistura de estagios: '+[...meio]);
  for(const h of hashes){let ant=-1;for(let e=0;e<=1.001;e+=0.02){
    const p=progressoCasa(h,e);assert(p>=ant&&p>=0&&p<=1,'progresso nao monotonico');ant=p}}
  // Janelas dos modulos: fundacao pronta antes da cobertura nascer,
  // anexo so no fim, tudo 0 no terreno e 1 na pronta.
  assert.equal(crescimentoModulo(0.25,0),1); assert.equal(crescimentoModulo(0.55,2),0);
  assert.equal(crescimentoModulo(0.79,3),0); assert.equal(crescimentoModulo(0.79,4),0);
  for(let m=0;m<5;m++){assert.equal(crescimentoModulo(0,m),0);assert.equal(crescimentoModulo(1,m),1)}
  // Hash da posicao: estavel, em [0,1), quantizado p/ float32 exato.
  for(const [x,z] of [[232.7,95.3],[0,0],[-311.1,70.7]]){
    const h=hashCasa(x,z);assert(h>=0&&h<1&&h===hashCasa(x,z));
    assert(Math.abs(h*256-Math.round(h*256))<1e-9,'hash nao quantizado')}
  // Anexo: varanda ~42%, silo ~16%, resto sem anexo (orcamento visual).
  const cont={varanda:0,silo:0,nenhum:0};
  for(const h of hashes) cont[varianteAnexo(h)||'nenhum']++;
  assert(cont.varanda>90&&cont.varanda<125&&cont.silo>28&&cont.silo<55&&cont.nenhum>90,
    'variantes fora do orcamento: '+JSON.stringify(cont));
  // Colisao acompanha a obra: terreno livre, fundacao baixa, pronta 4,9.
  assert(hashes.every(h=>alturaCasa(h,0)===0));
  assert(hashes.every(h=>Math.abs(alturaCasa(h,1)-4.9)<1e-9),'pronta nao volta a 4,9');
  assert(alturaCasa(0,0.09)<0.7&&alturaCasa(0,0.09)>0.4,'fundacao com altura de parede');
  for(const h of hashes){let ant=0;for(let e=0;e<=1.001;e+=0.02){
    const a=alturaCasa(h,e);assert(a>=ant-1e-12,'altura de colisao regrediu');ant=a}}
  // GLSL espelha as constantes puras; hash vai em inst2.w sem RNG novo.
  assert(src.includes('layout(location=5) in float aMod'));
  assert(src.includes('uniform float uEpoca'));
  assert(src.includes('clamp((uEpoca-hash*0.55)/0.45,0.0,1.0)'));
  assert(src.includes('smoothstep(0.22,0.58,obra)')&&src.includes('smoothstep(0.80,1.00,obra)'));
  assert(src.includes('fract(hash*13.73+0.37)'));
  assert(src.includes('0.90+rnd()*0.18, hashCasa(wx, wz))'),'hash fora de inst2.w');
  assert(src.includes('alturaCasa(hash, S.epoca)'),'colisao nao le o estagio');
  assert(src.includes('Anexo nao invade o vizinho'),'anexo pode invadir a casa vizinha');
  assert(src.includes('gl.uniform1f(casaU.epoca,S.epoca)'));
  assert(src.includes("get('epoca')")&&src.includes('function ajustarEpoca'));
  assert.equal((src.match(/gl\.draw/g)||[]).length,10,'draw call novo na construcao')});
console.log(pass+' testes Besiege verdes');
