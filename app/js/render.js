// SVG drawing.  Consumes the coordinates from layout.js and emits the plate.
//
// Line styles follow the monograph exactly: a multiplet is solid between terms
// of the same multiplicity, dashed between different multiplicities
// (intercombination), and dot-dashed when it is forbidden.

import {
  displayWavelength, fmtWlShort, cmToEv, fmtEvTick, termParts, prettyConfig,
  superscript,
} from './physics.js';
import { axisTicks, declutter } from './layout.js';

const NS = 'http://www.w3.org/2000/svg';

export function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    node.setAttribute(k, v === true ? '' : String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function text(parent, x, y, str, attrs = {}) {
  const t = el('text', { x, y, ...attrs }, parent);
  t.textContent = str;
  return t;
}

/** Term symbol as SVG: superscript multiplicity, italic-free letter, ° for odd. */
function termLabel(parent, x, y, term, attrs = {}) {
  const p = termParts(term);
  const t = el('text', { x, y, ...attrs }, parent);
  if (!p.letter) { t.textContent = term; return t; }
  if (p.pre) {
    const pre = el('tspan', {}, t);
    pre.textContent = p.pre + ' ';
  }
  const sup = el('tspan', { dy: '-0.42em', 'font-size': '0.72em' }, t);
  sup.textContent = p.mult;
  const main = el('tspan', { dy: '0.42em' }, t);
  main.textContent = p.letter + (p.odd ? '°' : '');
  return t;
}

/** Wavenumbers get large fast: 109678 reads better as 1.10 × 10⁵. */
function axisNumber(e) {
  const v = Math.round(e);
  if (Math.abs(v) < 1e5) return v.toLocaleString('en-US');
  const exp = Math.floor(Math.log10(Math.abs(v)));
  return `${(v / 10 ** exp).toFixed(2)} × 10${superscript(exp)}`;
}

// The wavenumber axis sits outboard of the n-shell numbers, as on the plates.
const STROKE = {
  allowed: null,
  intercombination: '7 4',
  forbidden: '9 3 1.5 3',
};

/**
 * Stroke weight from line strength.  Kept light: the levels are the structure
 * of the plate and carry the heavier rule, while the transitions between them
 * are drawn fine so that a hundred of them can cross without turning the page
 * grey.  The range still spans a factor of three, so strong lines read first.
 */
function weightOf(m, range) {
  const v = Math.log10(Math.max(m.gf, 1e-8));
  const t = (v - range[0]) / Math.max(0.001, range[1] - range[0]);
  return 0.45 + 1.0 * Math.max(0, Math.min(1, t));
}

// ------------------------------------------------------------------- the plate

export function render(svg, ion, view, state) {
  svg.textContent = '';
  const { plot } = view;
  svg.setAttribute('viewBox', `0 0 ${state.size.width} ${state.size.height}`);
  svg.classList.toggle('is-dense', !!view.margin.dense);
  svg.classList.toggle('is-minimal', !!view.margin.minimal);

  const defs = el('defs', {}, svg);
  // Paper grain: a whisper of texture so the plate does not read as pure screen.
  const filter = el('filter', { id: 'grain', x: '0', y: '0',
    width: '100%', height: '100%' }, defs);
  el('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.9',
    numOctaves: '3', stitchTiles: 'stitch' }, filter);
  el('feColorMatrix', { type: 'saturate', values: '0' }, filter);

  // Narrowing the energy window leaves levels and transitions plotted outside
  // it, where they would run over the axis, the column headings and the
  // caption.  Clip everything that lives on the energy scale to the band
  // between the axis ends.  The clip spans the full width so the labels that
  // sit outboard of the plot -- shell numbers, level names -- still show.
  const clipId = 'plot-clip';
  const clip = el('clipPath', { id: clipId }, defs);
  el('rect', {
    x: 0, y: plot.top - 2,
    width: state.size.width, height: Math.max(0, plot.bottom - plot.top + 4),
  }, clip);

  const root = el('g', { class: 'plate' }, svg);

  drawFrame(root, view, ion, state);
  const band = el('g', { class: 'band', 'clip-path': `url(#${clipId})` }, root);
  if (view.kind === 'terms') {
    drawTermMode(band, view, ion, state);
  } else {
    drawSeriesMode(band, view, ion, state);
  }
  drawCartouche(root, view, ion, state);
  return root;
}

// ------------------------------------------------------------------ axes/frame

