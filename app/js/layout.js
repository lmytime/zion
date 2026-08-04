// Geometry for the two diagram styles Moore & Merrill use.  No DOM here — this
// module turns an ion plus a filter state into pure coordinates, and render.js
// draws them.
//
//   term mode    columns of terms grouped by multiplicity and L, transitions
//                drawn as straight lines between them.  Used for every ion with
//                more than one electron.
//   series mode  the hydrogenic picture: horizontal n-shells crossed by
//                vertical bundles for the Lyman, Balmer, Paschen ... series.

import { displayWavelength, cmToEv, evToCm } from './physics.js';

/**
 * Plate gutters, sized to the canvas.
 *
 * The margins carry the axis numbers, their titles and the n-shell labels, so
 * on a narrow screen they have to give ground or the diagram is squeezed into
 * nothing.  `axis`, `title` and `shell` are the offsets render.js hangs those
 * three things at, kept here so they shrink together with the gutter.
 */
export function marginFor(width) {
  // `minimal` drops the secondary wavenumber axis: energy is the axis that
  // leads the plate, and on a phone there is no room for a second one.
  if (width < 560) {
    return { top: 44, right: 30, bottom: 48, left: 62,
      axis: 20, title: 46, shell: 8, dense: true, minimal: true };
  }
  if (width < 860) {
    return { top: 56, right: 88, bottom: 58, left: 98,
      axis: 28, title: 76, shell: 9, dense: true, minimal: false };
  }
  return { top: 66, right: 122, bottom: 68, left: 134,
    axis: 36, title: 108, shell: 11, dense: false, minimal: false };
}

export const MARGIN = marginFor(1200);

// ---------------------------------------------------------------- energy axis

/**
 * Map energy (cm^-1) to a y pixel.
 *
 * 'linear' is the book's own scale.  'rydberg' warps by the square root of the
 * binding energy, which pulls apart the Rydberg levels that otherwise pile up
 * in the last percent of the plot against the ionization limit.
 */
// Slope of the Rydberg scale above the ionization limit.  The sqrt warp has an
// infinite derivative there and, left alone, maps every energy above the limit
// onto the same point -- the whole continuum band collapses to one line and the
// scale stops being invertible.  Continuing linearly keeps it strictly
// monotonic and gives the limit a little headroom, the way the plates do.
const OVERSHOOT_SLOPE = 1.35;

export function makeScale({ eMin, eMax, eLimit, top, bottom, mode }) {
  const ryd = mode === 'rydberg' && eLimit > 0;

  const warp = (e) => {
    if (!ryd) return e;
    return e <= eLimit
      ? eLimit - Math.sqrt((eLimit - e) * eLimit)
      : eLimit + (e - eLimit) * OVERSHOOT_SLOPE;
  };
  const unwarp = (t) => {
    if (!ryd) return t;
    if (t > eLimit) return eLimit + (t - eLimit) / OVERSHOOT_SLOPE;
    const d = (eLimit - t) / Math.sqrt(eLimit);
    return eLimit - d * d;
  };

  const t0 = warp(eMin);
  const t1 = warp(eMax);
  const span = t1 - t0 || 1;
  const y = (e) => bottom + (warp(e) - t0) / span * (top - bottom);
  const inv = (yy) => unwarp(t0 + (yy - bottom) / (top - bottom) * span);
  return { y, inv, eMin, eMax, eLimit, mode };
}

/**
 * Axis ticks, chosen in electron volts.
 *
 * Energy is the axis the reader thinks in, so the ticks are round numbers of
 * eV and the wavenumber scale opposite them follows.  Two regimes:
 *
 *   linear   a uniform 1-2-5 step, the ordinary way to rule an axis
 *   rydberg  the warp makes a uniform step useless -- it would crowd the whole
 *            top of the plate -- so instead offer the full 1-2-5 ladder from
 *            0.001 eV up, coarsest first, and keep whichever land far enough
 *            apart to be legible.  Near the ground state, where the warp
 *            compresses hardest, that naturally produces the fine 0.01 and 0.1
 *            eV rungs; higher up it thins out to 5, 10, 20.
 *
 * The ground state is always labelled and the axis never runs below it.
 */
