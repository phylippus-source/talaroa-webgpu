# Talaroa-explorer — jogo de exploração 3D

> **Auditor externo (Claude Sonnet 5.6), este README é pra você.**
> Leia este arquivo e o [`PROMPT-AUDITORIA-CLAUDE.md`](PROMPT-AUDITORIA-CLAUDE.md),
> analise o código, proponha soluções priorizadas e commite ideias,
> protótipos e resoluções **somente na branch `auditoria-claude`** — nunca
> na principal, nunca nesta branch (`turno-noite-20261222`). O enxame Muse
> executa depois, item a item, com aval do autor (Phylippus). Feche com
> `AUDITORIA.md` na sua branch. Não pule os guardrails: proposta que viola
> restrição sagrada é descartada sem leitura do resto.

Exploração da Grande Ilha de **Talaroa** (550.000 km², escala sagrada;
país fictício de 50 milhões de habitantes, tecnologia de massa 1968–1975,
no Índico Sul) no navegador: motor próprio **WebGL2, sem Three.js, sem
WebGPU, zero asset externo** — relevo, água, céu, casas, textura e som
nascem de código. Um `index.html` publicado, zero dependência em runtime,
só recurso grátis/sucata.

A mecânica-assinatura em construção é a **Escala do Tempo**: parar num
lugar e arrastar a barra do tempo vendo a bacia selvagem virar
assentamento, entreposto e porto. Nome oficial do jogo definido pelo
autor: **_Talaroa-explorer_** *(slug do repositório/Pages mantido como
`talaroa-webgpu` para preservar links existentes)*.

- **Jogar:** https://phylippus-source.github.io/talaroa-webgpu/
- **Ilha pequena temporária (26/12/2026):** o jogo abre encolhido numa
  folha menor que Paquetá/RJ (~1,7 km²), rio central com vasos e
  superfície de água, morros reais de 18–25 m, mar em volta, Kuralis
  única cidade em favo hexagonal (ruas = bordas de hexágonos R=38 m,
  praça na célula central, rota de entrada em Y; sem grade ortogonal).
  Boot leve pula o país inteiro; teto de 2,07 Mpx no pós. Atlas e
  cânone continuam 550.000 km².
  `?entrada=kuralis` anda na rua; `?ilha=grande` volta ao país original
  no mesmo link. Reverter definitivo: padrão em `modoIlhaDaUrl`
  (source/src/world.js) + rebuild + testes.
- **Atlas de Talaroa:** https://phylippus-source.github.io/talaroa-webgpu/atlas/
- Branch viva: `turno-noite-20261222` · base deste pacote de auditoria:
  commit `be21503` (23/12/2026, 28 testes verdes) · diário técnico
  completo: [`ORGANIZACAO.md`](ORGANIZACAO.md)

Direção de arte em dois gabaritos: **Abyssal Garden** manda na atmosfera
(névoa tingida, luz, partículas, movimento), **Besiege** manda nos objetos
(geometria simples + textura procedural pintada + cor de diorama).
Referência de vibe: **Conan Exiles / Ark / Far Cry 3–4** — selva tropical
densa, luz quente, atmosfera úmida, relevo dramático — respeitando bioma
e relevo do cânone (Far Cry é o barlavento, não a ilha inteira).

## O jogo hoje

Câmera exploradora com colisão (mapa-mundo → recorte 1:1 em Kuralis),
personagem a pé carregando o fardo do Estado em Kuralis (zepelim
removido em 26/12/2026 por ordem do autor), Escala do Tempo nas
vilas, dia-noite, som adaptativo e
níveis de qualidade Baixo/Médio/Alto com queda automática por FPS.
Controles: arrastar olha, pinça/roda aproxima, joystick/WASD move,
Q sobe · E desce, G alterna avatar, Enter pega/entrega carga,
F Flash, M som, N dia/noite, H oculta a interface, 1–8 vistas
(na folha: praça, rota Y, favo de cima, rio, agro, ponta, noite,
folha inteira; no país grande, as 8 vistas do mapa).

## Build e testes

O jogo publicado é o `index.html` da raiz (gerado, **não editar à mão**);
a fonte mora em `source/` e o Atlas em `atlas/` (não mexer em trabalho
de jogo/render).

