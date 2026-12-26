import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('src/kuralis.js', import.meta.url), 'utf-8');
const puro = src.slice(src.indexOf('KURALIS_PURO_INICIO'), src.indexOf('// KURALIS_PURO_FIM'));
const C = vm.runInNewContext('//' + puro +
  ';({ FOTO_ALVO_KURALIS, ENTRADA_KURALIS, olharPrimeiraPessoa, especieArvoreKuralis, paletaCasaKuralis, ANEIS_FUNDO_KURALIS, exageroFundoKuralis, nevoaFundoKuralis, corFundoKuralis, suavizarAltFundoKuralis, calorSolKuralis })');
test('foto alvo fixa: praca, 14h, recorte pleno', () => {
  assert.equal(C.FOTO_ALVO_KURALIS.hora, 14);
  assert.equal(C.FOTO_ALVO_KURALIS.dist, 14);
  assert.equal(C.FOTO_ALVO_KURALIS.epoca, 1);
  assert.equal(C.FOTO_ALVO_KURALIS.pitch, 0.12); // horizonte no quadro
});
test('especies cobrem as 3 faixas sem sair de 0..2', () => {
  const vistas = new Set();
  for (let i = 0; i < 100; i++) vistas.add(C.especieArvoreKuralis(i / 100));
  assert.deepEqual([...vistas].sort(), [0, 1, 2]);
});
test('paleta sempre uma das 4 cores', () => {
  for (let i = 0; i < 100; i++)
    assert.equal(C.paletaCasaKuralis(i / 100).length, 3);
});
test('fundo: aneis crescem, exagero e nevoa monotonos com teto', () => {
  for (let i = 1; i < C.ANEIS_FUNDO_KURALIS.length; i++)
    assert.ok(C.ANEIS_FUNDO_KURALIS[i] > C.ANEIS_FUNDO_KURALIS[i - 1]);
  assert.equal(C.exageroFundoKuralis(550), 1);
  assert.equal(C.exageroFundoKuralis(30000), 1); // altura real 1:1, sem exagero
  assert.ok(C.nevoaFundoKuralis(600) < C.nevoaFundoKuralis(20000));
  assert.ok(C.nevoaFundoKuralis(45000) >= 0.80); // longe derrete no ceu, sem parede verde
  assert.ok(C.nevoaFundoKuralis(9000) < 0.65); // serra media ainda legivel
  assert.ok(C.nevoaFundoKuralis(600) <= 0.20); // serra legivel, nao cor do ceu
});
test('luz: sol esquenta com o tom sem estourar', () => {
  const seco = C.calorSolKuralis(0), umido = C.calorSolKuralis(1);
  assert.ok(umido[0] > seco[0] && umido[2] < seco[2]);
  assert.ok(umido.every(v => v > 0.4 && v < 1.35));
});

test('entrada 1a pessoa: avenida sul, olho 1,7 m, olhar p/ norte', () => {
  assert.equal(C.ENTRADA_KURALIS.x, 0);
  assert.equal(C.ENTRADA_KURALIS.z, 190);
  assert.equal(C.ENTRADA_KURALIS.olhoM, 1.7);
  const f = C.olharPrimeiraPessoa(0, 0);
  assert.ok(Math.abs(f[0]) < 1e-9 && Math.abs(f[2] + 1) < 1e-9); // norte
  assert.ok(C.olharPrimeiraPessoa(0, 0.3)[1] > 0); // pitchOlho sobe
});

