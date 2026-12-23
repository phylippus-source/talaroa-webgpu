// Talaroa Editor - Buffer 512x512 com pincéis e travas de segurança
// JavaScript puro, sem módulos ES (concatenado por build.mjs)

const TalaroaEditor = (function() {
    // Constantes de segurança
    const SIZE = 512;
    const SEA_LEVEL = 9;
    const MAX_SLOPE = 14;

    // Estado
    let buf = null;
    let history = [];
    let tool = 'raise';
    let radius = 14;
    let strength = 0.35;
    let flattenValue = 64;

    // Métodos públicos
    function syncFromHeightmap(src) {
        const source = src || (typeof _hmImg !== 'undefined' ? _hmImg : null);
        if (source && source.length === SIZE * SIZE) {
            buf = new Uint8Array(source);
        } else {
            buf = new Uint8Array(SIZE * SIZE);
        }
        history = [];
    }

    function pushUndo() {
        if (!buf) return;
        history.push(new Uint8Array(buf));
        if (history.length > 10) history.shift();
    }

    function undo() {
        if (!history.length) return false;
        buf = history.pop();
        return true;
    }

    function getNeighborAvg(x, y) {
        let sum = 0, count = 0;
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let i = 0; i < 4; i++) {
            const nx = x + dirs[i][0], ny = y + dirs[i][1];
            if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) {
                sum += buf[ny * SIZE + nx];
                count++;
            }
        }
        return count ? sum / count : buf[y * SIZE + x];
    }

    function applyBrush(cx, cy) {
        if (!buf) return;
        cx = Math.round(cx);
        cy = Math.round(cy);
        const r = Math.max(2, Math.min(64, Math.round(radius)));
        const r2 = r * r;
        const x0 = Math.max(0, cx - r), x1 = Math.min(SIZE - 1, cx + r);
        const y0 = Math.max(0, cy - r), y1 = Math.min(SIZE - 1, cy + r);

        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = x - cx, dy = y - cy;
                const dist2 = dx * dx + dy * dy;
                if (dist2 > r2) continue;

                const falloff = 1 - dist2 / r2;
                const idx = y * SIZE + x;
                const current = buf[idx];
                const avg = getNeighborAvg(x, y);
                let next = current;

                if (tool === 'raise') {
                    next = current + 12 * strength * falloff;
                } else if (tool === 'lower') {
                    next = current - 12 * strength * falloff;
                } else if (tool === 'flatten') {
                    next = current + (flattenValue - current) * strength * falloff;
                } else if (tool === 'smooth') {
                    next = current + (avg - current) * strength * falloff;
                }

                // Trava de inclinação máxima: impede paredões de 90° e buracos
                const lo = avg - MAX_SLOPE;
                const hi = avg + MAX_SLOPE;
                next = Math.max(lo, Math.min(hi, next));
                buf[idx] = Math.max(0, Math.min(255, Math.round(next)));
            }
        }
    }

    function applyToWorld() {
        if (typeof _hmImg !== 'undefined' && _hmImg && _hmImg.length === SIZE * SIZE && buf) {
            _hmImg.set(buf);
            if (typeof generateWorld === 'function') generateWorld();
        }
    }

    function exportPng() {
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d');
        const imgData = ctx.createImageData(SIZE, SIZE);

        for (let i = 0; i < SIZE * SIZE; i++) {
            const val = buf[i];
            imgData.data[i * 4 + 0] = val;
            imgData.data[i * 4 + 1] = val;
            imgData.data[i * 4 + 2] = val;
            imgData.data[i * 4 + 3] = 255;
        }

        ctx.putImageData(imgData, 0, 0);
        const link = document.createElement('a');
        link.download = 'talaroa-heightmap-clean.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    }

    // Expor API
    return {
        SIZE, SEA_LEVEL, MAX_SLOPE,
        syncFromHeightmap, pushUndo, undo,
        setTool: t => { tool = t; },
        setRadius: r => { radius = r; },
        setStrength: s => { strength = s; },
        setFlattenValue: v => { flattenValue = v; },
        applyBrush, applyToWorld, exportPng,
        getBuf: () => buf,
        getHistoryLength: () => history.length
    };
})();

