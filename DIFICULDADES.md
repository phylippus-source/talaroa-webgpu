# Dificuldades recorrentes — Talaroa-explorer

Registro honesto, pedido pelo autor em 26/12/2026: os problemas que voltam,
principalmente o que ele pede pra tirar e depois colocar (ou vice-versa),
e o que já foi tentado. Serve pra próxima sessão — humana ou IA — não
repetir o ciclo sem saber que ele existe.

## O padrão por trás de quase tudo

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

## Vai-e-vem registrados (tirar → colocar, colocar → tirar)

### Escala das casas e árvores no mapa geral
- Casas do mapa geral chegaram a ~6,6 km de largura e árvores a
  ~3,6 km de altura: impostor que inflava objeto pra leitura de longe.
- Autor: "casas estão muito imensas no mapa geral, deixe-as tamanho
  real, mapa todo tamanho 1:1".
- Hoje: casa 7–9 m, árvore 6–38 m, impostor apagado, draw cortado
  além de 6 km. Cidade vira ponto no terreno; quem marca é o minimapa.
- Exceções ainda abertas: dirigível (escala 0,16 do Zeppelin NT) e
  deck do porto seguem símbolo pilotável, decisão do autor pendente.

### Exagero vertical do relevo: 12× aprovado → desfeito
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

### Névoa: o pêndulo mais longo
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

### Serra branca → azul-verde
- Branco vinha de névoa clara + cor de neve/rocha do heightmap
  vazando num bioma úmido sem neve. Teto por canal resolveu; não
  voltar a clarear o fundo sem checar o bioma.

## Problemas recorrentes que não são vai-e-vem

### Minimapa apagado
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

### Câmera
- Morro tapando o dirigível; câmera apontando pro chão; setas
  girando em círculo; dedo parado não travando o seguir; teste de
  câmera morto depois de `process.exit` (verde falso).
- Roll vazando: arrastar só na horizontal inclinava o horizonte,
  porque o céu lia a base da câmera do mapa e o chão a do recorte.
- `?hora=` ignorado: entrada/foto sobrescreviam a hora da URL depois
  da leitura. Quebrava o método da foto alvo reproduzível.

### Noite e flicker
- Janela acesa de poucos pixels sem halo: pontinho, não cidade.
  Noite precisou escurecer o ambiente e dar brilho à janela, não
  adicionar janela.
- Flicker ao girar: borda dura da janela cintilando por aliasing
  sub-pixel, pior no Baixo sem MSAA. Borda suavizada por `fwidth`.
- FPS do navegador embutido (5–11 no Baixo olhando pras casas) faz
  qualquer giro parecer tremulação; não confundir com flicker de
  shader, e não usar esse FPS como prova do Moto G52.

### Processo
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

## Como usar este arquivo

Antes de propor "aumentar/tirar névoa", "inflar pra ler" ou
"exagerar relevo", reler a seção correspondente e dizer em que
ponto do pêndulo estamos. Decisão revertida pelo autor não é erro
dele nem nosso: é o equilíbrio sendo procurado com o olho na tela.
Registrar aqui cada novo vai-e-vem com data e motivo.

### Ilha encolhida temporariamente (26/12/2026)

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

### Limpeza Uncle Bob (26/12/2026)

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
