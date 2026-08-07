// Controls and readouts.  Everything here writes into the shared state object
// and calls back into main.js to redraw.

import {
  displayWavelength, fmtWl, fmtWlShort, sci, cmToEv, wlToEv, bandOf,
  levelText, termText, prettyConfig, superscript, fmtLifetime, META_TAU,
  KINDS, MEDIA, BANDS,
} from './physics.js';
import { TOPN_ALL, isAllLines } from './layout.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of [].concat(children)) {
    if (c == null) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

// ------------------------------------------------------------------ ion picker

/** One flat list in periodic-table order, then by ionization stage. */
export function buildIonList(index, state, onPick) {
  const host = $('#ion-list');
  host.textContent = '';
  const ions = [...index.ions].sort((a, b) => (a.Z - b.Z) || (a.charge - b.charge));
  const ul = h('ul', { class: 'ion-ul' });
  for (const ion of ions) {
    const [sym, num] = ion.spectrum.split(' ');
    const li = h('li', {}, [
      h('button', {
        class: 'ion-btn', 'data-id': ion.id, type: 'button',
        onclick: () => onPick(ion.id),
        title: ion.blurb,
      }, [
        h('span', { class: 'ion-sym' }, [
          sym, h('i', { class: 'ion-num' }, num || ''),
        ]),
        h('span', { class: 'ion-meta' },
          `${ion.element} · IP ${ion.ionizationEnergy.toFixed(2)} eV`),
      ]),
    ]);
    li.dataset.keys = searchKeys(ion).join('\u0001');
    ul.appendChild(li);
  }
  host.appendChild(ul);
  markActive(state.ionId);
}

export function markActive(id) {
  $$('.ion-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.id === id);
  });
}

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8,
  ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15 };

/**
 * Every way somebody might name an ion.
 *
 * Spectroscopic notation is written with a space and a Roman numeral, but
 * nobody types it that way under pressure: "feii", "fe2", "fe 2" and "iron"
 * should all reach Fe II, and the numeral is the stage, not the charge, so
 * Fe II is iron-plus-one. The blurb goes in too, which is what lets a famous
 * wavelength — 5007, 1548 — find its ion.
 */
function searchKeys(ion) {
  const [sym, num = 'I'] = ion.spectrum.split(' ');
  const stage = ROMAN[num.toLowerCase()] ?? ion.charge + 1;
  return [
    ion.spectrum, `${sym}${num}`, `${sym}${stage}`, sym, ion.element,
    String(ion.Z), `+${ion.charge}`, ion.blurb,
  ].map((x) => String(x).toLowerCase());
}

const norm = (q) => q.toLowerCase().replace(/[\s._+-]/g, '');

/**
 * Rank the list against a query and reorder it, best first.
 *
 * `wavelengths` maps an ion id to its drawn wavelengths where they have been
 * fetched, so typing 6563 finds H I. It is only as complete as the background
 * prefetch, which is why it ranks below the name match rather than replacing
 * it: a name always works, a wavelength works once the data has arrived.
 */
export function filterIonList(query, wavelengths) {
  const raw = query.trim();
  const q = norm(raw);
  const ul = $('#ion-list .ion-ul');
  if (!ul) return true;
  const items = [...ul.children];

  if (!q) {
    items.forEach((li) => { li.hidden = false; li.style.order = ''; });
    $('#ion-list').classList.remove('is-empty');
    return true;
  }

  const num = /^\d{3,6}$/.test(raw.replace(/[^\d]/g, ''))
    ? parseFloat(raw.replace(/[^\d.]/g, '')) : NaN;

  let shown = 0;
  const scored = items.map((li, i) => {
    const keys = (li.dataset.keys || '').split('\u0001');
    const id = li.querySelector('.ion-btn')?.dataset.id;
    // 0 exact name, 1 name prefix, 2 name substring, 3 blurb, 4 wavelength
    let tier = 9;
    keys.forEach((k, ki) => {
      const nk = norm(k);
      const isBlurb = ki === keys.length - 1;
      if (!nk.includes(q)) return;
      if (isBlurb) tier = Math.min(tier, 3);
      else if (nk === q) tier = Math.min(tier, 0);
      else if (nk.startsWith(q)) tier = Math.min(tier, 1);
      else tier = Math.min(tier, 2);
    });
    if (tier === 9 && isFinite(num) && wavelengths) {
      const list = wavelengths.get(id);
      if (list && list.some((w) => Math.abs(w - num) < Math.max(1, num * 4e-4))) {
        tier = 4;
      }
    }
    return { li, tier, i };
  });

  scored.sort((a, b) => (a.tier - b.tier) || (a.i - b.i));
  scored.forEach((sc, rank) => {
    sc.li.hidden = sc.tier === 9;
    sc.li.style.order = String(rank);
    if (sc.tier !== 9) shown++;
  });
  $('#ion-list').classList.toggle('is-empty', shown === 0);
  return shown > 0;
}

