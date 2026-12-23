# Talaroa — jogo de exploração 3D

Exploração da Grande Ilha de Talaroa (550.000 km², escala sagrada) no
navegador: motor próprio **WebGL2, sem Three.js**, zero asset externo —
textura, som e mundo nascem de código. Alvo de desempenho: Moto G52 no
nível **Baixo**; teto no nível **Alto**.

- **Jogar:** https://phylippus-source.github.io/talaroa-webgpu/
- **Atlas de Talaroa:** https://phylippus-source.github.io/talaroa-webgpu/atlas/
- Branch de trabalho: `turno-noite-20261222`

## O jogo hoje

Câmera exploradora com colisão (mapa-mundo → recorte 1:1 em Kuralis),
dirigível e personagem a pé carregando carga do Estado entre os
portos-porta, Escala do Tempo nas vilas, dia-noite, som adaptativo e
níveis de qualidade Baixo/Médio/Alto com queda automática por FPS.
Controles: arrastar olha, pinça/roda aproxima, joystick/WASD move,
Q sobe · E desce, G alterna avatar, Enter pega/entrega carga,
F Flash, M som, N dia/noite, H oculta a interface, 1–8 vistas.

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

## Documentação

[`ORGANIZACAO.md`](ORGANIZACAO.md) é o documento vivo do repositório:
produto, mapa de arquivos, contratos de cada frente, orçamentos do
Moto G52, riscos conhecidos e o plano de fatiamento do `main.js`.
Regra de testes: teste novo só entra se um bug real o justificar.