```sh
cd source
npm install        # só esbuild
npm run build      # gera ../index.html
npm test           # bateria podada (28 testes, <10 s)
```

Ordem de concatenação é contrato, um escopo só, sem módulos ES:
`math.js → heightmap_data.js → world.js → editor.js → main.js`.
É assim que o build funciona e que os testes leem o fonte.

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
| Editor de heightmap | Existe (`source/src/editor.js`, `heightmap_data.js`) e é de **outro enxame**. Não tocar — ver restrições. |
| Testes | Bateria podada: **28 testes de comportamento** em <10 s (chegou a 108; poda deliberada em 23/12/2026). |

### Mapa do repositório

```
talaroa-webgpu/
├── index.html            ← jogo publicado (build gerado, NÃO editar à mão)
├── README.md             ← este arquivo (jogar/build/testar + porta do auditor)
├── PROMPT-AUDITORIA-CLAUDE.md ← prompt-missão pronto pra colar no Claude
├── ORGANIZACAO.md        ← diário técnico vivo: cada frente, contrato e risco
├── atlas/                ← Atlas publicado (index.html + assets/ WebP) — INTOCADO
└── source/               ← fonte do jogo
    ├── src/
    │   ├── math.js           ← clamp, mix, smoothstep, hash, ruído, fBm
    │   ├── world.js          ← geração do mundo, cor do terreno, sítios — INTOCADO
    │   ├── main.js           ← ~4.840 linhas: todo o resto (ver problemas)
    │   ├── editor.js         ← editor de heightmap (outro enxame) — INTOCADO
    │   └── heightmap_data.js ← dados do relevo (outro enxame) — INTOCADO
    ├── template.html     ← casca HTML/CSS do HUD e dos controles
    ├── build.mjs         ← concatena src/*.js, minifica, gera ../index.html
    └── test_*.mjs        ← bateria podada (world, qualidade, câmera, LOD…)
```

[`ORGANIZACAO.md`](ORGANIZACAO.md) é o documento vivo do repositório:
produto, mapa de arquivos, contratos de cada frente, orçamentos do
Moto G52, riscos conhecidos e o plano de fatiamento do `main.js`.
Regra de testes: teste novo só entra se um bug real o justificar.

---

## Missão central do auditor: o visual que o enxame não entrega

O enxame Muse já entrega lógica, sistema e conserto. O que ele **não**
entrega — e é pra isso que a sua janela existe — é **teste gráfico,
beleza visual, realismo e imersão máximos estilo Far Cry dentro do
recorte 1:1**: o zoom na cidade (Kuralis a pé, rua, praça, galpão) e o
zoom na floresta (mata de barlavento, várzea, costa). Não é "deixar mais
bonito" em adjetivo: é enxergar, com número, onde a cena de perto quebra
a imersão e qual técnica barata fecha cada quebra.

Frentes da missão central, em ordem de leitura de cena:

1. **Luz** — sol, céu, feixe/sky rays, tinta do dia, noite e janelas,
   grade ACES, bloom/pós por nível. Onde a luz de perto achata, lava ou
   dessincroniza? O que um relight barato (assado, analítico, por
   vértice) compra sem custo de fragmento no Baixo?
2. **Névoa e atmosfera** — névoa tingida, faixa por distância, véu do
   recorte, horizonte único céu/mar, umidade do barlavento, partículas.
   Profundidade de cena sem esconder o relevo nem lavar a cor.
3. **Vegetação de perto** — a árvore-símbolo (bipirâmide) lida a 2–20 m,
   copa/tronco, sub-bosque, capim, plantação, palmeira de costa,
   variação por bioma. É o ponto mais frágil do 1:1 hoje: proponha a
   escada símbolo → impostor → geometria de perto com custo por nível.
4. **Materiais** — atlas procedural (madeira/pedra/palha/telha), terreno
   por material (rocha, areia, neve, várzea), veio Besiege nos objetos,
   repetição visível de tile, normal/detalhe falso barato.
5. **Água** — Gerstner, glitter, espuma, margem/praia, rio e foz, água
   no recorte 1:1 (hoje seco por decisão aprovada — ver histórico).
   Reflexo/fresnel barato que leia Far Cry sem render target novo no Baixo.
