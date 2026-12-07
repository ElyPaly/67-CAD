/* ============================================================
 *  67 CAD — core.js
 *  Состояние, математика, рендер-оркестратор, редакторы по типу.
 * ============================================================ */

const canvas = document.getElementById('editorCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('canvasContainer');
const resInput = document.getElementById('resistorInput');
const sidebarEl = document.getElementById('sidebar');
const dropHint = document.getElementById('dropHint');

const CONFIG = {
    storage: {
        theme: '67cad-theme',
        logoMode: '67cad-logo-mode',
        snowMode: '67cad-snow-mode'
    },
    grid: 20,
    maxCoord: 100000,
    wireColors: ['#4a7c59', '#b33a3a', '#3a5ba0', '#c9a227', '#b86b25', '#d1d1d1', '#333333', '#777777'],
    handleR: 7,
    rotateOffset: 30,
    rotateSnapDeg: 5,
    rotateStepDeg: 45,
    defaultTheme: 'light-theme'
};
const GRID = CONFIG.grid;
const WIRE_COLORS = CONFIG.wireColors;
const HANDLE_R = CONFIG.handleR;
const ROTATE_OFFSET = CONFIG.rotateOffset;
const ROTATE_SNAP_DEG = CONFIG.rotateSnapDeg;
const ROTATE_STEP_DEG = CONFIG.rotateStepDeg;
const THEME_CLASSES = ['light-theme', 'blue-theme', 'green-theme'];

const CABLE_STYLES = {
    'utp':       { color: '#4a7c59', dash: null,       width: 2.5 },
    'stp':       { color: '#2e7d32', dash: [8, 4],     width: 2.5 },
    'fiber':     { color: '#e6c229', dash: null,       width: 2 },
    'console':   { color: '#3a5ba0', dash: [6, 3],     width: 2.5 },
    'serial':    { color: '#b33a3a', dash: [12, 4],    width: 2.5 },
    'crossover': { color: '#8e44ad', dash: [4, 4],     width: 2.5 },
    'null':      { color: null,      dash: null,       width: 2.5 }
};

let width, height;

const State = {
    camera: { x: 0, y: 0, zoom: 1 },
    interaction: {
        mode: 'move',
        selectedPin: null,
        currentWirePoints: [],
        selectedComponents: [],
        isDraggingSelection: false,
        dragStartX: 0, dragStartY: 0,
        compStartPositions: [],
        isPanning: false, panStartX: 0, panStartY: 0,
        draggedBend: null,
        pendingHistory: false,
        marquee: null,
        currentStroke: null,
        penWidth: 2,
        penColor: '#333333',
        activeHandle: null,
        handleDrag: null,
        croppingComp: null,
        cropRect: null,
        cropDrag: null,
        pendingRelType: null
    },
    ui: {
        currentWireColor: '#4a7c59',
        currentCableType: 'utp',
        editingNote: null,
        editingComp: null,
        noteEditSnapshot: null,
        cursorBlink: true,
        cursorTimer: null,
        clipboard: null,
        historyStack: [],
        snapToGrid: true,
        showGrid: true,
        shapeStroke: '#00BCD4',
        shapeFill: '#00bcd4',
        shapeFillOn: false,
        shapeStrokeWidth: 2,
        shapeDash: false,
        theme: CONFIG.defaultTheme
    }
};

let components = [];
let wires = [];
let strokes = [];
let nextId = 1;

const getCompById = (id) => components.find(c => c.id === id);
const screenToWorld = (x, y) => ({ x: (x - State.camera.x) / State.camera.zoom, y: (y - State.camera.y) / State.camera.zoom });
const snap = (v) => State.ui.snapToGrid ? Math.round(v / GRID) * GRID : v;

function applyThemeClass() {
    const saved = localStorage.getItem(CONFIG.storage.theme);
    let theme = saved;
    if (theme === null) {
        theme = CONFIG.defaultTheme;
        localStorage.setItem(CONFIG.storage.theme, theme);
    }
    if (!THEME_CLASSES.includes(theme)) theme = '';
    document.body.classList.remove(...THEME_CLASSES);
    if (theme) document.body.classList.add(theme);
    State.ui.theme = theme;
}
applyThemeClass();

function getMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function getPinPos(id, pi) {
    const comp = getCompById(id);
    if (!comp || !Array.isArray(comp.pins)) return null;
    const pin = comp.pins[pi];
    if (!pin || typeof pin.x !== 'number' || typeof pin.y !== 'number') return null;
    let lx = comp.x + pin.x;
    let ly = comp.y + pin.y;
    if (comp.rotation && comp.rotation !== 0) {
        const cx = comp.x + comp.w / 2;
        const cy = comp.y + comp.h / 2;
        const dx = lx - cx, dy = ly - cy;
        const cos = Math.cos(comp.rotation), sin = Math.sin(comp.rotation);
        lx = cx + dx * cos - dy * sin;
        ly = cy + dx * sin + dy * cos;
    }
    if (!Number.isFinite(lx) || !Number.isFinite(ly)) return null;
    return { x: lx, y: ly };
}

function worldToLocal(comp, wx, wy) {
    if (!comp.rotation) return { lx: wx - comp.x, ly: wy - comp.y };
    const cx = comp.x + comp.w / 2;
    const cy = comp.y + comp.h / 2;
    const dx = wx - cx, dy = wy - cy;
    const cos = Math.cos(-comp.rotation), sin = Math.sin(-comp.rotation);
    const rx = cx + dx * cos - dy * sin;
    const ry = cy + dx * sin + dy * cos;
    return { lx: rx - comp.x, ly: ry - comp.y };
}
function localToWorld(comp, lx, ly) {
    let wx = comp.x + lx, wy = comp.y + ly;
    if (comp.rotation && comp.rotation !== 0) {
        const cx = comp.x + comp.w / 2;
        const cy = comp.y + comp.h / 2;
        const dx = wx - cx, dy = wy - cy;
        const cos = Math.cos(comp.rotation), sin = Math.sin(comp.rotation);
        wx = cx + dx * cos - dy * sin;
        wy = cy + dx * sin + dy * cos;
    }
    return { x: wx, y: wy };
}
function pointInComp(comp, wx, wy) {
    const { lx, ly } = worldToLocal(comp, wx, wy);
    return lx >= 0 && lx <= comp.w && ly >= 0 && ly <= comp.h;
}

function snapAngle(rad) {
    const deg = rad * 180 / Math.PI;
    const snapped = Math.round(deg / ROTATE_STEP_DEG) * ROTATE_STEP_DEG;
    if (Math.abs(deg - snapped) <= ROTATE_SNAP_DEG) return snapped * Math.PI / 180;
    return rad;
}
function normalizeAngle(rad) {
    let a = rad % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
}
function distToSegmentSq(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx, cy = ay + t * dy;
    return (px - cx) ** 2 + (py - cy) ** 2;
}

function saveHistory() {
    State.ui.historyStack.push(JSON.stringify({ components, wires, strokes, nextId }));
    if (State.ui.historyStack.length > 50) State.ui.historyStack.shift();
}
function undo() {
    if (State.ui.historyStack.length === 0) return;
    const prev = JSON.parse(State.ui.historyStack.pop());
    components = prev.components;
    wires = prev.wires;
    strokes = prev.strokes || [];
    nextId = prev.nextId;
    State.interaction.selectedComponents = [];
    hydrateImages(components);
    scheduleDraw();
}

let drawScheduled = false;
function scheduleDraw() {
    if (drawScheduled) return;
    drawScheduled = true;
    requestAnimationFrame(() => {
        drawScheduled = false;
        draw();
    });
}

function startCursorBlink() {
    stopCursorBlink();
    State.ui.cursorBlink = true;
    State.ui.cursorTimer = setInterval(() => {
        State.ui.cursorBlink = !State.ui.cursorBlink;
        scheduleDraw();
    }, 500);
}
function stopCursorBlink() {
    if (State.ui.cursorTimer) {
        clearInterval(State.ui.cursorTimer);
        State.ui.cursorTimer = null;
    }
    State.ui.cursorBlink = true;
}

function resizeCanvas() {
    const rect = container.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    draw();
}

function drawRelEndLabel(x, y, angle, label, color, isStart) {
    const offset = 14;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const sign = isStart ? 1 : -1;
    const tx = x + dirX * offset * sign;
    const ty = y + dirY * offset * sign;

    ctx.save();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width;

    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    ctx.roundRect(tx - tw / 2 - 4, ty - 9, tw + 8, 18, 3);
    ctx.fill();

    ctx.fillStyle = color || '#4a90e2';
    ctx.fillText(label, tx, ty);
    ctx.restore();
}

function drawWirePath(points, color, isDashed = false, isDbRel = false, relType = '1:N', cableType = null) {
    if (!Array.isArray(points)) return;
    const safe = points.filter(p =>
        p && typeof p.x === 'number' && typeof p.y === 'number' &&
        Number.isFinite(p.x) && Number.isFinite(p.y));
    if (safe.length < 2) return;

    const style = (cableType && CABLE_STYLES[cableType]) || null;
    const effColor = (style && style.color) ? style.color : color;
    const effDash = (style && style.dash) ? style.dash : (isDashed ? [5, 5] : null);
    const effWidth = style ? style.width : 2.5;

    ctx.beginPath();
    ctx.strokeStyle = effColor;
    ctx.lineWidth = effWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = effColor;
    ctx.shadowBlur = 4;
    ctx.setLineDash(effDash || []);
    ctx.moveTo(safe[0].x, safe[0].y);
    for (let i = 1; i < safe.length; i++) ctx.lineTo(safe[i].x, safe[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;

    if (isDbRel) {
        const a1 = safe[0], a2 = safe[1];
        const angStart = Math.atan2(a2.y - a1.y, a2.x - a1.x);
        const b1 = safe[safe.length - 2], b2 = safe[safe.length - 1];
        const angEnd = Math.atan2(b2.y - b1.y, b2.x - b1.x);

        let startLabel = '1';
        let endLabel = '1';
        if (relType === '1:N') { endLabel = 'N'; }
        else if (relType === 'N:M') { startLabel = 'N'; endLabel = 'M'; }
        else if (relType === 'M:N') { startLabel = 'M'; endLabel = 'N'; }

        drawRelEndLabel(a1.x, a1.y, angStart, startLabel, effColor, true);
        drawRelEndLabel(b2.x, b2.y, angEnd, endLabel, effColor, false);
    }

    ctx.fillStyle = effColor;
    safe.forEach((p, i) => {
        if (i > 0 && i < safe.length - 1) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    });
}

function drawStroke(stroke) {
    if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 2) return;
    ctx.beginPath();
    ctx.strokeStyle = stroke.color || '#333';
    ctx.lineWidth = stroke.width || 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    ctx.stroke();
}

const imageCache = new Map();
function hydrateImages(list) {
    (list || []).forEach(c => {
        if (c.type !== 'image' || !c.src || imageCache.has(c.id)) return;
        const img = new Image();
        img.onload = () => { imageCache.set(c.id, img); scheduleDraw(); };
        img.src = c.src;
    });
}
function compressImage(img, maxDim = 2048) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    if (scale === 1) return img.src;
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
}

const isResizable = (c) => c && (c.type === 'note' || c.type === 'shape' || c.type === 'image' || c.type === 'text');
const isRotatable = (c) => !!c;

function getHandles(comp) {
    if (!comp) return [];
    const result = [];
    const { w, h } = comp;
    const hs = HANDLE_R / State.camera.zoom;
    const rotOffset = ROTATE_OFFSET / State.camera.zoom;

    if (isResizable(comp)) {
        const localPoints = [
            { lx: 0, ly: 0, kind: 'resize', hx: 'nw' },
            { lx: w / 2, ly: 0, kind: 'resize', hx: 'n' },
            { lx: w, ly: 0, kind: 'resize', hx: 'ne' },
            { lx: w, ly: h / 2, kind: 'resize', hx: 'e' },
            { lx: w, ly: h, kind: 'resize', hx: 'se' },
            { lx: w / 2, ly: h, kind: 'resize', hx: 's' },
            { lx: 0, ly: h, kind: 'resize', hx: 'sw' },
            { lx: 0, ly: h / 2, kind: 'resize', hx: 'w' }
        ];
        localPoints.forEach(p => {
            const wp = localToWorld(comp, p.lx, p.ly);
            result.push({ ...p, x: wp.x, y: wp.y, size: hs });
        });
    }

    if (isRotatable(comp)) {
        const wp = localToWorld(comp, w / 2, -rotOffset);
        result.push({ kind: 'rotate', hx: 'rot', x: wp.x, y: wp.y, lx: w / 2, ly: -rotOffset, size: hs });
    }
    return result;
}

function findHandleAt(wx, wy) {
    if (State.interaction.selectedComponents.length !== 1) return null;
    const comp = getCompById(State.interaction.selectedComponents[0]);
    if (!comp) return null;
    const handles = getHandles(comp);
    const threshold = HANDLE_R / State.camera.zoom * 1.4;
    for (const h of handles) {
        if (Math.hypot(h.x - wx, h.y - wy) < threshold) {
            return { ...h, compId: comp.id };
        }
    }
    return null;
}

function drawHandles(comp) {
    const handles = getHandles(comp);
    const hs = HANDLE_R / State.camera.zoom;

    ctx.save();
    if (comp.rotation) {
        const cx = comp.x + comp.w / 2, cy = comp.y + comp.h / 2;
        ctx.translate(cx, cy);
        ctx.rotate(comp.rotation);
        ctx.translate(-cx, -cy);
    }
    ctx.strokeStyle = '#00BCD4';
    ctx.lineWidth = 1.2 / State.camera.zoom;
    ctx.setLineDash([6 / State.camera.zoom, 4 / State.camera.zoom]);
    ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    ctx.setLineDash([]);
    ctx.restore();

    const rotHandle = handles.find(h => h.kind === 'rotate');
    if (rotHandle) {
        const topCenter = localToWorld(comp, comp.w / 2, 0);
        ctx.beginPath();
        ctx.strokeStyle = '#00BCD4';
        ctx.lineWidth = 1.2 / State.camera.zoom;
        ctx.moveTo(topCenter.x, topCenter.y);
        ctx.lineTo(rotHandle.x, rotHandle.y);
        ctx.stroke();
    }

    handles.forEach(h => {
        if (h.kind === 'rotate') {
            ctx.beginPath();
            ctx.arc(h.x, h.y, hs, 0, Math.PI * 2);
            ctx.fillStyle = '#fff';
            ctx.fill();
            ctx.strokeStyle = '#00BCD4';
            ctx.lineWidth = 2 / State.camera.zoom;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(h.x, h.y, hs * 0.55, Math.PI * 0.15, Math.PI * 1.55);
            ctx.strokeStyle = '#00BCD4';
            ctx.lineWidth = 1.5 / State.camera.zoom;
            ctx.stroke();
        } else {
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#00BCD4';
            ctx.lineWidth = 1.5 / State.camera.zoom;
            ctx.fillRect(h.x - hs, h.y - hs, hs * 2, hs * 2);
            ctx.strokeRect(h.x - hs, h.y - hs, hs * 2, hs * 2);
        }
    });
}

function getCropHandlePoints(comp, r) {
    return [
        { x: comp.x + r.lx, y: comp.y + r.ly, kind: 'corner', idx: 0 },
        { x: comp.x + r.lx + r.lw / 2, y: comp.y + r.ly, kind: 'edge', idx: 0 },
        { x: comp.x + r.lx + r.lw, y: comp.y + r.ly, kind: 'corner', idx: 1 },
        { x: comp.x + r.lx + r.lw, y: comp.y + r.ly + r.lh / 2, kind: 'edge', idx: 1 },
        { x: comp.x + r.lx + r.lw, y: comp.y + r.ly + r.lh, kind: 'corner', idx: 2 },
        { x: comp.x + r.lx + r.lw / 2, y: comp.y + r.ly + r.lh, kind: 'edge', idx: 2 },
        { x: comp.x + r.lx, y: comp.y + r.ly + r.lh, kind: 'corner', idx: 3 },
        { x: comp.x + r.lx, y: comp.y + r.ly + r.lh / 2, kind: 'edge', idx: 3 }
    ];
}

function drawCropOverlay(comp) {
    const r = State.interaction.cropRect;
    if (!r) return;

    ctx.save();
    if (comp.rotation) {
        const cx = comp.x + comp.w / 2, cy = comp.y + comp.h / 2;
        ctx.translate(cx, cy);
        ctx.rotate(comp.rotation);
        ctx.translate(-cx, -cy);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.rect(comp.x, comp.y, comp.w, comp.h);
    ctx.rect(comp.x + r.lx, comp.y + r.ly, r.lw, r.lh);
    ctx.fill('evenodd');

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2 / State.camera.zoom;
    ctx.setLineDash([6 / State.camera.zoom, 4 / State.camera.zoom]);
    ctx.strokeRect(comp.x + r.lx, comp.y + r.ly, r.lw, r.lh);
    ctx.setLineDash([]);

    const hs = 5 / State.camera.zoom;
    const pts = getCropHandlePoints(comp, r);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1 / State.camera.zoom;
    pts.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, hs, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    });

    ctx.restore();
}

