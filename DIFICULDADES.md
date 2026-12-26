# Dificuldades recorrentes — Talaroa-explorer

Reescrito em 26/12/2026 (topo de referência `a399f20`). Primeiro o que vale
hoje; o histórico vem no fim, marcado, sem apagar nada.

## Estado atual

- Ilha temporária em forma de folha, 0,908 km², mar em volta, rio central,
  só Kuralis em favo hexagonal, sem zepelim.
- Motor novo em `motor2/`: three.js 0.188.0 `WebGPURenderer` com fallback
  WebGL2, AgX, assets CC0 do Poly Haven carregados em runtime.
- Alvo: PC com RTX 3060 Ti. Moto G52 fora. HUD e comandos antigos restaurados.
- Atlas, cânone e país de 550.000 km² intactos (`?ilha=grande`).

## Dificuldades abertas

1. **Navegador embutido do Kura (Muse) travou** carregando o `motor2` e foi
   fechado pelo autor. Não usar para este motor. (relato)
2. **Smoke antigo sem ambiente:** faltam playwright e Chrome no Kura em várias
   entregas; `source/smoke_talaroa.mjs` não rodou lá. Ele é do motor antigo.
3. **Headless via enxame** sem resultado após cerca de 14 minutos. (relato)
4. **Verde não é visual.** `test_motor2.mjs` só procura texto no código. Print
   do autor no PC é a aprovação. Quem cria não revisa; cada erro vira teste.
5. **Assets em runtime:** o glTF do Poly Haven referencia texturas irmãs e
   pode falhar remoto. Toda captura precisa listar requisições que falharam.
6. **Palmeira CC0** não encontrada no Poly Haven nem no ambientCG. Megascans/Fab
   ficam fora (licença em repositório público).
7. **WebGPU varia** por aparelho e navegador; o fallback WebGL2 tem de ser
   testado à parte.
8. **Captura não é determinística:** só existe `?hora=`. Faltam `?vista=`,
   `?webgl=1` e um sinal de "cena pronta". Exigem código: aguardam aprovação.
9. **Tokens:** em 23/12 uma sessão gastou tudo depurando harness. Uma
   tentativa, com tempo limite; falhou, reporta e para.

### Achados da captura de 26/12 (GPU simulada, WebGL2 forçado, sem Poly Haven)

- A rota funciona: primeira foto em cerca de 33 s, 1 a 2 FPS (não vale como FPS).
- Em 1280x720 o painel do HUD cobre o topo do minimapa.
- Área preta à direita na entrada: causa não verificada (assets ausentes).

## Como testar

| Opção | Gráfico | Custo | Preparo | Prova | Não prova |
|---|---|---|---|---|---|
| Print no PC do autor | GPU real; WebGPU se o navegador tiver | zero | nenhum | beleza, FPS | não é automático |
| Script Playwright rodado pelo autor, janela visível | GPU real | zero | instalar Node e playwright no PC | fotos repetíveis, FPS | outros aparelhos; não testado |
| GitHub Actions, runner padrão | WebGL2 por software | grátis em repo público | 1 workflow + 1 script | carga, erros, assets, HUD, geometria | beleza, FPS, WebGPU |
| Playwright local (Kura ou Claude) | WebGL2 por software | zero | playwright + Chrome | idem; no Claude, sem assets | idem |
| Google Colab com T4 | GPU de servidor | camada grátis; limites não verificados | notebook + driver/flags | render em GPU | a 3060 Ti |
| GitHub runner com GPU T4 | GPU de servidor | US$ 0,052/min | exige plano Team/Enterprise | render em GPU | a 3060 Ti |
| RunPod ou similar | GPU de servidor | por segundo; preço de pod pequeno não verificado | conta e crédito | render em GPU | a 3060 Ti |
| Browserbase / Browserless | GPU não verificada (Browserless: só Enterprise ou licença própria) | camada grátis, depois pago | conta e chave | navegação remota | GPU real no plano barato |
| Playwright MCP | o da máquina onde roda | zero | `npx @playwright/mcp@latest` | só controla o navegador | não traz GPU |

