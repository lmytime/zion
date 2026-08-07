// Application controller: state, data loading, event wiring, redraw.

import {
  layoutTerms, layoutSeries, makeScale, fullRange, energyRange, clampRange,
  TOPN_ALL,
} from './layout.js';
import { render, toStandaloneSvg } from './render.js';
import * as ui from './ui.js';
import { $, $$ } from './ui.js';
import {
  displayWavelength, fmtWl, prettyConfig, termText, cmToEv, BANDS,
} from './physics.js';

const DATA = './data';

const state = {
  ionId: null,
  ion: null,
  index: null,
  mode: 'terms',          // 'terms' | 'series'
  medium: 'standard',
  scaleMode: 'rydberg',
  labels: 'strong',
  rankBy: 'aki',
  eLo: null,              // energy window; null means the full plate
  eHi: null,
  bandId: 'uvoir',        // 912 A to 25000 A: what UVOIR instruments see
  wlMin: 912,
  wlMax: 25000,
  minLogA: -5,
  topN: TOPN_ALL,         // draw everything that passes the other filters
  maxN: 6,
  showBareTerms: false,
  kinds: { allowed: true, intercombination: true, forbidden: true },
  selection: null,        // {type, id}
  size: { width: 1180, height: 860 },
  visible: 0,
  total: 0,
  view: null,
};

// minA is derived; the slider edits the exponent so it can span 15 decades.
Object.defineProperty(state, 'minA', { get() { return 10 ** this.minLogA; } });

// Ion id -> Promise of its data.  Caching the *promise* rather than the result
// means a click that lands while a fetch is already in flight joins it instead
// of starting a second one.
const cache = new Map();

// Resolved ion data, and a flattened wavelength list per ion so the ion search
// can answer "which ion has a line near 6563?" once the prefetch has landed.
const ready = new Map();
const waveIndex = new Map();

// How many ion files to pull at once while prefetching.  Enough to keep the
// connection busy, few enough that a click during the sweep is not queued
// behind a dozen others.
const PREFETCH_CONCURRENCY = 4;

// ---------------------------------------------------------------------- boot

async function boot() {
  const index = await fetch(`${DATA}/index.json`).then((r) => r.json());
  state.index = index;
  $('#generated').textContent = index.generated;

  const fromHash = readHash();
  state.ionId = index.ions.some((i) => i.id === fromHash?.ion)
    ? fromHash.ion : 'h_i';
  if (fromHash) applyHash(fromHash);

  ui.buildIonList(index, state, selectIon);
  ui.buildControls(state, onControlChange);
  wireChrome();
  await selectIon(state.ionId, true);

  const whenIdle = window.requestIdleCallback
    ?? ((fn) => setTimeout(fn, 250));
  whenIdle(prefetchIons, { timeout: 2000 });
}