const EV_STEPS = [
  500, 200, 100, 50, 20, 10, 5, 2, 1,
  0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001,
];
const MAX_TICKS = 16;

function uniformEvTicks(evMin, evMax, count) {
  const span = evMax - evMin;
  if (!(span > 0)) return [evMin];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const out = [];
  for (let v = Math.ceil(evMin / step) * step; v <= evMax + step * 1e-6; v += step) {
    out.push(Math.round(v / step) * step);
  }
  return out;
}

export function axisTicks(scale, minPx = 26) {
  const evMin = Math.max(0, cmToEv(scale.eMin));
  const evMax = cmToEv(scale.eMax);
  const pack = (ev) => ({ ev, e: evToCm(ev), y: scale.y(evToCm(ev)) });

  const multiples = (step) => {
    const out = [];
    const first = Math.ceil(evMin / step - 1e-9);
    const last = Math.floor(evMax / step + 1e-9);
    if (last - first > MAX_TICKS * 4) return null;   // absurdly fine, give up
    for (let i = first; i <= last; i++) {
      // Snap through the step so 0.1 * 3 reads as 0.3, not 0.30000000000000004.
      out.push(Number((i * step).toFixed(6)));
    }
    return out;
  };

  // One uniform step for the whole axis, chosen as the finest rung of the
  // 1-2-5 ladder whose *tightest* gap on the page still clears minPx.  Both
  // constraints tighten monotonically as the step shrinks, so the first rung
  // that fails ends the search.  Under the Rydberg warp the tightest gap is
  // always down at the ground state, which is what sets the step.
  let chosen = null;
  for (const step of EV_STEPS) {
    const vals = multiples(step);
    if (!vals || vals.length < 2) continue;
    if (vals.length > MAX_TICKS) break;
    const ys = vals.map((v) => scale.y(evToCm(v)));
    let minGap = Infinity;
    for (let i = 1; i < ys.length; i++) {
      minGap = Math.min(minGap, Math.abs(ys[i] - ys[i - 1]));
    }
    if (!(minGap >= minPx)) break;
    chosen = vals;
  }

  const vals = chosen ?? uniformEvTicks(evMin, evMax, 8).filter((v) => v >= 0);
  const seen = new Set();
  return vals
    .filter((v) => v >= 0 && !seen.has(v) && seen.add(v) !== undefined)
    .map(pack);
}

// -------------------------------------------------------------- energy range

/** Full plate: ground state at the foot, ionization limit near the head. */
export function fullRange(ion) {
  return [0, ion.ionizationLimit * 1.015];
}

// Breathing room above and below the outermost level that carries a line.
const AUTO_PAD_EV = 0.1;

/**
 * Pixels held back inside the frame at each end of the energy scale.
 *
 * The window is clamped to the ground state, so whenever anything radiates
 * from it the lowest rule lands exactly on the axis and its label straddles
 * the edge, half of it clipped away.  There is no energy below zero to pad
 * with, so the room is taken in pixels instead: the scale is inset inside the
 * frame, and every level keeps its label clear of both ends.
 */
const SCALE_INSET = 10;

function insetScale(plot, opts) {
  const room = Math.min(SCALE_INSET, (plot.bottom - plot.top) * 0.04);
  return makeScale({ ...opts, top: plot.top + room, bottom: plot.bottom - room });
}

/**
 * The window to open on: bracket the levels that actually carry a drawn
 * transition, rather than the ion's whole term list.
 *
 * Which levels those are depends on the filters, and that is the point.  Under
 * the default UV-OIR window helium's resonance lines (584, 537, 522 A) all fall
 * below the Lyman edge, so nothing connects to 1s2 and the plate has no reason
 * to spend four fifths of its height on the empty gap above the ground state —
 * it opens on 2s to the ionization limit instead, which is exactly the crop
 * Moore & Merrill use for their zoomed singlet and triplet panels.  Where the
 * ground state does carry a line, as in Mg II or O III, the window still starts
 * at zero.
 *
 * The two bounds are clamps rather than targets: the window fits the drawn
 * levels, then refuses to run below the ground state or above the ionization
 * limit, since neither has any structure to show beyond it.
 */