// -------------------------------------------------------------------- controls

export function buildControls(state, onChange) {
  const host = $('#controls');
  host.textContent = '';

  host.appendChild(section('Spectral window', [
    segmented('band', BANDS.map((b) => ({ value: b.id, label: b.label })),
      state.bandId, (v) => {
        const b = BANDS.find((x) => x.id === v);
        state.bandId = v;
        state.wlMin = b.min;
        state.wlMax = b.max === Infinity ? 1e9 : b.max;
        onChange('band');
      }, 'wrap'),
    rangeRow('λ from', 'wlMin', state, onChange, { min: 0, step: 1 }),
    rangeRow('λ to', 'wlMax', state, onChange, { min: 0, step: 1 }),
  ]));

  host.appendChild(section('Line strength', [
    slider('Minimum A', 'minLogA', state, -5, 10, 0.25, onChange,
      (v) => `10${superscript(Math.round(v))} s⁻¹`),
    slider('Line count', 'topN', state, 4, TOPN_ALL, 1, onChange,
      (v) => (isAllLines(v) ? 'all lines' : `${v} strongest`)),
    segmented('rank', [
      { value: 'gf', label: 'rank by gf' },
      { value: 'aki', label: 'rank by A' },
    ], state.rankBy, (v) => { state.rankBy = v; onChange('rank'); }),
  ]));

  host.appendChild(section('Transition type', [
    h('div', { class: 'checks' }, Object.entries(KINDS).map(([k, meta]) =>
      check(k, meta.label, state.kinds[k], (on) => {
        state.kinds[k] = on;
        onChange('kinds');
      }, meta.rule))),
  ]));

  host.appendChild(section('Diagram', [
    segmented('scale', [
      { value: 'linear', label: 'Linear' },
      { value: 'rydberg', label: 'Rydberg' },
    ], state.scaleMode, (v) => { state.scaleMode = v; onChange('scale'); },
    null, 'Rydberg stretches the crowded region just below the ionization limit'),
    segmented('labels', [
      { value: 'strong', label: 'Key λ' },
      { value: 'all', label: 'All λ' },
      { value: 'none', label: 'None' },
    ], state.labels, (v) => { state.labels = v; onChange('labels'); }),
    segmented('medium', Object.entries(MEDIA).map(([k, m]) =>
      ({ value: k, label: m.label, title: m.note })),
    state.medium, (v) => { state.medium = v; onChange('medium'); }),
    slider('Highest n', 'maxN', state, 2, 10, 1, onChange, (v) => `n ≤ ${v}`),
    check('bare', 'Show terms with no drawn lines', state.showBareTerms,
      (on) => { state.showBareTerms = on; onChange('bare'); }),
  ]));
}

function section(title, children) {
  return h('section', { class: 'ctl' }, [
    h('h3', { class: 'ctl-title' }, title),
    ...children,
  ]);
}

function segmented(name, options, current, onPick, extraClass, hint) {
  const wrap = h('div', { class: `seg ${extraClass || ''}`, title: hint || '' });
  for (const o of options) {
    wrap.appendChild(h('button', {
      type: 'button', class: 'seg-btn' + (o.value === current ? ' is-on' : ''),
      'data-v': o.value, title: o.title || '',
      onclick: (e) => {
        [...wrap.children].forEach((c) => c.classList.remove('is-on'));
        e.currentTarget.classList.add('is-on');
        onPick(o.value);
      },
    }, o.label));
  }
  return wrap;
}

function slider(label, key, state, min, max, step, onChange, fmt) {
  const out = h('output', { class: 'slider-val' }, fmt(state[key]));
  const input = h('input', {
    type: 'range', min, max, step, value: state[key], class: 'slider',
    oninput: (e) => {
      state[key] = Number(e.target.value);
      out.textContent = fmt(state[key]);
      onChange(key);
    },
  });
  return h('label', { class: 'field' }, [
    h('span', { class: 'field-head' }, [
      h('span', { class: 'field-label' }, label), out,
    ]),
    input,
  ]);
}

