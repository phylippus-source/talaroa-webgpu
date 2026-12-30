# Catálogo de construções de Talaroa — proposta para parametrização

> Estado: **[PROPOSTA]** para aprovação item a item. Não é cânone.
> Objetivo: poucos modelos-base por tipo, muitas variações por parâmetros
> (largura, altura, telhado, varanda, cor, material, aberturas), para modelar
> depois por código no método de `habilidade-modelagem-codigo/`.
> Escala sagrada 1:1. Tecnologia de massa 1968–1975, sem escassez doméstica.

## 1. Filosofia: comunismo talaroano + “Os Outros”

Referência: *Pluribus*, a série da escritora Carol Sturka. Os Outros são uma
consciência coletiva pacífica: recursos compartilhados, ninguém passa
necessidade, dormem juntos para economizar, não há guerra nem propriedade
disputada — mas ao custo da individualidade, que é o que Carol defende.

Talaroa pega a metade boa e recusa a metade ruim:

- **Comum de verdade:** terra, água, energia, escola, hospital, oficina,
  transporte e o estoque do bairro são de todos. Ninguém paga aluguel,
  ninguém é dono da lojinha, ninguém acumula casa vazia.
- **Indivíduo de verdade:** cada pessoa tem seu quarto com porta que fecha,
  sua cor na parede, seu pano na janela, seu nome na caixa de correio.
  Coletivo não é colmeia: é vizinhança.
- **Sem vitrine de riqueza:** nenhuma casa é maior para mostrar status.
  Diferença vem de uso (família grande, cadeira de rodas, trabalho em casa),
  nunca de dinheiro.
- **Reparo antes de troca:** toda construção nasce com oficina perto,
  peça padronizada e manual na parede. Zero obsolescência.
- **Beleza é direito comum:** telhado colorido, flor na janela e sombra boa
  não são luxo; são o padrão.

Tradução em arquitetura:

1. **Módulo igual, pele diferente.** Estrutura padronizada e barata;
   cor, pano, planta e placa são da pessoa.
2. **Privado pequeno, comum grande.** Quarto íntimo e seco; cozinha,
   lavanderia, salão, horta e oficina compartilhados e generosos.
3. **Térreo vivo.** Nada de muro alto: varanda, banco, sombra e porta
   aberta para a rua/praça. Segurança vem de gente presente.
4. **Sem cerca de propriedade.** Divisa é planta, caminho e costume.
5. **Serviço no centro.** Escola, posto de saúde, lojinha comum e oficina
   ficam no meio do bairro, a pé, nunca na borda esquecida.

## 2. Materiais abundantes (Atlas) e uso

Do Atlas/repo, já estabelecidos:

| Material | De onde vem | Uso na construção |
|---|---|---|
| Basalto de ponto quente | platô de Mavakura, arco externo | fundação, muro baixo, piso, pedra de rua, contenção |
| Alumínio primário | eletrointensivo (hidro/geotermia) | telha leve, esquadria, calha, painel |
| Aço / aço elétrico | eletrointensivo, ferroliga | estrutura de galpão, trilho, ponte, guindaste |
| Cobre | refinado local | fiação, encanamento nobre, para-raios |
| Vidro / sílica | químico de base, fibra óptica | janela grande, claraboia, estufa |
| Madeira | mata e manejo (celeiro comum antigo) | estrutura leve, varanda, píer, canoa |
| Biomassa/biometano | 35 TWh do mix | cozinhar, aquecer água, forno comum |
| Concreto | nave do Tupã, barragens | só onde precisa: porto, hospital, fábrica |
| Sal, peixe, semente | comércio interno histórico | lojinha comum, celeiro, mercado |

Propostos, a confirmar no cânone **[PROPOSTA]**:

| Material | Uso |
|---|---|
| Palha/fibra de palmeira | telhado rural, sombra, esteira |
| Bambu/taquara gigante | andaime, divisória, cerca viva |
| Argila/laterita | tijolo cozido local, telha cerâmica |
| Cal de concha/coral morto | caiação branca que reflete o sol |
| Tinta mineral colorida | pele da casa: óxido vermelho, amarelo, azul, verde |

Regra de material: **perto vence longe**. Casa rural usa o que há num raio
de carroça; cidade usa painel padronizado de fábrica comum; porto usa
concreto e aço porque o mar cobra.

## 3. Referências visuais comuns pesquisadas

Padrões que se repetem em arquitetura tropical coletiva e que combinam
com Talaroa (referência de forma, não cópia):

- Casa sobre palafitas com varanda larga e telhado que sobra muito
  (Sudeste Asiático, Papua, Amazônia): sombra, chuva longe da parede,
  térreo livre para viver.
- Aldeia em volta de pátio comum, escola e casa comunal no centro
  (aldeias Tay, Vietnã): o comum no meio, casas em cachos pequenos.
- Escola elevada com espaço livre embaixo e painéis leves de bambu/fibra
  (Tailândia): embaixo vira pátio coberto.
- Posto de saúde e escola de madeira sobre pilotis com rampa e varanda
  (Papua-Nova Guiné): mesmo módulo serve para tudo.
- Bairro operário com pátio interno, lavanderia e salão comuns
  (habitação coletiva do século XX): privado pequeno, comum grande.

## 4. Modelos-base por tipo

Parâmetros comuns a todos: `largura, profundidade, andares, alturaPilotis,
tipoTelhado, corParede, corTelhado, varanda (0–3 lados), aberturas,
materialParede, panoJanela, placa`.

### 4.1 Habitação

