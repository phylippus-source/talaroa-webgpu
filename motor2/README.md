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
O órbita, Q/E zoom da órbita, H HUD. Visual diurno fixo
17:00, sem som, ciclo de horário, lua ou luzes noturnas; vista 7 é
praça do favo de dia. Minimapa com folha/rio/favo/praça/jogador.
Posições sem sobreposição: casas/vegetação só em zona livre registrada
(fora de rio, rota Y, praça, casa vizinha e mar); ponte na rota Y.

Assets CC0 carregados em runtime (licença CC0, sem Megascans/Fab/Kenney/Quaternius):
- Poly Haven HDRI `qwantani_late_afternoon_puresky` (4k no Alto, 2k no
  Baixo/Médio): céu gira para o sol casar com a sombra, névoa usa a cor do
  horizonte (força igual), luz ambiente sem o disco solar
- Poly Haven texturas 1k `grass_ground`, `grass_path_2`, `brown_mud`,
  `brown_planks_03` (diff/normal; splat macro por tintura de vértice)
- Poly Haven modelo glTF `anthurium_botany_01` 1k — texturas irmãs
  remapeadas com `setURLModifier` (o glTF aponta `textures/*.jpg`, os
  arquivos vivem em `Models/jpg/1k/...`; `.bin` em `Models/gltf/8k/...`)

Lote visual 26/12/2026 (frame herói; luz fixa 17h desde 29/12): chão com splat
grama/caminho/margem/areia/praça, vegetação em camadas + far canopy
shell + juncos + contato AO instanciado, sol do hemisfério sul com
sombra do sol que segue, água rio/mar com normal procedural e espuma. Longe de Far Cry 4/StarKnightt/Abyssal ainda;
smoke prova quebra/HUD/imagem, beleza só no print do autor no PC.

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

Celular no Baixo: com qualidade Baixo e tela de toque aparece joystick
analogico (cima = frente do olhar, lados = strafe, inclinacao =
velocidade) e arrastar com outro dedo olha ao mesmo tempo; botoes de
avatar/Flash/carga e vistas ja eram de toque. No PC nada muda:
joystick nao aparece sem toque e WASD/mouse valem em qualquer
qualidade. Atalho direto: `?qualidade=baixo` (some `&webgl` se o
aparelho nao tiver WebGPU).

Modelagem parametrica (30/12/2026, metodo de `habilidade-modelagem-codigo/`,
inspirado no anime-pilot de Andrew Dizenzo): palmeiras inclinadas da orla
(96, tronco curvo por fatias + 11 folhas em fita arqueada + cocos),
gramado de laminas (7.000 tufos de 7 laminas, base escura e ponta clara)
e rochas organicas com musgo (420, 3 variantes, costa/margem do rio/campo).
Tudo por tabela de numeros em metros 1:1, sem asset novo e sem vento,
instanciado e cortado por qualidade (Baixo 35%, Medio 65%, Alto 100%).
Smoke confere contagem em `window.__motor2.parametrico` e verde da orla
na vista 6; beleza segue decidida pelo print do autor no PC.