// Painel Editor separado do modo Exploração, travado por senha simples (não criptográfica)
(function() {
    const EDITOR_ADMIN_PIN = 'talaroa';
    const SIZE = TalaroaEditor.SIZE;
    const SEA_LEVEL = TalaroaEditor.SEA_LEVEL;

    let unlocked = false;
    let pickMode = false;
    let drawing = false;
    let hasChanged = false;
    let onApplyCallback = null;
    let overlayEl = null;
    let modalEl = null;
    let canvasEl = null;
    let ctx = null;
    let imgData = null;

    function stopAll(e) { e.stopPropagation(); }

    function createLaunchButton() {
        if (document.getElementById('talaroa-editor-btn')) return;
        const btn = document.createElement('button');
        btn.id = 'talaroa-editor-btn';
        btn.textContent = 'Editor (Admin)';
        btn.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9998;font:600 12px/1 system-ui,sans-serif;padding:7px 12px;background:#0d1f19;color:#7ef0c4;border:1px solid #2b6e56;border-radius:6px;cursor:pointer;opacity:0.85;';
        btn.addEventListener('pointerdown', stopAll);
        btn.onclick = (e) => {
            e.stopPropagation();
            if (unlocked) openOverlay();
            else showPasswordModal();
        };
        document.body.appendChild(btn);
    }

    function showPasswordModal() {
        if (modalEl) { modalEl.remove(); modalEl = null; }
        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:10000;display:flex;align-items:center;justify-content:center;';
        ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown'].forEach(ev => wrap.addEventListener(ev, stopAll));

        const box = document.createElement('div');
        box.style.cssText = 'background:#0d1a16;border:1px solid #2e755c;color:#e6fff5;padding:16px 20px;border-radius:10px;font:13px/1.4 system-ui,sans-serif;min-width:240px;';

        const title = document.createElement('div');
        title.textContent = 'Senha do Editor (Admin)';
        title.style.cssText = 'font-weight:700;margin-bottom:8px;color:#7ef0c4;';

        const input = document.createElement('input');
        input.type = 'password';
        input.placeholder = 'PIN';
        input.style.cssText = 'width:100%;box-sizing:border-box;padding:7px 9px;margin-bottom:10px;background:#07100d;color:#fff;border:1px solid #35705b;border-radius:5px;';

        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;';

        const err = document.createElement('div');
        err.style.cssText = 'color:#ff7b7b;font-size:12px;margin-bottom:8px;min-height:14px;';

        const okBtn = document.createElement('button');
        okBtn.textContent = 'Entrar';
        okBtn.style.cssText = 'padding:6px 12px;background:#1f7a58;color:#fff;border:none;border-radius:5px;cursor:pointer;font-weight:600;';

        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = 'Cancelar';
        cancelBtn.style.cssText = 'padding:6px 12px;background:#2b3330;color:#ddd;border:none;border-radius:5px;cursor:pointer;';

        function tryUnlock() {
            if (input.value === EDITOR_ADMIN_PIN) {
                unlocked = true;
                wrap.remove();
                modalEl = null;
                openOverlay();
            } else {
                err.textContent = 'PIN incorreto.';
                input.select();
            }
        }

        okBtn.onclick = tryUnlock;
        cancelBtn.onclick = () => { wrap.remove(); modalEl = null; };
        input.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') tryUnlock();
            if (e.key === 'Escape') { wrap.remove(); modalEl = null; }
        });

        row.append(cancelBtn, okBtn);
        box.append(title, input, err, row);
        wrap.appendChild(box);
        document.body.appendChild(wrap);
        modalEl = wrap;
        input.focus();
    }

    function draw() {
        const buf = TalaroaEditor.getBuf();
        if (!buf || !ctx || !imgData) return;
        const d = imgData.data;
        for (let y = 0; y < SIZE; y++) {
            const row = y * SIZE;
            for (let x = 0; x < SIZE; x++) {
                const i = row + x;
                const v = buf[i];
                const p = i * 4;
                // Contorno ciano sutil na linha d'água (SEA_LEVEL)
                const isShore = v === SEA_LEVEL || (v > SEA_LEVEL && (
                    (x > 0 && buf[i - 1] <= SEA_LEVEL) ||
                    (x < SIZE - 1 && buf[i + 1] <= SEA_LEVEL) ||
                    (y > 0 && buf[i - SIZE] <= SEA_LEVEL) ||
                    (y < SIZE - 1 && buf[i + SIZE] <= SEA_LEVEL)
                ));
                if (isShore) {
                    d[p] = 28; d[p + 1] = 185; d[p + 2] = 195; d[p + 3] = 255;
                } else {
                    d[p] = v; d[p + 1] = v; d[p + 2] = v; d[p + 3] = 255;
                }
            }
        }
        ctx.putImageData(imgData, 0, 0);
    }

    function canvasCoords(e) {
        const rect = canvasEl.getBoundingClientRect();
        return [
            Math.max(0, Math.min(SIZE - 1, Math.floor((e.clientX - rect.left) * SIZE / rect.width))),
            Math.max(0, Math.min(SIZE - 1, Math.floor((e.clientY - rect.top) * SIZE / rect.height)))
        ];
    }

    function openOverlay() {
        if (overlayEl) {
            overlayEl.style.display = 'flex';
            TalaroaEditor.syncFromHeightmap();
            draw();
            return;
        }
        const overlay = document.createElement('div');
        overlay.id = 'talaroa-editor-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(4,10,8,0.92);z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;font:12px/1.3 system-ui,sans-serif;color:#d8f5ea;';
        ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown'].forEach(ev => overlay.addEventListener(ev, stopAll));

        const card = document.createElement('div');
        card.style.cssText = 'background:#0c1914;border:1px solid #2b6e56;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px;max-width:96vw;max-height:96vh;box-shadow:0 12px 40px rgba(0,0,0,0.65);';

        const header = document.createElement('div');
        header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
        const hTitle = document.createElement('strong');
        hTitle.textContent = 'Editor de Heightmap — Talaroa (512×512)';
        hTitle.style.color = '#7ef0c4';
        const info = document.createElement('span');
        info.textContent = 'Mar fixo: ' + SEA_LEVEL + ' · Trava inclinação: ' + TalaroaEditor.MAX_SLOPE;
        info.style.cssText = 'opacity:0.75;font-size:11px;';
        header.append(hTitle, info);

        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        canvas.style.cssText = 'width:min(72vh,512px);height:min(72vh,512px);max-width:86vw;max-height:86vw;align-self:center;background:#000;border:1px solid #35705b;cursor:crosshair;touch-action:none;image-rendering:pixelated;';
        canvasEl = canvas;
        ctx = canvas.getContext('2d');
        imgData = ctx.createImageData(SIZE, SIZE);

        const controls = document.createElement('div');
        controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;';

        const toolDefs = [
            ['raise', 'Subir'],
            ['lower', 'Descer'],
            ['flatten', 'Platô'],
            ['smooth', 'Suavizar']
        ];
        const toolBtns = [];
        toolDefs.forEach(([id, label]) => {
            const b = document.createElement('button');
            b.textContent = label;
            b.style.cssText = 'padding:5px 10px;background:#19362b;color:#d8f5ea;border:1px solid #2b6e56;border-radius:5px;cursor:pointer;';
            b.onclick = () => {
                pickMode = false;
                TalaroaEditor.setTool(id);
                toolBtns.forEach(x => { x.style.background = '#19362b'; x.style.borderColor = '#2b6e56'; });
                b.style.background = '#207a57'; b.style.borderColor = '#7ef0c4';
            };
            toolBtns.push(b);
            controls.appendChild(b);
        });
        toolBtns[0].click();

        function makeSlider(labelText, min, max, step, val, onInput) {
            const wrap = document.createElement('label');
            wrap.style.cssText = 'display:flex;align-items:center;gap:4px;';
            const span = document.createElement('span');
            span.textContent = labelText;
            const inp = document.createElement('input');
            inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
            inp.style.width = '78px';
            inp.oninput = () => onInput(Number(inp.value));
            wrap.append(span, inp);
            return wrap;
        }
        controls.appendChild(makeSlider('Raio', 2, 64, 1, 14, v => TalaroaEditor.setRadius(v)));
        controls.appendChild(makeSlider('Força', 0.05, 1, 0.05, 0.35, v => TalaroaEditor.setStrength(v)));

        const platWrap = document.createElement('label');
        platWrap.style.cssText = 'display:flex;align-items:center;gap:4px;';
        const platSpan = document.createElement('span'); platSpan.textContent = 'Tom:';
        const platInp = document.createElement('input');
        platInp.type = 'number'; platInp.min = 0; platInp.max = 255; platInp.value = 64;
        platInp.style.cssText = 'width:50px;padding:3px;background:#07100d;color:#fff;border:1px solid #35705b;border-radius:4px;';
        platInp.oninput = () => TalaroaEditor.setFlattenValue(Math.max(0, Math.min(255, Number(platInp.value) || 0)));
        platWrap.append(platSpan, platInp);
        controls.appendChild(platWrap);

        function makeAction(text, bg, fn) {
            const b = document.createElement('button');
            b.textContent = text;
            b.style.cssText = 'padding:5px 10px;background:' + bg + ';color:#fff;border:none;border-radius:5px;cursor:pointer;font-weight:600;';
            b.onclick = fn;
            return b;
        }

        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center;';
        const pickBtn = makeAction('Conta-gotas', '#2d5761', () => { pickMode = !pickMode; pickBtn.style.outline = pickMode ? '2px solid #7ef0c4' : 'none'; });
        actions.append(
            pickBtn,
            makeAction('Desfazer', '#5a4326', () => { if (TalaroaEditor.undo()) { draw(); hasChanged = true; } }),
            makeAction('Aplicar no 3D', '#1f7a58', () => { TalaroaEditor.applyToWorld(); if (onApplyCallback) onApplyCallback(); hasChanged = false; }),
            makeAction('Exportar PNG', '#285e7a', () => TalaroaEditor.exportPng()),
            makeAction('Fechar', '#6e2c2c', () => { overlay.style.display = 'none'; })
        );

        canvas.addEventListener('pointerdown', (e) => {
            const [x, y] = canvasCoords(e);
            if (pickMode) {
                const v = TalaroaEditor.getBuf()[y * SIZE + x];
                platInp.value = v;
                TalaroaEditor.setFlattenValue(v);
                pickMode = false;
                pickBtn.style.outline = 'none';
                return;
            }
            drawing = true;
            canvas.setPointerCapture(e.pointerId);
            TalaroaEditor.pushUndo();
            TalaroaEditor.applyBrush(x, y);
            hasChanged = true;
            draw();
        });
        canvas.addEventListener('pointermove', (e) => {
            if (!drawing) return;
            const [x, y] = canvasCoords(e);
            TalaroaEditor.applyBrush(x, y);
            hasChanged = true;
            draw();
        });
        canvas.addEventListener('pointerup', () => {
            if (!drawing) return;
            drawing = false;
            if (hasChanged) {
                TalaroaEditor.applyToWorld();
                if (onApplyCallback) onApplyCallback();
                hasChanged = false;
            }
        });
        canvas.addEventListener('pointercancel', () => { drawing = false; });

        card.append(header, canvas, controls, actions);
        overlay.appendChild(card);
        document.body.appendChild(overlay);
        overlayEl = overlay;

        TalaroaEditor.syncFromHeightmap();
        draw();
    }

    TalaroaEditor.mountUI = createLaunchButton;
    TalaroaEditor.setOnApply = cb => { onApplyCallback = cb; };
})();