Cuidados:

- WebGPU headless no Linux pode renderizar e sair **preto** na captura
  (documentado pela ferramenta agent-browser). Capturar em WebGL2 ou com janela.
- WebGL2 forçado sem mexer no jogo: o script esconde `navigator.gpu` antes da
  página carregar (verificado em 26/12). Com código: `forceWebGL: true`.
- Chrome sem GPU: `--use-angle=swiftshader --enable-unsafe-swiftshader
  --ignore-gpu-blocklist`.
- Runner próprio no PC do autor ligado a repositório público é risco de
  segurança; não recomendado.

### Rota principal (Kura, Linux): GitHub Actions

1. Criar workflow de disparo manual, `ubuntu-latest`, `timeout-minutes: 10`.
2. `npm i playwright` e `npx playwright install --with-deps chromium`.
3. Abrir o link publicado `?v=<commit>`, 1920x1080, WebGL2 forçado, `?hora=14`
   e `?hora=22`; teclas `1` e `0` para as vistas; espera fixa.
4. Salvar PNGs e um `log.txt` (erros, requisições falhas, se é WebGL2) como artefato.
5. Kura dispara e baixa com `gh`; autor ou Claude revisa as fotos.
6. Falhou: copiar o erro e parar. Sem segunda rodada sem aprovação.

Não verificado: se o conector do Kura pode criar arquivo de workflow.

### Rota reserva (Claude): captura local

1. Clonar o branch; servir a pasta por HTTP local.
2. `npm pack three@0.188.0` e entregar esses arquivos no lugar do CDN.
3. Chrome sem GPU, WebGL2 forçado, limite de 200 s, uma tentativa.
4. Fotos + log. O Poly Haven é bloqueado nesse ambiente: não prova assets.

### Aprovação final

Print do autor no PC. As duas rotas só pegam quebra.

---

# Histórico

### O padrão por trás de quase tudo [AINDA VALE]

Três tensões que nunca se resolvem de uma vez, só se equilibram:

1. **Escala real × leitura na tela.** Ilha de 550.000 km², casa de 8 m,
   serra de 1 km: em 1:1 honesto, casa e serra somem no mapa. Inflar
   pra ler quebra a escala que o autor considera sagrada.
2. **Névoa × silhueta.** Névoa forte dá clima Far Cry e apaga o fundo;
   névoa fraca mostra a serra e mata a atmosfera. Cada ajuste num
   sentido gera o defeito oposto na sessão seguinte.
3. **Teste verde × olho do autor.** Build e bateria de testes verdes
   nunca provaram visual. Várias entregas "prontas" só existiam no
   relatório; o print do autor no Moto G52/PC é a aprovação real.

### Vai-e-vem registrados (tirar → colocar, colocar → tirar) [MOTOR ANTIGO]

#### Escala das casas e árvores no mapa geral [MOTOR ANTIGO; escala 1:1 ainda vale]
- Casas do mapa geral chegaram a ~6,6 km de largura e árvores a
  ~3,6 km de altura: impostor que inflava objeto pra leitura de longe.
- Autor: "casas estão muito imensas no mapa geral, deixe-as tamanho
  real, mapa todo tamanho 1:1".
- Hoje: casa 7–9 m, árvore 6–38 m, impostor apagado, draw cortado
  além de 6 km. Cidade vira ponto no terreno; quem marca é o minimapa.
- Exceções ainda abertas: dirigível (escala 0,16 do Zeppelin NT) e
  deck do porto seguem símbolo pilotável, decisão do autor pendente.

#### Exagero vertical do relevo: 12× aprovado → desfeito [MOTOR ANTIGO; relevo 1:1 ainda vale]
- D4: autor decidiu "exagero 12× fica" pra relevo ler no mapa
  grandão (serra de 1 km em mapa de 550 km é ~1 px no celular).
