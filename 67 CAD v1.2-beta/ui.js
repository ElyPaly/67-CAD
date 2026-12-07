/* ============================================================
 *  67 CAD — ui.js
 * ============================================================ */

function getExportFilename(ext) {
    const input = document.getElementById('exportFilename');
    let base = (input && input.value ? input.value : '').trim();
    if (!base) base = '67cad';
    base = base.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_');
    if (base.toLowerCase().endsWith('.' + ext)) base = base.slice(0, -(ext.length + 1));
    return base + '.' + ext;
}

(function syncToggleButtons() {
    const btnGrid = document.getElementById('btnGrid');
    const btnSnap = document.getElementById('btnSnap');
    if (btnGrid) btnGrid.textContent = 'Сетка: ' + (State.ui.showGrid ? 'ВКЛ' : 'ВЫКЛ');
    if (btnSnap) btnSnap.textContent = 'Привязка к сетке: ' + (State.ui.snapToGrid ? 'ВКЛ' : 'ВЫКЛ');
})();

canvas.addEventListener('mousedown', (e) => {
    const sp = getMousePos(e);
    const wp = screenToWorld(sp.x, sp.y);
    mouseScreen = sp;

    if (resInput.style.display === 'block') { closeEditor(); return; }
    if (State.ui.editingNote) {
        State.ui.editingNote = null;
        State.ui.noteEditSnapshot = null;
        stopCursorBlink();
        scheduleDraw();
        return;
    }

    if (e.button === 2) {
        State.interaction.isDraggingSelection = false;
        State.interaction.handleDrag = null;
        State.interaction.cropDrag = null;
        State.interaction.draggedBend = null;
        State.interaction.pendingHistory = false;

        State.interaction.isPanning = true;
        State.interaction.panStartX = sp.x - State.camera.x;
        State.interaction.panStartY = sp.y - State.camera.y;
        return;
    }
    if (e.button === 1) {
        State.interaction.isPanning = true;
        State.interaction.panStartX = sp.x - State.camera.x;
        State.interaction.panStartY = sp.y - State.camera.y;
        return;
    }
    if (e.button !== 0) return;

    if (State.interaction.croppingComp) { cropDown(wp); return; }

    switch (State.interaction.mode) {
        case 'pen':    penDown(wp); return;
        case 'delete': deleteDown(wp); return;
        case 'draw':   drawDown(wp, e); return;
        case 'move':
        default:       moveDown(wp, e); return;
    }
});

canvas.addEventListener('mousemove', (e) => {
    const sp = getMousePos(e);
    const wp = screenToWorld(sp.x, sp.y);
    mouseScreen = sp;

    if (State.interaction.isPanning) {
        State.camera.x = sp.x - State.interaction.panStartX;
        State.camera.y = sp.y - State.interaction.panStartY;
        scheduleDraw();
        return;
    }

    if (cropMove(wp)) return;

    if (State.interaction.mode === 'pen' && State.interaction.currentStroke) {
        penMove(wp);
        return;
    }

    if (State.interaction.draggedBend) {
        drawMove(wp);
        return;
    }

    if (State.interaction.handleDrag || State.interaction.isDraggingSelection || State.interaction.marquee || State.interaction.selectedPin) {
        moveMove(wp);
    }
});

