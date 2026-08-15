# ZIon

**Grotrian diagrams of astrophysical interest.**
*Z* for atomic number, *Ion* for the rest.

**→ [preview.lmytime.com/zion](https://preview.lmytime.com/zion)**

[![License: MIT](https://img.shields.io/badge/license-MIT-black.svg)](LICENSE)
![Version](https://img.shields.io/badge/version-0.1.1-black.svg)
![Ions](https://img.shields.io/badge/ions-45-black.svg)
![Runtime dependencies](https://img.shields.io/badge/runtime%20deps-none-black.svg)

![The Mg II plate: term columns headed 2S, 2P-odd, 2D and 2F-odd, energy in eV up the left and wavenumber in cm-1 down the right, the resonance multiplet pinned in black, and a panel giving its wavelength in air and vacuum, Einstein A, gf and fine-structure components.](docs/zion.jpg)

<sub>Mg II with the 3s ²S – 3p ²P° resonance multiplet pinned — the h and k
lines, headed by k at λ2795.53. Solid lines are allowed, dot-dashed forbidden;
the panel expands a multiplet into its fine-structure components.</sub>

An interactive rebuild of Charlotte Moore and Paul Merrill's *Partial Grotrian
Diagrams of Astrophysical Interest* (NSRDS–NBS 23, 1968), with the atomic data
taken live from the NIST Atomic Spectra Database instead of hand-drafted.

Seventy-seven spectra, the ones whose lines you actually meet in astronomical
spectra:

| | |
|---|---|
| **Hydrogen & helium** | H I · He I · He II |
| **Lithium-like doublets** | Li I · C IV · N V · O VI |
| **Alkali-like doublets** | Na I · Mg II · Al III · Si IV · K I · Ca II · Sr II · Ba II |
| **Carbon, nitrogen, oxygen** | C I · C II · C III · N I · N II · N III · N IV · O I · O II · O III |
| **Nebular diagnostics** | Ne III · Ne V · S II · S III · Ar III · Ar IV · Ne II · O IV · S IV · Ar II |
| **Coronal & high ionization** | O V · Ne IV · Mg X · Si VI · Si X · Fe VII · Fe X · Fe XI · Fe XIII · Fe XIV |
| **Iron peak** | Ca I · Sc II · Ti II · Cr II · Mn II · Fe I · Fe II · Fe III · Ni II · Sc I · Ti I · V I · V II · Cr I · Mn I · Co I · Ni I · Cu I · Zn I |
| **Neutron capture** | Y II · La II · Eu II |
| **Other metals** | Mg I · Al II · Si II · Si III · Zn II · Si I · S I · Al I · Ar I · P II |

The picker lists them flat, in periodic-table order.

```bash
python3 serve.py
```

Then open <http://localhost:8000/>.

Everything published lives in **`app/`** — markup, styles, modules and the
atomic data JSON. It is self-contained and entirely static, so deploying is
pointing any host at that one folder; there is no build step and nothing to
install. `serve.py` serves `app/` at the root so local matches deployed exactly.
The only reason it needs HTTP rather than `file://` is that it fetches JSON.

## Reading a plate

Energy runs up the page and leads the plate: electron volts on the left, ruled
at round numbers, with the equivalent wavenumbers in cm⁻¹ opposite them on the
right. The axis never runs below the ground state.

Each short horizontal rule is a **term** — every fine-structure level sharing
one configuration and one term symbol, collapsed onto their statistically
weighted mean energy. Columns gather terms by multiplicity and orbital angular
momentum, highest multiplicity to the left. That is why He I splits visibly
into two halves: the triplets and singlets barely talk to each other, so
parahelium and orthohelium stand side by side as the nearly separate atoms they
behave like.

Every sloping line is a **multiplet**, and its style carries the selection rule,
following the book:

| style | meaning |
|---|---|
| solid | allowed electric dipole, ΔS = 0 |
| dashed | intercombination — electric dipole, ΔS ≠ 0 |
| dot-dashed | forbidden — magnetic dipole or electric quadrupole |

Transitions **inside** a term — between the J-levels of its fine structure —
cannot be drawn where they belong: the splitting is thousandths of an eV
against an axis spanning tens, so at that scale the whole term is one rule.
They get their own frame in the panel instead, at their own scale. That is
where the far-infrared coolants live: [C II] 158 µm, [O I] 63 and 145 µm,
[O III] 52 and 88 µm, [N II] 122 and 205 µm, [Si II] 34.8 µm, [Ne II] 12.8 µm
and the rest — 211 of them across 50 ions.

A level drawn as a heavy bar is **metastable**: it cannot empty by an
electric-dipole transition, so it holds population and radiates through the
forbidden channels instead. That is where the nebular lines come from — Ca II's
3d ²D behind [Ca II] λλ7291,7324, the 2p² ¹D and ¹S terms behind [O III]
λλ4959,5007 and λ4363, and Fe II's low even-parity terms behind its forest of
[Fe II] lines.

Two criteria appear in the literature, and the build uses both, because each
covers a case the other cannot:

- **Structural.** *"All states of even parity that are located below the lowest
  state of odd parity are by definition metastable"* — the
  [FERRUM project](https://arxiv.org/pdf/0910.0699). Electric dipole is blocked
  by parity outright, so this needs no transition data and cannot be misled by
  gaps in the line list. It is sufficient but not necessary: C III 2s2p ³P° has
  an odd-parity route down and is still long-lived, because what blocks it is
  spin, not parity.
- **Lifetime.** τ_rad ≥ 10⁻² s, the threshold nebular work uses, with
  τ = 1 / ΣA over every downward transition. This is the general definition,
  but it can only be applied where NIST gives rates for all the E1 routes out.

So: no E1 route listed → metastable structurally. E1 routes listed and all of
them rated → decide on the lifetime. An E1 route listed with no rate attached →
left unmarked, because the one number that would settle it is the one that is
missing.

The panel gives ΣA and τ for the term and for each of its fine-structure
levels, which is worth opening, because a term is not uniform. C III 2s2p ³P°
spans four decades across its three levels: J = 0 has no decay route at all,
J = 1 lives 8.8 ms through the C III] λ1909 intercombination line, and J = 2
lives 193 s. The term's own figures are the statistically weighted mean.

Checked against a published count: FERRUM gives 62 metastable levels for Fe II,
and the parity rule applied to the NIST level list returns 63 — the difference
being the ground level itself, which is not metastable but simply the ground
state.

Hydrogen and He II additionally offer the **series** plate of pages 4 and 5:
levels become whole n-shells, and each vertical bundle is one spectral series —
Lyman, Balmer, Paschen, Brackett, Pfund, Humphreys — closed by its dashed series
limit.

## Using it

- Every line rests in neutral grey. **Hover** inks one black and reads its
  atomic data; **click** pins it. Nothing else on the plate changes. The panel
  expands a multiplet into its fine-structure components.
- The **energy-window bar** down the left of the plate has two end stops,
  ruled in eV like the axis beside it. Drag either to close in on a region —
  helium and iron both keep their interesting structure in a narrow slice of the
  full range — or double-click the bar to open it out again. Arrow keys nudge a
  focused stop. The plate itself is a figure, not a canvas: it does not respond
  to scrolling or dragging.
- The **ion search** takes any way you might name one: `Fe II`, `feii`, `fe2`,
  `iron`, `26`. It also reads the blurbs, so `coronal` or `s-process` finds a
  family, and once the background prefetch has landed it matches wavelengths
  too — `5007` finds O III, `6563` finds H I.
- **find** matches either way. Type digits and it matches the printed
  wavelength first — `108` finds He I λ10830, not whatever sits nearest 108 Å —
  falling back to numeric proximity so the list is never empty. Type letters and
  it matches the transition instead: `3d` returns every line touching a 3d
  level. ↑/↓ and Enter, or click.
- The left rail is two independently scrolling panels: the ion list, sorted by
  element and searchable with `/`, and the controls below it — spectral window,
  minimum Einstein A, line count, transition type, energy scale, label density
  and wavelength medium.
- **SVG** / **PNG** export the current plate. The SVG is self-contained.
- The URL hash carries the full view, so a particular plate is linkable.
- Once the first plate is up, the remaining ions are fetched in the background,
  so switching is instant rather than a round trip. A reader whose browser is
  set to save data keeps the original fetch-on-click behaviour, since the whole
  set is about 3.4 MB.
- The page fits any width. Below about 1020 px the three columns stack into one
  scrolling document; below 560 px the plate drops its secondary wavenumber
  axis and scales its own type, rather than shrinking a desktop-sized diagram
  until the labels are unreadable.

### Defaults

The energy window opens fitted to the levels that actually carry a drawn line:

```
ymin = max(0,                lowest  drawn level − 0.1 eV)
ymax = min(ionization limit, highest drawn level + 0.1 eV)
```

Which levels those are depends on the filters, and that is the point. For 43 of
the 45 ions the ground state carries a line and the plate starts at zero. The
two exceptions are the ones where it does not: helium's resonance lines (584,
537, 522 Å) and He II's Lyman series (303, 256, 243 Å) all fall below the Lyman
edge and so are outside the default UV–OIR window, leaving nothing attached to
the ground state. Those plates open on **He I 19.7–24.6 eV**, 2s to 6f, and
**He II 40.7–54.4 eV**, n = 2 to the limit — the same crop Moore & Merrill use
for their zoomed singlet and triplet panels, and the only way the interesting
structure gets the whole page instead of a fifth of it.

Both bounds are clamps, not targets: the window fits the drawn levels and then
refuses to run past the ground state or the ionization limit, since neither has
structure to show beyond it. Fe II is the clearest gain — its drawn levels stop
at 7.8 eV against a 16.2 eV limit, so it recovers half its page.

One consequence worth knowing: because the highest drawn level is normally well
below the ionization limit, **the limit line and its ∞ marker sit off the top of
most plates by default**. Si II is the only one of the 45 that still shows it
without adjustment. The ionization energy is always in the facts panel, and
dragging the window's upper stop up brings the limit back into view.

The plate opens on the **UV–OIR** window, 912 Å to 25000 Å — the Lyman edge to
the near-infrared cut-off, which is what a real instrument sees — with **all**
lines that pass the filters drawn, the **Rydberg** energy scale, wavelengths
printed on the strongest lines only, and wavelengths in the **standard**
medium — vacuum below 2000 Å, air through the optical, vacuum again beyond
2 µm, the convention the book and NIST both use. *Air* and *Vacuum* force one
medium throughout.

### Two things worth knowing

**The energy scale.** *Rydberg*, the default, warps by the square root of the
binding energy, which spreads out the levels that otherwise pile up against the
ionization limit; under it a hydrogenic level sits at a height proportional to
1 − 1/n. It matters most where the first excited term already lies most of the
way to the limit — helium puts 2s ³S at 81% of its ionization limit, so a linear
plate spends four fifths of the page on empty ground-state gap. *Linear* is the
book's own scale and is one click away.

Because that warp compresses the ground-state end and opens out the approach to
the limit, no single tick spacing suits the whole axis at every zoom. The ruler
picks the finest rung of the 1-2-5 ladder — 5, 2, 1, 0.5, 0.2, 0.1 eV and on
down — whose tightest gap on the page is still legible, so every label is a
round number and the grid refines as you narrow the window: helium rules at
5 eV across the full plate and at 0.2 eV once you close in on the Rydberg
levels.

**Line ranking is per transition type.** An electric-dipole rate runs eight
decades above a magnetic-dipole one, so a single "strongest N" list would bury
[O III] λλ4959,5007 — among the brightest lines in a planetary nebula, at
A ≈ 0.02 s⁻¹ — under every permitted transition in the ion. Allowed,
intercombination and forbidden lines are therefore ranked separately, each
against its own kind. The two non-permitted classes are then cut by dynamic
range rather than by count: three decades below the strongest of their kind.
That keeps all three of O III's forbidden multiplets, which span only two
decades and all matter, while trimming Mg II's tail, which spans six and does
not.

## Data

Levels and lines come from the [NIST Atomic Spectra
Database](https://physics.nist.gov/asd). The build script collapses them the way
the book does:

```
levels (conf, term, J)  ->  terms (conf, term), statistically weighted
lines  (J_i -> J_k)     ->  multiplets (term_i -> term_k)
```

A multiplet keeps its individual components, so the app can expand one on
demand. Multiplet gf is Σ gᵢfᵢₖ over components; the quoted A is the
weight-averaged Σ gₖAₖᵢ / Σ gₖ.

Each of the three transition classes gets its own strength floor at build time.
Permitted lines are cut at the per-ion `min_aki`; forbidden lines at 10⁻⁵ s⁻¹;
and intercombination lines at 1 s⁻¹, because the semi-forbidden density
diagnostics — C III] λ1909, C II] λ2325 at A = 44 s⁻¹, O III] λλ1661,1666 — are
ordinary electric-dipole lines that merely break the spin rule, and a
permitted-line threshold throws all of them away.

For the hydrogenic series plates the shell-to-shell rate is
A(n′→n) = Σₖ gₖAₖᵢ / 2n′². The denominator is the **full** shell degeneracy, not
just the sublevels that radiate — metastable 2s carries statistical weight but
no rate, which is exactly why A(2→1) of hydrogen is 4.70 × 10⁸ s⁻¹ and not the
6.26 × 10⁸ s⁻¹ of 2p→1s alone.

### Wavelengths

Everything is stored in vacuum and converted for display with the Morton (2000)
index of refraction.

NIST ASD serves wavelengths in the standard three-regime convention — vacuum
below 2000 Å, air from 2000 Å to 2 µm, vacuum again above — regardless of its
CSV header, which always reads `obs_wl_vac`, and it rejects an explicit medium
parameter. `build_data.py` infers the regime from the value; `validate.py`
pins that down against known lines on both sides of both boundaries. This is
also the book's convention, and the app's default *Standard* setting. *Air* and
*Vacuum* override it if you would rather have one medium throughout.

## Deploying

Cloudflare Workers with static assets, deployed from GitHub by Workers Builds.
`app/` is already the finished site, so there is no build step: Cloudflare
uploads the directory and runs `wrangler deploy`.

The site keeps its published address at **preview.lmytime.com/zion**, which is
a *path* rather than a hostname — and that is the whole reason it runs on
Workers rather than Pages. A custom domain maps a host; it cannot map a path.
`worker/index.js` strips the `/zion` prefix before handing the request to the
asset server, so `/zion/js/main.js` resolves to `app/js/main.js`. It also
serves correctly with no prefix, so the `workers.dev` URL and any future custom
domain work without a second configuration.

Connecting it once, in the Cloudflare dashboard:

1. **Workers & Pages → Create → Workers → Connect to Git**, pick `lmytime/zion`
   on branch `main`.
2. Leave the **build command empty** and keep the deploy command
   `npx wrangler deploy`. Everything else is already in `wrangler.jsonc`.
3. Deploy. Wrangler creates the route `preview.lmytime.com/zion*` on the
   `lmytime.com` zone from the config — no dashboard route to add by hand.

Two things that will bite if they are wrong. `preview.lmytime.com` needs a
**proxied** DNS record on Cloudflare (orange cloud) or the route never sees the
request; the record may point at a dead origin, since the Worker answers
`/zion*` before the origin is consulted. And the account running the deploy
must hold the `lmytime.com` zone, or the route is rejected.

Locally:

```bash
npx wrangler dev          # the real Worker, at localhost:8787/zion/
python3 serve.py          # or just the static files, no Cloudflare involved
```

`app/_headers` sets the caching. Nothing is content-hashed — a rebuild reuses
every filename — so nothing may be cached immutably: the shell revalidates on
every load, code lasts ten minutes, and the atomic data an hour, which is where
a long cache actually pays given five megabytes of it are prefetched on first
load. Cloudflare compresses everything on the way out, which is what makes that
payload reasonable.

## Rebuilding the data## Rebuilding the data

```bash
python3 build/build_data.py            # all ions
python3 build/build_data.py he_i c_iv  # just these
python3 build/build_data.py --offline  # from build/cache/, no network
python3 build/validate.py              # regression test
```

The build writes into `app/data/`. Raw NIST responses are cached under
`build/cache/` — untracked, since it is 16 MB of CSV that the shipped JSON
already distils — so re-runs are free and, once populated, the build reproduces
without a network connection. To add an ion, append an entry to
`build/ions.py` and rebuild — the caps there control how much of the level and
line list survives into the shipped JSON.

`validate.py` checks 182 lines an astronomer would recognise on sight — Lyα, Hα,
the Na D lines, Ca II H & K and the infrared triplet, the [O II] and [S II]
density pairs, the [O III] and [N II] nebular lines, the Mg I b triplet, the
Fe II and Cr II and Mn II UV multiplets, the Li-like resonance doublets —
against their accepted laboratory wavelengths, with the medium stated per line.
Run it after any change to the build.

Three lines in the catalogue are deliberately absent because ASD tabulates no
transition probability for them and so they cannot be ranked: Ni II λ1370 and
λ1741, and Si III] λ1892, which has no ASD entry at all. `validate.py` records
each with a comment rather than quietly passing.

## Layout

```
app/                 everything that gets published — deploy this folder
  index.html
  css/style.css
  js/{main,layout,render,ui,physics}.js
  data/              one JSON per ion, plus index.json
                     (~3 MB, loaded one ion at a time)
build/               ions.py, build_data.py, validate.py, cache/
worker/index.js      strips the /zion prefix; the only server-side code
wrangler.jsonc       Cloudflare deployment: assets, route, no build step
reference/           NSRDS-NBS 23 (Moore & Merrill 1968)
serve.py             development server; serves app/ and sends no-store
```

Nothing outside `app/` is needed at runtime: `build/` regenerates the data,
`reference/` is the source monograph, `serve.py` is for development.

`layout.js` is pure geometry and holds no DOM; `render.js` draws; `physics.js`
owns every unit conversion. The two plate styles — term columns and hydrogenic
series — are separate layout functions over the same data.

## Licence

MIT — see [LICENSE](LICENSE).

That covers the software. The atomic data in `app/data/` is derived from the
NIST Atomic Spectra Database, and `reference/nbsnsrds23.pdf` is a National
Bureau of Standards publication; both are works of the U.S. Government and not
subject to copyright in the United States. NIST asks that the database be cited
when its data are used.

## Citing

If ZIon is useful in published work, please cite the database underneath it —
NIST asks that it be cited wherever its data are used:

> Kramida, A., Ralchenko, Yu., Reader, J. and NIST ASD Team, *NIST Atomic
> Spectra Database* (version 5), https://physics.nist.gov/asd,
> doi:10.18434/T4W30F

## Releases

Current version **0.1.1** (2026-08-04). See [CHANGELOG.md](CHANGELOG.md).

## Sources

- Moore, C. E. & Merrill, P. W. 1968, *Partial Grotrian Diagrams of
  Astrophysical Interest*, NSRDS–NBS 23. Reprint of Appendix A of Merrill,
  *Lines of the Chemical Elements in Astronomical Spectra*, Carnegie Inst.
  Washington Publ. 610, 1956.
- Kramida, A., Ralchenko, Yu., Reader, J. & NIST ASD Team, *NIST Atomic Spectra
  Database*, <https://physics.nist.gov/asd>.
- Morton, D. C. 2000, ApJS 130, 403 — the air/vacuum conversion.
