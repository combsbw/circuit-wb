// PCB & RF tools: stack-up, trace width, impedance, vias, crosstalk, wavelength, matching, shielding,
// crystals, and three interactive "see it happen" widgets (return path, decoupling loop, antenna sandbox).
import { fmt } from './units.js';
import { microstrip, cpwg, stripline, diffMicrostrip, widthFor, ipcWidth, ipcCurrent, traceResistance, via as viaCalc, wavelength, skinDepth, reflection, lMatch, partFor, crosstalk as xtalk, OZ_MM, RHO_CU, C0 } from './rfmath.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mm = (x, d = 2) => `${(+x).toFixed(d)} mm`;
const db = (x, d = 1) => `${x >= 0 ? '' : '−'}${Math.abs(x).toFixed(d)} dB`;
const oz = (s) => (String(s).startsWith('2') ? 2 : String(s).startsWith('0.5') ? 0.5 : 1);
const OZS = ['0.5 oz (17 µm)', '1 oz (35 µm)', '2 oz (70 µm)'];

// complex helpers
const cx = (re, im = 0) => ({ re, im });
const cadd = (a, b) => cx(a.re + b.re, a.im + b.im);
const cinv = (a) => { const d = a.re * a.re + a.im * a.im; return cx(a.re / d, -a.im / d); };

// ---------------------------------------------------------------- stack-up
function stackOf(v) {
  const t = OZ_MM * oz(v.cu), four = v.layers.startsWith('4');
  if (!four) return { four, t, layers: [['Top copper (L1)', 'cu', t], ['FR-4 core', 'diel', Math.max(0.1, v.thick - 2 * t)], ['Bottom copper (L2)', 'cu', t]], h1: Math.max(0.1, v.thick - 2 * t) };
  const pp = v.prepreg, core = Math.max(0.1, v.thick - 2 * pp - 4 * t);
  return { four, t, layers: [['L1 signal', 'cu', t], ['Prepreg', 'diel', pp], ['L2 GND plane', 'cu', t * 0.5], ['Core', 'diel', core], ['L3 power plane', 'cu', t * 0.5], ['Prepreg', 'diel', pp], ['L4 signal', 'cu', t]], h1: pp };
}
function stackSvg(st, v) {
  const W = 520, x0 = 130, w = 300;
  const total = st.layers.reduce((s, l) => s + l[2], 0);
  // exaggerate copper so it is visible: copper gets min 8 px
  const pxTotal = 200, cuPx = 9, nCu = st.layers.filter((l) => l[1] === 'cu').length;
  const dielPx = pxTotal - cuPx * nCu, dielTot = st.layers.filter((l) => l[1] === 'diel').reduce((s, l) => s + l[2], 0);
  let y = 24, s = `<svg viewBox="0 0 ${W} 262" class="tool-svg" role="img" aria-label="Board cross-section">`;
  s += `<rect x="${x0}" y="12" width="${w}" height="12" fill="#16a34a" opacity="0.85"/><text x="${x0 - 8}" y="22" text-anchor="end" class="ts">Solder mask</text>`;
  for (const [name, kind, th] of st.layers) {
    const h = kind === 'cu' ? cuPx : (th / dielTot) * dielPx;
    if (kind === 'cu') {
      const plane = /plane/.test(name);
      s += plane ? `<rect x="${x0}" y="${y}" width="${w}" height="${h}" fill="#d97706"/>` : `<rect x="${x0 + 30}" y="${y}" width="60" height="${h}" fill="#d97706"/><rect x="${x0 + 130}" y="${y}" width="24" height="${h}" fill="#d97706"/><rect x="${x0 + 200}" y="${y}" width="80" height="${h}" fill="#d97706"/>`;
    } else s += `<rect x="${x0}" y="${y}" width="${w}" height="${h}" fill="#a3a364" opacity="0.55"/>`;
    s += `<text x="${x0 - 8}" y="${y + h / 2 + 4}" text-anchor="end" class="ts">${esc(name)}</text><text x="${x0 + w + 6}" y="${y + h / 2 + 4}" class="ts mono">${kind === 'cu' ? Math.round(th * 1000) + ' µm' : th.toFixed(2) + ' mm'}</text>`;
    y += h;
  }
  s += `<rect x="${x0}" y="${y}" width="${w}" height="12" fill="#16a34a" opacity="0.85"/><text x="${x0 - 8}" y="${y + 10}" text-anchor="end" class="ts">Solder mask</text>`;
  s += `<text x="${x0 + w / 2}" y="${y + 30}" text-anchor="middle" class="ts">${total.toFixed(2)} mm total · a top trace sees its return plane ${st.h1.toFixed(2)} mm below</text>`;
  return s + '</svg>';
}
export const stackupCalc = {
  id: 'stackup', name: 'Stack-up', group: 'pcb', inputs: [
    { k: 'layers', label: 'Layer count', options: ['2 layers', '4 layers'], def: '2 layers' },
    { k: 'thick', label: 'Finished thickness (mm)', unit: '', range: [0.4, 3.2], step: 0.1, def: 1.6 },
    { k: 'cu', label: 'Outer copper', options: OZS, def: '1 oz (35 µm)' },
    { k: 'prepreg', label: 'Prepreg L1→L2 (mm, 4-layer)', unit: '', range: [0.07, 0.5], step: 0.01, def: 0.21 },
    { k: 'er', label: 'Dielectric constant εr', unit: '', range: [2.5, 5], step: 0.05, def: 4.5 },
    { k: 'z', label: 'Target impedance (Ω)', unit: '', range: [25, 120], step: 1, def: 50 },
  ],
  hide: (v) => (v.layers.startsWith('4') ? [] : ['prepreg']),
  compute: (v) => {
    const st = stackOf(v), h = st.h1, t = st.t;
    const wMs = widthFor(v.z, (w) => microstrip(w, h, v.er, t).z0, 0.02, 20);
    const wCp = widthFor(v.z, (w) => cpwg(w, 0.2, h, v.er).z0, 0.02, 20);
    const rows = [
      ['Signal to reference plane', mm(h)],
      [`${v.z} Ω microstrip width`, mm(wMs)],
      [`${v.z} Ω CPWG width (0.2 mm gaps to GND pour)`, mm(wCp)],
      ['Typical 0402 pad width (for comparison)', '0.5–0.6 mm'],
    ];
    if (st.four) { const b = st.layers[3][2] + 2 * st.layers[1][2]; rows.push(['Inner-layer stripline width (L2/L3 signal between planes)', mm(widthFor(v.z, (w) => stripline(w, b, v.er, OZ_MM / 2).z0, 0.02, 10))]); }
    const warns = [];
    if (!st.four && wMs > 1.2) warns.push(`On a ${v.thick} mm 2-layer board a ${v.z} Ω microstrip is ${wMs.toFixed(2)} mm wide — much wider than an RF chip's pins. Use coplanar waveguide (GND pour beside the trace, ${wCp.toFixed(2)} mm) or go 4-layer, where the plane is only ${(0.21).toFixed(2)} mm below.`);
    if (st.four) warns.push('Put an unbroken GND plane on L2: every top-layer signal then has its return path right underneath it.');
    return { main: [`${v.layers} · ${v.thick} mm`, `${v.z} Ω ≈ ${wMs.toFixed(2)} mm microstrip`], rows, warns, svg: stackSvg(st, v), note: 'Thicknesses are typical of JLCPCB stack-ups; ask your fab for the exact numbers before designing controlled-impedance traces.' };
  },
};