canvas.addEventListener('mouseup', (e) => {
    if (e.button === 1 || e.button === 2) {
        State.interaction.isPanning = false;
        return;
    }
    if (e.button !== 0) return;

    if (State.interaction.cropDrag) {
        State.interaction.cropDrag = null;
        scheduleDraw();
        return;
    }
    if (State.interaction.handleDrag) {
        State.interaction.handleDrag = null;
        scheduleDraw();
        return;
    }
    if (State.interaction.mode === 'pen' && State.interaction.currentStroke) {
        penUp();
        return;
    }
    if (State.interaction.draggedBend) {
        State.interaction.draggedBend = null;
        State.interaction.pendingHistory = false;
        scheduleDraw();
        return;
    }
    if (State.interaction.marquee) {
        const m = State.interaction.marquee;
        const dist = Math.hypot(m.x1 - m.x0, m.y1 - m.y0);
        if (dist > 5) {
            const x1 = Math.min(m.x0, m.x1), y1 = Math.min(m.y0, m.y1);
            const x2 = Math.max(m.x0, m.x1), y2 = Math.max(m.y0, m.y1);
            State.interaction.selectedComponents = components
                .filter(c => c.x < x2 && c.x + c.w > x1 && c.y < y2 && c.y + c.h > y1)
                .map(c => c.id);
        }
        State.interaction.marquee = null;
        scheduleDraw();
        return;
    }
    if (State.interaction.isDraggingSelection === true && State.interaction.compStartPositions.length === 1) {
        const sp = getMousePos(e);
        const wp = screenToWorld(sp.x, sp.y);
        const dist = Math.hypot(wp.x - State.interaction.dragStartX, wp.y - State.interaction.dragStartY);
        moveUp(wp, dist);
    }
    State.interaction.isDraggingSelection = false;
    State.interaction.compStartPositions = [];
    State.interaction.pendingHistory = false;
    scheduleDraw();
});

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.001;
    const ms = getMousePos(e);
    const mw = screenToWorld(ms.x, ms.y);
    State.camera.zoom = Math.max(0.1, Math.min(State.camera.zoom * (1 + delta), 5));
    State.camera.x = ms.x - mw.x * State.camera.zoom;
    State.camera.y = ms.y - mw.y * State.camera.zoom;
    scheduleDraw();
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('keydown', (e) => {
    if (State.interaction.croppingComp) {
        if (e.key === 'Enter') { e.preventDefault(); exitCropMode(true); return; }
        if (e.key === 'Escape') { e.preventDefault(); exitCropMode(false); return; }
        return;
    }

    if (resInput.style.display === 'block') return;

    if (State.ui.editingNote) {
        if (e.key === 'Escape') {
            State.ui.editingNote.text = State.ui.noteEditSnapshot;
            State.ui.editingNote = null;
            State.ui.noteEditSnapshot = null;
            stopCursorBlink();
            scheduleDraw();
            return;
        }
        if (e.key === 'Backspace') {
            State.ui.editingNote.text = State.ui.editingNote.text.slice(0, -1);
            scheduleDraw();
            e.preventDefault();
            return;
        }
        if (e.key === 'Enter') {
            if (e.shiftKey) {
                State.ui.editingNote.text += '\n';
                scheduleDraw();
                e.preventDefault();
                return;
            } else {
                State.ui.editingNote = null;
                State.ui.noteEditSnapshot = null;
                stopCursorBlink();
                scheduleDraw();
                return;
            }
        }
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
            State.ui.editingNote.text += e.key;
            scheduleDraw();
            e.preventDefault();
        }
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); undo(); return; }

    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyC' && State.interaction.selectedComponents.length > 0) {
        e.preventDefault();
        const ids = new Set(State.interaction.selectedComponents);
        const compsToCopy = components.filter(c => ids.has(c.id));
        const wiresToCopy = wires.filter(w => ids.has(w.c1) && ids.has(w.c2));
        State.ui.clipboard = {
            comps: JSON.parse(JSON.stringify(compsToCopy)),
            wires: JSON.parse(JSON.stringify(wiresToCopy))
        };
    }

    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyV' && State.ui.clipboard) {
        e.preventDefault();
        saveHistory();
        const newIdMap = {};
        const offset = 20;
        State.ui.clipboard.comps.forEach(c => {
            const oldId = c.id;
            const newComp = JSON.parse(JSON.stringify(c));
            newComp.id = nextId++;
            newComp.x += offset;
            newComp.y += offset;
            components.push(newComp);
            newIdMap[oldId] = newComp.id;
        });
        State.ui.clipboard.wires.forEach(w => {
            if (newIdMap[w.c1] === undefined || newIdMap[w.c2] === undefined) return;
            wires.push({
                c1: newIdMap[w.c1], p1: w.p1,
                c2: newIdMap[w.c2], p2: w.p2,
                bends: (w.bends || []).map(b => ({ x: b.x + offset, y: b.y + offset })),
                color: w.color,
                isDbRel: w.isDbRel,
                relType: w.relType,
                cableType: w.cableType
            });
        });
        State.interaction.selectedComponents = Object.values(newIdMap);
        hydrateImages(components);
        scheduleDraw();
    }

    if (e.key === 'Escape') {
        State.interaction.selectedPin = null;
        State.interaction.currentWirePoints = [];
        State.interaction.marquee = null;
        State.interaction.draggedBend = null;
        State.interaction.currentStroke = null;
        scheduleDraw();
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && State.interaction.selectedComponents.length > 0) {
        saveHistory();
        const ids = new Set(State.interaction.selectedComponents);
        components = components.filter(c => !ids.has(c.id));
        wires = wires.filter(w => !ids.has(w.c1) && !ids.has(w.c2));
        State.interaction.selectedComponents = [];
        scheduleDraw();
    }
});

