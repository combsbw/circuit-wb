// Course project starters: small, ready-made schematics that each "Build it" project opens as a PCB.
// Refs and net names match the course text exactly.
import { newDesign, makeComp, addWire, pinPos } from '../doc.js';
import { getPins, registerCustomPart, ICS } from '../library.js';

export const STARTER_PARTS = [{"name": "nRF52832-QFAA (functional)", "cat": "MCU boards", "desc": "Nordic nRF52832 BLE SoC (QFN48 6×6), only the pins this board uses — marked N52832 QFAA E1 2225BZ", "pkg": "QFN48 (functional symbol)", "layout": "dip", "isMcu": false, "vlogic": 3.3, "railPin": "VDD", "gndPin": "VSS", "loadmA": 3, "pins": [["VDD", "pwr"], ["VSS", "gnd"], ["DEC1", "io"], ["DEC2", "io"], ["DEC3", "io"], ["DEC4", "io"], ["DCC", "io"], ["ANT", "io"], ["XC1", "io"], ["XC2", "io"], ["XL1", "io"], ["XL2", "io"], ["SWDIO", "io"], ["SWDCLK", "io"], ["nRESET", "io"], ["SDA", "io"], ["SCL", "io"], ["BTN", "io"], ["IMU_INT1", "io"], ["IMU_INT2", "io"], ["MAG_INT", "io"], ["CHG", "io"], ["VBAT_AIN", "io"], ["SPARE", "io"]], "specs": [["Core", "ARM Cortex-M4F 64 MHz, BLE 5, 512 kB flash / 64 kB RAM"], ["Supply", "VDD 1.7–3.6 V (NOT directly from a 4.2 V LiPo)"], ["Clocks", "32 MHz crystal on XC1/XC2, 32.768 kHz crystal on XL1/XL2"], ["DC/DC", "DCC → 10 µH → 15 nH → DEC4 (optional)"], ["I²C", "TWI on SDA/SCL, internal pull-ups available"], ["ADC", "SAADC input VBAT_AIN for the battery divider"]], "notes": "Functional symbol — pin numbers here are just the order in this list, NOT the QFN48 pin numbers. GPIO assignments (SDA, SCL, BTN, IMU_INT1/2, MAG_INT, CHG, VBAT_AIN) are assumed. Check the Nordic product specification before probing the real chip.", "footprint": "Package_DFN_QFN:QFN-48-1EP_6x6mm_P0.4mm_EP4.6x4.6mm", "functional": true}, {"name": "Crystal 32 MHz", "cat": "Signal sources", "desc": "2-pin crystal (SMD, 4-pad)", "pkg": "SMD", "layout": "dip", "pins": [["1", "io"], ["2", "io"]], "specs": [["Use", "nRF52 HF clock, load ≈ 8–12 pF"]], "footprint": "Crystal:Crystal_SMD_2016-4Pin_2.0x1.6mm", "nums": ["1", "3"]}, {"name": "PCB trace antenna", "cat": "Signal sources", "desc": "2.4 GHz meander antenna etched on the board edge", "pkg": "PCB", "layout": "dip", "pins": [["FEED", "io"], ["GND", "gnd"]], "specs": [["Band", "2.4 GHz"]], "fabSkip": true}, {"name": "Battery wire pads", "cat": "ICs", "desc": "Two pads where the LiPo leads are soldered", "pkg": "pads", "layout": "header", "left": ["BT+", "BT−"], "right": [], "specs": [["Cell", "3.7 V 100 mAh LiPo (BLY 401520) with protection board"]], "footprint": "Connector_PinHeader_1.27mm:PinHeader_1x02_P1.27mm_Vertical", "nums": ["1", "2"]}, {"name": "Power pads", "cat": "ICs", "desc": "Two solder pads (or a 2-pin header) where power comes in or goes out", "pkg": "pads", "layout": "header", "left": ["V+", "GND"], "right": [], "footprint": "Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical", "nums": ["1", "2"], "specs": [["Use", "Bring power in or out; label the V+ net in the schematic"]]}];
export function ensureStarterParts() { for (const d of STARTER_PARTS) if (!ICS[d.name] || ICS[d.name].custom) registerCustomPart(d); }

