import fs from 'node:fs'; import assert from 'node:assert';
// LOD com impostores: extrai QUAL + bloco puro real do main.js (sentinelas),
// com math.js antes, como o build concatena. Sem DOM/WebGL.
const math = fs.readFileSync(new URL('./src/math.js', import.meta.url), 'utf8');
const src = fs.readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
const ini = src.indexOf('// LOD_PURO_INICIO'), fim = src.indexOf('// LOD_PURO_FIM');
assert(ini >= 0 && fim > ini, 'sentinelas do bloco LOD sumiram');
const trecho = src.slice(src.indexOf('const QUAL'), src.indexOf('const QKEY')) + src.slice(ini, fim);
const { QUAL, lodFracao, lodImpostor, decisaoLod, lodPluma, PLUMA_PISO } =
  eval(math + trecho + ';({QUAL, lodFracao, lodImpostor, decisaoLod, lodPluma, PLUMA_PISO})');
let pass = 0; const t = (n, f) => { f(); pass++; console.log('✓', n); };
const niveis = ['baixo', 'medio', 'alto'];

t('LOD: contrato, fronteiras, monotonicidade, ordem dos níveis, sem pop, orçamento G52 e calibração', () => {
  { // contrato: anel/fracao/impostor validos e deterministicos
    const antes = JSON.stringify(QUAL);
    for (const nv of niveis) for (const d of [0, 170, 500, 950, 1400, 5000]) {
      const a = decisaoLod(d, nv), b = decisaoLod(d, nv);
      assert.deepEqual(a, b);
      assert([0, 1, 2].includes(a.anel));
      assert(a.fracao >= 0 && a.fracao <= 1 && a.impostor >= 0 && a.impostor <= 1);
      assert.equal(a.visivel, a.fracao > 0);
      assert.equal(a.anel, a.fracao >= 1 ? 2 : a.fracao > 0 ? 1 : 0);
    }
    assert.equal(JSON.stringify(QUAL), antes, 'decisaoLod mutou QUAL');
    assert.equal(decisaoLod(NaN, 'baixo').fracao, 0);
    assert.equal(decisaoLod(Infinity, 'alto').visivel, false);
    assert.equal(decisaoLod(-50, 'baixo').fracao, 1);
  }
  { // fronteiras: cheio ate lodPerto, piso em lodLonge, zero em lodSome
    for (const nv of niveis) {
      const q = QUAL[nv];
      assert(q.lodPerto < q.lodLonge && q.lodLonge < q.lodSome, nv + ' aneis fora de ordem');
      assert.equal(lodFracao(q.lodPerto, q), 1);
      assert(Math.abs(lodFracao(q.lodLonge, q) - q.lodPiso) < 1e-9, nv + ' piso');
      assert.equal(lodFracao(q.lodSome, q), 0);
      assert.equal(lodFracao(q.lodSome + 500, q), 0);
      assert.equal(lodImpostor(q.lodPerto, q), 0);
      assert.equal(lodImpostor(q.lodLonge, q), 1);
    }
  }
  { // monotonicidade: mais longe nunca e mais detalhe
    for (const nv of niveis) {
      let fAnt = 1, iAnt = 0, oculto = false;
      for (let d = 0; d <= 2200; d += 5) {
        const f = lodFracao(d, QUAL[nv]), i = lodImpostor(d, QUAL[nv]);
        assert(f <= fAnt + 1e-12, `${nv} fracao subiu em ${d}`);
        assert(i >= iAnt - 1e-12, `${nv} impostor desceu em ${d}`);
        if (oculto) assert.equal(f, 0, `${nv} reapareceu em ${d}`);
        if (f === 0) oculto = true;
        fAnt = f; iAnt = i;
      }
    }
  }
  { // baixo mais agressivo que medio que alto em toda distancia
    for (const campo of ['lodPerto', 'lodLonge', 'lodSome', 'lodPiso'])
      assert(QUAL.baixo[campo] < QUAL.medio[campo] && QUAL.medio[campo] < QUAL.alto[campo], campo);
    let estrito = false;
    for (let d = 0; d <= 2200; d += 5) {
      const [b, m, a] = niveis.map(nv => lodFracao(d, QUAL[nv]));
      assert(b <= m && m <= a, `ordem quebrou em ${d}: ${b} ${m} ${a}`);
      if (b < a) estrito = true;
    }
    assert(estrito);
  }
  { // sem pop: fracao e impostor continuos (passo de 1 km muda pouco)
    for (const nv of niveis) {
      for (let d = 0; d <= 2200; d += 1) {
        assert(Math.abs(lodFracao(d + 1, QUAL[nv]) - lodFracao(d, QUAL[nv])) <= 0.02,
          `${nv} salto de fracao em ${d}`);
        assert(Math.abs(lodImpostor(d + 1, QUAL[nv]) - lodImpostor(d, QUAL[nv])) <= 0.02,
          `${nv} salto de impostor em ${d}`);
      }
    }
  }
  { // orcamento G52: vista geral e perto no Baixo desenham fracao contida
    // Perto de um sitio (dist ~240): celula do centro cheia.
    assert.equal(lodFracao(240, QUAL.baixo), 1);
    // Vista geral (camera a ~950 do centro): fracao bem abaixo do antigo 700/950.
    const geral = lodFracao(950, QUAL.baixo);
    assert(geral < 0.35, 'vista geral baixo ainda pesada: ' + geral);
    assert(lodFracao(950, QUAL.alto) > geral);
  }
  { // calibracao: zoom maximo Baixo nao le ilha careca, geral contida
    // Media da fracao nas 64 celulas 8x8 (centros -437,5..437,5), camera
    // como no frame: cam = centro + dist*(cos pitch*sin yaw, sin pitch, cos pitch*cos yaw).
    const media = (dist, pitch) => {
      const cam = [dist * Math.cos(pitch) * Math.sin(0.78), dist * Math.sin(pitch),
                   dist * Math.cos(pitch) * Math.cos(0.78)];
      let soma = 0;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++)
        soma += lodFracao(Math.hypot(-437.5 + 125 * i - cam[0], cam[1] - 8, -437.5 + 125 * j - cam[2]), QUAL.baixo);
      return soma / 64;
    };
    assert(media(1400, 1.45) >= 0.07, 'zoom maximo careca: ' + media(1400, 1.45));
    assert(media(950, 0.85) <= 0.27, 'vista geral pesada: ' + media(950, 0.85));
  }
});

