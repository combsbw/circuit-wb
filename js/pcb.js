// PCB designer engine: placement model, pads and nets, connectivity and ratsnest, DRC, course goals,
// auto-place, auto-route, stitching / via fences and fab export (Gerber RS-274X, Excellon, BOM, CPL, zip).
// Units: millimetres, board origin at the top-left corner, y pointing down.
import { buildNets } from './netlist.js';
import { getPins, ICS, TYPES } from './library.js';
import { PHYSICAL } from './boards.js';
import { fabRows, jlcBom } from './fab.js';
import { footprintGeometry, strokeText } from './footprints.js';
import { microstrip, cpwg, ipcWidth, OZ_MM } from './rfmath.js';

const uid = (p) => p + Math.random().toString(36).slice(2, 9);
export const FAB_PRESETS = {
  'JLCPCB standard 2-layer': { minTrack: 0.127, minSpace: 0.127, minDrill: 0.3, minAnnular: 0.13, edge: 0.3 },
  'JLCPCB 4-layer': { minTrack: 0.09, minSpace: 0.09, minDrill: 0.2, minAnnular: 0.1, edge: 0.3 },
  'Hobby / home etching': { minTrack: 0.4, minSpace: 0.4, minDrill: 0.8, minAnnular: 0.3, edge: 0.5 },
};
const DEF_RULES = { clearance: 0.15, track: 0.25, powerTrack: 0.5, viaD: 0.6, viaDrill: 0.3, decapDist: 3, xtalDist: 6, fab: 'JLCPCB standard 2-layer' };

/** Parts that belong on a PCB: real components plus board features like trace antennas. */
export const onPcb = (c) => !c.props?.simOnly && PHYSICAL(c) || (c.type === 'ic' && /antenna/i.test(c.props.part || '') && ICS[c.props.part]?.fabSkip);

export function newPcb(doc, ids, opts = {}) {
  const parts = ids.map((id) => doc.comps.find((c) => c.id === id)).filter((c) => c && onPcb(c));
  const pcb = { id: uid('p'), name: opts.name || 'PCB ' + ((doc.pcbs || []).length + 1), w: opts.w || 40, h: opts.h || 30, layers: 2, thickness: 1.6, copper: 1, er: 4.5,
    compIds: parts.map((c) => c.id), place: {}, tracks: [], vias: [], zones: [], rules: { ...DEF_RULES }, exported: false };
  // initial placement: schematic positions scaled into the board
  const xs = parts.map((c) => c.x), ys = parts.map((c) => c.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (const c of parts) {
    const fx = x1 > x0 ? (c.x - x0) / (x1 - x0) : 0.5, fy = y1 > y0 ? (c.y - y0) / (y1 - y0) : 0.5;
    pcb.place[c.id] = { x: 4 + fx * (pcb.w - 8), y: 4 + fy * (pcb.h - 8), rot: 0, side: 'F' };
  }
  return pcb;
}

// ---------------------------------------------------------------- model: parts, pads, nets
const rot = (x, y, deg) => { const a = (deg * Math.PI) / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [x * c - y * s, x * s + y * c]; };
function headerGeom(def) {
  const L = def.left || [], R = def.right || [], span = (def.rowSpacing || 7) * 2.54, p = [];
  L.forEach((n, i) => p.push({ num: String(i + 1), x: -span / 2, y: (i - (L.length - 1) / 2) * 2.54, w: 1.7, h: 1.7, shape: i ? 'round' : 'rect', drill: 1.0 }));
  R.forEach((n, i) => p.push({ num: String(L.length + i + 1), x: span / 2, y: (i - (R.length - 1) / 2) * 2.54, w: 1.7, h: 1.7, shape: 'round', drill: 1.0 }));
  return { pads: p, body: { w: span + 2.54, h: Math.max(L.length, R.length) * 2.54 } };
}

export function pcbModel(doc, pcb) {
  const nl = buildNets(doc);
  const rows = new Map(fabRows(doc).rows.map((r) => [r.id, r]));
  const gndNet = nl.nets.findIndex((n) => n.isGnd);
  const netName = (id) => (id == null || id < 0 ? null : nl.nets[id].isGnd ? 'GND' : nl.nets[id].name || 'N' + id);
  const parts = [];
  for (const id of pcb.compIds) {
    const c = doc.comps.find((x) => x.id === id);
    if (!c) continue;
    const pl = pcb.place[id] || (pcb.place[id] = { x: pcb.w / 2, y: pcb.h / 2, rot: 0, side: 'F' });
    const row = rows.get(id);
    const def = c.type === 'ic' ? ICS[c.props.part] || {} : {};
    const pins = getPins(c);
    let fp = row ? row.fp : '', padMap = row ? row.pads : pins.map((p) => p.num);
    let geom;
    if (def.fabSkip && /antenna/i.test(c.props.part || '')) { fp = 'PCB_Trace_Antenna'; geom = footprintGeometry(fp); }
    else if (def.layout === 'header' && !def.footprint && /PinHeader_1x/.test(fp)) geom = headerGeom(def);
    else geom = footprintGeometry(fp, pins.length);
    const T = (x, y) => { const [rx, ry] = rot(pl.side === 'B' ? -x : x, y, pl.rot || 0); return [pl.x + rx, pl.y + ry]; };
    const swap = ((pl.rot || 0) / 90) % 2 === 1;
    const pads = geom.pads.map((g, k) => {
      let pi = -1;
      if (g.name) pi = pins.findIndex((p) => p.name === g.name);
      if (pi < 0 && !g.name) pi = padMap.findIndex((n) => String(n) === g.num);
      let net = pi >= 0 ? nl.pinNet(c.id, pi) : null;
      if ((net == null || pi < 0) && g.gnd && gndNet >= 0) net = gndNet;
      const [x, y] = T(g.x, g.y);
      return { k, num: g.num, pin: pi, pinName: pi >= 0 ? pins[pi].name : g.name || '', x, y, w: swap ? g.h : g.w, h: swap ? g.w : g.h, shape: g.shape, drill: g.drill || 0,
        layers: g.drill ? ['F', 'B'] : [pl.side], net: netName(net), part: c.id };
    });
    // courtyard = body grown to cover every pad
    let cw = geom.body.w, ch = geom.body.h;
    for (const g of geom.pads) { cw = Math.max(cw, 2 * Math.abs(g.x) + g.w + 0.2); ch = Math.max(ch, 2 * Math.abs(g.y) + g.h + 0.2); }
    const bw = swap ? ch : cw, bh = swap ? cw : ch;
    const keepouts = (geom.keepout || []).map((r) => { const a = T(r.x, r.y), b = T(r.x + r.w, r.y + r.h); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]), part: c.id }; });
    const art = (geom.art || []).map((a) => { const pd = pads.find((p) => p.pinName === a.bind || p.num === a.bind); return { net: pd ? pd.net : null, w: a.w, pts: a.pts.map(([x, y]) => T(x, y)), layer: pl.side, part: c.id }; });
    parts.push({ c, id, x0: pl.x, y0: pl.y, ref: c.ref, value: c.props.value || c.props.part || TYPES[c.type]?.name, fp, pl, pads, body: { x: pl.x - bw / 2, y: pl.y - bh / 2, w: bw, h: bh }, keepouts, art,
      antenna: geom.antenna ? T(geom.antenna.x, geom.antenna.y) : null, edge: geom.edge || null, isCap: c.type === 'capacitor' || c.type === 'cap_pol', isXtal: /crystal/i.test(c.props.part || '') || /Crystal/.test(fp) });
  }
  const pads = parts.flatMap((p) => p.pads);
  // currents per net from the last simulation (largest pin current on the net)
  return { parts, pads, nl, netName, byId: new Map(parts.map((p) => [p.id, p])) };
}
export function netCurrents(model, ckt) {
  const out = {};
  if (!ckt || !ckt.op) return out;
  for (const p of model.pads) {
    if (!p.net || p.pin < 0) continue;
    const I = Math.abs((ckt.pinI.get(p.part) || [])[p.pin] || 0);
    if (!(out[p.net] >= I)) out[p.net] = I;
  }
  return out;
}

// ---------------------------------------------------------------- geometry helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function distPtSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
  const t = L ? clamp(((px - x1) * dx + (py - y1) * dy) / L, 0, 1) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function segSeg(a, b) {
  const inter = (p1, p2, p3, p4) => { const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); if (!d) return false; const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d, u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
  if (inter([a.x1, a.y1], [a.x2, a.y2], [b.x1, b.y1], [b.x2, b.y2])) return 0;
  return Math.min(distPtSeg(a.x1, a.y1, b.x1, b.y1, b.x2, b.y2), distPtSeg(a.x2, a.y2, b.x1, b.y1, b.x2, b.y2), distPtSeg(b.x1, b.y1, a.x1, a.y1, a.x2, a.y2), distPtSeg(b.x2, b.y2, a.x1, a.y1, a.x2, a.y2));
}
const rectOf = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h });
function rectRect(a, b) { const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)), dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)); return Math.hypot(dx, dy); }
function segRect(s, r) {
  if (s.x1 >= r.x && s.x1 <= r.x + r.w && s.y1 >= r.y && s.y1 <= r.y + r.h) return 0;
  if (s.x2 >= r.x && s.x2 <= r.x + r.w && s.y2 >= r.y && s.y2 <= r.y + r.h) return 0;
  const e = [[r.x, r.y, r.x + r.w, r.y], [r.x + r.w, r.y, r.x + r.w, r.y + r.h], [r.x, r.y + r.h, r.x + r.w, r.y + r.h], [r.x, r.y, r.x, r.y + r.h]];
  return Math.min(...e.map(([a, b, c, d]) => segSeg(s, { x1: a, y1: b, x2: c, y2: d })));
}
const inRect = (x, y, r, m = 0) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;
const edgeDist = (pcb, x, y) => Math.min(x, y, pcb.w - x, pcb.h - y);
const segLen = (t) => Math.hypot(t.x2 - t.x1, t.y2 - t.y1);