export const STARTER_BOARDS = { led: [25, 15], power: [30, 20], mcu: [32, 40], usb: [34, 34], crystal: [22, 22], antenna: [40, 30], rf: [25, 30], 'ble-tag': [26, 36], 'esp32-tag': [32, 40] };
export const STARTER_NAMES = { led: 'Pocket LED light', power: 'USB + battery power path', mcu: 'ESP32-S3 module board', usb: 'USB data with ESD protection', crystal: 'nRF52832 + 32 MHz crystal', antenna: 'ESP32-S3 battery board', rf: 'nRF52832 with a trace antenna', 'ble-tag': 'BLE IMU tag (capstone)', 'esp32-tag': 'ESP32-S3 sensor tag (capstone)' };
const EXAMPLE_FILES = { 'ble-tag': 'examples/ble-tag-board.cwb.json', 'esp32-tag': 'examples/esp32s3-imu-mag.cwb.json' };

function kit(name) {
  const d = newDesign(name);
  const put = (type, x, y, props = {}, rot = 0, part, ref) => { const c = makeComp(d, type, part, x, y); c.rot = rot; if (part) c.props.part = part; Object.assign(c.props, props); if (ref) c.ref = ref; d.comps.push(c); return c; };
  const pin = (c, n) => (typeof n === 'number' ? n : getPins(c).findIndex((p) => p.name === n));
  const lab = (c, pn, net) => { const i = pin(c, pn); if (i < 0) throw new Error(`${c.ref}: no pin ${pn}`); const [x, y] = pinPos(c, i), left = x < c.x; const l = put('netlabel', x + (left ? -20 : 20), y, { name: net }); l.flip = left; addWire(d, { c: c.id, p: i }, { c: l.id, p: 0 }); return l; };
  const two = (type, x, y, value, a, b, ref, extra = {}) => { const c = put(type, x, y, value == null ? { ...extra } : { value, ...extra }, 1, undefined, ref); lab(c, 0, a); lab(c, 1, b); return c; };
  const ic = (part, x, y, ref, nets) => { const c = put('ic', x, y, {}, 0, part, ref); getPins(c).forEach((p, i) => { const n = nets[p.name]; if (n) lab(c, i, n); }); return c; };
  const src = (v, net, x, y) => { const s = put('vdc', x, y, { volts: String(v), rint: '0.05', simOnly: true }, 0); lab(s, 0, net); lab(s, 1, 'GND'); return s; };
  return { d, put, lab, two, ic, src };
}