function loadIon(id) {
  if (!cache.has(id)) {
    cache.set(id, fetch(`${DATA}/${id}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
        return r.json();
      })
      .then((ion) => {
        ready.set(id, ion);
        waveIndex.set(id, indexWavelengths(ion));
        return ion;
      })
      .catch((err) => {
        // Drop the failed promise so a later click can try again rather than
        // being handed the same rejection for the rest of the session.
        cache.delete(id);
        throw err;
      }));
  }
  return cache.get(id);
}

/** Every wavelength an ion can show, in the medium currently on display. */
function indexWavelengths(ion) {
  const out = [];
  for (const m of ion.multiplets) {
    for (const c of m.components) out.push(displayWavelength(c.wl, state.medium).wl);
  }
  for (const s of ion.series ?? []) out.push(displayWavelength(s.wl, state.medium).wl);
  for (const t of ion.terms) {
    for (const f of t.fs ?? []) out.push(displayWavelength(f.wl, state.medium).wl);
  }
  return out;
}

/** The medium changes what a line is called, so the index follows it. */
function reindexWavelengths() {
  for (const [id, ion] of ready) waveIndex.set(id, indexWavelengths(ion));
}

/**
 * Pull the rest of the ions in the background once the first plate is up, so
 * switching is instant rather than a round trip.
 *
 * The whole set is about 3.4 MB, which is nothing on a desktop connection and
 * quite a lot on a metered one, so a reader who has asked their browser to
 * save data does not get it: they keep the original fetch-on-click behaviour.
 * Failures are ignored — a miss just means that ion loads when clicked.
 */
function prefetchIons() {
  if (navigator.connection?.saveData) return;
  const queue = (state.index?.ions ?? [])
    .map((i) => i.id)
    .filter((id) => !cache.has(id));
  let next = 0;
  const worker = async () => {
    while (next < queue.length) {
      const id = queue[next++];
      try {
        await loadIon(id);
      } catch { /* falls back to loading on click */ }
    }
  };
  for (let i = 0; i < PREFETCH_CONCURRENCY; i++) worker();
}

let selectSeq = 0;

async function selectIon(id, initial = false) {
  // Prefetching makes rapid clicking cheap, and therefore likely.  Stamp each
  // selection so a slow load cannot land after a newer one and redraw the
  // plate for an ion the reader has already moved on from.
  const seq = ++selectSeq;
  const ion = await loadIon(id);
  if (seq !== selectSeq) return;
  state.ionId = id;
  state.ion = ion;
  state.selection = null;

  // Hydrogenic spectra open on the series plate, which is how the book draws
  // them; everything else on the term columns.
  const hash = initial ? readHash() : null;
  if (!hash?.mode) state.mode = ion.hydrogenic ? 'series' : 'terms';
  // Sensible per-ion defaults. Hydrogenic spectra want more shells and the
  // 1 - 1/n scale, or everything above n = 2 collapses onto the limit; the
  // many-electron plates read best on the book's own linear scale.
  state.maxN = ion.hydrogenic ? 8 : 6;
  state.eLo = state.eHi = null;
  ui.buildControls(state, onControlChange);

  ui.markActive(id);
  ui.showIonHeader(ion);
  updateModeToggle();
  draw();
  ui.showEmpty('Hover a transition or a level to read its atomic data. '
    + 'Click to pin it.');
  writeHash();
  $('.plate-wrap').classList.remove('is-fresh');
  requestAnimationFrame(() => $('.plate-wrap').classList.add('is-fresh'));
}

// --------------------------------------------------------------------- render

function measure() {
  const box = $('.plate-wrap').getBoundingClientRect();
  // Track the container rather than forcing a wide viewBox that the browser
  // would then scale down: on a phone that shrinks every label past reading.
  // The floors only stop the plate collapsing entirely mid-resize.
  state.size = {
    width: Math.max(340, Math.round(box.width)),
    height: Math.max(380, Math.round(box.height)),
  };
}

function draw() {
  if (!state.ion) return;
  measure();
  const ion = state.ion;
  const useSeries = state.mode === 'series' && ion.hydrogenic;

  state.view = useSeries
    ? layoutSeries(ion, state, state.size)
    : layoutTerms(ion, state, state.size);

  state.visible = useSeries ? state.view.lines.length : state.view.lines.length;
  state.total = useSeries ? (ion.series?.length ?? 0) : ion.multiplets.length;

  render($('#plate'), ion, state.view, state);
  updateLegendCounts();
  updateZoomBadge();
  updateRangeBar();
  restoreSelection();
}

function updateLegendCounts() {
  const counts = { allowed: 0, intercombination: 0, forbidden: 0 };
  for (const l of state.view.lines) counts[l.kind ?? 'allowed']++;
  for (const [k, n] of Object.entries(counts)) {
    const node = $(`#legend-${k} .legend-count`);
    if (node) node.textContent = n ? `${n}` : '0';
    const row = $(`#legend-${k}`);
    if (row) row.classList.toggle('is-zero', n === 0);
  }
  const meta = (state.view.terms ?? []).filter((t) => t.meta).length;
  const metaRow = $('#legend-meta');
  if (metaRow) {
    metaRow.querySelector('.legend-count').textContent = String(meta);
    metaRow.classList.toggle('is-zero', meta === 0);
    // Series plates work in whole n-shells, where metastability is not a
    // property of the level drawn, so the key has nothing to say.
    metaRow.hidden = state.view.kind === 'series';
  }
  $('#status-count').textContent =
    `${state.visible} of ${state.total} drawn`;
}

// ----------------------------------------------------------------- selection

function keyOf(sel) {
  return sel ? `${sel.type}:${sel.id}` : null;
}

function restoreSelection() {
  if (!state.selection) return;
  const node = findNode(state.selection);
  if (node) node.classList.add('is-sel');
  else state.selection = null;
  $('#plate').classList.toggle('has-sel', !!state.selection);
}

function findNode(sel) {
  if (!sel) return null;
  if (sel.type === 'term') return $(`#plate .lv[data-key="${cssEscape(sel.id)}"]`);
  if (sel.type === 'shell') return $(`#plate .lv[data-shell="${sel.id}"]`);
  return $(`#plate .tr[data-id="${cssEscape(sel.id)}"]`);
}

const cssEscape = (s) => (window.CSS?.escape ? CSS.escape(s) : String(s));

function lookup(sel) {
  const v = state.view;
  if (!v) return null;
  if (sel.type === 'term') return v.terms?.find((t) => t.key === sel.id);
  if (sel.type === 'shell') return v.shells?.find((s) => String(s.n) === String(sel.id));
  return v.lines.find((l) => idOf(l) === sel.id);
}

function idOf(line) {
  return state.view.kind === 'series'
    ? `n${line.lower}>>${line.upper}`
    : `${line.lower}>>${line.upper}`;
}

function describe(sel) {
  const obj = lookup(sel);
  if (!obj) return;
  if (sel.type === 'term') {
    const n = state.view.lines.filter(
      (l) => l.lower === obj.key || l.upper === obj.key).length;
    ui.showTerm(obj, state.ion, state, n);
  } else if (sel.type === 'shell') {
    const n = state.view.lines.filter(
      (l) => l.lower === obj.n || l.upper === obj.n).length;
    showShell(obj, n);
  } else if (state.view.kind === 'series') {
    ui.showSeries(obj, state.ion, state);
  } else {
    ui.showMultiplet(obj, state.ion, state);
  }
}

function showShell(s, n) {
  $('#readout').innerHTML = `
    <div class="card">
      <div class="card-kicker">Shell</div>
      <h2 class="card-title">n = ${s.n}</h2>
      <div class="card-lambda">${(s.E / 8065.543937).toFixed(3)} <span>eV</span></div>
      <dl class="spec">
        <dt>Energy</dt><dd>${s.E.toLocaleString('en-US',
    { maximumFractionDigits: 3 })} cm⁻¹</dd>
        <dt>Degeneracy</dt><dd>g = ${s.g}</dd>
        <dt>Sublevels</dt><dd>${s.nSublevels} l,J levels averaged</dd>
        <dt>Binding</dt><dd>${((state.ion.ionizationLimit - s.E)
    / 8065.543937).toFixed(4)} eV</dd>
      </dl>
      <p class="src">${n} drawn transition${n === 1 ? '' : 's'} touch this shell</p>
    </div>`;
}

// -------------------------------------------------------------------- events

/**
 * Delegated hit-testing for the plate.
 *
 * Bound once, at boot.  The listeners sit on the persistent <svg>, not on the
 * children that render() throws away, so re-binding them per draw would stack
 * duplicates: the click handler toggles a selection, and a second copy would
 * immediately undo the first, leaving lines that refuse to pin.
 */
function attachPlateEvents() {
  const plate = $('#plate');

  const targetOf = (ev) => {
    const g = ev.target.closest('.tr, .lv');
    if (!g) return null;
    if (g.classList.contains('tr')) return { type: 'line', id: g.dataset.id, node: g };
    if (g.dataset.key != null) return { type: 'term', id: g.dataset.key, node: g };
    return { type: 'shell', id: g.dataset.shell, node: g };
  };

  plate.addEventListener('pointermove', (ev) => {
    const t = targetOf(ev);
    const prev = $('#plate .is-hover');
    if (prev && prev !== t?.node) prev.classList.remove('is-hover');
    if (t) t.node.classList.add('is-hover');
    plate.classList.toggle('has-hover', !!t);
    if (t && !state.selection) describe(t);
    else if (!t && !state.selection) {
      ui.showEmpty('Hover a transition or a level to read its atomic data. '
        + 'Click to pin it.');
    }
  });

  plate.addEventListener('pointerleave', () => {
    const prev = $('#plate .is-hover');
    if (prev) prev.classList.remove('is-hover');
    plate.classList.remove('has-hover');
    if (state.selection) describe(state.selection);
    else ui.showEmpty('Hover a transition or a level to read its atomic data. '
      + 'Click to pin it.');
  });

  plate.addEventListener('click', (ev) => {
    const t = targetOf(ev);
    $$('#plate .is-sel').forEach((n) => n.classList.remove('is-sel'));
    if (!t || keyOf(state.selection) === `${t.type}:${t.id}`) {
      state.selection = null;
      plate.classList.remove('has-sel');
      ui.showEmpty('Hover a transition or a level to read its atomic data. '
        + 'Click to pin it.');
    } else {
      state.selection = { type: t.type, id: t.id };
      t.node.classList.add('is-sel');
      plate.classList.add('has-sel');
      describe(state.selection);
    }
    writeHash();
  });
}

let rafPending = false;

function setRange(lo, hi) {
  const [a, b] = clampRange(state.ion, lo, hi);
  const [fLo, fHi] = fullRange(state.ion);
  // Dragging back out to the whole plate drops the manual window, so the badge
  // clears and the plate returns to fitting itself to what it draws.
  const full = a <= fLo + 1e-6 && b >= fHi - 1e-6;
  state.eLo = full ? null : a;
  state.eHi = full ? null : b;
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; draw(); });
}