export function autoRange(ion, terms) {
  const [fLo, fHi] = fullRange(ion);
  if (!terms || !terms.length) return [fLo, fHi];
  const pad = evToCm(AUTO_PAD_EV);
  let lo = Infinity;
  let hi = -Infinity;
  for (const t of terms) {
    if (t.E < lo) lo = t.E;
    if (t.E > hi) hi = t.E;
  }
  return [
    Math.max(fLo, lo - pad),
    Math.min(ion.ionizationLimit, hi + pad),
  ];
}

/** The window actually drawn, honouring any window the reader has set. */
export function energyRange(ion, f, terms) {
  const [lo, hi] = terms ? autoRange(ion, terms) : fullRange(ion);
  return [f.eLo ?? lo, f.eHi ?? hi];
}

/** Keep a zoom inside something sane: never inverted, never microscopic. */
export function clampRange(ion, lo, hi) {
  const [fLo, fHi] = fullRange(ion);
  const minSpan = (fHi - fLo) * 0.004;
  let a = Math.min(lo, hi);
  let b = Math.max(lo, hi);
  if (b - a < minSpan) {
    const mid = (a + b) / 2;
    a = mid - minSpan / 2;
    b = mid + minSpan / 2;
  }
  // The ground term is the floor: there is no negative excitation energy to
  // show, so the window never opens below zero.
  const pad = (fHi - fLo) * 0.04;
  a = Math.max(fLo, a);
  b = Math.min(fHi + pad, b);
  return [a, b];
}

// ------------------------------------------------------------------ filtering

// Top of the "how many lines" slider means no cap at all.
export const TOPN_ALL = 200;
export const isAllLines = (n) => !n || !isFinite(n) || n >= TOPN_ALL;

/** Apply the control-panel state to an ion's multiplet list. */
export function filterMultiplets(ion, f) {
  const byKey = new Map(ion.terms.map((t) => [t.key, t]));
  let list = ion.multiplets.filter((m) => {
    if (!f.kinds[m.kind]) return false;
    if (m.aki_max < f.minA) return false;
    const { wl } = displayWavelength(m.wl, f.medium);
    if (wl < f.wlMin || wl > f.wlMax) return false;
    const lo = byKey.get(m.lower);
    const up = byKey.get(m.upper);
    if (!lo || !up) return false;
    if (f.maxN && up.n && up.n > f.maxN) return false;
    if (f.maxN && lo.n && lo.n > f.maxN) return false;
    return true;
  });

  const rank = f.rankBy === 'aki' ? (m) => m.aki_max : (m) => m.gf;

  // Rank each transition type against its own kind, never against the others.
  // An electric-dipole rate runs eight decades above a magnetic-dipole one, so
  // a single "strongest N" list would bury [O III] 4959,5007 — the brightest
  // lines in a planetary nebula — under every permitted transition in the ion.
  // At the top of the slider no thinning happens at all: everything that
  // passed the window, strength and type filters is drawn.
  if (isAllLines(f.topN)) {
    list.sort((a, b) => rank(b) - rank(a));
    return list;
  }

  const byKind = { allowed: [], intercombination: [], forbidden: [] };
  for (const m of list) (byKind[m.kind] ?? byKind.allowed).push(m);

  // Within the secondary kinds, cut by dynamic range rather than by count.
  // O III has exactly three forbidden multiplets spanning two decades and all
  // three matter; Mg II has a dozen spanning six, and only the head of that
  // list is worth drawing.  Three decades below the strongest of a kind keeps
  // the first case whole and trims the second.
  const DECADES = 3;
  const quota = Math.max(5, Math.round(f.topN / 6));
  const out = [];
  for (const [kind, group] of Object.entries(byKind)) {
    group.sort((a, b) => rank(b) - rank(a));
    if (kind === 'allowed') {
      out.push(...group.slice(0, f.topN));
    } else if (group.length) {
      const floor = rank(group[0]) / 10 ** DECADES;
      out.push(...group.filter((m) => rank(m) >= floor).slice(0, quota));
    }
  }
  out.sort((a, b) => rank(b) - rank(a));
  return out;
}

export function filterSeries(ion, f) {
  let list = (ion.series || []).filter((s) => {
    const { wl } = displayWavelength(s.wl, f.medium);
    if (wl < f.wlMin || wl > f.wlMax) return false;
    if (f.maxN && s.upper > f.maxN) return false;
    return s.aki >= f.minA;
  });
  list.sort((a, b) => (a.lower - b.lower) || (a.upper - b.upper));
  return list;
}

