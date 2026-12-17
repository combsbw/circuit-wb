// Footprint geometry for the PCB designer (mm, part origin at the centre, y down).
// A footprint is chosen by its KiCad-style library id (the same ids the fab export uses).
// Pads bind to schematic pins either by pad number (via the fab pad mapping) or, for special
// footprints, by pin name (`name`). Pads marked `gnd` join the ground net automatically.

const pad = (num, x, y, w, h, shape = 'rect', extra = {}) => ({ num: String(num), x, y, w, h, shape, ...extra });
const tht = (num, x, y, d, drill, extra = {}) => ({ num: String(num), x, y, w: d, h: d, shape: 'round', drill, ...extra });

function twoPad(pitch, w, h, body) { return { pads: [pad(1, -pitch / 2, 0, w, h), pad(2, pitch / 2, 0, w, h)], body }; }
const CHIP = { '0201': [0.6, 0.3, 0.32, [0.6, 0.3]], '0402': [0.96, 0.54, 0.62, [1.0, 0.5]], '0603': [1.6, 0.8, 0.95, [1.6, 0.8]], '0805': [1.9, 1.0, 1.3, [2.0, 1.25]], '1206': [3.0, 1.15, 1.8, [3.2, 1.6]], '1210': [3.0, 1.15, 2.7, [3.2, 2.5]] };

function sot23(n) {
  const p = [];
  const bot = n === 3 ? [-0.95, 0.95] : [-0.95, 0, 0.95];
  bot.forEach((x, i) => p.push(pad(i + 1, x, 1.1, 0.6, 1.0)));
  const top = n === 3 ? [0] : n === 5 ? [0.95, -0.95] : [0.95, 0, -0.95];
  top.forEach((x, i) => p.push(pad(bot.length + i + 1, x, -1.1, 0.6, 1.0)));
  return { pads: p, body: { w: 2.9, h: 1.6 } };
}
function dualRow(n, pitch, span, pw, ph, body, thtD = 0, drill = 0) {
  const half = n / 2, p = [];
  for (let i = 0; i < half; i++) {
    const y = (i - (half - 1) / 2) * pitch;
    p.push(thtD ? tht(i + 1, -span / 2, y, thtD, drill, i === 0 ? { shape: 'rect' } : {}) : pad(i + 1, -span / 2, y, pw, ph));
  }
  for (let i = 0; i < half; i++) {
    const y = ((half - 1) / 2 - i) * pitch;
    p.push(thtD ? tht(half + i + 1, span / 2, y, thtD, drill) : pad(half + i + 1, span / 2, y, pw, ph));
  }
  return { pads: p, body };
}
/** QFN / LGA: pins counter-clockwise from the top of the left side; optional exposed pad. */
function quad(n, sx, sy, pitch, plen = 0.7, pw = 0, ep = 0, counts = null) {
  const per = counts || [n / 4, n / 4, n / 4, n / 4];
  const p = []; let k = 1; pw = pw || pitch * 0.55;
  const line = (cnt, fn) => { for (let i = 0; i < cnt; i++) { const off = (i - (cnt - 1) / 2) * pitch; p.push(fn(k++, off)); } };
  line(per[0], (num, o) => pad(num, -sx / 2, o, plen, pw));          // left, top → bottom
  line(per[1], (num, o) => pad(num, o, sy / 2, pw, plen));           // bottom, left → right
  line(per[2], (num, o) => pad(num, sx / 2, -o, plen, pw));          // right, bottom → top
  line(per[3], (num, o) => pad(num, -o, -sy / 2, pw, plen));         // top, right → left
  if (ep) p.push(pad(n + 1, 0, 0, ep, ep, 'rect', { gnd: true, ep: true }));
  return { pads: p, body: { w: sx, h: sy } };
}
function header(n, pitch, cols = 1, span = 0) {
  const d = pitch >= 2.5 ? 1.7 : pitch >= 2 ? 1.4 : 1.0, drill = pitch >= 2.5 ? 1.0 : pitch >= 2 ? 0.8 : 0.65;
  const p = [];
  const rows = cols === 1 ? n : Math.ceil(n / 2);
  for (let i = 0; i < n; i++) {
    const col = cols === 1 ? 0 : i < rows ? 0 : 1, r = cols === 1 ? i : col ? n - 1 - i : i;
    const x = cols === 1 ? 0 : col ? span / 2 : -span / 2, y = (r - (rows - 1) / 2) * pitch;
    p.push(tht(i + 1, x, y, d, drill, i === 0 ? { shape: 'rect' } : {}));
  }
  return { pads: p, body: { w: cols === 1 ? pitch : span + pitch, h: rows * pitch } };
}