6. **Leitura de cena** — silhueta, contraste de valor, hierarquia
   (o que o olho lê primeiro na rua e na mata), cor por bioma, sombra
   assada/projetada, oclusão de contato falsa. Cena legível a 26 FPS
   vale mais que cena detalhada ilegível.

### Alvos visuais do Far Cry 4, frente a frente — só visual, nada de mecânica

**Do Far Cry 4 copiamos só o visual e a atmosfera.** Nada de gameplay
dele: sem tiro, stealth, caça, crafting, torres, postos ou árvore de
habilidades. A mecânica de Talaroa é outra e já está fechada:
**exploração estilo Death Stranding com carga do Estado** — dirigível na
travessia, a pé com fardo no recorte, terreno como antagonista. Far Cry
entra como referência de luz, névoa, vegetação, água e leitura de cena;
se uma proposta sua importar mecânica de Far Cry, ela está fora da
missão, por melhor que seja.

E Far Cry é o **barlavento**, não a ilha inteira: a selva úmida vale pra
Kuralis e a mata de barlavento. O resto do país tem outra luz e outra
cor, e achatar tudo em selva apaga o desenho do autor — Suralis é savana
dourada de sombra de chuva, o vale do Talavai é temperado e claro,
Centralis é planalto seco de céu duro e sombra curta, a foz NE é
mangue quente de água barrenta, o Monte Kura é rocha escura e neve.
Cada alvo abaixo vale onde o bioma manda; onde não manda, proponha o
equivalente daquele bioma, não a cópia.

| Frente | Copiar do Far Cry 4 (visual) | Já existe no jogo | Falta / quebra hoje |
|---|---|---|---|
| **Luz** | Feixes de sol entre copas, sol dourado baixo de manhã/tarde, sombra azulada fria contra luz quente, contraste de dossel (claro em cima, penumbra embaixo) | Feixes analíticos na névoa com foco em Kuralis, céu procedural com disco/halo, tinta dia-noite sincronizada, janelas âmbar no crepúsculo | Feixe some ou achata de perto no recorte; sombra de perto sem direção legível; penumbra de mata não existe — chão da floresta lê chapado |
| **Névoa** | Névoa baixa quente de barlavento, camadas de profundidade (serra atrás de serra desbotando), umidade visível no ar | Névoa tingida por distância/hora, horizonte único céu/mar, véu do recorte | Camadas de profundidade fracas de perto; névoa do recorte pode lavar a rua; falta a faixa baixa sobre várzea/rio ao amanhecer |
| **Vegetação de perto** | Sub-bosque denso em camadas (grama, samambaia, arbusto, tronco, copa), copa com volume e borda irregular, palmeira de costa, clareira com luz caindo | Árvores instanciadas com LOD/impostor, bipirâmide no recorte, mata de borda procedural, talhões do Distrito da Fibra | O ponto mais frágil: sem sub-bosque, chão liso entre troncos, copa-losango já reprovada uma vez; falta grama/samambaia instanciada e copa com volume a 2–20 m |
| **Materiais** | Madeira, pedra e palha pintados com veio e desgaste, telha com variação, chão com detalhe por material (lama, areia molhada, pedra) | Atlas procedural madeira/pedra/palha/telha, terreno por material (rocha por declive, areia, neve), veio Besiege nos objetos | Repetição de tile visível de perto, desgaste/oclusão de contato falsos ausentes, rua/praça do recorte sem textura que leia chão pisado |
| **Água** | Turquesa raso virando azul fundo, fresnel com céu refletido, espuma de margem rendilhada, brilho do sol na superfície | Gerstner com glitter, fresnel, espuma de costa, turquesa raso por bioma, rio com fluxo animado | Água dentro do recorte 1:1 (canal, margem, poça) não existe — recorte hoje é seco; reflexo de perto sem render target novo no Baixo é o desafio |
| **Atmosfera** | Poeira de luz e partículas no ar, pássaros, insetos/pólen sobre a mata, vapor subindo da floresta depois da chuva | Pássaros instanciados, nuvens, pluma do Kura, som adaptativo por contexto | Partícula de perto (poeira no feixe, pólen, vapor da várzea) ausente; ar do recorte lê vazio entre câmera e casa |
| **Leitura de cena** | Silhueta clara contra céu/névoa, cor saturada com valor controlado, hierarquia: o olho sabe onde ir (rua, praça, porto) sem seta | Paleta de diorama saturada, HUD atlas, seta de rumo na bússola, casas por bioma legíveis de longe | De perto a hierarquia some: rua, casa e mata competem no mesmo valor; falta contraste de valor e oclusão de contato pra separar planos |