// ---------------------------------------------------------------- connectivity
export function connectivity(model, pcb) {
  const items = [];                     // { kind, ref, net, layers }
  const parent = [];
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const add = (o) => { items.push(o); parent.push(parent.length); return items.length - 1; };
  const padIdx = model.pads.map((p) => add({ kind: 'pad', p, net: p.net, layers: p.layers }));
  const trIdx = pcb.tracks.map((t) => add({ kind: 'track', t, net: t.net, layers: [t.layer] }));
  const viaIdx = pcb.vias.map((v) => add({ kind: 'via', v, net: v.net, layers: ['F', 'B'] }));
  const art = model.parts.flatMap((p) => p.art);
  // pads ↔ tracks
  pcb.tracks.forEach((t, ti) => {
    model.pads.forEach((p, pi) => { if (!p.layers.includes(t.layer)) return; const r = rectOf(p); if (inRect(t.x1, t.y1, r, t.w / 2 - 0.01) || inRect(t.x2, t.y2, r, t.w / 2 - 0.01)) uni(trIdx[ti], padIdx[pi]); });
    pcb.tracks.forEach((u, ui) => { if (ui <= ti || u.layer !== t.layer) return; const tol = (t.w + u.w) / 2 * 0.6; if (distPtSeg(t.x1, t.y1, u.x1, u.y1, u.x2, u.y2) < tol || distPtSeg(t.x2, t.y2, u.x1, u.y1, u.x2, u.y2) < tol || distPtSeg(u.x1, u.y1, t.x1, t.y1, t.x2, t.y2) < tol || distPtSeg(u.x2, u.y2, t.x1, t.y1, t.x2, t.y2) < tol) uni(trIdx[ti], trIdx[ui]); });
    pcb.vias.forEach((v, vi) => { if (distPtSeg(v.x, v.y, t.x1, t.y1, t.x2, t.y2) < v.d / 2 + t.w / 2 - 0.02) uni(trIdx[ti], viaIdx[vi]); });
  });
  pcb.vias.forEach((v, vi) => model.pads.forEach((p, pi) => { if (inRect(v.x, v.y, rectOf(p), v.d / 2 - 0.02)) uni(viaIdx[vi], padIdx[pi]); }));
  // copper artwork (trace antenna) bridges its own pads
  for (const a of art) { const ps = model.pads.filter((p) => p.part === a.part && p.net && p.net === a.net); for (let i = 1; i < ps.length; i++) uni(padIdx[model.pads.indexOf(ps[0])], padIdx[model.pads.indexOf(ps[i])]); }
  // pours join everything of their net on their layer
  for (const z of pcb.zones.filter((z) => z.kind === 'pour')) {
    const zi = add({ kind: 'pour', z, net: z.net, layers: z.layer === 'both' ? ['F', 'B'] : [z.layer] });
    for (let i = 0; i < zi; i++) { const it = items[i]; if (it.net === z.net && it.layers.some((l) => z.layer === 'both' || l === z.layer)) uni(i, zi); }
  }
  // groups of pads per net
  const nets = {};
  model.pads.forEach((p, pi) => { if (!p.net) return; (nets[p.net] ||= []).push(pi); });
  const ratsnest = [];
  let unrouted = 0;
  const perNet = {};
  for (const [net, list] of Object.entries(nets)) {
    if (list.length < 2) { perNet[net] = 0; continue; }
    const groups = new Map();
    for (const pi of list) { const r = find(padIdx[pi]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(model.pads[pi]); }
    const gl = [...groups.values()];
    perNet[net] = gl.length - 1; unrouted += gl.length - 1;
    // Prim over groups using closest pad pairs
    const inT = [0];
    while (inT.length < gl.length) {
      let best = null;
      for (const a of inT) for (let b = 0; b < gl.length; b++) { if (inT.includes(b)) continue; for (const p of gl[a]) for (const q of gl[b]) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (!best || d < best.d) best = { d, p, q, b }; } }
      inT.push(best.b); ratsnest.push({ net, a: best.p, b: best.q, d: best.d });
    }
  }
  return { ratsnest, unrouted, perNet, find, items };
}

// ---------------------------------------------------------------- impedance of a track
export function stackupH(pcb, layer) { return pcb.layers >= 4 ? 0.21 : Math.max(0.2, pcb.thickness - 2 * OZ_MM); }
export function trackZ0(pcb, t) {
  const h = stackupH(pcb, t.layer), er = pcb.er || 4.5;
  const pour = pcb.zones.find((z) => z.kind === 'pour' && z.net === 'GND' && (z.layer === t.layer || z.layer === 'both'));
  if (pour) return { ...cpwg(t.w, pcb.rules.clearance, h, er), kind: 'CPWG' };
  return { ...microstrip(t.w, h, er, OZ_MM * (pcb.copper || 1)), kind: 'microstrip' };
}
export const isRfNet = (name, model) => /^(ANT|ANTF|RF)/i.test(name || '') || model.parts.some((p) => p.art.length && p.pads.some((q) => q.net === name && q.pinName === 'FEED'));