// ---------------------------------------------------------------- trace width
export const traceWidthCalc = {
  id: 'tracewidth', name: 'Trace width', group: 'pcb', inputs: [
    { k: 'I', label: 'Current', unit: 'A', range: [0.01, 20], log: true, def: 1 },
    { k: 'cu', label: 'Copper weight', options: OZS, def: '1 oz (35 µm)' },
    { k: 'dT', label: 'Allowed temperature rise (°C)', unit: '', range: [1, 60], step: 1, def: 10 },
    { k: 'len', label: 'Trace length (mm)', unit: '', range: [1, 500], step: 1, def: 30 },
  ],
  compute: (v) => {
    const th = OZ_MM * oz(v.cu);
    const wo = ipcWidth(v.I, th, v.dT, false), wi = ipcWidth(v.I, th, v.dT, true);
    const R = traceResistance(v.len, wo, th);
    const std = [0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.8, 1.0, 1.5, 2.0, 3.0];
    return {
      main: ['Minimum width, outer layer', mm(wo)],
      rows: [['Inner layer (heat escapes less easily)', mm(wi)], ['Resistance of that trace', fmt(R, 'Ω')], ['Voltage drop at full current', fmt(R * v.I, 'V')], ['Power lost in the trace', fmt(R * v.I * v.I, 'W')], ['Rule of thumb', '≈ 0.3 mm per amp on 1 oz outer copper for a 10 °C rise']],
      table: { head: ['Width', 'Outer (A)', 'Inner (A)', 'mΩ/cm'], rows: std.map((w) => [w + ' mm', ipcCurrent(w, th, v.dT).toFixed(2), ipcCurrent(w, th, v.dT, true).toFixed(2), (traceResistance(10, w, th) * 1000).toFixed(1)]) },
      warns: [wo > 3 ? 'Wider than 3 mm: use a copper pour or polygon instead of a trace, or thicker copper.' : null, v.I > 0.3 ? 'Wider is also better for voltage drop: a battery or USB trace losing 50 mV is common — check the drop row above.' : null].filter(Boolean),
      note: 'IPC-2221 curves (conservative, from the 1950s data). Pours, vias and neighbouring copper all help carry heat away.',
    };
  },
};

// ---------------------------------------------------------------- impedance
const ZTYPES = ['Microstrip (outer layer over a plane)', 'CPWG (coplanar with ground pour + plane)', 'Stripline (between two planes)', 'Differential pair (microstrip)'];
export const impedanceCalc = {
  id: 'impedance', name: 'Impedance', group: 'pcb', inputs: [
    { k: 'type', label: 'Geometry', options: ZTYPES, def: ZTYPES[0] },
    { k: 'w', label: 'Trace width (mm)', unit: '', range: [0.05, 4], step: 0.01, def: 0.3 },
    { k: 'g', label: 'Gap to ground pour / pair spacing (mm)', unit: '', range: [0.08, 2], step: 0.01, def: 0.2 },
    { k: 'h', label: 'Height to plane — stripline: plane-to-plane (mm)', unit: '', range: [0.05, 3.2], step: 0.01, def: 1.5 },
    { k: 'er', label: 'Dielectric constant εr', unit: '', range: [2, 10], step: 0.05, def: 4.5 },
    { k: 'target', label: 'Target (Ω; USB/Ethernet pairs use 90/100 differential)', unit: '', range: [20, 150], step: 1, def: 50 },
  ],
  hide: (v) => (v.type.startsWith('Micro') || v.type.startsWith('Strip') ? ['g'] : []),
  compute: (v) => {
    let z, eeff, label = 'Z₀', fn;
    if (v.type.startsWith('Micro')) { ({ z0: z, eeff } = microstrip(v.w, v.h, v.er)); fn = (w) => microstrip(w, v.h, v.er).z0; }
    else if (v.type.startsWith('CPWG')) { ({ z0: z, eeff } = cpwg(v.w, v.g, v.h, v.er)); fn = (w) => cpwg(w, v.g, v.h, v.er).z0; }
    else if (v.type.startsWith('Strip')) { ({ z0: z, eeff } = stripline(v.w, v.h, v.er)); fn = (w) => stripline(w, v.h, v.er).z0; }
    else { const d = diffMicrostrip(v.w, v.g, v.h, v.er); z = d.zdiff; eeff = d.eeff; label = 'Z_diff'; fn = (w) => diffMicrostrip(w, v.g, v.h, v.er).zdiff; }
    const wT = widthFor(v.target, fn, 0.02, 20);
    const delay = Math.sqrt(eeff) / C0 * 1e9; // ns/m = ps/mm
    const r = reflection(z, 0, v.target);
    return {
      main: [label, `${z.toFixed(1)} Ω`],
      rows: [['Effective εr', eeff.toFixed(2)], [`Width for ${v.target} Ω`, mm(wT)], ['Propagation delay', `${delay.toFixed(2)} ps/mm`], [`Mismatch vs ${v.target} Ω`, `|Γ| ${r.mag.toFixed(3)} · return loss ${r.rl.toFixed(1)} dB · VSWR ${r.vswr.toFixed(2)}`]],
      warns: [Math.abs(z - v.target) > 0.1 * v.target ? `${Math.abs(z - v.target).toFixed(0)} Ω off target — change the width to ${wT.toFixed(2)} mm${v.type.startsWith('CPWG') ? ' or the gap' : ''}.` : null, v.type.startsWith('CPWG') ? 'CPWG needs GND vias along both edges of the pour (a via fence) every few mm, or the side grounds float.' : null].filter(Boolean),
      note: 'Closed-form approximations (Hammerstad–Jensen microstrip, conformal-mapping CPWG). Good to a few ohms; fabs quote ±10 % for controlled-impedance orders.',
    };
  },
};

// ---------------------------------------------------------------- via
export const viaCalcDef = {
  id: 'via', name: 'Vias', group: 'pcb', inputs: [
    { k: 'drill', label: 'Drill (mm)', unit: '', range: [0.15, 1.2], step: 0.05, def: 0.3 },
    { k: 'pad', label: 'Pad diameter (mm)', unit: '', range: [0.3, 2], step: 0.05, def: 0.6 },
    { k: 'thick', label: 'Board thickness (mm)', unit: '', range: [0.4, 3.2], step: 0.1, def: 1.6 },
    { k: 'plate', label: 'Plating (µm)', unit: '', range: [10, 50], step: 1, def: 25 },
    { k: 'f', label: 'Frequency of interest', unit: 'Hz', range: [1e6, 10e9], log: true, def: 2.44e9 },
    { k: 'I', label: 'Current it must carry', unit: 'A', range: [0.01, 20], log: true, def: 1 },
  ],
  compute: (v) => {
    const r = viaCalc(v.drill, v.thick, v.plate / 1000);
    const X = 2 * Math.PI * v.f * r.L * 1e-9;
    const ring = (v.pad - v.drill) / 2, aspect = v.thick / v.drill;
    const nI = Math.ceil(v.I / r.I);
    return {
      main: ['Inductance', `${r.L.toFixed(2)} nH`],
      rows: [[`Reactance at ${fmt(v.f, 'Hz')}`, `${X.toFixed(1)} Ω`], ['Resistance', fmt(r.R, 'Ω')], ['Current (≈10 °C rise)', fmt(r.I, 'A')], [`Vias needed for ${fmt(v.I, 'A')}`, String(nI)], ['Annular ring', mm(ring)], ['Aspect ratio (thickness / drill)', aspect.toFixed(1) + ' : 1']],
      warns: [ring < 0.13 ? 'Annular ring under 0.13 mm — below JLCPCB standard capability.' : null, aspect > 10 ? 'Aspect ratio above 10:1 is hard to plate reliably — use a bigger drill or a thinner board.' : null, X > 5 ? `At ${fmt(v.f, 'Hz')} one via is ${X.toFixed(0)} Ω — that is why RF grounds use several vias in parallel right at the pad.` : null].filter(Boolean),
      note: 'L ≈ 0.2·h·(ln(4h/d) + 1) nH (h, d in mm). Parallel vias divide inductance and resistance — keep them a few diameters apart so their fields don’t couple.',
    };
  },
};

