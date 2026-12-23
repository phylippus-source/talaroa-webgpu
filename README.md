# TALAROA — um país de 550.000 km² num único HTML

> **Auditor externo (Claude Sonnet 5.6), este README é pra você.**
> Leia, analise **todo** o código, proponha soluções priorizadas e commite
> ideias/resoluções **somente na branch `auditoria-claude`** — nunca na
> principal, nunca nesta branch. O enxame Muse executa depois, item a item,
> com aval do autor. Feche com um relatório do que descobriu e do que falta.
> Detalhes da missão no fim deste arquivo. Não pule as restrições sagradas.

Jogo de exploração 3D da Grande Ilha de **Talaroa** — país fictício de
50 milhões de habitantes, tecnologia de massa 1968–1975, no Índico Sul —
rodando no navegador com **motor próprio WebGL2, sem Three.js, sem asset
externo, só recurso grátis/sucata**. O mundo inteiro nasce de código:
relevo, água, céu, casas, som. Um `index.html` publicado, zero dependência
em runtime.

A mecânica-assinatura em construção é a **Escala do Tempo**: parar num
lugar e arrastar a barra do tempo vendo a bacia selvagem virar
assentamento, entreposto e porto. O nome final ainda está em aberto
(proposto, aguardando aval do autor: _Talaroa — Escala do Tempo_).

**Jogar:** https://phylippus-source.github.io/talaroa-webgpu/
**Atlas do país:** https://phylippus-source.github.io/talaroa-webgpu/atlas/
**Branch viva:** `turno-noite-20261222` · base deste README: commit
`495e016` (23/12/2026) · diário técnico completo: [`ORGANIZACAO.md`](ORGANIZACAO.md)

Direção de arte em dois gabaritos: **Abyssal Garden** manda na atmosfera
(névoa tingida, luz, partículas), **Besiege** manda nos objetos (geometria
simples + textura procedural pintada + cor de diorama). Referência de
vibe: Conan Exiles / Ark / Far Cry 3–4, respeitando bioma e relevo do cânone.

---

## Estado atual definitivo (23/12/2026)

| Frente | Estado |
|---|---|
| Motor | WebGL2 próprio, concatenação num escopo só, build com esbuild. Níveis **Baixo/Médio/Alto** com queda automática de qualidade e persistência. |
| Mundo | Ilha de **550.000 km²** em escala-símbolo no voo/godmode (mapa-mundo), relevo canônico, água Gerstner com glitter/espuma, céu procedural, pluma do Monte Kura (4.700 m, moderadamente ativo), LOD com impostores. |
| Recorte 1:1 | **Só em Kuralis** (3M hab., barlavento SE): pousar troca o símbolo pela escala real — centro autoral, casas de 7–9 m, entorno procedural por bioma, grade de células com streaming, colisão fina, retorno ao godmode. Células vizinhas carregam sem boundary visível. |
| Casas | Tipologia **por bioma**, kit modular refinado, escala/rua e estágios da Escala do Tempo nas casas. Orçamento do Moto G52 fechado antes de construir. |
| Câmera | Exploradora com colisão de terreno (encosta de 70° é inescalável), vistas de foco, HUD atlas. |
| Avatar | **Dirigível dirigível** com física de voo (deriva, vento, pouso em plataforma de terra firme nos 4 portos-porta) + **a pé 1:1 com carga nas costas** no recorte. |
| Carga do Estado | Pegar/entregar carga entre portos-porta (Mandlav SW, Vantapo NE, Suralis SE, Vespera NW) e fardo praça→galpão em Kuralis. Objetivo persistente no HUD, seta na bússola, entrega salva no navegador (`?entrega=` testa pernas). |
| Física | **Besiege de corpo único**: massa, arrasto por direção, vento, torque de hélice com compensação, centro de massa — a carga muda o comportamento. Veio procedural nos objetos. |
| Dia-noite | Fase 1 pronta: **tinta global sincronizada** (céu, névoa, terreno e janelas acesas na mesma hora). Relight completo ainda não. |
| Som | **Adaptativo** (WebAudio procedural, mix por contexto/bioma) com botão de toque. Nenhum arquivo de áudio. |
| Editor de heightmap | Existe (`source/src/editor.js`, `heightmap_data.js`, `SPEC_EDITOR_HEIGHTMAP.md`) e é de **outro enxame**. Não tocar — ver restrições. |
| Testes | Bateria podada: **26 testes de comportamento** em ~3,4 s (chegou a 108; poda deliberada em 23/12/2026). |

### Mapa do repositório

