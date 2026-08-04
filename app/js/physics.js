// Unit conversions and formatting for atomic spectroscopy.
//
// Everything in the data files is stored as a *vacuum* wavelength in angstroms
// and an energy in cm^-1 above the ground term.  This module is the single
// place where those get turned into something a reader sees.

export const CM_PER_EV = 8065.543937;      // CODATA 2018
export const RYDBERG_CM = 109737.31568160; // infinite-mass Rydberg

// ---------------------------------------------------------------- wavelengths

/** Morton (2000) refractive index of standard air. */
export function vacToAir(wlVac) {
  if (!(wlVac > 0)) return wlVac;
  const s = 1e4 / wlVac;
  const n = 1 + 8.34254e-5
    + 2.406147e-2 / (130 - s * s)
    + 1.5998e-4 / (38.9 - s * s);
  return wlVac / n;
}

/** Inverse of the above, by fixed-point iteration. */
export function airToVac(wlAir) {
  if (!(wlAir > 0)) return wlAir;
  let wl = wlAir * 1.000277;
  for (let i = 0; i < 4; i++) wl = wlAir * (wl / vacToAir(wl));
  return wl;
}

// The convention Moore & Merrill and NIST ASD both use: vacuum in the
// ultraviolet, air through the optical, vacuum again beyond 2 um, because that
// is the medium each region is actually measured in.
export const AIR_LOW = 2000;
export const AIR_HIGH = 20000;

export const MEDIA = {
  standard: {
    label: 'Standard',
    note: 'vacuum below 2000 Å, air to 2 µm, vacuum beyond',
  },
  air: { label: 'Air', note: 'air throughout' },
  vacuum: { label: 'Vacuum', note: 'vacuum throughout' },
};

/** Convert a stored vacuum wavelength into the requested display medium. */
export function displayWavelength(wlVac, medium) {
  if (medium === 'vacuum') return { wl: wlVac, medium: 'vac' };
  if (medium === 'air') return { wl: vacToAir(wlVac), medium: 'air' };
  const air = vacToAir(wlVac);
  return air >= AIR_LOW && air < AIR_HIGH
    ? { wl: air, medium: 'air' }
    : { wl: wlVac, medium: 'vac' };
}

// --------------------------------------------------------------- energy units

export const cmToEv = (cm) => cm / CM_PER_EV;
export const evToCm = (ev) => ev * CM_PER_EV;

/** Photon energy of a vacuum wavelength, in eV. */
export const wlToEv = (wlVac) => 1e8 / wlVac / CM_PER_EV;

// ----------------------------------------------------------- spectral regions

export const BANDS = [
  // The Lyman edge to the near-infrared cut-off: everything a ground-based or
  // space ultraviolet-optical-infrared instrument can actually see.
  { id: 'uvoir', label: 'UV–OIR', min: 912, max: 25000 },
  { id: 'all', label: 'All', min: 0, max: Infinity },
  { id: 'euv', label: 'X-ray / EUV', min: 0, max: 912 },
  { id: 'fuv', label: 'Far UV', min: 912, max: 2000 },
  { id: 'nuv', label: 'Near UV', min: 2000, max: 3200 },
  { id: 'opt', label: 'Optical', min: 3200, max: 7000 },
  { id: 'nir', label: 'Near IR', min: 7000, max: 25000 },
  { id: 'ir', label: 'Infrared', min: 25000, max: Infinity },
];

/** Which band a vacuum wavelength falls in — used for the readout only. */
export function bandOf(wlVac) {
  for (const b of BANDS) {
    if (b.id !== 'all' && b.id !== 'uvoir'
        && wlVac >= b.min && wlVac < b.max) return b.label;
  }
  return '';
}

// ------------------------------------------------------------------ formatting

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³',
  4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

export const superscript = (s) =>
  String(s).split('').map((c) => SUP[c] ?? c).join('');

/** 4.08e+07 -> "4.08 × 10⁷" */
export function sci(x, digits = 3) {
  if (x == null || !isFinite(x)) return '—';
  if (x === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(x)));
  if (exp >= -2 && exp < 4) {
    const v = Math.abs(x);
    return v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : v >= 1 ? 2 : 3);
  }
  const mant = x / 10 ** exp;
  return `${mant.toFixed(digits - 1)} × 10${superscript(exp)}`;
}