test('fundo nunca branco: azul-verde escuro mesmo com neve clara', () => {
  const c = C.corFundoKuralis([0.95, 0.97, 1.0]);
  assert.ok(c.every(v => v < 0.45));
  assert.ok(c[1] > c[2] && c[2] > c[0]); // verde > azul, sem turquesa
});
test('inclinacao suave: entrada plena e altitude do fundo real 1:1', () => {
  assert.equal(C.ENTRADA_KURALIS.dist, 12); // DIST_MIN: recorte pleno, sem transicao
  assert.ok(Math.abs(C.suavizarAltFundoKuralis(10) - 10) < 0.01); // perto: identidade
  assert.equal(C.suavizarAltFundoKuralis(1000), 1000); // sem compressao/exagero
  assert.ok(C.suavizarAltFundoKuralis(2000) > C.suavizarAltFundoKuralis(1000)); // monotona
  assert.ok(C.suavizarAltFundoKuralis(-100) < 0);
});
test('height fog: vale baixo enevoa mais que encosta alta na mesma distancia', () => {
  const vale = alt => C.nevoaFundoKuralis(9000, alt);
  assert.ok(vale(100) - vale(2000) >= 0.05,
    `9 km: vale ${vale(100)} vs encosta ${vale(2000)}`);
  assert.ok(C.nevoaFundoKuralis(20000, 100) -
    C.nevoaFundoKuralis(20000, 2500) >= 0.05);
  assert.ok(C.nevoaFundoKuralis(20000, 100) > C.nevoaFundoKuralis(20000, 800));
  assert.ok(C.nevoaFundoKuralis(20000, 800) > C.nevoaFundoKuralis(20000, 2500));
});
test('height fog: longe baixo derrete, serra media legivel, perto nao apaga', () => {
  assert.ok(C.nevoaFundoKuralis(45000, 50) >= 0.80);
  assert.ok(C.nevoaFundoKuralis(45000, 150) >= 0.80);
  assert.ok(C.nevoaFundoKuralis(9000, 1500) < 0.65);
  assert.ok(C.nevoaFundoKuralis(9000, 1500) >= 0.40); // piso: serra nao vira parede verde
  assert.ok(C.nevoaFundoKuralis(600, 100) <= 0.25);
  assert.ok(C.nevoaFundoKuralis(1200, 100) <= 0.35);
  assert.ok(C.nevoaFundoKuralis(600, 100) < C.nevoaFundoKuralis(9000, 100));
  assert.ok(C.nevoaFundoKuralis(9000, 100) < C.nevoaFundoKuralis(45000, 100));
});
test('height fog: altitude opcional e extremos ficam em 0..1', () => {
  const semAlt = C.nevoaFundoKuralis(9000);
  assert.ok(Number.isFinite(semAlt) && semAlt >= C.nevoaFundoKuralis(9000, 3000));
  for (const alt of [-100, 0, 100, 1500, 3000, 4700])
    for (const dist of [0, 600, 9000, 45000]) {
      const f = C.nevoaFundoKuralis(dist, alt);
      assert.ok(Number.isFinite(f) && f >= 0 && f <= 1, `${dist} m / ${alt} m: ${f}`);
    }
});
test('height fog no shader: fator da mistura final depende de vpos.y', () => {
  const main = fs.readFileSync(new URL('src/main.js', import.meta.url), 'utf-8');
  const ini = main.indexOf('const fundoProg');
  const fim = main.indexOf('const fundoU', ini);
  assert.ok(ini >= 0 && fim > ini, 'fundoProg nao encontrado');
  const frag = main.slice(ini, fim).replace(/\/\/.*$/gm, '');
  const defs = new Map();
  for (const m of frag.matchAll(/\b(?:float|vec3)\s+(\w+)\s*=\s*([^;]+);/g))
    defs.set(m[1], m[2]);
  for (const m of frag.matchAll(/(?:^|[;\n])\s*([A-Za-z_]\w*)\s*(?:\+=|-=|\*=|\/=|=)\s*([^;]+);/g))
    defs.set(m[1], (defs.get(m[1]) || '') + ' ' + m[2]);
  const dependeAlt = (expr, vistos = new Set()) => {
    if (expr.includes('vpos.y')) return true;
    for (const nome of expr.match(/[A-Za-z_]\w*/g) || [])
      if (defs.has(nome) && !vistos.has(nome)) {
        vistos.add(nome);
        if (dependeAlt(defs.get(nome), vistos)) return true;
      }
    return false;
  };
  const mixIni = frag.indexOf('mix(base,');
  assert.ok(mixIni >= 0, 'mix final do fundo nao encontrado');
  let prof = 0, args = [''];
  for (let i = mixIni + 3; i < frag.length; i++) {
    const ch = frag[i];
    if (ch === '(') { prof++; if (prof > 1) args[args.length - 1] += ch; }
    else if (ch === ')') { prof--; if (prof === 0) break; args[args.length - 1] += ch; }
    else if (ch === ',' && prof === 1) args.push('');
    else args[args.length - 1] += ch;
  }
  assert.equal(args.length, 3);
  assert.ok(dependeAlt(args[2]),
    `fator de nevoa sem altitude: ${args[2].trim()}`);
});

test('prints Alto 26/12: chao nao e agua, fundo noite escurece, polen pequeno', () => {
  const main = fs.readFileSync(new URL('src/main.js', import.meta.url), 'utf-8');
  const limpa = main.indexOf('aguaLocal*=(1.0-rua)');
  const tanque = main.indexOf('aguaLocal=max(aguaLocal,mTanque');
  assert.ok(limpa >= 0 && tanque > limpa, 'aguaLocal limpo sob rua antes do tanque');
  assert.ok(main.includes('vcol*uAmbiente'), 'fundo multiplica ambiente (noite)');
  assert.ok(main.includes('mix(0.015, 0.035, seed.w)'), 'polen pequeno');
  assert.ok(main.includes('glitterFade'), 'mar longe sem pontilhado');
  assert.ok(main.includes('luminaria*uJanela'), 'poste acende a noite');
  const c = C.corFundoKuralis([0.17, 0.47, 0.21]);
  assert.ok(c[0] >= 0.14 && c[1] - c[0] <= 0.18, 'fundo dessaturado: ' + c);
});
