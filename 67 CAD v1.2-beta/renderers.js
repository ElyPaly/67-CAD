/* ============================================================
 *  67 CAD — renderers.js
 *  Функции отрисовки компонентов + хелперы.
 * ============================================================ */

function drawDisplaySegments(comp, ctx) {
    const padding = 15, digitWidth = 30, gap = 12, digitHeight = 65;
    const startX = comp.x + padding, startY = comp.y + 38;
    const onColor = '#ff3333', chamfer = 5, hThick = 6, vThick = 6;
    for (let i = 0; i < 4; i++) {
        let dx = startX + i * (digitWidth + gap);
        ctx.fillStyle = onColor;
        ctx.beginPath(); ctx.moveTo(dx + chamfer, startY); ctx.lineTo(dx + digitWidth - chamfer, startY); ctx.lineTo(dx + digitWidth - chamfer - 1, startY + hThick); ctx.lineTo(dx + chamfer + 1, startY + hThick); ctx.fill();
        ctx.beginPath(); ctx.moveTo(dx, startY + chamfer); ctx.lineTo(dx + vThick, startY + chamfer + 1); ctx.lineTo(dx + vThick, startY + (digitHeight / 2) - chamfer - 1); ctx.lineTo(dx, startY + (digitHeight / 2) - chamfer); ctx.fill();
        ctx.beginPath(); ctx.moveTo(dx + digitWidth, startY + chamfer); ctx.lineTo(dx + digitWidth - vThick, startY + chamfer + 1); ctx.lineTo(dx + digitWidth - vThick, startY + (digitHeight / 2) - chamfer - 1); ctx.lineTo(dx + digitWidth, startY + (digitHeight / 2) - chamfer); ctx.fill();
        ctx.beginPath(); ctx.moveTo(dx + vThick, startY + (digitHeight / 2) - hThick / 2); ctx.lineTo(dx + digitWidth - vThick, startY + (digitHeight / 2) - hThick / 2); ctx.lineTo(dx + digitWidth - chamfer, startY + (digitHeight / 2) + hThick / 2); ctx.lineTo(dx + chamfer, startY + (digitHeight / 2) + hThick / 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(dx, startY + (digitHeight / 2) + chamfer); ctx.lineTo(dx + vThick, startY + (digitHeight / 2) + chamfer + 1); ctx.lineTo(dx + vThick, startY + digitHeight - chamfer - 1); ctx.lineTo(dx, startY + digitHeight - chamfer); ctx.fill();
        ctx.beginPath(); ctx.moveTo(dx + digitWidth, startY + (digitHeight / 2) + chamfer); ctx.lineTo(dx + digitWidth - vThick, startY + (digitHeight / 2) + chamfer + 1); ctx.lineTo(dx + digitWidth - vThick, startY + digitHeight - chamfer - 1); ctx.lineTo(dx + digitWidth, startY + digitHeight - chamfer); ctx.fill();
        ctx.beginPath(); ctx.moveTo(dx + chamfer, startY + digitHeight); ctx.lineTo(dx + digitWidth - chamfer, startY + digitHeight); ctx.lineTo(dx + digitWidth - chamfer - 1, startY + digitHeight - hThick); ctx.lineTo(dx + chamfer + 1, startY + digitHeight - hThick); ctx.fill();
        ctx.beginPath(); ctx.arc(dx + digitWidth + 4, startY + digitHeight - 2, 4, 0, Math.PI * 2); ctx.fill();
    }
}

function wrapText(ctx, text, maxWidth) {
    const out = [];
    for (const para of String(text).split('\n')) {
        if (para === '') { out.push(''); continue; }
        let line = '';
        for (const word of para.split(' ')) {
            const test = line ? line + ' ' + word : word;
            if (ctx.measureText(test).width > maxWidth && line) {
                out.push(line); line = word;
            } else { line = test; }
        }
        out.push(line);
    }
    return out;
}

function drawPinText(ctx, text, x, y, side, isLight, compType) {
    ctx.fillStyle = isLight ? '#333' : '#ddd';
    ctx.font = 'bold 10px monospace';

    if (side === 'left') {
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(text, x + 8, y);
    } else if (side === 'right') {
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillText(text, x - 8, y);
    } else if (side === 'top') {
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(text, x, y + 6);
    } else if (side === 'bottom') {
        if (compType === 'net_ap' || compType === 'net_phone') {
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            ctx.fillText(text, x, y - 8);
        } else {
            ctx.save();
            ctx.translate(x, y - 8);
            ctx.rotate(-Math.PI / 2);
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(text, 0, 0);
            ctx.restore();
        }
    }
}

function drawIpUnderLabel(comp, ctx) {
    if (!comp.ip) return;
    ctx.save();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center'; 
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(79,195,247,0.95)';
    ctx.fillText(comp.ip, comp.x + comp.w / 2, comp.y + 38); 
    ctx.restore();
}

function drawIpInside(comp, ctx) {
    if (!comp.ip) return;
    ctx.save();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(79,195,247,0.95)';
    ctx.fillText(comp.ip, comp.x + comp.w / 2, comp.y + comp.h + 8); 
    ctx.restore();
}

function drawCiscoBlock(comp, ctx) {
    const radius = 8;
    
    let grad = ctx.createLinearGradient(comp.x, comp.y, comp.x, comp.y + comp.h);
    grad.addColorStop(0, comp.color);
    grad.addColorStop(1, comp.border);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;

    ctx.beginPath();
    ctx.roundRect(comp.x, comp.y, comp.w, comp.h, radius);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(comp.x, comp.y, comp.w, comp.h, radius);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(comp.x + 1, comp.y + 1, comp.w - 2, comp.h - 2, radius - 1);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 22);

    drawIpUnderLabel(comp, ctx);
}

