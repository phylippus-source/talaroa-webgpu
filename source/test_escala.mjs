// Escala real do mapa (26/12/2026): casa 7-9 m, arvore 6-38 m, sem
// impostor que infla. Extrai o bloco puro real do main.js.
import fs from 'node:fs'; import assert from 'node:assert'; import vm from 'node:vm';
const src = fs.readFileSync(new URL('./src/main.js', import.meta.url), 'utf8');
const ini = src.indexOf('ESCALA_REAL_INICIO'), fim = src.indexOf('ESCALA_REAL_FIM');
assert(ini >= 0 && fim > ini, 'sentinelas de escala sumiram');
const C = vm.runInNewContext(src.slice(src.indexOf('const M_PARA_KM'), fim) +
  '\n;({ LARGURA_CASA_M, ALTURA_ARVORE_M, escalaCasaReal, larguraCasaM, tamanhoArvoreReal, alturaArvoreM })');
let pass = 0; const t = (n, f) => { f(); pass++; console.log('✓', n); };
t('casa do mapa: largura 7-9 m em todo tipo, escala ~0,001', () => {
  C.LARGURA_CASA_M.forEach(([base, varr], tipo) => {
    for (const larg of [base, base + varr]) {
      assert(larg >= 7 && larg <= 9, `tipo ${tipo}: ${larg} m`);
      const esc = C.escalaCasaReal(tipo, larg);
      assert(esc > 0.0008 && esc < 0.0017, `tipo ${tipo}: escala ${esc}`);
      assert(Math.abs(C.larguraCasaM(tipo, esc) - larg) < 1e-9);
    }
  });
});
t('arvore do mapa: altura 6-38 m em toda especie', () => {
  C.ALTURA_ARVORE_M.forEach(([base, varr], sp) => {
    for (const alt of [base, base + varr]) {
      assert(alt >= 6 && alt <= 38, `especie ${sp}: ${alt} m`);
      assert(Math.abs(C.alturaArvoreM(sp, C.tamanhoArvoreReal(sp, alt)) - alt) < 1e-9);
    }
  });
});
t('sem impostor que infla casa/arvore do mapa', () => {
  assert(!src.includes('impCasa'), 'impostor de casa voltou');
  assert(!src.includes('p.xz *= mix(1.0, 1.45, imp)'), 'impostor de arvore voltou');
  assert(src.includes('S.dist < 6 ? celulasArvores : []'), 'gate subpixel arvore sumiu');
});
t('relevo altura real 1:1, sem exagero 12x', () => {
  const w = fs.readFileSync(new URL('./src/world.js', import.meta.url), 'utf8');
  assert(w.includes('const ALT_TO_Y = 0.001;'), 'ALT_TO_Y nao e 1:1');
  assert(!w.includes('ALT_TO_Y = 0.012'), 'exagero 12x voltou');
});
t('patch escreve x, y e z (z fora de comentario: sem linha z=0)', () => {
  assert(/^\s*patchVerts\[n\] = wx; patchVerts\[n \+ 2\] = wz;/m.test(src),
    'atribuicao do z do patch sumiu ou caiu em comentario');
  assert(!/patchVerts\[n \+ 2\] = wz;.*patchVerts|anti z-fighting patchVerts/.test(src),
    'z do patch dentro de comentario de novo');
});
console.log(pass + ' testes de escala ok');
