# Especificação — Editor de Heightmap de Talaroa

## 1. Fonte única da verdade (Imagem = Mapa)
- A imagem bruta gerada pelo Nano Banana fica salva no repositório em:
  `source/assets/heightmap_raw.jpg`
- A imagem calibrada (`512×512`, escala de cinza) fica em:
  `talaroa-heightmap-clean.png`
- Ela é embutida em `source/src/heightmap_data.js` (`TALAROA_HM_B64`) para o `index.html` funcionar direto via `file://` (inclusive no Moto G52, sem CORS).
- **Regra central:** o jogo **não** altera o relevo "por fora" da imagem. Toda edição feita no mapa grava diretamente nos pixels da camada `heightmap` (`512×512`) e o 3D apenas lê essa imagem e renderiza em tempo real.

## 2. Relevo revertido (nítido)
- Removida a suavização pesada (`GaussianBlur(2.2)` + curva `pow(t, 1.85)`), que deixava a ilha plana e sem relevo.
- Mantido o processamento anterior: `GaussianBlur(0.6)` (apenas anti-degrau leve) + mapeamento linear de altura até `4.700 m` no Monte Kura.
- Mantido desligado o carimbo antigo de rios procedurais sobre o heightmap real.

## 3. Aba de Edição separada (travada por senha)
- O `index.html` terá duas abas/modos distintos:
  - **Exploração:** interface limpa atual, somente leitura/passeio.
  - **Editor (Admin):** aba separada, travada por senha de administrador. *(Nota: em app HTML local, a senha protege contra clique/edição acidental, não é segurança criptográfica de servidor.)*
- Ferramentas iniciais do editor (em módulo próprio `source/src/editor.js`):
  1. **Visualizar/editar a imagem `heightmap` (`512×512`)** com pincel macio:
     - **Subir** (clarear cinza)
     - **Descer** (escurecer cinza)
     - **Aplanar / Platô** (copia e fixa um tom de cinza uniforme)
     - **Suavizar** (blur local só onde o pincel passa)
  2. **Controles de pincel:** raio, intensidade e prévia em tempo real no terreno 3D.
  3. **Exportar PNG:** baixa o `talaroa-heightmap-clean.png` atualizado para substituir no repositório e rebuildar o `index.html`.
  4. **Desfazer (Undo)** simples por snapshot do buffer `512×512`.

## 4. Divisão de trabalho (`hybrid_worker.py --tier local`)
- `source/src/editor.js` é um arquivo **novo e curto** (ideal para o worker local `qwen-worker:9b-32k`, `0 CU`), evitando reescrever o `main.js` inteiro (~2.500 linhas).
- Tarefas sugeridas (1 arquivo por execução):
  1. `01_editor_buffer.md` — buffer `512×512`, pincéis (subir, descer, aplanar, suavizar) e undo.
  2. `02_editor_ui.md` — aba separada, trava de senha de admin e botão exportar PNG.
  3. `03_editor_wire.md` — gancho mínimo em `source/src/main.js` + inclusão no `source/build.mjs`.