Regra de leitura da tabela: "já existe" não é "pronto" — é o ponto de
partida que você mede e melhora com número. "Falta" é onde a imersão
quebra hoje no olho do autor. Toda solução continua devendo custo nos
três níveis (Baixo Moto G52, Médio PC modesto, Alto Ryzen/3060 Ti) e
respeito ao bioma: alvo de selva aplicado em Suralis ou Centralis sem
tradução é erro de cânone, não capricho visual.

Entrega da missão central: **soluções executáveis pelo enxame Muse a
partir da sua branch `auditoria-claude`**, cada uma com números (custo por
nível de qualidade, ver harness abaixo), evidência `arquivo:linha`,
ordem de **impacto visual por custo** e critério de aceite que o autor
confere no olho no Moto G52 (cena, hora, nível, onde olhar). Protótipo
pequeno na sua branch vale mais que ensaio: se dá pra provar em 30 linhas
de shader, prove; se não dá, deixe o patch pronto pra aplicar.

### Problemas secundários (depois da missão central, sem roubar a janela)

Em ordem aproximada de dor — repriorizar com números é parte da auditoria:

1. **Povoamento em escala.** Cidades, portos, plantações, fábricas e
   florestas ainda são símbolo/esboço fora do recorte. Como povoar
   550.000 km² de forma crível (50M hab., ~91/km²) dentro do orçamento
   do Baixo — impostores, instancing, densidade por bioma/era, o que
   some e o que fica?
2. **Recorte 1:1 genérico.** Hoje só Kuralis. Generalizar pra outros
   sítios (portos, capital Talaroa Centralis, Tepuni, vale do Talavai…)
   sem duplicar código nem estourar memória/FPS: o que do centro autoral
   vira sistema?
3. **Jogo de verdade: missões, POI, HUD.** Há carga do Estado e objetivo
   no HUD; faltam pontos de interesse com descoberta/registro, missões
   simples orientadas a dados, contador de sítios, recompensa/progresso
   com sentido — sem virar checklist genérico e sem quebrar o tom
   Death Stranding da carga.
4. **Escala do Tempo completa.** Hoje há estágios nas casas; falta a
   barra arrastável por sítio/era (selvagem → assentamento → porto, obra
   em andamento, terreno assoreando/aterrando), do roteiro do Atlas à era
   pós-Tupã. É a mecânica-assinatura: como fatiar sem reescrever o mundo?
5. **Fatiamento do `main.js`.** ~4.840 linhas concentram qualidade, HUD,
   texturas, render, controles, avatar, som e boot. Há plano de divisão
   em `ORGANIZACAO.md` (proposta, não executado). Audite o plano: ordem
   de corte segura, contratos entre módulos, o que **não** vale fatiar.
6. **Vantapo e Vespera definidas em 26/12/2026.** `Vantapo` ancorada na
   ponta NE fora da foz do Talavai (`wx=298, wz=-436`, `alt=108 m`,
   `river=0`, `r=0` no ajuste de pouso) e `Vespera` na costa seca O-NO
   (`wx=-304, wz=-112`, `alt=30 m`, `river=0`; pouso desliza 4 km para
   `(-300.1, -113)`, `alt=89 m`). Resta apenas o recorte 1:1 próprio das
   duas cidades (item 7).
7. **Escala urbana.** O cânone pede centro orgânico, **bairros
   hexagonais**, radiais/anéis e indústria/porto em grade — terra por
   função. Hoje isso não está resolvido em geometria jogável nem em
   símbolo legível.
8. **Nome final definido: `Talaroa-explorer`** *(repositório/URL do Pages
   mantido em `talaroa-webgpu` para não quebrar links).*

---

## Guardrails e harness (vale pra toda proposta, sem exceção)

### Protocolo de trabalho com IA (6 hábitos SpaceX / Lauren Tan)