**H1 — Casa-varanda (rural e vila)**
Pilotis de 0,8–1,5 m, um andar, telhado de duas águas bem inclinado com
beiral de 1,2 m, varanda na frente, 2–4 quartos, cozinha comum do cacho
ou fogão próprio pequeno. Parede de madeira ou tijolo caiado.
Variações: cor, telha (palha/cerâmica/alumínio), varanda em L, anexo.

**H2 — Casa-pátio (urbana baixa)**
2–3 andares em volta de pátio com árvore, lavanderia e salão comuns no
térreo, quartos com porta própria nos andares, galeria aberta olhando
para o pátio. Sem elevador até 3 andares; rampa quando houver idoso.
Variações: tamanho do pátio, cor por ala, panos, horta no terraço.

**H3 — Bloco-favo (urbana densa, Kuralis)**
4–6 andares, células iguais ligadas por galerias, térreo com lojinha,
oficina e creche, telhado comum com horta e caixa d'água. Fachada viva:
cada célula pinta sua sacada. Nada de torre isolada em estacionamento.
Variações: altura, cor das sacadas, telhado, térreo.

**H4 — Casa do porto (portuária)**
Térreo alto de pedra/concreto para rede, barco e carga; moradia em cima,
varanda olhando o cais, guincho manual na fachada. Aguenta maré e sal.
Variações: altura do térreo, guincho, cor, anexo de defumação.

### 4.2 Escola

**E1 — Escola-pátio:** salas em U em volta de pátio com árvore, refeitório
comum, biblioteca aberta, horta escolar. 1–2 andares, galeria coberta.
**E2 — Escola elevada rural:** módulo sobre pilotis, embaixo pátio coberto
para chuva e festa, 2–6 salas, casa do professor anexa (H1).
Variações: nº de salas, cor, telhado, quadra.

### 4.3 Hospital / saúde

**S1 — Posto de bairro:** varanda de espera com banco e sombra, 3–6 salas,
farmácia comum, ambulância/bicicleta de carga. Mesmo módulo da escola.
**S2 — Hospital de cidade:** blocos baixos ligados por galerias em volta de
jardins (nunca torre), emergência com marquise, maternidade com varanda,
oficina de prótese e reparo dentro. Concreto caiado, vidro grande.
Variações: nº de blocos, jardins, cor das alas.

### 4.4 Fábrica

**F1 — Fábrica-nave:** nave única de aço com telhado em dente de serra
(luz do sul sem sol direto), paredes de tijolo caiado, chaminé só quando
o processo pede. Refeitório, creche e vestiário colados, não escondidos.
**F2 — Fábrica de porto:** nave + silo + ponte rolante + ramal de ferrovia
curta porto–mina, como manda o costume antigo.
Variações: comprimento da nave, dentes do telhado, silo, cor da faixa.

### 4.5 Galpão / celeiro comum

**G1 — Celeiro comum:** o celeiro da confederação antiga, versão atual:
pilotis, telhado grande, plataforma de carga, placa com o estoque do
bairro pintada na parede. Guarda semente, ferramenta e comida.
**G2 — Galpão de bairro:** estrutura leve de madeira/aço, porta larga,
prateleira comum, bicicleta e carrinho de mão da comunidade.
Variações: tamanho, plataforma, cor, placa.

### 4.6 Oficina

**O1 — Oficina de reparo:** balcão aberto para a rua, bancada visível,
quadro de ferramentas na parede, telhado que vira sombra para quem espera.
Repara tudo: bicicleta, rádio, panela, motor.
**O2 — Oficina do porto/ferrovia:** nave menor com vala, guincho e torno,
colada no galpão. Variações: balcão, placa, cor, anexo.

### 4.7 Lojinha comum

**L1 — Lojinha da esquina:** térreo de H2/H3 ou módulo próprio, toldo de
pano colorido, balcão, prateleira à vista, quadro de preços = quadro de
estoque (não há lucro; há lista do que chegou). Sal, semente, pano, peixe.
**L2 — Mercado coberto:** telhado grande sobre pilotis, bancas iguais,
sem dono de banca: quem produz traz, quem precisa leva, o quadro anota.
Variações: toldo, cor, nº de bancas.

## 5. Por zona

| Zona | Habitação | Serviços | Material dominante |
|---|---|---|---|
| Urbana (Kuralis, Centralis) | H2, H3 | E1, S1/S2, L1/L2, O1, G2 | tijolo caiado, alumínio, vidro |
| Portuária (Mandlav, Vantapo, Suralis, Vespera) | H4, H2 | F2, O2, G1, L2, S1 | pedra, concreto, aço, madeira tratada |
| Rural / vila | H1 em cachos | E2, S1, G1, L1, O1 | madeira, palha, argila, cal |

## 6. Ordem sugerida de parametrização

1. **H1 casa-varanda** — é a cara de Kuralis e testa pilotis+varanda+telhado.
   ✅ Modelada no motor2 (aprovada pelo autor em 30/12/2026): pilotis de
   basalto, varanda com banco/escada, duas águas com beiral de 1,2 m
   cobrindo a varanda, pano e placa da pessoa; variações varanda em L e
   anexo de fogão. Tabela `H1`/`H1_CORES` em `motor2/main.js`.
2. **L1 lojinha + O1 oficina** — térreo vivo da praça.
3. **E1/S1 módulo-pátio** — mesmo esqueleto, duas peles.
4. **H2/H3** — densidade urbana.
5. **G1 celeiro, F1 nave, H4 casa do porto** — porto e trabalho.

Cada modelo entra com: tabela de medidas nomeadas, foto automática nas
vistas do motor2, sobreposição com referência, um parâmetro mudado por vez.