```
talaroa-webgpu/
├── index.html            ← jogo publicado (build gerado, NÃO editar à mão)
├── README.md             ← este arquivo (porta de entrada do auditor)
├── ORGANIZACAO.md        ← diário técnico vivo: cada frente, contrato e risco
├── SPEC_EDITOR_HEIGHTMAP.md
├── atlas/                ← Atlas publicado (index.html + assets/ WebP) — INTOCADO
└── source/               ← fonte do jogo
    ├── src/
    │   ├── math.js           ← clamp, mix, smoothstep, hash, ruído, fBm
    │   ├── world.js          ← geração do mundo, cor do terreno, sítios
    │   ├── main.js           ← ~4.700 linhas: todo o resto (ver problemas)
    │   ├── editor.js         ← editor de heightmap (outro enxame)
    │   └── heightmap_data.js ← dados do relevo (outro enxame)
    ├── template.html     ← casca HTML/CSS do HUD e dos controles
    ├── build.mjs         ← concatena src/*.js, minifica, gera ../index.html
    └── test_*.mjs        ← bateria podada (world, qualidade, câmera, LOD…)
```

Ordem de concatenação é contrato: `math.js → world.js → main.js`, um
escopo só, sem módulos ES. É assim que o build funciona e que os testes
leem o fonte.

### Build e teste

```bash
cd source
node build.mjs          # gera ../index.html
for t in test_*.mjs; do node "$t"; done   # bateria inteira, <10 s
```

Publicação da branch viva é feita pelo fluxo do autor/enxame Muse
(build + testes + push de arquivos). Auditor **não** publica nesta branch.

---

## Problemas abertos (é aqui que você entra)

Em ordem aproximada de dor — repriorizar com números é parte da auditoria:

1. **FPS / orçamento no Moto G52 (Baixo).** É o gargalo-mestre: tudo o que
   entrar tem que caber no Baixo liso no celular do autor, sem degradar a
   imagem aprovada (baixar DPR, por exemplo, já foi recusado como degradação).
   Última medição: Mandlav caiu para 26–28 FPS após avatar+dia-noite+som; a
   correção `495e016` mira voltar a 33+ — **ainda sem prova no aparelho**.
   Onde mais dá pra ganhar sem mudar um pixel? Draw calls, overdraw,
   fragmento, instancing, culling, upload de uniforms, JS por frame.
2. **Povoamento.** Cidades, portos, plantações, fábricas e florestas ainda
   são símbolo/esboço fora do recorte. Como povoar 550.000 km² de forma
   crível (50M hab., ~91/km²) dentro do orçamento do Baixo — impostores,
   instancing, densidade por bioma/era, o que some e o que fica?
3. **Vantapo e Vespera sem posição fina de cânone.** As âncoras atuais são
   provisórias (caíam no mar / em montanha de 1.700 m); a plataforma de
   pouso desliza pra terra firme mais próxima. Isso é remendo de pouso,
   **não** decisão de cânone — posição fina é do autor, item a item.
   Sinalize, não canonize.
4. **Recorte 1:1 só em Kuralis.** Generalizar pra outros sítios (portos,
   capital Talaroa Centralis, Tepuni, vale do Talavai…) sem duplicar
   código nem estourar memória/FPS: o que do centro autoral vira sistema?
5. **Escala urbana.** O cânone pede centro orgânico, **bairros hexagonais**,
   radiais/anéis e indústria/porto em grade — terra por função. Hoje isso
   não está resolvido em geometria jogável nem em símbolo legível.
6. **Jogo de verdade: missões, POI, HUD.** Há carga do Estado e objetivo no
   HUD; faltam pontos de interesse com descoberta/registro, missões simples
   orientadas a dados, contador de sítios, recompensa/progresso com sentido
   — sem virar checklist genérico e sem quebrar o tom Death Stranding da carga.
7. **Escala do Tempo completa.** Hoje há estágios nas casas; falta a barra
   arrastável por sítio/era (selvagem → assentamento → porto, obra em
   andamento, terreno assoreando/aterrando), do roteiro do Atlas à era
   pós-Tupã. É a mecânica-assinatura: como fatiar sem reescrever o mundo?
8. **Fatiamento do `main.js`.** ~4.700 linhas concentram qualidade, HUD,
   texturas, render, controles, avatar, som e boot. Há plano de divisão em
   `ORGANIZACAO.md` (proposta, não executado). Audite o plano: ordem de
   corte segura, contratos entre módulos, o que **não** vale fatiar.
9. **Nome final em aberto.** Jogo e repo (`talaroa-webgpu` descreve a
   tecnologia abandonada, não o produto). Renomear quebra links do Pages —
   só com decisão explícita do autor. Sugestões são bem-vindas; decisão, não.

---

## Já foi tentado / corrigido (não reproponha sem ler o porquê)

Detalhe e números de cada item estão no `ORGANIZACAO.md`, na seção homônima:

- **Água do mapa vazando no recorte** — o oceano global aparecia dentro do
  1:1 seco de Kuralis. Corrigido com gates por contexto; recorte seco é
  comportamento aprovado, não bug.