// ---------------------------------------------------------------- crosstalk
export const crosstalkCalc = {
  id: 'crosstalk', name: 'Crosstalk', group: 'pcb', inputs: [
    { k: 'w', label: 'Trace width (mm)', unit: '', range: [0.1, 2], step: 0.01, def: 0.25 },
    { k: 's', label: 'Edge-to-edge spacing (mm)', unit: '', range: [0.1, 5], step: 0.05, def: 0.25 },
    { k: 'h', label: 'Height above the plane (mm)', unit: '', range: [0.05, 1.6], step: 0.01, def: 1.5 },
    { k: 'len', label: 'Parallel run length (mm)', unit: '', range: [1, 300], step: 1, def: 30 },
    { k: 'tr', label: 'Aggressor rise time', unit: 's', range: [0.05e-9, 50e-9], log: true, def: 2e-9 },
    { k: 'V', label: 'Aggressor swing (V)', unit: '', range: [0.5, 12], step: 0.1, def: 3.3 },
  ],
  compute: (v) => {
    const pitch = v.s + v.w; // centre-to-centre
    const k = xtalk(pitch, v.h);
    const vp = C0 / Math.sqrt(3.3) * 1000; // mm/s on FR-4 microstrip (eeff ≈ 3.3)
    const lsat = (v.tr * vp) / 2;
    const next = (k / 4) * Math.min(1, v.len / lsat);
    const table = { head: ['Spacing', 'Height 0.2 mm', `Height ${v.h} mm`], rows: [0.1, 0.2, 0.3, 0.5, 1, 2].map((s) => [s + ' mm', (100 * xtalk(s + v.w, 0.2) / 4).toFixed(1) + ' %', (100 * xtalk(s + v.w, v.h) / 4).toFixed(1) + ' %']) };
    return {
      main: ['Near-end crosstalk', `${(next * 100).toFixed(1)} %  (${(next * v.V * 1000).toFixed(0)} mV)`],
      rows: [['Coupling factor 1/(1+(D/h)²)', k.toFixed(3)], ['Saturation length (tr·v/2)', mm(lsat, 0)], ['3W rule (centre-to-centre ≥ 3 × width)', pitch >= 3 * v.w ? '✓ met' : `✗ needs ${(2 * v.w).toFixed(2)} mm gap`], ['In dB', db(20 * Math.log10(Math.max(next, 1e-6)))]],
      table,
      warns: [v.h > 0.5 ? 'On a 2-layer board the plane is far away, so fields spread wide — spacing matters much more than on a 4-layer board. Try height 0.2 to compare.' : null, next * v.V > 0.3 ? 'Over 300 mV of noise on a 3.3 V logic line is too much — space the traces, shorten the parallel run or put a GND trace/pour between them.' : null].filter(Boolean),
      note: 'First-order estimate for microstrip over a solid plane. Real coupling also depends on the dielectric between traces and the return path — a broken plane makes it much worse.',
    };
  },
};

// ---------------------------------------------------------------- wavelength
export const wavelengthCalc = {
  id: 'wavelength', name: 'Wavelength', group: 'pcb', inputs: [
    { k: 'f', label: 'Frequency', unit: 'Hz', range: [1e6, 10e9], log: true, def: 2.44e9 },
    { k: 'er', label: 'Board εr', unit: '', range: [2, 10], step: 0.05, def: 4.5 },
  ],
  compute: (v) => {
    const la = wavelength(v.f), eeff = (v.er + 1) / 2 + (v.er - 1) / 2 * 0.8, lb = wavelength(v.f, eeff);
    const eAnt = (1 + v.er) / 2 * 0.75 + 0.25; // a trace antenna is half in air
    return {
      main: ['Wavelength in air', mm(la, 1)],
      rows: [['On a FR-4 microstrip (εeff ≈ ' + eeff.toFixed(2) + ')', mm(lb, 1)], ['Quarter-wave monopole / whip (air)', mm(la / 4, 1)], ['Printed inverted-F arm (≈ λ/4 on the board)', mm(wavelength(v.f, eAnt) / 4, 1)], ['Electrically long above λ/10 (treat as a transmission line)', mm(lb / 10, 1)], ['Stitching / fence via spacing (λ/20, tighter is better)', mm(lb / 20, 1)], ['A slot this long radiates well (λ/2)', mm(la / 2, 1)], ['Copper skin depth', `${(skinDepth(v.f) * 1000).toFixed(2)} µm`]],
      table: { head: ['Band', 'λ air', 'λ/4'], rows: [[433e6, '433 MHz ISM'], [868e6, '868 MHz LoRa (EU)'], [915e6, '915 MHz LoRa (US)'], [1.575e9, 'GPS L1'], [2.44e9, '2.4 GHz Wi-Fi/BLE'], [5.5e9, '5 GHz Wi-Fi']].map(([f, n]) => [n, mm(wavelength(f), 0), mm(wavelength(f) / 4, 1)]) },
      note: 'Anything on the board approaching λ/10 at your highest important frequency (including harmonics of fast edges) behaves as an antenna or a transmission line, not a wire.',
    };
  },
};

