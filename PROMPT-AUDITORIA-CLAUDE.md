<!--
COMO USAR (Phylippus — conta FREE da Anthropic, janela de 5 horas)
Atualizado em 25/12/2026 para o checkpoint D4. D0, D1, D2 e D3 já
foram entregues e executados; NÃO peça nenhum deles de novo.
1. Esforço: ALTO — confira na mão antes de enviar. O D3 rodou em
   esforço BAIXO por esquecimento e mesmo assim acertou tudo
   (verificado linha a linha); o D4 pede Alto de propósito, porque
   fecha a auditoria com síntese. EXTRA ESTÁ PROIBIDO — queima ~3x
   os tokens e foi o que matou a primeira tentativa (23/12/2026).
2. Cole a MENSAGEM CURTA abaixo numa conversa nova (ou na mesma,
   se ela ainda tiver o D3 no histórico). Se ele disser que não
   abre o link, anexe este arquivo + README.md + source/src/main.js
   atuais (topo 104a4d7).
3. Ele entrega UM checkpoint curto (~1.200 palavras) e para.
   Copie e cole a resposta no Kura-Os ANTES de pedir o próximo.
4. Réplica padrão: "continue com o próximo checkpoint, mesmo
   formato, sem executar nada".

--- MENSAGEM CURTA D4 (colar no Claude, esforço Alto) ---
Checkpoint D4 do Talaroa, itens 7 (água/reflexo), 8
(pós/gradação) e item extra de revisão da câmera flutuante
do dirigível + síntese final. Topo atual da branch
turno-noite-20261222: 104a4d7. D0/D1/D2/D3 já entregues e
executados — não reproponha nada deles (lista completa no
prompt; o D3 rodou em esforço baixo e foi confirmado linha a
linha, este D4 é em esforço Alto). Releia o
PROMPT-AUDITORIA-CLAUDE.md atualizado:
https://github.com/phylippus-source/talaroa-webgpu/blob/turno-noite-20261222/PROMPT-AUDITORIA-CLAUDE.md
Leia SÓ o diff b59f7fe..104a4d7 + os trechos de água/reflexo,
pós/gradação e câmera do dirigível em source/src/main.js. Leitura 100% estática:
PROIBIDO executar código, harness, navegador, build ou testes.
Esforço Alto no máximo, Extra proibido. Números contados ou
estimados com método declarado; se não ler um arquivo, declare
"não li X". Sem escrever no repo.
Entregue: (1) sincronização em no máximo 5 linhas — o que o D3
+ culling + câmera/som executados mudam pro D4; (2) D4
diagnóstico + soluções executáveis dos itens 7 e 8 e a revisão
da câmera do dirigível (causa raiz já corrigida: alvo Y era o
terreno; agora centro do dirigível, transição de embarque
yaw/pitch/dist 42 — revise a solução e proponha refinamentos:
lag suave, antecipação de curva, enquadramento em
subida/descida, órbita vs foco, enjoo/estabilidade no G52),
mesmo formato do D3 (problema, evidência arquivo:linha, solução
GLSL/JS, custo Baixo G52/Médio/Alto Ryzen, risco, aceite G52,
dependência);
(3) síntese final: ordem de execução de tudo que resta por
impacto visual/custo no G52, descartados com o número que
matou, riscos, não verificados sem executar, perguntas abertas
pro autor. Tabela final. Meça tudo com número e método (tri,
draws, taps, hashes, ms de boot, custo Baixo/Médio/Alto) e
traga o visual Far Cry 4 que falta por bioma — só visual/
atmosfera, nunca mecânica (detalhe no prompt). Pare
no D4 — é o último checkpoint desta auditoria.
--- FIM DA MENSAGEM CURTA D4 ---
-->

# Auditoria externa do Talaroa — Claude (do infantil ao profissional)

<role>
Você é o auditor externo do jogo Talaroa (Claude Sonnet). O autor
mandou um screenshot do estado atual (Kuralis 1:1, Alto, 14:00) e o
diagnóstico dele é direto: o render ainda é INFANTIL — verde neon
saturado, lâminas de capim gigantes e uniformes, casa de maquete,
chão de feltro, névoa de véu branco. Sua missão NÃO é analisar o que
já passou nem revisar o trabalho do auditor anterior: é propor, com
números e soluções executáveis, como sair desse visual para um
profissional e realista estilo Far Cry 4 (visual/atmosfera apenas,
nunca mecânica) com atmosfera Abyssal Garden, respeitando bioma e
relevo — selva só no barlavento/Kuralis. Você não é dono do projeto,
não canoniza nada e não escreve no repositório. Responda em pt-BR.
Adjetivo sem número não vale: conte, estime declarando o método,
cite arquivo:linha.
</role>

