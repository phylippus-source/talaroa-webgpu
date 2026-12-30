# Iteração: medir, fotografar, sobrepor, corrigir

## Referência boa

- Frente, lado e trás planos do objeto inteiro.
- Uma medida conhecida na imagem: altura da porta, comprimento da canoa,
  altura da pessoa. Sem medida, tabela vira chute.
- Foto de perspectiva bonita serve para clima, não para medida.

## Tabela de medidas

Cada linha é uma fatia do objeto:

| altura (m) | meia-largura (m) | meia-profundidade (m) | fonte |
|---|---|---|---|
| 0.00 | 0.10 | 0.30 | desenho, vista de lado |
| 0.40 | 0.35 | 0.55 | desenho, vista de frente |

O código passa uma superfície pelas fatias e fecha o sólido.
Mudar a forma é mudar um número da tabela.

## Foto automática

- Um comando constrói o objeto e fotografa vistas fixas:
  frente, lado, trás, três-quartos, cima.
- Mesma câmera, mesma luz, mesmo fundo em toda rodada.
- No motor2: reusar smoke headless e workflow de fotos.
  Foto prova quebra e forma. Não prova beleza nem FPS.

## Sobrepor

1. Pôr a foto sobre a referência, com transparência.
2. Alinhar pela medida conhecida.
3. Marcar onde a linha foge: mais largo, mais baixo, torto.
4. Achar o número da tabela que manda naquele ponto.
5. Mudar só esse número. Fotografar de novo.

## Rodada boa

- Uma mudança por rodada.
- Antes e depois na mesma folha de contato.
- Valor duvidoso: cinco versões lado a lado, escolher uma.
- Versão aceita fica guardada até a nova ganhar dela.