- Depois, vendo a serra atrás de Kuralis íngreme e branca, perguntou
  por que 12× e mandou: "desfaz o relevo 12x do meu d4".
- Hoje: altura real 1:1 em todo o mapa (Monte Kura 4,6 km, não 55).
  Preço aceito: de longe a ilha fica quase plana; relevo marca por
  cor/sombra, não por silhueta.
- Efeito colateral do desfazimento: uma atribuição de coordenada
  caiu dentro de um comentário e a malha colapsou numa linha reta
  clara atravessando a ilha. Corrigido com teste travando a atribuição.

#### Névoa: o pêndulo mais longo [MOTOR ANTIGO; a lição ainda vale]
Sequência real de tentativas, cada uma corrigindo a anterior:
1. Névoa do fundo 0,78–0,93: serra desenhada mas pintada da cor do
   céu — autor: "não mudou nada, a serra não apareceu no horizonte".
2. Névoa 0,35–0,72 + exagero do fundo 1,6×→2,6× + escurecer 15%:
   serra apareceu, mas branca e íngreme ("é neve? é reflexo?").
3. Cor azul-verde escura com teto por canal, névoa 0,18–0,55,
   exagero 2,6×→1,35×: encosta legível, sem branco.
4. Fundo desenhado depois do chão local pintava por cima da rua
   (rampa turquesa, "cortes muito drásticos nas inclinações"):
   fundo passou a desenhar antes, altitude suavizada, verde > azul.
5. Horizonte "brando": névoa branca + céu claro convergindo.
   Horizonte azul fundo, névoa azul-verde, gradiente mais forte.
6. Print 07:47: céu bonito, faixa verde sólida gigante, horizonte
   branco estourado, só então a terra. Causa: três sistemas com
   cores que não casavam. Correção: névoa do fundo mirando a mesma
   cor de horizonte do céu, derretendo longe (0,88), serra média
   ainda legível (~0,55 a 9 km), teto no branco rumo ao sol.
- Lição: névoa não é um número, é uma curva com alvo de cor. Mexer
  só na força troca um defeito pelo oposto.

#### Serra branca → azul-verde [MOTOR ANTIGO]
- Branco vinha de névoa clara + cor de neve/rocha do heightmap
  vazando num bioma úmido sem neve. Teto por canal resolveu; não
  voltar a clarear o fundo sem checar o bioma.

### Problemas recorrentes que não são vai-e-vem [MOTOR ANTIGO]

#### Minimapa apagado [MOTOR ANTIGO]
- Base usava cor pré-grade feita pro ACES do 3D: no canvas 2D mar e
  terra tinham a mesma luminância, rio de 1 px sumia. Dados certos,
  pintura ilegível.
- Correção: paleta cartográfica própria (mar por profundidade, costa
  com borda, hipsometria, sombra de relevo, curva de nível, rio
  dilatado), campo entrável de cada cidade, zoom +/−, POIs
  (porto/praça/armazém), fronteiras sólidas (construída) × tracejadas
  (reservada) no minimapa, mapa grande e vista geral 3D.
- Verdade que o desenho precisa continuar dizendo: só Kuralis tem
  recorte 1:1 construído; as outras cidades mostram campo reservado.

#### Câmera [MOTOR ANTIGO; lição do teste morto vale]
- Morro tapando o dirigível; câmera apontando pro chão; setas
  girando em círculo; dedo parado não travando o seguir; teste de
  câmera morto depois de `process.exit` (verde falso).
- Roll vazando: arrastar só na horizontal inclinava o horizonte,
  porque o céu lia a base da câmera do mapa e o chão a do recorte.
- `?hora=` ignorado: entrada/foto sobrescreviam a hora da URL depois
  da leitura. Quebrava o método da foto alvo reproduzível.

#### Noite e flicker [MOTOR ANTIGO]
- Janela acesa de poucos pixels sem halo: pontinho, não cidade.
  Noite precisou escurecer o ambiente e dar brilho à janela, não
  adicionar janela.
