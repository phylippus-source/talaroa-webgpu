# Formas por código

## Sólido por fatias

Corpo, tronco, pedra e casco de canoa são o mesmo problema:
uma pilha de fatias com largura e profundidade por altura.
O código interpola entre fatias e arredonda os encontros.

- Fatia redonda: pedra, tronco, poste.
- Fatia achatada: casco, telha, folha grande.
- Eixo torto: palmeira inclinada, proa levantada. Cada fatia
  tem centro próprio; inclinar é mover o centro com a altura.

## Casca sobre o corpo

Roupa, telhado, pano e casca de árvore são folha sobre sólido:

1. Medir seções da folha em volta do corpo base.
2. A borda é uma tabela: posição ao longo da borda × altura.
   Subir a borda é subir um número, e o resto acompanha.
3. Folha encosta no corpo. Nada flutua, nada atravessa.

## Partes repetidas

Folha de palmeira, flor, tábua do píer, telha:

- Um módulo calcula uma peça a partir de poucos números:
  comprimento, largura, curva, cor.
- A cena repete a peça com variação medida: ângulo, tamanho,
  cor dentro de uma faixa nomeada.
- Variação sem nome vira bagunça. Faixa tem nome e fonte.

## Módulos por parte

Um arquivo por parte, como no método original:
`palmeira.ts`, `canoa.ts`, `pedra.ts`, `telhado.ts`.
Cada módulo expõe sua tabela de medidas no topo.
Quem lê acha o número sem caçar no código inteiro.

## Peso

- Triângulo é custo. Peça repetida usa instância no three.js.
- Detalhe longe vira cor e sombra, não geometria.
- Contorno desenhado dobra triângulo: só onde o olho pede.
