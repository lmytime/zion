# Changelog

Notable changes to ZIon. Versions follow [semantic versioning](https://semver.org).

## Unreleased

### Added

- **Ion data is prefetched** — once the first plate is up, the rest of the ions
  are pulled in the background four at a time, so switching costs a redraw
  rather than a round trip. Honours `Save-Data`: the whole set is about 3.4 MB,
  which is nothing on a desktop connection and quite a lot on a metered one.

  Two races come with it, both handled. Fetches are cached as promises, so a
  click landing mid-sweep joins the request already in flight instead of
  starting a second one; and each selection is stamped, so a slow load cannot
  land after a newer click and redraw the plate for an ion the reader has
  already left.

- **Deploy workflow** — `app/` is rsynced to the server over SSH when it
  changes on `main`, or on demand from the Actions tab. Checks the payload
  before touching the server, prunes files the repo no longer has, and warns if
  the host key is unverified. Host, user, key and path come from repository
  secrets.

## [0.1.1] — 2026-08-04

### Added

- **Metastable levels are marked** — a level drawn as a heavy bar cannot
  empty by an electric-dipole transition, so it holds population and radiates
  through the forbidden channels instead. Shown in the legend with a count.

  Decided on two criteria from the literature, because each covers a case the
  other cannot. Structural: *"all states of even parity located below the
  lowest state of odd parity are by definition metastable"* (FERRUM project) —
  parity blocks E1 outright, needs no transition data, cannot be misled by gaps
  in the line list, but is sufficient rather than necessary. Lifetime:
  τ_rad ≥ 10⁻² s, the nebular threshold, with τ = 1 / ΣA. A level whose only
  listed E1 route carries no rate is left unmarked, since the number that would
  settle it is the one that is missing.

  Cross-checked against a published count: FERRUM gives 62 metastable levels
  for Fe II; the parity rule on the NIST level list returns 63, the difference
  being the ground level itself.

- **Decay rates and lifetimes in the term panel** — ΣA and τ for the term and
  for each of its fine-structure levels. A term is not uniform: C III 2s2p ³P°
  spans four decades across its three levels, J = 0 with no decay route at all,
  J = 1 at 8.8 ms through C III] λ1909, and J = 2 at 193 s.

## [0.1.0] — 2026-08-04

First release.

### Diagrams

- **45 spectra**, from H I to Ba II, covering the ions met in stellar,
  nebular and interstellar spectroscopy: the hydrogenic series, the
  lithium-like and alkali-like resonance doublets, the CNO ions, the nebular
  forbidden diagnostics, the iron peak, and the ultraviolet absorbers.
- **Two plate styles**, both after Moore & Merrill (NSRDS–NBS 23, 1968): term
  columns grouped by multiplicity and orbital angular momentum, and the
  principal-quantum-number series plate for H I and He II with the Lyman,
  Balmer, Paschen, Brackett, Pfund and Humphreys bundles and their limits.
- **Line style carries the selection rule** — solid for allowed electric
  dipole, dashed for intercombination, dot-dashed for forbidden — with stroke
  weight tracking log gf.
- Energy is the primary axis, in eV, ruled on a 1-2-5 ladder that refines as
  the window narrows. Wavenumbers in cm⁻¹ run opposite.

### Interaction

- Hover to ink a line black and read its atomic data; click to pin. The panel
  expands a multiplet into its fine-structure components.
- Energy-window bar with two draggable end stops, ruled in eV.
- Line search that matches either the printed wavelength (`108` finds
  He I λ10830) or the transition designation (`3d` finds every line touching a
  3d level).
- Filters for spectral window, minimum Einstein A, line count, transition
  type, energy scale, label density and wavelength medium.
- SVG and PNG export; the SVG is self-contained. The URL hash carries the full
  view, so a plate is linkable.
- Fits any screen width, from desktop to phone.

### Data

- Built from the NIST Atomic Spectra Database, collapsing J-levels onto terms
  and fine-structure components onto multiplets the way the book does.
- `build/validate.py` checks **182 named lines** against accepted laboratory
  wavelengths, with the medium stated per line.

Three things in the pipeline are worth knowing, because each was a real bug
before it was a feature:

- ASD labels its wavelength column `obs_wl_vac` but serves the standard
  three-regime convention — vacuum below 2000 Å, air to 2 µm, vacuum above —
  and rejects an explicit medium parameter. Everything is stored in vacuum and
  converted for display.
- Forbidden and intercombination lines are ranked against their own kind and
  given their own strength floors. A single ranking buries [O III] λλ4959,5007
  at A = 0.02 s⁻¹ under every permitted transition in the ion.
- Hydrogenic shell-to-shell rates divide by the full 2n′² degeneracy, not just
  the sublevels that radiate, which is why A(2→1) of hydrogen is
  4.70 × 10⁸ s⁻¹ and not the 6.26 × 10⁸ s⁻¹ of 2p→1s alone.

[0.1.1]: https://preview.lmytime.com/zion
[0.1.0]: https://preview.lmytime.com/zion
