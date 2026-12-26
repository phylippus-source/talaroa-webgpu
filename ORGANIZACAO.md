# Talaroa — organização do repositório e do código

Documento vivo, criado em 22/12/2026 a pedido de Phylippus. Registra o que o
produto é, para onde vai, como o repositório está organizado hoje e como o
código deve ser dividido daqui pra frente. Nada aqui move arquivo nem refatora
código por si só: mudanças estruturais só com aprovação dele, parte a parte.

## O produto

**Nome oficial definido por Phylippus (26/12/2026): _Talaroa-explorer_.**
*(Slug do repositório/GitHub Pages mantido como `talaroa-webgpu` para não quebrar links existentes.)*
Jogo de exploração 3D da Grande Ilha de Talaroa, rodando no navegador, motor
próprio WebGL2, só recurso grátis/sucata. O nome junta o país fictício à
mecânica assinatura: parar num lugar e arrastar a barra do tempo vendo a bacia
selvagem virar assentamento, entreposto e porto.

**Objetivo final:** exploração lisa no Moto G52 (nível Baixo) e explorando o
teto do PC do autor — Ryzen 7 5800X3D, 32 GB DDR4, RTX 3060 Ti (nível Alto) —
com estética em dois gabaritos: Abyssal Garden manda na atmosfera (névoa
tingida, luz, partículas, movimento), Besiege manda nos objetos (geometria
simples + textura procedural pintada + cor de diorama).

**Metas, em ordem:**

1. ~~Câmera exploradora + colisão com o terreno~~ — **feita em 22/12/2026** (seção própria abaixo).
2. Avatar — dirigível/avião pequeno recomendado pelo cânone (céus só com
   aviões pequenos e dirigíveis); híbrido estilo Death Stranding: dirigível na
   travessia longa, a pé com carga nos recortes. Carga e tom: decisão do autor.
3. Pontos de interesse jogáveis, com descoberta e registro.
4. HUD de jogo — bússola e medidor de altura já existem; faltam objetivo,
   altímetro de missão e contador de sítios.
5. Missões simples orientadas a dados, progresso salvo no navegador.
6. Dia-noite em duas fases: tinta global sincronizada, depois relight se preciso.
7. Som adaptativo com botão de toque.
8. **Escala do Tempo** — estágios por era em cada sítio: construção, terreno
   assoreando/aterrando, obra em andamento; gente como pontinhos depois.

## Mapa do repositório (branch `turno-noite-20261222`)

```
talaroa-webgpu/
├── index.html          ← jogo publicado (build gerado, NÃO editar à mão)
├── README.md           ← porta de entrada curta (jogar/build/testar)
├── atlas/              ← Atlas de Talaroa publicado (index.html + assets/ WebP)
├── source/             ← fonte do jogo
│   ├── src/
│   │   ├── math.js     ← 42 linhas: clamp, mix, smoothstep, hash, ruído, fBm
│   │   ├── heightmap_data.js ← heightmap embutido (1 linha, dado)
│   │   ├── world.js    ← ~1.000 linhas: mundo, recorte 1:1, cor do terreno
│   │   ├── editor.js   ← ~410 linhas: editor de heightmap (ferramenta)
│   │   └── main.js     ← ~4.840 linhas: todo o resto (ver divisão abaixo)
│   ├── template.html   ← casca HTML/CSS do HUD e dos controles
│   ├── build.mjs       ← concatena src/*.js num escopo só, minifica, gera ../index.html
│   ├── test_world.mjs      ← cânone do relevo/hash e colisão (6 testes)
│   ├── test_qualidade.mjs  ← níveis, queda automática e persistência (9 testes)
│   ├── test_besiege.mjs    ← construção modular + dirigível (2 testes)
│   ├── test_hud.mjs        ← HUD (0 testes: eram só string/forma, podados)
│   ├── test_lod.mjs        ← LOD/impostores, pluma e frustum (3 testes)
│   ├── test_vistas.mjs     ← vistas temporárias de foco (2 testes)
│   ├── test_camera.mjs     ← câmera exploradora e colisão (6 testes)
│   ├── package.json / package-lock.json
│   └── node_modules/   ← só esbuild (não versionar)
├── .gitignore
└── ORGANIZACAO.md      ← este arquivo
```

Publicado via GitHub Pages: jogo na raiz, Atlas em `/atlas/`. Por isso
`index.html` fica na raiz e `atlas/` não se move — qualquer reorganização
preserva esses dois caminhos.

## O que está bem

- **Um arquivo publicado, zero asset externo.** O jogo inteiro é o
  `index.html` gerado (~241 KB, ~109 KB gzip); textura, som e mundo
  nascem de código.
- **Fonte separada do build.** Edita-se `source/`, o build gera a raiz.
- **Testes por assunto**, 28 no total (poda de 23/12/2026, abaixo;
  +1 do dirigível e +1 do frustum, bugs reais), rodando sobre o
  código real em ~2 s (`npm test` em `source/`).

## Testes: poda e regra (23/12/2026)

A bateria chegou a 108 testes e ~48 s (o `test_world` rodava
`generateWorld` dentro de `vm.createContext`, ~60× mais lento que no
contexto principal). Podada para **26 testes de comportamento em ~3,4 s**,
sem mudar comportamento do jogo:

- **Fica** só lógica que já quebrou ou decide dinheiro: queda de
  qualidade e persistência, colisão/câmera, LOD, hash/métricas do relevo
  canônico, construção modular por época.
- **Sai** teste de enfeite visual, asserção de string em shader/template
  e teste de forma do código — presença de texto não prova comportamento.
- **Regra daqui pra frente:** teste novo só entra se um bug real o
  justificar; a bateria inteira roda em menos de 10 s.
- **Atlas isolado** em pasta própria, sem misturar com o jogo.

## O que precisa de intervenção

1. **`main.js` concentra ~77% do código** (~4.840 de ~6.300 linhas): qualidade,
   HUD, texturas, render, controles e boot no mesmo arquivo. É o gargalo de
   manutenção e de auditoria externa.
2. ~~Documentos `TASK_*.md` obsoletos~~ — **apagados em 22/12/2026** (limpeza
   abaixo), a pedido do autor: fica só o cânone já feito.
3. ~~**Sem README.**~~ — **feito em 23/12/2026** (passada pré-auditoria):
   `README.md` curto com jogar/build/testar apontando pra este arquivo.
4. ~~`build.mjs` guarda código morto (`minWgsl`)~~ — **limpo em 22/12/2026**.
   A lista de arquivos continua manual: ao dividir o `main.js`, a ordem de
   concatenação vira contrato (documentado no plano abaixo).
5. **Nome do repo** (`talaroa-webgpu`) descreve a tecnologia abandonada, não o
   produto. Renomear quebra links do Pages — só com decisão explícita.

## Divisão do código: hoje e proposta

Hoje são cinco partes concatenadas **nesta ordem, num escopo só** (sem
módulos ES — é assim que o build funciona e que os testes leem o fonte):

```
math.js  →  heightmap_data.js  →  world.js  →  editor.js  →  main.js
```

- **`math.js`** não depende de nada. Funções puras.
- **`world.js`** depende de `math.js`. Gera o heightmap (`tMapData`), amostra
  altitude/umidade/rio, decide cor por altitude (rocha/neve), guarda os 8
  sítios (`REF_SITES`) e a altura do chão pra câmera (`groundHeight`,
  `cameraFloorY`). Não conhece DOM nem WebGL.
- **`main.js`** depende dos dois e de tudo: DOM, WebGL, estado global `S`.

### Proposta: fatiar o `main.js` em partes com função única

Mesma concatenação, mesmo escopo, só mais arquivos — o build passa a listar
nesta ordem, e cada parte só usa o que as anteriores definiram:

| # | Arquivo proposto | Função única | Depende de |
|---|---|---|---|
| 1 | `math.js` *(existe)* | matemática e ruído puros | — |
| 2 | `world.js` *(existe)* | mundo: relevo, rio, cor, sítios | math |
| 3 | `qualidade.js` | níveis Baixo/Médio/Alto, detecção, persistência, juiz de queda por FPS | — (só `localStorage`/URL) |
| 4 | `estado.js` | estado global `S`, câmera, FPS | qualidade |
| 5 | `texturas.js` | atlas procedural madeira/pedra/palha/telha em canvas | qualidade (tamanho do tile) |
| 6 | `render.js` | WebGL: shaders, malhas, instâncias, pós, `frame()` | math, world, qualidade, estado, texturas |
| 7 | `hud.js` | instrumentos: bússola, medidor, ícones de sítio, avisos | estado, world (sítios) |
| 8 | `controles.js` | teclado, mouse, toque, joystick, pinça, botões | estado, hud, qualidade |
| 9 | `boot.js` | liga tudo: gera mundo, inicia GL, primeiro frame, erro visível | todas |

Regras de fronteira:

- **Quem está acima não conhece quem está abaixo.** `world.js` nunca chama
  render; `qualidade.js` nunca toca DOM de HUD.
- **Estado compartilhado só via `S`** (definido em `estado.js`); nada de
  variável global nova fora dele, exceto constantes de configuração.
- **Cada parte ganha seu teste** no padrão atual (`test_<parte>.mjs`), lendo o
  fonte da parte — os testes atuais já leem `main.js` por trecho e migram junto.
- **Fatiar é mecânico, não redesenho:** mover trechos sem mudar comportamento,
  testes verdes antes e depois, uma parte por vez com aprovação visual quando
  houver mudança de tela. Nenhuma parte nova entra sem o autor aprovar.

Partes futuras já previstas pelas metas, quando chegarem: `avatar.js`
(dirigível/carga), `missoes.js` (objetivos e progresso), `tempo.js` (Escala
do Tempo: estágios por era), `som.js` (áudio adaptativo). Entram entre
`render.js` e `hud.js`, na ordem em que forem construídas.

## Melhorias sugeridas, em ordem

1. ~~**Este documento** na raiz + `README.md` curto~~ — feitos.
2. ~~Arquivar `TASK_*.md`~~ — feito por exclusão em 22/12/2026.
3. **Fatiar o `main.js`** pelo plano detalhado abaixo, parte a parte, testes
   verdes — só com aprovação do autor, corte a corte.
4. ~~Limpar o código morto do `build.mjs`~~ — feito em 22/12/2026.
5. ~~**Script único de teste** no `package.json`~~ — feito em
   23/12/2026: `npm test` roda a bateria podada inteira.
6. **Decidir o nome final** do produto e, se for o caso, do repositório —
   sabendo que renomear o repo muda a URL do Pages.

## Fluxo de trabalho registrado

- Parte a parte, do simples ao complexo; toda versão publicada vem com
  "o que mudou + onde olhar na tela" e link versionado `index.html?v=<commit>`.
- Nada publicado sem aprovação do autor; a tela dele no Moto G52 é a prova
  visual, teste automatizado não substitui.
- Auditoria externa (Claude/Gemini): pergunta objetiva uma por vez, achado
  conferido contra o código real antes de aplicar, patch de fora entra
  auditado em cópia separada.
- `atlas/` não se toca durante trabalho de render/jogo.

## Limpeza de 22/12/2026 — apagado o que não era usado