function usbC() {
  // 16-pin receptacle: A/B row pads along the top, shell tabs at the sides; mating face at the bottom (board edge)
  const y = -3.3, P = (name, x, w) => pad(name, x, y, w, 1.1, 'rect', { name });
  const pads = [P('GND', -3.2, 0.6), P('VBUS', -2.4, 0.6), P('SBU', -1.75, 0.3), P('CC1', -1.25, 0.3), P('D−', -0.75, 0.3), P('D+', -0.25, 0.3),
    P('D−', 0.25, 0.3), P('D+', 0.75, 0.3), P('SBU', 1.25, 0.3), P('CC2', 1.75, 0.3), P('VBUS', 2.4, 0.6), P('GND', 3.2, 0.6)];
  for (const [x, yy] of [[-4.32, -2.6], [4.32, -2.6], [-4.32, 1.6], [4.32, 1.6]]) pads.push(tht('S', x, yy, 1.6, 1.0, { name: 'SHELL', gnd: true }));
  return { pads, body: { w: 8.9, h: 7.3 }, edge: 'bottom' };
}
function microUsb() {
  const pads = ['VBUS', 'D−', 'D+', 'ID', 'GND'].map((n, i) => pad(String(i + 1), (i - 2) * 0.65, -1.6, 0.4, 1.35, 'rect', { name: n }));
  for (const x of [-3.1, 3.1]) pads.push(pad('S', x, 0.6, 1.6, 1.9, 'rect', { name: 'SHELL', gnd: true }));
  return { pads, body: { w: 7.5, h: 5.0 }, edge: 'bottom' };
}
function wroom() {
  // ESP32-S3-WROOM-1: 18 × 25.5 mm; antenna in the top 6.5 mm; pins 1–14 left, 15–26 bottom, 27–40 right, 41 exposed GND
  const W = 18, H = 25.5, p = [];
  for (let i = 0; i < 14; i++) p.push(pad(i + 1, -W / 2 + 0.4, -4.85 + i * 1.27, 1.5, 0.9));
  for (let i = 0; i < 12; i++) p.push(pad(15 + i, -6.985 + i * 1.27, H / 2 - 0.4, 0.9, 1.5));
  for (let i = 0; i < 14; i++) p.push(pad(27 + i, W / 2 - 0.4, -4.85 + (13 - i) * 1.27, 1.5, 0.9));
  p.push(pad(41, -1.5, 2.0, 3.9, 3.9, 'rect', { gnd: true, ep: true }));
  return { pads: p, body: { w: W, h: H }, keepout: [{ x: -W / 2 - 3, y: -H / 2, w: W + 6, h: 6.6 }], antenna: { x: 0, y: -H / 2 }, label: 'antenna' };
}
function traceAntenna() {
  // 2.4 GHz meander inverted-F (≈ 15 × 5 mm); FEED and GND pads at the left
  const art = [[0, 0], [0, -4], [3, -4], [3, -1], [5, -1], [5, -4], [7, -4], [7, -1], [9, -1], [9, -4], [11, -4], [11, -1], [13, -1], [13, -4], [15, -4]].map(([x, y]) => [x - 7.5, y + 2]);
  return { pads: [pad(1, -7.5, 2.4, 0.8, 0.8, 'rect', { name: 'FEED' }), pad(2, -5.5, 2.4, 0.8, 0.8, 'rect', { name: 'GND', gnd: true })],
    art: [{ bind: 'FEED', w: 0.5, pts: art }, { bind: 'GND', w: 0.5, pts: [[-5.5, 2.4], [-5.5, -2]] }], body: { w: 16, h: 5.6 },
    keepout: [{ x: -9, y: -3.5, w: 18.5, h: 6.2 }], antenna: { x: 7.5, y: -2 }, label: 'antenna' };
}