function rangeRow(label, key, state, onChange, opts) {
  return h('label', { class: 'field field-inline' }, [
    h('span', { class: 'field-label' }, label),
    h('input', {
      type: 'number', class: 'num', value: state[key], ...opts,
      onchange: (e) => {
        const v = Number(e.target.value);
        if (isFinite(v)) { state[key] = v; state.bandId = 'custom'; onChange(key); }
      },
    }),
    h('span', { class: 'field-unit' }, 'Å'),
  ]);
}

function check(id, label, on, onToggle, hint) {
  return h('label', { class: 'check', title: hint || '' }, [
    h('input', {
      type: 'checkbox', checked: on,
      onchange: (e) => onToggle(e.target.checked),
    }),
    h('span', {}, label),
  ]);
}

/** Push slider/segment widgets back in sync after a state change from elsewhere. */
export function syncControls(state) {
  const host = $('#controls');
  const setSeg = (i, v) => {
    const seg = $$('.seg', host)[i];
    if (!seg) return;
    [...seg.children].forEach((c) => c.classList.toggle('is-on', c.dataset.v === v));
  };
  setSeg(0, state.bandId);
  setSeg(1, state.rankBy);
  setSeg(2, state.scaleMode);
  setSeg(3, state.labels);
  setSeg(4, state.medium);
  const nums = $$('input.num', host);
  if (nums[0]) nums[0].value = Math.round(state.wlMin);
  if (nums[1]) nums[1].value = Math.round(state.wlMax);
}

// --------------------------------------------------------------------- readout