document.getElementById('toggleSidebar').onclick = () => {
    document.body.classList.toggle('sidebar-collapsed');
    document.getElementById('toggleSidebar').textContent = document.body.classList.contains('sidebar-collapsed') ? '▶' : '◀';
    setTimeout(resizeCanvas, 310);
};

const btnMove = document.getElementById('modeMove');
const btnDraw = document.getElementById('modeDraw');
const btnPen = document.getElementById('modePen');
const btnDelete = document.getElementById('modeDelete');

function updateModeButtons() {
    btnMove.classList.remove('active');
    btnDraw.classList.remove('active');
    btnPen.classList.remove('active');
    btnDelete.classList.remove('active');
    if (State.interaction.mode === 'move') btnMove.classList.add('active');
    else if (State.interaction.mode === 'draw') btnDraw.classList.add('active');
    else if (State.interaction.mode === 'pen') btnPen.classList.add('active');
    else if (State.interaction.mode === 'delete') btnDelete.classList.add('active');
}
btnMove.onclick = () => { State.interaction.mode = 'move'; updateModeButtons(); };
btnDraw.onclick = () => { State.interaction.mode = 'draw'; updateModeButtons(); };
btnPen.onclick = () => { State.interaction.mode = 'pen'; updateModeButtons(); };
btnDelete.onclick = () => { State.interaction.mode = 'delete'; updateModeButtons(); };

const settingsPanel = document.getElementById('settingsPanel');
document.getElementById('btnSettings').onclick = (e) => {
    e.stopPropagation();
    settingsPanel.classList.toggle('open');
};
document.getElementById('btnCloseSettings').onclick = () => settingsPanel.classList.remove('open');

document.getElementById('btnGrid').onclick = (e) => {
    State.ui.showGrid = !State.ui.showGrid;
    e.target.textContent = 'Сетка: ' + (State.ui.showGrid ? 'ВКЛ' : 'ВЫКЛ');
    scheduleDraw();
};
document.getElementById('btnSnap').onclick = (e) => {
    State.ui.snapToGrid = !State.ui.snapToGrid;
    e.target.textContent = 'Привязка к сетке: ' + (State.ui.snapToGrid ? 'ВКЛ' : 'ВЫКЛ');
};
document.getElementById('penWidth').oninput = (e) => {
    State.interaction.penWidth = parseInt(e.target.value, 10);
    document.getElementById('penWidthVal').textContent = e.target.value;
};
document.getElementById('penColor').oninput = (e) => { State.interaction.penColor = e.target.value; };
document.getElementById('shapeStroke').oninput = (e) => { State.ui.shapeStroke = e.target.value; updateShapePreview(); };
document.getElementById('shapeFill').oninput = (e) => { State.ui.shapeFill = e.target.value; updateShapePreview(); };
document.getElementById('shapeFillOn').onchange = (e) => { State.ui.shapeFillOn = e.target.checked; updateShapePreview(); };
document.getElementById('shapeDash').onchange = (e) => { State.ui.shapeDash = e.target.checked; updateShapePreview(); };
document.getElementById('shapeStrokeWidth').oninput = (e) => {
    State.ui.shapeStrokeWidth = parseInt(e.target.value, 10);
    document.getElementById('shapeStrokeVal').textContent = e.target.value;
    updateShapePreview();
};