/** Geometry for a KiCad-style footprint id. Unknown ids fall back to a dual row sized for the pin count. */
export function footprintGeometry(fp, pinCount = 2) {
  const id = String(fp || '');
  let m;
  if ((m = /(?:R|C|L|LED|Fuse)_(0201|0402|0603|0805|1206|1210)/.exec(id))) { const [pitch, w, h, body] = CHIP[m[1]]; return twoPad(pitch, w, h, { w: body[0], h: body[1] }); }
  if (/D_SOD-123/.test(id)) return twoPad(3.3, 0.9, 1.2, { w: 2.7, h: 1.6 });
  if (/D_SOD-323/.test(id)) return twoPad(2.2, 0.6, 0.45, { w: 1.7, h: 1.25 });
  if (/SOT-23-6/.test(id)) return sot23(6);
  if (/SOT-23-5/.test(id)) return sot23(5);
  if (/SOT-223/.test(id)) return { pads: [pad(1, -2.3, 3.15, 1.0, 2.0), pad(2, 0, 3.15, 1.0, 2.0), pad(3, 2.3, 3.15, 1.0, 2.0), pad(4, 0, -3.15, 3.3, 2.0, 'rect', { name: 'TAB' })], body: { w: 6.5, h: 3.5 } };
  if (/SOT-23/.test(id)) return sot23(3);
  if ((m = /SOIC-(\d+)/.exec(id))) { const n = +m[1]; return dualRow(n, 1.27, 5.4, 1.5, 0.6, { w: 3.9, h: (n / 2) * 1.27 }); }
  if ((m = /TSSOP-(\d+)/.exec(id))) { const n = +m[1]; return dualRow(n, 0.65, 5.8, 1.5, 0.4, { w: 4.4, h: (n / 2) * 0.65 + 0.6 }); }
  if ((m = /MSOP-(\d+)/.exec(id))) { const n = +m[1]; return dualRow(n, 0.5, 4.4, 1.0, 0.3, { w: 3, h: 3 }); }
  if ((m = /QFN-(\d+)-1EP_(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)mm_P(\d+(?:\.\d+)?)mm(?:_EP(\d+(?:\.\d+)?))?/.exec(id))) return quad(+m[1], +m[2], +m[3], +m[4], 0.8, 0, m[5] ? +m[5] : (+m[2]) * 0.6);
  if (/LGA-14_3x2.5mm/.test(id)) return quad(14, 2.5, 3.0, 0.5, 0.6, 0.3, 0, [3, 4, 3, 4]);
  if ((m = /LGA-(\d+)_(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)mm/.exec(id))) return quad(+m[1], +m[2], +m[3], 0.5, 0.6, 0.3, 0);
  if ((m = /DIP-(\d+)/.exec(id))) { const n = +m[1]; return dualRow(n, 2.54, 7.62, 0, 0, { w: 6.4, h: (n / 2) * 2.54 }, 1.6, 0.8); }
  if (/TO-92/.test(id)) return { pads: [tht(1, -1.27, 0, 1.05, 0.75, { shape: 'rect', h: 1.5 }), tht(2, 0, 0, 1.05, 0.75, { h: 1.5, shape: 'oval' }), tht(3, 1.27, 0, 1.05, 0.75, { h: 1.5, shape: 'oval' })], body: { w: 4.8, h: 3.5 } };
  if (/TO-220/.test(id)) return { pads: [tht(1, -2.54, 0, 2.0, 1.1, { shape: 'rect' }), tht(2, 0, 0, 2.0, 1.1), tht(3, 2.54, 0, 2.0, 1.1)], body: { w: 10, h: 4.6 } };
  if (/TO-247/.test(id)) return { pads: [tht(1, -5.45, 0, 2.6, 1.4, { shape: 'rect' }), tht(2, 0, 0, 2.6, 1.4), tht(3, 5.45, 0, 2.6, 1.4)], body: { w: 16, h: 5 } };
  if ((m = /PinHeader_(\d+)x(\d+)_P(\d+(?:\.\d+)?)mm/.exec(id))) { const cols = +m[1], rows = +m[2], pitch = +m[3]; return header(cols * rows, pitch, cols, pitch); }
  if (/TestPoint/.test(id)) return { pads: [pad(1, 0, 0, 1.0, 1.0, 'round')], body: { w: 1.2, h: 1.2 } };
  if (/USB_C_Receptacle/.test(id)) return usbC();
  if (/USB_Micro-B/.test(id)) return microUsb();
  if (/ESP32-S3-WROOM-1/.test(id)) return wroom();
  if (/Antenna|PCB_Trace_Antenna/i.test(id)) return traceAntenna();
  if (/Crystal_SMD_2016-4Pin/.test(id)) return { pads: [pad(1, -0.7, 0.55, 0.6, 0.5), pad(2, 0.7, 0.55, 0.6, 0.5, 'rect', { gnd: true }), pad(3, 0.7, -0.55, 0.6, 0.5), pad(4, -0.7, -0.55, 0.6, 0.5, 'rect', { gnd: true })], body: { w: 2.0, h: 1.6 } };
  if (/Crystal_SMD_3215/.test(id)) return twoPad(2.5, 1.0, 1.8, { w: 3.2, h: 1.5 });
  if (/SW_|Button/.test(id)) return { pads: [pad(1, -2.25, -1.5, 1.0, 0.8, 'rect', { name: '1' }), pad(1, -2.25, 1.5, 1.0, 0.8, 'rect', { name: '1' }), pad(2, 2.25, -1.5, 1.0, 0.8, 'rect', { name: '2' }), pad(2, 2.25, 1.5, 1.0, 0.8, 'rect', { name: '2' })], body: { w: 4.0, h: 4.0 } };
  if (/RF_Module|Module/.test(id)) return wroom();
  // fallback: SMD dual row for the pin count
  const n = Math.max(2, pinCount + (pinCount % 2));
  return dualRow(n, 1.27, 5.4, 1.5, 0.6, { w: 3.9, h: (n / 2) * 1.27 });
}