function drawFrame(root, view, ion, state) {
  const { plot, scale, margin } = view;
  const g = el('g', { class: 'frame' }, root);

  // Energy leads: the ticks are round numbers of eV on the left, and the
  // wavenumbers opposite them on the right are whatever those work out to.
  for (const t of axisTicks(scale)) {
    if (t.y < plot.top - 2 || t.y > plot.bottom + 2) continue;
    el('line', {
      class: 'grid', x1: plot.left - 6, x2: plot.right + 6, y1: t.y, y2: t.y,
    }, g);
    text(g, plot.left - margin.axis, t.y + 3.5, fmtEvTick(t.ev),
      { class: 'axis-num axis-num-main', 'text-anchor': 'end' });
    if (!margin.minimal) {
      text(g, plot.right + margin.axis, t.y + 3.5, axisNumber(t.e),
        { class: 'axis-num', 'text-anchor': 'start' });
    }
  }

  // On a phone-width plate the axis titles would eat the diagram; the units
  // are already on every tick, so they simply drop out.
  if (!margin.dense) {
    const midY = (plot.top + plot.bottom) / 2;
    const lx = plot.left - margin.title;
    const rx = plot.right + margin.title - 8;
    text(g, lx, midY, 'ENERGY  eV', {
      class: 'axis-title axis-title-main', 'text-anchor': 'middle',
      transform: `rotate(-90 ${lx} ${midY})`,
    });
    text(g, rx, midY, 'WAVE NUMBER  cm⁻¹', {
      class: 'axis-title', 'text-anchor': 'middle',
      transform: `rotate(90 ${rx} ${midY})`,
    });
  }

  // The ionization limit is only drawn when the window actually reaches it.
  const ly = view.limitY;
  if (ly >= plot.top - 1 && ly <= plot.bottom + 1) {
    el('line', { class: 'limit', x1: plot.left - 6, x2: plot.right + 6,
      y1: ly, y2: ly }, g);
    text(g, plot.right + 6, ly - 9,
      `IONIZATION LIMIT · ${ion.ionizationEnergy.toFixed(3)} eV`,
      { class: 'limit-label', 'text-anchor': 'end' });
    el('text', { class: 'limit-inf', x: plot.left - margin.shell, y: ly + 5 }, g)
      .textContent = '∞';
  }
}

// -------------------------------------------------------------------- term mode

function drawTermMode(root, view, ion, state) {
  const { plot, columns, terms, lines, tickHalf } = view;

  // Column headings, top and bottom, the way the monograph brackets its plates.
  // Iron-peak spectra can run to two dozen terms, so the heads shrink to fit.
  // They hang outside the axis, so they go on the unclipped parent.
  const heads = el('g', {
    class: 'columns' + (columns.length > 13 ? ' is-dense' : ''),
  }, root.parentNode);
  for (const c of columns) {
    for (const y of [plot.top - 32, plot.bottom + 32]) {
      termLabel(heads, c.x, y, c.term,
        { class: 'col-head', 'text-anchor': 'middle' });
      el('line', { class: 'col-tick', x1: c.x, x2: c.x,
        y1: y + (y < plot.top ? 6 : -19), y2: y + (y < plot.top ? 15 : -11) }, heads);
    }
  }

  const gfs = lines.map((l) => Math.log10(Math.max(l.gf, 1e-8)));
  const range = gfs.length
    ? [Math.min(...gfs), Math.max(...gfs)]
    : [-3, 1];

  // Transitions first so the level ticks sit on top of them.
  const gLines = el('g', { class: 'transitions' }, root);
  const labelled = pickLabelled(lines, state);
  const MIN_LABEL_LEN = 46;
  lines.forEach((m, i) => {
    const g = el('g', {
      class: `tr tr-${m.kind}`,
      'data-id': `${m.lower}>>${m.upper}`,
      style: `--i:${i}`,
    }, gLines);
    const attrs = {
      x1: m.x1, y1: m.y1, x2: m.x2, y2: m.y2,
      'stroke-width': weightOf(m, range),
    };
    if (STROKE[m.kind]) attrs['stroke-dasharray'] = STROKE[m.kind];
    el('line', { class: 'tr-line', ...attrs }, g);
    el('line', { class: 'tr-hit', x1: m.x1, y1: m.y1, x2: m.x2, y2: m.y2 }, g);
    const len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1);
    if (labelled.has(m) && len >= MIN_LABEL_LEN) {
      drawLineLabel(g, m, state, labelled.get(m));
    }
  });

  // Level ticks and their configuration labels.
  const gLevels = el('g', { class: 'levels' }, root);
  for (const c of columns) {
    // Only levels inside the energy window get drawn.  Their rules would be
    // clipped anyway, but the label declutter clamps into the plot band, which
    // would otherwise drag an out-of-window label — helium's 1s2, sitting
    // 20 eV below the shown range — up onto the axis.
    const items = terms
      .filter((t) => t.col === c && t.y >= plot.top - 2 && t.y <= plot.bottom + 2)
      .map((t) => ({ t, y: t.y, labelY: t.y }));
    declutter(items, 11.5, plot.top + 4, plot.bottom - 4);
    for (const it of items) {
      const t = it.t;
      const g = el('g', {
        class: 'lv' + (t.meta ? ' is-meta' : ''), 'data-key': t.key,
      }, gLevels);
      el('line', { class: 'lv-line',
        x1: t.x - tickHalf, x2: t.x + tickHalf, y1: t.y, y2: t.y }, g);
      el('line', { class: 'lv-hit',
        x1: t.x - tickHalf, x2: t.x + tickHalf, y1: t.y, y2: t.y }, g);

      const left = t.labelSide === 'left';
      const lx = left ? t.x - tickHalf - 7 : t.x + tickHalf + 7;
      const label = prettyConfig(t.label)
        + (t.showSeniority ? ` ${t.sen}` : '');
      text(g, lx, it.labelY + 3.4, label, {
        class: 'lv-label', 'text-anchor': left ? 'end' : 'start',
      });
      // Leader line when decluttering has moved the label off its level.
      if (Math.abs(it.labelY - t.y) > 1.5) {
        el('line', { class: 'lv-leader',
          x1: left ? t.x - tickHalf : t.x + tickHalf,
          x2: left ? lx + 3 : lx - 3,
          y1: t.y, y2: it.labelY }, g);
      }
    }
  }
}