// ---------------------------------------------------------------- DRC
export function runDrc(model, pcb, currents = {}) {
  const R = { ...DEF_RULES, ...pcb.rules }, F = FAB_PRESETS[R.fab] || FAB_PRESETS['JLCPCB standard 2-layer'];
  const out = [];
  const W = (level, kind, msg, at, extra = {}) => out.push({ level, kind, msg, at, ...extra });
  const conn = connectivity(model, pcb);
  for (const [net, n] of Object.entries(conn.perNet)) if (n > 0) { const e = conn.ratsnest.find((r) => r.net === net); W('error', 'unrouted', `${net}: ${n} connection${n > 1 ? 's' : ''} not routed`, e ? [(e.a.x + e.b.x) / 2, (e.a.y + e.b.y) / 2] : null, { net }); }
  // copper objects for clearance
  const cu = [];
  for (const p of model.pads) for (const l of p.layers) cu.push({ kind: 'pad', layer: l, net: p.net, r: rectOf(p), c: p.shape === 'round' && Math.abs(p.w - p.h) < 1e-6 ? { x: p.x, y: p.y, r: p.w / 2 } : null, x: p.x, y: p.y, part: p.part });
  for (const t of pcb.tracks) cu.push({ kind: 'track', layer: t.layer, net: t.net, s: t, w: t.w, x: (t.x1 + t.x2) / 2, y: (t.y1 + t.y2) / 2 });
  for (const v of pcb.vias) for (const l of ['F', 'B']) cu.push({ kind: 'via', layer: l, net: v.net, r: { x: v.x - v.d / 2, y: v.y - v.d / 2, w: v.d, h: v.d }, c: { x: v.x, y: v.y, r: v.d / 2 }, x: v.x, y: v.y });
  const gap = (a, b) => {
    if (a.c || b.c) {
      const [c, o] = a.c ? [a.c, b] : [b.c, a];
      if (o.c) return Math.hypot(c.x - o.c.x, c.y - o.c.y) - c.r - o.c.r;
      if (o.s) return distPtSeg(c.x, c.y, o.s.x1, o.s.y1, o.s.x2, o.s.y2) - c.r - o.w / 2;
      return rectRect({ x: c.x, y: c.y, w: 0, h: 0 }, o.r) - c.r;
    }
    if (a.s && b.s) return segSeg(a.s, b.s) - (a.w + b.w) / 2;
    if (a.s) return segRect(a.s, b.r) - a.w / 2;
    if (b.s) return segRect(b.s, a.r) - b.w / 2;
    return rectRect(a.r, b.r);
  };
  const seen = new Set();
  for (let i = 0; i < cu.length; i++) for (let j = i + 1; j < cu.length; j++) {
    const a = cu[i], b = cu[j];
    if (a.layer !== b.layer || !a.net || !b.net || a.net === b.net) continue;
    if (a.kind === 'pad' && b.kind === 'pad' && a.part === b.part) { const d = rectRect(a.r, b.r); if (d >= F.minSpace) continue; }
    if (Math.abs(a.x - b.x) > 30 || Math.abs(a.y - b.y) > 30) continue;
    const d = gap(a, b);
    if (d < R.clearance - 0.005) {
      const key = [a.net, b.net].sort().join('|') + '@' + Math.round(a.x) + ',' + Math.round(a.y);
      if (seen.has(key)) continue; seen.add(key);
      W(d <= 0 ? 'error' : d < F.minSpace ? 'error' : 'warn', 'clearance', d <= 0 ? `Short: ${a.net} touches ${b.net}` : `Clearance ${d.toFixed(2)} mm between ${a.net} and ${b.net} (rule ${R.clearance} mm${d < F.minSpace ? ', fab minimum ' + F.minSpace : ''})`, [(a.x + b.x) / 2, (a.y + b.y) / 2], { pair: [a, b] });
    }
  }
  // board edge
  for (const o of cu) {
    if (o.kind === 'pad' && model.byId.get(o.part)?.edge) continue;
    const d = o.s ? Math.min(edgeDist(pcb, o.s.x1, o.s.y1), edgeDist(pcb, o.s.x2, o.s.y2)) - o.w / 2 : Math.min(o.r.x, o.r.y, pcb.w - o.r.x - o.r.w, pcb.h - o.r.y - o.r.h);
    if (d < F.edge) W(d < 0 ? 'error' : 'warn', 'edge', `${o.net || 'copper'} is ${d < 0 ? 'off the board' : d.toFixed(2) + ' mm from the board edge (fab needs ' + F.edge + ' mm)'}`, [o.x, o.y]);
  }
  // fab minimums
  for (const t of pcb.tracks) if (t.w < F.minTrack) W('error', 'fab', `${t.net}: ${t.w} mm trace is below the ${F.minTrack} mm fab minimum`, [(t.x1 + t.x2) / 2, (t.y1 + t.y2) / 2]);
  for (const v of pcb.vias) { if (v.drill < F.minDrill) W('error', 'fab', `Via drill ${v.drill} mm below the ${F.minDrill} mm minimum`, [v.x, v.y]); if ((v.d - v.drill) / 2 < F.minAnnular) W('error', 'fab', `Via annular ring ${((v.d - v.drill) / 2).toFixed(2)} mm below ${F.minAnnular} mm`, [v.x, v.y]); }
  // current vs width
  const th = OZ_MM * (pcb.copper || 1);
  const warned = new Set();
  for (const t of pcb.tracks) {
    const I = currents[t.net]; if (!(I > 0.05) || warned.has(t.net)) continue;
    const need = ipcWidth(I, th, 10, false);
    if (t.w < need * 0.95) { warned.add(t.net); W('warn', 'width', `${t.net} carries ≈ ${(I * 1000).toFixed(0)} mA: ${t.w} mm trace is too narrow (≥ ${need.toFixed(2)} mm for a 10 °C rise)`, [(t.x1 + t.x2) / 2, (t.y1 + t.y2) / 2], { net: t.net }); }
  }
  // antenna keep-outs and edge placement
  const kos = model.parts.flatMap((p) => p.keepouts).concat(pcb.zones.filter((z) => z.kind === 'keepout').map((z) => ({ x: z.x, y: z.y, w: z.w, h: z.h, part: null })));
  for (const k of kos) {
    const inside = (o) => o.part !== k.part && (o.s ? segRect(o.s, k) < o.w / 2 : rectRect(o.r, k) <= 0);
    // the antenna's own feed / ground connections have to reach its pads: allow them right at those pads
    const ownPads = k.part ? model.pads.filter((p) => p.part === k.part && p.net) : [];
    const ownNear = (o) => ownPads.some((p) => p.net === o.net && (o.s ? segRect(o.s, rectOf(p)) : rectRect(o.r, rectOf(p))) < 1.2);
    const bad = cu.filter((o) => inside(o) && !(o.kind === 'pad' && o.part === k.part) && !ownNear(o));
    if (bad.length) W('error', 'keepout', `${bad.length} copper item${bad.length > 1 ? 's' : ''} inside ${k.part ? 'the antenna keep-out of ' + model.byId.get(k.part).ref : 'a keep-out'} (${[...new Set(bad.map((o) => o.net))].slice(0, 4).join(', ')})`, [k.x + k.w / 2, k.y + k.h / 2], { keepout: true });
    for (const p of model.parts) if (p.id !== k.part && rectRect(p.body, k) <= 0 && k.part) W('error', 'keepout', `${p.ref} sits in the antenna keep-out of ${model.byId.get(k.part).ref}`, [p.pl.x, p.pl.y], { keepout: true });
  }
  for (const p of model.parts) if (p.antenna) { const d = edgeDist(pcb, p.antenna[0], p.antenna[1]); if (d > 1) W('warn', 'antenna', `${p.ref}: the antenna end is ${d.toFixed(1)} mm from the board edge — put it at the edge (or over it)`, p.antenna, { ref: p.ref }); }
  // decoupling distance
  for (const p of model.parts) {
    if (p.isCap || !['ic', 'reg', 'opamp'].includes(p.c.type)) continue;
    const pinsPwr = p.pads.filter((q) => q.net && q.net !== 'GND' && q.pin >= 0 && (getPins(p.c)[q.pin]?.fn === 'pwr' || (p.c.type === 'reg' && /IN|OUT/.test(q.pinName))));
    const done = new Set();
    for (const q of pinsPwr) {
      if (done.has(q.net)) continue; done.add(q.net);
      const caps = model.parts.filter((c) => c.isCap && c.pads.some((a) => a.net === q.net) && c.pads.some((a) => a.net === 'GND'));
      if (!caps.length) continue;
      const d = Math.min(...caps.flatMap((c) => c.pads.filter((a) => a.net === q.net).map((a) => Math.hypot(a.x - q.x, a.y - q.y))));
      if (d > R.decapDist) W('warn', 'decoupling', `${p.ref} ${q.pinName}: nearest ${q.net} capacitor is ${d.toFixed(1)} mm away (keep one within ${R.decapDist} mm)`, [q.x, q.y], { ref: p.ref });
    }
  }
  // crystals
  for (const x of model.parts.filter((p) => p.isXtal)) {
    for (const q of x.pads.filter((a) => a.net && a.net !== 'GND')) {
      const ic = model.pads.filter((a) => a.net === q.net && a.part !== x.id && !model.byId.get(a.part).isCap);
      if (ic.length) { const d = Math.min(...ic.map((a) => Math.hypot(a.x - q.x, a.y - q.y))); if (d > R.xtalDist) W('warn', 'crystal', `${x.ref}: ${d.toFixed(1)} mm from its chip pin on ${q.net} — keep crystal traces under ≈ ${R.xtalDist} mm`, [q.x, q.y], { ref: x.ref }); }
    }
    const nets = new Set(x.pads.map((a) => a.net));
    const under = pcb.tracks.filter((t) => !nets.has(t.net) && t.net !== 'GND' && segRect(t, x.body) < t.w / 2);
    if (under.length) W('warn', 'crystal', `${x.ref}: ${[...new Set(under.map((t) => t.net))].join(', ')} routed under the crystal — keep it clear`, [x.pl.x, x.pl.y], { ref: x.ref });
  }
  // RF traces
  for (const t of pcb.tracks) if (isRfNet(t.net, model)) { const z = trackZ0(pcb, t); if (Math.abs(z.z0 - 50) > 10 && !warned.has('rf' + t.net)) { warned.add('rf' + t.net); W('warn', 'rf', `${t.net}: ${t.w} mm ${z.kind} ≈ ${z.z0.toFixed(0)} Ω — aim for 50 Ω (try the Impedance tool)`, [(t.x1 + t.x2) / 2, (t.y1 + t.y2) / 2], { net: t.net }); } }
  for (const v of pcb.vias) if (isRfNet(v.net, model)) W('warn', 'rf', `Via on the RF net ${v.net} — keep the antenna feed on one layer`, [v.x, v.y]);
  // courtyard overlaps
  for (let i = 0; i < model.parts.length; i++) for (let j = i + 1; j < model.parts.length; j++) {
    const a = model.parts[i], b = model.parts[j];
    if (a.pl.side !== b.pl.side && !a.pads.some((p) => p.drill) && !b.pads.some((p) => p.drill)) continue;
    const ov = Math.min(a.body.x + a.body.w, b.body.x + b.body.w) - Math.max(a.body.x, b.body.x), oh = Math.min(a.body.y + a.body.h, b.body.y + b.body.h) - Math.max(a.body.y, b.body.y);
    if (ov > 0.1 && oh > 0.1) W('warn', 'overlap', `${a.ref} overlaps ${b.ref}`, [(a.pl.x + b.pl.x) / 2, (a.pl.y + b.pl.y) / 2]);
  }
  for (const p of model.parts) if (p.body.x < -0.01 || p.body.y < -0.01 || p.body.x + p.body.w > pcb.w + 0.01 || p.body.y + p.body.h > pcb.h + 0.01) { if (!(p.antenna && edgeDist(pcb, p.antenna[0], p.antenna[1]) < 3)) W('warn', 'outside', `${p.ref} hangs over the board edge`, [p.pl.x, p.pl.y]); }
  out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
  return { issues: out, conn };
}