function resetZoom() {
  state.eLo = state.eHi = null;
  draw();
}

function updateZoomBadge() {
  const badge = $('#zoom-badge');
  if (!badge) return;
  const zoomed = state.eLo != null || state.eHi != null;
  badge.hidden = !zoomed;
  if (zoomed) {
    const [lo, hi] = shownRange();
    badge.querySelector('.zoom-range').textContent =
      `${fmtEv(lo)} – ${fmtEv(hi)} eV`;
  }
}

// ------------------------------------------------------------ energy window
//
// A miniature of the y axis with two end stops.  It carries the same warp as
// the plate, so the bar reads as a scaled-down copy of the axis beside it
// rather than as an unrelated linear control.

function windowScale() {
  const [lo, hi] = fullRange(state.ion);
  return makeScale({
    eMin: lo, eMax: hi, eLimit: state.ion.ionizationLimit,
    top: 0, bottom: 1, mode: state.scaleMode,
  });
}

/** Energy leads the plate, so the window bar is ruled in eV too. */
function fmtEv(cm) {
  const ev = cmToEv(cm);
  const a = Math.abs(ev);
  if (a >= 100) return ev.toFixed(0);
  if (a >= 10) return ev.toFixed(1);
  return ev.toFixed(2);
}

/** The window currently on the plate — auto-fitted, or whatever was dragged. */
function shownRange() {
  const sc = state.view?.scale;
  return sc ? [sc.eMin, sc.eMax] : energyRange(state.ion, state);
}