/**
 * Which multiplets get a wavelength printed on them, and where along the line
 * it goes.
 *
 * Transitions fan out from a shared lower term, so putting every label at its
 * line's midpoint stacks them all in the same few square millimetres.  Instead
 * the labels in each fan are spread down the length of their lines, which is
 * how the plates in the monograph stay readable where a dozen multiplets leave
 * one level.
 */
function pickLabelled(lines, state) {
  if (state.labels === 'none') return new Map();
  const chosen = state.labels === 'all'
    ? [...lines]
    : [...lines].sort((a, b) => b.gf - a.gf).slice(0, Math.min(lines.length, 15));

  const fans = new Map();
  for (const m of chosen) {
    const key = m.lower ?? 'x';
    if (!fans.has(key)) fans.set(key, []);
    fans.get(key).push(m);
  }
  const at = new Map();
  for (const fan of fans.values()) {
    fan.sort((a, b) => Math.atan2(a.y2 - a.y1, a.x2 - a.x1)
      - Math.atan2(b.y2 - b.y1, b.x2 - b.x1));
    fan.forEach((m, i) => {
      at.set(m, fan.length === 1 ? 0.55 : 0.32 + 0.44 * (i / (fan.length - 1)));
    });
  }
  return at;
}

function drawLineLabel(g, m, state, mid = 0.55) {
  const x = m.x1 + (m.x2 - m.x1) * mid;
  const y = m.y1 + (m.y2 - m.y1) * mid;
  let ang = Math.atan2(m.y2 - m.y1, m.x2 - m.x1) * 180 / Math.PI;
  if (ang > 90) ang -= 180;
  if (ang < -90) ang += 180;
  const { wl } = displayWavelength(m.wl, state.medium);
  text(g, x, y - 4, fmtWlShort(wl), {
    class: 'tr-label', 'text-anchor': 'middle',
    transform: `rotate(${ang.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`,
  });
}

// ------------------------------------------------------------------ series mode