A pedido do autor ("apague tudo que não estiver sendo usado e ideias antigas,
ficando só o cânone já feito"). Cada item foi provado morto por grep em
`source/src/`, `template.html`, testes e build **antes** de apagar, e os
67 testes seguiram verdes depois (world 25, qualidade 25, besiege 7, hud 10).
`atlas/` (cânone publicado), `index.html`, fonte e testes em uso e este
documento não foram tocados, exceto o `index.html` regenerado pelo build.

**Arquivos apagados do repositório:**

- `TASK_CLOUD_CORE.md` e `TASK_STAGE1_WORLD.md` — documentos de tarefa da era
  WebGPU abandonada. Nenhum arquivo do jogo os referencia (só este documento
  os citava, já atualizado). O cânone vive no Atlas e neste documento.

**Código morto removido:**

- `build.mjs`: `minWgsl` (zero blocos `/*wgsl*/` no repo — era identidade),
  `minWgslBlocks` (atribuído e nunca lido), `import url` +
  `url.pathToFileURL(process.cwd())` (resultado descartado).
- `world.js`/`GEO`: `vertScale`, `windAngleDeg`, `sunElevDeg`, `sunAzimDeg`
  (zero leituras; sol/vento reais são `SOL_DIR` e o `vento` do `QUAL`) e
  `moistureGain` junto do `* cfg.moistureGain` (valia 1.0, multiplicação
  identidade). Ficou só `seed`, que é o cânone do relevo (13 leituras).
- `world.js`/`REF_SITES`: `id`, `u`, `v`, `viewAltKm` ×8 (zero leituras;
  `wx/wz` já trazem os literais, posição canônica preservada). Ficaram
  `name`, `role`, `wx`, `wz`, todos lidos.
- `main.js`: `const hud` (nunca lida), `S.qAvisoAte` (escrito, nunca lido),
  `ATLAS_TEXTURAS_UV` e os exports mortos `gerarCanvasAtlasTexturas`/
  campo `atlas` do retorno (quem manda nas origens UV é o `TILE` do render),
  e o varying GLSL `vdist` (declarado/atribuído, nenhum fragmento lia).

**Mantido de propósito:** canal 3 do `tMapData` (stride 4, teste guarda),
`inst2.w` das casas (padding do atributo `vec4`), comentários históricos que
explicam o porquê, e o nome `talaroa-webgpu` (renomear quebra a URL do Pages —
decisão do autor, não limpeza mecânica).

## Plano de fatiamento modular (clean code) — proposta, não executado

Objetivo: cada arquivo com **responsabilidade única**, dependência só pra cima,
estado compartilhado só via `S`, sem mudar comportamento. Fatiar é mecânico:
mover bloco contíguo verbatim, testes verdes antes e depois, um corte por vez
com aprovação do autor. **Nada abaixo foi executado** — é o plano pra aprovar.

### Ordem final dos arquivos (ordem = contrato)

```
math.js → world.js → dom.js → qualidade.js → estado.js → texturas.js
        → hud.js → render.js → controles.js → boot.js
```

Correções à tabela anterior que o código real impõe:

- **`dom.js` novo** (5 linhas): dono das referências `canvas/hudMsg/fpsEl/
  errBox`, que todo mundo usa e ninguém era dono. Sem ele, `estado.js` viraria
  "DOM + S" e o nome mentiria.
- **`hud.js` antes de `render.js`**: o `frame()` chama
  `atualizarInstrumentos()` e `updateFps()` todo frame.
- **`pintarBotoesQualidade` mora em `qualidade.js`** (só pinta
  `#qualidade button`): fecha o ciclo qualidade↔hud sem redesenho.
- **`texturas.js` não depende de qualidade**: quem passa `S.qualidade` é o
  render, em tempo de chamada.
- **Ciclo documentado, exceção consciente:** `S` nasce chamando
  `qualidadeInicial()` (estado→qualidade) e o juiz muta `S` (qualidade→
  estado). Em concatenação é inofensivo (só toca em tempo de chamada), mas
  fica registrado no cabeçalho dos dois arquivos.

### Cada módulo: responsabilidade, o que migra, dependências

| Módulo | Responsabilidade única | Migra do `main.js` atual | Depende de |
|---|---|---|---|
| `math.js` *(existe)* | matemática e ruído puros | — | — |
| `world.js` *(existe)* | mundo: relevo, rio, cor, sítios, altura do chão | — | math |
| `dom.js` | referências DOM da casca | linhas 1–5 (sem a `hud` morta) | — |
| `qualidade.js` | níveis, detecção, persistência, juiz de queda por FPS, pintar botões de qualidade | tabela `QUAL`/`Q_*`, detecção, juiz, listener de visibilidade, `pintarBotoesQualidade` | dom (só `#qAviso`/`#qualidade`); muta `S` em tempo de chamada |
| `estado.js` | estado global `S` + medidor de FPS | `S`, `updateFps` | qualidade (`qualidadeInicial`), dom (`fpsEl`) |
| `texturas.js` | atlas procedural madeira/pedra/palha/telha em canvas | IIFE selada inteira (~460 linhas, 33%) | — (só define; zero efeito de carga) |
| `hud.js` | instrumentos e botões: bússola, medidor, ícones de sítio, erro | instrumentos, `showError`, criação dos botões 0–8/qualidade | dom, estado, world (sítios), qualidade (pintar) |
| `render.js` | WebGL: shaders, malhas, instâncias, casas, pós, `frame()` | `initGL` inteiro (~625 linhas, 45%) | math, world, dom, qualidade, estado, texturas, hud |
| `controles.js` | entrada: teclado, mouse, toque, joystick, pinça, subir/descer | listeners externos, joystick, botões de zoom | dom, estado, qualidade; clique de sítio chega por evento sintético de tecla |
| `boot.js` | liga tudo: gera mundo, inicia GL, primeiro frame, erro visível | `init()` + chamada final | todas |

Regras de fronteira (clean code aplicado ao nosso tamanho):

- **Quem está acima não conhece quem está abaixo.** Dependência só pra cima
  na ordem da concatenação; exceção única documentada: juiz↔`S`.
- **Estado compartilhado só via `S`**; nada de global nova fora dele, exceto
  constantes de configuração do próprio módulo.
- **Cabeçalho-contrato em cada arquivo:** "define / usa / efeito de carga".
  É o que substitui o `import` e permite auditoria externa ler um arquivo só.
- **Snapshot × leitura viva de `QUAL` é contrato:** geometria congela na
  abertura (`const Q = QUAL[S.qualidade]` no render); `dpr/pos/vento/...` são
  lidos vivos por frame — é isso que a queda automática muda sem reload.
  Nenhum corte "organiza" isso.
- **Ordem interna do `initGL` congelada** durante o fatiamento: árvores →
  nuvens → pássaros → pluma → casas consomem o mesmo gerador semeado;
  reordenar muda a posição de tudo com o mesmo código.
- **Controles internos da closure** (`mat4`, `moveCamera`, arrasto/roda/WASD
  dentro do `initGL`) vão junto pro `render.js` no corte mecânico, marcados
  como exceção conhecida. Extrair pra `controles.js` é passo posterior, com
  aprovação própria, via função instaladora chamada no mesmo ponto pra não
  mudar o timing (`S.ready`).

### Por que concatenação, e não módulos ES (agora)

O build junta os arquivos num escopo só dentro de uma IIFE async. Declarações
`function` são içadas; `const/let` têm TDZ — é só isso que fixa a ordem, e a
ordem acima respeita quem executa na carga tocando nome alheio.

- **ESM solto publicado:** N requests, risco de versão misturada em cache,
  perde o "um arquivo, zero asset". Não, em nenhum cenário.
- **ESM + bundle esbuild:** runtime idêntico (mesmo arquivo único), build
  pequeno de trocar, ganha tree-shaking. Mas os ciclos reais (juiz↔`S`,
  render→hud, hud→controles por evento) viram imports circulares com TDZ nos
  pontos sensíveis, e os testes por trecho+eval morrem com `import/export`
  no texto. Resolver é redesenho (inversão de dependência), não fatiamento.
- **Decisão proposta:** manter concatenação e fatiar como acima. Reavaliar
  ESM com bundle só depois das fronteiras estáveis e ciclos documentados —
  aí `import/export` vira tradução mecânica do que já foi provado, mantendo
  arquivo único no Moto G52.

### Ordem segura de corte, parte a parte

Princípio: primeiro o selado e sem efeito de carga; por último o que registra
listener e cria DOM. Cada corte: bloco verbatim, `FILES` do build atualizado,
67 testes verdes, diff do build legível mostrando só relocação.

0. **Baseline e harness (nenhum corte).** Congelar testes/tamanho/hash.
   Helper de leitura nos testes concatenando arquivos na ordem do build, com
   asserção de marcador (hoje `indexOf` que falha devolve −1 e o teste pode
   passar pelo motivo errado). Corrigir o marcador da fatia do `frame`.
   Aceite: mesmos 67 verdes, nenhuma linha de `src/` tocada.
1. **`texturas.js`** — maior bloco, selado, sem dependência, zero migração de
   teste esperada. Aceite: hash do bloco idêntico; visual tronco/telhado,
   Baixo × Médio (tile 256 × 512).
2. **`dom.js` + `qualidade.js` + `estado.js`** (bloco contíguo do topo).
   Migração: testes do juiz passam a ler qualidade+estado concatenados.
   Aceite: nível inicial certo no G52 e no PC, troca manual recarrega, queda
   automática avisa.
3. **`hud.js` instrumentos.** Aceite: bússola gira, medidor acompanha,
   pino segue o dedo, sítio ativo acende, erro forçado aparece.
4. **`render.js`** (`initGL` inteiro). Maior migração de teste — por isso
   depois do harness. Aceite: checklist visual completo no G52 e no PC.
5. **Botões pro `hud.js`.** Aceite: 9 botões, clique voa, arrastar a lista
   não dispara, qualidade com estado certo.
6. **`controles.js`** e o resto vira **`boot.js`**; `main.js` deixa de
   existir, preservando "controles registrados antes do `init()`".
   Aceite: arrasto, pinça sem salto, WASD/E/Q/Shift, joystick com zona
   morta, blur não deixa câmera andando, M som, H esconde HUD, teclas 0–8
   antes e depois do `S.ready`.

**Critério de aceite honesto por corte:** relocar muda a ordem da
concatenação, então o `index.html` não será byte-idêntico. O critério é:
(a) hash do bloco movido idêntico; (b) diff legível só de relocação;
(c) 67 testes verdes; (d) tamanho/gzip a poucos bytes do baseline, diferença
explicada; (e) prova visual no Moto G52 quando o corte toca tela.

**Depois do fatiamento** (cada um com aprovação própria): extrair controles
internos da closure, dedup `TILE` × origens UV, `npm test` único, e as partes
futuras das metas (`avatar.js`, `missoes.js`, `tempo.js`, `som.js`) entrando
na ordem pelo efeito de carga de cada uma.

## LOD com impostores — 22/12/2026

A pedido do autor ("vamos caprichar e fazer mais LOD com impostores").
Anéis por distância da câmera ao objeto, orçamento por nível em `QUAL`
(`lodPerto`/`lodLonge`/`lodSome`; Baixo 420/1050/1500, Médio 520/1250/1800,
Alto 650/1500/2100), decisão pura em `lodFracao`/`lodImpostor`/`decisaoLod`
(bloco entre sentinelas `LOD_PURO_*`, provado por `source/test_lod.mjs`, 8
testes; suíte total 75).

- **Árvores:** instâncias ordenadas em células espaciais 8×8 (125 km); o
  frame desenha só a fração LOD de cada célula (offset no atributo, sem
  reupload) e pula célula além de `lodSome`. Perto fração 1, longe cai ao
  `lodPiso` e depois a 0. Vista geral no Baixo desenha ~24% das árvores
  (antes ~73% pela fórmula global `700/S.dist`); perto de sítio, a célula
  do centro segue cheia.
- **Impostor contínuo:** no shader, longe o cone achata (×0,38) e alarga
  (×1,45) até disco de copa — morph suave por `smoothstep`, sem troca de
  malha, sem pop. Casas idem, mais suave e com alcance ×1,6 (vila é
  símbolo); além do alcance, culling no vertex shader.
- **Nuvens/pássaros/pluma:** culling por hash estável da instância contra a
  mesma fração LOD (nuvem hasheia o cluster de 3; pluma raleia mantendo a
  silhueta). Quem apaga é o fade da fração até 0 — a névoa atual
  (densidade 0,00038) só cobre ~25–40% nas distâncias do jogo e não
  esconderia corte seco; o teste documenta essa premissa.
- **Impostor pintado:** cor de mata assada no vértice do terreno (mesh
  global e patch, mesma fórmula) onde a árvore nasce — de longe, com a
  fração de árvores baixa, é ela que segura a leitura de floresta.

Risco visual conhecido (só o olho no Moto G52 prova): vista geral com copa
em disco e floresta mais rala pode ler como "ilha careca" se a mata assada
não segurar; pluma mais rala de longe no Baixo.


## Vistas temporárias de foco — Kuralis + várzea (22/12/2026)

A pedido do autor, foco temporário na fatia vertical Kuralis + várzea
(realismo, câmera, iluminação, névoa, rebatimento assado — luz simulada uma
vez e decorada — antes de espalhar o acabamento pela ilha). As teclas/ícones
1–8 deixam de ser os 8 sítios e viram `VISTAS_FOCO` em `source/src/main.js`
(bloco entre sentinelas, provado por `source/test_vistas.mjs`, 10 testes;
suíte total 85). `REF_SITES` em `world.js` fica **intacto** (pluma e casas
leem dele); centros das vistas são derivados dele. Ícones ganharam número
visível (no toque não há hover). Tecla 0 segue vista geral (alias da 8).

| Tecla | Vista | dist/yaw/pitch | Pra julgar |
|---|---|---|---|
| 1 | Chegada do mar | 640 / 0,78 / 0,46 | fatia inteira: costa, vila, serra; névoa e LOD em transição |
| 2 | Vila de Kuralis | 56 / −0,78 / 0,34 | casas e mata de perto; descer com pinça/botão até dist 12 (rua da vila) |
| 3 | Várzea alta | 420 / −2,36 / 0,55 | pé da serra, luz de frente, camadas até o mar |
| 4 | Praia de Kuralis | 260 / 2,36 / 0,34 | costa e espuma — sem rio/foz perto de Kuralis, substituta honesta |
| 5 | Sobrevoo da várzea | 560 / −0,78 / 0,28 | rasante longitudinal, gradiente de LOD e névoa de fundo |
| 6 | Contra a luz | 210 / 0,78 / 0,12 | vila com a serra ao fundo, horizonte baixo; arrastar p/ pitch negativo vê o céu |
| 7 | Monte Kura | 420 / 0,78 / 0,42 | resto da ilha: neve/rocha, pluma |
| 8 (0) | Vista geral | 950 / 0,78 / 0,85 | resto da ilha: a ilha inteira |

Nomes das vistas 1–6 são rótulos temporários de referência, **não**
topônimos canonizados. **Reversão:** apagar o bloco `VISTAS_FOCO` e
restaurar teclado/botões/ativo para `REF_SITES` — vistas originais:
1 Monte Kura, 2 Fenda de Mavakura, 3 Planalto Centralis, 4 Baías de
Mandlav, 5 Várzea de Kuralis, 6 Savana de Suralis, 7 Enseada do Poente,
8 Barra do Talavai (todas dist 240, yaw/pitch inalterados), 0 vista geral,
ícones globo + 8 sítios sem número.

## Direção de arte — biomas e Distrito da Fibra (22/12/2026)

Vibe Conan Exiles/Ark/Far Cry 3–4 em diorama, foco na fatia de Kuralis sem
quebrar o resto: sol forte, sombras legíveis, mata densa escura nas bordas,
contraste natureza orgânica × ocupação geométrica, água especular, névoa
separando planos, cor natural levemente saturada (sem verde neon; paletas
sRGB de referência convertidas à mão p/ o espaço pré-grade).

- **Cor base única:** `corTerrenoBase(alt, moist, river, wx, wz)` em
  `world.js`, chamada pelo mesh global E pelo patch de perto — acabou a
  paleta duplicada divergente (rio binário/água chapada no patch = costura).
  Shade assado continua só no global. Cor não depende de qualidade/pós.
  Guarda-corpo: terra sempre `b - r <= 0,09` (o shader detecta água pela
  cor: `b > r + 0,12 && b > g`).
- **Biomas contínuos** (altitude + umidade + posição u/v, sem fronteira
  dura): várzea úmida de Kuralis (grama viva, turquesa raso, areia clara),
  mata nublada alta/úmida azulada, vale Talavai verde-claro seco com
  terraço, escudo NW/capital dourado seco, savana de Suralis dourada aberta
  (mata assada rala), foz NE com manguezal/lama/água barrenta, baías de
  Mandlav teal profundas com costa verde.
- **Distrito da Fibra:** talhões de cânhamo pintados no vértice na várzea
  de Kuralis (`mascaraFibra`, grade em u/v alinhada à costa/drenagem,
  parcela 15×10 km, hash estável por parcela: jovem/maduro/colheita/pousio,
  bordas/canais escuros, variação leve). Clareira clara na vila. Em tons de
  cinza: mata escura × talhão médio × cidade clara. Árvore dentro de talhão
  vira arbusto (0,3×, pós-passe determinístico, zero RNG extra — vila não
  desloca); casa não nasce em talhão (casas são o último uso do RNG).
- **Árvores:** só cores por espécie (úmida profunda, alta azulada, seca
  oliva/dourada); limiares/densidade/codificação intactos. Mata assada
  sincronizada nos dois meshes via função única.
- **Monte Kura:** neve com viés p/ faces S/SW e limite irregular
  ~3.200–3.700 m (ruído + viés em `misturaNeve`), rocha cinza fria, pluma
  em vapor branco suave. Sem novo draw call.
- **Névoa/céu:** tom quente-úmido leve sincronizado (`GLSL_NEVOA`, céu,
  `clearColor`); densidade intacta (premissa do LOD: névoa fraca no corte).
- **Ficou de fora:** estrada de terra desenhada e cidade cinza/ferrugem
  (atlas de casas cheio), fileiras de cânhamo em geometria, vapor na base
  do gelo além da pluma existente, névoa densa da mata nublada (quebraria a
  premissa do LOD), shade assado no patch. Parcela de talhão borra no
  Baixo (célula global ~3,9 km) até o patch resolver de perto.
- Suíte: 87 testes verdes (world 26, qualidade 25, besiege 8, hud 10,
  lod 8, vistas 10); página ~59,5 KB (gzip ~21,8 KB). Sem verificação
  visual renderizada: a prova é o olho do autor no Moto G52.

## Tarefas autônomas de 22/12/2026 (LOD, pluma, neve)

Três commits separados, sem intervenção do autor, `atlas/` intocado:

- **Calibração do LOD** (`5ce0770`): só a cauda — `lodSome` 1500→1950
  (Baixo), 1800→2150 (Médio), 2100→2350 (Alto). No zoom máximo top-down
  as células ficam a 1.384–1.590 da câmera e a fração média de árvores
  era 0,009 (ilha careca); agora 0,088, vista geral +1,1% de instâncias,
  sítio idêntico. +1 teste de guarda em `test_lod.mjs`.
- **Piso da pluma** (`0097e5c`): marco com piso próprio (`lodPluma`,
  fração mínima 0,60, sem `lodSome`, anéis ×1,6) e Baixo desenhando os
  90 blobs (truncar em 45 cortava o topo). Vista geral Baixo 12/45→85/90,
  zoom máximo 2/45→64/90, nunca some. +1 teste.
- **Auditoria da neve**: transição estava certa; o defeito era contraste
  (grade ACES comprimia rocha×neve a 1,18× ao sol, rocha ao sol mais
  clara que neve em sombra) e face norte pelada (neve zero abaixo de
  3.750 m). Três números: rocha alta basalto quente `[0.45,0.42,0.40]`
  (contraste ao sol 1,30×), viés assimétrico (+380 S/SW, −190 N/NE) e
  janela de neve 70 m abaixo (2880–3680). Linha 50% N 4.154→~3.928 m,
  assimetria S/SW preservada. Teste de contraste atualizado p/ a faixa
  nova (nem preto, nem cinza uniforme). Resíduo: patch sem shade apaga
  modelagem de face de perto — próximo passo se um dia mexer além de
  números.

## Câmera exploradora — 22/12/2026

Aprovada pelo autor após capturas no Moto G52 (zoom máximo antigo, dist
mínima 170, longe demais p/ 1ª/3ª pessoa; 60–69 FPS sobrando no Baixo).
**Escala original respeitada:** ilha de 550.000 km², relevo/clima do
cânone intactos — `world.js` não foi tocado; quem se adaptou foi a
câmera, dentro da escala de diorama atual. Lógica pura entre sentinelas
`CAMERA_PURO_*` em `main.js`, provada por `source/test_camera.mjs`
(11 testes; suíte total 101). Sem verificação renderizada: a prova
visual é o olho do autor no Moto G52 (vista 2 + pinça pra baixo).

- **Distância 12–1400** (`DIST_MIN`/`DIST_MAX`, constante única em todos
  os clamps: vistas, wheel, E/Q, botões, pinça). O piso 12 é honesto
  pros props atuais: casa tem planta ~6,6×5,6 km, altura ~4,9 Y
  (×1,25 = 6,1), espaçamento 8 km, vila raio 44 km; árvore chega a
  ~8,8 Y de topo. Abaixo de ~8 a câmera entra dentro da casa/copa —
  descer mais é reescalar prop, outra decisão.
- **Alvo na altura do terreno:** `targetY` = média do centro + 4 pontos
  de borda (raio 0,6–6 km conforme a distância), suavizado no tempo,
  snap ao trocar de vista. 4 pontos, não 3: simetria sem viés de
  direção ao girar o yaw; custo de 1 amostra bilinear/frame é
  irrelevante e a estabilidade em crista/vale é maior. Média é pro
  alvo; o piso continua **máximo** dos mesmos pontos (média no piso
  enterraria a câmera no ponto alto).
- **Pitch −0,35 a 1,45:** arrastar até olhar o horizonte/céu, sem virar
  de cabeça pra baixo. Vista 6 baixou p/ pitch 0,12; vista 2 desce a
  dist 56 (era 170).
- **Colisão:** piso amostrado ao redor com margem proporcional
  `clamp(dist×0,06, 0,55, 6)` (0,72 Y a dist 12, cobre o micro-relevo
  do patch ±0,28; fator 0,06 e não 0,15 porque margem/dist é o ângulo
  mínimo de olhar pra baixo no plano — 0,15 travaria ~8,5° e o pitch
  de horizonte nunca apareceria). Sobe na hora, desce suavizado (sem
  tremer no clamp). Casa no regime perto vira piso de telhado (só as
  desenhadas no nível): desliza por cima, não entra na parede.
- **Inclinação de 70° (diretriz do autor):** no regime perto do chão
  (dist ≤80 e pitch ≤0,65), subida com gradiente visual
  (`groundHeight`, Y/km) acima de tan 70° bloqueia, com deslize pela
  encosta; descer e contornar são livres, voo orbital longe não
  bloqueia. Medido no mundo: a serra da várzea chega a ~47° visuais
  (escalável), >70° só em penhasco/costa íngreme — a regra morde onde
  deve, não vira parede invisível na serra comum.
- **Varredura anti-túnel:** deslocamento do frame em substeps
  proporcionais (passo máx. ~3% da distância, 0,35 km colado, teto
  3 km); cada substep testa inclinação e amostra o piso da câmera no
  caminho. Velocidade proporcional não é desculpa pra colisão furada:
  nem Shift+joystick atravessa serra/casa entre frames.
- **Velocidade proporcional:** `clamp(dist×0,6, 1,5, 85)` un/s, Shift
  ×3 (7,2 un/s na rua a dist 12; 85/255 longe, como antes). Joystick
  mantém o ×2,2 conhecido do G52 sobre a mesma base. Zoom E/Q/botões
  multiplicativo `exp(∓1,2·dt)` (Shift ×2): 170→12 em ~2,2 s.
  Wheel/pinça já eram multiplicativos.
- **Near dinâmico** `clamp(dist×0,02, 0,02, 1)`; **far fixo 4000**
  (oceano ±4000 — encolher cortaria o horizonte).
- **FOV em retrato:** meia-FOV 0,45 rad de longe/paisagem (intacto);
  ao descer em retrato alarga até 0,62 rad (71° verticais), gradual em
  log(dist) até o antigo mínimo 170 — a dist 12 uma casa de 6,6 km
  cabe na largura do G52 (visível ~7,7 km; sem isso eram ~5,1).
- **Névoa por distância:** faixa `clamp(dist×0,8, 6, 120)`–
  `clamp(dist×4, 60, 420)` via uniform; de dist 150 pra cima é a faixa
  de sempre (120–420), colado na vila é 9,6–60 (vila não apaga,
  horizonte continua enevoado). **Céu acompanha o pitch** (gradiente e
  sol deslocam; antes fixos em espaço de tela).
- **Patch de perto:** tamanho mínimo 30 km, micro-relevo/offset
  afinando a ~0 na borda (sem degrau contra o mesh global), histerese
  com piso absoluto (sem recomputar quase todo frame perto).
- **LOD intacto de propósito:** anéis não encolheram — fração de
  árvores é por célula de 125 km ao centro; anel curto raleava árvore
  aos pés. Perto, célula do centro já está em fração 1 (geometria
  completa). HUD: medidor recalibrado p/ log(12–1400); bússola igual.
- **Ficou de fora:** sol do céu não gira com o yaw (só sobe/desce com
  o pitch); colisão com copa de árvore (câmera pode atravessar copa
  colada — prop sem cilindro de colisão); avatar/1ª pessoa de verdade
  é a meta 2, isto é câmera exploradora orbital que desce à rua.

## Água Gerstner/glitter/espuma — item 1/5 da fila (22/12/2026)

Mar estilo Far Cry na costa de Kuralis e nos portos, lógica das skills
MengTo adaptada ao WebGL2 próprio (sem Three.js, sem asset externo, sem
draw call novo: mesmo programa do terreno desenha oceano, mesh global e
patch). Escala/relevo/clima do cânone intactos — `world.js` não foi
tocado; a profundidade vem da cor de bioma que já existia.

- **Vertex:** 2 swells longos de Gerstner (λ 31/17 km, amplitude total
  ≤0,054 Y no Baixo) só no mar dentro do mapa — rio e quad do oceano
  (±4000, sem vértice) parados; areia fixa, a linha d'água respira.
  Direção dos alísios de SE p/ NW, a mesma do balanço das árvores: em
  Kuralis a onda entra na praia.
- **Fragmento:** derivada analítica de 3 ondas (4 no Médio/Alto) p/
  normal com crista afiada, glitter especular do sol (fechado + véu),
  fresnel de céu (de cima turquesa, rasante espelho), espuma em renda
  na margem (banda viajando no espaço do raso = contorno paralelo à
  costa em qualquer porto) e na quebra da crista. Rio fica manso, sem
  espuma. Substitui o trio de noise antigo (3 noises/pixel de água)
  por 1 noise + 1 tap da textura de detalhe: custo por pixel contido
  no Baixo, chop some com a distância p/ não virar shimmer.
- **Gradiente por canto:** turquesa raso → azul profundo lido do canal
  verde da cor de bioma; foz barrenta espuma menos, baía de Mandlav
  fica teal no meio. Quad do oceano desceu p/ −0,50 Y (sob o fundo
  clampado −0,48): antes a −0,25 ele cortava o gradiente abaixo de
  ~−21 m; a cor profunda converge p/ a cor do quad, sem costura.
- **Vento manda:** amplitude/declive escalam com `QUAL.vento` vivo —
  queda automática de qualidade acalma o mar sem reload.
- Suíte: 102 testes verdes (+1 essencial em `test_besiege.mjs`); página
  ~66,0 KB (gzip ~24,4 KB). Sem verificação visual renderizada: julgar
  nas vistas 4 (praia/espuma), 1 (chegada/glitter), 6 (contra-luz,
  caminho do sol) e 8 (geral, sem shimmer) no Moto G52. Risco conhecido:
  costura móvel do swell na borda do patch de perto e espuma larga
  demais no anel raso — números de ajuste são `raso`, `margem` e
  amplitude no shader do terreno em `main.js`.

## Luz — feixes e céu procedural — item 2/5 da fila (22/12/2026)

Sky rays + céu procedural, lógica das skills MengTo adaptada ao WebGL2
próprio (sem Three.js, sem volumetria, sem draw call novo — continua 10).
Escala/relevo/clima do cânone intactos — `world.js` não foi tocado;
rebatimento assado do vértice preservado e grade único (tudo pré-grade:
cena no Baixo, pós no Médio/Alto, sem ACES duplo).

- **Feixe analítico na névoa compartilhada** (`GLSL_NEVOA`, terreno/
  árvore/casa): lacunas de copa projetadas ao longo de `SOL_DIR` até um
  plano de copa — o padrão inclina com a altura como feixe atravessando
  copa/telhado. Modulado por alinhamento com o sol (forward scattering
  contra a luz + piso de luz salpicada de costas), altura (morre na
  serra/neve), distância (morre na vista geral), fator de névoa, mata
  assada inferida da cor (verde escuro acende; dourado seco e água —
  glitter já é o feixe do mar — quase não) e foco geográfico na fatia
  úmida de Kuralis (piso 0,12 fora dela). Deriva lenta = vento na copa.
- **Intensidade por nível** (`QUAL.luz` 0,5/0,8/1,0, lido vivo — queda
  automática reduz sem reload): Baixo roda 1 oitava do padrão, Médio/
  Alto somam a 2ª por branch uniforme; pixel alto/longe nem calcula a
  lacuna. Teto aditivo do Baixo ~0,12 pré-grade (provado em teste).
- **Céu pelo raio real da câmera** (base fwd/right/up do `mat4`, fim do
  sol fixo em espaço de tela que não girava com o yaw): gradiente por
  elevação, disco (raio ~1,6°, pré-grade >1 p/ o ACES rolar o ombro e o
  pós florescer) e halo na direção real `SOL_DIR` (elevação ~54,6°:
  disco só aparece olhando pra cima perto do pitch mínimo; halo lê na
  vista 6), horizonte da **mesma** `corHorizonte` da névoa — casa por
  construção. `uTom` segue o centro: quente-úmido no barlavento de
  Kuralis, base mais azul e sol menos quente fora (savana/capital não
  lavam). De quebra, o `gl.clear` que vivia dentro de um comentário
  voltou a executar (o céu fazia o papel dele).
- Suíte: 103 testes verdes (+1 essencial em `test_besiege.mjs`); página
  ~70,0 KB (gzip ~25,9 KB — string GLSL não minifica e a névoa é
  compartilhada por 3 programas). Sem verificação visual renderizada:
  julgar nas vistas 6 (contra-luz: feixes + halo), 2 (vila: luz
  salpicada em telhado/mata, girar p/ NW acende o feixe), 1 (chegada:
  horizonte casado) e 8 (geral: sem feixe, céu seco) no Moto G52.
  Risco conhecido: feixe sutil demais no Baixo (aditivo típico ~0,06
  pré-grade no pico da lacuna) ou faixa larga demais lendo como listra
  — números de ajuste são o coeficiente 0,32, a frequência 1,55 da
  `lacunaCopa` e `QUAL.luz`, todos em `main.js`.

## Terreno — material por declive/margem/neve — item 3/5 da fila (22/12/2026)

Mistura de material de paisagem estilo Conan/Ark/Far Cry, lógica das
skills MengTo adaptada ao WebGL2 próprio (sem Three.js, sem asset, sem
draw call novo — continua 10). Relevo/clima do cânone intactos:
`generateWorld` não foi tocado e o hash do `tMapData` é idêntico ao de
antes do item; `world.js` só extraiu `pesoFoz` (mesma matemática),
devolveu o declive no `corAltitude` e reduziu o peso da rocha de
encosta no canto (0,70 → 0,35) p/ não somar com a máscara nova.

- **Máscara por pixel, não por canto:** declive, altitude, neve e peso
  da foz viajam num atributo `aMat` (vec4) idêntico no mesh global e no
  patch (mesma fonte em `world.js`, altitude crua sem micro-relevo);
  rocha/areia/molhado resolvem no fragmento, quebrados pelo detalhe
  procedural em coordenadas do mundo — a transição não segue a
  resolução do vértice, sem costura global×patch nem mancha dura.
  Alvos de cor escalam pela luminância do canto (teto ~1): o shade
  assado do global e a cor crua do patch mantêm a relação com o
  entorno, e areia/neve já claras não estouram.
- **Rocha exposta por declive:** rampa suave declive 0,26–0,55
  (~30–47° visuais), teto 0,78, estrato sutil por altitude quebrado
  pelo detalhe; some na praia (alt < 8 m) e onde a neve segura.
- **Margem por altura sobre a água:** faixa molhada escura/fria junto
  à linha d'água (0–9 m, a espuma do item 1 respira do outro lado) e
  franja de areia até ~52 m, decaindo terra adentro; na foz NE o alvo
  é lama e a máscara cai — manguezal não vira praia clara. Biomas por
  canto intactos: várzea+fibra, mata nublada, vale, NW dourado, savana
  de Suralis, foz, Mandlav teal.
- **Neve:** mistura do canto intacta (altitude + declive + viés S/SW do
  Kura); o fragmento só suprime a rocha onde ela segura, esfria a
  sombra nos grãos baixos do detalhe e, no Médio/Alto, soma brilho de
  gelo contido.
- **Detalhe por nível** (`QUAL.terreno` 0,7/0,9/1,0, lido vivo — queda
  automática contém sem reload): Baixo reusa os taps de detalhe que já
  pagava (amplitude de grão igual à de antes, ±0,08; grão fraco em
  areia/neve, forte em mata/grama); Médio/Alto somam 1 oitava de noise
  por branch uniforme. Custo por pixel do Baixo: aritmética sobre taps
  existentes, nenhum tap novo.
- Suíte: 104 testes verdes (+1 essencial em `test_besiege.mjs`); página
  ~73,5 KB (gzip ~27,2 KB). Sem verificação visual renderizada: julgar
  nas vistas 4 (praia: molhado/areia), 3 (várzea alta: rocha na serra),
  7 (Kura: neve×rocha) e 1 (chegada: margem sem costura do patch) no
  Moto G52. Risco conhecido: franja de areia larga/clara demais em
  costa baixa e estrato lendo como faixa no flanco do Kura — números de
  ajuste são as rampas de `mascarasTerreno`/GLSL e o coeficiente do
  estrato, em `main.js`.

## Construção modular em estágios — item 4/5 da fila (22/12/2026)

Estruturas modulares + montagem em estágios estilo Conan/Ark, lógica das
skills MengTo adaptada ao WebGL2 próprio (sem Three.js, sem asset, sem
draw call novo — continua 10), preparando a Escala do Tempo (meta 8).
Escala/relevo/clima do cânone intactos — `world.js` não foi tocado; a
vila nasce nas mesmas posições (hash da posição em `inst2.w`, antes
padding, sem RNG novo).

- **Kit no mesmo mesh instanciado** (atributo `aMod` por vértice, 294
  vértices/casa contra 66; contagens 24/48/80 intactas): fundação de
  pedra (base + laje + degrau), estrutura de madeira (paredes, oitões,
  postes de canto, vigas, porta, janelas), cobertura (palha/telha +
  cumeeira) e anexo alternativo — varanda lean-to (~42% das casas) ou
  silo octogonal da fibra (~16%), resto sem anexo; anexo apontado pra
  casa vizinha é suprimido em pós-passe determinístico. Píer ficou de
  fora: lote da vila não é margem — píer pede posicionamento na costa,
  junto da Escala do Tempo.
- **Estágio por instância:** progresso = época global `S.epoca` (0..1)
  menos o hash da casa — época 0 só terreno, 1 todas prontas, no meio a
  vila mistura fundação/estrutura/cobertura/anexo/pronta. Cada módulo
  cresce do seu âncora em janela própria no vertex shader (fundação
  0–0,25, estrutura 0,22–0,58, cobertura 0,55–0,82, anexo 0,80–1);
  madeira em obra lê mais clara. LOD/impostor de casa intactos (a obra
  achata junto de longe).
- **Controle mínimo e reversível, sem UI nova:** padrão época 1 (vila
  pronta como antes, + anexos); tecla **T** constrói do zero em ~10 s,
  **,/.** ajusta a época de 5 em 5%, **`?epoca=0..1`** fixa p/ julgar
  no Moto G52 sem teclado. Slider por sítio é a Escala do Tempo.
- **Colisão acompanha a obra:** terreno livre, fundação é degrau,
  parede sem telhado é mais baixa, pronta volta aos 4,9 de sempre;
  varanda/silo colidem na zona deles (silo 5,95).
- Suíte: 105 testes verdes (+1 essencial em `test_besiege.mjs`); página
  ~78,7 KB (gzip ~28,9 KB). Sem verificação visual renderizada: julgar
  na vista 2 (vila: postes/porta/varanda/silo; descer à rua) e com
  `?epoca=0.55` ou tecla T (mistura de estágios) no Moto G52. Risco
  conhecido: módulo crescendo do âncora pode ler como "inflando" em
  vez de montando, anexo pode flutuar/enterrar em lote inclinado e
  varanda/silo em toda vila pronta pode poluir a leitura de longe —
  números de ajuste são as janelas `JANELAS_MODULO`, os limiares de
  `varianteAnexo` e a duração da tecla T, em `main.js`.

## Câmera/oclusão e mobile — item 5/5 da fila (22/12/2026)

Lógica de câmera de jogo + mobile das skills MengTo adaptada ao WebGL2
próprio (sem Three.js, sem draw call novo — continua 10). Escala de
550.000 km², bioma/direção, 70° impossível de escalar, alvo média
centro+4 bordas, substep+varredura, WASD/teclas 0–8/T/,/. e vistas
intactos; `world.js` não foi tocado.

- **Oclusão com borda suave:** piso de casa/anexo/copa desce gradual
  numa folga curta fora da planta (`pisoComBorda`) — a câmera desliza
  por cima em vez de saltar ao cruzar a borda; além da folga, nada
  (sem parede invisível longe, quem manda é o piso do terreno).
- **Casa na planta real:** retângulo girado do telhado (3,4×2,85) em
  vez do círculo r=3,4 que deixava os cantos fora; sem gate de regime
  (dist>80 com pitch baixo e pitch alto colado entravam na casa) —
  custo limitado pela distância aos centros de vila e teto abaixo da
  câmera longe/alto não faz nada. Colisão segue o estágio da obra.
- **Árvore grande colide:** hash espacial 4 km só das de topo ≥3,4 Y
  (mata úmida alta e pinheiro alto; arbusto da fibra não vira parede),
  piso = superfície do cone da copa + folga, ligado no frame e na
  varredura. Perto a fração LOD da célula é 1: colidível = desenhada.
- **Arrasto com inércia contida:** velocidade média do gesto, teto
  2,5 rad/s, decaimento exponencial; dedo novo, pinça, vista e
  segurar parado antes de soltar zeram. Roda normalizada (linha do
  Firefox, pinça de trackpad com ctrl).
- **Toque no Moto G52:** pinça com limiar de 24 px (dedos colados
  reancoram sem salto ao abrir; par estável = 2 primeiros ponteiros,
  trocar dedo reancora); joystick com deadzone 0,15 + curva fina
  (meio do curso ~0,30, total 1) e dedo reserva que assume sem
  re-toque; subir/descer por conjunto de ponteiros; ícones de vista
  só voam em toque (arrasto >12 px não dispara) e qualidade trocou
  pointerdown por click (arrastar pra fora cancela, sem reload no
  meio do gesto); HUD/lista/container com `pointer-events:none` e
  botões `auto` (placa não rouba arrasto/pinça); `viewport-fit=cover`
  ativa as safe areas que já existiam, alvos ≥44 px mantidos.
- Suíte: 108 testes verdes (+2 câmera, +1 HUD). Sem verificação
  visual/touch real: julgar na vista 2 descendo à rua e girando entre
  casas/árvores grandes (deslize sem salto nem entrar na copa), pinça
  começando com dedos colados, joystick em meia deflexão e troca de
  polegar, arrastar sobre o HUD e sobre os ícones no Moto G52. Risco
  conhecido: inércia pode parecer escorregadia se o teto/decaimento
  não casarem com o dedo dele e a folga da copa pode levantar a câmera
  cedo demais em mata fechada — números de ajuste são teto 2,5 e
  decaimento 4,5 (`decairVelocidade`), folgas de `pisoComBorda`/
  `pisoCopaArvore` e curva 1,35 de `respostaJoystick`, em `main.js`.

## Casas: orçamento do G52 fechado antes de construir (23/12/2026)

Plano das casas aprovado por Phylippus em 23/12/2026 (tipologia por
bioma, orçamento, kit modular, escala/rua, Escala do Tempo). Auditoria
medida no código antes de qualquer geometria nova:

- **Mesh atual: 98 tri / 294 vértices por casa**, um draw instanciado.
  Varanda e silo são exclusivos pelo hash mas os dois pagam vértice em
  toda casa (~31% colapsa num ponto): colapso poupa raster, nunca
  vértice. Casa é ~1% do custo de vértice das árvores; o gargalo dela
  é fragmento com a câmera colada na vila, não triângulo.
- **Teto fechado: mesh ≤ 180 tri (540 vértices)**, um mesh só pros 3
  níveis (queda automática não reconstrói geometria, quem manda é o
  Baixo). Distribuição: tipologia ≤ +36 (morph/atlas custam 0, variante
  geométrica exclusiva paga em 100% das instâncias), kit ≤ +20, rua
  ≤ +26, época +0. Passar do teto só trocando instância × tri constante.
- **Instâncias com as vilas novas: 40/90/148** (Baixo/Médio/Alto),
  interleave ponderado no spawn p/ toda vila aparecer em todo nível —
  prefixo puro deixaria vila nova invisível fora do Alto.
- **Detalhe colapsa no Baixo:** `aMod` fracionário 0,5 marca detalhe
  (postes de canto, vigas do beiral — 20 tri) e o uniform `uQual`
  colapsa no Baixo, fica no Médio/Alto. Fundação, paredes, telhado,
  porta, janelas frontais e silhueta da tipologia nunca somem; silo não
  colapsa inteiro (marco vertical da vila).
- **Culling de CPU por centro de vila:** todos os centros além de
  2.400 da câmera pula o draw inteiro — único culling que zera custo;
  o early-out no shader (lodSome × 1,6) quase nunca dispara e fica como
  proteção. Sem LOD de fração p/ casa: sumir casa individual lê como bug.

## Casas frente 1: tipologia por bioma (23/12/2026)

5 tipos no mesmo mesh instanciado, morph no vertex shader (escala XZ +
altura por faixa), tipo empacotado em `inst2.y = tipo + telha/2`, sem
atributo nem draw call novo. Mesh 98 → 116 tri (postes/laje da palafita),
dentro do teto de 180.

- **0 Kuralis** várzea: referência atual, silo da fibra em ~45%.
- **1 Centralis** serrana: bloco baixo de pedra (parede remap p/ pedra),
  telha 90%, vila nova no planalto (alt 900–1900).
- **2 Suralis** savana: larga e baixa, palha 100%, varanda-sombra 60%,
  vila na costa SE seca.
- **3 Vale Talavai/Tepuni**: estreita e alta, telhado 49° sobre arrimo,
  vila no eixo do vale.
- **4 Porto Marciano**: palafita suspensa (postes + deck de madeira,
  fundação sólida some), vila na borda da foz (alt −30–120).
- Mandlav segue tipo 0 costeiro. Total 148 instâncias, QUAL.casas
  40/90/148 com interleave ponderado (cotas 4/2/1/1/1/1 por ciclo):
  toda vila aparece em todo nível, Kuralis é 16 das 40 do Baixo.
- Colisão acompanha o tipo (`alturaCasa`/`pisoCasas` com morph).
  Risco: impostor de longe achata os 5 tipos na mesma mancha — tipologia
  lê de perto/médio; encosta em Centralis/Vale pode flutuar um canto.

## Casas frente 2: kit modular refinado (23/12/2026)

Mesh 116 → 144 tri (teto 180). Janela em todas as faces (laterais +
fundos), moldura da porta e guarda-corpo da varanda como detalhe
(colapsam no Baixo), chaminé de pedra, galpão agroindustrial como
módulo 5 (anexo alternativo só de Kuralis, faixa alta do hash — silo
continua existindo) e zinco: parte das coberturas de telha vira chapa
cinza-azulada por hash, sem atlas novo. Colisão do galpão incluída.
Risco: relevo de janela/porta é overdraw de fragmento com a câmera
colada na vila — validar FPS dentro da vila, não na vista geral.

## Casas frente 3: escala e rua (23/12/2026)

Mesh 144 → 168 tri (teto 180). Lote hexagonal plano (anel de pedra,
raio 6,85) + caminho da porta nascem com a fundação; cerca fecha com o
anexo e é detalhe (some no Baixo). Sem colisão, sem draw call novo, sem
quebrar a escala sagrada: quarteirão-símbolo ao redor da casa-símbolo,
leitura urbana p/ câmera a distância 12. Risco: lote gira/escala com a
instância, então hexágonos vizinhos não tessellam perfeito — lê como
quarteirão orgânico, não grade; em encosta o anel plano pode enterrar
um lado.

## Casas frente 4: Escala do Tempo nas casas (23/12/2026)

Época global (`T` constrói em ~10 s, `,/.` ajusta, `?epoca=` fixa) agora
lê como história da vila, +0 tri: **palafita** (época <0,3: toda casa
suspensa em postes, palha, madeira escura; assenta no chão por limiar
do hash) → **madeira** (0,3–0,6, tipologia por bioma) → **alvenaria
hexagonal** (>0,6: telha na maioria, parede de pedra numa parte) →
**era Tupã** (>0,85: zinco claro e tint frio numa parte). HUD nomeia a
era ao ajustar. Padrão época 1 mistura alvenaria/Tupã sobre a tipologia.
Risco: transição palafita→chão é degrau por casa (limiar do hash), não
morph contínuo; slider por sítio continua sendo a Escala do Tempo cheia.

## Recorte 1:1 — frente 1: matemática de coordenadas/transição (23/12/2026)

Desenho aprovado pelo autor: dois regimes com zoom contínuo estilo Google
Earth — mapa-mundo (casa-símbolo ~6,6 km, sobrevoo) e recorte 1:1 (casa
~8 m, rua, lote) — troca escondida na névoa, centro autoral em Kuralis +
grade procedural de células vizinhas, sem parede invisível. Esta frente
entrega **só a matemática + integração mínima demonstrável**; geometria
1:1, terreno local, rua e movimento no recorte são as frentes seguintes.

### Contrato (o que as frentes 2–5 consomem — não reinventar)

Tudo em `world.js`, bloco puro entre sentinelas `RECORTE_PURO_INICIO/FIM`
(sem DOM/WebGL), e o estado do frame em `S.recorte` (`main.js`).

- **Âncora:** centro da vila de Kuralis, `ANCORA_RECORTE = REF_SITES[4] +
  (10, 14)` km (≈ 232,74; 95,32) — o mesmo centro das casas/vistas/
  máscara da fibra. `REF_SITES[4]` cru é o ponto da várzea, não a vila.
- **Unidades e eixos:** mapa = `wx/wz` em **km**, Y do render =
  `alt(m) * ALT_TO_Y`; recorte = `x/z` em **metros locais**, Y local =
  metros acima do datum da âncora. Eixos locais **paralelos** aos do
  mundo (x = +wx leste, z = +wz sul, sem rotação): conversão é
  translação + ×1000, centro da tela corresponde nos dois regimes sem
  pulo lateral. Origem local (0,0) = âncora.
- **Conversões (inversas exatas):** `mundoParaLocal(wx,wz) -> {x,z}` (m),
  `localParaMundo(x,z) -> {wx,wz}` (km),
  `deltaLocalParaMundo(dxM,dzM) -> {dwx,dwz}` (km; é como andar no
  recorte escreve de volta em `S.centerX/Z`).
- **Células:** `RECORTE.celulaM = 512`. `celulaRecorte(x,z) -> {cx,cz,
  origemX,origemZ,dx,dz,autoral}`; célula autoral (0,0) **centrada** na
  âncora ([−256,256) m), vizinhas −1..1, e a função vale p/ qualquer
  x/z (floor) — sem parede. O 3×3 carregado é ao redor de
  `S.recorte.celulaCentro`, não fixo na âncora: descer a 10 km dela cai
  em célula procedural distante, coerente com a geografia literal.
  Semente procedural por célula (frente da grade): derivar de `cx,cz`
  com `hash2`, nunca de RNG sequencial.
- **Datum vertical:** `altAncoraRecorteM()` = altitude real da âncora
  (≈ 338,3 m), amostrar **uma vez** depois do `generateWorld` e congelar
  — reamostrar por frame faz o chão pular. `alturaLocalM(wx,wz,datum)`
  dá o Y local do chão do mapa (texel de ~1,95 km ⇒ ~plano dentro do
  recorte; micro-relevo/rua soma sobre o datum, sem mexer nele).
- **Transição:** `estadoTransicaoRecorte(dist, centerX, centerZ)` →
  `{t, tDist, gate, veu, pesoMapa, pesoRecorte, ancora,
  distCentroAncoraKm, centroLocal, celulaCentro, distLocalM}`.
  `t` ∈ [0,1] (0 mapa, 1 recorte) = rampa em **log(dist)** entre
  `distInicio=48` km e `distFim=14` km (vista da vila a 56 fica intacta;
  `DIST_MIN=12` já é recorte pleno) × **gate radial** do centro da
  câmera à âncora (cheio ≤ 10 km, zero ≥ 34 km): descer longe de
  Kuralis não troca de regime e andar pra fora baixo desfaz a troca
  suave. `veu = 4t(1−t)` (pico no meio, zero nos regimes puros) é o
  parâmetro do crossfade. `distLocalM` interpola em log de 640 m
  (bairro, célula inteira) a 26 m (rua) pelo `tDist`.
- **Câmera local:** `posicaoCameraLocal(estado, yaw, pitch, alvoYM=0) ->
  {alvo, pos}` em metros, **mesma convenção do `mat4`** do mapa
  (`pos = alvo + dist*[cos(pitch)sin(yaw), sin(pitch),
  cos(pitch)cos(yaw)]`): mesmo yaw/pitch/centro = mesmo enquadramento.
  MVP/near/far do recorte são da frente de render (near/far em metros
  locais, não os 0,02–1/4000 do mapa).
- **Movimento (frente da câmera):** velocidade do centro via
  `passoCentroRecorteKm(velocidadeCamera(S.dist, shift), S.recorte)`
  (km/s; interpola em log até 0,6·distLocalM m/s — t=0 devolve a do mapa
  intacta, t=1 andar na rua move o centro 0,026 km por 26 m) e
  deslocamento escrito com `deltaLocalParaMundo`. Zoom abaixo da rua
  (distLocalM < 26) é extensão futura do parâmetro de zoom com t=1
  saturado — não mexer nos limiares 48/14 pra isso.
- **Névoa/crossfade (uniform):** `uRecorte = (t, veu)` e
  `uAncora = (wx, wz)` declarados no `GLSL_NEVOA` compartilhado e
  setados por frame nos programas de terreno/árvore/casa. `nevoa()`
  engrossa a densidade por `1 + 36·veu` e `faixaNevoaRecorte(dist,
  estado, faixaNevoa(dist))` aperta a faixa no meio da troca (fora dela
  devolve a base intacta). Geometria local que reusar `nevoa()` passa
  `uCamPos`/`uNevoaFaixa` **nas unidades da cena** (metros); `uRecorte`
  é o mesmo nos dois regimes. `fadeSimbolo(wpos)` no GLSL espelha
  `RECORTE.fadeSimboloKm = [18, 44]` km.

### Integração demonstrável desta frente (sem geometria 1:1 ainda)

Descendo na vista 2 (Vila de Kuralis, dist 56) e aproximando: a partir
de dist 48 o HUD mostra `recorte N%` junto do FPS; no meio da troca
(dist ≈ 26) a névoa engrossa (véu) e casa/árvore-símbolo perto da
âncora dissolvem p/ a cor do horizonte (teto 0,88, terreno nunca apaga
— continuidade do chão); em dist ≤ 14 os símbolos centrais viraram
fantasma de névoa e o estado é recorte pleno, pronto p/ a geometria
das próximas frentes entrar por cima. Longe de Kuralis, nada muda em
nenhuma distância. Sem draw call novo, sem custo no Baixo além de
uniforms por frame e aritmética por pixel já paga na névoa.

Risco conhecido: véu/fade fortes ou fracos demais só o olho no Moto G52
julga — números de ajuste são `RECORTE.distInicio/distFim/raioCheioKm/
raioZeroKm/fadeSimboloKm` (`world.js`), o `36.0` do véu e o `0.88` do
fade (`main.js`). Suíte segue 26 verdes (sem teste novo: regra da poda;
invariantes da matemática conferidos em verificação ad-hoc — endpoints,
monotonicidade, gate, ida-volta, células, câmera, faixa e passo).

## Recorte 1:1 — frente 2: grade de células + streaming (23/12/2026)

A máquina de células + chão mínimo demonstrável. Centro autoral detalhado
é a frente 3, entorno procedural rico é a frente 4 — nada disso entrou.
Lógica pura em `world.js` entre sentinelas `RECORTE_CELULAS_PURO_*`;
streaming/render em `main.js` (`initGL`, bloco "Recorte 1:1 (frente 2)").

### Contrato (o que as frentes 3–5 consomem)

- **Grade 3×3 sem parede:** células de 512 m ao redor de
  `S.recorte.celulaCentro` (não fixas na âncora). `celulasDesejadasRecorte`
  devolve as 9 em ordem de prioridade (centro, depois anel);
  `planoStreamingRecorte(centro, chavesCarregadas)` decide
  manter/descarregar (ficou atrás, fora do 3×3)/fila. Slots fixos (9) com
  buffers pré-alocados: descarregar libera slot, nunca realoca buffer.
  Fora da transição (`t ≤ 0,01`) não gera nada e o cache fica quente —
  voltar à vila é instantâneo; ao descer em outro ponto, o plano troca o
  3×3 inteiro pela fila priorizada.
- **Determinismo por célula:** `sementeCelulaRecorte(cx,cz)` (uint32) e
  `hashCelulaRecorte(cx,cz,sal)` derivam de `hash2(cx,cz)` — nunca RNG
  sequencial, ordem de chegada não muda o resultado. Frente 4 posiciona
  prop com esses hashes (sal próprio por tipo de prop).
- **Chão 1:1:** vértice em `alturaChaoLocalM(x,z,datum)` = relevo do mapa
  no ponto correspondente + `alturaMicroRecorte` (ruído contínuo em
  coordenadas locais globais, ~±1,9 m, achatado em rua/praça; sem degrau
  na borda da célula). Datum `altAncoraRecorteM()` (≈338,3 m) congelado
  uma vez no `initGL`. É a fonte única de altura p/ assentar casa/prop
  (frentes 3–4) e p/ alvo/piso da câmera local (frente 5).
- **Rua placeholder = alinhamento provisório:** grade global de
  quarteirões de 64 m (rua de 8 m nos múltiplos de 64, lotes de 16 m),
  avenidas de 14 m em cruz na âncora (x=0, z=0) e praça de raio 32 m
  achatada no centro — `RECORTE_GRADE`/`mascaraRuaRecorte` em `world.js`,
  espelhados por pixel no fragmento (vértice de 16 m no Baixo não resolve
  rua de 8 m). Frente 3 pode redesenhar a célula autoral, mas manter o
  alinhamento nas bordas p/ a rua atravessar p/ as vizinhas sem costura;
  frente 4 não planta prop onde `mascaraRuaRecorte > 0`. Borda de célula
  em linha teal discreta é debug de streaming legível — sai quando o
  conteúdo final entrar.
- **Render/crossfade:** chão desenhado por cima do mapa com
  `posicaoCameraLocal` (mesma convenção do `mat4`, FOV herdado, near/far
  em metros 0,08–1,5/3200, piso simples chão+1,7 m), depth limpo antes
  (depth do mapa é em km, incomparável), alfa `alfaRecorte(t)` =
  smoothstep(0,18; 0,72; t) — nasce dentro do véu, pleno antes de t=1 —
  × fade radial 640–780 m do centro (borda do 3×3 dissolve, sem parede).
  Névoa em **metros** (`faixaNevoaLocalM`: rua 35–240 m, bairro
  420–1100 m) com o horizonte compartilhado `corHorizonte`; **não** reusa
  `nevoa()` do mapa (constantes em km + feixe/foco da fatia saturavam em
  metros) — desvio consciente do contrato da frente 1, horizonte casa por
  construção do mesmo jeito. HUD mostra `recorte N% · células X/9`
  (`S.recorteCelulas`).

### Orçamento fechado por nível (`ORCAMENTO_RECORTE`, derivados em `orcamentoRecorte`)

Snapshot na abertura (como G/árvores: queda automática ao vivo não
reconstrói malha; só o ritmo de geração lê o nível vivo). Geração
amortizada: teto de vértices/frame = 1 célula/frame nos 3 níveis
(centro primeiro; 3×3 cheio em ~9 frames na descida; cruzar de célula
gera 3 novas em 3 frames, na borda enevoada). Garantia de progresso: a
1ª célula da fila sempre gera, mesmo se a queda ao vivo encolher o teto
abaixo de uma célula da malha snapshot. Instâncias/tri de props são
**reserva teto** das frentes 3–4 (casa local ≤180 tri, já fechado).

| Nível | seg/célula (passo) | chão 9 células | inst. reserva | tri total teto | buffers | geração/frame |
|---|---|---|---|---|---|---|
| Baixo (G52) | 32 (16 m) | 9.801 v / 18.432 tri | 160 (≤28.800 tri) | 47.232 | ~451 KiB | ≤1.152 v (1 célula) |
| Médio | 48 (10,7 m) | 21.609 v / 41.472 tri | 320 (≤57.600 tri) | 99.072 | ~1.002 KiB | ≤2.600 v (1 célula) |
| Alto | 64 (8 m) | 38.025 v / 73.728 tri | 640 (≤115.200 tri) | 188.928 | ~1.775 KiB | ≤4.500 v (1 célula) |

Custo novo só com `t` subindo: até 9 draw calls (1/célula pronta) e 1
camada de fragmento em tela cheia; em `t=0`, zero draw e zero geração.
Cor do bioma amostrada 1×/célula (centro) — por vértice custava ~60% da
geração à toa (bioma varia em km); variação fina é shade/noise do vértice
+ bloco/lote do fragmento.

### Onde olhar / risco

Vista 2 (Vila de Kuralis, dist 56) e aproximar: a partir de dist ~40 o
HUD conta células subindo até 9/9; perto de dist 26 (véu máximo) o chão
1:1 materializa — grade de quarteirões, avenidas em cruz, praça no centro,
bordas teal das células; em dist 12–14, rua a 26 m locais com névoa
fechando ~240 m. Andar baixo cruzando a borda teal: células novas entram
à frente sem parede. Risco conhecido (só o olho no Moto G52 julga):
alfa/véu deixando o chão fantasma ou duro demais, grade placeholder lendo
como tabuleiro, tint por célula virando patchwork, e custo de fragmento
em tela cheia somado ao mapa ainda desenhado atrás — números de ajuste
são `alfaRecorte`/`faixaNevoaLocalM` (`world.js`), fade radial
640–780 e coeficientes de rua/borda no fragmento do recorte (`main.js`).
Suíte segue 26 verdes (sem teste novo: regra da poda; invariantes
conferidos em verificação ad-hoc — orçamento derivado, prioridade/fila/
descarte cruzando célula e diagonal, semente estável, máscara de rua,
micro-relevo limitado, alfa/faixa).

## Recorte 1:1 — frente 3: centro autoral Kuralis (23/12/2026)

A célula autoral (0,0) preenchida em escala real: vila agroindustrial
trabalhada do Distrito da Fibra — não selva virgem, não diorama fofo.
Layout puro e determinístico em `world.js` (`layoutAutoralRecorte`,
sentinelas `RECORTE_AUTORAL_PURO_*`, hash por posição, nunca RNG
sequencial); assentamento/render em `main.js` (bloco "frente 3" dentro
do `initGL`, antes do `desenharRecorte`). Entorno procedural é a
frente 4, godmode/Flash é a frente 5 — nada disso entrou.

### O que tem na célula (512×512 m, origem na âncora)

- **Alinhamento intacto:** quarteirões de 64 m, avenidas de 14 m em
  cruz (x=0/z=0), praça r=32 m, ruas atravessando os pátios como vias
  internas e saindo pelas bordas sem costura p/ as vizinhas. Borda
  teal de debug enfraquecida só no perímetro autoral (conteúdo entrou;
  nas vizinhas segue legível p/ a frente 4).
- **Casas do kit de Kuralis em 1:1:** mesmo mesh/atlas modular
  (168 tri, teto 180), escala 1,02–1,32 (casa ~7–9 m), lotes de 16 m
  de frente p/ rua com lote hexagonal/caminho/cerca do próprio kit,
  assentadas em `alturaChaoLocalM` (afundadas 0,12 m). Anexo autoral
  por zona — varanda perto da praça, silo/galpão perto do pátio da
  fibra — realizado escolhendo o hash que produz a variante
  (`varianteAnexo`, mesma conta do shader). **Época/Escala do Tempo
  vale igual:** `uEpoca` global, palafita→fundação→estrutura→
  cobertura→anexo, palha→telha/alvenaria/zinco, detalhe colapsa no
  Baixo via `uQual`. Nível só muda o prefixo por prioridade (núcleo
  sempre presente, extra preenche p/ fora): 36/48/60 casas.
- **Praça:** tanque de irrigação pintado no centro com mastro de
  bandeira verde, anel de pedra, caminhos diagonais, 4 bancas,
  6 bancos, 8 árvores de sombra, mureta baixa com vão nas avenidas.
- **Agroindustrial:** pátio SE (terra compactada pintada, cerca com
  vão nas ruas) com galpão 26×13 m + fila de 3 silos grandes da fibra
  (r=3,4 m, h≈16 m) e fardos empilhados; pátio NW com galpão + silo
  (Médio/Alto ganham 2º galpão SE e mais silos). Agro nasce tarde na
  época (obra 0,72–1,0), mobília no meio, árvore cresce de muda.
- **Várzea trabalhada:** pomar SW em grade cercado, fileiras de
  árvores nas avenidas, quebra-vento na borda, horta pintada em parte
  dos quarteirões do núcleo e faixa de talhões da fibra na borda da
  célula (|x| ou |z| > 168: talhões geométricos verde/dourado/arado
  com fileiras de plantio e canais de irrigação com margem, pintados
  por pixel no chão — zero tri, segue o relevo exato). Cercas de
  madeira fundidas numa malha só (212 segmentos seguindo o chão).

### Orçamento consumido (reserva da frente 2)

Instâncias por nível (prefixo determinístico) e triângulos do
conteúdo autoral (casas 168 tri, árvore 26, agro ≤54, mobília
≤90/72 por malha, cercas ~1,6 mil fundidos); o resto da reserva é da
frente 4. Contagem viva em `S.recorteAutoral` ({instancias, reserva,
tris}). Draw calls novos: 6 (cercas, árvores, agro, mobília ×2,
casas), só com `t` subindo e centro a ≤1000 m da âncora; névoa/alfa/
fade radial idênticos aos do chão (nasce junto dentro do véu).

| Nível | inst. autoral / reserva | sobra p/ F4 | tri autoral | tri total c/ chão (teto) |
|---|---|---|---|---|
| Baixo (G52) | 94 / 160 | 66 | ~10,6 mil | ~29,1 mil (47.232) |
| Médio | 132 / 320 | 188 | ~13,9 mil | ~55,4 mil (99.072) |
| Alto | 174 / 640 | 466 | ~17,2 mil | ~90,9 mil (188.928) |

### Contrato p/ frentes 4–5

- Frente 4 **não planta sobre a célula (0,0)** e consome só a sobra da
  reserva (66 instâncias no Baixo p/ as 8 vizinhas); rua/avenida
  atravessam a borda nos múltiplos de 64 m e nos eixos — vizinha
  procedural continua o alinhamento e pode espelhar talhão/canal da
  borda autoral (faixa >168 m) p/ não ter costura de bioma.
- Frente 5: posições autorais em `layoutAutoralRecorte(nivel)`
  (casas com rot/escala/hash/anexo, agro com tipo) p/ colisão local;
  altura do chão continua `alturaChaoLocalM(x,z,datum)`, casa pronta
  tem topo ~4,9×escala (silo do kit ~5,95×escala, silo grande ~16 m,
  galpão ~9,2 m). `S.recorteAutoral` expõe o consumo do orçamento.

### Onde olhar / risco

Vista 2 (Vila de Kuralis) e aproximar até dist 12–14: praça com
tanque/mastro/bancas no centro, casas de frente p/ avenida com
varanda/silo/galpão, pátio da fibra à SE (galpão + 3 silos), pomar à
SW, talhões/canais fechando a borda da célula. Tecla T / `?epoca=0.5`
mostra a vila em obra também em 1:1. Risco conhecido (só o olho no
Moto G52 julga): lote hexagonal plano do kit pode flutuar/enterrar
nas bordas em micro-relevo, densidade do Baixo (36 casas) lendo
rala na vista de bairro, talhão pintado brigando com a cor do bioma,
e custo de fragmento do chão autoral somado ao mapa atrás.
Suíte segue 26 verdes (sem teste novo: regra da poda; invariantes
conferidos em verificação ad-hoc — casa fora de rua/praça/talhão,
espaçamento ≥13 m, prefixo Baixo⊂Alto, instâncias ≤ reserva).

## Recorte 1:1 — frente 4: entorno procedural por bioma (23/12/2026)

As 8 células vizinhas da autoral — e qualquer célula do 3×3 ao andar,
sem parede — ganham entorno de várzea trabalhada do Distrito da Fibra.
Layout puro em `world.js` (`layoutProceduralRecorte(cx,cz,nivel,amostra)`,
sentinelas `RECORTE_ENTORNO_PURO_*`, hash da célula + hash de posição,
nunca RNG sequencial); streaming/render em `main.js` reusando os mesmos
meshes/programas/draws da frente 3 (**zero draw call novo**). Godmode/
Flash e colisão local são a frente 5 — nada disso entrou.

### O que tem no entorno

- **Chão pintado por pixel** (fragmento do recorte, zero tri): talhões
  da fibra e canais de irrigação continuam a **mesma grade/hash** da
  faixa autoral (|x|/|z|>168) p/ fora da célula — sem costura na borda;
  blocos de 128 m viram mata de borda escura (~28%); rua da grade de
  64 m afina p/ caminho de terra de ~3,8 m fora da autoral (mesmo
  alinhamento, calçada/lote somem), avenidas em cruz continuam cheias
  com faixa desvanecendo longe da vila. Força do talhão cai com o raio
  da âncora (pleno ≤950 m, zero ≥1.650 m), some em bioma de água
  (cor do vértice) e **nasce com a época** (`uEpoca` no chão: 0,22 em
  época 0 → 1 a partir de ~0,55; antes lê várzea/mata).
- **Casas esparsas do kit em 1:1** (tipo 0 Kuralis, escala 1,0–1,25,
  lote/caminho/cerca do próprio kit, anexo varanda/silo/galpão por
  hash): lotes de frente p/ caminho/avenida (centro 17 m da linha,
  como na autoral), espaçamento ≥30 m, prioridade p/ avenida e p/ lado
  voltado à vila. **Época vale igual** (palafita→obra→pronta,
  palha→telha/alvenaria/zinco, detalhe colapsa no Baixo).
- **Mata de borda/quebra-vento:** árvores instanciadas com prioridade
  p/ margem de canal/caminho e mancha de mata (fbm contínuo global —
  mancha atravessa a borda da célula), crescem com a época.
- **Agro pequeno:** silo/galpão em escala de fazenda (0,45–0,65 do
  pátio autoral) perto de cruzamento; Médio/Alto somam postes ao longo
  do caminho central e fardos junto de agro/casa. Agro nasce tarde na
  época, mobília no meio — mesma conta da frente 3.
- **Qualidade cai com a distância do centro** (Kuralis), estável por
  célula (sem pop ao cruzar): anel ortogonal cheio, diagonal 0,85,
  anéis seguintes 0,70/0,55/0,40. Amostra do bioma no centro da célula
  (`sampleTMap`) modula: água/rio sem casa/agro, seco/serra menos mata.
  Célula (0,0) devolve vazio — autoral é só da frente 3.

### Orçamento consumido (sobra da frente 3)

Buffers de instância ganham, após o prefixo autoral, 9 chunks
procedurais (1 por slot de streaming, teto `ENTORNO_CAPS` por célula);
gerar célula sincroniza o chunk (`bufferSubData`), descarregar colapsa
(escala 0). Capacidade desenhada ≤ reserva em todo nível; ativas nas
8 vizinhas são menos (queda por anel). Contagem viva em
`S.recorteEntorno` ({instanciasAtivas, capacidade, reservaSobra,
trisCapacidade}).

| Nível | teto/célula | ativas 8 vizinhas | total c/ autoral (reserva) | tri entorno ativo | tri total c/ chão (teto) |
|---|---|---|---|---|---|
| Baixo (G52) | 7 | 52 | 146 (160; capacidade 157) | ~3,8 mil | ~32,9 mil (47.232) |
| Médio | 20 | 148 | 280 (320; capacidade 312) | ~9,1 mil | ~64,5 mil (99.072) |
| Alto | 51 | 376 | 550 (640; capacidade 633) | ~21,9 mil | ~112,8 mil (188.928) |

### Contrato p/ frente 5

- Posições do entorno em `layoutProceduralRecorte(cx,cz,nivel,amostra)`
  (casas com rot/escala/hash/anexo, props com tipo) p/ colisão local;
  altura continua `alturaChaoLocalM(x,z,datum)`, topo de casa pronta
  ~4,9×escala, silo pequeno ~16×escala, galpão pequeno ~9,2×escala.
- Conteúdo local desenha sem gate de distância da âncora: quem apaga o
  autoral longe é o fade radial 640–780 m do shader; entorno ao redor
  do centro desenha em qualquer célula do gate (≤10–34 km).
- Rua/caminho atravessa borda nos múltiplos de 64 m e avenidas nos
  eixos; prop nunca nasce onde `mascaraRuaRecorte > 0,05`.

### Onde olhar / risco

Vista 2 (Vila de Kuralis), aproximar até dist 12–14 e andar p/ fora da
célula central (WASD/joystick): talhões/canais e mata de borda
continuando a faixa autoral, casas esparsas de frente p/ caminho,
silo/galpão pequenos, avenida atravessando a vizinha; `?epoca=0.3` ou
tecla T mostra entorno em palafita/obra com talhão ainda fraco.
Risco conhecido (só o olho no Moto G52 julga): Baixo com 2 casas/4
árvores por célula lendo ralo demais de perto, talhão pintado
uniforme demais nas 8 vizinhas, mata de bloco desalinhada das árvores
instanciadas (hash do fragmento × fbm do layout) e custo de fragmento
do chão somado ao mapa atrás. Suíte segue 26 verdes (sem teste novo:
regra da poda; invariantes conferidos em verificação ad-hoc —
determinismo, autoral vazia, prop dentro da célula e fora de rua,
espaçamento de casas, contagens ≤ reserva, água sem casa).

## Recorte 1:1 — frente 5: godmode/Flash, retorno e colisão fina (23/12/2026)

Fecha o recorte. Diretriz do autor: sobrevoar/brincar de velocista usa o
mapa-mundo (godmode estilo Minecraft); pousar devagar abre o recorte 1:1;
acelerar/subir fecha o recorte e volta ao mapa-mundo sem parede invisível,
transição escondida na névoa/velocidade.

- **Movimento nos dois regimes (correção de escala):** o centro agora anda
  via `passoCentroRecorteKm` (contrato da frente 1, antes não consumido):
  t=0 devolve `velocidadeCamera(dist, shift)` intacta, t=1 na rua move
  0,6·26 = 15,6 m/s (Shift ×3 depois da interpolação, senão o t=1 apagaria
  o Shift; joystick mantém ×2,2 no regime normal). Lógica pura em
  `main.js` (`velocidadeEfetivaKmS`, bloco da câmera).
- **Godmode/Flash explícito:** tecla **F** e botão touch ⚡ (acima dos
  botões subir/descer, `aria-pressed`, some no mouse como joystick/botões);
  HUD mostra `FLASH` (+ % da rampa) junto do FPS e a mensagem explica o
  gesto. Ligar não move a câmera: a **carga** (0→1 em ~2,0 s correndo,
  decai em ~0,45 s parado/desligado) interpola a velocidade em log até a
  do mapa ×5 (Shift ×1,6 extra; joystick amortece p/ ×1,15 no pleno).
  No mapa é voo/corrida em altíssima velocidade; dentro do recorte,
  acelerar atravessa as escalas sem salto lateral (centro contínuo).
- **Retorno recorte→mapa sem corte:** correndo de Flash dentro da troca
  (carga >0,35, t>0), o alvo de distância sobe sozinho até 96
  (`distAlvoFlash`, nunca baixa o alvo, cede se o jogador comanda descer)
  e o centro sai do gate radial — o `t`/véu da frente 1 desfaz a troca
  dentro da névoa, reusando a mesma matemática da descida. Zoom **subir**
  (Q/botão descer) fica ×2,2 mais rápido no Flash; **descer continua
  devagar** mesmo no Flash (pouso devagar abre o recorte). Voando de Flash
  (carga >0,25) a inclinação de 70° e a parede da casa não barram; o piso
  da câmera continua impedindo enterrar, e o regime normal preserva os
  dois bloqueios.
- **Colisão fina no recorte:** obstáculos simples derivados dos mesmos
  layouts que desenham (`layoutAutoralRecorte` + `layoutProceduralRecorte`
  por slot de streaming, sincronizados/descarregados com o chunk) — caixa
  girada (casa+anexo, galpão, banca, fardos) e cilindro (silo, copa de
  árvore, poste, mastro), base assentada uma vez em `alturaChaoLocalM`,
  topo acompanhando a época/obra. Câmera local: piso = chão amostrado
  (centro + 4 cardinais a 1 m) + 1,7 m ou topo do obstáculo + 0,55 m com
  borda suave de 1,4 m (`pisoObstaculoLocal`/`pisoComBorda`) — orbitar
  baixo desliza por cima do telhado, não atravessa casa nem enterra em
  dist 12–14; Y desce suavizado só no recorte pleno (t>0,85, sem atrasar
  o enquadramento da troca). Centro andando (t>0,5, sem Flash) não
  atravessa parede: planta + margem de corpo 0,45 m, deslize por eixo,
  tronco (não copa) p/ árvore; nascer dentro da planta não trava (sair é
  livre). Cerca/banco fora de propósito (baixos, atravessáveis a pé).
  Custo: ~157 obstáculos no Baixo com rejeição por alcance, só com o
  recorte ativo; zero draw call/tri novo, orçamento da frente 2 intacto.

### Contrato fechado do recorte 1:1 (F1–F5)

Mapa-mundo (km, casa-símbolo) e recorte (m locais, casa ~8 m) são o mesmo
ponto: âncora Kuralis, eixos paralelos, conversão é translação + ×1000 sem
pulo lateral (F1). `t` em log(dist 48→14) × gate radial (10–34 km) com véu
`4t(1−t)` esconde a troca nos dois sentidos. Grade 3×3 de células de
512 m com streaming amortizado e chão em `alturaChaoLocalM` (datum
congelado) (F2); célula autoral (0,0) é a vila agroindustrial de Kuralis
(F3) e as vizinhas são entorno procedural por bioma (F4), tudo dentro da
reserva de instâncias/tri do Baixo (146/160, ~32,9 mil tri de teto
47.232). Movimento escala com o regime (rua em m/s, mapa em km/s);
godmode/Flash é o modo explícito de atravessar rápido e cair de volta no
mapa por velocidade/altitude; colisão fina (chão + caixa/cilindro dos
layouts) vale no regime normal e é atravessável só voando de Flash (F5).
Escala sagrada intacta: ilha de 550.000 km², bioma por canto, `atlas/`
intocado, WebGL2 próprio sem Three.js.

### Onde olhar / risco

Vista 2 (Vila de Kuralis), descer devagar (E/pinça/botão descer) até
dist 12–14: rua a 26 m locais, andar WASD/joystick em velocidade de rua,
encostar numa casa (centro desliza, não atravessa), orbitar baixo contra
um telhado (câmera sobe por cima). Tecla **F** ou botão ⚡: HUD acende
`FLASH`; segurar W/joystick p/ frente — a % da rampa sobe, a velocidade
acelera, a altitude ganha altura e o recorte dissolve de volta ao
mapa-mundo na névoa; no mapa, Flash voa rápido e Q sobe depressa, E
continua descendo devagar p/ pousar de novo. Risco conhecido (só o olho
no Moto G52 julga): rampa de 2,0 s curta/longa demais, subida automática
de altitude lendo como câmera fugindo, ×5 rápido demais p/ ler a ilha,
piso de telhado levantando a câmera cedo demais na órbita baixa e botão
⚡ poluindo a coluna esquerda — números de ajuste são `FLASH_MULT`, os
tempos de `avancarCargaFlash`, o 1,6/teto 96 de `distAlvoFlash` e a
folga 0,55/1,4 m da colisão (`main.js`). Suíte segue 26 verdes (sem teste
novo: regra da poda; invariantes em verificação ad-hoc — velocidade de
rua/Shift/mapa intactas, simulação da corrida Flash saindo do recorte,
descida monotônica do t, piso/ponto de obstáculo com casa autoral real).

## Som adaptativo + botão de toque — frente 1 do som (23/12/2026)

Antes só a tecla **M** ligava (uma vez, sem desligar) um vento/mar fixo.
Agora **M alterna** e há botão touch **#som** (44×44 px, coluna esquerda
acima do ⚡; no mouse vai p/ o canto inferior esquerdo), com estado
visível (`aria-pressed`, fundo latão + ondas; desligado mostra o X) —
botão, tecla e `S.audioOn` sincronizados em `alternarSom()` (`main.js`).
Autoplay policy: o `AudioContext` só nasce no primeiro gesto (toque ou
M); desligar rampa o master a zero e suspende o contexto, religar retoma
os mesmos nós; aba oculta suspende e volta retoma se estava ligado.