// ---------------------------------------------------------------- tiny stroke font for silkscreen (cell 4 × 6)
const G = {
  A: 'M0 6L0 2L2 0L4 2L4 6M0 3.5L4 3.5', B: 'M0 6L0 0L3 0L4 1L4 2L3 3L0 3M3 3L4 4L4 5L3 6L0 6', C: 'M4 0L0 0L0 6L4 6', D: 'M0 0L0 6L2.5 6L4 4.5L4 1.5L2.5 0L0 0', E: 'M4 0L0 0L0 6L4 6M0 3L3 3', F: 'M4 0L0 0L0 6M0 3L3 3',
  G: 'M4 0L0 0L0 6L4 6L4 3L2 3', H: 'M0 0L0 6M4 0L4 6M0 3L4 3', I: 'M1 0L3 0M2 0L2 6M1 6L3 6', J: 'M4 0L4 6L0 6L0 4', K: 'M0 0L0 6M4 0L0 3L4 6', L: 'M0 0L0 6L4 6', M: 'M0 6L0 0L2 3L4 0L4 6', N: 'M0 6L0 0L4 6L4 0',
  O: 'M0 0L4 0L4 6L0 6L0 0', P: 'M0 6L0 0L4 0L4 3L0 3', Q: 'M0 0L4 0L4 6L0 6L0 0M2.5 4.5L4.5 6.5', R: 'M0 6L0 0L4 0L4 3L0 3L4 6', S: 'M4 0L0 0L0 3L4 3L4 6L0 6', T: 'M0 0L4 0M2 0L2 6', U: 'M0 0L0 6L4 6L4 0', V: 'M0 0L2 6L4 0', W: 'M0 0L1 6L2 3L3 6L4 0',
  X: 'M0 0L4 6M4 0L0 6', Y: 'M0 0L2 3L4 0M2 3L2 6', Z: 'M0 0L4 0L0 6L4 6',
  0: 'M0 0L4 0L4 6L0 6L0 0M0 6L4 0', 1: 'M1 1L2 0L2 6M1 6L3 6', 2: 'M0 0L4 0L4 3L0 3L0 6L4 6', 3: 'M0 0L4 0L4 6L0 6M1 3L4 3', 4: 'M0 0L0 3L4 3M4 0L4 6', 5: 'M4 0L0 0L0 3L4 3L4 6L0 6', 6: 'M4 0L0 0L0 6L4 6L4 3L0 3', 7: 'M0 0L4 0L2 6', 8: 'M0 0L4 0L4 6L0 6L0 0M0 3L4 3', 9: 'M4 3L0 3L0 0L4 0L4 6L0 6',
  '-': 'M0 3L4 3', '+': 'M0 3L4 3M2 1L2 5', '.': 'M2 5.6L2 6', '_': 'M0 6L4 6', '/': 'M0 6L4 0',
};
/** Polylines (mm) for a text string at height h, starting at (x, y) top-left. */
export function strokeText(text, x, y, h = 1) {
  const s = h / 6, out = [];
  let cx = x;
  for (const ch of String(text).toUpperCase()) {
    const g = G[ch];
    if (g) for (const part of g.split('M').filter(Boolean)) out.push(part.split('L').map((pt) => { const [a, b] = pt.trim().split(/\s+/).map(Number); return [cx + a * s, y + b * s]; }));
    cx += 5.2 * s;
  }
  return out;
}
export const textWidth = (text, h = 1) => String(text).length * 5.2 * (h / 6);
