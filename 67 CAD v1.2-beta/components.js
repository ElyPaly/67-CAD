/* ============================================================
 *  67 CAD — components.js
 *  Фабрика компонентов + утилиты для пинов.
 * ============================================================ */

const MIN_PIN_STEP = 26;
const SIDE_PAD = 18;
const MIN_TOP_GAP = 52;
const MIN_BOTTOM_GAP = 28;
const PIN_ROW_GAP = 30;

function makeDbPins(fields, width) {
    const pins = [];
    const headerH = 28, rowH = 24;
    fields.forEach((f, i) => {
        const y = headerH + i * rowH + rowH / 2;
        pins.push({ name: f.name, x: 0, y, side: 'left' });
        pins.push({ name: f.name, x: width, y, side: 'right' });
    });
    return pins;
}

function calcNetSize(wanCount, lanCount, baseW, baseH) {
    const maxCount = Math.max(wanCount, lanCount, 1);
    const needW = SIDE_PAD * 2 + Math.max(0, maxCount - 1) * MIN_PIN_STEP;
    const w = Math.max(baseW, needW);
    const h = Math.max(baseH, 100); 
    return { w, h };
}

function makeNetPins(wanCount, lanCount, w, h) {
    const pins = [];
    if (wanCount > 0) {
        const spanT = w - SIDE_PAD * 2;
        for (let i = 0; i < wanCount; i++) {
            const x = SIDE_PAD + (wanCount === 1 ? spanT / 2 : (spanT / (wanCount - 1)) * i);
            pins.push({ name: wanCount === 1 ? 'IN_1' : `IN_${i + 1}`, x, y: 0, side: 'top', input: true });
        }
    }
    if (lanCount > 0) {
        const spanB = w - SIDE_PAD * 2;
        for (let i = 0; i < lanCount; i++) {
            const x = SIDE_PAD + (lanCount === 1 ? spanB / 2 : (spanB / (lanCount - 1)) * i);
            pins.push({ name: lanCount === 1 ? 'OUT_1' : `OUT_${i + 1}`, x, y: h, side: 'bottom', input: false });
        }
    }
    return pins;
}

function makePhonePins(w, h, hasPcPort) {
    const pins = [
        { name: 'IN', x: w / 2, y: 0, side: 'top', input: true }
    ];
    if (hasPcPort) {
        pins.push({ name: 'OUT', x: w / 2, y: h, side: 'bottom', input: false });
    }
    return pins;
}