function drawAngleIndicator(comp) {
    const cx = comp.x + comp.w / 2;
    const cy = comp.y + comp.h / 2;
    const radius = Math.max(comp.w, comp.h) / 2 + 40 / State.camera.zoom;
    const rotDeg = ((comp.rotation || 0) * 180 / Math.PI + 360) % 360;
    const snappedDeg = Math.round(rotDeg / ROTATE_STEP_DEG) * ROTATE_STEP_DEG;
    const isSnapped = Math.abs(rotDeg - snappedDeg) <= ROTATE_SNAP_DEG &&
        (Math.abs(rotDeg) > 0.5);

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = isSnapped ? '#4CAF50' : 'rgba(0,188,212,0.4)';
    ctx.lineWidth = 1.5 / State.camera.zoom;
    ctx.setLineDash([4 / State.camera.zoom, 6 / State.camera.zoom]);
    ctx.stroke();
    ctx.setLineDash([]);

    const angleRad = (comp.rotation || 0) - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angleRad) * radius, cy + Math.sin(angleRad) * radius);
    ctx.strokeStyle = isSnapped ? '#4CAF50' : '#00BCD4';
    ctx.lineWidth = 2 / State.camera.zoom;
    ctx.stroke();

    for (let d = 0; d < 360; d += 45) {
        const a = (d - 90) * Math.PI / 180;
        const px = cx + Math.cos(a) * radius;
        const py = cy + Math.sin(a) * radius;
        ctx.beginPath();
        ctx.arc(px, py, 3 / State.camera.zoom, 0, Math.PI * 2);
        ctx.fillStyle = isSnapped && (d === snappedDeg % 360) ? '#4CAF50' : 'rgba(0,188,212,0.6)';
        ctx.fill();
    }

    const displayDeg = Math.round(rotDeg);
    const label = (isSnapped ? '🎯 ' : '') + displayDeg + '°';
    const lx = cx;
    const ly = cy - radius - 15 / State.camera.zoom;
    ctx.font = `bold ${14 / State.camera.zoom}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width;
    const pad = 8 / State.camera.zoom;
    const th = 22 / State.camera.zoom;
    ctx.fillStyle = isSnapped ? 'rgba(76,175,80,0.95)' : 'rgba(0,0,0,0.8)';
    ctx.beginPath();
    ctx.roundRect(lx - tw / 2 - pad, ly - th / 2, tw + pad * 2, th, 4 / State.camera.zoom);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, lx, ly);
}

function findPinAt(wx, wy) {
    const threshold = 12 / State.camera.zoom;
    for (const comp of components) {
        if (!comp || !Array.isArray(comp.pins)) continue;
        for (let pi = 0; pi < comp.pins.length; pi++) {
            const p = getPinPos(comp.id, pi);
            if (!p) continue;
            if (Math.hypot(p.x - wx, p.y - wy) < threshold) return { comp, pi };
        }
    }
    return null;
}

let mouseScreen = { x: 0, y: 0 };

function draw() {
    ctx.clearRect(0, 0, width, height);
    const isLight = document.body.classList.contains('light-theme');

    ctx.save();
    ctx.translate(State.camera.x, State.camera.y);
    ctx.scale(State.camera.zoom, State.camera.zoom);

    if (State.ui.showGrid) {
        ctx.strokeStyle = isLight ? '#e0e0e0' : '#222';
        ctx.lineWidth = 1 / State.camera.zoom;
        const sx = Math.floor(-State.camera.x / State.camera.zoom / GRID) * GRID;
        const sy = Math.floor(-State.camera.y / State.camera.zoom / GRID) * GRID;
        const ex = sx + width / State.camera.zoom + GRID * 2;
        const ey = sy + height / State.camera.zoom + GRID * 2;
        ctx.beginPath();
        for (let i = sx; i < ex; i += GRID) { ctx.moveTo(i, sy); ctx.lineTo(i, ey); }
        for (let i = sy; i < ey; i += GRID) { ctx.moveTo(sx, i); ctx.lineTo(ex, i); }
        ctx.stroke();
    }

    strokes.forEach(drawStroke);
    if (State.interaction.currentStroke) drawStroke(State.interaction.currentStroke);

    wires.forEach(w => {
        const p1 = getPinPos(w.c1, w.p1);
        const p2 = getPinPos(w.c2, w.p2);
        if (p1 && p2) {
            drawWirePath(
                [p1, ...(w.bends || []), p2],
                w.color || '#777',
                false,
                w.isDbRel === true,
                w.relType || '1:N',
                w.cableType || null
            );
        }
    });

    const renderOptions = {
        editingNote: State.ui.editingNote,
        cursorBlink: State.ui.cursorBlink,
        selectedComponents: State.interaction.selectedComponents,
        selectedPin: State.interaction.selectedPin
    };
    components.forEach(comp => {
        if (!comp || !Array.isArray(comp.pins)) return;
        try { renderComponent(comp, ctx, isLight, renderOptions); }
        catch (err) { console.warn('render error', comp && comp.id, err); }
    });

    if (State.interaction.selectedPin) {
        const start = getPinPos(State.interaction.selectedPin.id, State.interaction.selectedPin.pi);
        if (start) {
            const end = screenToWorld(mouseScreen.x, mouseScreen.y);
            drawWirePath([start, ...State.interaction.currentWirePoints, end], '#ffeb3b', true);
            const hoverPin = findPinAt(end.x, end.y);
            if (hoverPin && (hoverPin.comp.id !== State.interaction.selectedPin.id || hoverPin.pi !== State.interaction.selectedPin.pi)) {
                const p = getPinPos(hoverPin.comp.id, hoverPin.pi);
                if (p) {
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
                    ctx.strokeStyle = '#00e676';
                    ctx.lineWidth = 3;
                    ctx.stroke();
                }
            }
        }
    }

    if (State.interaction.marquee) {
        const m = State.interaction.marquee;
        const x1 = Math.min(m.x0, m.x1), y1 = Math.min(m.y0, m.y1);
        const w = Math.abs(m.x1 - m.x0), h = Math.abs(m.y1 - m.y0);
        ctx.fillStyle = 'rgba(0,188,212,0.1)';
        ctx.fillRect(x1, y1, w, h);
        ctx.strokeStyle = '#00BCD4';
        ctx.lineWidth = 1 / State.camera.zoom;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(x1, y1, w, h);
        ctx.setLineDash([]);
    }

    if (State.interaction.selectedComponents.length === 1 && !State.interaction.croppingComp) {
        const comp = getCompById(State.interaction.selectedComponents[0]);
        if (comp) drawHandles(comp);
    }

    if (State.interaction.croppingComp) {
        drawCropOverlay(State.interaction.croppingComp);
    }

    if (State.interaction.handleDrag && State.interaction.handleDrag.kind === 'rotate') {
        const comp = getCompById(State.interaction.handleDrag.compId);
        if (comp) drawAngleIndicator(comp);
    }

    ctx.restore();
}

/* ============================================================
 *  РЕДАКТОРЫ ПО ТИПУ
 * ============================================================ */

function openSingleFieldEditor(comp) {
    const sx = comp.x * State.camera.zoom + State.camera.x;
    const sy = comp.y * State.camera.zoom + State.camera.y;
    resInput.style.display = 'block';
    resInput.style.left = (sx + (comp.w * State.camera.zoom) / 2 - 35) + 'px';
    resInput.style.top = (sy - 40) + 'px';
    if (comp.type === 'battery_box') resInput.value = comp.value || '';
    else if (comp.type === 'toggle_switch') resInput.value = (comp.value1 || '1') + ',' + (comp.value2 || '0');
    else if (comp.value !== undefined) resInput.value = comp.value;
    else if (comp.voltage !== undefined) resInput.value = comp.voltage;
    else if (comp.label !== undefined) resInput.value = comp.label;
    resInput.focus();
    resInput.select();
}
function saveSingleFieldEditor(comp) {
    if (comp.type === 'resistor' || comp.type === 'cap_ceramic' || comp.type === 'cap_electrolytic') comp.value = resInput.value || '220';
    else if (comp.type === 'battery_box') comp.value = resInput.value;
    else if (comp.type === 'toggle_switch') {
        const parts = resInput.value.split(',');
        comp.value1 = parts[0] || ''; comp.value2 = parts[1] || '';
    }
    else if (comp.type === 'powerBus') comp.voltage = resInput.value || (comp.isVcc ? '+5V' : 'GND');
    else if (comp.type === 'button' || comp.type === 'button_4pin') comp.label = resInput.value || 'BTN';
}

function openTextEditor(comp) {
    const sx = comp.x * State.camera.zoom + State.camera.x;
    const sy = comp.y * State.camera.zoom + State.camera.y;
    resInput.style.display = 'block';
    resInput.style.left = sx + 'px';
    resInput.style.top = sy + 'px';
    resInput.style.width = Math.max(80, comp.w * State.camera.zoom) + 'px';
    resInput.value = comp.text || '';
    resInput.focus();
    resInput.select();
}
function saveTextEditor(comp) {
    comp.text = resInput.value;
}

function openLedEditor(comp) {
    deviceEditorComp = comp;
    const panel = document.getElementById('deviceEditorPanel');
    if (!panel) return;
    
    const colors = [
        { name: 'Красный', hex: '#f44336' },
        { name: 'Желтый', hex: '#FFEB3B' },
        { name: 'Зеленый', hex: '#4CAF50' },
        { name: 'Синий', hex: '#2196F3' }
    ];
    
    let colorHtml = '';
    colors.forEach(c => {
        const isActive = (comp.ledColor === c.hex || (!comp.ledColor && c.hex === '#f44336'));
        colorHtml += `<button class="btn led-color-btn" data-color="${c.hex}" style="border-left: 4px solid ${c.hex}; background: ${isActive ? 'var(--accent)' : 'var(--btn-dark)'}; color: ${isActive ? '#fff' : 'var(--text-dark)'};">${c.name}</button>`;
    });

    panel.querySelector('.device-body').innerHTML = `
        <label class="settings-label">Цвет светодиода</label>
        <div style="display:flex; flex-direction:column; gap:8px; margin-top:10px;">
            ${colorHtml}
        </div>
    `;

    panel.querySelectorAll('.led-color-btn').forEach(btn => {
        btn.onclick = () => {
            saveHistory();
            comp.ledColor = btn.dataset.color;
            comp.border = btn.dataset.color;
            scheduleDraw();
            closeDeviceEditor();
        };
    });

    const closeBtn = panel.querySelector('#devCloseBtn');
    if (closeBtn) closeBtn.onclick = closeDeviceEditor;

    panel.classList.add('open');
}

const EDITORS = {
    resistor:           { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    cap_ceramic:        { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    cap_electrolytic:   { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    battery_box:        { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    toggle_switch:      { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    powerBus:           { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    button:             { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    button_4pin:        { open: openSingleFieldEditor, save: saveSingleFieldEditor },
    text:               { open: openTextEditor, save: saveTextEditor },
    db_table:           { special: 'db' },
    net_router:         { special: 'net' },
    net_access_switch:  { special: 'net' },
    net_dc_switch:      { special: 'net' },
    net_hub:            { special: 'net' },
    net_ap:             { special: 'net' },
    net_firewall:       { special: 'net' },
    net_pc:             { special: 'device' },
    net_laptop:         { special: 'device' },
    net_server:         { special: 'device' },
    net_printer:        { special: 'device' },
    net_phone:          { special: 'device' },
    net_camera:         { special: 'device' },
    net_wan:            { special: 'device' },
    led:                { special: 'led' }
};

function openEditor(comp) {
    const ed = EDITORS[comp.type];
    if (!ed) return false;

    if (ed.special === 'db') { openDbEditor(comp); return true; }
    if (ed.special === 'net') { openNetEditor(comp); return true; }
    if (ed.special === 'device') { openDeviceEditor(comp); return true; }
    if (ed.special === 'led') { openLedEditor(comp); return true; } // Вызываем наш новый редактор

    State.ui.editingComp = comp;
    ed.open(comp);
    return true;
}

function closeEditor() {
    const comp = State.ui.editingComp;
    if (comp) {
        const ed = EDITORS[comp.type];
        if (ed && ed.save) ed.save(comp);
        State.ui.editingComp = null;
    }
    resInput.style.display = 'none';
    scheduleDraw();
}
resInput.addEventListener('blur', closeEditor);
resInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') closeEditor();
    if (e.key === 'Escape') { resInput.style.display = 'none'; State.ui.editingComp = null; scheduleDraw(); }
});

/* ---------- DB-редактор ---------- */
let dbEditorComp = null;
function openDbEditor(comp) {
    dbEditorComp = comp;
    const panel = document.getElementById('dbEditorPanel');
    if (!panel) return;
    renderDbEditor();
    panel.classList.add('open');
}
function renderDbEditor() {
    const panel = document.getElementById('dbEditorPanel');
    if (!panel || !dbEditorComp) return;
    const comp = dbEditorComp;
    const rowsHtml = comp.fields.map((f, i) => `
        <div class="db-row" data-idx="${i}">
            <input type="text" class="db-name" value="${escapeHtml(f.name)}" placeholder="имя">
            <input type="text" class="db-type" value="${escapeHtml(f.type)}" placeholder="тип">
            <button class="db-del" title="Удалить">✕</button>
        </div>
    `).join('');

    panel.querySelector('.db-body').innerHTML = `
        <label class="settings-label">Имя таблицы</label>
        <input type="text" id="dbTableName" class="filter-input" value="${escapeHtml(comp.tableName)}">
        <label class="settings-label" style="margin-top:12px;">Поля</label>
        <div class="db-fields">${rowsHtml}</div>
        <button class="btn" id="dbAddField" style="margin-top:8px;">+ Добавить поле</button>
        <button class="btn" id="dbSaveBtn" style="margin-top:8px;border-left:4px solid var(--accent);">Сохранить</button>
    `;

    panel.querySelector('#dbAddField').onclick = () => {
        comp.fields.push({ name: 'new_field', type: 'TEXT' });
        rebuildDbPins(comp);
        renderDbEditor();
    };
    panel.querySelectorAll('.db-del').forEach(btn => {
        btn.onclick = () => {
            const idx = parseInt(btn.closest('.db-row').dataset.idx, 10);
            comp.fields.splice(idx, 1);
            rebuildDbPins(comp);
            renderDbEditor();
        };
    });
    panel.querySelectorAll('.db-name').forEach(input => {
        input.oninput = (e) => {
            const idx = parseInt(input.closest('.db-row').dataset.idx, 10);
            comp.fields[idx].name = e.target.value;
            rebuildDbPins(comp);
        };
    });
    panel.querySelector('#dbSaveBtn').onclick = () => {
        saveHistory();
        comp.tableName = panel.querySelector('#dbTableName').value.trim() || 'new_table';
        const rows = panel.querySelectorAll('.db-row');
        const newFields = [];
        rows.forEach(row => {
            const name = row.querySelector('.db-name').value.trim();
            const type = row.querySelector('.db-type').value.trim() || 'TEXT';
            if (name) newFields.push({ name, type });
        });
        comp.fields = newFields;
        rebuildDbPins(comp);
        closeDbEditor();
    };
    const closeBtn = panel.querySelector('#dbCloseBtn');
    if (closeBtn) closeBtn.onclick = closeDbEditor;
}
function rebuildDbPins(comp) {
    comp.h = 28 + comp.fields.length * 24;
    comp.pins = makeDbPins(comp.fields, comp.w);
    scheduleDraw();
}
function closeDbEditor() {
    const panel = document.getElementById('dbEditorPanel');
    if (panel) panel.classList.remove('open');
    dbEditorComp = null;
    scheduleDraw();
}

/* ---------- Net-редактор (Сеть — настройка портов) ---------- */
let netEditorComp = null;
function openNetEditor(comp) {
    netEditorComp = comp;
    const panel = document.getElementById('netEditorPanel');
    if (!panel) return;
    renderNetEditor();
    panel.classList.add('open');
}
function renderNetEditor() {
    const panel = document.getElementById('netEditorPanel');
    if (!panel || !netEditorComp) return;
    const comp = netEditorComp;

    panel.querySelector('.net-body').innerHTML = `
        <label class="settings-label">Название</label>
        <input type="text" id="netLabel" class="filter-input" value="${escapeHtml(comp.label || '')}">
        <label class="settings-label" style="margin-top:10px;">IP-адрес</label>
        <input type="text" id="netIp" class="filter-input" value="${escapeHtml(comp.ip || '')}" placeholder="192.168.0.1">
        <label class="settings-label" style="margin-top:10px;">Маска подсети</label>
        <input type="text" id="netMask" class="filter-input" value="${escapeHtml(comp.mask || '')}" placeholder="255.255.255.0">
        <label class="settings-label" style="margin-top:10px;">Входных портов (IN)</label>
        <input type="number" id="netWan" class="filter-input" value="${comp.wanCount || 1}" min="0">
        <label class="settings-label" style="margin-top:10px;">Выходных портов (OUT)</label>
        <input type="number" id="netLan" class="filter-input" value="${comp.lanCount || 4}" min="0">
        <label class="settings-label" style="margin-top:10px;">Описание</label>
        <textarea id="netDescription" class="filter-input" rows="3" style="resize:vertical;font-family:inherit;">${escapeHtml(comp.description || '')}</textarea>
        <button class="btn" id="netSaveBtn" style="margin-top:12px;border-left:4px solid var(--accent);">Сохранить</button>
    `;

    panel.querySelector('#netSaveBtn').onclick = () => {
        saveHistory();
        comp.label = panel.querySelector('#netLabel').value.trim() || 'Устройство';
        comp.ip = panel.querySelector('#netIp').value.trim();
        comp.mask = panel.querySelector('#netMask').value.trim();
        comp.wanCount = Math.max(0, parseInt(panel.querySelector('#netWan').value, 10) || 0);
        comp.lanCount = Math.max(0, parseInt(panel.querySelector('#netLan').value, 10) || 0);
        comp.description = panel.querySelector('#netDescription').value;

        const baseW = (comp.type === 'net_dc_switch') ? 200 : (comp.type === 'net_access_switch' ? 180 : (comp.type === 'net_ap' ? 120 : 160));
        const baseH = (comp.type === 'net_hub' || comp.type === 'net_ap') ? 48 : 56;
        const { w, h } = calcNetSize(comp.wanCount, comp.lanCount, baseW, baseH);
        comp.w = w;
        comp.h = h;
        comp.pins = makeNetPins(comp.wanCount, comp.lanCount, comp.w, comp.h);

        closeNetEditor();
    };
    const closeBtn = panel.querySelector('#netCloseBtn');
    if (closeBtn) closeBtn.onclick = closeNetEditor;
}
function closeNetEditor() {
    const panel = document.getElementById('netEditorPanel');
    if (panel) panel.classList.remove('open');
    netEditorComp = null;
    scheduleDraw();
}

/* ---------- Device-редактор (Конечные устройства) ---------- */
let deviceEditorComp = null;
function openDeviceEditor(comp) {
    deviceEditorComp = comp;
    const panel = document.getElementById('deviceEditorPanel');
    if (!panel) return;
    renderDeviceEditor();
    panel.classList.add('open');
}
function renderDeviceEditor() {
    const panel = document.getElementById('deviceEditorPanel');
    if (!panel || !deviceEditorComp) return;
    const comp = deviceEditorComp;

    let phonePortHtml = '';
    if (comp.type === 'net_phone') {
        phonePortHtml = `
            <label class="settings-label" style="margin-top:10px; display:flex; align-items:center; gap:8px;">
                <input type="checkbox" id="devHasPcPort" ${comp.hasPcPort !== false ? 'checked' : ''} style="width:16px; height:16px;">
                Порт для подключения ПК (OUT)
            </label>
        `;
    }

    panel.querySelector('.device-body').innerHTML = `
        <label class="settings-label">Название</label>
        <input type="text" id="devLabel" class="filter-input" value="${escapeHtml(comp.label || '')}">
        <label class="settings-label" style="margin-top:10px;">IP-адрес</label>
        <input type="text" id="devIp" class="filter-input" value="${escapeHtml(comp.ip || '')}" placeholder="192.168.0.1">
        <label class="settings-label" style="margin-top:10px;">Маска подсети</label>
        <input type="text" id="devMask" class="filter-input" value="${escapeHtml(comp.mask || '')}" placeholder="255.255.255.0">
        ${phonePortHtml}
        <label class="settings-label" style="margin-top:10px;">Описание (не отображается на холсте)</label>
        <textarea id="devDescription" class="filter-input" rows="4" style="resize:vertical;font-family:inherit;">${escapeHtml(comp.description || '')}</textarea>
        <button class="btn" id="devSaveBtn" style="margin-top:12px;border-left:4px solid var(--accent);">Сохранить</button>
    `;

    panel.querySelector('#devSaveBtn').onclick = () => {
        saveHistory();
        comp.label = panel.querySelector('#devLabel').value.trim() || 'Устройство';
        comp.ip = panel.querySelector('#devIp').value.trim();
        comp.mask = panel.querySelector('#devMask').value.trim();
        comp.description = panel.querySelector('#devDescription').value;
        
        if (comp.type === 'net_phone') {
            const newHasPcPort = panel.querySelector('#devHasPcPort').checked;
            if (newHasPcPort !== comp.hasPcPort) {
                comp.hasPcPort = newHasPcPort;
                comp.h = comp.hasPcPort ? 100 : 70;
                comp.pins = makePhonePins(comp.w, comp.h, comp.hasPcPort);
                
                if (!comp.hasPcPort) {
                    wires = wires.filter(w => !(w.c1 === comp.id && w.p1 === 1) && !(w.c2 === comp.id && w.p2 === 1));
                }
            }
        }
        closeDeviceEditor();
    };
    const closeBtn = panel.querySelector('#devCloseBtn');
    if (closeBtn) closeBtn.onclick = closeDeviceEditor;
}
function closeDeviceEditor() {
    const panel = document.getElementById('deviceEditorPanel');
    if (panel) panel.classList.remove('open');
    deviceEditorComp = null;
    scheduleDraw();
}
function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}