- Flicker ao girar: borda dura da janela cintilando por aliasing
  sub-pixel, pior no Baixo sem MSAA. Borda suavizada por `fwidth`.
- FPS do navegador embutido (5–11 no Baixo olhando pras casas) faz
  qualquer giro parecer tremulação; não confundir com flicker de
  shader, e não usar esse FPS como prova do Moto G52.

#### Processo [PARCIAL: G52 e "proibido rodar" foram superados]
- Visual anunciado pronto sem screenshot: defeito que o autor
  apontou mais de uma vez. Regra atual: screenshot/controles antes
  quando possível, nomear o não verificado, link versionado visível,
  olho dele no G52 aprova.
- Auditor externo executando harness queima token sem entregar
  (Claude Free, 23/12). Auditoria é leitura estática, checkpoints
  um por mensagem, proibido rodar/simular.
- Guardrails que já salvaram o projeto: não alterar
  `heightmap_data.js`, `editor.js`, `atlas/` nem o fallback
  procedural do `world.js` (hash `0x1b57ccde`); três qualidades
  Baixo (G52) / Médio / Alto (Ryzen 5800X3D + 32 GB + 3060 Ti);
  Far Cry 4 é referência só de visual, nunca de mecânica.

### Como usar este arquivo [AINDA VALE]

Antes de propor "aumentar/tirar névoa", "inflar pra ler" ou
"exagerar relevo", reler a seção correspondente e dizer em que
ponto do pêndulo estamos. Decisão revertida pelo autor não é erro
dele nem nosso: é o equilíbrio sendo procurado com o olho na tela.
Registrar aqui cada novo vai-e-vem com data e motivo.

#### Ilha encolhida temporariamente (26/12/2026) [ESTADO ATUAL; G52 superado]

- Autor mandou encolher o jogo p/ menor que a Ilha de Paquetá/RJ
  (~1,7 km²), só mar cercando, folha com rio central/vasos, única
  cidade Kuralis — temporário, depois volta aos 500.000 km².
- Registros do atlas e cânone intactos: `generateWorld`/heightmap/
  `atlas/` não mudaram (hash `0x1b57ccde` idem). A folha mora no
  recorte 1:1 de Kuralis; padrão atual = pequena.
- Refação (26/12/2026, crítica do autor: pesada, sem rio/relevo
  legíveis, grade ortogonal): favo hexagonal R=38 (layout, shader,
  minimapa e sub-bosque), rio analítico + fita de água em −0,9 m,
  vasos chegando ao principal, morros gaussianos 18–25 m com
  hillshade, boot leve sem `generateWorld`/mesh/árvores do mapa,
  teto de 2,07 Mpx, gates de sombra/partículas/fragmento e fundo do
  recorte corrigido (push estava em comentário). Visual aguarda o
  olho do autor no PC/G52 — não declarado pronto.
- Caminho de volta: `?ilha=grande` no mesmo link, sem rebuild.
  Reverter definitivo = trocar o padrão em `modoIlhaDaUrl`
  (world.js), rebuild, testes verdes, olho do autor no G52.

#### Limpeza Uncle Bob (26/12/2026) [ESTADO ATUAL]

- Autor mandou refazer as 8 vistas, remover o código do
  zepelim/dirigível e limpar o código inteiro. Vistas da folha
  ganharam enquadramentos próprios (antes 7 teclas caíam na mesma
  praça e o botão aceso mentia); país grande mantém as 8 dele.
- Zepelim removido: física, malha, som de motor/hélice, câmera de
  voo e carga interportos. Avatar é só a pé em Kuralis com o fardo
  de fibra; cidades-porta seguem no minimapa/fronteiras do país.
  Save antigo de carga interportos não vira fardo.
- Limpeza: funções mortas apagadas, malha genérica renomeada
  (`criarMalha`/`desenharMalha`), testes do dirigível trocados por
  teste do passo a pé. `?ilha=grande`, atlas e guardrails intactos.
  Visual aguarda o olho do autor — não declarado pronto.
