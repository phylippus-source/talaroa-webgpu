# Motor novo — three.js WebGPU

Decisão do autor em 26/12/2026: gráficos do motor próprio não satisfazem.
Alvo PC RTX 3060 Ti (Moto G52 fora), assets gratuitos CC0, fatia Kuralis
na folha pequena em favo hexagonal, rio central, mar cercando, única
cidade. Dirigível removido não volta.

Motor aprovado pelo autor em 26/12/2026 ("muito melhor visualmente") e padrão:
raiz sem parâmetro (ou só `?v=`) redireciona pra cá. País/atlas/cânone/escala
550.000 km² preservados; legado em `../?ilha=grande` e `../?legado=1`.

Comandos: arrastar olha/orbita, WASD/setas, Shift rápido, roda zoom,
1–8 vistas da folha, 0 folha inteira, P primeira/terceira pessoa,
O órbita, Q/E zoom da órbita, N noite/dia, Shift+N +1h, H HUD,
`?hora=` na URL. Minimapa com folha/rio/favo/praça/jogador.
Posições sem sobreposição: casas/vegetação só em zona livre registrada
(fora de rio, rota Y, praça, casa vizinha e mar); ponte na rota Y.

Assets CC0 carregados em runtime (licença CC0, sem Megascans/Fab):
- Poly Haven HDRI `kloofendal_48d_partly_cloudy_puresky` 2k
- Poly Haven textura `aerial_grass_rock` diff/normal 2k
- Poly Haven modelo glTF `anthurium_botany_01` 1k

three.js 0.188.0 via CDN jsDelivr, `WebGPURenderer` com fallback WebGL2
automático, AgX, sombras PCF 4096, vegetação instanciada em camadas.

Teste automatico sem navegador embutido (Chromium headless + SwiftShader,
lane WebGL2 forcada, vistas 1-8 com screenshot e imagem nao chapada;
nao prova FPS/beleza/WebGPU real):

    npm i -D playwright three@0.188.0
    npx playwright install chromium --only-shell
    node source/smoke_motor2.mjs . prints-motor2

`?webgl` forca o fallback WebGL2 e `?qualidade=baixo|medio|alto` fixa a
qualidade inicial; sem eles o jogo abre como sempre (WebGPU, Alto).