function updateRangeBar() {
  if (!state.ion || !state.view) return;
  const sc = windowScale();
  const [lo, hi] = shownRange();
  const fLo = Math.max(0, Math.min(1, sc.y(lo)));   // 1 at the foot of the bar
  const fHi = Math.max(0, Math.min(1, sc.y(hi)));   // 0 at the head
  $('#yr-lo').style.top = `${fLo * 100}%`;
  $('#yr-hi').style.top = `${fHi * 100}%`;
  const win = $('#yr-window');
  win.style.top = `${fHi * 100}%`;
  win.style.height = `${Math.max(0, fLo - fHi) * 100}%`;
  $('#yr-cap-hi').textContent = fmtEv(hi);
  $('#yr-cap-lo').textContent = fmtEv(lo);
  $('#yrange').classList.toggle('is-windowed',
    state.eLo != null || state.eHi != null);
}

function wireRangeBar() {
  const track = $('#yr-track');
  let dragging = null;

  const energyAtClientY = (clientY) => {
    const r = track.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
    return windowScale().inv(frac);
  };

  const grab = (which) => (ev) => {
    ev.preventDefault();
    dragging = which;
    // Capture is a convenience here — the move and up listeners are on the
    // window — so a browser that refuses it must not break the drag.
    try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    $('#yrange').classList.add('is-dragging');
  };
  $('#yr-lo').addEventListener('pointerdown', grab('lo'));
  $('#yr-hi').addEventListener('pointerdown', grab('hi'));

  const move = (ev) => {
    if (!dragging || !state.ion) return;
    const e = energyAtClientY(ev.clientY);
    const [lo, hi] = shownRange();
    if (dragging === 'lo') setRange(e, hi);
    else setRange(lo, e);
  };
  const release = (ev) => {
    if (!dragging) return;
    dragging = null;
    $('#yrange').classList.remove('is-dragging');
    try { ev.target.releasePointerCapture?.(ev.pointerId); } catch { /* ignore */ }
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // Keyboard: the handles are real sliders, so arrows should nudge them.
  for (const [id, which] of [['yr-lo', 'lo'], ['yr-hi', 'hi']]) {
    $(`#${id}`).addEventListener('keydown', (ev) => {
      const [lo, hi] = shownRange();
      const step = (hi - lo) * (ev.shiftKey ? 0.2 : 0.05);
      let d = 0;
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight') d = step;
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft') d = -step;
      else return;
      ev.preventDefault();
      if (which === 'lo') setRange(lo + d, hi);
      else setRange(lo, hi + d);
    });
  }

  $('#yrange').addEventListener('dblclick', resetZoom);
}

function onControlChange(what) {
  if (what === 'band') ui.syncControls(state);
  if (what === 'medium') reindexWavelengths();
  draw();
  if (state.selection) describe(state.selection);
  writeHash();
}

function updateModeToggle() {
  const wrap = $('#mode-toggle');
  const on = !!state.ion?.hydrogenic;
  wrap.hidden = !on;
  $$('#mode-toggle .seg-btn').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.v === state.mode);
  });
}