### Contrato (camadas × contexto × orçamento)

- **5 camadas sintetizadas, sem asset externo**, sobre **um** buffer de
  ruído marrom de 3 s compartilhado: **mar/costa** (lowpass + LFO de
  ressaca 0,09 Hz), **vento de altitude** (bandpass), **mata/várzea**
  (highpass, folhas/insetos, LFO 0,13 Hz), **vila do recorte 1:1**
  (bandpass grave, murmúrio próximo) e **vento de velocidade do Flash**
  (bandpass com varredura 650→2400 Hz pela carga). Master → compressor
  → destino; profundidade dos LFOs acompanha o ganho da camada (camada
  zerada não vaza).
- **Contexto** amostrado do centro (`sampleTMap`: altitude/umidade/rio)
  + `S.dist` + `S.recorte.t` + `S.flashCarga`: costa = altitude baixa ou
  rio, mata = umidade em janela de altitude (some no alto), vento =
  altitude e/ou câmera longe, vila = `t` do recorte, Flash = carga
  (abaixa as outras camadas em até 55%). Perto/recorte abre mar e mata;
  na vista geral tudo sussurra atrás do vento.
- **Orçamento G52:** 21 nós fixos criados uma vez; mix recalculado a
  **4 Hz** em `atualizarSomAdaptativo(now)` (chamado do `frame`, custo
  zero com som desligado), aplicado com `setTargetAtTime`
  (τ≈0,9 s; Flash τ=0,25 s) — transição suave de ganho/filtro, sem
  alocação por frame (a única alocação é o objeto do `sampleTMap`,
  4×/s). Números de ajuste são os ganhos/frequências de
  `atualizarSomAdaptativo` e o master 0,9 de `alternarSom`.