t('pluma marco: piso garantido, nunca some, topo inteiro no Baixo', () => {
  for (const nv of niveis) {
    const lp = lodPluma(QUAL[nv]);
    for (const d of [950, 1400, 2500, 4000])
      assert(lodFracao(d, lp) >= PLUMA_PISO - 1e-6, `${nv} pluma abaixo do piso em ${d}`);
    assert.equal(QUAL[nv].pluma, 90, nv + ' pluma truncada');
  }
  let vivos = 0; for (let i = 0; i < 90; i++) if ((i * 0.6180339887) % 1 < PLUMA_PISO) vivos++;
  assert(vivos >= 54, 'hash da pluma no piso: ' + vivos + '/90');
});

// Bug real (23/12, passada pre-auditoria): a versao reusada dos planos
// lia m[12+j] (coluna de translacao) em vez de m[3+4j] (linha 3) e
// cullava esfera na frente da camera. Identidade mascara o erro;
// translacao nao.
t('frustum culling: esfera na frente fica, fora some (MVP transladado)', () => {
  const trecho = src.slice(src.indexOf('const planosReuso'),
    src.indexOf('let tintaCache'));
  const { planosFrustum, esferaVisivel } =
    eval(trecho + ';({planosFrustum, esferaVisivel})');
  const T = [1,0,0,0, 0,1,0,0, 0,0,1,0, -10,0,0,1]; // camera em x=10
  assert(esferaVisivel(planosFrustum(T), 10, 0, 0, 0.5), 'frente cullada');
  assert(!esferaVisivel(planosFrustum(T), 0, 0, 0, 0.5), 'fora ficou');
  assert(!esferaVisivel(planosFrustum(T), 10, 0, 30, 0.5), 'atras ficou');
});

console.log(pass + ' testes LOD verdes');