function wireChrome() {
  $('#ion-search').addEventListener('input', (e) => {
    ui.filterIonList(e.target.value, waveIndex);
  });

  $$('#mode-toggle .seg-btn').forEach((b) => {
    b.addEventListener('click', () => {
      state.mode = b.dataset.v;
      state.selection = null;
      updateModeToggle();
      draw();
      writeHash();
    });
  });

  const findInput = $('#find-input');
  findInput.addEventListener('input', () => {
    $('#find-note').textContent = '';
    renderMatches(searchMatches(findInput.value));
  });
  findInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      setActiveMatch(Math.min(activeMatch + 1, matches.length - 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      setActiveMatch(Math.max(activeMatch - 1, 0));
    } else if (ev.key === 'Escape') {
      closeMatches();
    }
  });
  findInput.addEventListener('blur', () => setTimeout(closeMatches, 120));
  findInput.addEventListener('focus', () => {
    if (findInput.value) renderMatches(searchMatches(findInput.value));
  });
  $('#find-form').addEventListener('submit', (e) => {
    e.preventDefault();
    pickMatch(activeMatch < 0 ? 0 : activeMatch);
  });

  $('#zoom-badge').addEventListener('click', resetZoom);
  wireRangeBar();
  attachPlateEvents();
  $('#btn-svg').addEventListener('click', exportSvg);
  $('#btn-png').addEventListener('click', exportPng);
  $('#btn-reset').addEventListener('click', () => {
    Object.assign(state, {
      bandId: 'uvoir', wlMin: 912, wlMax: 25000, minLogA: -5, topN: TOPN_ALL,
      rankBy: 'aki', scaleMode: 'rydberg', labels: 'strong',
      medium: 'standard',
      maxN: state.ion?.hydrogenic ? 8 : 6, showBareTerms: false,
      kinds: { allowed: true, intercombination: true, forbidden: true },
      selection: null, eLo: null, eHi: null,
    });
    ui.buildControls(state, onControlChange);
    draw();
    writeHash();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      state.selection = null;
      $$('#plate .is-sel').forEach((n) => n.classList.remove('is-sel'));
      $('#plate').classList.remove('has-sel');
      ui.showEmpty('Hover a transition or a level to read its atomic data. '
        + 'Click to pin it.');
      writeHash();
    }
    if (e.key === '/' && e.target === document.body) {
      e.preventDefault();
      $('#ion-search').focus();
    }
  });

  let t;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => { draw(); }, 140);
  });
  window.addEventListener('orientationchange', () => setTimeout(draw, 260));

  window.addEventListener('hashchange', () => {
    const h = readHash();
    if (h?.ion && h.ion !== state.ionId) selectIon(h.ion);
  });
}

// ---------------------------------------------------------------- line search
//
// Typing a wavelength offers the drawn lines nearest to it, so the reader picks
// the one they meant instead of being sent to whatever happened to be closest.

const MAX_MATCHES = 8;