- Sem teste novo (regra da poda; suíte segue 26 verdes): invariantes em
  verificação ad-hoc com stubs de WebAudio sobre o bloco real extraído
  do `main.js` — nada criado antes do gesto, toggle/aria/master nos dois
  sentidos, ganhos por contexto (costa/recorte/Monte/vista geral/Flash)
  finitos e contidos, throttle de 250 ms, religar rápido sem suspender.

### Onde ouvir / risco

Botão de som (ou **M**) em qualquer vista: vista 4 (praia) = mar manda;
vista 2 descendo até o recorte 1:1 = murmúrio de vila + mata próxima;
vista 7 (Monte Kura) = vento de altitude sem mar/mata; **F** + correr =
vento de velocidade sobe com a % da carga e o resto recua; M/botão de
novo silencia com fade. Risco conhecido (só o ouvido no Moto G52 julga,
sem verificação auditiva real desta frente): camadas lendo como ruído
genérico em vez de lugar, mata aguda demais no alto-falante do G52,
vila virando zumbido e volume geral alto/baixo — ajuste é número em
`atualizarSomAdaptativo`, não redesenho.

## Dia-noite fase 1: tinta global sincronizada (23/12/2026)

Um parâmetro único, **`S.hora` (0–24)**, alimenta `tintaDia(hora, tom)`
(bloco puro em `main.js`) e dela saem todos os uniforms de cor do frame
via `setTinta(U, tinta)` — nenhum sistema lê a hora por conta própria.
Trajetória fechada p/ latitude ~25°S: nasce 6h a leste, põe 18h a
oeste, meio-dia a 65° ao norte; lua cheia oposta ao sol (`-solDir`).

