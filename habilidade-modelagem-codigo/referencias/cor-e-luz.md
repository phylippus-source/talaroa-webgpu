# Cor e luz desenhadas

Vale para objeto estilizado em cena de fim de tarde.
Talaroa às 17h: luz dourada, sombra azulada, brilho leve.

## Princípios

- **Desenhado, não iluminado.** Cor plana com um passo firme
  para a sombra. Degradê realista suja o objeto estilizado.
- **Sombra tem cor.** Azul-violeta no pano branco, azul fundo
  no preto, rosado na pele, verde-azulado na folha.
  Sombra cinza parece sujeira.
- **Rosto é desenho.** Superfície quase plana, sempre limpa e
  clara. A luz não esculpe o rosto.
- **Olho carrega o personagem.** Grande, em camadas, mais escuro
  em cima, com brilhos que deslizam quando a vista move.
  Olho por shader, a partir de curvas, fica nítido de perto.
- **Linha de uma largura só**, em qualquer distância, escura mas
  tingida pela cor do que ela contorna.
- **Formas grandes e calmas.** Pouco detalhe, no lugar certo.
  Costura e dobra se desenham, não se modelam.
- **Nada flutua, nada atravessa.** Cabelo encosta na cabeça e
  no peito. Pano encosta no corpo. Canoa encosta na água.
- **Nunca totalmente parado**, quando houver movimento:
  respiração, piscar, pano e cabelo chegando atrasados.

## No motor2

- Sol e sombra do sol já existem e ficam.
- Cor do objeto entra como parâmetro nomeado, fora da geometria.
  Trocar estilo é trocar tabela de cor, não remodelar.
- Textura procedural pequena só para dobra, estampa e musgo.
  Script que gera a textura fica junto do módulo.