// ----------------------------------------------------------------- term mode

const COLUMN_KEY = (t) => (t.Lletter
  ? `${t.mult}${t.Lletter}${t.parity === 'odd' ? '*' : ''}`
  : t.term);

/**
 * Column order follows the book: highest multiplicity on the left (He I's
 * triplets before its singlets), and within one multiplicity, S then P then D.
 */
function columnSort(a, b) {
  if (a.mult !== b.mult) return b.mult - a.mult;
  if (a.L !== b.L) return a.L - b.L;
  return a.parity === b.parity ? 0 : a.parity === 'even' ? -1 : 1;
}

export function layoutTerms(ion, f, size) {
  const width = size.width;
  const height = size.height;
  const margin = marginFor(width);
  const plot = {
    left: margin.left,
    right: width - margin.right,
    top: margin.top,
    bottom: height - margin.bottom,
  };

  const multiplets = filterMultiplets(ion, f);
  const used = new Set();
  multiplets.forEach((m) => { used.add(m.lower); used.add(m.upper); });

  const ground = ion.terms[0];
  const terms = ion.terms.filter((t) => used.has(t.key)
    || (f.showBareTerms && (!f.maxN || !t.n || t.n <= f.maxN))
    || t.key === ground?.key);

  // Columns
  const colMap = new Map();
  for (const t of terms) {
    const key = COLUMN_KEY(t);
    if (!colMap.has(key)) {
      colMap.set(key, {
        key, mult: t.mult, L: t.L, Lletter: t.Lletter,
        parity: t.parity,
        // A column is one (multiplicity, L, parity), so it heads with the bare
        // term symbol.  Iron's a6D and b6D share a column; carrying either
        // seniority letter up into the heading would misname the other.
        term: t.Lletter ? `${t.mult}${t.Lletter}${t.parity === 'odd' ? '*' : ''}` : t.term,
        terms: [],
      });
    }
    colMap.get(key).terms.push(t);
  }
  const columns = [...colMap.values()].sort(columnSort);
  columns.forEach((c, i) => {
    c.index = i;
    c.x = columns.length === 1
      ? (plot.left + plot.right) / 2
      : plot.left + (plot.right - plot.left) * (i + 0.5) / columns.length;
  });

  const colWidth = (plot.right - plot.left) / Math.max(1, columns.length);
  const tickHalf = Math.min(colWidth * 0.30, 46);

  const connected = terms.filter((t) => used.has(t.key));
  const [eMin, eMax] = energyRange(ion, f, connected.length ? connected : terms);
  const scale = insetScale(plot, {
    eMin, eMax, eLimit: ion.ionizationLimit, mode: f.scaleMode,
  });

  const placed = new Map();
  for (const c of columns) {
    for (const t of c.terms) {
      // Duplicate outer-orbital labels happen in the Fe-peak spectra, where
      // several terms share a configuration; the seniority letter tells them
      // apart, exactly as the spectroscopic literature does.
      const dupe = c.terms.filter((o) => o.label === t.label).length > 1;
      placed.set(t.key, {
        ...t,
        col: c,
        x: c.x,
        y: scale.y(t.E),
        tickHalf,
        labelSide: c.index < columns.length / 2 ? 'left' : 'right',
        showSeniority: dupe && !!t.sen,
      });
    }
  }

  // Transitions attach to the end of the tick facing the other level, which is
  // what keeps the book's diagrams legible where many lines share one term.
  const lines = [];
  for (const m of multiplets) {
    const lo = placed.get(m.lower);
    const up = placed.get(m.upper);
    if (!lo || !up) continue;
    const dx = up.x - lo.x;
    const off = dx === 0 ? 0 : Math.sign(dx) * tickHalf * 0.72;
    lines.push({
      ...m,
      lo, up,
      x1: lo.x + off, y1: lo.y,
      x2: up.x - off, y2: up.y,
    });
  }

  return {
    kind: 'terms', plot, scale, columns, margin,
    terms: [...placed.values()],
    lines,
    limitY: scale.y(ion.ionizationLimit),
    tickHalf,
  };
}