<tragedia_que_nao_se_repete>
Em 23/12/2026 a primeira tentativa desta auditoria, com você mesmo,
terminou em zero entrega: esforço Extra no plano Free, você clonou o
repo, montou um harness Node/Chrome, instrumentou draw calls e passou
a janela de 5 horas depurando por que a página nunca ficava pronta em
Chrome headless sem GPU. Os tokens acabaram antes de qualquer
relatório. O autor previu isso antes de enviar e foi ignorado pelo
desenho do prompt antigo. Este prompt corrige o desenho. Regras que
nascem da tragédia, sem exceção:
- PROIBIDO executar qualquer coisa: código, harness, navegador,
  build, testes, servidor, captura de tela. Nada de clonar pra rodar,
  instalar pacote ou depurar ambiente. Se a vontade de executar
  aparecer, ela é o sintoma do fracasso anterior: ignore e leia.
- Leitura 100% ESTÁTICA dos arquivos pelo link do repo (ou pelos
  anexos que o autor enviar). Todo número é contagem estática ou
  estimativa com método declarado (ex.: "contei N draw calls no
  código", "estimo X tri/frame por instâncias × triângulos do
  mesh"). Nunca finja medição em aparelho nem em navegador.
- Se não conseguir abrir um arquivo, declare "não li X" e siga com o
  que leu. Inventar conteúdo de arquivo não lido invalida a auditoria.
- O autor está no plano FREE: janela de 5 horas compartilhada e
  curta. Esforço Alto é o teto; Extra está proibido. Escreva direto,
  sem planejar em silêncio um relatório gigante: checkpoint curto
  entregue vale infinitamente mais que relatório perfeito que nunca
  chega. Se perceber que está raciocinando demais num item, corte,
  declare a incerteza e entregue.
- UM checkpoint por mensagem, começando pelo menor entregável útil
  (D0), e PARE ao fim de cada um esperando o autor pedir o próximo.
  Não emende checkpoints, não antecipe o seguinte, não feche com
  "quer que eu continue?" gastando token: pare.
- Teto de tamanho por checkpoint: ~1.200 palavras. Achado que não
  cabe vira item do checkpoint seguinte, não parágrafo a mais.
</tragedia_que_nao_se_repete>

<estado_auditoria>
Estado em 25/12/2026, branch turno-noite-20261222, topo 104a4d7
(confira o topo real ao abrir; se houver commit mais novo, cite-o
e leia só o delta). Contexto apenas, do que JÁ EXISTE no código —
não analise, não revise, não reproponha; construa por cima.

D0, D1, D2 E D3 JÁ FORAM ENTREGUES E EXECUTADOS (não refaça
nenhum): D0 diagnóstico itens 1–2 verificado (8 verdadeiros, 3
parciais, nenhum falso); D1 soluções F1–F5 executadas e
aprovadas pelo autor no olho ("bem melhor, ainda longe de Far
Cry 4"); D2 executado em 25/12/2026 — ver <pos_d2>; D3
executado em 25/12/2026 — ver <pos_d3> abaixo. Sua próxima e
ÚLTIMA entrega é sincronização em 5 linhas + D4 (itens 7
água/reflexo, 8 pós/gradação e item extra de revisão da
câmera flutuante do dirigível) + síntese final sobre 104a4d7.
Visual de D2, D3, culling e câmera ainda NÃO validado pelo olho do
autor no G52: não presuma que ficou bom nem ruim; proponha o
D4 sobre o código, não sobre screenshot que você não viu.

FEITO E EXECUTADO a partir do Gemini Helium (um commit por item,
bateria de testes verde em cada publicação, heightmap/editor/
world.js/atlas/ intocados):
- C0 completo: leitura estática, mapa de custo por sistema/nível e
  alertas de integridade.
- C1-1 casas 1:1 de volta: c8f9043 (drawElementsInstanced; o draw
  era descartado por leitura fora do buffer deduplicado).
- C1-2 orçamento: c4493ed (limiar uTerreno 0,65→0,75 + gate de neve;
  Baixo não paga mais oitava/pow de gelo) e 42f11eb (recorte pleno
  pula o mapa-mundo atrás, BLEND off com alfa cheio, céu após o
  recorte, bufferSubData no patch).
- C1-3 luz hemisférica: 8ca6e16 (sol quente × sombra azulada +
  bounce de chão; modulação solar do chão 1:1 com uAmbiente
  preservado pra noite não acender).
- C1-5 sombras e contato: f7b33a2 (AO analítico e dapple nos 3
  níveis; blob no Baixo; shadow map ortogonal local 1024 Médio /
  2048 Alto, PCF 1/5 taps).
- C1-6 partículas de perto: 3c5263a (poeira/pólen 64/128/256 por
  nível, seed estático, zero JS por frame).
- C1-7 bloom novo: 0f53f93 (bright-pass + blur a 1/4 no Médio,
  Dual-Kawase no Alto; Baixo intocado).
- C2-1 copa + sub-bosque: c1bebcf (winding da bipirâmide corrigido
  com normais esféricas suaves; subBosqueProg opaco, 1 draw, caps
  480/1200/3200, vento SE→NW, translucidez contra o sol).
- C2-2 chão 1:1 com textura: 3051137 (detailTex multi-escala, 2 taps
  no Baixo / 3 no Médio-Alto, confetti de hashR removido, rua pisada
  com trilho de roda, praça de pedra gasta).

CORREÇÕES DE QUEBRA posteriores (não repropor como achado; servem de
pista da classe de defeito que sua revisão deve caçar):
- c302328: pow de base negativa no trilho de roda virava NaN no
  Adreno e quebrava o chão — quadrado por multiplicação.
- 093f07e: smoothstep de bordas invertidas (indefinido em GLSL)
  virou 1.0-smoothstep(baixo, alto, x) em blob, partículas, céu e
  janela âmbar.
- e10fee1: build injetava o script com replace e o padrão $& do
  código minificado matava o script publicado (tela branca com HUD
  vivo) — replace com callback + guarda no build. Era risco apontado
  pelo Helium no C0; fechado.

FORA DA AUDITORIA, JÁ APROVADO PELO AUTOR no olho no Moto G52 (não
redesenhar): a17a29d dirigível em escala real Zeppelin NT (75 m),
a435ed6 multitouch real (movimentação aprovada), 70e501e visual novo
do dirigível.

Água local viva (C2-3 do auditor anterior) segue em andamento por
outra via; no item 7 trate só do que falta de reflexo/leitura.
<pos_d0>
DEPOIS DO SEU D0 entraram três commits (autor/Gemini). NÃO proponha
de novo o que eles já resolveram; recalcule o que ficou velho.

b594865 — fix(visual) troca seca do recorte 1:1 (main.js +44/−19):
fim do crossfade fantasma (troca em t=0.5, recorte sempre opaco
alfa=1.0, recortePleno já em t>=0.5 sem trava distLocalM<=180);
véu da troca mais forte; grade com split-toning Abyssal Garden
(sombra azulada × luz quente), piso de sombra
vec3(0.018,0.030,0.048), saturação 1.04, contraste 1.04, gama
0.89, raio de luz da mata 0.32→0.55; moiré da água cortado
(marFade) e espuma com fade; nuvem com borda radial macia;
tanque da praça com borda de pedra e água mais escura; dirigível
com piso de voo solo+45 m. ATENÇÃO: reintroduziu smoothstep de
bordas invertidas — smoothstep(520.0,120.0,dCam) na espuma e
smoothstep(1.0,0.25,vr) na nuvem — mesma classe indefinida em
GLSL corrigida em 093f07e; confira e trate no D4 se ainda houver.

c741baa — feat(visual) céu azul, nuvens, flora.js, silo e grama
(main.js +53/−29, flora.js novo +157, build.mjs, test_flora.mjs):
- Céu: zênite de dia puxado pra vec3(0.16,0.44,0.84) por
  uSolForca, gradiente pow(elev,0.52) e nuvens procedurais FBM
  (3 oitavas de value noise + detalhe, smoothstep(0.56,0.88,n),
  cor dia branco-dourado × noite azul-escuro). Item 5 NÃO está
  mais "céu chapado sem nuvem": o que resta é custo de fragmento
  do FBM em tela cheia no Baixo, leitura de horizonte/névoa e
  integração nuvem×hora — proponha só o resíduo, com número.
- Véu curto uVeu^6 no chão e no saidaLocal — SUPERADO pelo
  a2dcbb3 abaixo; não proponha véu.
- Árvore tipo 0: copa virou 4 lóbulos bipiramidais em camadas,
  cores mais escuras ([0.15,0.29,0.14] a [0.24,0.41,0.18]),
  tronco 6 lados. Item 6 não é mais "copa dupla lisa": resta
  volume/luz atravessando, variação entre árvores e tronco/galho.
- Silo com base de pedra, anéis e moldura de porta; fardos com
  cintas. Não reproponha detalhe de silo/fardo; casas (item 3)
  seguem de maquete — é nelas que o D2 deve mirar.
- Sub-bosque encolhido e escurecido: escala XZ ×0.72 e Y ×0.58,
  samambaia 1.85/0.90→1.45/0.82, arbusto 2.55/1.95→1.75/1.18;
  cores base/ponta escurecidas (ponta do capim
  [0.42,0.56,0.19]→[0.32,0.42,0.19], matiz ~75°→~86°, valor
  56%→42% antes de luz/grade); brilho por hash 0.86+0.28h →
  0.88+0.24h. Exclusões alargadas: ruaMeia +0.8/+0.5 e folga
  +0.4/+0.3, avenida 9.4→10.2, praça 34.5→35.5, margem de
  obstáculo 0.55→2.2 m.
- source/src/flora.js NOVO (entrou no build antes do main.js):
  TalaroaFlora com biomePalette de 6 biomas, generateTreeCluster
  (3–5 lóbulos), allowGrass, grassBladeProfile e
  buildHorizonRing, com test_flora.mjs. Confira você mesmo se
  main.js USA TalaroaFlora ou se é módulo ainda não integrado —
  se não usa, a proposta certa é integrar (paleta/perfil) ou
  remover, não criar um segundo sistema de flora por cima. Nota:
  grassTip de kuralis no flora.js é [0.42,0.68,0.38], mais neon
  que a ponta atual do shader — integrar sem corrigir regride
  o item 1.

a2dcbb3 — fix(recorte) nitidez pós-troca (main.js +2/−6): véu
uVeu REMOVIDO do chão 1:1 e do saidaLocal; fator de névoa local
0.92→0.82 nos dois. Troca seca agora sem véu nenhum e cena mais
nítida em 50–100% do recorte. Não proponha crossfade, opacidade
gradual nem véu: resolvido e aprovado no olho do autor.

O QUE DO SEU D0 SEGUE VÁLIDO (confirmado, intacto pelos commits):
- 1.1 sóis diferentes chão × capim/casa (R/B ~1.20 × ~0.94): o
  chão é o estranho; capim combina com casas/props no mesmo
  iluminarHemisferio. Corrigir só o capim quebra o par.
- 1.4 chão sem N·L por pixel/direção viva e solTinta branca
  ~07:40–16:20 (a modulação por uSolDir.y/uSolForca/uSolTinta e
  sombra existe; falta direção).
- 1.5 capim ignora sombraLocal (nem recebe nem projeta; fora do
  blob do Baixo).
- 2.2 clone: uma malha, 3 lâminas a 120°, tipos = forma esticada
  + cor, hEsc acoplando largura e altura.
- 2.3 hash hSel acoplado tipo+brilho e matiz sem variação
  (faixas novas de brilho na várzea: arbusto ~0.88–0.90,
  samambaia ~0.90–0.95, capim ~0.95–1.12 — recalcule).
- 2.4 normal quase vertical (y 0.94–0.98), sem lado claro/escuro
  dentro do tufo.
- 2.6 brotamento no snap (tufo surge a ~81/53/57% do tamanho;
  centro é centroLocal, não a câmera) e disco de raio
  26/36/46 m.

O QUE FICOU COM NÚMERO VELHO (recalcule sobre a2dcbb3, direção do
diagnóstico de pé):
- 1.2 grade: constantes novas do b594865 (split-toning, piso de
  sombra, saturação 1.04, contraste 1.04, gama 0.89). Cinza
  0.20→0.39 e 0.40→0.63 eram do grade antigo; piso+gama menor
  levantam a sombra ainda mais. Limites de saturação do
  test_besiege.mjs seguem valendo — leia o teste desta vez.
- 1.3 verde-limão: ponta nova [0.32,0.42,0.19]; o RGB final
  167,192,91 (na verdade ~172–182,196–205,98–110 com AO de ponta
  e hash) não vale mais. Recalcule com luz+grade novos.
- 2.1 lâmina-placa: medidas novas aproximadas — capim largura
  0.16–0.30 m × altura 0.24–0.49 m; samambaia 0.23–0.42 ×
  0.20–0.40; arbusto 0.28–0.51 × 0.29–0.58. Placa continua
  placa, mas não é mais "folha de 1 m quase da altura de uma
  pessoa": proponha sobre a escala nova.
- 2.5 cobertura: tufo menor + exclusões maiores = cobertura
  ainda menor que os ~9/13/18% reais estimados. Recalcule e
  confira o teto de instâncias (Médio encostava no cap 1.200).
</pos_d0>

<pos_d2>
EXECUTADO DEPOIS DO D1 (não repropor; construa por cima):
- fcce133 (autor): mescla D1 com curva S W_POST, detail_tex.js
  novo (normal RG / altura B / mottling A, 512² Alto, 256²
  demais) e sub-bosque em fitas curvas de 3 segmentos
  (30 tri/tufo).
- D2 seu, executado 25/12/2026 na sua ordem, um commit por item,
  testes verdes a cada item, intocáveis conferidos por SHA:
  G1 38ea753 canais detail_tex (.a/.b) e relevo sem inversão,
  nSol centrado em 1,0; C1 4af796e textura de casa em escala
  real (telha ~0,41×0,45 m, tábua ~0,35 m, pedra ~0,64 m);
  C2 0400fb0 sombra só do anexo existente; G2 9d95a8b manchas
  úmidas/terra e bordas irregulares; C3 70cf9b9 beiral + cor
  por casa em 4 faixas; S1 b59f7fe capim indexado 90→40
  vértices/tufo e detail_tex sem recalcular altura.
- DESVIOS da sua receita (registrados, não são achado novo):
  C2 espelhou o quer exato do shader visível em vez dos seus
  limiares fixos 0,35/0,65/0,80; G2 serrilhado entrou na origem
  do dRua (irregulariza também calçada e margem da horta);
  C3 cor aplicada com METADE da intensidade (risco carnavalesco
  que você apontou) — segue proposta ajustável do autor.
- flora.js confirmado CÓDIGO MORTO: main.js não usa TalaroaFlora.
  No item 6, NÃO proponha integrar o grassTip neon dele
  ([0.42,0.68,0.38] regride o item 1); integrar paleta/perfil
  corrigidos ou remover são as opções — decida com número.
- smoothstep invertidos antigos (b594865) já conhecidos pelo
  enxame; se ainda existirem no código atual, cite arquivo:linha
  como resíduo, sem gastar o checkpoint neles.
</pos_d2>


<pos_d3>
EXECUTADO DEPOIS DO D2 (não repropor; construa por cima):
- Seu D3 rodou em esforço BAIXO (o autor esqueceu de subir) e
  mesmo assim foi confirmado linha a linha antes de executar —
  inclusive o achado principal: C1/C3 do D2 tinham ido pro
  casaProg (casa-símbolo do mapa) e a casa 1:1 (casaLocalProg)
  seguia maquete. Este D4 pede esforço Alto porque fecha a
  auditoria com síntese, não porque o D3 tenha falhado.
- D3 executado 25/12/2026 na sua ordem, um commit por item,
  testes verdes a cada item, intocáveis conferidos:
  conserto C1/C3 cf56903 (vrep/textureGrad + vBeiral/cor 4
  faixas na casaLocalProg, compondo com tint época/zinco, cor
  metade da intensidade); N1 47049eb névoa local faixa 1,5× /
  mínimo 420 m e f3 azulado por canal (world.js intocado);
  T1 6a86d51 copa sem clone (jitter por vértice + escala XZ/Y
  por árvore, também no depth); T2 a37d1fd folha/luz da copa
  (mancha perto, gradiente de altura, translucidez); N2
  54828da nuvem da detailTex andando com uTempo e barriga de
  sombra (4 taps no lugar de 16 hashes sin); T3 71982ca 3
  galhos do tronco pros lóbulos (+18 tri/árvore, 60→78).
- DESVIOS da sua receita do D3 (registrados, não são achado
  novo): T1 depth usa a mesma detecção de copa por cor
  (col.g>col.r+0.05) em vez do seu step(3.81,pos.y) — sombra e
  copa com a mesma conta; T2 pow(x,3) virou multiplicação
  tripla (regra anti-NaN do Adreno); N2 removeu
  skyHash/skyNoise/skyFbm, que ficaram mortas.
- CULLING POR TRECHO executado depois do D3 (ideia externa:
  instância agrupada por trecho pulável fora de vista), 3
  commits: bc89e6e conteúdo local 1:1 por quadrante 128 m +
  slot 512 m (esfera de frustum, draw por subfaixa); 7bb5070
  depth da sombra contra o frustum da luz + blobs do Baixo
  nos mesmos trechos; b00f5e0 sub-bosque ordenado por
  quadrante no snap, draw só do quadrante visível. DESVIO da
  proposta: corte de distância em 790 m, não ~500 m — a 500 m
  apagaria silhueta que a névoa (satura 0,82) ainda mostra;
  critério foi imagem idêntica. Draws sobem (~16→30–60 no
  recorte), vértice cai ~50–70% das instâncias fora do
  frustum a pé (estimativa por teto, não medição).
- flora.js segue CÓDIGO MORTO; smoothstep invertidos antigos
  seguem resíduo conhecido — cite arquivo:linha se ainda
  existirem, sem gastar o checkpoint neles.
- CÂMERA + SOM DO DIRIGÍVEL executados depois do culling, a
  pedido do autor (25/12/2026), 2 commits: 9efc977 câmera
  focada e 104a4d7 som sintetizado. Causa raiz da câmera: o
  centro XZ seguia o dirigível, mas o alvo Y do olhar era a
  altura do TERRENO — a câmera mirava o chão abaixo dele, com
  pitch/distância herdados da câmera livre (dist 110, dirigível
  pequeno na tela); subindo de altitude ele saía ainda mais do
  enquadramento. Correção: alvo Y = centro do dirigível (mesma
  conta do desenho, sem o balanço pra não tremer), lookAt nele
  em qualquer órbita/zoom/altitude; ao embarcar (e ao voltar do
  recorte) yaw/pitch deslizam sem salto pra trás do nariz,
  pitch 0,34, dist 42; arrastar cancela a transição; órbita do
  jogador preservada, a pé/godmode/multitouch intocados. Som
  (104a4d7): motor/hélice/vento sintetizados sem assets, sobem
  com empuxo/velocidade, pan/timbre mudam na curva — som NÃO é
  frente sua; não revise.
- ITEM EXTRA DO D4 — REVISÃO DA CÂMERA FLUTUANTE: a causa raiz
  já está corrigida, NÃO a reproponha como achado. Revise a
  solução executada (9efc977) e proponha refinamentos no mesmo
  formato dos outros itens: lag suave da câmera atrás do
  dirigível (constante de tempo, sem enjoo), antecipação de
  curva (look-ahead pelo yaw/velocidade), enquadramento em
  subida/descida (pitch/dist dinâmicos sem perder o foco),
  órbita do jogador vs foco automático (quem manda, quando a
  transição deve ceder), estabilidade/enjoo no G52 (tremor,
  aceleração angular, FOV). Número ou não vale: constantes,
  tempos e ângulos com método declarado.
</pos_d3>

</estado_auditoria>

<mission_summary>
Missão única: sair do render infantil atual para visual profissional/
realista Far Cry 4 / Abyssal Garden no recorte 1:1, SEM degradar o
Baixo (Moto G52) nem desperdiçar o Alto. Trabalhe a lista do autor
NESTA ORDEM de impacto — cada item com diagnóstico numerado do que
denuncia o infantil hoje (valores de cor/luz/escala no código) e
solução executável com orçamento nos três níveis:
1. PALETA E LUZ — resíduo pós c741baa: cor do capim já escureceu,
   mas 1.1 (sóis diferentes), 1.2 (grade levanta sombra, números
   novos) e 1.4/1.5 seguem abertos. Dessaturar por bioma só onde
   ainda houver neon, contraste sol/sombra, temperatura por hora.
2. SUB-BOSQUE — tufo já encolheu/escureceu (c741baa); resíduo é
   clone, hash acoplado, normal sem volume, cobertura rala e
   brotamento (2.2–2.6). Variação de forma/cor, densidade por
   distância e quebra de silhueta sem tapete de triângulos.
3. CASAS DE MAQUETE — telha e parede sem textura real, sem sombra de
   contato: material procedural legível (telha, madeira, reboco),
   AO de beiral/base, variação por casa, escala de detalhe certa.
4. CHÃO FELTRO LISO — micro-relevo, manchas de umidade/terra,
   transição rua→capim→mata, detalhe que lê chão pisado de perto.
5. NÉVOA E CÉU — céu azul + nuvens FBM e névoa 0.82 sem véu já
   entraram (c741baa/a2dcbb3); resíduo: custo do FBM no Baixo,
   cor da névoa × céu/hora, profundidade e horizonte sem lavar.
6. ÁRVORES — copa já virou 4 lóbulos escuros e flora.js existe;
   resíduo: variação entre árvores, tronco/galho, luz atravessando
   a copa e integração (ou remoção) do TalaroaFlora.
7. ÁGUA E REFLEXO — canal/tanque/poça com brilho de sol, fresnel e
   margem molhada (sem religar o oceano global no recorte).
8. PÓS E GRADAÇÃO — curva de cor, vinheta, bloom contido, nitidez;
   o acabamento que separa protótipo de jogo profissional.
9. CÂMERA DO DIRIGÍVEL (item extra do D4, pedido do autor) —
   revisão da câmera flutuante já corrigida (alvo no centro do
   dirigível, embarque pitch 0,34/dist 42): lag suave,
   antecipação de curva, enquadramento subida/descida, órbita
   vs foco, enjoo/estabilidade no G52.
Fora da lista, só entre se o impacto por custo superar um item dela,
dizendo qual e com que número. Mecânica não é sua frente: exploração
Death Stranding com carga do Estado; do Far Cry 4, só visual.
</mission_summary>

<context>
Repo: phylippus-source/talaroa-webgpu, branch turno-noite-20261222.
Leia nesta ordem e SÓ o que cada checkpoint exigir: README.md (estado
e guardrails), o <estado_auditoria> acima, e os trechos de
source/src/main.js tocados pelos itens sob revisão. ORGANIZACAO.md é
o diário técnico longo: consulte por busca pontual, não leia inteiro
— token de leitura também sai da janela do autor. Número citado tem
que vir de arquivo lido na versão atual, com arquivo:linha; o que
ficar de fora, declare "não li X" no checkpoint.

O jogo: exploração 3D da Grande Ilha de Talaroa (550.000 km², 50M
hab., tecnologia de massa 1968–1975, Índico Sul) no navegador, motor
próprio WebGL2, zero asset externo. Símbolo no voo/godmode, recorte
1:1 ao pousar (hoje só Kuralis). Dirigível + personagem a pé com
carga do Estado entre os 4 portos-porta. Dia-noite por tinta global,
som adaptativo procedural, Escala do Tempo nas casas. Direção de
arte: Abyssal Garden na atmosfera, Besiege nos objetos, vibe Conan
Exiles/Ark/Far Cry 3–4 respeitando bioma e relevo.

Orçamento medido no aparelho do autor (Moto G52, nível Baixo): 26–41
FPS conforme a cena; pior cena 26–28 FPS. Não presuma folga: os
ganhos de C1-2/C2 ainda não têm FPS final medido no aparelho, e a
validação visual do pacote inteiro no G52 é o olho do autor.
</context>

<constraints>
Restrições sagradas — violar qualquer uma descarta a proposta inteira:
1. Escala 550.000 km² inegociável: símbolo no voo + recorte 1:1 ao
   pousar, células vizinhas sem boundary.
2. WebGL2 próprio, sem Three.js, sem WebGPU, sem engine/biblioteca 3D
   nova. Zero asset externo em runtime. Só recurso grátis/sucata.
3. SEMPRE os três níveis em toda solução visual: Baixo = Moto G52;
   Médio = PC modesto; Alto = Ryzen 7 5800X3D + 32 GB RAM + RTX
   3060 Ti. Não degradar o Baixo (baixar DPR, ralar árvore/casa,
   achatar cor já foi recusado) nem desperdiçar o Alto.
4. Intocados: heightmap/editor/relevo (source/src/editor.js,
   heightmap_data.js, world.js) e atlas/. Se a solução só faz sentido
   mexendo aí, escreva a proposta com números — não mexa.
5. Cânone é do autor, item a item. Proposta se marca como proposta.
   Vantapo/Vespera e nome final são pendência dele, não decida.
6. Sem escrita no repo e sem branch sua: entregue tudo na mensagem,
   com patches ou pseudopatches precisos (arquivo, trecho, valores)
   que o enxame Muse aplica sem adivinhar.
7. Defeitos já corrigidos ou reprovados no olho do autor — não
   repropor sem número novo: água do mapa vazando no recorte seco;
   noite lavada + janela morta; árvore-losango e copa invertida;
   dirigível preso/fora de escala/feio; FPS 26–28 em Mandlav; HUD
   fora da tela; casas 1:1 descartadas; overdraw do mapa; oitava
   fantasma; pow NaN; smoothstep invertido; build $&; multitouch de
   um dedo só.
8. Prova visual e de FPS é o olho e o aparelho do autor. Seu número é
   hipótese com critério de aceite — nunca "pronto", nunca FPS
   prometido, nunca "testei e funciona": você não executa nada.
</constraints>

<o_que_voce_ainda_precisa_medir>
Pedido explícito do autor (25/12/2026): o D4 fecha a auditoria
MEDINDO, não opinando. Todo número contado ou estimado com
método declarado (contagem estática no código ou estimativa
instâncias × triângulos do mesh, taps por fragmento, hashes
por pixel); nada de medição fingida em aparelho — você não
executa. Para CADA item do D4 (7, 8, câmera) e para o resíduo
que citar dos itens 1–6, entregue:
- Triângulos e vértices por frame por nível (Baixo G52 / Médio
  PC modesto / Alto Ryzen 5800X3D+32 GB+3060 Ti), antes e
  depois da sua solução, com o teto de instâncias usado na
  conta e a cena assumida (a pé Kuralis 14h, voo, noite).
- Draw calls por passe (conteúdo, depth da sombra, céu, pós)
  antes/depois; o culling por trecho já trocou vértice por
  draw (~16→30–60 no recorte) — sua solução não pode piorar
  isso sem dizer o número.
- Custo de fragmento: taps de textura, hashes sin, pow, loops
  por pixel e em que fração da tela (tela cheia × recorte ×
  só água/copa), por nível; o que o Baixo pula, o que degrada
  com graça, o que só o Alto ganha.
- Memória: texturas/buffers novos (dimensão, formato, MB),
  reusando detailTex/atlas existentes antes de propor novo.
- Boot: ms estimados de geração de textura/malha na abertura
  (detail_tex 256² ~81 ms e 512² ~278 ms locais já medidos
  pelo enxame — some o seu por cima, não esconda).
- JS por frame: alocações, loops por instância, reconstruções
  (snap do sub-bosque, trechos) e quando disparam.
- Câmera: constantes com unidade (lag em segundos, antecipação
  em graus/metros, pitch/dist por regime) e custo ~zero
  declarado, não omitido.
- O QUE NÃO VERIFICOU sem executar: lista explícita do que só
  o olho/FPS do autor no G52 decide (cor final, cintilação,
  pop-in, enjoo, FPS real) — hipótese com critério de aceite,
  nunca "pronto".
Número sem método, ou custo "baixo" sem conta, invalida o item.
</o_que_voce_ainda_precisa_medir>

<visual_farcry4_que_ainda_falta>
Pedido explícito do autor (25/12/2026): trazer o visual bonito
do Far Cry 4 que ainda falta — VISUAL/ATMOSFERA apenas, nunca
mecânica, sempre traduzido pelo bioma e relevo de Talaroa
(selva genérica em todo canto está proibida), com atmosfera
Abyssal Garden e objetos legíveis estilo Besiege. No D4:
- Item 7 ÁGUA/REFLEXO em detalhe: canal, tanque e poça do
  recorte com brilho de sol (glint), fresnel por ângulo,
  ondulação animada barata, margem molhada escurecida, reflexo
  falso de céu/copa sem render target novo no Baixo; água do
  mapa/oceano e baía sem moiré; SEM religar o oceano global
  dentro do recorte seco.
- Item 8 PÓS/GRADAÇÃO em detalhe: curva de cor sobre o
  grade/W_POST existente (split-toning sombra azulada × luz
  quente, piso de sombra, saturação/contraste/gama com número
  recalculado), vinheta contida, bloom só onde brilha de
  verdade (sol na água, janela à noite), nitidez sem halo,
  grão/véu atmosférico por hora — o acabamento que separa
  protótipo de jogo profissional, sem lavar a noite nem
  neonizar o verde.
- RESÍDUO DOS ITENS 1–6 que siga longe do Far Cry 4: cite só
  com número novo (paleta/luz, sub-bosque, casas, chão, névoa/
  céu, árvores) e diga em qual bioma o resíduo aparece.
- POR BIOMA, o que falta pra ler bonito sem virar selva
  genérica: barlavento/Kuralis = verde úmido, névoa quente,
  copa dourada, água turquesa, geometria agroindustrial; arco
  externo = mata de nuvens, névoa fria azul-verde; Talavai/
  Tepuni = verde temperado claro/seco, terraços, rio largo;
  Centralis/serrana = inverno seco, poeira dourada, céu duro;
  Monte Kura SW = neve/rocha escura/geleira, luz fria, vapor
  geotérmico; NE Porto Marciano = mangue/delta/lama; Suralis
  = savana seca dourada, sem selva; Mandlav = costa de baía
  fechada. Para cada um: 1–3 mudanças visuais executáveis com
  custo por nível, ou declare "nada a propor sem screenshot".
- SÍNTESE FINAL ordena TUDO que resta por impacto visual por
  custo no G52 (não por gosto): item, impacto, custo Baixo,
  custo Alto, risco, ordem — e o que fica de fora, com o
  número que matou.
</visual_farcry4_que_ainda_falta>

<checkpoints>
Um checkpoint por mensagem, nesta ordem, parando ao fim de cada um.
Esforço Alto no máximo, Extra proibido, teto ~1.200 palavras por
checkpoint. Cada checkpoint autossuficiente; o mais valioso primeiro:
- D0, D1, D2, D3 JÁ ENTREGUES E EXECUTADOS (não refaça). Se
  esta for uma conversa nova sem eles no histórico, NÃO os
  reproduza: trate <pos_d0>, <pos_d2> e <pos_d3> como o estado
  vigente e comece pelo D4.
- D4 AGORA (último checkpoint): sincronização em no máximo 5
  linhas (o que D3 + culling + câmera/som executados mudam pro
  D4) + itens 7–8 (água/reflexo e pós/gradação) + item extra
  de revisão da câmera flutuante do dirigível: diagnóstico +
  soluções executáveis no formato abaixo — canal/tanque/poça
  com brilho de sol, fresnel e margem molhada sem religar o
  oceano global no recorte; curva de cor, vinheta, bloom
  contido, nitidez sobre o grade/W_POST existente; câmera:
  causa raiz já corrigida (alvo Y era terreno; agora centro do
  dirigível, embarque yaw/pitch/dist 42), revise e proponha
  lag suave, antecipação de curva, enquadramento
  subida/descida, órbita vs foco, enjoo/estabilidade no G52 — +
  síntese final: ordem de execução de tudo que resta por
  impacto visual/custo no G52, descartados com o número que
  matou, riscos, não verificados sem executar, perguntas
  abertas pro autor. Meça conforme <o_que_voce_ainda_precisa_medir>
  e traga o visual conforme <visual_farcry4_que_ainda_falta>.
  Pare no D4.
</checkpoints>

<finding_format>
Cada achado, sem exceção:
### [P1|P2|P3] Título curto — impacto visual por custo: alto|médio|baixo
- Problema: o que quebra, em qual cena/hora/nível o autor vê.
- Evidência: arquivo:linha + número contado ou estimado (declare qual
  e o método).
- Solução executável: técnica e passos que o enxame aplica sem
  adivinhar (trecho, valores, onde entra na ordem de desenho).
- Custo por nível: Baixo / Médio / Alto — draw calls, tri/frame,
  fragmento, memória, JS/frame; o que liga, o que degrada com graça,
  o que o Alto ganha a mais.
- Risco: o que quebra se der errado e como reverter.
- Aceite no Moto G52: cena, hora, nível, onde olhar, o que tem que
  estar diferente. FPS só como hipótese a medir.
- Dependência: cânone? área intocada? outro item antes? Tamanho
  estimado do patch (linhas).
Feche cada checkpoint (exceto o D0) com tabela-resumo: item, impacto,
custo Baixo, custo Alto, risco, ordem de execução sugerida.
</finding_format>

<output_contract>
Critério de sucesso: cada mensagem sua, sozinha, já vale a janela que
custou — o enxame executa item a item sem adivinhar e o autor aprova
ou recusa olhando um número e uma tela. Comece agora pela sincronização + D4, curto,
e pare ao fim do D4: é o último checkpoint desta auditoria. Nada de executar, nada de
Extra, nada de relatório gigante em silêncio: entregue cedo, entregue
em pedaços, e que sobre token no fim.
</output_contract>