### Contrato (o que a tinta toca × controles × fase 2)

- **Céu**: gradiente (horizonte/zenite da tinta), disco/halo tingidos e
  com força pela elevação (somem sob o horizonte), disco+halo da lua e
  estrelas só na noite funda (`uNoite`, branch uniforme).
- **Névoa**: `corHorizonte` lê `uHorizonte` (já com o tom úmido) — céu,
  névoa do mapa, chão/props do recorte e clearColor são a mesma cor por
  construção. Feixe escala pelo `uLuz` (dourado no crepúsculo tardio,
  zero à noite — `lacunaCopa` nem roda).
- **Ambiente multiplicativo** pré-névoa em terreno/água, árvore/nuvem/
  pássaro/pluma, casa-símbolo, casa 1:1, prop e chão do recorte. Shade
  assado do vértice **não** muda (sem relight nesta fase); casa/prop
  trocam o diff fixo pelo sol da hora + luar fraco.
- **Água**: fresnel espelha `uCeuBaixo/uCeuAlto` da hora, glitter solar
  tingido × força, caminho da lua prateado somado pós-ambiente.
- **Janelas**: ~72% das casas acendem do crepúsculo em diante, emissivo
  no shader existente (varying `vjanela` da uv original + canto da face;
  sem geometria nova), nos dois regimes (símbolo e 1:1).