// ---------------------------------------------------------------- matching
const nearestPart = (type, val) => {
  const u = type === 'L' ? val * 1e9 : val * 1e12; // nH or pF
  const E = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  let r;
  if (u < 10) r = Math.max(0.1, Math.round(u * 10) / 10);
  else { const dec = Math.pow(10, Math.floor(Math.log10(u))); r = E.reduce((b, e) => (Math.abs(e * dec - u) < Math.abs(b - u) ? e * dec : b), E[0] * dec); }
  return type === 'L' ? r * 1e-9 : r * 1e-12;
};
const partStr = (p) => (p.type === 'L' ? `${(p.v * 1e9).toFixed(2)} nH inductor` : `${(p.v * 1e12).toFixed(2)} pF capacitor`);
function zIn(sol, R, X, w, real) {
  // real: {s:{type,v}, p:{type,v}} actual parts; returns input impedance
  const xs = real.s.type === 'L' ? w * real.s.v : -1 / (w * real.s.v);
  const bp = real.p.type === 'C' ? w * real.p.v : -1 / (w * real.p.v);
  let Z = cx(R, X);
  if (sol.shuntFirst) { Z = cinv(cadd(cinv(Z), cx(0, bp))); Z = cadd(Z, cx(0, xs)); }
  else { Z = cadd(Z, cx(0, xs)); Z = cinv(cadd(cinv(Z), cx(0, bp))); }
  return Z;
}
export const matchingCalc = {
  id: 'matching', name: 'Matching', group: 'pcb', inputs: [
    { k: 'R', label: 'Antenna resistance R (Ω, from a VNA)', unit: '', range: [2, 300], step: 0.5, def: 25 },
    { k: 'X', label: 'Antenna reactance X (Ω, + inductive / − capacitive)', unit: '', range: [-200, 200], step: 0.5, allowZero: true, def: -15 },
    { k: 'f', label: 'Frequency', unit: 'Hz', range: [100e6, 6e9], log: true, def: 2.44e9 },
    { k: 'z0', label: 'System impedance (Ω)', unit: '', range: [25, 100], step: 1, def: 50 },
  ],
  compute: (v) => {
    const w = 2 * Math.PI * v.f;
    const before = reflection(v.R, v.X, v.z0);
    const sols = lMatch(v.R, v.X, v.z0);
    const shuntFirst = v.R > v.z0;
    const rows = [['__h', 'As it is'], ['|S11| / return loss', `${before.rl.toFixed(1)} dB`], ['VSWR', before.vswr.toFixed(2)], ['Mismatch loss (power that never leaves)', `${before.ml.toFixed(2)} dB`]];
    const table = { head: ['Network', 'Series part', 'Shunt part', 'RL with nearest standard values'], rows: [] };
    for (const s of sols) {
      if (!Number.isFinite(s.B) || !Number.isFinite(s.Xs)) continue;
      const ps = partFor('X', s.Xs, v.f), pp = partFor('B', s.B, v.f);
      const real = { s: { type: ps.type, v: nearestPart(ps.type, ps.v) }, p: { type: pp.type, v: nearestPart(pp.type, pp.v) } };
      const z = zIn({ shuntFirst }, v.R, v.X, w, real), rr = reflection(z.re, z.im, v.z0);
      table.rows.push([shuntFirst ? 'shunt at antenna → series' : 'series at antenna → shunt', `${partStr(ps)} (use ${partStr(real.s).split(' ')[0]} ${real.s.type === 'L' ? 'nH' : 'pF'})`, `${partStr(pp)} (use ${partStr(real.p).split(' ')[0]} ${real.p.type === 'L' ? 'nH' : 'pF'})`, `${rr.rl.toFixed(1)} dB`]);
    }
    // sweep with first solution assuming a constant antenna impedance (shows the network's own bandwidth)
    let fp = null;
    if (table.rows.length) {
      const s = sols.find((q) => Number.isFinite(q.B)); const ps = partFor('X', s.Xs, v.f), pp = partFor('B', s.B, v.f);
      const real = { s: { type: ps.type, v: ps.v }, p: { type: pp.type, v: pp.v } };
      const fs = [], ys = [];
      for (let i = 0; i < 100; i++) { const f = v.f * Math.pow(10, -0.15 + 0.3 * i / 99); const z = zIn({ shuntFirst }, v.R, v.X * (f / v.f), 2 * Math.PI * f, real); fs.push(f); ys.push(-reflection(z.re, z.im, v.z0).rl); }
      fp = { f: fs, y1: ys, y2: [], noPhase: true, yUnit: 'dB', y1Label: 'S11 (matched)', hlines: [{ y: -10, label: '−10 dB' }], markers: [v.f] };
    }
    rows.push(['__h', 'Matched (ideal parts)'], ['Return loss', '∞ (perfect at the design frequency)']);
    return {
      main: ['Mismatch loss now', `${before.ml.toFixed(2)} dB`], rows, table, freqPlot: fp,
      warns: ['Use RF-grade 0402 parts (high-Q, tight tolerance: ±0.1 pF, ±2 %), place them right at the antenna feed, and lay out a π footprint (shunt–series–shunt) so you can try either L-network on the bench.', before.rl < 10 ? 'Return loss under 10 dB: worth matching — measure S11 with the board in its case, battery and hand nearby.' : 'Already better than 10 dB return loss — matching buys little.'],
      note: 'Plot assumes the antenna keeps the same R and an X that scales with frequency — real antennas change faster, so treat bandwidth as optimistic.',
    };
  },
};

// ---------------------------------------------------------------- shielding
const METALS = { 'Copper': [1.72e-8, 1], 'Aluminium': [2.65e-8, 1], 'Nickel silver (typical RF can)': [3.3e-7, 1], 'Tin-plated steel': [1.0e-7, 200] };
export const shieldingCalc = {
  id: 'shielding', name: 'Shielding', group: 'pcb', inputs: [
    { k: 'f', label: 'Frequency', unit: 'Hz', range: [1e6, 10e9], log: true, def: 2.44e9 },
    { k: 'metal', label: 'Can material', options: Object.keys(METALS), def: 'Nickel silver (typical RF can)' },
    { k: 't', label: 'Wall thickness (mm)', unit: '', range: [0.02, 1], step: 0.01, def: 0.2 },
    { k: 'slot', label: 'Longest slot / seam / gap between ground vias (mm)', unit: '', range: [0.5, 100], log: true, def: 5 },
  ],
  compute: (v) => {
    const [rho, mur] = METALS[v.metal];
    const d = skinDepth(v.f, rho, mur), A = 8.686 * v.t / d;
    const la = wavelength(v.f);
    const S = v.slot < la / 2 ? 20 * Math.log10(la / (2 * v.slot)) : 0;
    const total = Math.min(A, S);
    return {
      main: ['Effective shielding (the leak wins)', db(total)],
      rows: [['Skin depth', `${(d * 1000).toFixed(2)} µm`], ['Absorption of a solid wall (8.7·t/δ)', A > 200 ? '> 200 dB' : db(A)], ['Through the slot (20·log(λ/2L))', db(S)], ['Wavelength', mm(la, 0)], ['Max ground-via spacing for 20 dB', mm(la / 20, 1)], ['for 40 dB', mm(la / 200, 2)]],
      warns: [S < 20 ? 'The slot dominates: a can with a long seam or sparse ground vias barely shields at this frequency. Stitch the can footprint with vias every λ/20 or closer.' : null, 'A shield only works if it’s grounded all round to a solid plane. Bring traces in under the can on an inner layer or through filtered gaps, not through big openings.'].filter(Boolean),
      note: 'Far-field estimate. For magnetic fields at low frequency (< 1 MHz) thin non-magnetic cans hardly help — use steel/mu-metal or increase distance.',
    };
  },
};

