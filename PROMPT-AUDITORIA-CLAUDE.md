<!--
COMO USAR (Phylippus — conta FREE da Anthropic, janela de 5 horas)
Reescrito em 23/12/2026 depois da tragédia da primeira tentativa:
esforço Extra + harness Node/Chrome comeram a janela inteira e não
sobrou token pra entregar nada. Este prompt existe pra isso nunca
mais acontecer.
1. Esforço: ALTO no máximo. EXTRA ESTÁ PROIBIDO — ele queima ~3x os
   tokens de saída e foi o que matou a primeira tentativa. Réplicas
   curtas de confirmação: Médio. Se a interface resetar o esforço
   pra Extra, baixe na mão antes de enviar.
2. Cole a MENSAGEM CURTA abaixo numa conversa nova. Não cole o prompt
   inteiro se ele conseguir ler o arquivo pelo link; se ele disser
   que não abre o link, anexe este arquivo + README.md +
   source/src/main.js atuais.
3. O D0 JÁ FOI ENTREGUE (sobre 525aede) e verificado pelo enxame:
   8 itens verdadeiros, 3 parciais, nenhum falso. Depois dele
   entraram b594865, c741baa e a2dcbb3 (Gemini/autor). NÃO peça D0
   de novo: a próxima mensagem é a de sincronização abaixo, e a
   resposta dele já é o D1 sobre o código novo.
4. Ele entrega UM checkpoint curto por mensagem e para. A cada
   resposta, copie e cole no Kura-Os ANTES de pedir o próximo — se a
   janela fechar no meio, o que já chegou está guardado.
5. Réplica padrão: "continue com o próximo checkpoint, mesmo formato,
   sem executar nada".

--- MENSAGEM DE SINCRONIZAÇÃO (colar no Claude, esforço Alto) ---
Sincronize antes do D1: seu D0 foi sobre 525aede e foi verificado
(8 verdadeiros, 3 parciais, nenhum falso — onde errou, errou pra
menos). Depois entraram três commits: b594865 (troca seca do
recorte 1:1 sempre opaco, split-toning no grade, moiré da água,
borda de nuvem, tanque), c741baa (céu azul com nuvens procedurais
FBM, copa de árvore em 4 lóbulos mais escuros, silo/fardos com
detalhe, sub-bosque encolhido e escurecido, exclusões alargadas,
novo source/src/flora.js) e a2dcbb3 (véu uVeu removido do chão e
do saidaLocal, névoa 0.92→0.82, nitidez pós-troca). Topo atual:
a2dcbb3. Releia o PROMPT-AUDITORIA-CLAUDE.md atualizado na branch
turno-noite-20261222 — ele traz o que já foi resolvido (não
proponha de novo), o que do seu D0 segue válido e o que ficou com
número velho: https://github.com/phylippus-source/talaroa-webgpu/blob/turno-noite-20261222/PROMPT-AUDITORIA-CLAUDE.md
Faça git fetch e leia SÓ o diff b594865..a2dcbb3 + o prompt novo;
não reanalise o resto, não execute nada, esforço Alto no máximo.
Entregue: (1) confirmação de sincronização em no máximo 5 linhas —
o que invalida/confirma do D0; (2) o D1 (soluções dos itens 1–2)
já sobre o código novo, lembrando que a luz do capim é
compartilhada com casas/props — a correção do 1.1 é no chão ou na
luz inteira, não no capim sozinho. Um checkpoint e pare.
--- FIM DA MENSAGEM DE SINCRONIZAÇÃO ---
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
Estado em 23/12/2026, branch turno-noite-20261222, topo a2dcbb3
(confira o topo real ao abrir; se houver commit mais novo, cite-o
e leia só o delta). Contexto apenas, do que JÁ EXISTE no código —
não analise, não revise, não reproponha; construa por cima.

SEU D0 JÁ FOI ENTREGUE E VERIFICADO (não refaça): diagnóstico dos
itens 1–2 sobre 525aede, conferido contra o código pelo enxame —
8 verdadeiros, 3 parciais, nenhum falso. O que segue válido e o
que ficou com número velho está em <pos_d0> abaixo. Sua próxima
entrega é a sincronização em 5 linhas + D1 sobre a2dcbb3.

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

<checkpoints>
Um checkpoint por mensagem, nesta ordem, parando ao fim de cada um.
Esforço Alto no máximo, Extra proibido, teto ~1.200 palavras por
checkpoint. Cada checkpoint autossuficiente; o mais valioso primeiro:
- D0 JÁ ENTREGUE E VERIFICADO sobre 525aede (não refaça). Se esta
  for uma conversa nova sem o D0 no histórico, NÃO o reproduza:
  trate <pos_d0> como o diagnóstico vigente e comece pelo D1.
- D1 Sincronização em no máximo 5 linhas (o que b594865..a2dcbb3
  invalida/confirma do D0) + soluções executáveis dos itens 1–2
  sobre a2dcbb3, formato abaixo, cores/parâmetros antes→depois
  com os valores NOVOS e orçamento nos três níveis. Pare.
- D2 Itens 3–4 (casas e chão): diagnóstico + soluções. Pare.
- D3 Itens 5–6 (névoa/céu e árvores): diagnóstico + soluções. Pare.
- D4 Itens 7–8 (água/reflexo e pós/gradação) + síntese em 10 linhas:
  ordem de execução que o autor deveria mandar primeiro, descartados
  com o número que matou, perguntas abertas, não verificável sem
  executar.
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
ou recusa olhando um número e uma tela. Comece agora pela sincronização + D1, curto,
e pare esperando o autor pedir o D1. Nada de executar, nada de
Extra, nada de relatório gigante em silêncio: entregue cedo, entregue
em pedaços, e que sobre token no fim.
</output_contract>
