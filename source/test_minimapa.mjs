// Minimapa (26/12/2026): so a logica que decide — projecao norte
// fixo, toque em cidade, sombra de relevo, cor do pixel e posicao
// sem cruzar botoes. Sem DOM/WebGL: o modulo nao toca document no load.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';
const src = readFileSync(new URL('./src/minimapa.js', import.meta.url), 'utf8');
const ctx = vm.createContext({});
vm.runInContext(src + ';globalThis.__M = TalaroaMinimapa._puro;', ctx);
const M = ctx.__M;
let pass = 0, fail = 0;
const t = (nome, f) => { try { f(); pass++; console.log('✓ ' + nome); }
  catch (e) { fail++; console.log('✗ ' + nome + ': ' + e.message); } };

t('projecao: norte pra cima, leste pra direita, inversa exata', () => {
  const vantapo = M.mundoParaFracao(298, -436); // NE: direita e topo
  assert(vantapo.fx > 0.5 && vantapo.fy < 0.15, JSON.stringify(vantapo));
  const mandlav = M.mundoParaFracao(-254, 294); // SO: esquerda e baixo
  assert(mandlav.fx < 0.3 && mandlav.fy > 0.7, JSON.stringify(mandlav));
  const volta = M.fracaoParaMundo(vantapo.fx, vantapo.fy);
  assert(Math.abs(volta.wx - 298) < 1e-9 && Math.abs(volta.wz + 436) < 1e-9);
});

t('toque escolhe a cidade perto e ignora toque no oceano', () => {
  const cidades = [{ nome: 'Mandlav', wx: -254, wz: 294 },
    { nome: 'Kuralis', wx: 233, wz: 95 }, { nome: 'Vantapo', wx: 298, wz: -436 }];
  const k = M.mundoParaFracao(233, 95);
  assert.equal(M.cidadePerto(cidades, k.fx + 0.01, k.fy, 0.08).nome, 'Kuralis');
  assert.equal(M.cidadePerto(cidades, 0.02, 0.02, 0.08), null);
  assert.equal(M.cidadePerto([], k.fx, k.fy, 0.08), null);
});

t('sombra de relevo: encosta p/ luz clareia, oposta escurece, com teto', () => {
  assert(M.sombraRelevo(-50, -50) > 1);
  assert(M.sombraRelevo(50, 50) < 1);
  assert.equal(M.sombraRelevo(-1e6, -1e6), 1.45);
  assert.equal(M.sombraRelevo(1e6, 1e6), 0.42);
});

t('cor do pixel: rio vira azul, costa escurece, neve no alto', () => {
  const rio = M.corPixel({ alt: 100, river: 0.9 }, [0.2, 0.5, 0.2], 0, 0, false);
  assert(rio[2] > rio[0] + 80, 'rio azul ' + rio);
  const mar = M.corPixel({ alt: -800, river: 0 }, [0.1, 0.5, 0.58], 0, 0, false);
  assert(mar[2] > mar[0] + 80 && mar[2] > mar[1], 'mar azul-marinho ' + mar);
  const plataforma = M.corPixel({ alt: -20, river: 0 }, [0.1, 0.5, 0.58], 0, 0, true);
  assert(plataforma[1] > mar[1] + 60, 'plataforma/borda clara ' + plataforma);
  const areia = M.corPixel({ alt: 10, river: 0 }, [0.2, 0.5, 0.2], 0, 0, false, true);
  assert(areia[0] > areia[2] + 60, 'costa areia ' + areia);
  const serra = M.corPixel({ alt: 2200, river: 0 }, [0.2, 0.5, 0.2], 0, 0, false);
  const varzea = M.corPixel({ alt: 150, river: 0 }, [0.2, 0.5, 0.2], 0, 0, false);
  assert(serra[0] > varzea[0] && serra[1] < varzea[1],
    'serra marrom vs varzea verde ' + serra + ' ' + varzea);
  const neve = M.corPixel({ alt: 4700, river: 0 }, [0.4, 0.4, 0.4], 0, 0, false);
  assert(neve[0] > 220 && neve[2] > 220, 'neve ' + neve);
});

t('posicao: abaixo do HUD; cruzando botao, desvia p/ candidato livre', () => {
  const hud = { left: 14, top: 72, right: 300, bottom: 200 };
  const livre = M.posicaoMini(hud, 48, 412, 915, []);
  assert.equal(livre.left, 14); assert.equal(livre.top, 208);
  // Avatar bem onde o icone nasceria: candidato 1 cruza, outro vence.
  const avatar = { left: 14, top: 208, right: 62, bottom: 256 };
  const desviado = M.posicaoMini(hud, 48, 412, 915, [avatar]);
  assert.equal(M.areaCruzada(desviado, avatar), 0,
    'sem cruzar o avatar: ' + JSON.stringify(desviado));
  // PC: 180px abaixo do HUD, dentro da tela.
  const pc = M.posicaoMini({ left: 14, top: 14, right: 374, bottom: 170 },
    180, 1920, 1080, []);
  assert.equal(pc.top, 178); assert(pc.bottom <= 1080);
});