// ---------------------------------------------------------------- course goals
export function trackLen(pcb, net) { return pcb.tracks.filter((t) => t.net === net).reduce((s, t) => s + segLen(t), 0); }
export function checkGoals(model, pcb, goals, drc) {
  const D = drc || runDrc(model, pcb);
  const part = (ref) => model.parts.find((p) => p.ref === ref);
  return (goals || []).map((g) => {
    let ok = false, detail = '';
    try {
      switch (g.type) {
        case 'routed': ok = g.nets ? g.nets.every((n) => (D.conn.perNet[n] || 0) === 0 && model.pads.some((p) => p.net === n)) : D.conn.unrouted === 0; detail = `${D.conn.unrouted} unrouted`; break;
        case 'drc': { const e = D.issues.filter((i) => i.level === 'error').length, w = D.issues.filter((i) => i.level === 'warn').length; ok = g.level === 'warn' ? e + w === 0 : e === 0; detail = `${e} errors, ${w} warnings`; break; }
        case 'traceWidth': { const ts = pcb.tracks.filter((t) => t.net === g.net); ok = ts.length > 0 && ts.every((t) => t.w >= g.min - 1e-6); detail = ts.length ? `narrowest ${Math.min(...ts.map((t) => t.w))} mm` : 'no traces yet'; break; }
        case 'pour': { const gl = { top: 'F', bottom: 'B', F: 'F', B: 'B' }[g.layer]; ok = pcb.zones.some((z) => z.kind === 'pour' && z.net === g.net && (!gl || z.layer === gl || z.layer === 'both')); break; }
        case 'near': {
          const a = part(g.a), b = part(g.b); if (!a || !b) { detail = 'part missing'; break; }
          let d;
          if (g.pin) { const bp = b.pads.filter((p) => p.pinName === g.pin); const ap = a.pads.filter((p) => bp.some((q) => q.net && q.net === p.net)); const src = ap.length ? ap : a.pads; d = Math.min(...bp.flatMap((q) => src.map((p) => Math.hypot(p.x - q.x, p.y - q.y)))); }
          else d = Math.hypot(a.pl.x - b.pl.x, a.pl.y - b.pl.y);
          ok = d <= g.max; detail = `${d.toFixed(1)} mm`; break;
        }
        case 'atEdge': { const p = part(g.ref); if (!p || !p.antenna) { detail = 'no antenna'; break; } const d = edgeDist(pcb, p.antenna[0], p.antenna[1]); ok = d <= g.max; detail = `${d.toFixed(1)} mm from the edge`; break; }
        case 'antennaClear': ok = !D.issues.some((i) => i.keepout); break;
        case 'impedance': { const ts = pcb.tracks.filter((t) => t.net === g.net); const zs = ts.map((t) => trackZ0(pcb, t).z0); ok = ts.length > 0 && zs.every((z) => Math.abs(z - g.target) <= g.tol); detail = zs.length ? zs.map((z) => z.toFixed(0) + ' Ω').slice(0, 3).join(', ') : 'no traces yet'; break; }
        case 'viaFence': {
          const ts = pcb.tracks.filter((t) => t.net === g.net); if (!ts.length) { detail = 'no traces yet'; break; }
          ok = ts.every((t) => {
            const L = segLen(t); const vs = pcb.vias.filter((v) => v.net === 'GND' && distPtSeg(v.x, v.y, t.x1, t.y1, t.x2, t.y2) < 2.5);
            const pos = vs.map((v) => ((v.x - t.x1) * (t.x2 - t.x1) + (v.y - t.y1) * (t.y2 - t.y1)) / Math.max(L, 1e-9)).filter((s) => s > -1 && s < L + 1).sort((a, b) => a - b);
            const pts = [0, ...pos, L]; let gapMax = 0; for (let i = 1; i < pts.length; i++) gapMax = Math.max(gapMax, pts[i] - pts[i - 1]);
            return L < g.maxSpacing || gapMax <= g.maxSpacing + 0.3;
          });
          detail = `${pcb.vias.filter((v) => v.net === 'GND').length} GND vias`; break;
        }
        case 'stitching': { const n = pcb.vias.filter((v) => v.net === g.net).length; ok = n >= g.minVias; detail = `${n} vias`; break; }
        case 'noCopperUnder': { const p = part(g.ref); if (!p) break; const nets = new Set(p.pads.map((q) => q.net)); const bad = pcb.tracks.filter((t) => !nets.has(t.net) && segRect(t, p.body) < t.w / 2).concat(pcb.vias.filter((v) => !nets.has(v.net) && inRect(v.x, v.y, p.body))); ok = !bad.length; detail = bad.length ? `${bad.length} crossing` : 'clear'; break; }
        case 'lengthMatch': { const la = trackLen(pcb, g.a), lb = trackLen(pcb, g.b); ok = la > 0 && lb > 0 && Math.abs(la - lb) <= g.maxDiff && !(D.conn.perNet[g.a] || D.conn.perNet[g.b]); detail = `${la.toFixed(1)} vs ${lb.toFixed(1)} mm`; break; }
        case 'boardSize': ok = pcb.w <= g.maxW + 1e-6 && pcb.h <= g.maxH + 1e-6; detail = `${pcb.w} × ${pcb.h} mm`; break;
        case 'exported': ok = !!pcb.exported; break;
        default: detail = 'unknown goal';
      }
    } catch (e) { detail = 'could not check'; }
    return { goal: g, ok, detail };
  });
}

// ---------------------------------------------------------------- auto-place
export function autoPlace(model, pcb) {
  const P = model.parts.filter((p) => !p.pl.locked);
  const all = model.parts;
  const margin = 1;
  // antennas to the top edge, connectors to the bottom edge
  for (const p of P) {
    if (p.antenna) { const ay = p.antenna[1] - p.pl.y; p.pl.rot = 0; p.pl.side = 'F'; p.pl.y = Math.max(-ay, p.body.h / 2 - 2.5); p.pl.x = clamp(p.pl.x, p.body.w / 2 + 1, pcb.w - p.body.w / 2 - 1); p.fixed = true; }
    else if (p.edge === 'bottom') { p.pl.rot = 0; p.pl.y = pcb.h - p.body.h / 2 + 1; p.pl.x = clamp(p.pl.x, p.body.w / 2, pcb.w - p.body.w / 2); p.fixed = true; }
  }
  // which IC power pin each decoupling capacitor serves
  const dec = new Map();
  for (const c of P.filter((p) => p.isCap)) {
    const net = c.pads.find((a) => a.net && a.net !== 'GND')?.net;
    if (!net || !c.pads.some((a) => a.net === 'GND')) continue;
    const tgt = model.pads.filter((a) => a.net === net && a.part !== c.id && !model.byId.get(a.part).isCap && ['ic', 'reg'].includes(model.byId.get(a.part).c.type));
    if (tgt.length) { const own = model.byId.get(tgt[0].part); dec.set(c.id, { part: tgt[0].part, ox: tgt[0].x - own.pl.x, oy: tgt[0].y - own.pl.y }); }
  }
  for (let it = 0; it < 220; it++) {
    const F = new Map(P.map((p) => [p.id, [0, 0]]));
    // net attraction toward the centroid of the other pads
    const byNet = {};
    for (const a of model.pads) if (a.net && a.net !== 'GND') (byNet[a.net] ||= []).push(a);
    for (const list of Object.values(byNet)) {
      if (list.length < 2 || list.length > 12) continue;
      const parts = [...new Set(list.map((a) => a.part))];
      const cx = parts.reduce((s, id) => s + model.byId.get(id).pl.x, 0) / parts.length, cy = parts.reduce((s, id) => s + model.byId.get(id).pl.y, 0) / parts.length;
      for (const id of parts) { const f = F.get(id); if (!f) continue; const p = model.byId.get(id); f[0] += (cx - p.pl.x) * 0.05; f[1] += (cy - p.pl.y) * 0.05; }
    }
    for (const [cid, d] of dec) { const f = F.get(cid); if (!f) continue; const p = model.byId.get(cid), o = model.byId.get(d.part); const tx = o.pl.x + d.ox, ty = o.pl.y + d.oy; f[0] += (tx - p.pl.x) * 0.3; f[1] += (ty - p.pl.y) * 0.3; }
    // overlap repulsion
    for (const a of all) for (const b of all) {
      if (a === b) continue;
      const fa = F.get(a.id); if (!fa) continue;
      const ox = (a.body.w + b.body.w) / 2 + 0.6 - Math.abs(a.pl.x - b.pl.x), oy = (a.body.h + b.body.h) / 2 + 0.6 - Math.abs(a.pl.y - b.pl.y);
      if (ox > 0 && oy > 0) { if (ox < oy) fa[0] += Math.sign(a.pl.x - b.pl.x || Math.random() - 0.5) * ox * 0.5; else fa[1] += Math.sign(a.pl.y - b.pl.y || Math.random() - 0.5) * oy * 0.5; }
      for (const k0 of b.keepouts) { const k = { ...k0, x: k0.x + b.pl.x - b.x0, y: k0.y + b.pl.y - b.y0 }; if (rectRect(a.body, k) <= 0) fa[1] += 0.8; }
    }
    for (const p of P) {
      if (p.fixed) continue;
      const f = F.get(p.id);
      p.pl.x = clamp(p.pl.x + clamp(f[0], -2, 2), p.body.w / 2 + margin, pcb.w - p.body.w / 2 - margin);
      p.pl.y = clamp(p.pl.y + clamp(f[1], -2, 2), p.body.h / 2 + margin, pcb.h - p.body.h / 2 - margin);
      p.body.x = p.pl.x - p.body.w / 2; p.body.y = p.pl.y - p.body.h / 2;
    }
  }
  legalize(model, pcb, P);
  for (const p of P) { p.pl.x = Math.round(p.pl.x * 10) / 10; p.pl.y = Math.round(p.pl.y * 10) / 10; delete p.fixed; }
}

