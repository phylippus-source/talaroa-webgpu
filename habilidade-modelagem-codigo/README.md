# Habilidade: modelagem com código

Pasta separada de método. Não é código do jogo e não muda o motor2.
Serve para criar objetos, plantas, pedras, canoas, casas e personagens
de Talaroa só com código, no three.js que já usamos.

## Origem e licença

Método inspirado no projeto público **anime-pilot**, de Andrew Dizenzo:
https://github.com/andrewtdiz/anime-pilot

- O código e a skill daquele repo são MIT.
- As imagens de referência em `prompt/` **não** são MIT.
- Aqui não copiamos personagem, imagens, nomes nem medidas dele.
- Copiamos só a ideia do método, reescrita para Talaroa.

## O método em uma linha

Medir a referência. Escrever as medidas em tabela de números.
Calcular cada parte a partir da tabela. Fotografar sem janela.
Pôr a foto sobre a referência. Mudar o número errado. Repetir.

Julgar de olho ("parece perto") falha. Sobrepor foto e referência, não.

## Regras de trabalho

1. Cada número tem nome e fonte. Exemplo: `larguraMeiaCanoa = 0.35`
   com comentário de onde veio a medida.
2. Mudar uma coisa por rodada. Olhar antes e depois na mesma folha.
3. Não sabe o valor? Renderizar cinco valores lado a lado e escolher.
4. Comparar linhas e números. Depois pedir olho de quem não fez.
5. Guardar a última versão aceita até a nova ser melhor.
6. Começar com versão simples de cada parte. Substituir uma a uma.
   Parte faltando é tudo que o olho vê.
7. Escala 1:1 sempre. Medida em metros, como no resto de Talaroa.
8. Assets só livres (CC0). Sem Megascans/Fab em repo público.

## Ordem de construção

Cada passo sai do anterior. Mudança no fim é barata. No começo, não.

1. **Referência.** Frente, lado e trás planos, ou foto com medida conhecida.
   Não começar de uma imagem bonita em perspectiva.
2. **Foto automática.** Um comando que constrói, fotografa vistas fixas
   e compara, em menos de um minuto. Fazer antes do modelo.
   No motor2 já temos smoke e workflow de fotos: reusar.
3. **Esqueleto ou eixo.** Juntas, tronco, quilha, cumeeira: a estrutura.
4. **Corpo base como sólido único.** Roupa, telhado e casca saem dele.
5. **Cor e luz cedo.** Forma só se julga no visual final: 17h, luz dourada,
   sombra azulada, como no motor2.
6. **Detalhe que decide.** Rosto no personagem, copa na palmeira,
   proa na canoa. Aceitar antes do resto.
7. **Partes menores.** Folhas, flores, panos, cordas, remos.
8. **Sombra de contato e emendas.** Onde uma parte encosta na outra.
9. **Movimento, se houver.** Marcha, balanço, mola de pano e cabelo.
10. **Cena real.** Luz, câmera e vizinhos do motor2.

## Onde aplicar primeiro em Talaroa

- Palmeiras inclinadas da orla, por código.
- Pedras com musgo da costa e do rio.
- Canoas ancoradas e píer de madeira.
- Flores em manchas: vermelhas, amarelas, roxas.
- Telhados e panos coloridos do favo de Kuralis.
- Avatar e moradores, quando houver desenho de referência aprovado.

## Guardrails do repo

- Não alterar `source/src/heightmap_data.js`, `source/src/editor.js`,
  `atlas/` nem o fallback procedural de `source/src/world.js`.
- Antes de mexer em névoa, escala ou relevo: ler `DIFICULDADES.md`.
- Beleza e FPS não se prometem. O print no PC do Phylippus decide.

## Arquivos desta pasta

- `referencias/iteracao.md` — medir, fotografar, sobrepor, corrigir.
- `referencias/formas.md` — sólidos por fatias, cascas, tabelas de medidas.
- `referencias/cor-e-luz.md` — cor desenhada, sombra com cor, contorno.
- `referencias/checklist.md` — o que olhar antes de dizer "pronto".