- **Padrão 14h pausado = identidade exata** (ambiente 1, cores aprovadas,
  sol a ~4° do antigo `SOL_DIR`): abrir o jogo não muda o visual diurno
  nem surpreende com noite no meio da sessão. **N**/botão **#hora**
  (44×44, acima do som) liga-pausa o ciclo (24h em 4 min); **Shift+N**
  avança 1h e pausa; **`?hora=18.5`** fixa a hora p/ testar no celular.
  Hora aparece na linha de FPS (`· 14:00`, `▸` quando rodando). Avanço
  por toque fica p/ fase 2 (hoje: `?hora=` ou deixar o ciclo rodar).
- **Orçamento G52**: só uniforms + matemática de cor; sem passe, draw
  call ou geometria novos; Baixo igual aos outros níveis (estrelas/lua
  são branch uniforme, só à noite). Sem teste novo (poda; suíte 26):
  invariantes em verificação ad-hoc — identidade às 14h, noite legível
  (ambiente azul 0,36/0,44/0,60, nunca preto), `setTinta` nos 7
  programas, ambiente antes de toda névoa.
- **Fase 2 (não nesta frente)**: relight do shade assado/sombras pela
  hora, avanço de hora por toque, lua com fase, som noturno acoplado.

### Onde olhar / risco

`?hora=17.5` vista 4 (praia): pôr do sol no mar, glitter laranja;
`?hora=18.2` vista 2/recorte: janelas acendendo; `?hora=0` vista 2 e
geral: luar legível, estrelas, caminho da lua; **N** e esperar o
crepúsculo (~30 s até escurecer). Risco conhecido (só o olho no Moto
G52 julga, sem verificação visual real desta frente): crepúsculo
saturado demais no fresnel, noite clara/escura demais, janela virando
retângulo ou não acendendo, estrela tremendo ao girar — ajuste é número
em `tintaDia`, não redesenho.

## Correção: água do mapa vazando no recorte (23/12/2026)

Causa: no crossfade mapa↔recorte, casas/árvores-símbolo dissolvem via
`fadeSimbolo`, mas o terreno/oceano do mapa-mundo (km) não tinha fade —
com o alfa do recorte em t=52%→0,69, o mar/terra do mapa aparecia atrás
do chão local como água fora do lugar.

### Contrato

- Fragmento do terreno, pós-`nevoa` e pré-`grade`: `apagaMapa =
  smoothstep(0.25, 0.60, uRecorte.x) * (1 - smoothstep(18, 44 km,
  dist(vpos.xz, uAncora)))`; `col = mix(col, corHorizonte(0.2),
  apagaMapa * 0.96)` — mesma faixa 18–44 km e mesma cor do
  `fadeSimbolo`, então símbolo e mapa somem juntos.
- Fora da faixa (longe da âncora) ou com t<0,25 o mapa fica intacto:
  vista geral e aproximação sem recorte não mudam. Resíduo de 4% evita
  buraco de cor pura no horizonte durante a troca.
- Sem draw call/geometria/uniform novos (`uRecorte`/`uAncora` já estavam
  no `GLSL_NEVOA`); custo = 1 distance + 2 smoothstep/pixel de terreno.
  Heightmap/editor/relevo/`world.js`/atlas intactos.

### Onde olhar / risco

Descer à vista 2 até o recorte abrir (t>0,6): atrás das casas de
Kuralis não pode mais aparecer mar/terra do mapa-mundo — fundo vira cor
de horizonte. Subir de volta: mapa reaparece sem corte. Risco (sem
verificação visual nesta frente): halo de horizonte claro demais ao
redor do recorte em t intermediário, ou resíduo de 4% ainda legível
como mancha — ajuste é número (`0.96`/faixa do smoothstep), não
redesenho.

## Correção: noite lavada + janela morta (23/12/2026)

Dois defeitos da fase 1 do dia-noite: a noite lia como entardecer azul
claro (âncoras claras demais) e nenhuma janela acendia (máscara no
espaço de UV errado). Substitui os valores de noite da seção anterior;
o resto do contrato da fase 1 continua valendo.

### Contrato

- **Âncoras de noite** em `tintaDia` (só o 3º termo de cada mistura;
  dia/crepúsculo intactos): ambiente 0,36/0,44/0,60 → **0,16/0,20/0,30**;
  horizonte 0,10/0,16/0,28 → **0,05/0,08/0,15**; zenite 0,03/0,06/0,14 →
  **0,02/0,035/0,08**; nevoaAlta 0,08/0,13/0,24 → **0,04/0,065/0,12**;
  ceuBaixo 0,10/0,17/0,30 → **0,05/0,09/0,16**; ceuAlto 0,04/0,08/0,18 →
  **0,02/0,04/0,09**. Luar continua legível (ambiente azul ~0,2, nunca
  preto total; caminho da lua e luar de casa/prop inalterados).
- **Janela**: a máscara testava o UV do sub-retângulo do tile
  ([0,62;0,55]–[0,94;0,95]), mas o atributo `uv` já é do atlas
  (`casaFace` grava `TILE + sub*0.5`; tile madeira [0;0,5]) — a janela
  real mora em uv.x∈[0,31;0,47], uv.y∈[0,775;0,975] e a máscara nunca
  casava. `cantoJanela` e as bordas do `jan` remapeados
  proporcionalmente (a → TILE + a×0,5, tolerância 0,01→0,005) nos
  **dois** programas (`casaProg` símbolo e `casaLocalProg` 1:1), mesma
  cor/força (`vec3(1.0,0.72,0.38)*1.15`, `jan*uJanela*0.92`), mesmos
  ~72% por hash.
