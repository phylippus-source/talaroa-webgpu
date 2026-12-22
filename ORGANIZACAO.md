# Talaroa — organização do repositório e do código

Documento vivo, criado em 22/12/2026 a pedido de Phylippus. Registra o que o
produto é, para onde vai, como o repositório está organizado hoje e como o
código deve ser dividido daqui pra frente. Nada aqui move arquivo nem refatora
código por si só: mudanças estruturais só com aprovação dele, parte a parte.

## O produto

**Nome proposto (aguardando aval de Phylippus): _Talaroa — Escala do Tempo_.**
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

1. Câmera exploradora + colisão com o terreno.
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
├── atlas/              ← Atlas de Talaroa publicado (index.html + assets/ WebP)
├── source/             ← fonte do jogo
│   ├── src/
│   │   ├── math.js     ← 42 linhas: clamp, mix, smoothstep, hash, ruído, fBm
│   │   ├── world.js    ← 215 linhas: geração do mundo e cor do terreno
│   │   └── main.js     ← 1.404 linhas: todo o resto (ver divisão abaixo)
│   ├── template.html   ← casca HTML/CSS do HUD e dos controles
│   ├── build.mjs       ← concatena src/*.js num escopo só, minifica, gera ../index.html
│   ├── test_world.mjs      ← mundo e cor (25 testes)
│   ├── test_qualidade.mjs  ← níveis e queda automática (25 testes)
│   ├── test_besiege.mjs    ← paleta/texturas (7 testes)
│   ├── test_hud.mjs        ← HUD atlas (10 testes)
│   ├── package.json / package-lock.json
│   └── node_modules/   ← só esbuild (não versionar)
├── TASK_CLOUD_CORE.md  ← documento de tarefa antigo (pré-WebGL2)
├── TASK_STAGE1_WORLD.md← documento de tarefa antigo (pré-WebGL2)
├── .gitignore
└── ORGANIZACAO.md      ← este arquivo
```

Publicado via GitHub Pages: jogo na raiz, Atlas em `/atlas/`. Por isso
`index.html` fica na raiz e `atlas/` não se move — qualquer reorganização
preserva esses dois caminhos.

## O que está bem

- **Um arquivo publicado, zero asset externo.** O jogo inteiro é o
  `index.html` gerado (~54 KB); textura, som e mundo nascem de código.
- **Fonte separada do build.** Edita-se `source/`, o build gera a raiz.
- **Testes por assunto**, 67 no total, rodando sobre o código real.
- **Atlas isolado** em pasta própria, sem misturar com o jogo.

## O que precisa de intervenção

1. **`main.js` concentra 85% do código** (1.404 de 1.661 linhas): qualidade,
   HUD, texturas, render, controles e boot no mesmo arquivo. É o gargalo de
   manutenção e de auditoria externa.
2. **Documentos `TASK_*.md` obsoletos na raiz** — descrevem a fase WebGPU
   abandonada. Arquivar em `docs/arquivo/` ou apagar, com aval do autor.
3. **Sem README.** Quem abre o repo não sabe o que é o produto, como buildar
   nem como testar. Este arquivo cobre parte; um `README.md` curto cobre o resto.
4. **`build.mjs` guarda código morto** (`minWgsl`, da era WebGPU) e a lista de
   arquivos é manual — ao dividir o `main.js`, a ordem de concatenação vira
   contrato e precisa estar documentada (abaixo).
5. **Nome do repo** (`talaroa-webgpu`) descreve a tecnologia abandonada, não o
   produto. Renomear quebra links do Pages — só com decisão explícita.

## Divisão do código: hoje e proposta

Hoje são três partes concatenadas **nesta ordem, num escopo só** (sem módulos
ES — é assim que o build funciona e que os testes leem o fonte):

```
math.js  →  world.js  →  main.js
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

1. **Este documento** na raiz (feito) + `README.md` curto apontando pra ele.
2. **Arquivar `TASK_*.md`** em `docs/arquivo/` com nota de obsoleto.
3. **Fatiar o `main.js`** na divisão acima, parte a parte, testes verdes.
4. **Limpar o código morto do `build.mjs`** (`minWgsl`) junto do fatiamento.
5. **Script único de teste** no `package.json` (`npm test` roda os quatro).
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
