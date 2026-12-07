/* ============================================================
 *  67 CAD — modes.js
 *  Логика режимов: перо, удаление, трассировка, move, хэндлы, обрезка
 * ============================================================ */

/* --- Перо --- */
function penDown(wp) {
    State.interaction.currentStroke = {
        points: [{ x: wp.x, y: wp.y }],
        color: State.interaction.penColor,
        width: State.interaction.penWidth
    };
    scheduleDraw();
}
function penMove(wp) {
    const s = State.interaction.currentStroke;
    if (!s) return;
    const last = s.points[s.points.length - 1];
    if (Math.hypot(wp.x - last.x, wp.y - last.y) > 2 / State.camera.zoom) {
        s.points.push({ x: wp.x, y: wp.y });
        scheduleDraw();
    }
}
function penUp() {
    const s = State.interaction.currentStroke;
    if (!s) return;
    if (s.points.length > 1) {
        saveHistory();
        strokes.push(s);
    }
    State.interaction.currentStroke = null;
    scheduleDraw();
}

/* --- Удаление --- */
function deleteDown(wp) {
    for (let si = strokes.length - 1; si >= 0; si--) {
        const s = strokes[si];
        for (let i = 0; i < s.points.length - 1; i++) {
            const a = s.points[i], b = s.points[i + 1];
            if (distToSegmentSq(wp.x, wp.y, a.x, a.y, b.x, b.y) < (10 / State.camera.zoom) ** 2) {
                saveHistory();
                strokes.splice(si, 1);
                scheduleDraw();
                return;
            }
        }
    }
    for (let wi = wires.length - 1; wi >= 0; wi--) {
        const w = wires[wi];
        const p1 = getPinPos(w.c1, w.p1);
        const p2 = getPinPos(w.c2, w.p2);
        if (!p1 || !p2) continue;
        const fullPath = [p1, ...(w.bends || []), p2];
        for (let j = 0; j < fullPath.length - 1; j++) {
            const a = fullPath[j], b = fullPath[j + 1];
            if (distToSegmentSq(wp.x, wp.y, a.x, a.y, b.x, b.y) < (10 / State.camera.zoom) ** 2) {
                saveHistory();
                wires.splice(wi, 1);
                scheduleDraw();
                return;
            }
        }
    }
    for (let ci = components.length - 1; ci >= 0; ci--) {
        const comp = components[ci];
        if (pointInComp(comp, wp.x, wp.y)) {
            saveHistory();
            components.splice(ci, 1);
            wires = wires.filter(w => w.c1 !== comp.id && w.c2 !== comp.id);
            State.interaction.selectedComponents = [];
            scheduleDraw();
            return;
        }
    }
}

/* --- Трассировка --- */
function drawDown(wp, e) {
    if (e.detail === 2) {
        for (let ci = components.length - 1; ci >= 0; ci--) {
            const comp = components[ci];
            if (comp.type === 'note' && pointInComp(comp, wp.x, wp.y)) {
                saveHistory();
                State.ui.editingNote = comp;
                State.ui.noteEditSnapshot = comp.text;
                startCursorBlink();
                scheduleDraw();
                return;
            }
        }
        for (let ci = components.length - 1; ci >= 0; ci--) {
            const comp = components[ci];
            if (comp.type === 'text' && pointInComp(comp, wp.x, wp.y)) {
                saveHistory();
                State.ui.editingNote = comp;
                State.ui.noteEditSnapshot = comp.text;
                startCursorBlink();
                scheduleDraw();
                return;
            }
        }
    }

    for (let wi = 0; wi < wires.length; wi++) {
        const w = wires[wi];
        if (!Array.isArray(w.bends)) continue;
        for (let bi = 0; bi < w.bends.length; bi++) {
            const b = w.bends[bi];
            if (!b || typeof b.x !== 'number' || typeof b.y !== 'number') continue;
            if (Math.hypot(b.x - wp.x, b.y - wp.y) < 10 / State.camera.zoom) {
                State.interaction.draggedBend = { wi, bi };
                State.interaction.pendingHistory = true;
                return;
            }
        }
    }

    const hoverPin = findPinAt(wp.x, wp.y);
    if (hoverPin) {
        const { comp, pi } = hoverPin;
        if (State.interaction.selectedPin) {
            if (State.interaction.selectedPin.id !== comp.id || State.interaction.selectedPin.pi !== pi) {
                saveHistory();

                const fromComp = getCompById(State.interaction.selectedPin.id);
                const toComp = comp;
                const isDbRel = (fromComp && fromComp.type === 'db_table') ||
                                (toComp && toComp.type === 'db_table');

                wires.push({
                    c1: State.interaction.selectedPin.id,
                    p1: State.interaction.selectedPin.pi,
                    c2: comp.id,
                    p2: pi,
                    bends: [...State.interaction.currentWirePoints],
                    color: State.ui.currentWireColor,
                    isDbRel: isDbRel,
                    relType: isDbRel ? (State.interaction.pendingRelType || '1:N') : undefined,
                    cableType: State.ui.currentCableType || null
                });

                State.interaction.pendingRelType = null;
            }
            State.interaction.selectedPin = null;
            State.interaction.currentWirePoints = [];
        } else {
            State.interaction.selectedPin = { id: comp.id, pi };
            State.interaction.currentWirePoints = [];
        }
        scheduleDraw();
        return;
    }

    if (State.interaction.selectedPin) {
        State.interaction.currentWirePoints.push(wp);
        scheduleDraw();
        return;
    }
}
function drawMove(wp) {
    if (State.interaction.draggedBend) {
        if (State.interaction.pendingHistory) {
            saveHistory();
            State.interaction.pendingHistory = false;
        }
        const db = State.interaction.draggedBend;
        const w = wires[db.wi];
        if (w && Array.isArray(w.bends) && w.bends[db.bi]) {
            w.bends[db.bi].x = wp.x;
            w.bends[db.bi].y = wp.y;
        }
        scheduleDraw();
        return true;
    }
    return false;
}

