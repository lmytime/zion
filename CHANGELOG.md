# Changelog

Notable changes to ZIon. Versions follow [semantic versioning](https://semver.org).

## Unreleased

### Added

- **Metastable levels are marked** — a level rule set at part strength has no
  electric-dipole route down, so it holds population instead of emptying as
  fast as it fills, which is where the forbidden lines come from. Ca II 3d ²D,
  the 2p² ¹D and ¹S terms behind [O III] λλ4959,5007 and λ4363, and Fe II's 23
  low even-parity terms all read this way. Shown in the legend with a count,
  and reported in the term card.

  Worked out at build time from the *whole* ASD line list, including
  transitions ASD gives no rate for: whether a decay route exists is a separate
  question from whether anyone has measured it. Judging on the ranked list
  alone wrongly called S II's 3d levels metastable, because ASD lists
  3p³ ⁴S° → 3d ⁴D as an ordinary E1 transition but gives it no A value.

  The criterion is the strict one — no E1 decay at all — deliberately the same
  condition behind the dot-dashed line style, so marked levels and dot-dashed
  lines always agree. Levels that decay only by an intercombination line are
  therefore not marked (C III 2s2p ³P°, behind C III] λ1909), and a level whose
  only route down is two-photon is missed, since that is not a line and ASD
  does not list it (He I 2s ¹S).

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

[0.1.0]: https://preview.lmytime.com/zion