- **Padrão 14h intacto por construção**: às 14h `dia=1, crep=noite=0`,
  âncoras de noite têm peso zero e `uJanela=0` — abrir o jogo não muda.

### Onde olhar / risco

`?hora=0` vista 2/recorte: noite funda azul-escura, janelas âmbar
acesas em ~72% das casas (símbolo e 1:1), estrelas/lua legíveis;
`?hora=18.2`: janelas acendendo no crepúsculo; `?hora=14`: idêntico ao
de antes. Risco (sem verificação visual nesta frente): noite escura
demais no G52 (ambiente 0,16 pode esmagar o shade assado), janela
virando retângulo chapado contra o fundo escuro — ajuste é número em
`tintaDia`/força do `jan`, não redesenho.

## Correção: árvore-losango do recorte (23/12/2026)

A copa da árvore de várzea (prop tipo 0) era um octaedro de 4 pontos —
silhueta de losango/diamante de qualquer ângulo, leitura de objeto
geométrico, não de copa. Vira bipirâmide de 6 lados, mais achatada.

### Contrato

- `octa` → `bipiramide(cx,cy,cz,rx,ry,rz,fase,cor,tipo)`: anel de 6
  pontos, mesma orientação/winding do octaedro; **+4 tri/copa, +8
  tri/árvore** no total. Só a árvore usava o `octa`.
- Copa principal: cy 5,4→**5,2**, ry 2,3→**1,9** (topo 7,1, base 3,3),
  fase 0. Segunda copa: cy 6,6→**6,45**, ry 1,5→**1,25**, fase **30°**
  (arestas desencontradas da principal) — topo geral **7,7**, igual ao
  topo de colisão (`obstaculosEntorno`); antes a segunda copa furava a
  colisão (8,1). **rx=2,7 intacto**: pegada e colisão não mudam.
- Tronco: altura 2,8→**3,6 m** (entra na copa, sem vão) e raio do topo
  0,20→**0,26** (base 0,34 igual). Cores das copas/tronco inalteradas.
- Árvore-símbolo do mapa-mundo não muda (outra malha); só o prop 1:1.

### Onde olhar / risco

Recorte de Kuralis de perto: copa hexagonal achatada, sem ponta de
losango em cima/embaixo, tronco encontrando a copa. Risco (sem
verificação visual nesta frente): copa achatada demais lendo como
guarda-sol, ou fase de 30° criando aresta saliente estranha na segunda
copa — ajuste é número (ry/fase em `malhaProp` tipo 0), não redesenho.

## Avatar — dirigível e carga do Estado (23/12/2026)

Decisão do autor: **carga do Estado entre portos-porta**, híbrido
Death Stranding — dirigível na travessia longa no mapa-mundo, a pé
com carga nos recortes 1:1. Item 1: dirigível.

### Contrato

- `PORTOS` em `main.js` derivado de `REF_SITES` (heightmap/editor/
  relevo/`world.js`/atlas intactos): Mandlav e Suralis nos centros
  das vilas existentes; **Vantapo (NE) e Vespera (NW) ainda não têm
  sítio/vila no código** — pousam nas âncoras geográficas mais
  próximas (Barra do Talavai e Enseada do Poente). Posição fina dos
  dois é pendência de cânone do autor, não fato novo.
- **G/botão** alterna câmera exploradora livre × avatar. Dirigível
  visível pousado em Mandlav desde a abertura (símbolo de diorama,
  escala pela distância); WASD/joystick voa com inércia/deriva
  (cruzeiro 9 km/s, Shift 26 km/s, vento dos alísios empurrando p/
  NW), Q/botão subir decola e sobe, E/botão descer desce e pousa
  perto de porto (≤22 km, baixo e devagar). Zoom segue na pinça/roda.
  Flash ligado devolve a câmera livre sem mover o dirigível.
- **Objetivo persistente** em `#objetivo` dentro da placa do HUD +
  seta de rumo na bússola; pegar/entregar com **Enter/botão de ação**
  pousado no porto certo. Rota inicial Mandlav → Suralis; entregue,
  o destino vira origem da próxima carga (sem perna vazia).
- Render: 1 programa simples de cor por vértice, <400 tri, 1 draw;
  caixa de carga sob a gôndola só com carga a bordo. Orçamento do
  Baixo intacto; bateria podada segue 26 testes.

### Onde testar / risco

G (ou botão do dirigível): pousado em Mandlav, Enter pega a carga,
Q decola, WASD/joystick voa seguindo a seta da bússola até Suralis,
E desce e pousa, Enter entrega. Risco sem verificação visual:
dirigível grande/pequeno demais na tela, deriva forte/fraca, seta
da bússola espelhada, pouso fácil/difícil demais — tudo número em
`AVATAR`, não redesenho.

## Avatar item 2 — a pé com carga + física Besiege de corpo único (23/12/2026)

Diretriz do autor: lógica física do Besiege num corpo só, sem motor
de juntas quebráveis por bloco (caro, sem construção livre); visual
Besiege nos objetos construídos, natureza Far Cry/Abyssal.

### Contrato

- **Dirigível**: massa 900 kg + carga; empuxo ao longo do nariz com
  giro por inércia; arrasto quadrático por direção (frente 0,033,
  lateral 0,11 — desliza de frente, deriva lateral morre); vento dos
  alísios na velocidade relativa; **torque de hélice rola o corpo**
  (~13° sem compensação em cruzeiro) e o comando lateral A/D
  compensa; carga desloca o centro de massa p/ trás (nariz sobe em
  cruzeiro) e reduz empuxo/giro/subida. Cruzeiro medido em simulação:
  ~8,8 km/s sem carga, ~8,3 km/s com 240 kg.
- **Personagem 1:1** no recorte pleno (descer em Kuralis troca o
  regime; subir/sair devolve o dirigível): massa 78 kg + fardo de
  até 45 kg nas costas (pilha visível), empuxo das pernas, arrasto
  maior de lado, gravidade da encosta, giro mais lento e balanço
  maior com carga; velocidade emerge da física (~3,2 m/s subindo
  carregado em simulação) e o equilíbrio inclina contra a encosta.
- **Visual Besiege nos objetos**: geometria simples, cor de diorama
  e veio/tabua procedural no shader do avatar (sem asset); natureza
  intocada. 1 draw por regime, <400 tri.

### Onde testar / risco

Vista 2 descendo ao recorte com avatar ligado: personagem na rua,
andar com joystick/WASD, subir encosta com e sem carga. No mapa:
acelerar e ver a rolagem do torque, compensar com A/D. Risco sem
verificação visual: personagem pequeno/oculto atrás da câmera,
rolagem exagerada, balanço enjoativo — números em `AVATAR`/
`passoPe`/`equilibrioPe`, não redesenho.

## Avatar item 3 — ponto do Estado, persistência e fechamento (23/12/2026)

### Contrato

- **Ponto do Estado a pé** (praça de Kuralis, banca sob o mastro):
  Enter/botão perto dela pega fardo de fibra de 36 kg e entrega no
  galpão da fibra a sudeste (~103 m); carga de porto pode ser
  depositada e retirada na praça. Objetivo a pé mostra destino,
  distância em metros, kg nas costas e velocidade atual.
- **Persistência** `talaroa:entrega:v1` (padrão da qualidade, só nas
  transições): origem/destino/carga/entregas/posição do dirigível
  sobrevivem ao recarregar. `?entrega=mandlav-suralis` força a rota
  p/ teste no G52.
- Loop completo demonstrável: pegar no porto → voar com deriva e
  torque → pousar → entregar → próxima carga no mesmo porto; e, no
  recorte, praça → galpão com fardo nas costas afetando massa,
  giro, balanço e velocidade.
- Fora de escopo (decisão futura do autor): moeda/recompensa, prazo,
  dano à carga, NPC/diálogo, inventário, múltiplas cargas, recortes
  1:1 nos portos (pouso lá é escala-símbolo), posição fina de
  Vantapo/Vespera (pendência de cânone registrada no item 1).

### Onde testar / risco

Recarregar a página mantém a entrega; `?entrega=suralis-vantapo`
testa a perna NE. A pé: praça (vista 2 descendo) → Enter pega o
fardo → galpão a sudeste → Enter entrega. Risco sem verificação
visual: raio de interação apertado/largo, galpão difícil de achar
sem marcador 3D (objetivo dá distância; bússola aponta o porto, não
o galpão) — ajuste é número/texto, não redesenho.

## Conserto do dirigível — leitura, pouso em terra e decolagem óbvia (23/12/2026)

Validação do autor no Moto G52: dirigível lia como peixe/baleia verde
flutuando na água, sem gôndola, pousado no mar e "grudado" (sem
mecanismo aparente p/ andar). Causas achadas no código, não no olho:

- **Gôndola enterrada**: `altMin 60 m × ALT_TO_Y = 0,72 Y` contra
  escala-símbolo ~8–10 — gôndola e carga nasciam ~7 Y **embaixo** da
  água/terreno; só o envelope meio submerso aparecia. Centro do
  símbolo agora sobe `escala×0,98` (quilha local −0,95 pousa no deck).
- **Âncoras no mar**: centros de vila de Mandlav/Suralis e âncoras
  provisórias de Vantapo (mar) / Vespera (montanha 1.700 m) caíam
  fora de terra firme no heightmap atual. `ajustarPortosTerra()` roda
  após o `generateWorld` e desliza cada porto p/ o ponto de terra
  firme mais próximo (alt 10–420 m, anel de 7 km cercado de terra,
  declive baixo, raio ≤70 km) — ponto de pouso, não posição fina de
  cânone; se o heightmap mudar no editor, reajusta no próximo load.
  Dirigível estacionado (inclusive posição salva) segue a plataforma.
- **Grudado**: pousado, joystick/WASD era ignorado (só ↑ decolava) e
  toque curto no ↑ re-pousava na hora (baixo+devagar+perto do porto).
  Agora empurrar o joystick decola (com subida automática até ~140 m
  sem comandar descer), pouso só com intenção (descer comandado ou
  queda real, nunca nos 2 s pós-decolagem sem descer) e o objetivo do
  HUD diz o que apertar em cada estado — inclusive câmera livre, onde
  o joystick move a câmera e não pilota. Botão do dirigível pulsa sem
  pilotar; ↑/↓/caixa acendem pilotando.

### Contrato visual/orçamento

- Malha nova no mesmo programa/draw: envelope menor com faixas **em
  anel** (listra longitudinal lia como peixe), lemes em cruz creme com
  ponta verde, gôndola-barco larga e baixa (casco, quilha, borda de
  latão, proa), cabine creme com faixa de vidro e teto verde,
  tirantes grossos, braços laterais com hélice e cubo de latão, carga
  ocre com cintas no convés traseiro (visível de cima, some sem
  carga). ~408 tri, 1 draw.
- Plataforma por porto (deck octogonal em terra, anel de latão,
  mastro com bandeira verde, caixas do Estado): ~148 tri/porto, **1
  draw extra total**, some a dist >650 e no recorte pleno. Sem custo
  de fragmento novo; FPS do Baixo não paga a leitura.
- Bateria 26 → 27: teste novo só do bug real (fluxo pousado →
  joystick decola e sai do lugar → toque no subir não re-pousa →
  descer pousa), na física pura real.

### Onde testar / risco

Abrir o link: dirigível pousado **na plataforma em terra** em
Mandlav, gôndola/cabine visíveis; botão do dirigível (pulsando) →
botão caixa pega a carga (caixa ocre aparece no convés) → empurrar o
joystick decola e anda; ↑ sobe mais, ↓ devagar perto de Suralis
pousa na plataforma de lá. Risco sem verificação visual: plataforma
em encosta pode flutuar/enterrar na borda (deck plano, saia+pernas
cobrem ~5 Y), Vantapo pousa ~64 km da âncora provisória (terra firme
mais próxima), pulso do botão pode distrair — tudo número/texto.

## Correção: FPS em Mandlav no Baixo (23/12/2026)

Validação no Moto G52 após avatar + dia-noite + som: 26–28 FPS no Baixo
em Mandlav (antes 33–41). Diagnóstico medido/contado no código, cena do
avatar pousado (centro no porto, dist 110, retrato): o custo não era a
tinta (uniforms), o som (mix a 4 Hz, 21 nós) nem o dirigível (~240 tri).
Era geometria fora de vista + overdraw: as 48 células de árvores com
fração LOD > 0 desenhavam 10.249 das 12.000 instâncias (553 mil
vértices/frame, cone não-indexado de 54 vértices com atan por vértice),
75% atrás/fora da tela retrato; e céu → oceano → terreno global → patch
sombreavam o fragmento pesado do terreno ~2,5× por pixel. A câmera do
avatar a dist 110 pôs a ilha inteira no raio LOD-perto das células —
por isso a queda apareceu com o avatar, não com a tinta/som.

### Contrato

- **Frustum culling por esfera** (planos do MVP, esfera conservadora —
  só pula o 100% fora, imagem idêntica): células de árvores
  (48→8 draws, 10.249→2.576 instâncias na cena medida), pluma, nuvens,
  pássaros, vilas e dirigível.
- **Indexado com os mesmos triângulos**: cone bipirâmide 54→20
  vértices únicos, blob nuvem/pluma 120→22, casa 504→346 por dedup
  exato de (pos,uv,nor,mod) — vale também na casa do recorte 1:1.
  Vértices de árvore na cena: 553 mil → ~52 mil/frame.
- **Ordem frente→fundo entre opacos** (depth decide, imagem idêntica):
  patch → terreno global → oceano → árvores → pássaros → casas →
  dirigível → céu (z=1, LEQUAL, sem escrever depth, só onde nada
  cobriu) → nuvem/pluma transparentes sobre o céu → recorte.
- **Fragmento/JS sem mudar a imagem**: gates uniformes em
  `fadeSimbolo`/`apagaMapa` (t=0 não paga distância), eixo/projeção da
  lacuna do feixe pré-computados na CPU (`tintaDia`), `pow(x,5/6)` por
  multiplicação, atan só nos vértices do tronco, cache de `setTinta`
  por hora/tom (14h pausado não sobe uniform), HUD sem
  querySelectorAll/setAttribute por frame, contexto `alpha:false`,
  som com `latencyHint:'playback'`.
- Nada de visual aprovado mexido: padrão 14h, noite/janelas, recorte
  seco e bipirâmide intactos; DPR do Baixo continua 1,25 (baixar seria
  degradar — proposta registrada, não aplicada). Sem teste novo
  (regra da poda; suíte segue 26 verdes).

### Onde testar / risco

Mandlav no Baixo, avatar pousado, ciclo e som ligados como nos
screenshots: esperado voltar a 33+ FPS (prova é o olho/FPS no G52, sem
verificação visual desta frente). Risco: céu por último pode mostrar
costura no horizonte em vista rasante (oceano no far plane × céu
z=1 — cores do mesmo horizonte, ajuste é número se aparecer); nuvem/
pluma agora compõem sobre o céu/casas na ordem transparente correta.

## Passada de correções óbvias pré-auditoria externa (23/12/2026)

Só conserto pequeno e seguro, um commit por conserto, sem abrir frente
grande (povoamento em escala, arquitetura/fatiamento, recorte genérico
e missões ficam pro auditor externo). Heightmap/editor/relevo/
`world.js`/atlas intactos; sem verificação visual — prova é o olho do
autor no Moto G52.

- **↑/↓ da câmera livre estavam trocados:** o botão ↑ (aria "Subir")
  aproximava/descia e o ↓ afastava/subia, o contrário do dirigível
  (Q/↑ sobe, E/↓ desce). Par `joyUp`/`joyDown` alinhado às teclas,
  inclusive a guarda do Flash (comandar descer segura a subida
  automática); linha de teclas do HUD agora diz "Q sobe · E desce".
- **HUD/controles cabem no G52 retrato e paisagem:** no retrato o HUD
  desce pra baixo da fileira de qualidade e alarga (antes ~157 px de
  largura, objetivo em coluna de ~6 linhas); em paisagem a coluna
  única de botões chegava a `bottom:424px` e som/hora/avatar nasciam
  fora da tela (~393 px de altura) — vira duas colunas de três acima
  do joystick. Só CSS do template, geometria conferida por conta.