/** Move parts the shortest distance needed so nothing overlaps (big parts first, spiral search). */
export function legalize(model, pcb, movable = null) {
  const gapMm = 0.8, M = new Set((movable || model.parts.filter((p) => !p.pl.locked)).map((p) => p.id));
  const placed = [];
  const kos = model.parts.flatMap((p) => p.keepouts.map((k) => ({ ...k, x: k.x + p.pl.x - p.x0, y: k.y + p.pl.y - p.y0, part: p.id })));
  const rectAt = (p, x, y) => ({ x: x - p.body.w / 2 - gapMm / 2, y: y - p.body.h / 2 - gapMm / 2, w: p.body.w + gapMm, h: p.body.h + gapMm });
  const ok = (p, x, y) => {
    const r = rectAt(p, x, y);
    if (p.edge && p.pads.some((q) => { const qx = q.x - p.x0 + x, qy = q.y - p.y0 + y; return qx - q.w / 2 < 0.3 || qy - q.h / 2 < 0.3 || qx + q.w / 2 > pcb.w - 0.3 || qy + q.h / 2 > pcb.h - 0.3; })) return false;
    if (!p.antenna && !p.edge && (r.x < 0.3 || r.y < 0.3 || r.x + r.w > pcb.w - 0.3 || r.y + r.h > pcb.h - 0.3)) return false;
    for (const q of placed) if (rectRect(r, rectAt(q, q.pl.x, q.pl.y)) <= 0 && rectRect(rectAt(p, x, y), rectAt(q, q.pl.x, q.pl.y)) <= 0 && Math.min(r.x + r.w, q.pl.x + q.body.w / 2 + gapMm / 2) - Math.max(r.x, q.pl.x - q.body.w / 2 - gapMm / 2) > 0.01 && Math.min(r.y + r.h, q.pl.y + q.body.h / 2 + gapMm / 2) - Math.max(r.y, q.pl.y - q.body.h / 2 - gapMm / 2) > 0.01) return false;
    for (const k of kos) if (k.part !== p.id && Math.min(r.x + r.w, k.x + k.w) - Math.max(r.x, k.x) > 0.01 && Math.min(r.y + r.h, k.y + k.h) - Math.max(r.y, k.y) > 0.01) return false;
    return true;
  };
  const order = [...model.parts].sort((a, b) => (M.has(a.id) ? 1 : 0) - (M.has(b.id) ? 1 : 0) || (b.antenna ? 1 : 0) - (a.antenna ? 1 : 0) || b.body.w * b.body.h - a.body.w * a.body.h);
  for (const p of order) {
    if (M.has(p.id) && !ok(p, p.pl.x, p.pl.y)) {
      let found = null;
      for (let r = 0.5; r < Math.max(pcb.w, pcb.h) && !found; r += 0.5) for (let a = 0; a < 2 * Math.PI && !found; a += Math.PI / Math.max(6, Math.round(r * 4))) {
        const x = p.pl.x + r * Math.cos(a), y = p.pl.y + r * Math.sin(a);
        if (ok(p, x, y)) found = [x, y];
      }
      if (found) { p.pl.x = found[0]; p.pl.y = found[1]; }
    }
    p.body.x = p.pl.x - p.body.w / 2; p.body.y = p.pl.y - p.body.h / 2;
    placed.push(p);
  }
}