function updateShapePreview() {
    const el = document.getElementById('shapePreview');
    if (!el) return;
    const stroke = State.ui.shapeStroke || '#00BCD4';
    const fill = State.ui.shapeFillOn ? (State.ui.shapeFill || 'none') : 'none';
    const dash = State.ui.shapeDash ? 'stroke-dasharray="6 4"' : '';
    el.innerHTML = `<svg width="100%" height="40" viewBox="0 0 100 40" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="10" width="80" height="20" rx="4"
              fill="${fill}" stroke="${stroke}" stroke-width="${State.ui.shapeStrokeWidth}"
              ${dash} />
    </svg>`;
}
updateShapePreview();

document.getElementById('btnTheme').onclick = () => {
    const THEMES = ['', 'light-theme', 'blue-theme', 'green-theme'];
    const body = document.body;
    let current = '';
    if (body.classList.contains('light-theme')) current = 'light-theme';
    else if (body.classList.contains('blue-theme')) current = 'blue-theme';
    else if (body.classList.contains('green-theme')) current = 'green-theme';
    const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
    body.classList.remove('light-theme', 'blue-theme', 'green-theme');
    if (next) body.classList.add(next);
    State.ui.theme = next;
    localStorage.setItem(CONFIG.storage.theme, next);
    scheduleDraw();
};

document.querySelectorAll('.lib-tab').forEach(tab => {
    tab.onclick = () => {
        const lib = tab.dataset.lib;
        document.querySelectorAll('.lib-tab').forEach(t => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.lib-content').forEach(c => {
            c.style.display = c.dataset.libContent === lib ? '' : 'none';
        });
    };
});

document.getElementById('compFilter').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('[data-lib-content="electronics"] .btn-add').forEach(b => {
        b.style.display = b.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
});

document.querySelectorAll('.section-title').forEach(title => {
    title.onclick = () => {
        const content = title.nextElementSibling;
        const icon = title.querySelector('.toggle-icon');
        if (!content || !icon) return;
        content.classList.toggle('collapsed');
        icon.style.transform = content.classList.contains('collapsed') ? 'rotate(-90deg)' : 'rotate(0)';
    };
});

function createPalette(container) {
    if (!container) return;
    container.innerHTML = '';
    container.style.pointerEvents = 'auto';

    WIRE_COLORS.forEach((hex, index) => {
        const dot = document.createElement('div');
        dot.className = 'color-dot' + (index === 0 ? ' active' : '');
        dot.style.backgroundColor = hex;
        dot.onmousedown = (e) => { e.stopPropagation(); e.preventDefault(); };
        dot.onclick = function (e) {
            e.stopPropagation();
            e.preventDefault();
            State.ui.currentWireColor = hex;
            document.querySelectorAll('.color-palette').forEach(p => {
                Array.from(p.children).forEach(d => d.classList.remove('active'));
            });
            dot.classList.add('active');
        };
        container.appendChild(dot);
    });
}

createPalette(document.getElementById('colorPalette'));
document.querySelectorAll('.color-palette-clone').forEach(createPalette);

sidebarEl.onmousedown = (e) => e.stopPropagation();
sidebarEl.onclick = (e) => e.stopPropagation();

/* --- Обработчик кнопок типа кабеля --- */
document.querySelectorAll('.cable-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.cable-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        State.ui.currentCableType = btn.dataset.cable || 'utp';
    };
});

/* ============================================================
 *  Поиск свободного места для нового компонента
 * ============================================================ */
function findFreeSpot(startX, startY, w, h) {
    const step = 40;
    const padding = 10;
    const isFree = (x, y) => {
        for (const c of components) {
            if (x < c.x + c.w + padding &&
                x + w + padding > c.x &&
                y < c.y + c.h + padding &&
                y + h + padding > c.y) {
                return false;
            }
        }
        return true;
    };

    if (isFree(startX, startY)) return { x: startX, y: startY };

    let cx = startX, cy = startY;
    for (let ring = 1; ring <= 20; ring++) {
        const r = ring * step;
        const candidates = [
            { x: cx + r, y: cy },
            { x: cx + r, y: cy + r },
            { x: cx, y: cy + r },
            { x: cx - r, y: cy + r },
            { x: cx - r, y: cy },
            { x: cx - r, y: cy - r },
            { x: cx, y: cy - r },
            { x: cx + r, y: cy - r }
        ];
        for (const p of candidates) {
            if (isFree(p.x, p.y)) return p;
        }
    }
    return { x: startX + 40, y: startY + 40 };
}