Obrigatório para qualquer IA que abrir e editar este repositório (ref.: vídeo `https://youtu.be/c5YA5LLZibQ` — *Davi Xavier | IA na Prática*, baseado no método de Lauren Tan):

1. **"Pronto" não significa provado.** Não declare tarefa concluída por resumo de texto. Traga evidência observável: saída de `npm --prefix source run build` e `npm --prefix source test`, logs sem erro de console/shader, FPS medido e capturas reais de tela (dia e noite quando mexer em visual/shader).
2. **Separe quem cria de quem revisa.** Toda mudança não trivial passa por uma revisão independente e adversarial (outra conversa, outro modelo ou subagente só-leitura focado em caçar bugs, `NaN`, riscos Adreno/WebGL2, regressões visuais e furos de teste) antes do aceite/push.
3. **Defina restrições rígidas — o que não pode mudar.** Antes de gerar código, liste o que permanece intacto: `source/src/heightmap_data.js`, `source/src/editor.js`, `atlas/`, o fallback procedural em `source/src/world.js` (`hash=0x1b57ccde`), os 3 níveis `QUAL` (`Baixo`/`Médio`/`Alto`), 0 asset externo e custo contido no Moto G52.
4. **Transforme todo erro em teste fixo.** Regra de texto sozinha sofre *drift*. Cada bug real encontrado (ex.: `smoothstep` GLSL invertido, rio morto acima de 18 m, cisalhamento temporal `* ehRio`, corte ternário rio–mar, `espumaL` brilhando à noite, `vertexAttribDivisor(3, 0)` esquecido) deve virar checagem automatizada em `source/test_*.mjs` — nunca só um aviso no prompt.
5. **Mire alto e rejeite remendo tímido.** Em vez de empurrar 10% sobre uma base quebrada, diagnostique a causa-raiz no código/dados reais (ex.: decodificar o PNG real `TALAROA_HM_B64` em vez de supor valores) e resolva a arquitetura de uma vez dentro dos guardrails.
6. **Decisão final humana em portas de mão única.** Arquitetura, cânone (posições finas, nomes, eras), aceite visual/FPS no Moto G52, deleções, gastos e publicação definitiva são sempre decididos pelo autor (Phylippus).

### Os três níveis de qualidade — sempre os três

Toda solução visual declara **orçamento e comportamento nos três
níveis**. Proposta só-Baixo desperdiça o Alto; proposta só-Alto quebra o
celular. As duas voltam sem leitura. Números atuais são os de
`QUAL` em `source/src/main.js:502-505` — confira no código, não confie
nesta tabela cegamente:

| | **Baixo** — Moto G52 (celular do autor) | **Médio** — PC modesto | **Alto** — Ryzen 7 5800X3D + 32 GB + RTX 3060 Ti |
|---|---|---|---|
| Grade do terreno `G` | 256 | 320 | 448 |
| Árvores (instâncias) | 12.000 | 30.000 | 75.000 |
| DPR | 1,25 | 1,5 | 2 |
| Pós/bloom `pos` | não | sim | sim |
| Nuvens / pássaros / pluma | 90 / 80 / 90 | 180 / 160 / 90 | 270 / 240 / 90 |
| Patch de terreno | 32, até 380 | 64, até 520 | 96, até 700 |
| LOD perto/longe/some | 420 / 1050 / 1950 | 520 / 1250 / 2150 | 650 / 1500 / 2350 |
| Casas-símbolo | 40 | 90 | 148 |
| Luz (feixe) / detalhe terreno | 0,5 (1 oitava) / 0,7 | 0,8 / 0,9 (+1 oitava) | 1,0 / 1,0 (+1 oitava) |
| Vento (água/animação) | 0,3 | 0,7 | 1,0 |

Regras dos três níveis:

- **Não degradar o Baixo**: baixar DPR, ralar árvore/casa, apagar feixe
  ou achatar cor pra "caber" já foi recusado como degradação. Ganho no
  Baixo é imagem idêntica ou melhor, provado por conta.
- **Não desperdiçar o Alto**: se a técnica escala (oitava extra, tile
  maior, densidade, pós), o Alto recebe a versão cheia; o Médio, o meio
  termo honesto. Branch uniforme por nível (`uQual`/`QUAL.luz`/
  `QUAL.terreno`) é o padrão da casa — siga-o.