// ---------------------------------------------------------------- auto-route (grid A*, two layers)
export function autoRoute(model, pcb, currents = {}, opts = {}) {
  const R = { ...DEF_RULES, ...pcb.rules };
  const fine = model.pads.some((p) => p.net && Math.min(p.w, p.h) < 0.3);
  const G = opts.grid || (fine ? 0.1 : 0.25), NX = Math.ceil(pcb.w / G) + 1, NY = Math.ceil(pcb.h / G) + 1, NC = NX * NY;
  const netIds = new Map(); const nid = (n) => { if (!n) return -1; if (!netIds.has(n)) netIds.set(n, netIds.size + 1); return netIds.get(n); };
  const padShape = (p) => { const r = rectOf(p); return { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h, d: (x, y) => rectRect({ x, y, w: 0, h: 0 }, r) }; };
  const segShape = (t) => ({ x0: Math.min(t.x1, t.x2) - t.w / 2, y0: Math.min(t.y1, t.y2) - t.w / 2, x1: Math.max(t.x1, t.x2) + t.w / 2, y1: Math.max(t.y1, t.y2) + t.w / 2, d: (x, y) => distPtSeg(x, y, t.x1, t.y1, t.x2, t.y2) - t.w / 2 });
  const viaShape = (v) => ({ x0: v.x - v.d / 2, y0: v.y - v.d / 2, x1: v.x + v.d / 2, y1: v.y + v.d / 2, d: (x, y) => Math.hypot(x - v.x, y - v.y) - v.d / 2 });
  const kos = model.parts.flatMap((p) => p.keepouts).concat(pcb.zones.filter((z) => z.kind === 'keepout'));
  const mark = (arr, l, n, sh, infl) => {
    const i0 = Math.max(0, Math.floor((sh.x0 - infl) / G)), i1 = Math.min(NX - 1, Math.ceil((sh.x1 + infl) / G)), j0 = Math.max(0, Math.floor((sh.y0 - infl) / G)), j1 = Math.min(NY - 1, Math.ceil((sh.y1 + infl) / G));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (sh.d(i * G, j * G) >= infl - 1e-6) continue;
      const k = l * NC + j * NX + i, o = arr[k];
      arr[k] = o === 0 || o === n ? n : -1;
    }
  };
  const pourGnd = pcb.zones.some((z) => z.kind === 'pour' && z.net === 'GND');
  // ground vias go in first, right beside each SMD ground pad, the way a designer would do it
  const gv0 = pourGnd ? groundPadVias(model, pcb) : 0;
  const fixedT = new Set(pcb.tracks), fixedV = new Set(pcb.vias);       // user copper (and those ground vias) is never ripped up
  // phantom escape stubs: on the first pass every fine-pitch pad owns a short straight strip out from its end, so
  // neighbouring nets cannot park across a pin before it gets out; later passes drop them to free the space
  const stubs = [];
  for (const p of model.pads) {
    if (!p.net || p.drill || Math.min(p.w, p.h) >= 0.35) continue;
    const part = model.byId.get(p.part); if (!part) continue;
    const horiz = p.w > p.h, dir = horiz ? Math.sign(p.x - part.pl.x) || 1 : Math.sign(p.y - part.pl.y) || 1, ext = (horiz ? p.w : p.h) / 2 + 0.6;
    stubs.push({ l: p.layers[0] === 'F' ? 0 : 1, net: p.net, sh: segShape({ x1: p.x, y1: p.y, x2: horiz ? p.x + dir * ext : p.x, y2: horiz ? p.y : p.y + dir * ext, w: Math.min(p.w, p.h) }) });
  }
  let lanesOn = stubs.length > 0;
  const build = (infl, withAuto) => {
    const arr = new Int32Array(2 * NC);
    if (lanesOn) for (const st of stubs) mark(arr, st.l, nid(st.net), st.sh, infl);
    for (const p of model.pads) for (const l of p.layers) mark(arr, l === 'F' ? 0 : 1, p.net ? nid(p.net) : -1, padShape(p), infl);
    for (const t of pcb.tracks) if (withAuto || fixedT.has(t)) mark(arr, t.layer === 'F' ? 0 : 1, nid(t.net), segShape(t), infl);
    for (const v of pcb.vias) if (withAuto || fixedV.has(v)) for (const l of [0, 1]) mark(arr, l, nid(v.net), viaShape(v), infl);
    for (const a of model.parts.flatMap((p) => p.art)) for (let i = 1; i < a.pts.length; i++) mark(arr, a.layer === 'F' ? 0 : 1, -1, segShape({ x1: a.pts[i - 1][0], y1: a.pts[i - 1][1], x2: a.pts[i][0], y2: a.pts[i][1], w: a.w }), infl);
    for (const k of kos) {
      // an antenna's own feed and ground may run inside its keep-out, close to their pads (as the DRC allows)
      const own = k.part ? model.pads.filter((p) => p.part === k.part && p.net).map((p) => ({ n: nid(p.net), r: rectOf(p) })) : [];
      const e = Math.max(0, infl - R.clearance) + 0.05;
      for (let j = Math.max(0, Math.floor((k.y - e) / G)); j <= Math.min(NY - 1, Math.ceil((k.y + k.h + e) / G)); j++) for (let i = Math.max(0, Math.floor((k.x - e) / G)); i <= Math.min(NX - 1, Math.ceil((k.x + k.w + e) / G)); i++) {
        if (rectRect({ x: i * G, y: j * G, w: 0, h: 0 }, k) >= e) continue;
        let near = null, best = 1.2;
        for (const o of own) { const dd = rectRect({ x: i * G, y: j * G, w: 0, h: 0 }, o.r); if (dd < best) { best = dd; near = o; } }
        for (const l of [0, 1]) { const kk = l * NC + j * NX + i, o = arr[kk]; arr[kk] = near && (o === 0 || o === near.n) ? near.n : -1; }
      }
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (edgeDist(pcb, i * G, j * G) < Math.max(0.5, infl)) { arr[j * NX + i] = -1; arr[NC + j * NX + i] = -1; }
    return arr;
  };
  const classes = new Map();
  const mkClass = (infl) => ({ infl, arr: build(infl, true), hard: build(infl, false) });
  const getClass = (w) => { const key = w.toFixed(3); if (!classes.has(key)) classes.set(key, mkClass(R.clearance + w / 2)); return classes.get(key); };
  let viaCls = mkClass(R.clearance + R.viaD / 2);
  const rebuildAll = () => { for (const [k, c] of classes) classes.set(k, mkClass(c.infl)); viaCls = mkClass(viaCls.infl); };
  const addCopper = (fn) => { for (const c of [...classes.values(), viaCls]) fn(c.arr, c.infl); };
  const wFor = (net) => { const I = currents[net] || 0; return Math.max(R.track, I > 0.05 ? Math.ceil(ipcWidth(I, OZ_MM * (pcb.copper || 1), 10) * 20) / 20 : 0, /^(VBUS|VSYS|BAT|VIN|V\+)/i.test(net) ? R.powerTrack : 0); };
  const FM = (FAB_PRESETS[R.fab] || FAB_PRESETS['JLCPCB standard 2-layer']).minTrack;
  const g = new Float64Array(2 * NC), from = new Int32Array(2 * NC), heap = new Int32Array(16 * NC), fk = new Float64Array(16 * NC);
  const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];
  const RIP = 40;   // cost of crossing someone else's auto-routed copper in a rip-up search
  // escape lanes: the strip straight out from each fine-pitch pad belongs to that pad's net, so other nets avoid parking across it
  const esc = new Int32Array(2 * NC), ESC = 3;
  for (const p of model.pads) {
    if (!p.net || p.drill || Math.min(p.w, p.h) >= 0.35) continue;
    const part = model.byId.get(p.part); if (!part) continue;
    const horiz = p.w > p.h, dir = horiz ? Math.sign(p.x - part.pl.x) || 1 : Math.sign(p.y - part.pl.y) || 1, L = 1.0;
    const half = Math.min(p.w, p.h) / 2 + 0.05;
    const r = horiz ? { x0: dir > 0 ? p.x + p.w / 2 : p.x - p.w / 2 - L, x1: dir > 0 ? p.x + p.w / 2 + L : p.x - p.w / 2, y0: p.y - half, y1: p.y + half }
      : { y0: dir > 0 ? p.y + p.h / 2 : p.y - p.h / 2 - L, y1: dir > 0 ? p.y + p.h / 2 + L : p.y - p.h / 2, x0: p.x - half, x1: p.x + half };
    const l = p.layers[0] === 'F' ? 0 : 1, n = nid(p.net);
    for (let j = Math.max(0, Math.ceil(r.y0 / G)); j <= Math.min(NY - 1, Math.floor(r.y1 / G)); j++) for (let i = Math.max(0, Math.ceil(r.x0 / G)); i <= Math.min(NX - 1, Math.floor(r.x1 / G)); i++) { const k = l * NC + j * NX + i; if (!esc[k]) esc[k] = n; }
  }

  // A* on the two-layer grid. soft = may pass through other nets' auto-routed copper (at a cost).
  function search(job, w, soft) {
    const n = nid(job.net), cls = getClass(w), A = soft ? cls.hard : cls.arr, Afull = cls.arr, V = soft ? viaCls.hard : viaCls.arr, Vfull = viaCls.arr;
    const cell = (x, y) => [clamp(Math.round(x / G), 0, NX - 1), clamp(Math.round(y / G), 0, NY - 1)];
    const [si, sj] = cell(job.a.x, job.a.y), [ei, ej] = cell(job.b.x, job.b.y);
    const sL = job.a.layers.map((l) => (l === 'F' ? 0 : 1)), eL = job.b.layers.map((l) => (l === 'F' ? 0 : 1));
    const ra = rectOf(job.a), rb = rectOf(job.b);
    // cells inside the end pads are always enterable, but only where the whole trace width stays on the pad
    const shrink = (r) => { const mx = Math.min(w / 2, r.w / 2 - 0.001), my = Math.min(w / 2, r.h / 2 - 0.001); return { x: r.x + mx, y: r.y + my, w: r.w - 2 * mx, h: r.h - 2 * my }; };
    const ra2 = shrink(ra), rb2 = shrink(rb);
    const inEnd = (i, j, l) => (sL.includes(l) && inRect(i * G, j * G, ra2, 0.001)) || (eL.includes(l) && inRect(i * G, j * G, rb2, 0.001));
    g.fill(Infinity); from.fill(-1);
    let hn = 0;
    const push = (k, f) => { let i = hn++; heap[i] = k; fk[i] = f; while (i > 0) { const p = (i - 1) >> 1; if (fk[p] <= fk[i]) break; const tk = heap[p], tf = fk[p]; heap[p] = heap[i]; fk[p] = fk[i]; heap[i] = tk; fk[i] = tf; i = p; } };
    const pop = () => { const top = heap[0]; hn--; if (hn > 0) { heap[0] = heap[hn]; fk[0] = fk[hn]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hn && fk[l] < fk[m]) m = l; if (r < hn && fk[r] < fk[m]) m = r; if (m === i) break; const tk = heap[m], tf = fk[m]; heap[m] = heap[i]; fk[m] = fk[i]; heap[i] = tk; fk[i] = tf; i = m; } } return top; };
    const H = (i, j) => Math.hypot(i - ei, j - ej);
    for (const l of sL) { const k = l * NC + sj * NX + si; g[k] = 0; push(k, H(si, sj)); }
    let goal = -1, steps = 0;
    while (hn > 0 && hn < heap.length - 16 && steps++ < 6 * NC) {
      const k = pop(), l = k >= NC ? 1 : 0, rem = k - l * NC, j = (rem / NX) | 0, i = rem - j * NX;
      if (i === ei && j === ej && eL.includes(l)) { goal = k; break; }
      const gk = g[k];
      for (let d = 0; d < 8; d++) {
        const ni = i + DI[d], nj = j + DJ[d]; if (ni < 0 || nj < 0 || ni >= NX || nj >= NY) continue;
        const nk = l * NC + nj * NX + ni, o = A[nk];
        if (o !== 0 && o !== n && !inEnd(ni, nj, l)) continue;
        if (d >= 4) {   // no corner-cutting: a diagonal step can pass closer to an obstacle corner than either end cell
          const ka = l * NC + j * NX + ni, kb = l * NC + nj * NX + i, oa = A[ka], ob = A[kb];
          if ((oa !== 0 && oa !== n && !inEnd(ni, j, l)) || (ob !== 0 && ob !== n && !inEnd(i, nj, l))) continue;
        }
        const of = Afull[nk];
        const ng = gk + DC[d] + (l ? 0.2 : 0) + (esc[nk] && esc[nk] !== n ? ESC : 0) + (soft && of !== 0 && of !== n && !inEnd(ni, nj, l) ? RIP : 0);
        if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + H(ni, nj)); }
      }
      if (pcb.layers >= 2) {
        const ok2 = (1 - l) * NC + rem, ov = V[rem], ov2 = V[NC + rem], oa = A[ok2];
        if ((ov === 0 || ov === n) && (ov2 === 0 || ov2 === n) && (oa === 0 || oa === n)) {
          const pen = soft && ((Vfull[rem] !== 0 && Vfull[rem] !== n) || (Vfull[NC + rem] !== 0 && Vfull[NC + rem] !== n)) ? RIP : 0;
          const ng = gk + 8 + pen; if (ng < g[ok2]) { g[ok2] = ng; from[ok2] = k; push(ok2, ng + H(i, j)); }
        }
      }
    }
    if (goal < 0) {
      return null;
    }
    const pts = [];
    for (let k = goal; k >= 0; k = from[k]) { const l = k >= NC ? 1 : 0, rem = k - l * NC; pts.push([l, (rem % NX) * G, Math.floor(rem / NX) * G, k]); }
    pts.reverse();
    // snap the ends onto the pad centres; where the path changes layer right at an end, the via stays on its
    // checked grid cell and a short stub runs on to the pad centre instead
    const n1 = pts.length - 1;
    if (n1 > 0 && pts[n1 - 1][0] !== pts[n1][0]) { if (Math.hypot(pts[n1][1] - job.b.x, pts[n1][2] - job.b.y) > 1e-3) pts.push([pts[n1][0], job.b.x, job.b.y, -1]); }
    else { pts[n1][1] = job.b.x; pts[n1][2] = job.b.y; }
    if (n1 > 0 && pts[1][0] !== pts[0][0]) { if (Math.hypot(pts[0][1] - job.a.x, pts[0][2] - job.a.y) > 1e-3) pts.unshift([pts[0][0], job.a.x, job.a.y, -1]); }
    else { pts[0][1] = job.a.x; pts[0][2] = job.a.y; }
    return pts;
  }
  const commit = (job, w, pts) => {
    const net = job.net, n = nid(net), newT = [], newV = [];
    const flush = (seg) => { for (let i = 1; i < seg.length; i++) newT.push({ id: uid('t'), net, layer: seg[0][0] === 0 ? 'F' : 'B', w, x1: +seg[i - 1][1].toFixed(3), y1: +seg[i - 1][2].toFixed(3), x2: +seg[i][1].toFixed(3), y2: +seg[i][2].toFixed(3) }); };
    let run = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (p[0] !== run[0][0]) { flush(dedupe(run)); newV.push({ id: uid('v'), net, x: +p[1].toFixed(3), y: +p[2].toFixed(3), d: R.viaD, drill: R.viaDrill }); run = [p]; continue; }
      run.push(p);
    }
    flush(dedupe(run));
    pcb.tracks.push(...newT); pcb.vias.push(...newV);
    addCopper((arr, infl) => { for (const t of newT) mark(arr, t.layer === 'F' ? 0 : 1, n, segShape(t), infl); for (const v of newV) for (const l of [0, 1]) mark(arr, l, n, viaShape(v), infl); });
  };
  const widthOf = (job) => {
    let w = wFor(job.net);
    const pmin = Math.min(job.a.w, job.a.h, job.b.w, job.b.h);
    if (w > pmin && w <= R.track + 1e-6) w = Math.max(Math.ceil((FM + 0.02) * 100) / 100, Math.floor(pmin * 100) / 100);
    return w;
  };
  const pending = () => connectivity(model, pcb).ratsnest.filter((r) => r.net !== 'GND' || !pourGnd).sort((a, b) => a.d - b.d);
  const jobs0 = pending().length;
  let rips = 0;
  for (let pass = 0; pass < 4; pass++) {
    const jobs = pending();
    if (!jobs.length) break;
    let progress = false;
    for (const job of jobs) {
      const w = widthOf(job);
      let pts = search(job, w, false);
      if (!pts && pass > 0 && rips < 30) {
        const soft = search(job, w, true);
        if (soft) {
          // nets whose auto-routed copper the soft path crosses get ripped up and re-queued
          const n = nid(job.net), cls = getClass(w), victims = new Set();
          for (const p of soft) {
            const k = p[3]; if (k < 0) continue; const l = k >= NC ? 1 : 0;
            if (cls.arr[k] === 0 || cls.arr[k] === n) continue;
            const x = p[1], y = p[2];
            for (const t of pcb.tracks) if (!fixedT.has(t) && t.net !== job.net && t.layer === (l ? 'B' : 'F') && distPtSeg(x, y, t.x1, t.y1, t.x2, t.y2) < cls.infl + t.w / 2) victims.add(t.net);
            for (const v of pcb.vias) if (!fixedV.has(v) && v.net !== job.net && Math.hypot(v.x - x, v.y - y) < cls.infl + v.d / 2) victims.add(v.net);
          }
          if (victims.size && victims.size <= 3) {
            rips++;
            pcb.tracks = pcb.tracks.filter((t) => fixedT.has(t) || !victims.has(t.net));
            pcb.vias = pcb.vias.filter((v) => fixedV.has(v) || !victims.has(v.net));
            rebuildAll();
            pts = search(job, w, false);
          }
        }
      }
      if (pts) { commit(job, w, pts); progress = true; }
    }
    if (lanesOn) { lanesOn = false; rebuildAll(); }
    else if (!progress && pass > 0) break;
  }
  const left = pending().length;
  const gv = gv0 + (pourGnd ? groundPadVias(model, pcb) : 0);
  return { routed: Math.max(0, jobs0 - left), failed: left, jobs: jobs0, gndVias: gv, rips };
}