const BUILD = {
  led() {
    const k = kit('Course: pocket LED light');
    k.ic('Battery wire pads', 0, 0, 'J1', { 'BT+': 'BAT', 'BT−': 'GND' });
    k.src(3, 'BAT', -200, 0);
    k.two('button', 160, 0, null, 'BAT', 'SW_OUT', 'SW1');
    k.two('resistor', 280, 0, '330', 'SW_OUT', 'LED_A', 'R1');
    k.two('led', 400, 0, null, 'LED_A', 'GND', 'D1', { color: 'red' });
    return k.d;
  },
  power() {
    const k = kit('Course: USB + battery power path');
    k.src(5, 'VBUS', -220, 0);
    k.ic('USB-C receptacle', 0, 0, 'J1', { VBUS: 'VBUS', GND: 'GND', CC1: 'CC1', CC2: 'CC2', SHELL: 'GND' });
    k.two('resistor', 220, -40, '5.1k', 'CC1', 'GND', 'R1'); k.two('resistor', 320, -40, '5.1k', 'CC2', 'GND', 'R2');
    k.two('capacitor', 420, -40, '10u', 'VBUS', 'GND', 'C1');
    const d1 = k.put('schottky', 220, 160, {}, 0, '1N5819', 'D1'); k.lab(d1, 0, 'VBUS'); k.lab(d1, 1, 'VSYS');
    const q1 = k.put('pmos', 420, 180, {}, 0, 'AO3401', 'Q1'); k.lab(q1, 'G', 'VBUS'); k.lab(q1, 'D', 'BAT'); k.lab(q1, 'S', 'VSYS');
    k.two('resistor', 560, 160, '100k', 'VBUS', 'GND', 'R3');
    k.ic('Battery wire pads', 0, 320, 'J2', { 'BT+': 'BAT', 'BT−': 'GND' });
    const u1 = k.put('reg', 240, 360, { part: 'AP2112K-3.3' }, 0, undefined, 'U1'); k.lab(u1, 'IN', 'VSYS'); k.lab(u1, 'EN', 'VSYS'); k.lab(u1, 'OUT', '3V3'); k.lab(u1, 'GND', 'GND');
    k.two('capacitor', 440, 360, '4.7u', 'VSYS', 'GND', 'C2'); k.two('capacitor', 540, 360, '22u', '3V3', 'GND', 'C3'); k.two('capacitor', 640, 360, '100n', '3V3', 'GND', 'C4');
    k.ic('Power pads', 760, 360, 'J3', { 'V+': '3V3', GND: 'GND' });
    k.two('resistor', 880, 360, '11', '3V3', 'GND', 'RLOAD', { simOnly: true });
    return k.d;
  },
  mcu() {
    const k = kit('Course: ESP32-S3 module board');
    k.ic('ESP32-S3-WROOM-1', 400, 200, 'U1', { '3V3': '3V3', GND: 'GND', EN: 'EN', IO0: 'BOOT' });
    k.two('capacitor', 0, 0, '22u', '3V3', 'GND', 'C1'); k.two('capacitor', 100, 0, '100n', '3V3', 'GND', 'C2');
    k.two('resistor', 0, 160, '10k', '3V3', 'EN', 'R1'); k.two('capacitor', 100, 160, '1u', 'EN', 'GND', 'C3');
    k.two('button', 0, 320, null, 'BOOT', 'GND', 'SW1'); k.two('button', 100, 320, null, 'EN', 'GND', 'SW2');
    k.ic('Power pads', 0, 460, 'J1', { 'V+': '3V3', GND: 'GND' });
    k.src(3.3, '3V3', -200, 460);
    return k.d;
  },
  usb() {
    const k = kit('Course: USB data with ESD protection');
    k.ic('USB-C receptacle', 0, 0, 'J1', { VBUS: 'VBUS', GND: 'GND', CC1: 'CC1', CC2: 'CC2', SHELL: 'GND', 'D+': 'USB_DP', 'D−': 'USB_DM' });
    k.two('resistor', 220, -40, '5.1k', 'CC1', 'GND', 'R1'); k.two('resistor', 320, -40, '5.1k', 'CC2', 'GND', 'R2');
    k.two('capacitor', 420, -40, '10u', 'VBUS', 'GND', 'C1');
    k.ic('USBLC6-2SC6', 0, 260, 'U2', { IO1: 'USB_DP', IO2: 'USB_DM', VBUS: 'VBUS', GND: 'GND' });
    k.ic('ESP32-S3-WROOM-1', 500, 260, 'U1', { '3V3': '3V3', GND: 'GND', IO19: 'USB_DM', IO20: 'USB_DP' });
    k.ic('Power pads', 0, 520, 'J2', { 'V+': '3V3', GND: 'GND' });
    k.src(5, 'VBUS', -220, 0); k.src(3.3, '3V3', -220, 520);
    return k.d;
  },
  crystal() {
    const k = kit('Course: nRF52832 + 32 MHz crystal');
    k.ic('nRF52832-QFAA (functional)', 400, 200, 'U1', { VDD: 'VDD', VSS: 'GND', XC1: 'XC1', XC2: 'XC2' });
    k.ic('Crystal 32 MHz', 0, 0, 'Y1', { 1: 'XC1', 2: 'XC2' });
    k.two('capacitor', 0, 120, '12p', 'XC1', 'GND', 'C1'); k.two('capacitor', 100, 120, '12p', 'XC2', 'GND', 'C2');
    k.two('capacitor', 0, 280, '100n', 'VDD', 'GND', 'C3'); k.two('capacitor', 100, 280, '4.7u', 'VDD', 'GND', 'C4');
    k.ic('Power pads', 0, 420, 'J1', { 'V+': 'VDD', GND: 'GND' });
    k.src(3, 'VDD', -200, 420);
    return k.d;
  },
  antenna() {
    const k = kit('Course: ESP32-S3 battery board');
    k.ic('ESP32-S3-WROOM-1', 500, 200, 'U1', { '3V3': '3V3', GND: 'GND', EN: 'EN' });
    const u2 = k.put('reg', 0, 0, { part: 'AP2112K-3.3' }, 0, undefined, 'U2'); k.lab(u2, 'IN', 'BAT'); k.lab(u2, 'EN', 'BAT'); k.lab(u2, 'OUT', '3V3'); k.lab(u2, 'GND', 'GND');
    k.two('capacitor', 200, 0, '4.7u', 'BAT', 'GND', 'C1'); k.two('capacitor', 300, 0, '22u', '3V3', 'GND', 'C2'); k.two('capacitor', 400, 0, '100n', '3V3', 'GND', 'C3');
    k.two('resistor', 0, 200, '10k', '3V3', 'EN', 'R1'); k.two('capacitor', 100, 200, '1u', 'EN', 'GND', 'C4');
    k.ic('Battery wire pads', 0, 360, 'J1', { 'BT+': 'BAT', 'BT−': 'GND' });
    k.src(3.7, 'BAT', -200, 360);
    return k.d;
  },
  rf() {
    const k = kit('Course: nRF52832 with a trace antenna');
    k.ic('nRF52832-QFAA (functional)', 500, 200, 'U1', { VDD: 'VDD', VSS: 'GND', XC1: 'XC1', XC2: 'XC2', ANT: 'ANT' });
    k.two('inductor', 0, 0, '3.9n', 'ANT', 'ANTF', 'L1');
    k.two('capacitor', 100, 0, '0.5p', 'ANT', 'GND', 'C2'); k.two('capacitor', 200, 0, '0.8p', 'ANTF', 'GND', 'C1');
    k.ic('PCB trace antenna', 320, 0, 'AE1', { FEED: 'ANTF', GND: 'GND' });
    k.ic('Crystal 32 MHz', 0, 180, 'Y1', { 1: 'XC1', 2: 'XC2' });
    k.two('capacitor', 100, 180, '12p', 'XC1', 'GND', 'C3'); k.two('capacitor', 200, 180, '12p', 'XC2', 'GND', 'C4');
    k.two('capacitor', 0, 340, '100n', 'VDD', 'GND', 'C5'); k.two('capacitor', 100, 340, '4.7u', 'VDD', 'GND', 'C6');
    k.ic('Power pads', 0, 480, 'J1', { 'V+': 'VDD', GND: 'GND' });
    k.src(3, 'VDD', -200, 480);
    return k.d;
  },
};

/** Build a starter design. `load(path)` fetches an example JSON (browser: fetch; tests: fs). */
export async function buildStarter(id, load) {
  ensureStarterParts();
  let d;
  if (EXAMPLE_FILES[id]) {
    const get = load || (async (p) => (await fetch(p)).json());
    d = await get(EXAMPLE_FILES[id]);
    d.id = 'd' + Math.random().toString(36).slice(2, 9);
    d.boards = []; d.pcbs = [];
    for (const def of d.customParts || []) if (!ICS[def.name] || ICS[def.name].custom) registerCustomPart(def);
  } else {
    const b = BUILD[id];
    if (!b) throw new Error('Unknown starter ' + id);
    d = b();
    const used = new Set(d.comps.filter((c) => c.type === 'ic').map((c) => c.props.part));
    d.customParts = STARTER_PARTS.filter((p) => used.has(p.name));
  }
  return d;
}