function drawSeriesMode(root, view, ion, state) {
  const { plot, shells, bands, lines, margin } = view;

  // Shell rules run the full width; their n labels get decluttered because the
  // upper shells converge hard on the ionization limit.
  const gShell = el('g', { class: 'shells' }, root);
  const shellItems = shells
    .filter((s) => s.y >= plot.top - 2 && s.y <= plot.bottom + 2)
    .map((s) => ({ s, y: s.y, labelY: s.y }));
  declutter(shellItems, 12, plot.top + 4, plot.bottom - 4);
  for (const it of shellItems) {
    const s = it.s;
    el('line', { class: 'shell-line',
      x1: plot.left, x2: plot.right, y1: s.y, y2: s.y }, gShell);
    const g = el('g', { class: 'lv', 'data-shell': s.n }, gShell);
    el('line', { class: 'lv-hit',
      x1: plot.left, x2: plot.right, y1: s.y, y2: s.y }, g);
    for (const side of (margin.minimal ? [-1] : [-1, 1])) {
      const x = side < 0 ? plot.left - margin.shell : plot.right + margin.shell;
      text(g, x, it.labelY + 3.6, String(s.n),
        { class: 'shell-num', 'text-anchor': side < 0 ? 'end' : 'start' });
      if (Math.abs(it.labelY - s.y) > 1.5) {
        el('line', { class: 'lv-leader',
          x1: side < 0 ? plot.left : plot.right,
          x2: side < 0 ? x + 7 : x - 7,
          y1: s.y, y2: it.labelY }, g);
      }
    }
  }

  const gLines = el('g', { class: 'transitions' }, root);
  lines.forEach((s, i) => {
    const g = el('g', {
      class: 'tr tr-allowed', 'data-id': `n${s.lower}>>${s.upper}`,
      style: `--i:${i}`,
    }, gLines);
    el('line', { class: 'tr-line', x1: s.x, x2: s.x, y1: s.y1, y2: s.y2,
      'stroke-width': 0.8 }, g);
    el('line', { class: 'tr-hit', x1: s.x, x2: s.x, y1: s.y1, y2: s.y2 }, g);
    if (state.labels !== 'none') {
      const { wl } = displayWavelength(s.wl, state.medium);
      const label = (s.greek ? s.greek + ' ' : '') + fmtWlShort(wl);
      // Wavelengths are set vertically inside each bundle, reading upwards from
      // just above the base shell.  High series sit close under the ionization
      // limit with no room there, so those hang below the shell instead.
      const up = s.band.labelDir !== 'down';
      const ly = up ? s.y1 - 6 : s.y1 + 6;
      text(g, s.x + 3, ly, label, {
        class: 'tr-label ser-label', 'text-anchor': up ? 'start' : 'end',
        transform: `rotate(-90 ${s.x + 3} ${ly})`,
      });
    }
  });

  // Series limits and names.
  const gBand = el('g', { class: 'bands' }, root);
  for (const b of bands) {
    el('line', { class: 'series-limit',
      x1: b.limitX, x2: b.limitX, y1: b.baseY, y2: b.limitY }, gBand);
    if (b.limitLabel) {
      const up = b.labelDir !== 'down';
      const ly = up ? b.baseY - 6 : b.baseY + 6;
      text(gBand, b.limitX + 3, ly, `LIMIT ${Math.round(b.limitLabel)}`, {
        class: 'tr-label ser-label limit-tag', 'text-anchor': up ? 'start' : 'end',
        transform: `rotate(-90 ${b.limitX + 3} ${ly})`,
      });
    }
    // The series name goes opposite the wavelengths so the two never collide.
    const nameY = b.labelDir === 'down' ? b.baseY - 9 : b.baseY + 19;
    text(gBand, (b.x0 + b.x1) / 2, nameY, b.name.toUpperCase(),
      { class: 'series-name', 'text-anchor': 'middle' });
  }
}

// ------------------------------------------------------------------- cartouche

/**
 * The element block, set into the top-left margin of the plate.
 *
 * The monograph tucks this block into whatever white space a diagram leaves.
 * Sitting it in the margin instead means it is in the same place on every
 * spectrum and can never land on a transition.
 */
function drawCartouche(root, view, ion, state) {
  const g = el('g', { class: 'cartouche' }, root);
  const x = view.margin.dense ? 8 : 16;
  const y = view.margin.dense ? 22 : 30;

  const t = el('text', { x, y, class: 'cart-title' }, g);
  const sym = ion.spectrum.split(' ')[0];
  const numeral = ion.spectrum.split(' ')[1] || '';
  const a = el('tspan', {}, t); a.textContent = sym + ' ';
  const b = el('tspan', { class: 'cart-numeral' }, t); b.textContent = numeral;

  text(g, x, y + (view.margin.dense ? 12 : 15),
    `${ion.element.toUpperCase()}  Z = ${ion.Z}`, { class: 'cart-sub' });
}

// --------------------------------------------------------------------- export

/** Serialise the current plate with its styles inlined, for download. */
export function toStandaloneSvg(svg, cssText) {
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', NS);
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  const style = document.createElementNS(NS, 'style');
  style.textContent = cssText;
  clone.insertBefore(style, clone.firstChild);
  const rect = document.createElementNS(NS, 'rect');
  rect.setAttribute('width', '100%');
  rect.setAttribute('height', '100%');
  rect.setAttribute('fill', '#ffffff');
  clone.insertBefore(rect, style.nextSibling);
  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + new XMLSerializer().serializeToString(clone);
}