// ---------------------------------------------------------------- crystal
export const crystalCalc = {
  id: 'crystal', name: 'Crystal caps', group: 'pcb', inputs: [
    { k: 'f', label: 'Crystal frequency', unit: 'Hz', range: [32e3, 60e6], log: true, def: 32e6 },
    { k: 'CL', label: 'Load capacitance CL from the datasheet (pF)', unit: '', range: [4, 20], step: 0.5, def: 8 },
    { k: 'Cs', label: 'Stray capacitance (pins + traces, pF)', unit: '', range: [0.5, 8], step: 0.5, def: 2 },
    { k: 'C0', label: 'Crystal shunt capacitance C0 (pF)', unit: '', range: [0.5, 7], step: 0.1, def: 1 },
    { k: 'esr', label: 'ESR max (Ω)', unit: '', range: [10, 100e3], log: true, def: 60 },
    { k: 'Cm', label: 'Motional capacitance C1 (fF)', unit: '', range: [0.5, 30], step: 0.5, def: 3 },
  ],
  compute: (v) => {
    const C = 2 * (v.CL - v.Cs);
    const E = [4.7, 5.6, 6.8, 8.2, 10, 12, 15, 18, 22, 27, 33];
    const std = E.reduce((b, e) => (Math.abs(e - C) < Math.abs(b - C) ? e : b), E[0]);
    const CLact = std / 2 + v.Cs;
    const pull = (v.Cm * 1e-3) / (2 * (v.C0 + v.CL)) * 1e6; // ppm per pF of load error
    const gm = 4 * v.esr * Math.pow(2 * Math.PI * v.f, 2) * Math.pow((v.C0 + v.CL) * 1e-12, 2);
    return {
      main: ['C1 = C2 = 2·(CL − Cstray)', `${C.toFixed(1)} pF → use ${std} pF`],
      rows: [['Load the crystal actually sees', `${CLact.toFixed(2)} pF`], ['Pulling sensitivity', `${pull.toFixed(1)} ppm per pF`], ['Frequency error from rounding', `${(-(CLact - v.CL) * pull) >= 0 ? "+" : ""}${(-(CLact - v.CL) * pull).toFixed(1)} ppm`], ['±1 pF of stray uncertainty', `±${pull.toFixed(1)} ppm`], ['Critical oscillator gm', fmt(gm, 'S')]],
      warns: [C < 3 ? 'The computed cap is tiny — stray capacitance already loads most of CL. Check the datasheet: many chips (nRF52, ESP32) have internal load caps you can configure instead.' : null, v.f > 1e6 && Math.abs(-(CLact - v.CL) * pull) > 20 ? 'More than ±20 ppm from cap choice alone — BLE needs ±40 ppm total, so pick caps closer to the computed value.' : null, 'Layout: crystal within a few mm of the XC pins, caps right next to it, a GND pour under and around it, and no other signals routed under it.'].filter(Boolean),
      note: 'CL = C1·C2/(C1+C2) + Cstray. Oscillator gain margin should be ≥ 5× the critical gm (ST AN2867).',
    };
  },
};

// ---------------------------------------------------------------- return path (interactive)
const FCC_B3 = (f) => (f < 88e6 ? 100 : f < 216e6 ? 150 : f < 960e6 ? 200 : 500); // µV/m at 3 m
const RP_CASES = ['Slot cuts across the trace', 'Trace re-routed around the slot end', 'Stitching capacitor bridges the slot'];
export const returnPathCalc = {
  id: 'returnpath', name: 'Return path', group: 'pcb', inputs: [
    { k: 'mode', label: 'Layout', options: RP_CASES, def: RP_CASES[0] },
    { k: 'slot', label: 'Slot length in the ground plane (mm)', unit: '', range: [0, 40], step: 0.5, allowZero: true, def: 20 },
    { k: 'len', label: 'Signal trace length (mm)', unit: '', range: [5, 80], step: 1, def: 40 },
    { k: 'h', label: 'Trace height above the plane (mm)', unit: '', range: [0.1, 1.6], step: 0.05, def: 1.5 },
    { k: 'f', label: 'Signal frequency / harmonic', unit: 'Hz', range: [1e6, 1e9], log: true, def: 100e6 },
    { k: 'I', label: 'Signal current (mA)', unit: '', range: [1, 100], step: 1, def: 10 },
  ],
  compute: (v) => {
    const s = v.slot, crosses = v.mode === RP_CASES[0] && s > 0;
    const detour = crosses ? (s / 2) * (s / 2 + 2) : 0;                     // mm² enclosed going round the slot end
    const reroute = v.mode === RP_CASES[1] && s > 0 ? (s / 2 + 2) * v.h * 2 : 0;
    const A = v.len * v.h + detour + reroute;                                   // mm²
    const E = (fA) => 1.316e-14 * v.f * v.f * (fA * 1e-6) * (v.I / 1000) / 3 * 1e6; // µV/m at 3 m
    const e = E(A), e0 = E(v.len * v.h), lim = FCC_B3(v.f);
    const dbu = (x) => 20 * Math.log10(x);
    const Lloop = MU_LOOP(A, v.h);
    // drawing
    const W = 520, H = 230, bx = 30, by = 20, bw = 460, bh = 190, ty = by + bh / 2, sc = bw / 100;
    const tx0 = bx + (bw - v.len * sc * 1.0) / 2, tx1 = tx0 + v.len * sc;
    const sx = (tx0 + tx1) / 2, sh = s * sc;
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="tool-svg" role="img" aria-label="Signal and return current">`;
    svg += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#4a7bd0" opacity="0.35"/><text x="${bx + 8}" y="${by + 16}" class="ts">GND plane (bottom layer)</text>`;
    if (s > 0) svg += `<rect x="${sx - 4}" y="${ty - sh / 2}" width="8" height="${sh}" fill="var(--bg)" stroke="#94a3b8" stroke-width="0.8"/><text x="${sx + 8}" y="${ty - sh / 2 - 4}" class="ts">slot ${s} mm</text>`;
    const retY = ty + 3;
    let ret;
    if (crosses) ret = `M ${tx1} ${retY} L ${sx + 10} ${retY} L ${sx + 10} ${ty + sh / 2 + 8} L ${sx - 10} ${ty + sh / 2 + 8} L ${sx - 10} ${retY} L ${tx0} ${retY}`;
    else ret = `M ${tx1} ${retY} L ${tx0} ${retY}`;
    let sig = `M ${tx0} ${ty} L ${tx1} ${ty}`;
    if (v.mode === RP_CASES[1] && s > 0) { const yb = ty + sh / 2 + 12; sig = `M ${tx0} ${ty} L ${sx - 16} ${ty} L ${sx - 16} ${yb} L ${sx + 16} ${yb} L ${sx + 16} ${ty} L ${tx1} ${ty}`; ret = `M ${tx1} ${retY} L ${sx + 16} ${retY} L ${sx + 16} ${yb + 3} L ${sx - 16} ${yb + 3} L ${sx - 16} ${retY} L ${tx0} ${retY}`; }
    if (crosses) svg += `<path d="M ${sx} ${ty} L ${sx + 10} ${ty} L ${sx + 10} ${ty + sh / 2 + 8} L ${sx - 10} ${ty + sh / 2 + 8} L ${sx - 10} ${ty} Z" fill="#f59e0b" opacity="0.35"/>`;
    if (v.mode === RP_CASES[2] && s > 0) svg += `<rect x="${sx - 7}" y="${ty + 6}" width="14" height="7" fill="#e5b73b" stroke="#111" stroke-width="0.5"/><text x="${sx}" y="${ty + 26}" text-anchor="middle" class="ts">stitch cap</text>`;
    svg += `<path d="${sig}" fill="none" stroke="#d9534f" stroke-width="3"/><path d="${ret}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5 4"/>`;
    svg += `<circle cx="${tx0}" cy="${ty}" r="5" fill="#e5b73b"/><circle cx="${tx1}" cy="${ty}" r="5" fill="#e5b73b"/><text x="${tx0}" y="${ty - 10}" text-anchor="middle" class="ts">driver</text><text x="${tx1}" y="${ty - 10}" text-anchor="middle" class="ts">load</text>`;
    svg += `<text x="${bx + bw - 8}" y="${by + bh - 8}" text-anchor="end" class="ts"><tspan fill="#d9534f">━ signal</tspan>  <tspan fill="#38bdf8">┅ return current</tspan>  <tspan fill="#f59e0b">■ extra loop</tspan></text></svg>`;
    return {
      main: ['Radiated field at 3 m', `${dbu(e).toFixed(1)} dBµV/m`],
      rows: [['Loop area', `${A.toFixed(1)} mm²  (${(A / (v.len * v.h)).toFixed(1)}× the ideal)`], ['Loop inductance (approx.)', fmt(Lloop * 1e-9, 'H')], ['Same trace with an unbroken plane', `${dbu(e0).toFixed(1)} dBµV/m`], [`FCC Class B limit at ${fmt(v.f, 'Hz')}`, `${dbu(lim).toFixed(1)} dBµV/m`], ['Margin', `${(dbu(lim) - dbu(e)).toFixed(1)} dB`]],
      svg,
      warns: [crosses ? 'Current returns directly under its signal trace at high frequency. A slot forces it the long way round, the loop grows, and the loop is the antenna. Move the slot, route around it, or (last resort) bridge it with a capacitor.' : null, dbu(e) > dbu(lim) ? 'Over the limit for this one trace — and a real board has many. Fix the return path before adding shielding.' : null].filter(Boolean),
      note: 'Small-loop emission E ≈ 1.316×10⁻¹⁴·f²·A·I / r (V/m, SI units) — differential-mode only; cables usually radiate more (common mode).',
    };
  },
};
function MU_LOOP(Amm2, h) { const lenEq = Amm2 / Math.max(h, 0.1); return 0.2 * lenEq * Math.log(2 * Math.PI * h / 0.25 + 1) ; }

