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

t('contrato: anel/fracao/impostor validos e deterministicos', () => {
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
});

t('fronteiras: cheio ate lodPerto, piso em lodLonge, zero em lodSome', () => {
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
});

t('monotonicidade: mais longe nunca e mais detalhe', () => {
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
});

t('baixo mais agressivo que medio que alto em toda distancia', () => {
  for (const campo of ['lodPerto', 'lodLonge', 'lodSome', 'lodPiso'])
    assert(QUAL.baixo[campo] < QUAL.medio[campo] && QUAL.medio[campo] < QUAL.alto[campo], campo);
  let estrito = false;
  for (let d = 0; d <= 2200; d += 5) {
    const [b, m, a] = niveis.map(nv => lodFracao(d, QUAL[nv]));
    assert(b <= m && m <= a, `ordem quebrou em ${d}: ${b} ${m} ${a}`);
    if (b < a) estrito = true;
  }
  assert(estrito);
});

t('sem pop: fracao e impostor continuos (passo de 1 km muda pouco)', () => {
  for (const nv of niveis) {
    for (let d = 0; d <= 2200; d += 1) {
      assert(Math.abs(lodFracao(d + 1, QUAL[nv]) - lodFracao(d, QUAL[nv])) <= 0.02,
        `${nv} salto de fracao em ${d}`);
      assert(Math.abs(lodImpostor(d + 1, QUAL[nv]) - lodImpostor(d, QUAL[nv])) <= 0.02,
        `${nv} salto de impostor em ${d}`);
    }
  }
});

t('culling honesto: quem apaga e o fade, nao a nevoa atual', () => {
  // Replica a nevoa GLSL real: dens 0.00038, teto 0.92, smoothstep(120,420).
  const dens = parseFloat(src.match(/float dens = ([\d.]+)/)[1]);
  const teto = parseFloat(src.match(/f = min\(f, ([\d.]+)\)/)[1]);
  const ss = (e0, e1, x) => { const u = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };
  const nevoa = d => Math.min((1 - Math.exp(-d * dens)) * ss(120, 420, d), teto);
  for (const nv of niveis) {
    const q = QUAL[nv];
    // No corte, fracao ja e 0: residuo visivel zero mesmo com nevoa fraca.
    assert.equal(lodFracao(q.lodSome, q), 0);
    assert((1 - nevoa(q.lodSome)) * lodFracao(q.lodSome, q) === 0);
    // E a nevoa sozinha NAO esconderia o corte (documenta a premissa):
    assert(nevoa(q.lodSome) < 0.9, nv + ': nevoa ficou forte, rever premissa');
  }
});

t('integracao: frame usa celulas/lodFracao, formula antiga sumiu', () => {
  assert(src.includes('celulasArvores'));
  assert(src.includes('decisaoLod(dCel, S.qualidade)'));
  assert(!src.includes('clamp(700 / S.dist'), 'LOD global antigo ainda presente');
  assert(src.includes('uLodTipo'), 'culling por hash nao ligado');
  // Mata assada mora na cor base unica (world.js), chamada pelos 2 meshes:
  const worldSrc = fs.readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
  assert(worldSrc.includes('0.42 * smoothstep(0.32, 0.75, moist)'), 'mata assada na cor base');
  assert.equal((src.match(/corTerrenoBase\(/g) || []).length, 2, 'cor base no global E no patch');
});

t('orcamento G52: vista geral e perto no Baixo desenham fracao contida', () => {
  // Perto de um sitio (dist ~240): celula do centro cheia.
  assert.equal(lodFracao(240, QUAL.baixo), 1);
  // Vista geral (camera a ~950 do centro): fracao bem abaixo do antigo 700/950.
  const geral = lodFracao(950, QUAL.baixo);
  assert(geral < 0.35, 'vista geral baixo ainda pesada: ' + geral);
  assert(lodFracao(950, QUAL.alto) > geral);
});

t('calibracao: zoom maximo Baixo nao le ilha careca, geral contida', () => {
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
  assert(src.includes('lodPluma(qLod)'), 'draw da pluma sem piso proprio');
});

console.log(pass + ' testes LOD verdes');
