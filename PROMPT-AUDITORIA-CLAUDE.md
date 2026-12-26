<!--
COMO USAR (Phylippus): esforço ALTO, Extra proibido. Cole a mensagem curta
numa conversa nova. Um checkpoint, pare, cole resposta no Kura antes do próximo.
Atualizado 26/12/2026 topo 496adac. D0-D4 antigos encerrados, não repetir.
-->

# Auditoria Claude — Talaroa-explorer motor2

## Mensagem curta para colar

Missão: auditar visual do Talaroa-explorer e propor ordem executável para
aproximar de Far Cry 4 (só visual/ambientação, nunca mecânica), estratégia
visual StarKnightt/island e atmosfera Abyssal Garden. Estamos muito longe
disso, dito pelo autor. Sem código nesta missão, pare no checkpoint.

Repo phylippus-source/talaroa-webgpu, branch turno-noite-20261222, topo
496adac. Link https://phylippus-source.github.io/talaroa-webgpu/?v=496adac
Leia README.md, DIFICULDADES.md e motor2/ antes de opinar. Declare não li X.

Estado: ilha temporária folha 0,908 km² menor que Paquetá, mar cercando,
rio central em vasos, só Kuralis favo hexagonal sem grade, zepelim removido,
avatar a pé. Motor2 three.js WebGPURenderer fallback WebGL2, AgX, assets
CC0 Poly Haven runtime, alvo PC RTX 3060 Ti, G52 esquecido. HUD/comandos
antigos restaurados. Atlas/cânone/país 550.000 km² intactos, legado
?ilha=grande. Guardrails: não alterar heightmap_data.js, editor.js, atlas/,
fallback world.js hash 0x1b57ccde.

Teste automático já existe: source/smoke_motor2.mjs Chromium headless
SwiftShader lane WebGL2 ?webgl, vistas 1-8 screenshot. Prova quebra/HUD/
imagem não chapada; não prova FPS/beleza/WebGPU. Navegador embutido Kura
travou. Proibido reinventar harness ou depurar ambiente; rode smoke pronto
ou leitura estática, uma tentativa com limite, falhou reporte e pare.

Entrega checkpoint único ~1200 palavras:
1. Diagnóstico distância FC4/StarKnightt/Abyssal nos frames herói entrada
   Kuralis 14h, noite favo 22h, folha inteira: camadas, vegetação, chão,
   luz/névoa, água, casas, céu. Número/evidência arquivo:linha ou print.
2. Técnicas StarKnightt que transferem p/ folha 0,9 km² three.js/3060 Ti:
   far canopy shell, perspectiva aérea/height fog, AgX, AO/contato, splat
   macro+micro, camadas vegetação. Ganho, custo, linhas estimadas.
3. Ordem faz-agora / disfarça com arte / V2, maior retorno por linha.
4. O que não transfere, riscos licença CC0, não verificados.
Pare e espere aprovação. Sem código, sem canonizar, pt-BR direto.