/** Surface-mount GND pads on a layer without a GND pour get a short trace to a via that reaches the pour. */
export function groundPadVias(model, pcb) {
  const R = { ...DEF_RULES, ...pcb.rules };
  const pourL = new Set(pcb.zones.filter((z) => z.kind === 'pour' && z.net === 'GND').flatMap((z) => (z.layer === 'both' ? ['F', 'B'] : [z.layer])));
  if (!pourL.size) return 0;
  let n = 0;
  const kos = model.parts.flatMap((p) => p.keepouts).concat(pcb.zones.filter((z) => z.kind === 'keepout'));
  const segClear = (s) => {
    for (const p of model.pads) if (p.net !== 'GND' && p.layers.includes(s.layer) && segRect(s, rectOf(p)) < R.clearance + s.w / 2) return false;
    for (const t of pcb.tracks) if (t.net !== 'GND' && t.layer === s.layer && segSeg(s, t) < R.clearance + (s.w + t.w) / 2) return false;
    for (const v of pcb.vias) if (v.net !== 'GND' && distPtSeg(v.x, v.y, s.x1, s.y1, s.x2, s.y2) < R.clearance + (s.w + v.d) / 2) return false;
    for (const k of kos) if (segRect(s, k) < s.w / 2 && !(own && k.part === own.part)) return false;
    return true;
  };
  let own = null;
  // a via inside a big GND pad (thermal / exposed pad): only other nets and other vias matter
  const inPadOk = (x, y) => {
    const r = R.viaD / 2, box = { x: x - r, y: y - r, w: R.viaD, h: R.viaD };
    for (const p of model.pads) if (p.net !== 'GND' && rectRect(box, rectOf(p)) < R.clearance) return false;
    for (const t of pcb.tracks) if (t.net !== 'GND' && distPtSeg(x, y, t.x1, t.y1, t.x2, t.y2) < r + t.w / 2 + R.clearance) return false;
    for (const v of pcb.vias) if (Math.hypot(v.x - x, v.y - y) < r + v.d / 2 + (v.net === 'GND' ? 0.25 : R.clearance)) return false;
    return true;
  };
  const tied = (p) => {
    if (pcb.vias.some((v) => v.net === 'GND' && inRect(v.x, v.y, rectOf(p), v.d / 2))) return true;
    const conn = connectivity(model, pcb), me = conn.items.findIndex((it) => it.kind === 'pad' && it.p === p);
    return conn.items.some((it, i) => it.kind === 'pour' && conn.find(i) === conn.find(me));
  };
  for (const p of model.pads) {
    if (p.net !== 'GND' || p.layers.some((l) => pourL.has(l)) || tied(p)) continue;
    const L = p.layers[0];
    own = model.byId.get(p.part)?.antenna ? p : null;   // an antenna's own ground pad may drop its via inside its keep-out
    if (Math.min(p.w, p.h) >= R.viaD + 0.4) {
      // via-in-pad grid: up to 3 × 3 vias spread over the pad
      const nx = Math.min(3, Math.max(1, Math.floor((p.w - 0.2) / (R.viaD + 0.5)))), ny = Math.min(3, Math.max(1, Math.floor((p.h - 0.2) / (R.viaD + 0.5))));
      let k = 0;
      for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
        const x = +(p.x + (nx > 1 ? (ix / (nx - 1) - 0.5) * (p.w - R.viaD - 0.3) : 0)).toFixed(3), y = +(p.y + (ny > 1 ? (iy / (ny - 1) - 0.5) * (p.h - R.viaD - 0.3) : 0)).toFixed(3);
        if (inPadOk(x, y)) { pcb.vias.push({ id: uid('v'), net: 'GND', x, y, d: R.viaD, drill: R.viaDrill }); k++; }
      }
      if (k) { n += k; continue; }
    }
    // short stub to a new via, preferring the side facing away from the part's centre
    const part = model.byId.get(p.part), cx = part ? part.pl.x : p.x, cy = part ? part.pl.y : p.y;
    const out = Math.atan2(p.y - cy, p.x - cx), far = Math.hypot(p.x - cx, p.y - cy) > 0.3;
    const cands = [];
    for (let r = 0.45; r <= 3.01; r += 0.25) for (let a = 0; a < 24; a++) {
      const ang = (a * Math.PI) / 12, rr = r + Math.min(p.w, p.h) / 2;
      const x = +(p.x + Math.cos(ang) * rr).toFixed(2), y = +(p.y + Math.sin(ang) * rr).toFixed(2);
      let da = Math.abs(ang - out) % (2 * Math.PI); if (da > Math.PI) da = 2 * Math.PI - da;
      cands.push({ x, y, cost: rr + (far ? da * 0.4 : 0) });
    }
    cands.sort((a, b) => a.cost - b.cost);
    const w = Math.min(R.track, Math.max(0.15, Math.min(p.w, p.h)));
    for (const c of cands) {
      if (c.x < 0 || c.y < 0 || c.x > pcb.w || c.y > pcb.h || !viaFits(model, pcb, c.x, c.y, R.viaD, own)) continue;
      const s = { layer: L, w, x1: p.x, y1: p.y, x2: c.x, y2: c.y };
      if (!segClear(s)) continue;
      pcb.tracks.push({ id: uid('t'), net: 'GND', ...s });
      pcb.vias.push({ id: uid('v'), net: 'GND', x: c.x, y: c.y, d: R.viaD, drill: R.viaDrill });
      n++; break;
    }
  }
  return n;
}
function dedupe(pts) {
  // keep only direction changes
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
    if (!c) { out.push(b); break; }
    const d1 = [Math.sign(+(b[1] - a[1]).toFixed(4)), Math.sign(+(b[2] - a[2]).toFixed(4))], d2 = [Math.sign(+(c[1] - b[1]).toFixed(4)), Math.sign(+(c[2] - b[2]).toFixed(4))];
    if (d1[0] !== d2[0] || d1[1] !== d2[1]) out.push(b);
  }
  return out.filter((p, i, arr) => i === 0 || p[1] !== arr[i - 1][1] || p[2] !== arr[i - 1][2]);
}

// ---------------------------------------------------------------- stitching and via fences
function viaFits(model, pcb, x, y, d, own = null) {
  const R = { ...DEF_RULES, ...pcb.rules }, r = d / 2;
  if (edgeDist(pcb, x, y) < r + 0.5) return false;
  for (const k of model.parts.flatMap((p) => p.keepouts).concat(pcb.zones.filter((z) => z.kind === 'keepout'))) if (inRect(x, y, k, r + 0.2) && !(own && k.part === own.part && Math.hypot(x - own.x, y - own.y) < 1.2)) return false;
  for (const p of model.pads) if (rectRect({ x: x - r, y: y - r, w: d, h: d }, rectOf(p)) < R.clearance + (p.net === 'GND' ? -1 : 0) && p.net !== 'GND') return false;
  for (const p of model.pads) if (p.net === 'GND' && rectRect({ x: x - r, y: y - r, w: d, h: d }, rectOf(p)) < 0.1) return false;
  for (const t of pcb.tracks) if (distPtSeg(x, y, t.x1, t.y1, t.x2, t.y2) < r + t.w / 2 + R.clearance) return false;
  for (const v of pcb.vias) if (Math.hypot(v.x - x, v.y - y) < r + v.d / 2 + R.clearance) return false;
  for (const p of model.parts) if (p.isXtal && inRect(x, y, p.body, 0.3)) return false;
  return true;
}
export function stitchVias(model, pcb, spacing = 3) {
  const R = { ...DEF_RULES, ...pcb.rules };
  let n = 0;
  for (let y = spacing / 2; y < pcb.h; y += spacing) for (let x = spacing / 2; x < pcb.w; x += spacing) {
    if (viaFits(model, pcb, x, y, R.viaD)) { pcb.vias.push({ id: uid('v'), net: 'GND', x: +x.toFixed(2), y: +y.toFixed(2), d: R.viaD, drill: R.viaDrill, stitch: true }); n++; }
  }
  return n;
}
export function viaFence(model, pcb, net, spacing = 2) {
  const R = { ...DEF_RULES, ...pcb.rules };
  let n = 0;
  for (const t of pcb.tracks.filter((x) => x.net === net)) {
    const L = segLen(t); if (L < 0.5) continue;
    const ux = (t.x2 - t.x1) / L, uy = (t.y2 - t.y1) / L, off = t.w / 2 + R.clearance + R.viaD / 2 + 0.05;
    for (let s = 0; s <= L + 1e-6; s += spacing) for (const side of [1, -1]) {
      const x = t.x1 + ux * s - uy * off * side, y = t.y1 + uy * s + ux * off * side;
      if (viaFits(model, pcb, x, y, R.viaD)) { pcb.vias.push({ id: uid('v'), net: 'GND', x: +x.toFixed(2), y: +y.toFixed(2), d: R.viaD, drill: R.viaDrill, fence: true }); n++; }
    }
  }
  return n;
}