export function showIonHeader(ion) {
  const [sym, num] = ion.spectrum.split(' ');
  $('#ion-title').innerHTML =
    `${sym}<i>${num || ''}</i>`;
  $('#ion-blurb').textContent = ion.blurb;
  $('#ion-facts').innerHTML = [
    ['Element', `${ion.element} (Z = ${ion.Z})`],
    ['Charge', ion.charge === 0 ? 'neutral' : `+${ion.charge}`],
    ['Ionization energy', `${ion.ionizationEnergy.toFixed(4)} eV`],
    ['Ionization limit', `${ion.ionizationLimit.toLocaleString('en-US',
      { maximumFractionDigits: 2 })} cm⁻¹`],
  ].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

export function showEmpty(msg) {
  $('#readout').innerHTML =
    `<p class="hint">${msg}</p>`;
}

/** Detail card for one multiplet. */
export function showMultiplet(m, ion, state) {
  const lo = m.lo, up = m.up;
  const d = displayWavelength(m.wl, state.medium);
  const other = d.medium === 'air'
    ? { wl: m.wl, medium: 'vac' }
    : { wl: displayWavelength(m.wl, 'air').wl, medium: 'air' };
  const dE = up.E - lo.E;

  const rows = [
    ['Wavelength', `${fmtWl(d.wl)} Å <em>${d.medium}</em>`],
    ['', `${fmtWl(other.wl)} Å <em>${other.medium}</em>`],
    ['Photon energy', `${wlToEv(m.wl).toFixed(4)} eV`],
    ['Wavenumber', `${dE.toLocaleString('en-US', { maximumFractionDigits: 2 })} cm⁻¹`],
    ['Region', bandOf(m.wl)],
    ['—'],
    ['A<sub>ki</sub>', `${sci(m.aki)} s⁻¹ <em>multiplet mean</em>`],
    ['strongest', `${sci(m.aki_max)} s⁻¹`],
    ['gf', sci(m.gf)],
    ['log gf', m.gf > 0 ? Math.log10(m.gf).toFixed(3) : '—'],
    ['f<sub>ik</sub>', sci(m.f)],
    ['—'],
    ['Type', `${KINDS[m.kind].label} · ${m.type}`],
    ['Selection rule', KINDS[m.kind].rule],
    ['Accuracy', m.acc || '—'],
    ['Components', String(m.n_components)],
  ];

  $('#readout').innerHTML = `
    <div class="card">
      <div class="card-kicker">Multiplet</div>
      <h2 class="card-title">${transitionTitle(lo, up)}</h2>
      <div class="card-lambda">${fmtWl(d.wl)} <span>Å</span></div>
      <dl class="spec">${rows.map(rowHtml).join('')}</dl>
      ${componentTable(m, state)}
      <p class="src">${lo.conf} ${lo.term} → ${up.conf} ${up.term}</p>
    </div>`;
}

function rowHtml(r) {
  if (r[0] === '—') return '<div class="spec-rule"></div>';
  return `<dt>${r[0]}</dt><dd>${r[1] ?? '—'}</dd>`;
}

function transitionTitle(lo, up) {
  return `${prettyConfig(lo.label)} ${termText(lo.term)}`
    + ` <span class="dash">–</span> `
    + `${prettyConfig(up.label)} ${termText(up.term)}`;
}

function componentTable(m, state) {
  if (!m.components?.length) return '';
  const rows = m.components.map((c) => {
    const d = displayWavelength(c.wl, state.medium);
    return `<tr>
      <td>${c.Ji || '—'}</td><td>${c.Jk || '—'}</td>
      <td class="n">${fmtWl(d.wl)}</td>
      <td class="n">${sci(c.aki)}</td>
      <td>${c.acc || ''}</td></tr>`;
  }).join('');
  const more = m.n_components > m.components.length
    ? `<p class="src">showing ${m.components.length} of ${m.n_components}</p>` : '';
  return `<details class="comps" open>
    <summary>Fine-structure components</summary>
    <table class="comp-table">
      <thead><tr><th>J<sub>i</sub></th><th>J<sub>k</sub></th>
        <th>λ (Å)</th><th>A<sub>ki</sub> (s⁻¹)</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table>${more}</details>`;
}

/**
 * Why a term is or is not metastable.  Two criteria, and the wording says
 * which one applied: parity blocks E1 outright, or the lifetime clears the
 * threshold nebular work uses.
 */
function metaVerdict(t) {
  if (!t.meta) {
    if (t.tau != null && t.tau < META_TAU) {
      return `no — decays in ${fmtLifetime(t.tau)}`;
    }
    return 'no';
  }
  if (t.A > 0) return `yes — lives ${fmtLifetime(t.tau)}, past 10 ms`;
  return 'yes — no electric-dipole route down';
}

/**
 * A Grotrian diagram of the term's own fine structure.
 *
 * The splitting is thousandths of an eV against a plate that spans tens, so
 * these transitions cannot be drawn where they belong — at that scale the
 * whole term is one rule. They get their own frame instead, at their own
 * scale, which is where [C II] 158 µm, [O III] 52 and 88 µm and the rest of
 * the far-infrared coolants actually live.
 */
function fineStructureSvg(t, state) {
  const levels = [...t.levels].sort((a, b) => a.E - b.E);
  if (levels.length < 2 || !t.fs?.length) return '';

  const W = 258;
  const rowH = 30;
  const H = Math.max(96, levels.length * rowH + 46);
  const top = 30;
  const bot = H - 22;
  const lo = levels[0].E;
  const hi = levels[levels.length - 1].E;
  const y = (e) => (hi > lo ? bot - (e - lo) / (hi - lo) * (bot - top) : bot);

  const x0 = 34;
  const x1 = W - 10;
  const rules = levels.map((l) => {
    const yy = y(l.E).toFixed(1);
    return `<line class="fsl" x1="${x0}" x2="${x1}" y1="${yy}" y2="${yy}"/>`
      + `<text class="fsj" x="${x0 - 6}" y="${+yy + 3.2}">${l.J ?? '—'}</text>`;
  }).join('');

  // One column per transition, tallest span first so the labels stagger.
  const lines = [...t.fs].sort((a, b) => (b.Ehi - b.Elo) - (a.Ehi - a.Elo));
  const step = (x1 - x0 - 16) / Math.max(1, lines.length);
  const drawn = lines.map((f, i) => {
    const xx = (x0 + 12 + step * (i + 0.5)).toFixed(1);
    const ya = y(f.Elo).toFixed(1);
    const yb = y(f.Ehi).toFixed(1);
    const { wl } = displayWavelength(f.wl, state.medium);
    return `<line class="fst" x1="${xx}" x2="${xx}" y1="${ya}" y2="${yb}"/>`
      + `<text class="fsw" x="${+xx + 3}" y="${+ya - 4}" `
      + `transform="rotate(-90 ${+xx + 3} ${+ya - 4})">${fmtWlShort(wl)}</text>`;
  }).join('');

  return `<svg class="fs-plate" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="Fine structure of the ${termText(t.term)} term">
      ${rules}${drawn}</svg>`;
}

function fineStructureTable(t, state) {
  if (!t.fs?.length) return '';
  const rows = t.fs.map((f) => {
    const d = displayWavelength(f.wl, state.medium);
    return `<tr><td>${f.Ji ?? '—'}</td><td>${f.Jk ?? '—'}</td>`
      + `<td class="n">${fmtWl(d.wl)}</td>`
      + `<td class="n">${sci(f.aki)}</td><td>${f.type}</td></tr>`;
  }).join('');
  return `<details class="comps" open>
    <summary>Fine structure — ${t.fs.length} transition${t.fs.length === 1 ? '' : 's'}</summary>
    ${fineStructureSvg(t, state)}
    <table class="comp-table">
      <thead><tr><th>J<sub>i</sub></th><th>J<sub>k</sub></th>
        <th>λ (Å)</th><th>A<sub>ki</sub> (s⁻¹)</th><th></th></tr></thead>
      <tbody>${rows}</tbody></table></details>`;
}

/** Detail card for one term. */
export function showTerm(t, ion, state, connected) {
  const rows = [
    ['Configuration', t.conf],
    ['Term', termText(t.term)],
    ['Energy', `${t.E.toLocaleString('en-US', { maximumFractionDigits: 3 })} cm⁻¹`],
    ['', `${cmToEv(t.E).toFixed(5)} eV`],
    ['Above limit', `${(ion.ionizationEnergy - cmToEv(t.E)).toFixed(4)} eV to ionize`],
    ['Statistical weight', `g = ${t.g}`],
    ['Parity', t.parity],
    ['Levels', String(t.levels.length)],
    ['—'],
    ['ΣA<sub>ki</sub>', t.A > 0
      ? `${sci(t.A)} s⁻¹ <em>g-weighted</em>` : '— <em>no rated decay</em>'],
    ['Lifetime', fmtLifetime(t.tau)],
    ['Metastable', metaVerdict(t)],
  ];
  const lv = t.levels.map((l) => `<tr>
      <td>${l.J ?? '—'}</td><td class="n">${l.E.toLocaleString('en-US',
    { maximumFractionDigits: 3 })}</td><td class="n">${l.g}</td>
      <td class="n">${l.A > 0 ? sci(l.A) : '—'}</td>
      <td class="n">${fmtLifetime(l.tau)}</td></tr>`).join('');

  $('#readout').innerHTML = `
    <div class="card">
      <div class="card-kicker">Term</div>
      <h2 class="card-title">${prettyConfig(t.label)} ${termText(t.term)}</h2>
      <div class="card-lambda">${cmToEv(t.E).toFixed(3)} <span>eV</span></div>
      <dl class="spec">${rows.map(rowHtml).join('')}</dl>
      ${fineStructureTable(t, state)}
      <details class="comps" open>
        <summary>Levels</summary>
        <table class="comp-table">
          <thead><tr><th>J</th><th>E (cm⁻¹)</th><th>g</th>
            <th>ΣA (s⁻¹)</th><th>τ</th></tr></thead>
          <tbody>${lv}</tbody></table></details>
      <p class="src">${connected} drawn transition${connected === 1 ? '' : 's'} touch this term</p>
    </div>`;
}

/** Detail card for one n → n′ series member. */
export function showSeries(s, ion, state) {
  const d = displayWavelength(s.wl, state.medium);
  const rows = [
    ['Series', `${s.series}${s.greek ? ' ' + s.greek : ''}`],
    ['Transition', `n = ${s.upper} → ${s.lower}`],
    ['Wavelength', `${fmtWl(d.wl)} Å <em>${d.medium}</em>`],
    ['', `${fmtWl(s.wl)} Å <em>vac</em>`],
    ['Photon energy', `${wlToEv(s.wl).toFixed(4)} eV`],
    ['Region', bandOf(s.wl)],
    ['—'],
    ['A(n′→n)', `${sci(s.aki)} s⁻¹`],
    ['gf', sci(s.gf)],
    ['log gf', s.gf > 0 ? Math.log10(s.gf).toFixed(3) : '—'],
    ['Basis', s.basis === 'nist-total'
      ? 'NIST shell total' : `weighted over ${s.n_components} components`],
  ];
  $('#readout').innerHTML = `
    <div class="card">
      <div class="card-kicker">${s.series} series</div>
      <h2 class="card-title">n = ${s.upper} <span class="dash">→</span> ${s.lower}</h2>
      <div class="card-lambda">${fmtWl(d.wl)} <span>Å</span></div>
      <dl class="spec">${rows.map(rowHtml).join('')}</dl>
      <p class="src">A summed over l and averaged over the 2n′² sublevels of the upper shell.</p>
    </div>`;
}

export { $, $$, h };