/* --- Move-режим --- */
function moveDown(wp, e) {
    const handle = findHandleAt(wp.x, wp.y);
    if (handle) {
        const comp = getCompById(handle.compId);
        if (comp) {
            if (handle.kind === 'rotate') {
                const cx = comp.x + comp.w / 2;
                const cy = comp.y + comp.h / 2;
                State.interaction.handleDrag = {
                    kind: 'rotate',
                    compId: comp.id,
                    startAngle: Math.atan2(wp.y - cy, wp.x - cx),
                    startRotation: comp.rotation || 0,
                    cx, cy
                };
            } else {
                State.interaction.handleDrag = {
                    kind: 'resize',
                    hx: handle.hx,
                    compId: comp.id,
                    startComp: { x: comp.x, y: comp.y, w: comp.w, h: comp.h, rotation: comp.rotation || 0 },
                    startLocal: worldToLocal(comp, wp.x, wp.y),
                    startWorld: { x: wp.x, y: wp.y }
                };
            }
            State.interaction.handleDrag._historySaved = false;
            return;
        }
    }

    let clickedComp = null;
    for (let ci = components.length - 1; ci >= 0; ci--) {
        const comp = components[ci];
        if (pointInComp(comp, wp.x, wp.y)) {
            clickedComp = comp;
            break;
        }
    }

    if (clickedComp) {
        if (clickedComp.type === 'image' && e.detail === 2) {
            enterCropMode(clickedComp);
            return;
        }

        if (e.shiftKey) {
            const idx = State.interaction.selectedComponents.indexOf(clickedComp.id);
            if (idx > -1) State.interaction.selectedComponents.splice(idx, 1);
            else State.interaction.selectedComponents.push(clickedComp.id);
            scheduleDraw();
            return;
        }

        if (!State.interaction.selectedComponents.includes(clickedComp.id)) {
            State.interaction.selectedComponents = [clickedComp.id];
        }
        State.interaction.isDraggingSelection = true;
        State.interaction.dragStartX = wp.x;
        State.interaction.dragStartY = wp.y;
        State.interaction.pendingHistory = true;
        State.interaction.compStartPositions = State.interaction.selectedComponents.map(id => {
            const c = getCompById(id);
            return { id: c.id, x: c.x, y: c.y };
        });
        scheduleDraw();
        return;
    }

    if (!e.shiftKey) {
        State.interaction.selectedComponents = [];
        State.interaction.marquee = { x0: wp.x, y0: wp.y, x1: wp.x, y1: wp.y };
        scheduleDraw();
    }
}
function moveMove(wp) {
    if (State.interaction.handleDrag) {
        const d = State.interaction.handleDrag;
        const comp = getCompById(d.compId);
        if (!comp) return true;

        if (d._historySaved !== true) {
            saveHistory();
            d._historySaved = true;
        }

        if (d.kind === 'rotate') {
            const angle = Math.atan2(wp.y - d.cy, wp.x - d.cx);
            let newRot = d.startAngle ? (d.startRotation + (angle - d.startAngle)) : d.startRotation;
            newRot = snapAngle(newRot);
            comp.rotation = normalizeAngle(newRot);
            scheduleDraw();
            return true;
        }

        if (d.kind === 'resize') {
            if (!isResizable(comp)) return true;
            const local = worldToLocal(comp, wp.x, wp.y);
            const sc = d.startComp;
            let nx = sc.x, ny = sc.y, nw = sc.w, nh = sc.h;

            const hx = d.hx;
            if (hx.includes('w')) { nx = comp.x + local.lx; nw = (sc.x + sc.w) - nx; }
            if (hx.includes('e')) { nw = local.lx; }
            if (hx.includes('n')) { ny = comp.y + local.ly; nh = (sc.y + sc.h) - ny; }
            if (hx.includes('s')) { nh = local.ly; }

            const minW = comp.type === 'note' ? 100 : (comp.type === 'text' ? 40 : 20);
            const minH = comp.type === 'note' ? 50 : (comp.type === 'text' ? 20 : 20);

            if (hx.includes('w')) { if (nw < minW) { nx = sc.x + sc.w - minW; nw = minW; } }
            if (hx.includes('e')) { if (nw < minW) nw = minW; }
            if (hx.includes('n')) { if (nh < minH) { ny = sc.y + sc.h - minH; nh = minH; } }
            if (hx.includes('s')) { if (nh < minH) nh = minH; }

            comp.x = snap(nx);
            comp.y = snap(ny);
            comp.w = snap(nw);
            comp.h = snap(nh);
            scheduleDraw();
            return true;
        }
    }

    if (State.interaction.isDraggingSelection === true) {
        const dx = wp.x - State.interaction.dragStartX;
        const dy = wp.y - State.interaction.dragStartY;
        if (State.interaction.pendingHistory && Math.hypot(dx, dy) > 2) {
            saveHistory();
            State.interaction.pendingHistory = false;
        }
        State.interaction.compStartPositions.forEach(start => {
            const comp = getCompById(start.id);
            if (comp) {
                comp.x = snap(start.x + dx);
                comp.y = snap(start.y + dy);
            }
        });
        scheduleDraw();
        return true;
    } else if (State.interaction.marquee) {
        State.interaction.marquee.x1 = wp.x;
        State.interaction.marquee.y1 = wp.y;
        scheduleDraw();
        return true;
    } else if (State.interaction.selectedPin) {
        scheduleDraw();
        return true;
    }
    return false;
}
function moveUp(wp, dist) {
    if (State.interaction.isDraggingSelection === true && State.interaction.compStartPositions.length === 1) {
        const comp = getCompById(State.interaction.compStartPositions[0].id);
        if (!comp) return;
        if (dist < 5) {
            openEditor(comp);
        }
    }
}