/* --- Обработчик кнопок добавления --- */
let dbRelHintShown = false;

document.querySelectorAll('.btn-add').forEach(btn => {
    btn.onclick = () => {
        const type = btn.getAttribute('data-type');
        if (!type) return;

        const relType = btn.getAttribute('data-rel');
        if (relType) {
            State.interaction.mode = 'draw';
            updateModeButtons();
            State.interaction.pendingRelType = relType;
            if (!dbRelHintShown) {
                window.showAlert({
                    title: 'Связь ' + relType,
                    message: 'Кликните по пину первой таблицы, затем по пину второй, чтобы создать связь.',
                    confirmText: 'Понятно'
                });
                dbRelHintShown = true;
            }
            return;
        }

        const shapeKind = btn.getAttribute('data-shape');
        const center = screenToWorld(width / 2, height / 2);
        saveHistory();

        let newComp;
        if (shapeKind) {
            newComp = COMPONENTS_FACTORY.shape(center.x, center.y, shapeKind);
        } else {
            const factory = COMPONENTS_FACTORY[type];
            if (!factory) {
                console.warn('Нет фабрики для типа', type);
                return;
            }
            newComp = factory(center.x, center.y);
        }

        const spot = findFreeSpot(
            center.x - (newComp.w || 100) / 2,
            center.y - (newComp.h || 80) / 2,
            newComp.w || 100,
            newComp.h || 80
        );
        newComp.x = snap(spot.x);
        newComp.y = snap(spot.y);

        components.push(newComp);
        State.interaction.selectedComponents = [newComp.id];
        scheduleDraw();
    };
});

document.getElementById('btnAddVcc').onclick = () => {
    const center = screenToWorld(width / 2, height / 2);
    saveHistory();
    const newComp = COMPONENTS_FACTORY.powerBus(center.x, center.y, 'vcc');
    const spot = findFreeSpot(center.x - newComp.w / 2, center.y - newComp.h / 2, newComp.w, newComp.h);
    newComp.x = snap(spot.x);
    newComp.y = snap(spot.y);
    components.push(newComp);
    State.interaction.selectedComponents = [newComp.id];
    scheduleDraw();
};
document.getElementById('btnAddGnd').onclick = () => {
    const center = screenToWorld(width / 2, height / 2);
    saveHistory();
    const newComp = COMPONENTS_FACTORY.powerBus(center.x, center.y, 'gnd');
    const spot = findFreeSpot(center.x - newComp.w / 2, center.y - newComp.h / 2, newComp.w, newComp.h);
    newComp.x = snap(spot.x);
    newComp.y = snap(spot.y);
    components.push(newComp);
    State.interaction.selectedComponents = [newComp.id];
    scheduleDraw();
};
document.getElementById('btnAddJunction').onclick = () => {
    const center = screenToWorld(width / 2, height / 2);
    saveHistory();
    const newComp = COMPONENTS_FACTORY.junction(center.x, center.y);
    const spot = findFreeSpot(center.x - newComp.w / 2, center.y - newComp.h / 2, newComp.w, newComp.h);
    newComp.x = snap(spot.x);
    newComp.y = snap(spot.y);
    components.push(newComp);
    State.interaction.selectedComponents = [newComp.id];
    scheduleDraw();
};