t('local: limite 3x3 de 512 m ao redor da celula, acompanha o jogador', () => {
  const lim = M.limiteLocal({ cx: 0, cz: 0 }, 512);
  assert.equal(lim.ladoM, 1536);
  assert.equal(lim.x0, -768); assert.equal(lim.x1, 768);
  // Andou pra celula vizinha: a moldura anda junto (streaming).
  const lim2 = M.limiteLocal({ cx: 1, cz: -1 }, 512);
  assert.equal(lim2.x0, -256); assert.equal(lim2.z1, 256);
  // Praca no centro da vista; jogador na borda da celula autoral dentro.
  const praca = M.localParaFracao(0, 0, lim);
  assert(Math.abs(praca.fx - 0.5) < 1e-9 && Math.abs(praca.fy - 0.5) < 1e-9);
  const borda = M.localParaFracao(768, 0, lim);
  assert(borda.fx > 0.9 && borda.fx < 1, 'borda visivel com margem');
});

t('local: distancia a borda carregada e leitura do gate 1:1', () => {
  const lim = M.limiteLocal({ cx: 0, cz: 0 }, 512);
  assert.equal(M.distanciaBordaLocal(0, 0, lim), 768);
  assert.equal(M.distanciaBordaLocal(700, 0, lim), 68);
  assert(M.distanciaBordaLocal(900, 0, lim) < 0, 'fora da area carregada');
  const perto = M.leituraLocal(96, 88); // galpao da fibra
  assert(perto.dentroCheio && perto.restaCheioM > 9800);
  const longe = M.leituraLocal(12000, 0);
  assert(!longe.dentroCheio && longe.dentroRecorte, 'desfazendo');
  assert(!M.leituraLocal(40000, 0).dentroRecorte, 'fora do recorte');
});

t('local: modo do mapa — mini local no recorte, grande alterna, fora ilha', () => {
  assert.equal(M.modoMapa(true, false, 'ilha'), 'local');
  assert.equal(M.modoMapa(true, true, 'local'), 'local');
  assert.equal(M.modoMapa(true, true, 'ilha'), 'ilha');
  assert.equal(M.modoMapa(false, false, 'local'), 'ilha');
  assert.equal(M.modoMapa(false, true, 'local'), 'ilha');
});

t('campo entravel: gate 10/34 km, construido so onde marcado', () => {
  const k = M.campoEntravel({ nome: 'Kuralis',
    campo: { cheioKm: 10, zeroKm: 34, construido: true } });
  assert.equal(k.cheioKm, 10); assert.equal(k.zeroKm, 34);
  assert.equal(k.construido, true);
  const m = M.campoEntravel({ nome: 'Mandlav' });
  assert.equal(m.cheioKm, 10); assert.equal(m.zeroKm, 34);
  assert.equal(m.construido, false, 'reservado nao finge construido');
});

t('zoom: niveis com teto/piso e vista grampeada na extensao', () => {
  assert.equal(M.proximoZoom(1, 1), 1.7);
  assert.equal(M.proximoZoom(4.5, 1), 4.5);
  assert.equal(M.proximoZoom(1, -1), 1);
  const v = M.vistaZoom(500, 520, 2.8, 0); // jogador na borda
  assert(v.centro + v.meio <= 520 + 1e-9, 'vista nao sai do mapa');
  const c = M.vistaZoom(0, 520, 2.8, 0);
  assert.equal(c.centro, 0); assert(Math.abs(c.meio - 520 / 2.8) < 1e-9);
  assert(M.POI_CIDADE.Kuralis.includes('praça'));
  assert(M.POI_CIDADE.Mandlav.includes('porto'));
});

t('fronteiras: solida construida x tracejada reservada, marcos e rotulo', () => {
  const k = M.fronteiraCidade({ nome: 'Kuralis',
    campo: { cheioKm: 10, zeroKm: 34, construido: true } });
  assert.equal(k.traco, 'solido');
  assert.equal(k.cheioKm, 10); assert.equal(k.zeroKm, 34);
  assert.equal(k.marcos, 12);
  assert(k.rotulo.includes('fronteira Kuralis') &&
    k.rotulo.includes('construída'), k.rotulo);
  const v = M.fronteiraCidade({ nome: 'Vantapo' });
  assert.equal(v.traco, 'tracejado', 'reservada nao finge construida');
  assert(v.rotulo.includes('reservada'), v.rotulo);
});

t('favo: hex R38 pointy-top, praca central, rota Y', () => {
  assert.equal(M.FAVO_R, 38);
  const c = M.centroHexMapa(1, 0);
  assert(Math.abs(c.x - 65.818) < 0.01 && c.z === 0);
  const v = M.verticesHexMapa(0, 0, M.FAVO_R);
  assert(Math.abs(v[0][0]) < 1e-9 && Math.abs(v[0][1] - 38) < 1e-9,
    'vertice sul da praca');
  assert.deepEqual(M.ROTA_FAVO_MAPA[0], [0, 190]);
  assert.deepEqual(M.ROTA_FAVO_MAPA[M.ROTA_FAVO_MAPA.length - 1], [0, 38]);
});

console.log(`\n${pass} testes de minimapa verdes, ${fail} falhas`);
process.exit(fail ? 1 : 0);