// ---------------------------------------------------------------- decoupling loop (interactive)
const PKG_ESL = { '0201': 0.3, '0402': 0.4, '0603': 0.6, '0805': 0.8 };
export const loopInductanceCalc = {
  id: 'loopinductance', name: 'Decoupling loop', group: 'pcb', inputs: [
    { k: 'd', label: 'Capacitor distance from the power pin (mm)', unit: '', range: [0.5, 30], step: 0.5, def: 2 },
    { k: 'pkg', label: 'Capacitor package', options: Object.keys(PKG_ESL), def: '0402' },
    { k: 'C', label: 'Capacitance', unit: 'F', range: [1e-9, 22e-6], log: true, def: 100e-9 },
    { k: 'vias', label: 'GND vias at the capacitor', options: ['1 via', '2 vias', 'Direct to a GND pour (no via, same layer)'], def: '1 via' },
    { k: 'h', label: 'Height to the GND plane (mm; 1.5 = 2-layer, 0.2 = 4-layer)', unit: '', range: [0.1, 1.6], step: 0.05, def: 1.5 },
    { k: 'w', label: 'Power trace width (mm)', unit: '', range: [0.15, 1.5], step: 0.05, def: 0.3 },
    { k: 'zt', label: 'Target impedance (Ω)', unit: '', range: [0.01, 5], log: true, def: 0.5 },
  ],
  compute: (v) => {
    const ms = microstrip(v.w, v.h, 4.5);
    const Lp = ms.z0 * Math.sqrt(ms.eeff) / C0 * 1e6;                 // nH/mm
    const vi = viaCalc(0.3, 1.6).L * (v.h / 1.5);
    const nv = v.vias.startsWith('2') ? 2 : v.vias.startsWith('1') ? 1 : 0;
    const Lvia = nv ? (vi / nv) * 1.15 + vi : 0.3;                   // cap via(s) + chip GND via
    const L = (Lp * v.d + Lvia + PKG_ESL[v.pkg]) * 1e-9;
    const esr = 0.03;
    const Z = (f) => { const w = 2 * Math.PI * f; const x = w * L - 1 / (w * v.C); return Math.sqrt(esr * esr + x * x); };
    const fs = [], y1 = [], y2 = [];
    const Lnear = (Lp * 1 + Lvia + PKG_ESL[v.pkg]) * 1e-9;
    const Zn = (f) => { const w = 2 * Math.PI * f; const x = w * Lnear - 1 / (w * v.C); return Math.sqrt(esr * esr + x * x); };
    for (let i = 0; i < 140; i++) { const f = 1e5 * Math.pow(1e4, i / 139); fs.push(f); y1.push(20 * Math.log10(Z(f))); }
    const srf = 1 / (2 * Math.PI * Math.sqrt(L * v.C));
    let fmax = null; for (let i = fs.length - 1; i >= 0; i--) if (Z(fs[i]) <= v.zt) { fmax = fs[i]; break; }
    // drawing
    const W = 520, H = 175, pin = 112, py = 58, gy = 132, cxp = pin + 26 + Math.min(v.d, 30) * 12;
    let svg = `<svg viewBox="0 0 ${W} ${H}" class="tool-svg" role="img" aria-label="Decoupling capacitor loop">`;
    svg += `<rect x="8" y="${gy}" width="504" height="34" rx="4" fill="#4a7bd0" opacity="0.35"/><text x="16" y="${gy + 22}" class="ts">GND plane ${v.h} mm below</text>`;
    svg += `<polygon points="${pin},${py} ${cxp},${py} ${cxp},${gy} ${pin - 8},${gy}" fill="#f59e0b" opacity="${Math.min(0.55, 0.15 + v.d / 40)}"/>`;
    svg += `<rect x="20" y="18" width="84" height="84" rx="5" fill="#1f2937"/><text x="62" y="64" text-anchor="middle" style="fill:#fff" class="ts">IC</text><rect x="104" y="${py - 6}" width="${pin - 104 + 2}" height="12" fill="#e5b73b"/><text x="108" y="${py - 12}" class="ts">VDD</text>`;
    svg += `<rect x="${pin - 12}" y="${py + 20}" width="5" height="${gy - py - 20}" fill="#cbd5e1"/><text x="${pin - 16}" y="${gy - 4}" text-anchor="end" class="ts">GND via</text>`;
    svg += `<path d="M ${pin} ${py} L ${cxp - 12} ${py}" stroke="#d9534f" stroke-width="${Math.max(2, v.w * 8)}"/>`;
    svg += `<rect x="${cxp - 12}" y="${py - 9}" width="24" height="18" rx="2" fill="#a16207" stroke="#e5b73b"/><text x="${cxp}" y="${py - 14}" text-anchor="middle" class="ts">${v.pkg}</text>`;
    for (let i = 0; i < nv; i++) svg += `<rect x="${cxp + 4 + i * 8}" y="${py + 9}" width="5" height="${gy - py - 9}" fill="#cbd5e1"/>`;
    svg += `<text x="${Math.max(pin + 40, (pin + cxp) / 2)}" y="${(py + gy) / 2 + 6}" text-anchor="middle" class="ts">loop ${(L * 1e9).toFixed(2)} nH · ${v.d} mm</text></svg>`;
    return {
      main: ['Loop inductance', `${(L * 1e9).toFixed(2)} nH`],
      rows: [['Trace part', `${(Lp * v.d).toFixed(2)} nH (${Lp.toFixed(2)} nH/mm)`], ['Vias', `${Lvia.toFixed(2)} nH`], ['Capacitor ESL', `${PKG_ESL[v.pkg]} nH`], ['|Z| at 100 MHz', `${Z(100e6).toFixed(2)} Ω  (at 1 mm: ${Zn(100e6).toFixed(2)} Ω)`], ['Self-resonance', fmt(srf, 'Hz')], [`Below ${v.zt} Ω up to`, fmax ? fmt(fmax, 'Hz') : 'never']],
      svg,
      freqPlot: { f: fs, y1, y2, noPhase: true, yUnit: 'dBΩ', y1Label: '|Z| of the cap + loop', hlines: [{ y: 20 * Math.log10(v.zt), label: `target ${v.zt} Ω` }], markers: [srf] },
      warns: [v.d > 3 ? `At ${v.d} mm the trace adds ${(Lp * v.d).toFixed(1)} nH — more than the capacitor itself. Move it to the pin (≤ 2 mm) and put its GND via right at its pad.` : null, v.h > 1 ? 'On a 2-layer board the plane is far below, so every mm of trace costs more inductance. A 4-layer board (h ≈ 0.2 mm) roughly halves it.' : null].filter(Boolean),
      note: 'Above self-resonance a capacitor is just an inductor: the loop (trace + vias + ESL) sets how well it decouples, not the µF.',
    };
  },
};