// --------------------------------------------------------------- series mode

/**
 * The hydrogenic plate: n-shells as full-width rules, one vertical bundle per
 * series, and a dashed series limit closing each bundle — the layout of pages
 * 4 and 5 of the monograph.
 */
export function layoutSeries(ion, f, size) {
  const margin = marginFor(size.width);
  const plot = {
    left: margin.left,
    right: size.width - margin.right,
    top: margin.top,
    bottom: size.height - margin.bottom,
  };

  const series = filterSeries(ion, f);
  const shells = (ion.shells || []).filter((s) => !f.maxN || s.n <= f.maxN);
  if (!shells.length) {
    return { kind: 'series', plot, margin, bands: [], shells: [], lines: [] };
  }

  const touched = new Set();
  for (const s of series) { touched.add(s.lower); touched.add(s.upper); }
  const connected = shells.filter((sh) => touched.has(sh.n));
  const [eMin, eMax] = energyRange(ion, f, connected.length ? connected : shells);
  const scale = insetScale(plot, {
    eMin, eMax, eLimit: ion.ionizationLimit, mode: f.scaleMode,
  });

  const shellY = new Map(shells.map((s) => [s.n, scale.y(s.E)]));

  // Every vertical line — series member or series limit — gets one slot of
  // equal width, with a gap between series.  Packing by slot rather than by
  // band keeps the Lyman bundle tight and stops a two-member series from
  // claiming as much page as a seven-member one, which is how the plates in
  // the monograph are set.
  const GAP_SLOTS = 1.3;
  const lowers = [...new Set(series.map((s) => s.lower))].sort((a, b) => a - b);
  const grouped = lowers.map((n) => ({
    n,
    members: series.filter((s) => s.lower === n).sort((a, b) => a.upper - b.upper),
  }));
  const totalSlots = grouped.reduce((sum, g) => sum + g.members.length + 1, 0)
    + GAP_SLOTS * Math.max(0, grouped.length - 1);
  const unit = (plot.right - plot.left) / Math.max(1, totalSlots);

  const bands = [];
  const lines = [];
  let cursor = plot.left;
  for (const { n, members } of grouped) {
    const baseY = shellY.get(n) ?? plot.bottom;
    const band = {
      n, x0: cursor,
      name: members[0]?.series || `n = ${n}`,
      baseY,
      limitY: scale.y(ion.ionizationLimit),
      limitX: cursor + unit * (members.length + 0.5),
      limitWl: null,
      members: [],
    };
    members.forEach((s, j) => {
      const y2 = shellY.get(s.upper);
      if (y2 == null) return;
      const line = { ...s, x: cursor + unit * (j + 0.5), y1: baseY, y2, band };
      lines.push(line);
      band.members.push(line);
    });
    const shell = shells.find((s) => s.n === n);
    if (shell) {
      band.limitWl = 1e8 / (ion.ionizationLimit - shell.E);
      band.limitLabel = displayWavelength(band.limitWl, f.medium).wl;
    }
    band.x1 = cursor + unit * (members.length + 1);
    // Vertical wavelengths need roughly this much room; when the base shell is
    // already near the ionization limit there is none above it, so the whole
    // bundle labels downwards instead.
    band.labelDir = (baseY - plot.top) < 66 ? 'down' : 'up';
    bands.push(band);
    cursor = band.x1 + unit * GAP_SLOTS;
  }

  return {
    kind: 'series', plot, scale, bands, lines, margin,
    shells: shells.map((s) => ({ ...s, y: scale.y(s.E) })),
    limitY: scale.y(ion.ionizationLimit),
  };
}

// ------------------------------------------------------------------ decluttering

/**
 * Push overlapping labels apart along one axis while keeping their order.  Two
 * passes of this is enough to unstack the Rydberg levels near a series limit.
 */
export function declutter(items, minGap, lo, hi) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i].labelY - sorted[i - 1].labelY;
      if (gap < minGap) {
        const push = (minGap - gap) / 2;
        sorted[i - 1].labelY -= push;
        sorted[i].labelY += push;
      }
    }
    for (let i = 0; i < sorted.length; i++) {
      sorted[i].labelY = Math.max(lo, Math.min(hi, sorted[i].labelY));
    }
  }
  return sorted;
}