- **Custo declarado por nível**: draw calls, vértices/triângulos por
  frame, custo de fragmento (taps, oitavas, pow), memória/textura e JS
  por frame — estimativa marcada como estimativa, medição marcada como
  medição. Sem número, sem proposta.

### Orçamento medido no Moto G52 (não é estimativa)

- FPS real do autor no Baixo: **26–41 FPS conforme a cena**. Mandlav
  caiu pra **26–28 FPS** após avatar+dia-noite+som (antes 33–41); a
  correção de frustum culling + indexação + ordem frente→fundo mira
  voltar a 33+ — **ainda sem prova final no aparelho**. Trate 26 FPS na
  pior cena como o piso real: sua proposta não pode presumir folga que
  não existe.
- Prova visual e de FPS é **o olho e o aparelho do autor**. Teste
  automatizado, screenshot de navegador embutido e estimativa sua não
  declaram versão pronta — declaram hipótese com critério de aceite.
- Harness de teste gráfico que você propor deve ser reproduzível:
  cena/vista fixa (teclas 1–8 e recorte de Kuralis), hora do dia, nível
  de qualidade, resolução/DPR, o que contar (draws, vértices, taps) e
  onde o autor olha. Se propor cena nova de medição, ela entra como
  vista/checkpoint, não como promessa.

### Restrições sagradas (violar = proposta descartada)

1. **Escala 550.000 km² é inegociável.** Nada de encolher a ilha pra
   caber no orçamento; a solução aprovada é símbolo no voo + recorte
   1:1 ao pousar, células vizinhas sem boundary.
2. **WebGL2 próprio, sem Three.js, sem WebGPU** (e sem engine/biblioteca
   3D nova). Zero asset externo em runtime: textura, som e mundo nascem
   de código. Só recurso grátis/sucata, open-source/local sempre que der.
3. **Heightmap/editor/relevo intocados:** `source/src/editor.js`,
   `source/src/heightmap_data.js`, `source/src/world.js` e o relevo são
   de outro enxame. Nem "melhoria óbvia" entra sem o autor. Se a sua
   solução só faz sentido mexendo aí, escreva a proposta — não mexa.
4. **`atlas/` intocado.** O Atlas é produto irmão publicado; o jogo não
   mexe nele, e reorganização nenhuma move `index.html` da raiz nem
   `atlas/` (Pages depende dos dois caminhos).
5. **Cânone é do autor, item a item.** Geografia, nomes, posições de
   cidades e números do país não se canonizam por commit de auditor.
   Proposta se marca como proposta, com o que falta o autor decidir.
6. **Bateria podada de testes:** 28 testes, <10 s, não reinflar. Teste
   novo só com bug real que o justifique; teste de string/forma não
   prova comportamento e não volta.
7. **Branch `auditoria-claude`, nunca a principal nem
   `turno-noite-20261222`.** Ideias, protótipos e `AUDITORIA.md` vão pra
   lá; o enxame Muse revisa, fatia e executa na branch viva com aval
   do autor.
8. **Plano B sem escrita:** se você não tiver acesso de escrita ao repo,
   entregue relatório completo + patches/diffs aplicáveis na mensagem —
   **nunca finja commit, branch ou teste que não rodou**. Diga
   explicitamente o que não pôde verificar.

### Histórico de defeitos já reprovados no olho do autor

Não reproponha sem número novo que mude o quadro. Detalhe e números de
cada item estão no `ORGANIZACAO.md`:

- **Água do mapa vazando no recorte** — o oceano global aparecia dentro
  do 1:1 seco de Kuralis. Corrigido com gates por contexto; recorte seco
  é comportamento aprovado, não bug.
- **Noite lavada + janela morta** — a tinta global dessincronizava céu,
  terreno e janelas. Corrigido sincronizando a tinta; noite/janelas
  atuais são o gabarito aprovado.
- **Árvore-losango do recorte** — a bipirâmide lia como losango flutuante
  no 1:1. Corrigida a leitura mantendo a geometria barata; bipirâmide
  intacta é decisão, não descuido — a escada de perto é proposta sua,
  com custo.