/* --- Обрезка --- */
function enterCropMode(comp) {
    State.interaction.croppingComp = comp;
    State.interaction.selectedComponents = [];
    const cc = comp.crop || { x: 0, y: 0, w: 1, h: 1 };
    State.interaction.cropRect = {
        lx: cc.x * comp.w,
        ly: cc.y * comp.h,
        lw: cc.w * comp.w,
        lh: cc.h * comp.h
    };
    State.interaction.cropDrag = null;
    scheduleDraw();
}
function exitCropMode(apply) {
    const comp = State.interaction.croppingComp;
    if (comp && apply) {
        const r = State.interaction.cropRect;
        if (r && r.lw > 5 && r.lh > 5) {
            saveHistory();
            const oldW = comp.w, oldH = comp.h;
            comp.crop = {
                x: r.lx / oldW,
                y: r.ly / oldH,
                w: r.lw / oldW,
                h: r.lh / oldH
            };
            comp.x += r.lx;
            comp.y += r.ly;
            comp.w = r.lw;
            comp.h = r.lh;
        }
    }
    State.interaction.croppingComp = null;
    State.interaction.cropRect = null;
    State.interaction.cropDrag = null;
    scheduleDraw();
}
function findCropHandleAt(comp, wx, wy) {
    const r = State.interaction.cropRect;
    if (!r) return null;
    const threshold = 10 / State.camera.zoom;
    const local = worldToLocal(comp, wx, wy);
    const localPts = [
        { x: r.lx, y: r.ly, kind: 'corner', idx: 0 },
        { x: r.lx + r.lw / 2, y: r.ly, kind: 'edge', idx: 0 },
        { x: r.lx + r.lw, y: r.ly, kind: 'corner', idx: 1 },
        { x: r.lx + r.lw, y: r.ly + r.lh / 2, kind: 'edge', idx: 1 },
        { x: r.lx + r.lw, y: r.ly + r.lh, kind: 'corner', idx: 2 },
        { x: r.lx + r.lw / 2, y: r.ly + r.lh, kind: 'edge', idx: 2 },
        { x: r.lx, y: r.ly + r.lh, kind: 'corner', idx: 3 },
        { x: r.lx, y: r.ly + r.lh / 2, kind: 'edge', idx: 3 }
    ];
    for (const p of localPts) {
        if (Math.hypot(p.x - local.lx, p.y - local.ly) < threshold) {
            return p;
        }
    }
    if (local.lx > r.lx && local.lx < r.lx + r.lw && local.ly > r.ly && local.ly < r.ly + r.lh) {
        return { kind: 'move', idx: -1 };
    }
    return null;
}
function cropDown(wp) {
    const comp = State.interaction.croppingComp;
    if (!comp) return;
    const handle = findCropHandleAt(comp, wp.x, wp.y);
    if (handle) {
        State.interaction.cropDrag = {
            kind: handle.kind,
            idx: handle.idx,
            startLocal: worldToLocal(comp, wp.x, wp.y),
            startRect: { ...State.interaction.cropRect }
        };
        return;
    }
    exitCropMode(false);
}
function cropMove(wp) {
    if (!State.interaction.cropDrag || !State.interaction.croppingComp) return false;
    const comp = State.interaction.croppingComp;
    const d = State.interaction.cropDrag;
    const cur = worldToLocal(comp, wp.x, wp.y);
    const r = State.interaction.cropRect;
    const sr = d.startRect;
    const dx = cur.lx - d.startLocal.lx;
    const dy = cur.ly - d.startLocal.ly;

    if (d.kind === 'move') {
        r.lx = Math.max(0, Math.min(comp.w - sr.lw, sr.lx + dx));
        r.ly = Math.max(0, Math.min(comp.h - sr.lh, sr.ly + dy));
    } else if (d.kind === 'corner') {
        if (d.idx === 0) {
            r.lx = Math.max(0, sr.lx + dx);
            r.ly = Math.max(0, sr.ly + dy);
            r.lw = Math.max(10, sr.lw - (r.lx - sr.lx));
            r.lh = Math.max(10, sr.lh - (r.ly - sr.ly));
        } else if (d.idx === 1) {
            r.lw = Math.max(10, sr.lw + dx);
            r.ly = Math.max(0, sr.ly + dy);
            r.lh = Math.max(10, sr.lh - (r.ly - sr.ly));
        } else if (d.idx === 2) {
            r.lw = Math.max(10, sr.lw + dx);
            r.lh = Math.max(10, sr.lh + dy);
        } else if (d.idx === 3) {
            r.lx = Math.max(0, sr.lx + dx);
            r.lw = Math.max(10, sr.lw - (r.lx - sr.lx));
            r.lh = Math.max(10, sr.lh + dy);
        }
        if (r.lx + r.lw > comp.w) r.lw = comp.w - r.lx;
        if (r.ly + r.lh > comp.h) r.lh = comp.h - r.ly;
    } else if (d.kind === 'edge') {
        if (d.idx === 0) { r.ly = Math.max(0, sr.ly + dy); r.lh = Math.max(10, sr.lh - (r.ly - sr.ly)); }
        else if (d.idx === 1) { r.lw = Math.max(10, sr.lw + dx); if (r.lx + r.lw > comp.w) r.lw = comp.w - r.lx; }
        else if (d.idx === 2) { r.lh = Math.max(10, sr.lh + dy); if (r.ly + r.lh > comp.h) r.lh = comp.h - r.ly; }
        else if (d.idx === 3) { r.lx = Math.max(0, sr.lx + dx); r.lw = Math.max(10, sr.lw - (r.lx - sr.lx)); }
    }
    scheduleDraw();
    return true;
}