/**
 * Rank the drawn lines against what the reader typed.
 *
 * Nearest-numeric alone is not how people search a line list: "108" means
 * He I 10830, not whatever happens to sit closest to 108 angstroms.  So a
 * literal match on the printed wavelength wins first, then a match anywhere
 * inside it, then a match on the transition designation, and only then plain
 * numeric proximity as a fallback so the list is never empty.
 */
function searchMatches(raw) {
  const q = String(raw).trim();
  if (!q) return [];
  const digits = q.replace(/[^\d.]/g, '');
  const qNum = parseFloat(digits);
  const text = q.toLowerCase();
  const hasText = /[a-z]/i.test(q);
  const lines = state.view?.lines ?? [];
  // Fine-structure lines hang off a term rather than running between two, so
  // they are not in view.lines; searching without them would hide [C II] 158um
  // and every other far-infrared line the ion has.
  const fs = [];
  for (const t of state.view?.terms ?? []) {
    for (const f of t.fs ?? []) fs.push({ ...f, term: t, isFs: true });
  }

  const scored = [...lines, ...fs].map((line) => {
    const wl = displayWavelength(line.wl, state.medium).wl;
    const printed = fmtWl(wl);                       // what the reader sees
    const bare = printed.replace('.', '');           // "10830.3" -> "108303"
    const name = matchLabel({ line }).toLowerCase();
    const dist = isFinite(qNum) ? Math.abs(wl - qNum) : Infinity;

    // A query containing a letter is about the transition, not the number:
    // "3d" must not be read as the digit 3 and match every line in the 3000s.
    let tier = 4;
    let key = wl;
    if (hasText) {
      if (name.includes(text)) tier = 0;
    } else if (printed.startsWith(digits)
               || bare.startsWith(digits.replace('.', ''))) {
      tier = 0;
      key = dist;
    } else if (printed.includes(digits)) {
      tier = 1;
      key = dist;
    } else if (isFinite(dist)) {
      tier = 2;
      key = dist;
    }
    return { line, wl, d: dist, tier, key };
  });

  return scored
    .filter((m) => m.tier < 4)
    .sort((a, b) => (a.tier - b.tier) || (a.key - b.key))
    .slice(0, MAX_MATCHES);
}

function matchLabel(m) {
  const l = m.line;
  if (l.isFs) {
    return `${prettyConfig(l.term.label)} ${termText(l.term.term)}`
      + ` · J ${l.Ji}–${l.Jk}`;
  }
  if (state.view.kind === 'series') {
    return `${l.series}${l.greek ? ' ' + l.greek : ''} · n = ${l.upper} → ${l.lower}`;
  }
  return `${prettyConfig(l.lo.label)} ${termText(l.lo.term)}`
    + ` – ${prettyConfig(l.up.label)} ${termText(l.up.term)}`;
}

let activeMatch = -1;
let matches = [];

function renderMatches(list) {
  const box = $('#find-results');
  box.textContent = '';
  matches = list;
  activeMatch = list.length ? 0 : -1;
  if (!list.length) {
    box.hidden = true;
    $('#find-input').setAttribute('aria-expanded', 'false');
    return;
  }
  list.forEach((m, i) => {
    const li = document.createElement('li');
    li.className = 'find-item' + (i === 0 ? ' is-active' : '');
    li.setAttribute('role', 'option');
    li.innerHTML = `<span class="fi-wl">${fmtWl(m.wl)}</span>`
      + `<span class="fi-name">${matchLabel(m)}</span>`
      + `<span class="fi-kind">${m.line.kind === 'forbidden' ? '[F]'
        : m.line.kind === 'intercombination' ? '[I]' : ''}</span>`;
    li.addEventListener('mousedown', (ev) => { ev.preventDefault(); pickMatch(i); });
    li.addEventListener('mouseenter', () => setActiveMatch(i));
    box.appendChild(li);
  });
  box.hidden = false;
  $('#find-input').setAttribute('aria-expanded', 'true');
}

function setActiveMatch(i) {
  activeMatch = i;
  [...$('#find-results').children].forEach((n, j) => {
    n.classList.toggle('is-active', j === i);
  });
}

function closeMatches() {
  $('#find-results').hidden = true;
  $('#find-input').setAttribute('aria-expanded', 'false');
  activeMatch = -1;
}