- **Dirigível preso / sem gôndola** — gôndola enterrada sob a água,
  âncoras no mar, joystick ignorado pousado e re-pouso instantâneo,
  leitura de "peixe verde". Corrigido: símbolo sobe, plataforma em terra
  firme nos 4 portos, gôndola-barco legível, joystick decola, pouso só
  com intenção, HUD diz o que apertar.
- **FPS 26–28 em Mandlav no Baixo** — 48 células desenhavam 10.249 de
  12.000 árvores (553 mil vértices/frame), 75% fora da tela retrato.
  Entrou frustum culling por esfera, cone/blob/casa indexados e ordem
  frente→fundo com céu por último: vértices de árvore na cena medida
  ~553 mil → ~52 mil/frame, imagem idêntica por contrato.
- **HUD fora da tela** — em paisagem a coluna de botões nascia fora da
  tela do G52; no retrato o objetivo virava coluna de ~6 linhas.
  Corrigido no CSS do template (ver correções óbvias abaixo).
- **Bateria de testes inchada** — 108 testes/~48 s podados pra 28/<10 s.

### Correções óbvias já feitas — não gaste sua janela com elas

Passada pré-auditoria de 23/12/2026, 11 commits até o topo `be21503`,
28 testes verdes (detalhe no fim do `ORGANIZACAO.md`). Se você achar
alguma destas "de novo", você leu código velho:

- ↑/↓ da câmera livre trocados — alinhados a Q sobe · E desce.
- HUD/controles cabem no G52 retrato e paisagem (CSS do template).
- Depósito da praça persiste a carga real (kg/nome salvam e restauram;
  fardo local não vira carga de porto; save corrompido é grampeado).
- Vista (tecla/ícone) desliga o avatar em vez de brigar com ele.
- Guardas de entrada: Ctrl/Meta/Alt e campo editável não disparam o
  jogo, segurar tecla não repete alternância, roda com `passive:false`,
  toque longo sem menu de contexto.
- Botões de verdade focáveis (`<button>`, foco visível, Enter/Espaço sem
  disparo duplo) e H oculta a interface inteira.
- Perf do Baixo sem alocação/DOM por frame (imagem idêntica).
- Frustum culling corrigido (linha × coluna do MVP) com teste do bug real.
- Troca manual de qualidade preserva câmera/hora/época no reload.
- Erro visível em placa legível + `webglcontextlost`/`restored` tratados.
- Dívidas documentais pagas: este README, `npm test`, mapa/contagens do
  `ORGANIZACAO.md` reconciliados com o código.

---

## Missão do auditor (formato de entrega)

Você é um auditor externo, não o dono do projeto. Seu trabalho é
enxergar o que o enxame de dentro não enxerga — e deixar isso executável.

1. **Analise o código** desta branch: `source/src/`, `template.html`,
   `build.mjs`, testes e o `ORGANIZACAO.md` inteiro. Rode build e
   testes. Meça antes de opinar: linhas, draw calls, vértices/frame,
   custo por sistema e por nível. Opinião sem número vale pouco aqui.
2. **Missão central primeiro** (visual Far Cry no recorte 1:1, acima),
   problemas secundários depois, na ordem de impacto visual por custo.
3. **Cada achado/proposta com:** problema, evidência `arquivo:linha`,
   solução executável pelo enxame, custo por nível (Baixo/Médio/Alto),
   o que quebra se der errado, ordem de impacto e como o autor verifica
   no Moto G52 (cena, hora, nível, onde olhar).
4. **Checkpoints commitados na `auditoria-claude`**, não um despejo só
   no fim: leitura/medição → missão central → secundários → relatório.
   Se a janela acabar no meio, o que já commitou continua aproveitável.
5. **Feche com `AUDITORIA.md`** na sua branch: o que descobriu, o que
   propôs em ordem de prioridade, o que tentou e descartou (e por quê),
   e **o que falta** — perguntas abertas pro autor e riscos que ninguém
   mediu ainda. Sem escrita, vale o plano B dos guardrails.

Critério de sucesso: o enxame Muse pega seu relatório e executa item a
item sem adivinhar nada — e o autor aprova ou recusa cada item olhando
um número e uma tela, não um adjetivo.

Boa auditoria. A ilha é grande, o celular é modesto e o orçamento é zero —
é exatamente aí que a engenharia fica interessante.