// ---------------------------------------------------------------- fab export
const g6 = (v) => Math.round(v * 1e6);
function gerberWriter(pcb, name, fn) {
  const aps = new Map(); let next = 10;
  const ap = (spec) => { if (!aps.has(spec)) aps.set(spec, next++); return aps.get(spec); };
  const body = [];
  const X = (x) => g6(x), Y = (y) => g6(pcb.h - y);
  const api = {
    flash(p, grow = 0) {
      const w = p.w + 2 * grow, h = p.h + 2 * grow;
      const spec = p.shape === 'round' ? `C,${Math.max(w, h).toFixed(4)}` : p.shape === 'oval' ? `O,${w.toFixed(4)}X${h.toFixed(4)}` : `R,${w.toFixed(4)}X${h.toFixed(4)}`;
      body.push(`D${ap(spec)}*`, `X${X(p.x)}Y${Y(p.y)}D03*`);
    },
    line(x1, y1, x2, y2, w) { body.push(`D${ap(`C,${w.toFixed(4)}`)}*`, `X${X(x1)}Y${Y(y1)}D02*`, `X${X(x2)}Y${Y(y2)}D01*`); },
    circle(x, y, d) { body.push(`D${ap(`C,${d.toFixed(4)}`)}*`, `X${X(x)}Y${Y(y)}D03*`); },
    region(pts) { body.push('G36*', `X${X(pts[0][0])}Y${Y(pts[0][1])}D02*`, ...pts.slice(1).map(([x, y]) => `X${X(x)}Y${Y(y)}D01*`), `X${X(pts[0][0])}Y${Y(pts[0][1])}D01*`, 'G37*'); },
    polarity(dark) { body.push(dark ? '%LPD*%' : '%LPC*%'); },
  };
  fn(api);
  const head = [`G04 Circuit Workbench — ${name}*`, '%FSLAX46Y46*%', '%MOMM*%', '%LPD*%', 'G01*'];
  for (const [spec, n] of aps) head.push(`%ADD${n}${spec}*%`);
  return [...head, ...body, 'M02*'].join('\n') + '\n';
}
export function exportFab(doc, pcb, model) {
  const R = { ...DEF_RULES, ...pcb.rules }, files = {};
  const base = (pcb.name || 'board').replace(/[^A-Za-z0-9_-]+/g, '_');
  const copper = (layer) => (g) => {
    for (const z of pcb.zones.filter((z) => z.kind === 'pour' && (z.layer === layer || z.layer === 'both'))) {
      g.polarity(true);
      const e = 0.5; g.region([[e, e], [pcb.w - e, e], [pcb.w - e, pcb.h - e], [e, pcb.h - e]]);
      g.polarity(false);
      for (const p of model.pads) if (p.layers.includes(layer) && p.net !== z.net) g.flash(p, R.clearance);
      for (const t of pcb.tracks) if (t.layer === layer && t.net !== z.net) g.line(t.x1, t.y1, t.x2, t.y2, t.w + 2 * R.clearance);
      for (const v of pcb.vias) if (v.net !== z.net) g.circle(v.x, v.y, v.d + 2 * R.clearance);
      for (const k of model.parts.flatMap((p) => p.keepouts).concat(pcb.zones.filter((q) => q.kind === 'keepout'))) g.region([[k.x, k.y], [k.x + k.w, k.y], [k.x + k.w, k.y + k.h], [k.x, k.y + k.h]]);
      for (const a of model.parts.flatMap((p) => p.art)) if (a.net !== z.net) for (let i = 1; i < a.pts.length; i++) g.line(a.pts[i - 1][0], a.pts[i - 1][1], a.pts[i][0], a.pts[i][1], a.w + 2 * R.clearance);
      g.polarity(true);
    }
    for (const p of model.pads) if (p.layers.includes(layer)) g.flash(p);
    for (const t of pcb.tracks) if (t.layer === layer) g.line(t.x1, t.y1, t.x2, t.y2, t.w);
    for (const v of pcb.vias) g.circle(v.x, v.y, v.d);
    for (const a of model.parts.flatMap((p) => p.art)) if (a.layer === layer) for (let i = 1; i < a.pts.length; i++) g.line(a.pts[i - 1][0], a.pts[i - 1][1], a.pts[i][0], a.pts[i][1], a.w);
  };
  files[`${base}-F_Cu.gtl`] = gerberWriter(pcb, 'F_Cu', copper('F'));
  files[`${base}-B_Cu.gbl`] = gerberWriter(pcb, 'B_Cu', copper('B'));
  const mask = (layer) => (g) => { for (const p of model.pads) if (p.layers.includes(layer)) g.flash(p, 0.05); };
  files[`${base}-F_Mask.gts`] = gerberWriter(pcb, 'F_Mask', mask('F'));
  files[`${base}-B_Mask.gbs`] = gerberWriter(pcb, 'B_Mask', mask('B'));
  files[`${base}-F_Paste.gtp`] = gerberWriter(pcb, 'F_Paste', (g) => { for (const p of model.pads) if (!p.drill && p.layers.includes('F')) g.flash(p); });
  files[`${base}-F_Silkscreen.gto`] = gerberWriter(pcb, 'F_Silk', (g) => {
    for (const p of model.parts.filter((q) => q.pl.side === 'F')) {
      const b = p.body, m = 0.15;
      const cl = (x1, y1, x2, y2) => g.line(x1, y1, x2, y2, 0.15);
      cl(b.x - m, b.y - m, b.x + b.w + m, b.y - m); cl(b.x + b.w + m, b.y - m, b.x + b.w + m, b.y + b.h + m); cl(b.x + b.w + m, b.y + b.h + m, b.x - m, b.y + b.h + m); cl(b.x - m, b.y + b.h + m, b.x - m, b.y - m);
      for (const pl of strokeText(p.ref, b.x, b.y - 1.3, 0.9)) for (let i = 1; i < pl.length; i++) cl(pl[i - 1][0], pl[i - 1][1], pl[i][0], pl[i][1]);
    }
  });
  files[`${base}-Edge_Cuts.gm1`] = gerberWriter(pcb, 'Edge_Cuts', (g) => { const l = (a, b, c, d) => g.line(a, b, c, d, 0.1); l(0, 0, pcb.w, 0); l(pcb.w, 0, pcb.w, pcb.h); l(pcb.w, pcb.h, 0, pcb.h); l(0, pcb.h, 0, 0); });
  // Excellon drill (plated)
  const holes = [...pcb.vias.map((v) => [v.x, v.y, v.drill]), ...model.pads.filter((p) => p.drill).map((p) => [p.x, p.y, p.drill])];
  const sizes = [...new Set(holes.map((h) => h[2].toFixed(3)))];
  files[`${base}-PTH.drl`] = ['M48', '; Circuit Workbench plated holes', 'FMAT,2', 'METRIC,TZ', ...sizes.map((s, i) => `T${i + 1}C${s}`), '%', 'G90', 'G05',
    ...sizes.flatMap((s, i) => [`T${i + 1}`, ...holes.filter((h) => h[2].toFixed(3) === s).map((h) => `X${h[0].toFixed(3)}Y${(pcb.h - h[1]).toFixed(3)}`)]), 'T0', 'M30'].join('\n') + '\n';
  // BOM and CPL for assembly (only the parts on this board, not trace antennas)
  const rows = fabRows(doc).rows.filter((r) => pcb.compIds.includes(r.id));
  files[`${base}-BOM.csv`] = jlcBom(rows);
  files[`${base}-CPL.csv`] = ['Designator,Mid X,Mid Y,Layer,Rotation', ...model.parts.filter((p) => rows.some((r) => r.id === p.id)).map((p) => `${p.ref},${p.pl.x.toFixed(3)}mm,${(pcb.h - p.pl.y).toFixed(3)}mm,${p.pl.side === 'B' ? 'Bottom' : 'Top'},${((360 - (p.pl.rot || 0)) % 360)}`)].join('\n') + '\n';
  files['README.txt'] = `Circuit Workbench fab package for “${pcb.name}”\nBoard ${pcb.w} × ${pcb.h} mm, ${pcb.layers} layers, ${pcb.thickness} mm, ${pcb.copper} oz copper.\nUpload the whole zip as Gerbers at JLCPCB (or any fab). For assembly upload BOM.csv and CPL.csv.\nCPL rotations follow this app's placement — check each part's orientation in the assembly preview.\n`;
  return { files, zip: zipStore(files), name: base + '-fab.zip' };
}

// minimal ZIP writer (stored, no compression)
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zipStore(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = enc.encode(text), nm = enc.encode(name), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(8, 0, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(lh.buffer), nm, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nm);
    off += 30 + nm.length + data.length;
  }
  const csize = central.reduce((s, a) => s + a.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, Object.keys(files).length, true); end.setUint16(10, Object.keys(files).length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)], total = all.reduce((s, a) => s + a.length, 0), out = new Uint8Array(total);
  let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}