- **Depósito da praça persiste a carga real:** depositar guardava só
  um booleano (não salvo) e retirar inventava 120 kg — depositar
  240 kg perdia metade e recarregar apagava o depósito. Agora
  kg/nome do depósito salvam/restauram, o objetivo a pé avisa a carga
  depositada, fardo local não vira carga de porto (nem subindo do
  recorte com ele, nem no reload: volta pra praça) e save corrompido
  (NaN/kg absurdo) é grampeado na restauração.
- **Vista desliga o avatar em vez de brigar com ele:** pilotando, o
  centro segue o dirigível a cada frame, então tecla/ícone de vista
  saltava e a câmera voltava sozinha no frame seguinte (a pé,
  teleportava o personagem). `irParaVista` agora desativa o avatar
  (aria/classe sincronizados) e o HUD diz que desligou.
- **Guardas de entrada:** Ctrl/Meta/Alt+tecla não dispara ação nem
  movimento do jogo (atalho do navegador continua do navegador),
  campo editável (`SELECT`/contentEditable inclusos) idem, segurar
  H/T/0–8 não repete alternar/vista/obra, roda do mouse com
  `passive:false` explícito (preventDefault garantido) e toque longo
  em canvas/controles não abre menu de contexto no meio do gesto.
- **Botões de verdade + H oculta tudo:** subir/descer/flash/som/hora/
  avatar/ação eram `div role=button` não focáveis — viram `<button>`
  com foco visível, Enter/Espaço com botão focado clica nele (não
  dispara o avatar junto) e o clique devolve o foco ao jogo (Espaço
  seguinte não re-dispara o último botão). `.sem-hud` agora oculta
  também qualidade, joystick e a coluna inteira.
- **Menos alocação/DOM por frame no Baixo (imagem idêntica):**
  streaming do recorte fechado não realoca objeto nem filtra slots
  todo frame, tinta do dia é cacheada com hora pausada/tom estável
  (~15 arrays/frame a menos no padrão 14h), planos do frustum e
  chave do HUD são reusados, retângulo do joystick é medido 1× por
  gesto e `QUAL[nível]` é lido 1× por frame. Sem promessa de FPS:
  é tirar trabalho de JS/GC do caminho quente, prova no G52.
- **Correção da correção (frustum):** a 1ª versão reusada dos planos
  lia `m[12+j]` (coluna de translação) em vez de `m[3+4j]` (linha 3
  do MVP column-major) e cullava esfera na frente da câmera —
  identidade mascarava, MVP transladado provou. Consertado com teste
  novo no `test_lod` (bug real, regra da poda; bateria 27→28).
- **Troca manual de qualidade preserva a câmera:** a geometria só
  muda no reload, mas o enquadramento voltava pra vista geral.
  Centro/yaw/pitch/distância/vista (+hora/época) vão pra
  `sessionStorage` antes do reload e o boot consome uma vez, com
  clamp/validação; abertura normal nasce igual. Avatar ativo não
  persiste (entrega já persistia; pilotar de novo é um toque).
- **Erro visível + contexto WebGL perdido:** a caixa de erro era texto
  vermelho solto sobre o céu, atrás do HUD — vira placa centrada
  legível (`role=alert`). `webglcontextlost` agora avisa e o
  `restored` recarrega limpo, em vez de congelar a tela sem
  explicação (entrega/qualidade já persistem no reload).
- **Dívidas documentais pagas:** `README.md` curto (jogar/build/
  testar, apontando pra este documento), `npm test` roda a bateria
  inteira e o mapa/contagens deste documento foram reconciliados
  com o código atual (arquivos do editor/heightmap, ~4.840 linhas de
  `main.js`, 28 testes, `index.html` ~241 KB).

## Auditoria externa Gemini Helium — C0+C1 executados (23/12/2026)

Auditor externo (leitura estática, sem harness — lição do Claude
Sonnet 5.6 no Free, que queimou a janela depurando Chrome headless).
Quatro achados verificados contra o código e executados, um commit
cada, sem verificação visual (olho do Phylippus no G52 aprova):

- **Casas 1:1 invisíveis (C1-1):** `desenharConteudoLocal` chamava
  `drawArraysInstanced` com count 504 (`casaPos`) sobre buffers
  deduplicados de 346 vértices, sem `casaIbo` — leitura fora do
  buffer, draw descartado. Agora `drawElementsInstanced` com
  `casaIdx`, igual à casa-símbolo.
- **Oitava fantasma no Baixo (C1-2a):** `QUAL.baixo.terreno=0,7`
  passava o teste `uTerreno>0,65` do `terrainProg`: todo pixel de
  terra do G52 pagava noise extra + `pow` de gelo fora da neve.
  Limiar 0,75 nos dois testes + gate `vmat.z>0,01` no gelo.
- **Overdraw do recorte (C1-2b):** em t=1 o mapa-mundo inteiro
  (~155k tri) renderizava atrás do chão opaco, com BLEND ligado em
  alfa 1. Recorte pleno (t>=0,99 e distLocalM<=180) pula o mapa,
  céu desenha depois do recorte (z=1 LEQUAL), BLEND desliga com
  alfa>=0,999 e `updatePatch` usa `bufferSubData`.
- **Luz hemisférica (C1-3):** `GLSL_LUZ_LOCAL` em casaLocal/prop/
  avatar reusando uniforms da tinta — sol quente × sombra azulada
  do céu + bounce do chão, no lugar do ambiente cinza neutro;
  chão do recorte ganha modulação solar (com `uAmbiente` mantido:
  a fórmula crua do auditor acendia o chão à meia-noite).

- **Sombras e contato (C1-5):** AO analítico por altura local
  (0,68→1,0 em 1,25 m) em casa/prop/personagem, faixa adjacente a
  lote/calçada 0,84 e dapple de penumbra no chão de mata, nos 3
  níveis. Baixo: blob instanciado (casa/árvore/agro/personagem,
  alfa 0,28·sol, polygonOffset, zero FBO). Médio/Alto: shadow map
  ortogonal local 1024/2048 (±140/220 m, snap por texel, PCF 1/5
  taps, bias do auditor), depth aproximando a transformação de cor
  (sem palafita/detalhe). `USAR_SOMBRA=false` reverte. Sem
  verificação visual; aceite ?hora=16.5 na vista 2.
- **Partículas de perto (C1-6):** poeira de luz/pólen instanciado no
  recorte (seed estático 256 vec4, wrapping 36×12×36 m ao redor da
  câmera, deriva SE→NW no vertex shader, zero JS/frame), 64/128/256
  por nível, alfa ≤0,35 com fade perto da lente, aditivo no
  barlavento e normal na poeira seca; some à noite. Centro da caixa
  3 m abaixo da câmera (desvio: não flutuar só na altura do olho).
- **Bloom novo (C1-7):** fora os 33 taps full-res sem limiar.
  Bright-pass smoothstep 0,82–1,40 (janela âmbar e disco solar
  brilham, sombra seca); Médio blur separável 5-tap a 1/4 res;
  Alto Dual-Kawase 1/2→1/4→1/8→1/4→1/2 aditivo; composição
  cena+bloom·0,6+vinheta+grade. Baixo intocado. Aceite no PC
  ?qualidade=medio&hora=0 / 16.5, sem anéis nem névoa cinza.
- **Copa + sub-bosque (C2-1):** winding da bipirâmide estava invertido
  (normal p/ dentro/baixo, copa lia cristal); corrigido com normal
  esférica suave (bent ny+0,65). Sub-bosque opaco `subBosqueProg`
  (capim/samambaia/arbusto, 3 lâminas 6 tri/tufo, 1 draw, caps
  480/1200/3200, snap 6/6/8 m, exclusões espelhando recProg +
  obstáculos, vento SE→NW, translucidez contra o sol, AO de raiz),
  fora da reserva do recorte. Desvios: luz hemisférica do C1-3 no
  lugar do diff próprio do patch; sem uniforms uLuz/lacuna (não
  existem no SAIDA_LOCAL); obstáculos pré-filtrados 1× por snap.
  Aceite vista 2 ?hora=16.5: copa acesa do lado do sol, tufos sem
  nascer em rua/praça/pátio.
- **Chão 1:1 com textura (C2-2):** recProg sai do hashR em bloco
  (confetti 50 cm/2 m) p/ detailTex multi-escala já residente na
  TEXTURE1 (dMacro 0,025, dMicro rotacionado 0,14, dFino 0,38 só
  Médio/Alto via uTerreno; 2 taps Baixo, 0 VRAM extra). Rua pisada:
  trilho de roda −12% + acostamento esverdeado; praça pedra gasta
  com junta de lajes 2 m. Aceite vista 2 14h/16.5: zero quadrado
  pixelado, trilho sutil, praça sem plástico creme.
- **Conserto C2-2 (quebrou no G52, 23/12):** o trilho de roda usava
  `exp(-pow((dRuaMin-1.55)/0.45,2.0))`; `pow` em GLSL é indefinido
  p/ base negativa (dRuaMin<1,55, eixo da rua/avenida) e vira NaN
  no Adreno, contaminando `col` inteiro — faixa preta/quebrada no
  chão do recorte. Quadrado agora é multiplicação (`q*q`), nos dois
  trilhos. Bateria 28 verdes antes e depois (teste não pega NaN de
  shader; olho no G52 é a prova).
- **GLSL definido (conserto preventivo, 23/12):** smoothstep com
  bordas invertidas (edge0>edge1) é indefinido na especificação;
  blob (C1-5), partículas (C1-6), estrela do céu e janela âmbar
  usavam a forma invertida e dependiam do driver. Agora
  `1.0-smoothstep(baixo,alto,x)`, visual idêntico onde já funcionava.
- **Tela branca 23/12 (causa raiz, nao era NaN):** screenshot do G52
  pos-c302328/093f07e mostrou HUD vivo sobre branco, FPS parado. O
  script publicado nem parseava: `build.mjs` fazia
  `html.replace(/\/\*SCRIPT\*\//g, minJs)` e o replace interpreta
  padroes `$` da string de substituicao — o minificador gerou uma
  variavel `$` seguida de `&&`, o `$&` virou o texto casado
  `/*SCRIPT*/` injetado no meio do codigo (`!t.avatar.pousado&&
  /*SCRIPT*/&(...)`), SyntaxError e script inteiro morto (o auditor
  Gemini tinha avisado no C0; entrou quando o codigo cresceu em
  C1-5..C2-2 e a nomeacao do minificador mudou). Conserto: callback
  `() => minJs` (idem CSS e modo readable) + guarda no build que
  falha se `/*SCRIPT*/` vazar ou se o script final nao parsear.
  Licao: teste verde nao prova index.html; build agora prova parse.
- **Dirigível em escala moderna (23/12, pedido do autor):** referência
  de proporção = modelo 3D do Zeppelin NT LZ N07 (CGTrader, unidades
  reais) + ficha oficial ZLT — dirigível moderno em produção em 2026:
  75 m, envelope Ø14,2 m (19,5 m é largura total com lemes), altura
  17,4 m, gôndola 11,6 m, hélice Ø2,7 m, lemes em Y invertido. Malha
  procedural refeita em metros reais (zero asset externo), envelope
  esbelto 5,3:1, gôndola colada sob o envelope, carga no gancho sob a
  popa. Escala fixa de mundo 0,16 (não cresce mais com a distância da
  câmera): 12 unidades de comprimento, Ø2,3, altura 2,8 — dentro do
  anel de pouso do porto (deck Ø17 ≈ pátio de 106 m; 1 unidade =
  6,25 m nesta âncora; casas-símbolo seguem exageradas de propósito).
  Antes, em Mandlav (dist 110): 16,5 de comprimento × 10,3 de altura
  × Ø5,0, gôndola-barco de 9,6 — maior que o deck. Física Besiege de
  corpo único, altitude e pouso intocados; quilha pousa no deck.
  Sem verificação visual; aceite no G52 em Mandlav pousado e voando.
- **Multitouch subir+frente (23/12, relato do autor no G52):** nao dava
  pra navegar pra cima e pra frente ao mesmo tempo. Causas: (1)
  subir/descer soltava a captura implicita e dependia de
  `pointerleave` num alvo de 44px — com o outro polegar no joystick,
  o dedo do subir escorregava/assentava e o comando morria; agora o
  botao captura o proprio pointerId e so solta no up/cancel dele
  (classe `.segurando` acende, resetInput limpa o conjunto); (2)
  arrasto da camera nao filtrava pointerId — movimento de outro dedo
  vazando pro canvas roubava lastX/lastY; agora `S.dragPointerId` e o
  dono, pinca reancora sem salto; (3) botoes de acao
  (flash/som/hora/avatar/caixa) ativavam no click — agora no
  pointerdown do dedo proprio, click de teclado preservado sem
  disparo duplo; (4) ergonomica: subir/descer empilhados sobre o
  joystick pediam dois dedos na coluna esquerda — em retrato foram
  pro polegar direito, acima da bussola/medidor e abaixo das vistas
  (paisagem baixa mantem a coluna esquerda, sem espaco a direita).
  Joystick (dono+reserva), pinca e camera seguem por pointerId.
  Sem verificacao visual; aceite no G52: polegar esquerdo empurra o
  joystick pra frente + polegar direito segura subir, os dois juntos.
- **Dirigível bonito (23/12, autor: movimentação aprovada, objeto
  feio):** mesma escala Zeppelin NT (75 m, Ø14,2, gôndola 11,6,
  lemes Y invertido, escala fixa 0,16, física/pouso intocados),
  visual refeito: envelope ogival suave (Catmull-Rom sobre o perfil
  NT, normais analíticas, 20x14 Baixo / 26x18 Médio / 32x24 Alto),
  pintura verde/creme com faixa longitudinal, filete de latão,
  cocar lateral, nariz/cauda verdes e costuras de painel no shader;
  gôndola arredondada em loft com vidro panorâmico (montantes,
  reflexo, cabine acesa com uJanela), carenagem, escoras e patins;
  lemes extrudados com borda de latão; nacelas em loft, braços e
  tirantes; hélices de 3 pás girando no vertex shader (marcha lenta
  pousado, giro por velocidade) com disco translúcido e anel de
  ponta; carga do Estado com tampa, cintas e cantos de latão.
  Códigos de parte no avatarProg: 0 veio, 1 carga, 2-4 pás, 5-7
  disco, 10 envelope, 11 vidro, 12 pintura lisa (veio/tabua não
  risca mais o envelope). ~1,7k tri Baixo / 2,1k Médio / 2,7k Alto,
  1 draw, BLEND só nesse draw. Caixa envolvente conferida em Node:
  x -37,5..38,2, y -10,46..7,90, z ±9,81, sem NaN. Sem verificação
  visual; aceite no G52 em Mandlav pousado e voando.
- **D1 Claude F1 luz unica (23/12, aprovado pelo autor):** chao e
  verde/casa com o mesmo sol — ceuFill 0,45 dia/0,56 noite, sol
  (1,18,0,98,0,72), termo crepuscular quente, chao com piso
  0,66 dia/0,84 noite e tinta (1,02,0,99,0,92). R/B 14h chao
  1,11 x verde 1,13 (conta do auditor). Risco: parede em sombra
  ~17% mais escura. Sem verificacao visual.
- **D1 Claude F2 grade/ponta (23/12):** exposicao 1,05, contraste
  1,00, gama 0,96; ponta do capim (0,31,0,39,0,22) oliva. Cinza
  0,20->0,32, 0,40->0,57 (auditor). Risco: grade global, mapa
  escurece 10-16%. Sem verificacao visual.
- **D1 Claude F4 tufo sem carimbo (23/12):** 5 laminas de 1 tri
  (15 vert, 5 tri/tufo; Baixo 2,4k/Medio 6k/Alto 16k tri no teto),
  hash desacoplado (tipo/largura/brilho/altura), normal inclinada,
  matiz por tufo. Desvio: mantido o encolhimento XZ x0,72/Y x0,58
  do c741baa, tufo menor que a tabela do auditor. Risco: ponta
  fina cintila longe, luz media ~7% menor. Sem verificacao visual.
- **D1 Claude F5 moita/pop-in (23/12):** snap 2/3/4, raio util
  raio-snap (tufo nasce pequeno), moitas de 7 m (0,65-1,35x),
  Medio cap 1600/passo 1,45, Alto cap 4200/passo 1,20. Risco:
  rebuild 3x mais frequente no Baixo (soluco de JS) e quadrado
  de moita visivel. Sem verificacao visual.
- **D1 Claude F3 sol/sombra (23/12):** grao do chao com tap
  deslocado na direcao do sol (so Medio/Alto, forca 0,6 = chute
  do auditor, testar 0,3-0,9 no olho) e sombraLocal no
  sub-bosque (capim escurece na sombra da casa; Baixo gate
  uSombraForca=0, custo ~0). D1 completo F1/F2/F4/F5/F3.
  Sem verificacao visual; aceite no G52 + PC Medio/Alto 17h.