// ---------------------------------------------------------------- antenna sandbox (custom, draggable)
const SB = {
  board: { w: 46, h: 50 },
  ant: 'ESP32-S3-WROOM-1 module (PCB antenna)',
  pour: 'GND pour everywhere except the keep-out',
  enc: 'Plastic case',
  items: { mod: { x: 14, y: 6, w: 18, h: 25.5 }, bat: { x: 7, y: 30, w: 32, h: 18, label: 'Li-Po cell' }, usb: { x: 18.5, y: 46.5, w: 9, h: 3.5, label: 'USB-C shell' }, screw: { x: 4, y: 4, r: 1.6, label: 'M3 screw' } },
};
const ANTS = {
  'ESP32-S3-WROOM-1 module (PCB antenna)': { w: 18, h: 25.5, ant: 6.6, base: 0, keep: 15, label: 'module' },
  'Ceramic chip antenna (2.4 GHz)': { w: 6, h: 3, ant: 3, base: -1, keep: 4, label: 'chip antenna' },
  'Printed inverted-F (PIFA trace)': { w: 14, h: 7, ant: 7, base: -1, keep: 5, label: 'trace antenna' },
};
const POURS = ['GND pour everywhere except the keep-out', 'GND pour under the antenna too', 'No ground pour'];
const ENCS = ['No case', 'Plastic case', 'Plastic case, held in a hand', 'Metal case'];
function sandboxEval() {
  const A = ANTS[SB.ant], m = SB.items.mod, B = SB.board;
  m.w = A.w; m.h = A.h;
  const ar = { x: m.x, y: m.y, w: m.w, h: A.ant };                // antenna end at the module's top
  const edgeTop = ar.y, edgeL = ar.x, edgeR = B.w - (ar.x + ar.w);
  const toEdge = Math.max(0, edgeTop);
  const overhang = ar.y < 0;
  const ko = { x: ar.x - A.keep, y: ar.y - A.keep, w: ar.w + 2 * A.keep, h: ar.h + A.keep };
  const issues = [], gains = [];
  let loss = 0;
  // edge
  const eLoss = Math.min(8, toEdge * 0.9);
  if (toEdge > 0.5) issues.push([`Antenna ${toEdge.toFixed(1)} mm in from the board edge`, eLoss]);
  else gains.push(overhang ? 'Antenna overhangs the board edge — ideal' : 'Antenna at the board edge ✓');
  const side = Math.min(edgeL, edgeR);
  if (side > 6 && toEdge < 1) issues.push(['Antenna centred on the edge: copper either side couples to it (a corner is better)', 1]);
  else if (toEdge < 1) gains.push('At a corner — least copper around it ✓');
  // ground under antenna
  if (SB.pour === POURS[1]) issues.push(['Ground pour under the antenna detunes and shorts the field', 10]);
  if (SB.pour === POURS[2]) issues.push(['No ground plane: the antenna has no counterpoise (and the radio’s RF return is poor)', 6]);
  // metal objects
  const gap = (r) => { const dx = Math.max(ar.x - (r.x + r.w), r.x - (ar.x + ar.w), 0), dy = Math.max(ar.y - (r.y + r.h), r.y - (ar.y + ar.h), 0); return Math.hypot(dx, dy); };
  for (const [k, max] of [['bat', 10], ['usb', 3], ['screw', 2]]) {
    const it = SB.items[k], r = it.r ? { x: it.x - it.r, y: it.y - it.r, w: 2 * it.r, h: 2 * it.r } : it;
    const g = gap(r);
    if (g < A.keep) { const l = max * (1 - g / A.keep); issues.push([`${it.label} ${g.toFixed(1)} mm from the antenna (keep ≥ ${A.keep} mm)`, l]); }
    else gains.push(`${it.label} clear of the antenna ✓`);
  }
  // module body inside board
  if (m.x < 0 || m.x + m.w > B.w || m.y + m.h > B.h) issues.push(['Module body hangs off the board', 0]);
  const encLoss = { 'No case': 0, 'Plastic case': 0.5, 'Plastic case, held in a hand': 6, 'Metal case': 25 }[SB.enc];
  if (encLoss) issues.push([SB.enc, encLoss]);
  loss = issues.reduce((s, i) => s + i[1], 0) - A.base;
  const eff = 0.75 * Math.pow(10, -loss / 10);
  const range = 30 * Math.pow(10, -(loss) / 25);
  return { loss, eff, range, issues, gains, ar, ko };
}
function sandboxSvg(r) {
  const B = SB.board, k = 9, pad = 30, W = B.w * k + 2 * pad, H = B.h * k + 2 * pad;
  const X = (x) => pad + x * k, Y = (y) => pad + y * k;
  const A = ANTS[SB.ant], m = SB.items.mod;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="tool-svg sb-svg" role="img" aria-label="Antenna placement sandbox">`;
  s += `<rect x="${X(0)}" y="${Y(0)}" width="${B.w * k}" height="${B.h * k}" rx="6" fill="#0f5132" stroke="#e2e8f0"/>`;
  if (SB.pour !== POURS[2]) {
    s += `<rect x="${X(0) + 3}" y="${Y(0) + 3}" width="${B.w * k - 6}" height="${B.h * k - 6}" rx="4" fill="#4a7bd0" opacity="0.35"/>`;
    if (SB.pour === POURS[0]) { const ko = r.ko; const x0 = Math.max(0, ko.x), y0 = Math.max(0, ko.y), x1 = Math.min(B.w, ko.x + ko.w), y1 = Math.min(B.h, ko.y + ko.h); if (x1 > x0 && y1 > y0) s += `<rect x="${X(x0)}" y="${Y(y0)}" width="${(x1 - x0) * k}" height="${(y1 - y0) * k}" fill="#0f5132"/>`; }
  }
  s += `<rect x="${X(r.ko.x)}" y="${Y(r.ko.y)}" width="${r.ko.w * k}" height="${r.ko.h * k}" fill="none" stroke="#ff4d6d" stroke-dasharray="5 4"/><text x="${X(r.ko.x) + 4}" y="${Y(r.ko.y) + 12}" class="ts" style="fill:#ff4d6d">keep-out</text>`;
  const it = SB.items;
  s += `<g data-sb="bat" class="sb-item"><rect x="${X(it.bat.x)}" y="${Y(it.bat.y)}" width="${it.bat.w * k}" height="${it.bat.h * k}" rx="5" fill="#94a3b8" stroke="#e2e8f0"/><text x="${X(it.bat.x + it.bat.w / 2)}" y="${Y(it.bat.y + it.bat.h / 2)}" text-anchor="middle" class="ts" style="fill:#111">Li-Po cell (metal)</text></g>`;
  s += `<g data-sb="usb" class="sb-item"><rect x="${X(it.usb.x)}" y="${Y(it.usb.y)}" width="${it.usb.w * k}" height="${it.usb.h * k}" rx="3" fill="#cbd5e1" stroke="#64748b"/><text x="${X(it.usb.x + it.usb.w / 2)}" y="${Y(it.usb.y) - 3}" text-anchor="middle" class="ts">USB-C</text></g>`;
  s += `<g data-sb="screw" class="sb-item"><circle cx="${X(it.screw.x)}" cy="${Y(it.screw.y)}" r="${it.screw.r * k}" fill="#cbd5e1" stroke="#475569"/><circle cx="${X(it.screw.x)}" cy="${Y(it.screw.y)}" r="${it.screw.r * k * 0.45}" fill="#475569"/></g>`;
  s += `<g data-sb="mod" class="sb-item"><rect x="${X(m.x)}" y="${Y(m.y)}" width="${m.w * k}" height="${m.h * k}" rx="3" fill="#1f2937" stroke="#e5e7eb"/><rect x="${X(m.x)}" y="${Y(m.y)}" width="${m.w * k}" height="${A.ant * k}" fill="#0f766e" opacity="0.9"/>`;
  const zig = []; for (let i = 0; i <= 8; i++) zig.push(`${X(m.x + 1 + i * (m.w - 2) / 8)},${Y(m.y + (i % 2 ? A.ant * 0.25 : A.ant * 0.7))}`);
  s += `<polyline points="${zig.join(' ')}" fill="none" stroke="#e5b73b" stroke-width="2"/><text x="${X(m.x + m.w / 2)}" y="${Y(m.y + A.ant + (m.h - A.ant) / 2)}" text-anchor="middle" style="fill:#fff" class="ts">${esc(A.label)}</text></g>`;
  s += `<text x="${pad}" y="${H - 8}" class="ts">Drag the antenna, cell, USB connector and screw. Board ${B.w} × ${B.h} mm.</text>`;
  return s + '</svg>';
}
function sandboxResults(r) {
  const sel = (k, opts, val) => `<select class="inp" data-sbk="${k}" style="width:auto;flex:1">${opts.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  return `<div class="big">${r.loss > 0.05 ? '−' + r.loss.toFixed(1) + ' dB' : '0 dB'} <span style="font-size:15px;color:var(--muted)">vs an ideal placement</span></div>
    <dl class="kv"><dt>Estimated radiated efficiency</dt><dd>${Math.round(r.eff * 100)} %</dd><dt>Estimated BLE range (0 dBm, indoor)</dt><dd>${r.range.toFixed(0)} m  (ideal ≈ 30 m)</dd></dl>
    <ul class="cw">${r.issues.map(([t, l]) => `<li>${esc(t)}${l > 0.05 ? ` — <b>−${l.toFixed(1)} dB</b>` : ''}</li>`).join('')}</ul>
    ${r.gains.length ? `<div class="hint">${r.gains.map(esc).join(' · ')}</div>` : ''}`;
}
export const antennaSandboxCalc = {
  id: 'antennasandbox', name: 'Antenna sandbox', group: 'pcb', inputs: [],
  custom: {
    render() {
      const r = sandboxEval();
      const sel = (k, opts, val) => `<div class="ctl"><div class="top"><label>${k === 'ant' ? 'Antenna' : k === 'pour' ? 'Ground pour' : 'Enclosure'}</label><select class="inp" data-sbk="${k}" style="width:auto;flex:1">${opts.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div></div>`;
      return `<div class="calc-theory"><span class="lnk" data-ref="rf-antenna-placement">📖 Antenna placement theory</span></div>${sel('ant', Object.keys(ANTS), SB.ant)}${sel('pour', POURS, SB.pour)}${sel('enc', ENCS, SB.enc)}
        <div class="sb-wrap">${sandboxSvg(r)}</div><div class="res sb-res">${sandboxResults(r)}</div>
        <div class="actions"><button class="btn small" data-sbreset>Reset</button><button class="btn small" data-sbbest>Show a good placement</button></div>
        <div class="hint" style="font-size:12.5px">A teaching model: losses are typical values from module vendor guides (Espressif, Nordic, Johanson), added in dB. Real results depend on the exact antenna — always check range with the case closed.</div>`;
    },
    bind(el, app, rerender) {
      el.querySelectorAll('[data-sbk]').forEach((s) => s.addEventListener('change', () => { SB[s.dataset.sbk] = s.value; rerender(); }));
      el.querySelector('[data-sbreset]').onclick = () => { Object.assign(SB.items.mod, { x: 14, y: 6 }); Object.assign(SB.items.bat, { x: 7, y: 30, w: 32, h: 18 }); Object.assign(SB.items.usb, { x: 18.5, y: 46.5 }); Object.assign(SB.items.screw, { x: 4, y: 4 }); SB.pour = POURS[0]; rerender(); };
      el.querySelector('[data-sbbest]').onclick = () => { const A = ANTS[SB.ant]; Object.assign(SB.items.mod, { x: SB.board.w - A.w, y: 0 }); Object.assign(SB.items.bat, { x: 3, y: 30, w: 32, h: 18 }); Object.assign(SB.items.usb, { x: 6, y: 46.5 }); Object.assign(SB.items.screw, { x: 4, y: 46 }); SB.pour = POURS[0]; rerender(); };
      const wrap = el.querySelector('.sb-wrap');
      const redraw = () => { const r = sandboxEval(); wrap.innerHTML = sandboxSvg(r); el.querySelector('.sb-res').innerHTML = sandboxResults(r); attach(); };
      let drag = null;
      const attach = () => {
        const svg = wrap.querySelector('svg');
        const toW = (e) => { const b = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal; return [((e.clientX - b.left) / b.width * vb.width - 30) / 9, ((e.clientY - b.top) / b.height * vb.height - 30) / 9]; };
        svg.querySelectorAll('[data-sb]').forEach((g) => g.addEventListener('pointerdown', (e) => {
          e.preventDefault(); const it = SB.items[g.dataset.sb]; const w = toW(e);
          drag = { k: g.dataset.sb, dx: it.x - w[0], dy: it.y - w[1], id: e.pointerId };
          wrap.setPointerCapture?.(e.pointerId);
        }));
        svg.onpointermove = (e) => {
          if (!drag) return; const it = SB.items[drag.k], w = toW(e);
          it.x = Math.round(Math.max(-8, Math.min(SB.board.w + 2, w[0] + drag.dx)) * 2) / 2; it.y = Math.round(Math.max(-8, Math.min(SB.board.h + 2, w[1] + drag.dy)) * 2) / 2;
          cancelAnimationFrame(redraw._r); redraw._r = requestAnimationFrame(redraw);
        };
      };
      wrap.addEventListener('pointerup', () => { drag = null; });
      wrap.addEventListener('pointercancel', () => { drag = null; });
      wrap.addEventListener('pointermove', (e) => { if (drag) wrap.querySelector('svg').onpointermove(e); });
      attach();
    },
  },
};

export const PCB_CALCS = [stackupCalc, traceWidthCalc, impedanceCalc, viaCalcDef, crosstalkCalc, wavelengthCalc, matchingCalc, shieldingCalc, crystalCalc, returnPathCalc, loopInductanceCalc, antennaSandboxCalc];
export const PCB_THEORY = { stackup: 'pcb-anatomy-stackup', tracewidth: 'pcb-trace-width-current', impedance: 'pcb-controlled-impedance', via: 'pcb-vias', crosstalk: 'pcb-crosstalk', wavelength: 'rf-antenna-basics', matching: 'rf-matching-networks', shielding: 'pcb-shielding', crystal: 'pcb-clocks-crystals', returnpath: 'pcb-ground-planes-return-paths', loopinductance: 'pcb-decoupling-layout', antennasandbox: 'rf-antenna-placement' };