let dragCounter = 0;
container.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragCounter++;
    if (e.dataTransfer.types.includes('Files')) dropHint.classList.add('active');
});
container.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
});
container.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter <= 0) { dragCounter = 0; dropHint.classList.remove('active'); }
});
container.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCounter = 0;
    dropHint.classList.remove('active');

    const file = e.dataTransfer.files[0];
    if (!file || !file.type.startsWith('image/')) {
        window.showAlert({
            title: 'Неподдерживаемый файл',
            message: 'Поддерживаются только изображения: PNG, JPG, GIF, SVG.',
            confirmText: 'Понятно'
        });
        return;
    }
    if (file.size > 20 * 1024 * 1024) {
        window.showAlert({
            title: 'Файл слишком большой',
            message: 'Максимальный размер — 20 МБ. Сожмите изображение и попробуйте снова.',
            confirmText: 'Понятно'
        });
        return;
    }

    const rect = canvas.getBoundingClientRect();
    const sp = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const wp = screenToWorld(sp.x, sp.y);

    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            const src = compressImage(img, 2048);
            const maxDim = 500;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const w = img.width * scale, h = img.height * scale;
            saveHistory();
            const comp = COMPONENTS_FACTORY.image(wp.x - w / 2, wp.y - h / 2, src, w, h);
            components.push(comp);
            const loaded = new Image();
            loaded.onload = () => { imageCache.set(comp.id, loaded); scheduleDraw(); };
            loaded.src = src;
            State.interaction.selectedComponents = [comp.id];
            scheduleDraw();
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
});

document.getElementById('btnSave').onclick = () => {
    const isLight = document.body.classList.contains('light-theme');
    const scale = 3;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const update = (x, y, w = 0, h = 0) => {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x + w > maxX) maxX = x + w;
        if (y + h > maxY) maxY = y + h;
    };
    components.forEach(c => update(c.x - 20, c.y - 20, c.w + 40, c.h + 40));
    strokes.forEach(s => s.points.forEach(p => update(p.x, p.y)));
    wires.forEach(w => (w.bends || []).forEach(b => update(b.x, b.y)));

    if (!isFinite(minX)) { minX = 0; minY = 0; maxX = width; maxY = height; }
    const pad = 40;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    const bboxW = maxX - minX, bboxH = maxY - minY;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = Math.round(bboxW * scale);
    tempCanvas.height = Math.round(bboxH * scale);
    const tCtx = tempCanvas.getContext('2d');
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = 'high';
    tCtx.setTransform(scale, 0, 0, scale, -minX * scale, -minY * scale);

    tCtx.fillStyle = isLight ? '#fafafa' : '#121212';
    tCtx.fillRect(minX, minY, bboxW, bboxH);

    if (State.ui.showGrid) {
        tCtx.strokeStyle = isLight ? '#e0e0e0' : '#222';
        tCtx.lineWidth = 1 / scale;
        const sx = Math.floor(minX / GRID) * GRID;
        const sy = Math.floor(minY / GRID) * GRID;
        tCtx.beginPath();
        for (let i = sx; i < maxX; i += GRID) { tCtx.moveTo(i, sy); tCtx.lineTo(i, maxY); }
        for (let i = sy; i < maxY; i += GRID) { tCtx.moveTo(sx, i); tCtx.lineTo(maxX, i); }
        tCtx.stroke();
    }

    strokes.forEach(s => {
        if (!s.points || s.points.length < 2) return;
        tCtx.beginPath();
        tCtx.strokeStyle = s.color || '#333';
        tCtx.lineWidth = s.width || 2;
        tCtx.lineCap = 'round';
        tCtx.lineJoin = 'round';
        tCtx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) tCtx.lineTo(s.points[i].x, s.points[i].y);
        tCtx.stroke();
    });

    wires.forEach(w => {
        const p1 = getPinPos(w.c1, w.p1);
        const p2 = getPinPos(w.c2, w.p2);
        if (!p1 || !p2) return;
        const pts = [p1, ...(w.bends || []), p2];
        tCtx.beginPath();
        tCtx.strokeStyle = w.color || '#777';
        tCtx.lineWidth = 2.5;
        tCtx.lineCap = 'round';
        tCtx.lineJoin = 'round';
        tCtx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) tCtx.lineTo(pts[i].x, pts[i].y);
        tCtx.stroke();
        tCtx.fillStyle = w.color || '#777';
        pts.forEach((p, i) => {
            if (i > 0 && i < pts.length - 1) {
                tCtx.beginPath();
                tCtx.arc(p.x, p.y, 4, 0, Math.PI * 2);
                tCtx.fill();
            }
        });
    });

    const renderOptions = { editingNote: null, cursorBlink: false, selectedComponents: [], selectedPin: null };
    components.forEach(comp => {
        if (!comp || !Array.isArray(comp.pins)) return;
        try { renderComponent(comp, tCtx, isLight, renderOptions); }
        catch (err) { console.warn('PNG render error', comp && comp.id, err); }
    });

    const link = document.createElement('a');
    link.download = getExportFilename('png');
    link.href = tempCanvas.toDataURL('image/png');
    link.click();
};