- **Noite lavada + janela morta** — a tinta global dessincronizava céu,
  terreno e janelas. Corrigido sincronizando a tinta; noite/janelas atuais
  são o gabarito aprovado.
- **Árvore-losango do recorte** — a bipirâmide lia como losango flutuante
  no 1:1. Corrigida a leitura mantendo a geometria barata; bipirâmide
  intacta é decisão, não descuido.
- **Culling de árvores / FPS em Mandlav** — 48 células desenhavam 10.249 de
  12.000 instâncias (553 mil vértices/frame), 75% fora da tela retrato.
  Entrou frustum culling por esfera, cone/blob/casa indexados e ordem
  frente→fundo com céu por último (`495e016`): vértices de árvore na cena
  medida ~553 mil → ~52 mil/frame, imagem idêntica por contrato.
- **Dirigível preso / ilegível** — gôndola enterrada sob a água, âncoras no
  mar, joystick ignorado pousado e re-pouso instantâneo. Corrigido:
  símbolo sobe, plataforma em terra firme nos 4 portos, joystick decola,
  pouso só com intenção, HUD diz o que apertar.
- **Bateria de testes inchada** — 108 testes/~48 s podados pra 26/~3,4 s.
  Teste novo só entra se um bug real o justificar; teste de string/forma
  não prova comportamento e não volta.

Se a sua proposta reabre algum destes, diga explicitamente o que mudou e
qual número sustenta a reabertura.

---

## Restrições sagradas (violar = proposta descartada)

1. **Escala 550.000 km² é inegociável.** Nada de encolher a ilha pra caber
   no orçamento; a solução aprovada é símbolo no voo + recorte 1:1 ao pousar.
2. **WebGL2 próprio, sem Three.js** (e sem engine/biblioteca 3D nova).
   Zero asset externo em runtime: textura, som e mundo nascem de código.
3. **Só recurso grátis/sucata.** Sem serviço pago, sem asset comprado, sem
   assinatura. Open-source e local/self-hosted sempre que der.
4. **Baixo liso no Moto G52** é o piso de aceitação; Alto explora o PC do
   autor (Ryzen 7 5800X3D, 32 GB, RTX 3060 Ti). Visual aprovado não se
   degrada pra ganhar FPS sem o autor ver e aprovar no aparelho.
5. **Heightmap/editor intocados:** `source/src/editor.js`,
   `source/src/heightmap_data.js`, `source/src/world.js` (relevo) e a spec
   do editor são de outro enxame. Nem "melhoria óbvia" entra sem o autor.
6. **`atlas/` intocado.** O Atlas é produto irmão publicado; o jogo não
   mexe nele, e reorganização nenhuma move `index.html` da raiz nem `atlas/`.
7. **Bateria podada de testes:** não reinflar. Teste novo só com bug real
   que o justifique; suíte inteira em menos de 10 s.
8. **Cânone é do autor, item a item.** Geografia, nomes, posições de
   cidades e números do país não se canonizam por commit de auditor.
   Proposta se marca como proposta.

---

## Missão do auditor

Você é um auditor externo, não o dono do projeto. Seu trabalho é enxergar
o que o enxame de dentro não enxerga — e deixar isso executável.

1. **Analise todo o código** desta branch: `source/src/`, `template.html`,
   `build.mjs`, testes e o `ORGANIZACAO.md` inteiro. Rode build e testes.
   Meça antes de opinar: linhas, draw calls estimados, vértices/frame,
   custo por sistema. Opinião sem número vale pouco aqui.
2. **Proponha soluções priorizadas** pros problemas abertos acima — e pros
   que você descobrir e não estão listados. Cada proposta com: problema,
   evidência no código (arquivo/linha), solução, custo estimado (FPS,
   linhas, risco), o que quebra se der errado e como verificar no Moto G52.
3. **Commite somente na branch `auditoria-claude`.** Nunca na principal,
   nunca em `turno-noite-20261222`. Ideias, protótipos e resoluções vão
   pra lá; o enxame Muse revisa, fatia e executa na branch viva com aval
   do autor. Se algo só fizer sentido mexendo em área intocada, escreva a
   proposta — não mexa.
4. **Respeite as restrições sagradas** em cada proposta. Se uma restrição
   for o gargalo real, argumente com números e deixe a decisão pro autor.
5. **Feche com um relatório** (na `auditoria-claude`, ex.:
   `AUDITORIA.md`) contendo: o que você descobriu, o que propôs em ordem
   de prioridade, o que tentou e descartou (e por quê), e **o que falta**
   — perguntas abertas pro autor e riscos que ninguém mediu ainda.

Critério de sucesso: o enxame Muse consegue pegar seu relatório e
executar item a item sem precisar adivinhar nada — e o autor consegue
aprovar ou recusar cada item olhando um número e uma tela, não um adjetivo.

Boa auditoria. A ilha é grande, o celular é modesto e o orçamento é zero —
é exatamente aí que a engenharia fica interessante.