const COMPONENT_RENDERERS = {
    _default(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 6); ctx.fill(); ctx.stroke();
    },
    arduino(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 25);
    },
    display(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 6); ctx.fill(); ctx.stroke();
        drawDisplaySegments(comp, ctx);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 20);
    },
    resistor(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#000'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
        ctx.fillText(comp.value, comp.x + comp.w / 2, comp.y + 21);
    },
    cap_ceramic(comp, ctx) {
        ctx.fillStyle = '#d6a25b'; ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
        ctx.strokeStyle = '#fff'; ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
        ctx.fillStyle = '#000'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText(comp.value, comp.x + comp.w / 2, comp.y + comp.h / 2 + 4);
    },
    cap_electrolytic(comp, ctx) {
        ctx.fillStyle = '#2c3e50'; ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
        ctx.fillStyle = '#fff'; ctx.fillRect(comp.x + comp.w - 10, comp.y, 10, comp.h);
        ctx.fillStyle = '#000'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
        ctx.fillText(comp.value, comp.x + comp.w / 2 - 5, comp.y + comp.h / 2 + 4);
        ctx.fillStyle = '#ff4d4d'; ctx.fillText('+', comp.x + 5, comp.y + 10);
    },
    transistor_pnp(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff8a80'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + comp.h / 2 + 5);
    },
    transistor_npn(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8ab4f8'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + comp.h / 2 + 5);
    },
    button(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(comp.label || 'BTN', comp.x + comp.w / 2, comp.y + comp.h / 2 + 3);
    },
    button_4pin(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.strokeStyle = '#ccc'; ctx.lineWidth = 2;
        ctx.moveTo(comp.x + 15, comp.y + 10); ctx.lineTo(comp.x + comp.w - 15, comp.y + comp.h - 10);
        ctx.moveTo(comp.x + comp.w - 15, comp.y + 10); ctx.lineTo(comp.x + 15, comp.y + comp.h - 10);
        ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(comp.label || 'BTN', comp.x + comp.w / 2, comp.y + comp.h / 2 + 3);
    },
    speaker(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SPEAKER', comp.x + comp.w / 2, comp.y + comp.h / 2 + 4);
    },
    jumper(comp, ctx) {
        ctx.beginPath(); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = comp.color;
        ctx.moveTo(comp.x, comp.y + 5); ctx.lineTo(comp.x + comp.w, comp.y + 5); ctx.stroke();
        ctx.beginPath(); ctx.fillStyle = '#e6c229';
        ctx.arc(comp.x, comp.y + 5, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(comp.x + comp.w, comp.y + 5, 6, 0, Math.PI * 2); ctx.fill();
    },
    led(comp, ctx) {
        const cx = comp.x + comp.w / 2, cy = comp.y + comp.h / 2, r = comp.w / 2;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = comp.ledColor; ctx.shadowColor = comp.ledColor; ctx.shadowBlur = 15; ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.shadowColor = comp.ledColor; ctx.shadowBlur = 12; ctx.strokeStyle = comp.border; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    },
    tp4056(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('TP4056', comp.x + 30, comp.y + comp.h / 2);
        ctx.fillStyle = '#ffca28';
        const pinYs = [7.5, 20, 32.5, 45];
        const pinNames = ['OUT+', 'B+', 'B-', 'OUT-'];
        pinYs.forEach((y, index) => {
            ctx.fillRect(comp.x + comp.w - 15, comp.y + y - 2, 10, 4);
            ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'right';
            ctx.fillText(pinNames[index], comp.x + comp.w - 20, comp.y + y);
            ctx.fillStyle = '#ffca28';
        });
    },
    arc_generator(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(comp.x + comp.w / 2 + 5, comp.y + 12);
        ctx.lineTo(comp.x + comp.w / 2 - 5, comp.y + 25); ctx.lineTo(comp.x + comp.w / 2 + 5, comp.y + 25);
        ctx.lineTo(comp.x + comp.w / 2 - 5, comp.y + 38); ctx.stroke();
    },
    battery_box(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#222'; ctx.fillRect(comp.x + 5, comp.y + 8, comp.w - 10, comp.h - 16);
        ctx.strokeStyle = '#aaa'; ctx.lineWidth = 1; ctx.strokeRect(comp.x + 5, comp.y + 8, comp.w - 10, comp.h - 16);
        if (comp.value) {
            ctx.fillStyle = '#fff'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(comp.value, comp.x + comp.w / 2, comp.y + comp.h / 2);
        }
    },
    toggle_switch(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#222'; ctx.fillRect(comp.x + 5, comp.y + 5, comp.w - 10, comp.h - 10);
        ctx.fillStyle = '#ccc'; ctx.fillRect(comp.x + comp.w / 2 - 4, comp.y + 8, 8, comp.h - 16);
        ctx.fillStyle = '#222'; ctx.fillRect(comp.x + 7, comp.y + 8, 12, comp.h - 16);
        ctx.fillRect(comp.x + comp.w - 19, comp.y + 8, 12, comp.h - 16);
        ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.strokeRect(comp.x + 7, comp.y + 8, 12, comp.h - 16);
        ctx.strokeRect(comp.x + comp.w - 19, comp.y + 8, 12, comp.h - 16);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (comp.value1) ctx.fillText(comp.value1, comp.x + 13, comp.y + comp.h / 2);
        if (comp.value2) ctx.fillText(comp.value2, comp.x + comp.w - 13, comp.y + comp.h / 2);
    },
    plug(comp, ctx) {
        const isLight = document.body.classList.contains('light-theme');
        const borderColor = isLight ? '#000' : '#fff';
        ctx.beginPath(); ctx.roundRect(comp.x + 5, comp.y + 10, comp.w - 10, comp.h - 15, 2);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = borderColor; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.beginPath(); ctx.strokeStyle = borderColor; ctx.lineWidth = 3; ctx.lineCap = 'butt';
        ctx.moveTo(comp.x + 13, comp.y + 10); ctx.lineTo(comp.x + 13, comp.y - 10);
        ctx.moveTo(comp.x + comp.w - 13, comp.y + 10); ctx.lineTo(comp.x + comp.w - 13, comp.y - 10); ctx.stroke();
    },
    junction(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
    },
    powerBus(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = comp.isVcc ? '#ff8a80' : '#8bc34a'; 
        ctx.font = 'bold 11px monospace'; 
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(comp.voltage, comp.x + comp.w / 2, comp.y + comp.h / 2);
    },
    shape(comp, ctx) {
        const { x, y, w, h } = comp;
        ctx.beginPath();
        switch (comp.shapeKind) {
            case 'circle': ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2); break;
            case 'triangle': ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break;
            case 'line': ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); break;
            case 'arrow': {
                ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke();
                const angle = Math.atan2(h, w); const ah = 12;
                ctx.beginPath(); ctx.moveTo(x + w, y + h);
                ctx.lineTo(x + w - ah * Math.cos(angle - Math.PI / 6), y + h - ah * Math.sin(angle - Math.PI / 6));
                ctx.moveTo(x + w, y + h); ctx.lineTo(x + w - ah * Math.cos(angle + Math.PI / 6), y + h - ah * Math.sin(angle + Math.PI / 6)); break;
            }
            case 'diamond': ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath(); break;
            case 'star': {
                const cx = x + w / 2, cy = y + h / 2; const outer = Math.min(w, h) / 2; const inner = outer * 0.4;
                for (let i = 0; i < 10; i++) {
                    const r = i % 2 === 0 ? outer : inner; const a = -Math.PI / 2 + i * Math.PI / 5;
                    const px = cx + r * Math.cos(a); const py = cy + r * Math.sin(a);
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                } ctx.closePath(); break;
            }
            case 'hexagon': {
                const cx = x + w / 2, cy = y + h / 2;
                const r = Math.min(w, h) / 2;
                for (let i = 0; i < 6; i++) {
                    const a = -Math.PI / 2 + i * Math.PI / 3;
                    const px = cx + r * Math.cos(a);
                    const py = cy + r * Math.sin(a);
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath(); break;
            }
            case 'pentagon': {
                const cx = x + w / 2, cy = y + h / 2;
                const r = Math.min(w, h) / 2;
                for (let i = 0; i < 5; i++) {
                    const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
                    const px = cx + r * Math.cos(a);
                    const py = cy + r * Math.sin(a);
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath(); break;
            }
            case 'parallelogram': {
                const sk = w * 0.2;
                ctx.moveTo(x + sk, y);
                ctx.lineTo(x + w, y);
                ctx.lineTo(x + w - sk, y + h);
                ctx.lineTo(x, y + h);
                ctx.closePath(); break;
            }
            case 'cylinder': {
                const rx = w / 2, ry = h * 0.15;
                ctx.ellipse(x + rx, y + ry, rx, ry, 0, 0, Math.PI * 2);
                ctx.moveTo(x, y + ry);
                ctx.lineTo(x, y + h - ry);
                ctx.ellipse(x + rx, y + h - ry, rx, ry, 0, Math.PI, 0, true);
                ctx.lineTo(x + w, y + ry);
                break;
            }
            default: ctx.roundRect(x, y, w, h, 4);
        }
        if (comp.dash) ctx.setLineDash([8, 5]);
        if (comp.fill && comp.fill !== 'transparent') { ctx.fillStyle = comp.fill; ctx.fill(); }
        ctx.strokeStyle = comp.border; ctx.lineWidth = comp.strokeWidth || 2; ctx.stroke();
        ctx.setLineDash([]);
    },
    image(comp, ctx) {
        const img = (typeof imageCache !== 'undefined') ? imageCache.get(comp.id) : null;
        const crop = comp.crop || { x: 0, y: 0, w: 1, h: 1 };
        if (img && img.complete && img.naturalWidth > 0) {
            const sx = crop.x * img.naturalWidth, sy = crop.y * img.naturalHeight;
            const sw = crop.w * img.naturalWidth, sh = crop.h * img.naturalHeight;
            ctx.drawImage(img, sx, sy, sw, sh, comp.x, comp.y, comp.w, comp.h);
        } else {
            ctx.fillStyle = '#e0e0e0'; ctx.fillRect(comp.x, comp.y, comp.w, comp.h);
            ctx.fillStyle = '#888'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('Изображение', comp.x + comp.w / 2, comp.y + comp.h / 2);
        }
        ctx.strokeStyle = comp.border; ctx.lineWidth = 1; ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
    },
    note(comp, ctx, isLight, editingNote, cursorBlink) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = comp.color || '#fff8e1';
        ctx.beginPath();
        ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4);
        ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

        ctx.strokeStyle = comp.border || '#f0b400';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#f0b400';
        ctx.beginPath();
        ctx.moveTo(comp.x + comp.w, comp.y + comp.h);
        ctx.lineTo(comp.x + comp.w - 16, comp.y + comp.h);
        ctx.lineTo(comp.x + comp.w, comp.y + comp.h - 16);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#5a4300';
        ctx.font = `${comp.fontSize || 13}px sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.save();
        ctx.beginPath();
        ctx.rect(comp.x, comp.y, comp.w, comp.h);
        ctx.clip();
        const lines = wrapText(ctx, comp.text || '', comp.w - 20);
        lines.forEach((line, i) => {
            ctx.fillText(line, comp.x + 10, comp.y + 10 + (comp.fontSize || 13) + i * ((comp.fontSize || 13) + 4));
        });
        if (editingNote === comp && cursorBlink) {
            const lastLine = lines[lines.length - 1] || '';
            const lastY = comp.y + 10 + (comp.fontSize || 13) + (lines.length - 1) * ((comp.fontSize || 13) + 4);
            const tw = ctx.measureText(lastLine).width;
            ctx.fillStyle = '#5a4300';
            ctx.fillRect(comp.x + 10 + tw + 2, lastY - (comp.fontSize || 13) + 2, 2, comp.fontSize || 13);
        }
        ctx.restore();
        ctx.restore();
    },
    text(comp, ctx, isLight, editingNote, cursorBlink) {
        ctx.save();
        ctx.fillStyle = comp.fontColor || (isLight ? '#2b2b2b' : '#e0e0e0');
        ctx.font = `${comp.fontSize || 16}px sans-serif`;
        ctx.textAlign = comp.align || 'left';
        ctx.textBaseline = 'top';
        const tx = comp.align === 'center' ? comp.x + comp.w / 2 : (comp.align === 'right' ? comp.x + comp.w : comp.x);
        const lines = wrapText(ctx, comp.text || '', comp.w);
        lines.forEach((line, i) => {
            ctx.fillText(line, tx, comp.y + i * ((comp.fontSize || 16) + 4));
        });
        if (editingNote === comp) {
            ctx.strokeStyle = '#00BCD4';
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(comp.x, comp.y, comp.w, comp.h);
            ctx.setLineDash([]);
        }
        ctx.restore();
    },

    /* ================= СЕТЬ ================= */
    net_router(comp, ctx) { drawCiscoBlock(comp, ctx); },
    net_access_switch(comp, ctx) { drawCiscoBlock(comp, ctx); },
    net_dc_switch(comp, ctx) { drawCiscoBlock(comp, ctx); },
    net_firewall(comp, ctx) {
        drawCiscoBlock(comp, ctx);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        for (let row = 0; row < 2; row++) {
            const y = comp.y + 8 + row * 10;
            ctx.beginPath();
            ctx.moveTo(comp.x + 8, y);
            ctx.lineTo(comp.x + comp.w - 8, y);
            ctx.stroke();
        }
    },
    net_hub(comp, ctx) { drawCiscoBlock(comp, ctx); },
    net_ap(comp, ctx) { drawCiscoBlock(comp, ctx); },
    net_pc(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x + 5, comp.y + 10, comp.w - 10, comp.h - 25, 3);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#555'; ctx.fillRect(comp.x + comp.w / 2 - 12, comp.y + comp.h - 15, 24, 6);
        ctx.fillRect(comp.x + comp.w / 2 - 4, comp.y + comp.h - 22, 8, 8);
        ctx.fillStyle = '#00e676'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + comp.h / 2);
        drawIpInside(comp, ctx);
    },
    net_laptop(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x + 10, comp.y + 5, comp.w - 20, comp.h - 20, 3);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(comp.x + 5, comp.y + comp.h - 5); ctx.lineTo(comp.x + comp.w - 5, comp.y + comp.h - 5);
        ctx.lineTo(comp.x + comp.w - 15, comp.y + comp.h - 15); ctx.lineTo(comp.x + 15, comp.y + comp.h - 15);
        ctx.closePath(); ctx.fillStyle = '#555'; ctx.fill();
        ctx.fillStyle = '#00e676'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 14);
        drawIpInside(comp, ctx);
    },
    net_server(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, comp.h, 4);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        for (let i = 0; i < 4; i++) {
            const y = comp.y + 12 + i * 16;
            ctx.fillStyle = '#455a64'; ctx.fillRect(comp.x + 8, y, comp.w - 16, 10);
            ctx.fillStyle = i === 0 ? '#00e676' : '#78909c'; ctx.fillRect(comp.x + comp.w - 14, y + 3, 4, 4);
        }
        ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 8);
        drawIpInside(comp, ctx);
    },
    net_printer(comp, ctx) {
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y + 15, comp.w, comp.h - 25, 4);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#e0e0e0'; ctx.fillRect(comp.x + 10, comp.y + 5, comp.w - 20, 10);
        ctx.strokeStyle = '#9e9e9e'; ctx.lineWidth = 1; ctx.strokeRect(comp.x + 10, comp.y + 5, comp.w - 20, 10);
        ctx.fillStyle = '#00e676'; ctx.fillRect(comp.x + comp.w - 12, comp.y + comp.h - 12, 6, 4);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 20);
        drawIpInside(comp, ctx);
    },
    net_phone(comp, ctx) {
        const h = comp.h;
        const w = comp.w;
        
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, w, h, 4);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, comp.x + w / 2, comp.y + 26);
        
        if (comp.ip) {
            ctx.save();
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(79,195,247,0.95)';
            ctx.fillText(comp.ip, comp.x + w / 2, comp.y + h / 2 + 4);
            ctx.restore();
        }
    },
    net_camera(comp, ctx) {
        ctx.beginPath(); ctx.arc(comp.x + comp.w / 2, comp.y + comp.h / 2 + 5, comp.w / 2 - 5, 0, Math.PI * 2);
        ctx.fillStyle = comp.color; ctx.fill(); ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(comp.x + comp.w / 2, comp.y + comp.h / 2 + 5, comp.w / 2 - 15, 0, Math.PI * 2);
        ctx.fillStyle = '#111'; ctx.fill();
        ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(comp.x + comp.w / 2 - 3, comp.y + comp.h / 2 + 2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, comp.x + comp.w / 2, comp.y + 8);
        drawIpInside(comp, ctx);
    },
    net_wan(comp, ctx) {
        const cx = comp.x + comp.w / 2, cy = comp.y + comp.h / 2;
        ctx.fillStyle = comp.color; ctx.strokeStyle = comp.border; ctx.lineWidth = 2;
        const circles = [{ x: -22, y: 5, r: 16 }, { x: -5, y: -8, r: 20 }, { x: 15, y: 0, r: 18 }, { x: 22, y: 10, r: 14 }, { x: 0, y: 12, r: 18 }];
        ctx.beginPath(); circles.forEach(c => { ctx.moveTo(cx + c.x + c.r, cy + c.y); ctx.arc(cx + c.x, cy + c.y, c.r, 0, Math.PI * 2); });
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(comp.label, cx, cy + 4);
    },

    /* ================= БАЗА ДАННЫХ ================= */
    db_table(comp, ctx) {
        const headerH = 28, rowH = 24, radius = 6;
        const totalH = headerH + comp.fields.length * rowH;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, totalH, radius); ctx.fill();
        ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, headerH, { tl: radius, tr: radius, br: 0, bl: 0 });
        ctx.clip(); ctx.fillStyle = comp.color; ctx.fillRect(comp.x, comp.y, comp.w, headerH); ctx.restore();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('▦', comp.x + 8, comp.y + headerH / 2 + 1); ctx.fillText(comp.tableName, comp.x + 26, comp.y + headerH / 2 + 1);
        comp.fields.forEach((f, i) => {
            const y = comp.y + headerH + i * rowH;
            if (i % 2 === 1) { ctx.fillStyle = 'rgba(30, 58, 95, 0.04)'; ctx.fillRect(comp.x + 1, y, comp.w - 2, rowH); }
            ctx.strokeStyle = '#e3e8ef'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(comp.x, y); ctx.lineTo(comp.x + comp.w, y); ctx.stroke();
            const isPK = f.type.includes('PK'), isFK = f.type.includes('FK');
            ctx.fillStyle = isPK ? '#f5a623' : (isFK ? '#7cb342' : '#cfd8e3');
            ctx.fillRect(comp.x + 1, y + 2, 3, rowH - 4);
            ctx.fillStyle = '#1a2332'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'left';
            ctx.fillText(f.name, comp.x + 14, y + rowH / 2 + 4);
            ctx.fillStyle = '#5a6b82'; ctx.font = '11px monospace'; ctx.textAlign = 'right';
            ctx.fillText(f.type, comp.x + comp.w - 10, y + rowH / 2 + 4);
        });
        ctx.beginPath(); ctx.roundRect(comp.x, comp.y, comp.w, totalH, radius);
        ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(comp.x, comp.y + totalH); ctx.lineTo(comp.x + comp.w, comp.y + totalH);
        ctx.strokeStyle = comp.border; ctx.lineWidth = 2; ctx.stroke();
    },
    db_rel(comp, ctx) {}
};

function getPinFill(comp, pin, pi, options) {
    if (options.selectedPin && options.selectedPin.id === comp.id && options.selectedPin.pi === pi) return '#ffeb3b';
    if (comp.type === 'powerBus') return comp.isVcc ? '#ff4d4d' : '#4CAF50';
    if (comp.type === 'junction') return '#ffd700';
    if (comp.type === 'db_rel') return 'transparent';
    if (comp.type.startsWith('net_')) return pin.input ? '#e6c229' : '#ffffff';
    return '#e6c229';
}

function renderComponent(comp, ctx, isLight, options) {
    const { editingNote, cursorBlink, selectedComponents } = options;
    ctx.save();
    if (comp.rotation && comp.rotation !== 0) {
        const cx = comp.x + comp.w / 2, cy = comp.y + comp.h / 2;
        ctx.translate(cx, cy); ctx.rotate(comp.rotation); ctx.translate(-cx, -cy);
    }
    ctx.shadowColor = isLight ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;

    let compColor = comp.color;
    if (isLight && comp.type === 'arduino') compColor = '#2d7bb5';

    if (editingNote === comp || selectedComponents.includes(comp.id)) {
        ctx.strokeStyle = '#00BCD4'; ctx.lineWidth = 3;
    } else {
        ctx.strokeStyle = comp.border; ctx.lineWidth = 1.5;
    }
    ctx.fillStyle = compColor;

    const renderer = COMPONENT_RENDERERS[comp.type] || COMPONENT_RENDERERS._default;
    renderer(comp, ctx, isLight, editingNote, cursorBlink);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

    comp.pins.forEach((pin, pi) => {
        const px = comp.x + pin.x, py = comp.y + pin.y;

        if (comp.type !== 'jumper' && comp.type !== 'db_rel') {
            ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = getPinFill(comp, pin, pi, options);
            ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
        }

        if (comp.type.startsWith('net_') && pin.name && pin.name !== 'Eth' && comp.type !== 'net_wan') {
            drawPinText(ctx, pin.name, px, py, pin.side, isLight, comp.type);
        }
        else if (pin.name && comp.type !== 'powerBus' && comp.type !== 'plug' &&
            comp.type !== 'tp4056' && comp.type !== 'db_table' && comp.type !== 'db_rel' && !comp.type.startsWith('net_')) {
            ctx.fillStyle = isLight ? '#333' : '#ddd'; ctx.font = 'bold 11px monospace';
            let tx = px, ty = py - 8;
            if (comp.type === 'arduino') {
                if (pin.side === 'left') { tx = px + 15; ty = py + 3; }
                if (pin.side === 'right') { tx = px - 15; ty = py + 3; }
                ctx.textAlign = pin.side === 'left' ? 'left' : 'right';
            } else {
                if (pin.side === 'right') { tx = px + 12; ty = py + 3; ctx.textAlign = 'left'; }
                if (pin.side === 'left') { tx = px - 12; ty = py + 3; ctx.textAlign = 'right'; }
                if (pin.side === 'top') { tx = px; ty = py - 8; ctx.textAlign = 'center'; }
                if (pin.side === 'bottom') { tx = px; ty = py + 14; ctx.textAlign = 'center'; }
            }
            ctx.fillText(pin.name, tx, ty);
        }
    });
    ctx.restore();
}