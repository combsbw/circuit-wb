// PCB / RF formulas shared by the PCB designer (DRC) and the PCB/RF tools. Units: mm, Hz, Ω, A unless noted.
export const C0 = 299792458;
export const MU0 = 4e-7 * Math.PI;
export const RHO_CU = 1.72e-8;
export const OZ_MM = 0.035;             // 1 oz copper ≈ 35 µm

/** Ratio K(k)/K(k') (elliptic integrals) — Hilberg's approximation, error < 1e-5. */
export function kRatio(k) {
  const kp = Math.sqrt(1 - k * k);
  if (k <= 0.7071) return Math.PI / Math.log((2 * (1 + Math.sqrt(kp))) / (1 - Math.sqrt(kp)));
  return Math.log((2 * (1 + Math.sqrt(k))) / (1 - Math.sqrt(k))) / Math.PI;
}

/** Microstrip (Hammerstad–Jensen with a thickness correction). w, h, t in mm. */
export function microstrip(w, h, er, t = OZ_MM) {
  const we = w + (t / Math.PI) * (1 + Math.log((2 * h) / Math.max(t, 1e-6)));
  const u = we / h;
  let eeff = (er + 1) / 2 + ((er - 1) / 2) * Math.pow(1 + 12 / u, -0.5);
  if (u < 1) eeff += ((er - 1) / 2) * 0.04 * (1 - u) ** 2;
  const z = u <= 1 ? (60 / Math.sqrt(eeff)) * Math.log(8 / u + u / 4) : (120 * Math.PI) / (Math.sqrt(eeff) * (u + 1.393 + 0.667 * Math.log(u + 1.444)));
  return { z0: z, eeff };
}

/** Coplanar waveguide with a ground plane underneath (CPWG). w trace, g gap to side ground, h to the plane. */
export function cpwg(w, g, h, er) {
  const a = w / 2, b = w / 2 + g;
  const k = a / b;
  const k3 = Math.tanh((Math.PI * a) / (2 * h)) / Math.tanh((Math.PI * b) / (2 * h));
  const r1 = kRatio(k), r3 = kRatio(k3);           // K(k)/K(k'), K(k3)/K(k3')
  const eeff = (1 + er * r3 / r1) / (1 + r3 / r1);
  const z0 = (60 * Math.PI) / Math.sqrt(eeff) / (r1 + r3);
  return { z0, eeff };
}

/** Symmetric stripline between two planes separated by b (mm). */
export function stripline(w, b, er, t = OZ_MM) {
  const z0 = (60 / Math.sqrt(er)) * Math.log((4 * b) / (0.67 * Math.PI * (0.8 * w + t)));
  return { z0, eeff: er };
}

/** Edge-coupled differential microstrip (common approximation). s = gap between the pair. */
export function diffMicrostrip(w, s, h, er, t = OZ_MM) {
  const m = microstrip(w, h, er, t);
  return { zdiff: 2 * m.z0 * (1 - 0.48 * Math.exp((-0.96 * s) / h)), z0: m.z0, eeff: m.eeff };
}

/** Width that gives a target impedance (bisection on a monotonic function of width). */
export function widthFor(target, fn, lo = 0.05, hi = 10) {
  for (let i = 0; i < 60; i++) { const mid = Math.sqrt(lo * hi); if (fn(mid) > target) lo = mid; else hi = mid; }
  return Math.sqrt(lo * hi);
}

/** IPC-2221: current for a cross-section, and width for a current. ΔT in °C, copper thickness in mm. */
export function ipcCurrent(widthMm, thickMm, dT, internal = false) {
  const areaMil2 = (widthMm / 0.0254) * (thickMm / 0.0254);
  return (internal ? 0.024 : 0.048) * Math.pow(dT, 0.44) * Math.pow(areaMil2, 0.725);
}
export function ipcWidth(amps, thickMm, dT, internal = false) {
  const areaMil2 = Math.pow(amps / ((internal ? 0.024 : 0.048) * Math.pow(dT, 0.44)), 1 / 0.725);
  return (areaMil2 / (thickMm / 0.0254)) * 0.0254;
}
export const traceResistance = (lenMm, widthMm, thickMm) => (RHO_CU * (lenMm / 1000)) / ((widthMm / 1000) * (thickMm / 1000));

/** Via: inductance (nH), resistance (Ω) and current (A, as an IPC external conductor on the barrel). */
export function via(drill, hBoard, plating = 0.025) {
  const L = 0.2 * hBoard * (Math.log((4 * hBoard) / drill) + 1);
  const area = Math.PI * (drill + plating) * plating;                     // mm²
  const R = (RHO_CU * (hBoard / 1000)) / (area * 1e-6);
  const I = 0.048 * Math.pow(10, 0.44) * Math.pow(area / (0.0254 * 0.0254), 0.725);
  return { L, R, I };
}

export const wavelength = (f, eeff = 1) => (C0 / f / Math.sqrt(eeff)) * 1000;     // mm
export const skinDepth = (f, rho = RHO_CU, mur = 1) => Math.sqrt(rho / (Math.PI * f * MU0 * mur)) * 1000; // mm

/** Reflection: Γ, return loss (dB), VSWR and mismatch loss for a load against z0. */
export function reflection(zr, zi, z0 = 50) {
  const nr = zr - z0, ni = zi, dr = zr + z0, di = zi;
  const d = dr * dr + di * di;
  const gr = (nr * dr + ni * di) / d, gi = (ni * dr - nr * di) / d;
  const mag = Math.min(0.999999, Math.hypot(gr, gi));
  return { mag, rl: -20 * Math.log10(Math.max(mag, 1e-9)), vswr: (1 + mag) / (1 - mag), ml: -10 * Math.log10(1 - mag * mag) };
}

/** L-section matches from (R + jX) to z0. Returns up to two solutions with series reactance Xs and shunt susceptance B. */
export function lMatch(R, X, z0 = 50) {
  const out = [];
  if (R > z0) {
    // shunt element at the load side, series element toward the source
    const root = Math.sqrt(R / z0) * Math.sqrt(R * R + X * X - z0 * R);
    for (const sgn of [1, -1]) {
      const B = (X + sgn * root) / (R * R + X * X);
      const Xs = 1 / B + (X * z0) / R - z0 / (B * R);
      out.push({ topology: 'shunt at the antenna, series toward the radio', B, Xs });
    }
  } else {
    // series element at the load, shunt element toward the source
    const root = Math.sqrt(R * (z0 - R));
    for (const sgn of [1, -1]) {
      const Xs = sgn * root - X;
      const B = (sgn * Math.sqrt((z0 - R) / R)) / z0;
      out.push({ topology: 'series at the antenna, shunt toward the radio', B, Xs });
    }
  }
  return out;
}
/** Convert a reactance / susceptance at f into a part: inductor (H) or capacitor (F). */
export function partFor(kind, value, f) {
  const w = 2 * Math.PI * f;
  if (kind === 'X') return value >= 0 ? { type: 'L', v: value / w } : { type: 'C', v: -1 / (w * value) };
  return value >= 0 ? { type: 'C', v: value / w } : { type: 'L', v: -1 / (w * value) };   // shunt susceptance
}

/** Crosstalk estimate (fraction) between two traces over a plane: 1 / (1 + (s/h)²). */
export const crosstalk = (s, h) => 1 / (1 + (s / h) ** 2);