const COMPONENTS_FACTORY = {
    arduino: (x, y) => {
        let pins = [];
        ["", "5V", "RESET", "3.3V", "5V", "GND", "GND", "VIN", "", "A0", "A1", "A2", "A3", "A4", "A5"].forEach((n, i) => { if (n) pins.push({ name: n, x: 0, y: 35 + i * 24, side: 'left' }); });
        ["", "", "AREF", "GND", "D13", "D12", "D11", "D10", "D9", "D8", "D7", "D6", "D5", "D4", "D3", "D2", "D1", "D0"].forEach((n, i) => { if (n) pins.push({ name: n, x: 200, y: 35 + i * 24, side: 'right' }); });
        return { id: nextId++, type: 'arduino', x, y, w: 200, h: 480, pins, color: '#1e5a8a', border: '#2d7bb5', label: 'Arduino Uno R3', rotation: 0 };
    },
    display: (x, y) => {
        let pins = [];
        ["D1", "A", "F", "D2", "D3", "B"].forEach((n, i) => pins.push({ name: n, x: 30 + i * 30, y: 0, side: 'top' }));
        ["E", "D", "DP", "C", "G", "D4"].forEach((n, i) => pins.push({ name: n, x: 30 + i * 30, y: 120, side: 'bottom' }));
        return { id: nextId++, type: 'display', x, y, w: 210, h: 120, pins, color: '#1a1a1a', border: '#555', label: '3461BS', rotation: 0 };
    },
    resistor: (x, y) => ({ id: nextId++, type: 'resistor', x, y, w: 60, h: 30, pins: [{ name: '1', x: -20, y: 15, side: 'left' }, { name: '2', x: 80, y: 15, side: 'right' }], color: '#e6c229', border: '#fff', value: '220', rotation: 0 }),
    cap_ceramic: (x, y) => ({ id: nextId++, type: 'cap_ceramic', x, y, w: 40, h: 30, pins: [{ name: '1', x: -15, y: 15, side: 'left' }, { name: '2', x: 55, y: 15, side: 'right' }], color: '#b86b25', border: '#fff', value: '100nF', rotation: 0 }),
    cap_electrolytic: (x, y) => ({ id: nextId++, type: 'cap_electrolytic', x, y, w: 40, h: 50, pins: [{ name: '+', x: -15, y: 10, side: 'left' }, { name: '-', x: 55, y: 40, side: 'right' }], color: '#3a5ba0', border: '#fff', value: '10uF', rotation: 0 }),
    transistor_pnp: (x, y) => ({ id: nextId++, type: 'transistor_pnp', x, y, w: 50, h: 40, pins: [{ name: 'E', x: 0, y: 40, side: 'bottom' }, { name: 'B', x: 25, y: 40, side: 'bottom' }, { name: 'C', x: 50, y: 40, side: 'bottom' }], color: '#2a2a2a', border: '#ff4d4d', label: 'PNP', rotation: 0 }),
    transistor_npn: (x, y) => ({ id: nextId++, type: 'transistor_npn', x, y, w: 50, h: 40, pins: [{ name: 'E', x: 0, y: 40, side: 'bottom' }, { name: 'B', x: 25, y: 40, side: 'bottom' }, { name: 'C', x: 50, y: 40, side: 'bottom' }], color: '#2a2a2a', border: '#4d79ff', label: 'NPN', rotation: 0 }),
    button: (x, y) => ({ id: nextId++, type: 'button', x, y, w: 50, h: 40, pins: [{ name: '1', x: 25, y: 0, side: 'top' }, { name: '2', x: 25, y: 40, side: 'bottom' }], color: '#555', border: '#aaa', label: 'BTN', rotation: 0 }),
    button_4pin: (x, y) => ({
        id: nextId++, type: 'button_4pin', x, y, w: 60, h: 40,
        pins: [{ name: '1', x: 10, y: 0, side: 'top' }, { name: '2', x: 50, y: 0, side: 'top' }, { name: '3', x: 10, y: 40, side: 'bottom' }, { name: '4', x: 50, y: 40, side: 'bottom' }],
        color: '#444', border: '#888', label: 'BTN4', rotation: 0
    }),
    led: (x, y) => ({ 
        id: nextId++, type: 'led', x, y, w: 30, h: 30, 
        pins: [{ name: 'A', x: 15, y: 0, side: 'top' }, { name: 'K', x: 15, y: 30, side: 'bottom' }], 
        color: '#222', border: '#f44336', ledColor: '#f44336', 
        rotation: 0 
    }),
    speaker: (x, y) => ({ id: nextId++, type: 'speaker', x, y, w: 50, h: 30, pins: [{ name: '+', x: 15, y: 0, side: 'top' }, { name: '-', x: 35, y: 0, side: 'top' }], color: '#555', border: '#aaa', label: 'SPEAKER', rotation: 0 }),
    jumper: (x, y) => ({ id: nextId++, type: 'jumper', x, y, w: 40, h: 10, pins: [{ name: '1', x: 0, y: 5, side: 'left' }, { name: '2', x: 40, y: 5, side: 'right' }], color: '#888', border: '#ccc', rotation: 0 }),
    note: (x, y) => ({ id: nextId++, type: 'note', x, y, w: 160, h: 90, pins: [], color: '#fff8e1', border: '#f0b400', text: 'Текст...', fontSize: 13, rotation: 0 }),
    text: (x, y) => ({
        id: nextId++, type: 'text', x, y, w: 160, h: 40,
        pins: [], color: 'transparent', border: 'transparent',
        text: 'Текст', fontSize: 16, fontColor: '#2b2b2b',
        align: 'left', rotation: 0
    }),
    tp4056: (x, y) => ({
        id: nextId++, type: 'tp4056', x, y, w: 110, h: 50,
        pins: [
            { name: 'OUT+', x: 110, y: 7.5, side: 'right' },
            { name: 'B+', x: 110, y: 20, side: 'right' },
            { name: 'B-', x: 110, y: 32.5, side: 'right' },
            { name: 'OUT-', x: 110, y: 45, side: 'right' }
        ],
        color: '#1a237e', border: '#3949ab', label: 'TP4056', rotation: 0
    }),
    arc_generator: (x, y) => ({
        id: nextId++, type: 'arc_generator', x, y, w: 60, h: 50,
        pins: [
            { name: 'E1', x: 15, y: 0, side: 'top' },
            { name: 'E2', x: 45, y: 0, side: 'top' },
            { name: '+', x: 15, y: 50, side: 'bottom' },
            { name: '-', x: 45, y: 50, side: 'bottom' }
        ],
        color: '#111', border: '#ff5252', label: 'ARC', rotation: 0
    }),
    battery_box: (x, y) => ({
        id: nextId++, type: 'battery_box', x, y, w: 70, h: 40,
        pins: [{ name: '+', x: 0, y: 20, side: 'left' }, { name: '-', x: 70, y: 20, side: 'right' }],
        color: '#333', border: '#888', value: '', rotation: 0
    }),
    toggle_switch: (x, y) => ({
        id: nextId++, type: 'toggle_switch', x, y, w: 50, h: 30,
        pins: [{ name: '1', x: 10, y: 30, side: 'bottom' }, { name: '2', x: 40, y: 30, side: 'bottom' }],
        color: '#555', border: '#ccc', value1: '1', value2: '0', rotation: 0
    }),
    plug: (x, y) => ({
        id: nextId++, type: 'plug', x, y, w: 40, h: 40,
        pins: [{ name: '', x: 10, y: 40, side: 'bottom' }, { name: '', x: 20, y: 40, side: 'bottom' }, { name: '', x: 30, y: 40, side: 'bottom' }],
        color: '#ffffff', border: '#000000', label: '', rotation: 0
    }),
    junction: (x, y) => ({
        id: nextId++, type: 'junction', x, y, w: 24, h: 24,
        pins: [
            { name: '', x: 12, y: 0, side: 'top' },
            { name: '', x: 12, y: 24, side: 'bottom' },
            { name: '', x: 0, y: 12, side: 'left' },
            { name: '', x: 24, y: 12, side: 'right' }
        ],
        color: '#ffd700', border: '#fff', rotation: 0
    }),
    shape: (x, y, shapeKind) => ({
        id: nextId++, type: 'shape', shapeKind: shapeKind || 'rect',
        x, y, w: 100, h: 80,
        pins: [],
        color: 'transparent',
        border: (typeof State !== 'undefined' && State.ui.shapeStroke) ? State.ui.shapeStroke : '#00BCD4',
        strokeWidth: (typeof State !== 'undefined' && State.ui.shapeStrokeWidth) ? State.ui.shapeStrokeWidth : 2,
        fill: (typeof State !== 'undefined' && State.ui.shapeFillOn) ? State.ui.shapeFill : 'transparent',
        dash: (typeof State !== 'undefined' && State.ui.shapeDash) ? State.ui.shapeDash : false,
        rotation: 0
    }),
    image: (x, y, src, w, h) => ({
        id: nextId++, type: 'image',
        x, y, w: w || 200, h: h || 150,
        src, crop: { x: 0, y: 0, w: 1, h: 1 },
        pins: [], color: 'transparent', border: '#555', rotation: 0
    }),
    powerBus: (x, y, type) => {
        let pins = [], isVcc = type === 'vcc';
        const w = 90, h = 90;
        const padX = 20, padY = 20; 

        // 4 слева
        for (let i = 0; i < 4; i++) {
            pins.push({ name: isVcc ? 'VCC' : 'GND', x: 0, y: padY + i * ((h - padY * 2) / 3), side: 'left' });
        }
        // 4 справа
        for (let i = 0; i < 4; i++) {
            pins.push({ name: isVcc ? 'VCC' : 'GND', x: w, y: padY + i * ((h - padY * 2) / 3), side: 'right' });
        }
        // 4 сверху
        for (let i = 0; i < 4; i++) {
            pins.push({ name: isVcc ? 'VCC' : 'GND', x: padX + i * ((w - padX * 2) / 3), y: 0, side: 'top' });
        }
        // 4 снизу
        for (let i = 0; i < 4; i++) {
            pins.push({ name: isVcc ? 'VCC' : 'GND', x: padX + i * ((w - padX * 2) / 3), y: h, side: 'bottom' });
        }

        return { 
            id: nextId++, type: 'powerBus', x, y, w, h, 
            pins, 
            color: isVcc ? '#4a1a1a' : '#1a3a1a', 
            border: isVcc ? '#ff4d4d' : '#4CAF50', 
            isVcc: isVcc, 
            voltage: isVcc ? '+5V' : 'GND', 
            rotation: 0 
        };
    },
    router: (x, y) => {
        const wanCount = 1, lanCount = 4;
        const { w, h } = calcNetSize(wanCount, lanCount, 160, 100);
        const pins = makeNetPins(wanCount, lanCount, w, h);
        return {
            id: nextId++, type: 'net_router', x, y, w, h,
            pins, color: '#2a5d8f', border: '#4a8fd0', label: 'Маршрутизатор',
            ip: '192.168.0.1', mask: '255.255.255.0', description: '', rotation: 0,
            wanCount, lanCount
        };
    },
    access_switch: (x, y) => {
        const wanCount = 1, lanCount = 4;
        const { w, h } = calcNetSize(wanCount, lanCount, 180, 100);
        const pins = makeNetPins(wanCount, lanCount, w, h);
        return {
            id: nextId++, type: 'net_access_switch', x, y, w, h,
            pins, color: '#2e7d32', border: '#66bb6a', label: 'Коммутатор',
            ip: '192.168.0.2', mask: '255.255.255.0', description: '', rotation: 0,
            wanCount, lanCount
        };
    },
    dc_switch: (x, y) => {
        const wanCount = 1, lanCount = 4;
        const { w, h } = calcNetSize(wanCount, lanCount, 200, 100);
        const pins = makeNetPins(wanCount, lanCount, w, h);
        return {
            id: nextId++, type: 'net_dc_switch', x, y, w, h,
            pins, color: '#1a237e', border: '#3949ab', label: 'Коммутатор ЦОД',
            ip: '192.168.0.3', mask: '255.255.255.0', description: '', rotation: 0,
            wanCount, lanCount
        };
    },
    hub: (x, y) => {
        const wanCount = 1, lanCount = 4;
        const { w, h } = calcNetSize(wanCount, lanCount, 140, 100);
        const pins = makeNetPins(wanCount, lanCount, w, h);
        return {
            id: nextId++, type: 'net_hub', x, y, w, h,
            pins, color: '#8e5a2a', border: '#c98a4a', label: 'Концентратор',
            ip: '', mask: '', description: '', rotation: 0,
            wanCount, lanCount
        };
    },
    access_point: (x, y) => {
        const wanCount = 1, lanCount = 1;
        const { w, h } = calcNetSize(wanCount, lanCount, 120, 100);
        const pins = makeNetPins(wanCount, lanCount, w, h);
        return {
            id: nextId++, type: 'net_ap', x, y, w, h,
            pins, color: '#4a1a5e', border: '#9c27b0', label: 'Точка доступа',
            ip: '192.168.0.50', mask: '255.255.255.0', description: '', rotation: 0,
            wanCount, lanCount
        };
    },
    firewall: (x, y) => {
        const wanCount = 1, lanCount = 4;
        const { w, h } = calcNetSize(wanCount, lanCount, 160, 100);
        const pins = makeNetPins(wanCount, lanCount, w, h);
        return {
            id: nextId++, type: 'net_firewall', x, y, w, h,
            pins, color: '#b33a3a', border: '#ff6b6b', label: 'Межсетевой экран',
            ip: '192.168.0.253', mask: '255.255.255.0', description: '', rotation: 0,
            wanCount, lanCount
        };
    },
    pc: (x, y) => ({
        id: nextId++, type: 'net_pc', x, y, w: 70, h: 60,
        pins: [{ name: 'Eth', x: 35, y: 0, side: 'top', input: true }],
        color: '#3a3a3a', border: '#777', label: 'Компьютер',
        ip: '192.168.0.10', mask: '255.255.255.0', description: '', rotation: 0
    }),
    laptop: (x, y) => ({
        id: nextId++, type: 'net_laptop', x, y, w: 80, h: 50,
        pins: [{ name: 'Eth', x: 40, y: 0, side: 'top', input: true }],
        color: '#444', border: '#888', label: 'Ноутбук',
        ip: '192.168.0.11', mask: '255.255.255.0', description: '', rotation: 0
    }),
    server: (x, y) => ({
        id: nextId++, type: 'net_server', x, y, w: 60, h: 80,
        pins: [{ name: 'Eth', x: 30, y: 0, side: 'top', input: true }],
        color: '#263238', border: '#546e7a', label: 'Сервер',
        ip: '192.168.0.100', mask: '255.255.255.0', description: '', rotation: 0
    }),
    printer: (x, y) => ({
        id: nextId++, type: 'net_printer', x, y, w: 70, h: 55,
        pins: [{ name: 'Eth', x: 35, y: 0, side: 'top', input: true }],
        color: '#5a5a5a', border: '#9e9e9e', label: 'Принтер',
        ip: '192.168.0.20', mask: '255.255.255.0', description: '', rotation: 0
    }),
    ip_phone: (x, y) => {
        const hasPcPort = true; 
        const w = 90; 
        const h = hasPcPort ? 100 : 70; 
        return {
            id: nextId++, type: 'net_phone', x, y, w, h,
            pins: makePhonePins(w, h, hasPcPort),
            color: '#3949ab', border: '#7986cb', label: 'IP-телефон',
            ip: '192.168.0.30', mask: '255.255.255.0', description: '', rotation: 0,
            hasPcPort
        };
    },
    camera: (x, y) => ({
        id: nextId++, type: 'net_camera', x, y, w: 60, h: 60,
        pins: [{ name: 'Eth', x: 30, y: 0, side: 'top', input: true }],
        color: '#424242', border: '#757575', label: 'IP-камера',
        ip: '192.168.0.40', mask: '255.255.255.0', description: '', rotation: 0
    }),
    wan: (x, y) => ({
        id: nextId++, type: 'net_wan', x, y, w: 100, h: 60,
        pins: [
            { name: '', x: 50, y: 60, side: 'bottom', input: false }
        ],
        color: '#4a7c59', border: '#7cb342', label: 'WAN',
        ip: '', mask: '', description: '', rotation: 0
    }),
    db_table: (x, y) => {
        const fields = [
            { name: 'id', type: 'INT PK' },
            { name: 'name', type: 'VARCHAR' },
            { name: 'value', type: 'TEXT' }
        ];
        return {
            id: nextId++, type: 'db_table', x, y,
            w: 200, h: 28 + fields.length * 24,
            tableName: 'new_table',
            fields,
            color: '#1e3a5f', border: '#4a90e2', rotation: 0,
            pins: makeDbPins(fields, 200)
        };
    },
    db_rel: (x, y, relType) => ({
        id: nextId++, type: 'db_rel', x, y, w: 0, h: 0,
        relType: relType || '1:N',
        pins: [], rotation: 0
    })
};

COMPONENTS_FACTORY.capacitor_ceramic = COMPONENTS_FACTORY.cap_ceramic;
COMPONENTS_FACTORY.capacitor_electrolytic = COMPONENTS_FACTORY.cap_electrolytic;
COMPONENTS_FACTORY.switch = COMPONENTS_FACTORY.access_switch;
COMPONENTS_FACTORY.server_switch = COMPONENTS_FACTORY.dc_switch;
COMPONENTS_FACTORY.server_router = COMPONENTS_FACTORY.router;
COMPONENTS_FACTORY.cloud = COMPONENTS_FACTORY.wan;

// Миграция старых светодиодов для совместимости
COMPONENTS_FACTORY.led_red = COMPONENTS_FACTORY.led;
COMPONENTS_FACTORY.led_yellow = COMPONENTS_FACTORY.led;
COMPONENTS_FACTORY.led_green = COMPONENTS_FACTORY.led;