document.getElementById('btnExport').onclick = () => {
    const blob = new Blob([JSON.stringify({ components, wires, strokes, nextId }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = getExportFilename('json');
    a.click();
    URL.revokeObjectURL(url);
};

function migrateComponentType(c) {
    if (c.type === 'led_red' || c.type === 'led_yellow' || c.type === 'led_green') {
        if (!c.ledColor) c.ledColor = c.type === 'led_red' ? '#f44336' : (c.type === 'led_yellow' ? '#FFEB3B' : '#4CAF50');
        c.type = 'led';
    }
    if (c.type === 'capacitor_ceramic') c.type = 'cap_ceramic';
    if (c.type === 'capacitor_electrolytic') c.type = 'cap_electrolytic';
    if (c.type === 'led' && !c.ledColor) c.ledColor = '#f44336';
    if (typeof c.rotation !== 'number') c.rotation = 0;
    if (c.type === 'image' && !c.crop) c.crop = { x: 0, y: 0, w: 1, h: 1 };
    if (c.type && c.type.startsWith('cisco_')) {
        c.type = c.type.replace('cisco_', 'net_');
    }
    return c;
}

document.getElementById('btnImport').onclick = () => document.getElementById('fileInput').click();
document.getElementById('fileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        try {
            const data = JSON.parse(event.target.result);
            if (!validateSchema(data)) {
                window.showAlert({
                    title: 'Файл повреждён',
                    message: 'Файл не похож на схему 67 CAD или несовместим с текущей версией.',
                    confirmText: 'Понятно'
                });
                return;
            }
            saveHistory();
            components = data.components.map(c => {
                migrateComponentType(c);
                if (c.type === 'arduino') { c.color = '#1e5a8a'; c.border = '#2d7bb5'; }
                if (c.type === 'powerBus' && !c.isVcc) { c.color = '#1a3a1a'; c.border = '#4CAF50'; }
                return c;
            });
            wires = data.wires;
            strokes = data.strokes || [];
            nextId = data.nextId;
            State.interaction.selectedComponents = [];
            imageCache.clear();
            hydrateImages(components);
            scheduleDraw();
            window.showAlert({
                title: 'Готово',
                message: 'Схема успешно загружена.',
                confirmText: 'Отлично'
            });
        } catch (err) {
            console.error('Ошибка импорта:', err);
            window.showAlert({
                title: 'Ошибка чтения',
                message: 'Не удалось прочитать файл:\n' + err.message,
                confirmText: 'Понятно'
            });
        }
    };
    reader.readAsText(file);
    e.target.value = '';
});

document.getElementById('btnClear').onclick = async () => {
    const ok = await window.showConfirm({
        title: 'Очистить холст?',
        message: 'Все компоненты, провода и штрихи будут удалены. Действие можно отменить (Ctrl+Z).',
        confirmText: 'Очистить',
        cancelText: 'Отмена',
        danger: true
    });
    if (!ok) return;

    saveHistory();
    components = [];
    wires = [];
    strokes = [];
    imageCache.clear();
    State.interaction.selectedPin = null;
    State.interaction.currentWirePoints = [];
    State.interaction.selectedComponents = [];
    nextId = 1;
    scheduleDraw();
};

function validateSchema(data) {
    if (!data || typeof data !== 'object') return false;
    if (!Array.isArray(data.components) || !Array.isArray(data.wires)) return false;
    return true;
}

const dbPanel = document.getElementById('dbEditorPanel');
if (dbPanel) {
    const closeBtn = dbPanel.querySelector('#dbCloseBtn');
    if (closeBtn) closeBtn.onclick = () => { if (typeof closeDbEditor === 'function') closeDbEditor(); };
}

const devPanel = document.getElementById('deviceEditorPanel');
if (devPanel) {
    const closeBtn = devPanel.querySelector('#devCloseBtn');
    if (closeBtn) closeBtn.onclick = () => { if (typeof closeDeviceEditor === 'function') closeDeviceEditor(); };
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();