function pickMatch(i) {
  const m = matches[i];
  if (!m) return;
  closeMatches();
  if (m.line.isFs) {
    $$('#plate .is-sel').forEach((n) => n.classList.remove('is-sel'));
    state.selection = { type: 'term', id: m.line.term.key };
    const node = findNode(state.selection);
    if (node) node.classList.add('is-sel');
    $('#plate').classList.add('has-sel');
    describe(state.selection);
    writeHash();
    $('#find-note').textContent = `${fmtWl(m.wl)} Å`;
    return;
  }
  selectLine(m.line);
  $('#find-note').textContent = `${fmtWl(m.wl)} Å`;
}

/** Pin a line and flash it so the eye can find it on a crowded plate. */
function selectLine(line) {
  $$('#plate .is-sel').forEach((n) => n.classList.remove('is-sel'));
  state.selection = { type: 'line', id: idOf(line) };
  const node = findNode(state.selection);
  if (node) {
    node.classList.add('is-sel', 'is-found');
    setTimeout(() => node.classList.remove('is-found'), 1400);
  }
  $('#plate').classList.add('has-sel');
  describe(state.selection);
  writeHash();
}

// --------------------------------------------------------------------- export

function styleText() {
  return [...document.styleSheets]
    .flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } })
    .map((r) => r.cssText)
    .filter((t) => t.includes('#plate') || t.includes('.tr') || t.includes('.lv')
      || t.includes('.axis') || t.includes('.cart') || t.includes(':root'))
    .join('\n');
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function baseName() {
  return `grotrian-${state.ionId}-${state.mode}`;
}

function exportSvg() {
  const svgText = toStandaloneSvg($('#plate'), styleText());
  download(new Blob([svgText], { type: 'image/svg+xml' }), `${baseName()}.svg`);
}

function exportPng() {
  const svgText = toStandaloneSvg($('#plate'), styleText());
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
  img.onload = () => {
    const scale = 2;
    const c = document.createElement('canvas');
    c.width = state.size.width * scale;
    c.height = state.size.height * scale;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => { download(b, `${baseName()}.png`); URL.revokeObjectURL(url); });
  };
  img.onerror = () => { URL.revokeObjectURL(url); exportSvg(); };
  img.src = url;
}

// ----------------------------------------------------------------- URL state

function writeHash() {
  const p = new URLSearchParams();
  p.set('ion', state.ionId);
  p.set('mode', state.mode);
  if (state.medium !== 'standard') p.set('med', state.medium);
  if (state.scaleMode !== 'linear') p.set('scale', state.scaleMode);
  if (state.bandId !== 'all') p.set('band', state.bandId);
  if (state.labels !== 'strong') p.set('lab', state.labels);
  if (state.selection) p.set('sel', `${state.selection.type}|${state.selection.id}`);
  history.replaceState(null, '', `#${p.toString()}`);
}

function readHash() {
  if (!location.hash || location.hash.length < 2) return null;
  const p = new URLSearchParams(location.hash.slice(1));
  return {
    ion: p.get('ion'), mode: p.get('mode'), med: p.get('med'),
    scale: p.get('scale'), band: p.get('band'), lab: p.get('lab'),
    sel: p.get('sel'),
  };
}

function applyHash(h) {
  if (h.mode) state.mode = h.mode;
  if (h.med) state.medium = h.med;
  if (h.scale) state.scaleMode = h.scale;
  if (h.lab) state.labels = h.lab;
  if (h.band) {
    const b = BANDS.find((x) => x.id === h.band);
    if (b) {
      state.bandId = b.id;
      state.wlMin = b.min;
      state.wlMax = b.max === Infinity ? 1e9 : b.max;
    }
  }
  if (h.sel) {
    const [type, ...rest] = h.sel.split('|');
    state.selection = { type, id: rest.join('|') };
  }
}

boot().catch((err) => {
  console.error(err);
  $('#readout').innerHTML =
    `<p class="hint error">Could not load the atomic data.<br><br>
     This app reads JSON from <code>data/</code>, so it has to be served over
     HTTP rather than opened as a <code>file://</code> URL. From the project
     root run:<br><br><code>python3 serve.py</code><br><br>
     then open <code>http://localhost:8000/</code>.
     <br><br><small>${String(err)}</small></p>`;
});
