// PCB designer UI: place, route, vias, pours, keep-outs, stitching, DRC, course goals and fab export.
import { icon } from './icons.js';
import { fmt } from './units.js';
import { newPcb, pcbModel, runDrc, checkGoals, netCurrents, autoPlace, autoRoute, stitchVias, viaFence, exportFab, trackZ0, isRfNet, legalize, trackLen, FAB_PRESETS, onPcb, distPtSeg } from './pcb.js';
import { ipcWidth, OZ_MM } from './rfmath.js';
import { projectComplete } from './courseView.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = (p) => p + Math.random().toString(36).slice(2, 9);
let V = null;

export function isPcbOpen() { return !!V; }
export function newPcbFrom(app, ids, opts = {}) {
  app.checkpoint?.();
  app.doc.pcbs ||= [];
  const pcb = newPcb(app.doc, ids, opts);
  app.doc.pcbs.push(pcb);
  const m = pcbModel(app.doc, pcb);
  autoPlace(m, pcb);
  app.dirty = true; app.saveSession?.();
  return pcb;
}
export function openPcb(app, id, opts = {}) {
  const pcb = (app.doc.pcbs || []).find((p) => p.id === id);
  if (!pcb) return;
  closePcb();
  const el = document.createElement('div');
  el.id = 'pcbView';
  el.innerHTML = `
    <header class="bv-top">
      <div class="seg bv-toggle"><button data-pv="close" title="Back to the schematic">${icon('edit')}<b>Design</b></button><button class="on">${icon('pcb')}<b>PCB</b></button></div>
      <input class="bv-name inp" aria-label="PCB name">
      <div class="bv-stats pv-stats"></div>
      <div class="bv-actions">
        <div class="seg pv-tools">
          <button data-tool="select" class="on" title="Select and move">${icon('locate')}Select</button>
          <button data-tool="route" title="Route traces">${icon('route')}Route</button>
          <button data-tool="keepout" title="Draw a keep-out">${icon('box')}Keep-out</button>
          <button data-tool="measure" title="Measure">${icon('ruler')}Measure</button>
        </div>
        <button class="btn" data-pv="autoplace">${icon('swap')}Auto-place</button>
        <button class="btn" data-pv="autoroute">${icon('route')}Auto-route</button>
        <button class="btn" data-pv="pour">${icon('box')}Pour GND</button>
        <button class="btn" data-pv="stitch">Stitch vias</button>
        <button class="btn" data-pv="undo" title="Undo">${icon('undo')}</button>
        <button class="btn pri" data-pv="export">${icon('download')}Export</button>
      </div>
    </header>
    <div class="bv-main">
      <div class="bv-canvas pv-canvas">
        <svg class="bv-svg" xmlns="http://www.w3.org/2000/svg"></svg>
        <div class="bv-partbar" hidden></div>
        <div class="bv-zoom"><button class="fab sm" data-pv="zin">${icon('zin')}</button><button class="fab sm" data-pv="zout">${icon('zout')}</button><button class="fab sm" data-pv="fit">${icon('fit')}</button><button class="fab sm" data-pv="side" title="View from the bottom">${icon('flip')}</button></div>
      </div>
      <aside class="bv-panel">
        <div class="tabs bv-tabs"><button data-tab="board" class="on">Board</button><button data-tab="check">Check</button><button data-tab="net">Net</button><button data-tab="layers">Layers</button><button data-tab="goals" hidden>Goals</button></div>
        <div class="bv-body"></div>
      </aside>
    </div>`;
  document.body.appendChild(el);
  V = { app, pcb, el, svg: el.querySelector('.bv-svg'), vb: null, tool: 'select', tab: 'board', sel: null, route: null, ko: null, meas: null, net: null, bottom: false, ptrs: new Map(),
    vis: { F: true, B: true, silk: true, rat: true, pour: true, ko: true }, width: pcb.rules.track || 0.25, layer: 'F', goals: opts.goals || pcb.project?.goals || null, onGoals: opts.onGoals || null };
  if (V.goals) { el.querySelector('[data-tab=goals]').hidden = false; V.tab = 'goals'; el.querySelectorAll('.bv-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === 'goals')); }
  const nameEl = el.querySelector('.bv-name'); nameEl.value = pcb.name; nameEl.oninput = () => { pcb.name = nameEl.value; dirty(); };
  el.addEventListener('click', onClick);
  el.querySelectorAll('.bv-tabs button').forEach((b) => b.onclick = () => { V.tab = b.dataset.tab; el.querySelectorAll('.bv-tabs button').forEach((x) => x.classList.toggle('on', x === b)); renderPanel(); });
  bindCanvas();
  rebuild(true);
  requestAnimationFrame(() => { fit(); });
}
export function closePcb() { if (!V) return; V.el.remove(); const app = V.app; V = null; app.renderSheet?.(); }

function dirty() { V.app.dirty = true; V.app._updateTitle?.(); V.app.saveSession?.(); }
function checkpoint() { V.app.checkpoint?.(); }

function rebuild(full = false) {
  V.model = pcbModel(V.app.doc, V.pcb);
  if (!V.app.ckt) { try { V.app.runSim(); } catch { /* ignore */ } }
  V.cur = netCurrents(V.model, V.app.ckt);
  V.drc = runDrc(V.model, V.pcb, V.cur);
  if (V.goals) {
    V.goalRes = checkGoals(V.model, V.pcb, V.goals, V.drc); V.onGoals?.(V.goalRes, V.pcb);
    if (V.pcb.project && V.goalRes.length && V.goalRes.every((g) => g.ok) && projectComplete(V.app, V.pcb.project.module)) V.app.toast?.('🎉 Project complete — every goal met! Head back to the course for the next module.');
  }
  render(); renderStats();
  if (full || V.tab !== 'board') renderPanel();
  renderBar();
}

// ---------------------------------------------------------------- rendering
const COL = { F: '#d9534f', B: '#4a7bd0', pad: '#e5b73b', board: '#0f5132', silk: '#f8fafc', ko: '#ff4d6d' };
function render() {
  const { pcb, model } = V;
  const s = [];
  const X = (x) => (V.bottom ? pcb.w - x : x);
  const T = (x, y) => `${X(x).toFixed(3)},${y.toFixed(3)}`;
  const line = (x1, y1, x2, y2, w, col, extra = '') => `<line x1="${X(x1)}" y1="${y1}" x2="${X(x2)}" y2="${y2}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
  const padEl = (p, col, grow = 0, extra = '') => {
    const w = p.w + 2 * grow, h = p.h + 2 * grow;
    return p.shape === 'round' ? `<circle cx="${X(p.x)}" cy="${p.y}" r="${Math.max(w, h) / 2}" fill="${col}" ${extra}/>` : `<rect x="${X(p.x) - w / 2}" y="${p.y - h / 2}" width="${w}" height="${h}" rx="${p.shape === 'oval' ? Math.min(w, h) / 2 : 0.05}" fill="${col}" ${extra}/>`;
  };
  const clr = pcb.rules.clearance;
  const kos = model.parts.flatMap((p) => p.keepouts).concat(pcb.zones.filter((z) => z.kind === 'keepout'));
  s.push(`<defs><pattern id="pvHatch" width="1" height="1" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="1" stroke="${COL.ko}" stroke-width="0.25"/></pattern>`);
  for (const L of ['F', 'B']) {
    s.push(`<mask id="pvMask${L}"><rect x="0" y="0" width="${pcb.w}" height="${pcb.h}" fill="#fff"/>`);
    for (const p of model.pads) if (p.layers.includes(L) && p.net !== 'GND') s.push(padEl(p, '#000', clr));
    for (const t of pcb.tracks) if (t.layer === L && t.net !== 'GND') s.push(line(t.x1, t.y1, t.x2, t.y2, t.w + 2 * clr, '#000'));
    for (const v of pcb.vias) if (v.net !== 'GND') s.push(`<circle cx="${X(v.x)}" cy="${v.y}" r="${v.d / 2 + clr}" fill="#000"/>`);
    for (const k of kos) s.push(`<rect x="${V.bottom ? pcb.w - k.x - k.w : k.x}" y="${k.y}" width="${k.w}" height="${k.h}" fill="#000"/>`);
    for (const a of model.parts.flatMap((p) => p.art)) if (a.net !== 'GND') s.push(`<polyline points="${a.pts.map(([x, y]) => T(x, y)).join(' ')}" fill="none" stroke="#000" stroke-width="${a.w + 2 * clr}"/>`);
    s.push(`<rect x="0" y="0" width="${pcb.w}" height="${pcb.h}" fill="none" stroke="#000" stroke-width="1"/></mask>`);
  }
  s.push('</defs>');
  s.push(`<rect x="0" y="0" width="${pcb.w}" height="${pcb.h}" rx="0.4" fill="${COL.board}" stroke="#e2e8f0" stroke-width="0.15"/>`);
  const order = V.bottom ? ['F', 'B'] : ['B', 'F'];
  for (const L of order) {
    if (!V.vis[L]) continue;
    const dim = (V.bottom ? L === 'F' : L === 'B') ? 0.55 : 1;
    s.push(`<g opacity="${dim}">`);
    if (V.vis.pour) for (const z of pcb.zones) if (z.kind === 'pour' && (z.layer === L || z.layer === 'both')) s.push(`<rect x="0" y="0" width="${pcb.w}" height="${pcb.h}" fill="${COL[L]}" opacity="0.28" mask="url(#pvMask${L})"/>`);
    for (const t of pcb.tracks) if (t.layer === L) { const hi = V.net === t.net || (V.sel && V.sel.kind === 'track' && V.sel.id === t.id); s.push(line(t.x1, t.y1, t.x2, t.y2, t.w, COL[L], `data-track="${t.id}" opacity="${hi ? 1 : 0.88}"${hi ? ' class="pv-hi"' : ''}`)); }
    for (const a of model.parts.flatMap((p) => p.art)) if (a.layer === L) s.push(`<polyline points="${a.pts.map(([x, y]) => T(x, y)).join(' ')}" fill="none" stroke="${COL[L]}" stroke-width="${a.w}" stroke-linejoin="round"/>`);
    s.push('</g>');
  }
  // pads and vias
  for (const p of model.pads) {
    const onTop = p.layers.includes(V.bottom ? 'B' : 'F');
    const hi = V.net && p.net === V.net;
    s.push(padEl(p, hi ? '#fde68a' : COL.pad, 0, `opacity="${onTop ? 0.95 : 0.35}" data-pad="${model.pads.indexOf(p)}"`));
    if (p.drill) s.push(`<circle cx="${X(p.x)}" cy="${p.y}" r="${p.drill / 2}" fill="#1f2937"/>`);
  }
  for (const v of pcb.vias) {
    const hi = V.net === v.net || (V.sel && V.sel.kind === 'via' && V.sel.id === v.id);
    s.push(`<circle cx="${X(v.x)}" cy="${v.y}" r="${v.d / 2}" fill="${hi ? '#fde68a' : '#cbd5e1'}"/><circle cx="${X(v.x)}" cy="${v.y}" r="${v.drill / 2}" fill="#1f2937"/>`);
  }
  // keep-outs
  if (V.vis.ko) for (const k of kos) s.push(`<rect x="${V.bottom ? pcb.w - k.x - k.w : k.x}" y="${k.y}" width="${k.w}" height="${k.h}" fill="url(#pvHatch)" stroke="${COL.ko}" stroke-width="0.15" stroke-dasharray="0.6 0.4" opacity="0.8"/>`);
  // silkscreen
  if (V.vis.silk) for (const p of model.parts) {
    const b = p.body, side = p.pl.side === (V.bottom ? 'B' : 'F');
    const sel = V.sel && V.sel.kind === 'part' && V.sel.id === p.id;
    s.push(`<rect x="${V.bottom ? pcb.w - b.x - b.w : b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${sel ? 'rgba(253,230,138,0.12)' : 'none'}" stroke="${sel ? '#fde68a' : COL.silk}" stroke-width="${sel ? 0.25 : 0.12}" opacity="${side ? 0.9 : 0.35}" data-part="${p.id}"${p.pl.locked ? ' stroke-dasharray="0.5 0.3"' : ''}/>`);
    const fs = Math.max(0.7, Math.min(1.4, Math.min(b.w, b.h) * 0.45));
    s.push(`<text x="${X(p.pl.x)}" y="${p.pl.y + fs * 0.35}" font-size="${fs}" text-anchor="middle" style="fill:${COL.silk}" opacity="${side ? 0.95 : 0.4}" class="pv-ref">${esc(p.ref)}</text>`);
    if (p.antenna) s.push(`<circle cx="${X(p.antenna[0])}" cy="${p.antenna[1]}" r="0.6" fill="none" stroke="${COL.ko}" stroke-width="0.2"/>`);
  }
  // ratsnest
  if (V.vis.rat) for (const r of V.drc.conn.ratsnest) s.push(`<line x1="${X(r.a.x)}" y1="${r.a.y}" x2="${X(r.b.x)}" y2="${r.b.y}" stroke="#facc15" stroke-width="0.12" stroke-dasharray="0.5 0.35" opacity="${!V.net || V.net === r.net ? 0.9 : 0.25}"/>`);
  // issues
  for (const i of V.drc.issues) if (i.at && (i.level === 'error' || V.tab === 'check')) s.push(`<circle cx="${X(i.at[0])}" cy="${i.at[1]}" r="${i.level === 'error' ? 0.7 : 0.55}" fill="none" stroke="${i.level === 'error' ? '#ef4444' : '#f59e0b'}" stroke-width="0.2" class="pv-issue"/>`);
  if (V.focus) s.push(`<circle cx="${X(V.focus[0])}" cy="${V.focus[1]}" r="1.6" fill="none" stroke="#fff" stroke-width="0.3" class="pv-focus"/>`);
  // route preview
  if (V.route) {
    const r = V.route, pts = r.pts.concat(V.hover ? [V.hover] : []);
    for (let i = 1; i < pts.length; i++) { const L = r.layers[i - 1] ?? r.layer; s.push(line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], r.w, COL[L], 'opacity="0.75"')); }
    for (const vp of r.vias) s.push(`<circle cx="${X(vp[0])}" cy="${vp[1]}" r="${V.pcb.rules.viaD / 2}" fill="#cbd5e1"/>`);
  }
  if (V.ko && V.ko.b) { const [a, b] = [V.ko.a, V.ko.b]; s.push(`<rect x="${X(Math.min(a[0], b[0]))}" y="${Math.min(a[1], b[1])}" width="${Math.abs(a[0] - b[0])}" height="${Math.abs(a[1] - b[1])}" fill="url(#pvHatch)" stroke="${COL.ko}" stroke-width="0.15"/>`); }
  if (V.meas && V.meas.b) s.push(line(V.meas.a[0], V.meas.a[1], V.meas.b[0], V.meas.b[1], 0.12, '#fff', 'stroke-dasharray="0.4 0.3"'));
  // dimensions
  s.push(`<text x="${pcb.w / 2}" y="-1.2" font-size="1.4" text-anchor="middle" style="fill:var(--muted)">${pcb.w} mm</text><text x="-1.2" y="${pcb.h / 2}" font-size="1.4" text-anchor="middle" style="fill:var(--muted)" transform="rotate(-90 -1.2 ${pcb.h / 2})">${pcb.h} mm</text>`);
  V.svg.innerHTML = s.join('');
  if (V.vb) V.svg.setAttribute('viewBox', `${V.vb.x} ${V.vb.y} ${V.vb.w} ${V.vb.h}`);
}

function renderStats() {
  const d = V.drc, e = d.issues.filter((i) => i.level === 'error').length, w = d.issues.filter((i) => i.level === 'warn').length;
  const goals = V.goalRes ? `<span class="chip ${V.goalRes.every((g) => g.ok) ? 'ok' : ''}" data-pv="goals">🎯 ${V.goalRes.filter((g) => g.ok).length}/${V.goalRes.length} goals</span>` : '';
  V.el.querySelector('.pv-stats').innerHTML = `${goals}<span class="chip">${V.pcb.w} × ${V.pcb.h} mm · ${V.pcb.layers} layers</span><span class="chip ${d.conn.unrouted ? 'warn' : 'ok'}" data-pv="checktab">${d.conn.unrouted ? d.conn.unrouted + ' unrouted' : '✓ all routed'}</span><span class="chip ${e ? 'warn' : w ? '' : 'ok'}" data-pv="checktab">${e ? '⚠ ' + e + ' errors' : '✓ no errors'}${w ? ' · ' + w + ' warnings' : ''}</span><span class="chip">${V.pcb.tracks.length} traces · ${V.pcb.vias.length} vias</span>`;
}

// ---------------------------------------------------------------- side panel
function renderPanel() {
  const body = V.el.querySelector('.bv-body'), pcb = V.pcb, R = pcb.rules;
  let h = '';
  if (V.tab === 'board') {
    const num = (k, label, val, step = 0.1, unit = 'mm') => `<div class="field"><label>${label}</label><div class="row"><input class="inp" data-b="${k}" value="${val}" inputmode="decimal" style="max-width:110px"><span class="unit">${unit}</span></div></div>`;
    const sel = (k, label, opts, val) => `<div class="field"><label>${label}</label><select class="inp" data-b="${k}">${opts.map((o) => `<option ${String(o) === String(val) ? 'selected' : ''}>${o}</option>`).join('')}</select></div>`;
    h += `<div class="sec">Board</div>${num('w', 'Width', pcb.w)}${num('h', 'Height', pcb.h)}${sel('layers', 'Copper layers', [2, 4], pcb.layers)}${num('thickness', 'Thickness', pcb.thickness)}${sel('copper', 'Copper weight (oz)', [1, 2], pcb.copper)}${num('er', 'Dielectric εr (FR-4 ≈ 4.5)', pcb.er, 0.1, '')}`;
    h += `<div class="actions"><button class="btn small" data-pv="fitboard">${icon('fit')}Fit board around the parts</button></div>`;
    h += `<div class="sec">Rules</div>${sel('fab', 'Fab preset', Object.keys(FAB_PRESETS), R.fab)}${num('clearance', 'Clearance', R.clearance)}${num('track', 'Signal trace width', R.track)}${num('powerTrack', 'Power trace width', R.powerTrack)}${num('viaD', 'Via diameter', R.viaD)}${num('viaDrill', 'Via drill', R.viaDrill)}${num('decapDist', 'Decoupling cap max distance', R.decapDist)}`;
    const missing = V.app.doc.comps.filter((c) => onPcb(c) && !pcb.compIds.includes(c.id));
    h += `<div class="sec">Parts (${pcb.compIds.length})</div><div class="pchips">${V.model.parts.map((p) => `<span class="pchip">${esc(p.ref)} <small>${esc((p.fp.split(':')[1] || p.fp || 'no footprint').replace(/_\d+Metric/, ''))}</small><button data-rmpart="${p.id}" title="Remove from this PCB">×</button></span>`).join('')}</div>`;
    if (missing.length) h += `<div class="actions"><button class="btn small" data-pv="addall">${icon('plus')}Add ${missing.length} part${missing.length === 1 ? '' : 's'} from the schematic</button></div>`;
    h += `<div class="actions"><button class="btn small" data-pv="clearroute">Clear all routing</button><button class="btn small danger" data-pv="delete">${icon('trash')}Delete this PCB</button></div>`;
    h += `<div class="hint">Footprints and pad numbers come from Files → PCB fab export; change them there if a part shows the wrong footprint.</div>`;
  } else if (V.tab === 'check') {
    const list = V.drc.issues;
    h += list.length ? `<div class="list">${list.map((i, k) => `<div class="li pv-iss" data-iss="${k}"><span class="pv-lvl ${i.level}">${i.level === 'error' ? '⛔' : '⚠'}</span><div class="grow"><div class="t1" style="white-space:normal">${esc(i.msg)}</div><div class="t2">${esc(i.kind)}</div></div></div>`).join('')}</div>` : `<div class="note" style="background:var(--panel-2)">✓ Design rules pass: everything routed, clearances, edge, fab minimums, antenna keep-outs, decoupling, crystals and RF traces.</div>`;
  } else if (V.tab === 'net') {
    const net = V.net;
    if (!net) h += `<div class="hint">Tap a pad or a trace to pick a net. You will see its length, width, current and — for RF nets — its impedance.</div>`;
    else {
      const ts = pcb.tracks.filter((t) => t.net === net), I = V.cur[net] || 0, need = I > 0.05 ? ipcWidth(I, OZ_MM * (pcb.copper || 1), 10) : 0;
      h += `<div class="sec">Net ${esc(net)}</div><dl class="kv"><dt>Pads</dt><dd>${V.model.pads.filter((p) => p.net === net).length}</dd><dt>Routed length</dt><dd>${trackLen(pcb, net).toFixed(2)} mm in ${ts.length} segment${ts.length === 1 ? '' : 's'}</dd><dt>Unrouted</dt><dd>${V.drc.conn.perNet[net] || 0}</dd>
        <dt>Current (simulation)</dt><dd>${I ? fmt(I, 'A') : '—'}${need ? ` → ≥ ${need.toFixed(2)} mm for 10 °C rise` : ''}</dd>
        ${ts.length ? `<dt>Widths</dt><dd>${[...new Set(ts.map((t) => t.w))].join(', ')} mm</dd>` : ''}
        ${isRfNet(net, V.model) && ts.length ? `<dt>Impedance</dt><dd>${[...new Set(ts.map((t) => { const z = trackZ0(pcb, t); return `${z.z0.toFixed(1)} Ω (${z.kind}, ${t.w} mm)`; }))].join('; ')}</dd>` : ''}</dl>`;
      h += `<div class="field"><label>Set width for every trace on ${esc(net)}</label><div class="row"><input class="inp" data-netw value="${ts[0]?.w ?? V.width}" style="max-width:100px"><span class="unit">mm</span><button class="btn small" data-pv="netw">Apply</button></div></div>`;
      h += `<div class="actions">${isRfNet(net, V.model) ? `<button class="btn small" data-pv="fence">Via fence along ${esc(net)}</button><button class="btn small" data-pv="w50">Make it 50 Ω</button>` : ''}<button class="btn small danger" data-pv="unroute">Delete ${esc(net)} routing</button></div>`;
    }
  } else if (V.tab === 'layers') {
    const t = (k, label) => `<label class="li"><input type="checkbox" data-vis="${k}" ${V.vis[k] ? 'checked' : ''}><div class="grow">${label}</div></label>`;
    h += `<div class="list">${t('F', '<b style="color:' + COL.F + '">■</b> Top copper')}${t('B', '<b style="color:' + COL.B + '">■</b> Bottom copper')}${t('pour', 'Copper pours')}${t('silk', 'Silkscreen and outlines')}${t('rat', 'Ratsnest (unrouted connections)')}${t('ko', 'Keep-outs')}</div>`;
    h += `<div class="sec">Pours</div><div class="list">${pcb.zones.filter((z) => z.kind === 'pour').map((z) => `<div class="li"><div class="grow">${esc(z.net)} pour on ${z.layer === 'both' ? 'both layers' : z.layer === 'F' ? 'top' : 'bottom'}</div><button class="ib" data-rmzone="${z.id}">${icon('trash')}</button></div>`).join('') || '<div class="hint">No pours yet — Pour GND in the toolbar.</div>'}</div>`;
    const kz = pcb.zones.filter((z) => z.kind === 'keepout');
    if (kz.length) h += `<div class="sec">Keep-outs</div><div class="list">${kz.map((z) => `<div class="li"><div class="grow">${z.w.toFixed(1)} × ${z.h.toFixed(1)} mm at (${z.x.toFixed(1)}, ${z.y.toFixed(1)})</div><button class="ib" data-rmzone="${z.id}">${icon('trash')}</button></div>`).join('')}</div>`;
  } else if (V.tab === 'goals') {
    const g = V.goalRes || [];
    h += `<div class="sec">${esc(V.pcb.project?.title || 'Project goals')}</div><div class="list">${g.map((r) => `<div class="li"><span style="font-size:18px">${r.ok ? '✅' : '⬜'}</span><div class="grow"><div class="t1" style="white-space:normal">${esc(r.goal.label || r.goal.type)}</div>${r.detail ? `<div class="t2">${esc(r.detail)}</div>` : ''}</div></div>`).join('')}</div>`;
    if (g.length && g.every((r) => r.ok)) h += `<div class="note" style="background:color-mix(in srgb,var(--ok,#16a34a) 18%,transparent)">🎉 Every goal is met — go back to the course to finish the module.</div>`;
    if (V.pcb.project?.hints) h += `<div class="sec">Hints</div><ul class="cw">${V.pcb.project.hints.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    h += `<div class="actions"><button class="btn small" data-pv="course">${icon('cap')}Back to the course</button></div>`;
  }
  body.innerHTML = h;
  bindPanel(body);
}
function bindPanel(body) {
  const pcb = V.pcb;
  body.querySelectorAll('[data-b]').forEach((el) => el.addEventListener('change', () => {
    const k = el.dataset.b, v = el.tagName === 'SELECT' ? el.value : parseFloat(el.value);
    if (el.tagName !== 'SELECT' && !Number.isFinite(v)) return;
    checkpoint();
    if (['w', 'h', 'thickness', 'er'].includes(k)) pcb[k] = v;
    else if (k === 'layers' || k === 'copper') pcb[k] = +v;
    else if (k === 'fab') pcb.rules.fab = v;
    else pcb.rules[k] = v;
    dirty(); rebuild(true); if (k === 'w' || k === 'h') fit();
  }));
  body.querySelectorAll('[data-rmpart]').forEach((el) => el.addEventListener('click', () => { checkpoint(); pcb.compIds = pcb.compIds.filter((x) => x !== el.dataset.rmpart); dirty(); rebuild(true); }));
  body.querySelectorAll('[data-iss]').forEach((el) => el.addEventListener('click', () => { const i = V.drc.issues[+el.dataset.iss]; if (i.at) { V.focus = i.at; zoomTo(i.at); } if (i.net) V.net = i.net; render(); }));
  body.querySelectorAll('[data-vis]').forEach((el) => el.addEventListener('change', () => { V.vis[el.dataset.vis] = el.checked; render(); }));
  body.querySelectorAll('[data-rmzone]').forEach((el) => el.addEventListener('click', () => { checkpoint(); pcb.zones = pcb.zones.filter((z) => z.id !== el.dataset.rmzone); dirty(); rebuild(true); }));
}

// ---------------------------------------------------------------- contextual bar
function renderBar() {
  const bar = V.el.querySelector('.bv-partbar');
  const wsel = (val) => `<select class="inp pv-w" data-w>${[0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1.0, 1.5, 2.0].map((w) => `<option ${Math.abs(w - val) < 1e-6 ? 'selected' : ''}>${w}</option>`).join('')}</select>`;
  if (V.route) {
    const r = V.route;
    bar.hidden = false;
    bar.innerHTML = `<div class="grow"><b>Routing ${esc(r.net)}</b> on <b>${r.layer === 'F' ? 'top' : 'bottom'}</b><div class="t2">Tap to add corners, tap a ${esc(r.net)} pad / trace / via to finish</div></div>width ${wsel(r.w)} mm<button class="btn small" data-pv="rlayer" title="Change layer (adds a via)">${icon('swap')}${r.layer === 'F' ? 'To bottom' : 'To top'}</button><button class="btn small" data-pv="rundo">${icon('undo')}</button><button class="btn small pri" data-pv="rdone">${icon('check')}Done</button><button class="btn small" data-pv="rcancel">Cancel</button>`;
  } else if (V.tool === 'route') {
    bar.hidden = false;
    bar.innerHTML = `<div class="grow"><b>Route</b><div class="t2">Tap a pad to start a trace. Unrouted connections are the dashed yellow lines.</div></div>width ${wsel(V.width)} mm<div class="seg"><button data-pv="lF" class="${V.layer === 'F' ? 'on' : ''}">Top</button><button data-pv="lB" class="${V.layer === 'B' ? 'on' : ''}">Bottom</button></div>`;
  } else if (V.tool === 'measure') {
    bar.hidden = false;
    const m = V.meas;
    bar.innerHTML = `<div class="grow"><b>Measure</b><div class="t2">${m && m.b ? `${Math.hypot(m.a[0] - m.b[0], m.a[1] - m.b[1]).toFixed(2)} mm (Δx ${Math.abs(m.a[0] - m.b[0]).toFixed(2)}, Δy ${Math.abs(m.a[1] - m.b[1]).toFixed(2)})` : 'Tap two points'}</div></div>`;
  } else if (V.tool === 'keepout') {
    bar.hidden = false;
    bar.innerHTML = `<div class="grow"><b>Keep-out</b><div class="t2">Drag a rectangle where no copper may go (both layers) — e.g. around an antenna.</div></div>`;
  } else if (V.sel && V.sel.kind === 'part') {
    const p = V.model.byId.get(V.sel.id);
    if (!p) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = `<div class="grow"><b>${esc(p.ref)}</b> ${esc(p.value || '')}<div class="t2">${esc(p.fp || 'no footprint')} · (${p.pl.x.toFixed(1)}, ${p.pl.y.toFixed(1)}) mm · ${p.pl.rot || 0}° · ${p.pl.side === 'B' ? 'bottom' : 'top'}</div></div>
      <button class="btn small" data-pv="prot">${icon('rotate')}Rotate</button><button class="btn small" data-pv="pflip">${icon('flip')}Flip</button><button class="btn small ${p.pl.locked ? 'sel' : ''}" data-pv="plock">${p.pl.locked ? '🔒 Locked' : '🔓 Lock'}</button><button class="ib" data-pv="desel">${icon('x')}</button>`;
  } else if (V.sel && V.sel.kind === 'track') {
    const t = V.pcb.tracks.find((x) => x.id === V.sel.id);
    if (!t) { bar.hidden = true; return; }
    bar.hidden = false;
    const z = isRfNet(t.net, V.model) ? trackZ0(V.pcb, t) : null;
    bar.innerHTML = `<div class="grow"><b>${esc(t.net)}</b> trace on ${t.layer === 'F' ? 'top' : 'bottom'}<div class="t2">${Math.hypot(t.x2 - t.x1, t.y2 - t.y1).toFixed(2)} mm${z ? ` · ${z.z0.toFixed(1)} Ω ${z.kind}` : ''}</div></div>width ${wsel(t.w)} mm<button class="btn small" data-pv="tlayer">${icon('swap')}Other layer</button>${z ? `<button class="btn small" data-pv="fence">Via fence</button>` : ''}<button class="btn small danger" data-pv="tdel">${icon('trash')}</button><button class="ib" data-pv="desel">${icon('x')}</button>`;
  } else if (V.sel && V.sel.kind === 'via') {
    bar.hidden = false;
    bar.innerHTML = `<div class="grow"><b>Via</b> ${esc(V.pcb.vias.find((v) => v.id === V.sel.id)?.net || '')}</div><button class="btn small danger" data-pv="vdel">${icon('trash')}Delete</button><button class="ib" data-pv="desel">${icon('x')}</button>`;
  } else { bar.hidden = true; }
  const w = bar.querySelector('[data-w]');
  if (w) w.onchange = () => {
    const v = +w.value;
    if (V.route) { V.route.w = v; render(); }
    else if (V.sel && V.sel.kind === 'track') { checkpoint(); const t = V.pcb.tracks.find((x) => x.id === V.sel.id); if (t) { t.w = v; dirty(); rebuild(); } }
    else { V.width = v; }
  };
}

// ---------------------------------------------------------------- actions
function onClick(e) {
  const t = e.target.closest('[data-pv],[data-tool]');
  if (!t) return;
  const pcb = V.pcb, app = V.app;
  if (t.dataset.tool) { V.tool = t.dataset.tool; V.route = null; V.ko = null; V.meas = null; V.el.querySelectorAll('.pv-tools button').forEach((b) => b.classList.toggle('on', b === t)); renderBar(); render(); return; }
  const a = t.dataset.pv;
  switch (a) {
    case 'close': closePcb(); break;
    case 'zin': zoom(0.8); break;
    case 'zout': zoom(1.25); break;
    case 'fit': fit(); break;
    case 'side': V.bottom = !V.bottom; app.toast?.(V.bottom ? 'Viewing from the bottom (mirrored)' : 'Viewing from the top'); render(); break;
    case 'undo': app.undo?.(); { const p = (app.doc.pcbs || []).find((x) => x.id === pcb.id); if (p) V.pcb = p; } rebuild(true); break;
    case 'autoplace': checkpoint(); autoPlace(V.model, pcb); dirty(); rebuild(true); app.toast?.('Parts placed by connection — antennas to the top edge, connectors to the bottom. Tweak by dragging.'); break;
    case 'autoroute': {
      checkpoint();
      app.toast?.('Routing…');
      setTimeout(() => { const r = autoRoute(V.model, pcb, V.cur); dirty(); rebuild(true); app.toast?.(`Auto-route: ${r.routed} of ${r.jobs} connections routed${r.failed ? ` — ${r.failed} need you (move parts apart, or route them by hand)` : ''}`); }, 30);
      break;
    }
    case 'pour': openPourMenu(); break;
    case 'stitch': { checkpoint(); const n = stitchVias(V.model, pcb, 3); dirty(); rebuild(); app.toast?.(`${n} GND stitching vias added (3 mm grid where they fit)`); break; }
    case 'fence': { const net = V.sel?.kind === 'track' ? pcb.tracks.find((x) => x.id === V.sel.id)?.net : V.net; if (!net) break; checkpoint(); const n = viaFence(V.model, pcb, net, 2); dirty(); rebuild(); app.toast?.(`${n} fence vias along ${net}`); break; }
    case 'w50': { const ts = pcb.tracks.filter((x) => x.net === V.net); if (!ts.length) break; checkpoint(); let lo = 0.1, hi = 4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; const z = trackZ0(pcb, { ...ts[0], w: m }).z0; if (z > 50) lo = m; else hi = m; } const w = Math.round(((lo + hi) / 2) * 100) / 100; for (const x of ts) x.w = w; dirty(); rebuild(true); app.toast?.(`${V.net}: ${w} mm ≈ 50 Ω`); break; }
    case 'netw': { const v = parseFloat(V.el.querySelector('[data-netw]').value); if (!(v > 0)) break; checkpoint(); for (const x of pcb.tracks) if (x.net === V.net) x.w = v; dirty(); rebuild(true); break; }
    case 'unroute': checkpoint(); pcb.tracks = pcb.tracks.filter((x) => x.net !== V.net); pcb.vias = pcb.vias.filter((x) => x.net !== V.net || x.stitch); dirty(); rebuild(true); break;
    case 'clearroute': if (!confirm('Delete every trace and via on this PCB?')) break; checkpoint(); pcb.tracks = []; pcb.vias = []; dirty(); rebuild(true); break;
    case 'delete': if (!confirm(`Delete “${pcb.name}”? The schematic is not changed.`)) break; checkpoint(); app.doc.pcbs = app.doc.pcbs.filter((x) => x !== pcb); dirty(); closePcb(); break;
    case 'addall': checkpoint(); for (const c of app.doc.comps) if (onPcb(c) && !pcb.compIds.includes(c.id)) { pcb.compIds.push(c.id); pcb.place[c.id] = { x: pcb.w / 2, y: pcb.h / 2, rot: 0, side: 'F' }; } { const m = pcbModel(app.doc, pcb); legalize(m, pcb); } dirty(); rebuild(true); break;
    case 'fitboard': { checkpoint(); const P = V.model.parts; if (!P.length) break; const x0 = Math.min(...P.map((p) => p.body.x)), y0 = Math.min(...P.map((p) => p.body.y)), x1 = Math.max(...P.map((p) => p.body.x + p.body.w)), y1 = Math.max(...P.map((p) => p.body.y + p.body.h)); const m = 1.5, dx = m - x0, dy = m - y0; for (const p of P) { p.pl.x += dx; p.pl.y += dy; } for (const t of pcb.tracks) { t.x1 += dx; t.x2 += dx; t.y1 += dy; t.y2 += dy; } for (const v of pcb.vias) { v.x += dx; v.y += dy; } for (const z of pcb.zones) if (z.kind === 'keepout') { z.x += dx; z.y += dy; } pcb.w = Math.ceil(x1 - x0 + 2 * m); pcb.h = Math.ceil(y1 - y0 + 2 * m); dirty(); rebuild(true); fit(); break; }
    case 'export': doExport(); break;
    case 'checktab': V.tab = 'check'; V.el.querySelectorAll('.bv-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === 'check')); renderPanel(); render(); break;
    case 'goals': V.tab = 'goals'; V.el.querySelectorAll('.bv-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === 'goals')); renderPanel(); break;
    case 'course': closePcb(); app.openCourse?.(pcb.project?.module, pcb.project ? 'project' : undefined); break;
    case 'desel': V.sel = null; V.net = null; renderBar(); render(); break;
    case 'prot': case 'pflip': case 'plock': {
      const p = V.model.byId.get(V.sel.id); if (!p) break; checkpoint();
      if (a === 'prot') p.pl.rot = ((p.pl.rot || 0) + 90) % 360; else if (a === 'pflip') p.pl.side = p.pl.side === 'B' ? 'F' : 'B'; else p.pl.locked = !p.pl.locked;
      dirty(); rebuild(); break;
    }
    case 'tdel': checkpoint(); pcb.tracks = pcb.tracks.filter((x) => x.id !== V.sel.id); V.sel = null; dirty(); rebuild(); break;
    case 'tlayer': { checkpoint(); const tr = pcb.tracks.find((x) => x.id === V.sel.id); if (tr) tr.layer = tr.layer === 'F' ? 'B' : 'F'; dirty(); rebuild(); break; }
    case 'vdel': checkpoint(); pcb.vias = pcb.vias.filter((x) => x.id !== V.sel.id); V.sel = null; dirty(); rebuild(); break;
    case 'lF': case 'lB': V.layer = a === 'lF' ? 'F' : 'B'; renderBar(); break;
    case 'rlayer': if (V.route) { const r = V.route, last = r.pts[r.pts.length - 1]; r.vias.push([...last]); r.layer = r.layer === 'F' ? 'B' : 'F'; renderBar(); render(); } break;
    case 'rundo': if (V.route) { if (V.route.pts.length > 1) { V.route.pts.pop(); V.route.layers.pop(); } else V.route = null; renderBar(); render(); } break;
    case 'rdone': commitRoute(); break;
    case 'rcancel': V.route = null; renderBar(); render(); break;
  }
}
function openPourMenu() {
  const app = V.app, pcb = V.pcb;
  const has = (l) => pcb.zones.some((z) => z.kind === 'pour' && z.net === 'GND' && z.layer === l);
  app.openModal('Ground pour', `<div class="hint">A pour fills the empty copper on a layer and joins it to GND, keeping the clearance away from other nets and staying out of keep-outs (antennas). Most 2-layer RF boards pour GND on both sides and stitch the two together with vias.</div>
    <div class="actions"><button class="btn ${has('B') ? '' : 'pri'}" data-pz="B">${has('B') ? '✓ ' : ''}Bottom</button><button class="btn" data-pz="F">${has('F') ? '✓ ' : ''}Top</button><button class="btn" data-pz="both">Both sides</button><button class="btn danger" data-pz="none">Remove GND pours</button></div>`, (body) => {
    body.querySelectorAll('[data-pz]').forEach((b) => b.addEventListener('click', () => {
      checkpoint();
      const k = b.dataset.pz;
      pcb.zones = pcb.zones.filter((z) => !(z.kind === 'pour' && z.net === 'GND' && (k === 'none' || k === 'both' || z.layer === k)));
      if (k === 'both') pcb.zones.push({ id: uid('z'), kind: 'pour', layer: 'F', net: 'GND' }, { id: uid('z'), kind: 'pour', layer: 'B', net: 'GND' });
      else if (k !== 'none') pcb.zones.push({ id: uid('z'), kind: 'pour', layer: k, net: 'GND' });
      app.closeModal(); dirty(); rebuild(true);
    }));
  });
}
function doExport() {
  const app = V.app, pcb = V.pcb;
  const errs = V.drc.issues.filter((i) => i.level === 'error');
  if (errs.length && !confirm(`${errs.length} DRC error${errs.length === 1 ? '' : 's'} (e.g. “${errs[0].msg}”). A fab will build exactly what you send. Export anyway?`)) return;
  const ex = exportFab(app.doc, pcb, V.model);
  app.download(ex.name, new Blob([ex.zip], { type: 'application/zip' }), 'application/zip');
  pcb.exported = Date.now(); dirty(); rebuild();
  app.toast?.('Gerbers, drill, BOM and CPL zipped — upload the zip at JLCPCB (or any fab).');
}

// ---------------------------------------------------------------- routing
function commitRoute() {
  const r = V.route; if (!r || r.pts.length < 2) { V.route = null; renderBar(); render(); return; }
  checkpoint();
  for (let i = 1; i < r.pts.length; i++) V.pcb.tracks.push({ id: uid('t'), net: r.net, layer: r.layers[i - 1], w: r.w, x1: r.pts[i - 1][0], y1: r.pts[i - 1][1], x2: r.pts[i][0], y2: r.pts[i][1] });
  for (const vp of r.vias) V.pcb.vias.push({ id: uid('v'), net: r.net, x: vp[0], y: vp[1], d: V.pcb.rules.viaD, drill: V.pcb.rules.viaDrill });
  V.route = null; dirty(); rebuild();
}
const snap = (v, g = 0.05) => Math.round(v / g) * g;
function constrain(from, to) {
  // 45° steps from the previous corner
  const dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy);
  if (L < 1e-6) return to;
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const len = Math.abs(a % (Math.PI / 2)) > 0.1 ? Math.max(Math.abs(dx), Math.abs(dy)) * Math.SQRT2 : L;
  return [+(from[0] + Math.cos(a) * len).toFixed(3), +(from[1] + Math.sin(a) * len).toFixed(3)];
}
function hitPad(w) {
  const L = V.bottom ? 'B' : 'F';
  let best = null;
  for (const p of V.model.pads) { if (Math.abs(p.x - w[0]) <= p.w / 2 + 0.15 && Math.abs(p.y - w[1]) <= p.h / 2 + 0.15) { const d = Math.hypot(p.x - w[0], p.y - w[1]) - (p.layers.includes(L) ? 1 : 0); if (!best || d < best.d) best = { p, d }; } }
  return best ? best.p : null;
}
function hitTrack(w) { let best = null; for (const t of V.pcb.tracks) { if (!V.vis[t.layer]) continue; const d = distPtSeg(w[0], w[1], t.x1, t.y1, t.x2, t.y2) - t.w / 2; if (d < 0.25 && (!best || d < best.d)) best = { t, d }; } return best ? best.t : null; }
function hitVia(w) { return V.pcb.vias.find((v) => Math.hypot(v.x - w[0], v.y - w[1]) <= v.d / 2 + 0.15) || null; }
function hitPart(w) { const L = V.bottom ? 'B' : 'F'; const ps = V.model.parts.filter((p) => w[0] >= p.body.x && w[0] <= p.body.x + p.body.w && w[1] >= p.body.y && w[1] <= p.body.y + p.body.h); return ps.find((p) => p.pl.side === L) || ps[0] || null; }

function tapRoute(w) {
  const pad = hitPad(w), tr = pad ? null : hitTrack(w), via = pad || tr ? null : hitVia(w);
  const target = pad ? { net: pad.net, pt: [pad.x, pad.y], layers: pad.layers } : tr ? { net: tr.net, pt: [+w[0].toFixed(3), +w[1].toFixed(3)], layers: [tr.layer] } : via ? { net: via.net, pt: [via.x, via.y], layers: ['F', 'B'] } : null;
  if (!V.route) {
    if (!target || !target.net) { V.app.toast?.('Start a trace on a pad (or an existing trace / via)'); return; }
    const layer = target.layers.includes(V.layer) ? V.layer : target.layers[0];
    const I = V.cur[target.net] || 0, need = I > 0.05 ? Math.ceil(ipcWidth(I, OZ_MM * (V.pcb.copper || 1), 10) * 20) / 20 : 0;
    V.route = { net: target.net, pts: [target.pt], layers: [], layer, w: Math.max(V.width, need, /^(VBUS|VSYS|BAT)/.test(target.net) ? V.pcb.rules.powerTrack : 0), vias: [] };
    V.net = target.net;
    renderBar(); render(); return;
  }
  const r = V.route, last = r.pts[r.pts.length - 1];
  if (target && target.net === r.net) {
    if (!target.layers.includes(r.layer)) { r.vias.push([...target.pt]); }
    r.pts.push(target.pt); r.layers.push(r.layer);
    commitRoute(); return;
  }
  if (target && target.net !== r.net && pad) { V.app.toast?.(`That pad is on ${target.net}, not ${r.net}`); return; }
  const p = constrain(last, [snap(w[0]), snap(w[1])]);
  r.pts.push(p); r.layers.push(r.layer);
  renderBar(); render();
}

// ---------------------------------------------------------------- canvas
function fit() {
  const pcb = V.pcb, r = V.svg.getBoundingClientRect();
  const pad = 4; let vb = { x: -pad, y: -pad, w: pcb.w + 2 * pad, h: pcb.h + 2 * pad };
  if (r.width && r.height) { const ar = r.width / r.height; if (vb.w / vb.h < ar) { const nw = vb.h * ar; vb.x -= (nw - vb.w) / 2; vb.w = nw; } else { const nh = vb.w / ar; vb.y -= (nh - vb.h) / 2; vb.h = nh; } }
  V.vb = vb; V.svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
}
function zoomTo(pt) { const w = Math.min(V.vb.w, 14); const k = w / V.vb.w; V.vb = { x: pt[0] - (V.vb.w * k) / 2, y: pt[1] - (V.vb.h * k) / 2, w: V.vb.w * k, h: V.vb.h * k }; V.svg.setAttribute('viewBox', `${V.vb.x} ${V.vb.y} ${V.vb.w} ${V.vb.h}`); }
function zoom(f, cx, cy) {
  const vb = V.vb; if (cx == null) { cx = vb.x + vb.w / 2; cy = vb.y + vb.h / 2; }
  const nw = Math.max(2, Math.min(800, vb.w * f)), k = nw / vb.w;
  V.vb = { x: cx - (cx - vb.x) * k, y: cy - (cy - vb.y) * k, w: nw, h: vb.h * k };
  V.svg.setAttribute('viewBox', `${V.vb.x} ${V.vb.y} ${V.vb.w} ${V.vb.h}`);
}
function toWorld(e) { const r = V.svg.getBoundingClientRect(); let x = V.vb.x + ((e.clientX - r.left) / r.width) * V.vb.w; const y = V.vb.y + ((e.clientY - r.top) / r.height) * V.vb.h; if (V.bottom) x = V.pcb.w - x; return [x, y]; }
function bindCanvas() {
  const s = V.svg;
  s.addEventListener('wheel', (e) => { e.preventDefault(); const r = s.getBoundingClientRect(); const cx = V.vb.x + ((e.clientX - r.left) / r.width) * V.vb.w, cy = V.vb.y + ((e.clientY - r.top) / r.height) * V.vb.h; zoom(e.deltaY > 0 ? 1.12 : 0.89, cx, cy); }, { passive: false });
  s.addEventListener('pointermove', (e) => {
    if (!V) return;
    const pt = V.ptrs.get(e.pointerId);
    if (V.route && (!pt || e.pointerType === 'mouse')) { const w = toWorld(e); V.hover = constrain(V.route.pts[V.route.pts.length - 1], [snap(w[0]), snap(w[1])]); render(); }
    if (!pt) return;
    pt.x = e.clientX; pt.y = e.clientY;
    if (V.pinch && V.ptrs.size >= 2) { const [a, b] = [...V.ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), k = V.pinch.d / d, vb = V.pinch.vb; V.vb = { x: vb.x + (vb.w - vb.w * k) / 2, y: vb.y + (vb.h - vb.h * k) / 2, w: vb.w * k, h: vb.h * k }; s.setAttribute('viewBox', `${V.vb.x} ${V.vb.y} ${V.vb.w} ${V.vb.h}`); return; }
    const dr = V.drag; if (!dr || dr.id !== e.pointerId) return;
    if (!dr.moved && Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) < 6) return;
    dr.moved = true;
    const w = toWorld(e);
    if (dr.ko) { V.ko = { a: dr.w0, b: w }; render(); return; }
    if (dr.part) {
      const pl = V.pcb.place[dr.part]; if (pl.locked) return;
      pl.x = Math.round((dr.p0.x + w[0] - dr.w0[0]) * 20) / 20; pl.y = Math.round((dr.p0.y + w[1] - dr.w0[1]) * 20) / 20;
      V.model = pcbModel(V.app.doc, V.pcb); render(); renderBar(); return;
    }
    const r = s.getBoundingClientRect(), k = dr.vb0.w / r.width;
    V.vb = { ...dr.vb0, x: dr.vb0.x - (e.clientX - dr.sx) * k, y: dr.vb0.y - (e.clientY - dr.sy) * k };
    s.setAttribute('viewBox', `${V.vb.x} ${V.vb.y} ${V.vb.w} ${V.vb.h}`);
  });
  s.addEventListener('pointerdown', (e) => {
    s.setPointerCapture(e.pointerId);
    V.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (V.ptrs.size === 2) { V.drag = null; const [a, b] = [...V.ptrs.values()]; V.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), vb: { ...V.vb } }; return; }
    const w = toWorld(e);
    let part = null;
    if (V.tool === 'select') { const p = hitPad(w) ? null : hitTrack(w) || hitVia(w) ? null : hitPart(w); part = p ? p.id : null; if (!part) { const pp = hitPad(w); if (pp && !hitTrack(w)) part = null; } }
    if (V.tool === 'select' && !part) { const p = hitPart(w); if (p && !hitTrack(w) && !hitVia(w)) part = p.id; }
    V.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, w0: w, vb0: { ...V.vb }, part, p0: part ? { ...V.pcb.place[part] } : null, ko: V.tool === 'keepout', moved: false };
    if (part) checkpoint();
  });
  const up = (e) => {
    if (!V) return;
    V.ptrs.delete(e.pointerId);
    if (V.pinch) { if (V.ptrs.size < 2) V.pinch = null; return; }
    const dr = V.drag; V.drag = null;
    if (!dr || dr.id !== e.pointerId) return;
    const w = toWorld(e);
    if (dr.moved) {
      if (dr.ko && V.ko) { const [a, b] = [V.ko.a, V.ko.b]; const z = { id: uid('z'), kind: 'keepout', layer: 'both', x: +Math.min(a[0], b[0]).toFixed(2), y: +Math.min(a[1], b[1]).toFixed(2), w: +Math.abs(a[0] - b[0]).toFixed(2), h: +Math.abs(a[1] - b[1]).toFixed(2) }; V.ko = null; if (z.w > 0.3 && z.h > 0.3) { checkpoint(); V.pcb.zones.push(z); dirty(); } rebuild(); return; }
      if (dr.part) { V.sel = { kind: 'part', id: dr.part }; dirty(); rebuild(); }
      return;
    }
    // taps
    V.focus = null;
    if (V.tool === 'route') { tapRoute(w); return; }
    if (V.tool === 'measure') { if (!V.meas || V.meas.b) V.meas = { a: w }; else V.meas.b = w; renderBar(); render(); return; }
    if (V.tool === 'keepout') return;
    const pad = hitPad(w), tr = hitTrack(w), via = hitVia(w), part = hitPart(w);
    if (tr) { V.sel = { kind: 'track', id: tr.id }; V.net = tr.net; }
    else if (via) { V.sel = { kind: 'via', id: via.id }; V.net = via.net; }
    else if (pad && pad.net && part && V.sel && V.sel.kind === 'part' && V.sel.id === part.id) { V.net = pad.net; }
    else if (part) { V.sel = V.sel && V.sel.kind === 'part' && V.sel.id === part.id ? null : { kind: 'part', id: part.id }; V.net = pad ? pad.net : null; }
    else { V.sel = null; V.net = null; }
    if (V.net && V.tab !== 'goals' && V.tab !== 'check') { V.tab = 'net'; V.el.querySelectorAll('.bv-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === 'net')); }
    renderPanel(); renderBar(); render();
  };
  s.addEventListener('pointerup', up);
  s.addEventListener('pointercancel', (e) => { if (V) { V.ptrs.delete(e.pointerId); V.drag = null; V.pinch = null; } });
}