/** Wavelengths get more decimals in the UV, where they are known better. */
export function fmtWl(wl) {
  if (wl == null || !isFinite(wl)) return '—';
  if (wl < 1000) return wl.toFixed(3);
  if (wl < 10000) return wl.toFixed(2);
  return wl.toFixed(1);
}

/** Short form for crowded in-diagram labels: 1215.7, 5876, 1.083 µm. */
export function fmtWlShort(wl) {
  if (wl == null || !isFinite(wl)) return '';
  if (wl >= 1e5) return `${(wl / 1e4).toFixed(1)} µm`;
  if (wl >= 2e4) return `${(wl / 1e4).toFixed(3)} µm`;
  if (wl >= 1e4) return String(Math.round(wl));
  if (wl >= 1e3) return wl.toFixed(wl < 2000 ? 1 : 0);
  return wl.toFixed(1);
}

/**
 * Axis tick label for an energy in eV: 0, 0.05, 0.5, 2, 12.5, 20.
 * Keeps whatever decimals the value actually carries, so neighbouring ticks
 * never collapse onto the same printed label.
 */
export function fmtEvTick(ev) {
  if (!isFinite(ev)) return '';
  if (ev === 0) return '0';
  if (Number.isInteger(ev)) return String(ev);
  const a = Math.abs(ev);
  if (a < 0.001) return ev.toExponential(0);
  return String(parseFloat(ev.toFixed(a < 1 ? 3 : 2)));
}

/** Radiative lifetime, in whichever unit keeps it readable. */
export function fmtLifetime(tau) {
  if (tau == null || !isFinite(tau) || tau <= 0) return '—';
  if (tau >= 1) return `${sci(tau, 3)} s`;
  if (tau >= 1e-3) return `${sci(tau * 1e3, 3)} ms`;
  if (tau >= 1e-6) return `${sci(tau * 1e6, 3)} µs`;
  return `${sci(tau * 1e9, 3)} ns`;
}

/** Threshold nebular work uses to call a level metastable. */
export const META_TAU = 1e-2;

export function fmtEnergy(cm, unit) {
  if (cm == null) return '—';
  if (unit === 'eV') return `${cmToEv(cm).toFixed(4)} eV`;
  return `${cm.toLocaleString('en-US', { maximumFractionDigits: 2 })} cm⁻¹`;
}

// ---------------------------------------------------------- term spectroscopy

/**
 * Split a term for typesetting: '3P*' -> multiplicity 3, letter P, odd parity.
 * The seniority prefix Fe-peak spectra carry ('a 6D', 'z 6F*') is kept apart so
 * it can be set at text size while the multiplicity rides as a superscript.
 */
export function termParts(term) {
  const m = /^([a-z])?\s*(\d+)\s*([A-Z])(\*?)/.exec(term || '');
  if (!m) return { pre: term || '', mult: '', letter: '', odd: false };
  return { pre: m[1] || '', mult: m[2], letter: m[3], odd: !!m[4] };
}

/** Plain-text term symbol, e.g. '³P°' or 'a ⁶D'. */
export function termText(term) {
  const p = termParts(term);
  if (!p.letter) return term || '';
  return `${p.pre ? p.pre + ' ' : ''}${superscript(p.mult)}${p.letter}${p.odd ? '°' : ''}`;
}

/** How a whole level reads in a caption: '2p ³P°'. */
export function levelText(t) {
  return `${prettyConfig(t.label)} ${termText(t.term)}`;
}

/** '2p2' -> '2p²', '1s2' -> '1s²' */
export function prettyConfig(label) {
  return String(label || '').replace(/(\d+)$/, (d) => superscript(d));
}

// -------------------------------------------------------------- line strength

export const KINDS = {
  allowed: { label: 'Allowed', rule: 'electric dipole, ΔS = 0' },
  intercombination: { label: 'Intercombination', rule: 'electric dipole, ΔS ≠ 0' },
  forbidden: { label: 'Forbidden', rule: 'magnetic dipole or electric quadrupole' },
};

/** log₁₀(gf), the quantity absorption-line work is quoted in. */
export const logGf = (gf) => (gf > 0 ? Math.log10(gf) : -Infinity);
