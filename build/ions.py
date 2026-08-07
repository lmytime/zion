"""Catalogue of ions built into the Grotrian diagram app.

Selection follows the spirit of Moore & Merrill (1968), NSRDS-NBS 23, *Partial
Grotrian Diagrams of Astrophysical Interest*: spectra whose lines are actually
seen in astronomical spectra.  Their monograph draws 39 and tabulates 90; this
covers the ones a working spectroscopist meets most often, from the Lyman series
to the iron-peak forest.

Fields
------
id           slug used for the JSON filename and the URL hash
spectrum     NIST ASD spectrum name ("He I")
element      full element name
Z            atomic number
charge       ionic charge (0 for neutral)
group        heading used in the ion picker
hydrogenic   one-electron spectrum -> the app offers the Moore & Merrill
             principal-quantum-number "series" layout
max_n        drop levels whose outer electron has n greater than this
max_terms    keep at most this many terms (lowest in energy) per diagram
min_aki      drop *permitted* transitions weaker than this Einstein A (s^-1);
             forbidden lines have their own, far lower, floor in build_data.py
             because [O III] 5007 radiates at 0.02 s^-1 and still dominates a
             planetary nebula
blurb        one-line note shown under the ion title
"""

# Caps that suit a given class of spectrum, so the entries below stay readable.
SIMPLE = dict(max_n=9, max_terms=44)      # one valence electron
LIGHT = dict(max_n=8, max_terms=44)       # p-shell ions, CNO and friends
COMPLEX = dict(max_n=9, max_terms=52)     # iron peak and other open d shells

IONS = [
    # ---------------------------------------------------------- H and He
    dict(
        id="h_i", spectrum="H I", element="Hydrogen", Z=1, charge=0,
        group="Hydrogen & helium", hydrogenic=True,
        max_n=9, max_terms=60, min_aki=1.0e2,
        blurb="The Lyman, Balmer, Paschen, Brackett, Pfund and Humphreys "
              "series. Hα and Lyα are the two most-observed lines in astronomy.",
    ),
    dict(
        id="he_i", spectrum="He I", element="Helium", Z=2, charge=0,
        group="Hydrogen & helium", hydrogenic=False,
        max_n=8, max_terms=64, min_aki=1.0e4,
        blurb="Singlets and triplets barely talk to each other, so He I behaves "
              "as two nearly separate atoms — parahelium and orthohelium.",
    ),
    dict(
        id="he_ii", spectrum="He II", element="Helium", Z=2, charge=1,
        group="Hydrogen & helium", hydrogenic=True,
        max_n=9, max_terms=60, min_aki=1.0e2,
        blurb="Hydrogenic, so every level scales as Z²=4. λ4686 (n=4→3) is the "
              "classic marker of a hard ionizing continuum.",
    ),

    # ------------------------------------------ lithium-like resonance doublets
    dict(
        id="li_i", spectrum="Li I", element="Lithium", Z=3, charge=0,
        group="Lithium-like doublets", hydrogenic=False, min_aki=1.0e4, **SIMPLE,
        blurb="λ6708, the line that measures lithium depletion in cool stars and "
              "betrays accreted planets. Drawn on page 8 of the monograph.",
    ),
    dict(
        id="c_iv", spectrum="C IV", element="Carbon", Z=6, charge=3,
        group="Lithium-like doublets", hydrogenic=False, min_aki=1.0e5, **SIMPLE,
        blurb="The λλ1548,1550 doublet: the workhorse of quasar absorption "
              "spectroscopy and of hot stellar winds.",
    ),
    dict(
        id="n_v", spectrum="N V", element="Nitrogen", Z=7, charge=4,
        group="Lithium-like doublets", hydrogenic=False, min_aki=1.0e5, **SIMPLE,
        blurb="λλ1238,1242. With C IV and O VI it traces gas hot enough to be "
              "collisionally ionised.",
    ),
    dict(
        id="o_vi", spectrum="O VI", element="Oxygen", Z=8, charge=5,
        group="Lithium-like doublets", hydrogenic=False, min_aki=1.0e5, **SIMPLE,
        blurb="λλ1032,1038, peaking near 3×10⁵ K — the standard probe of the "
              "warm-hot intergalactic medium.",
    ),

    # -------------------------------------------- alkali-like resonance doublets
    dict(
        id="na_i", spectrum="Na I", element="Sodium", Z=11, charge=0,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e4, **SIMPLE,
        blurb="The D lines λλ5890,5896 — the strongest feature of the cool "
              "interstellar medium and of late-type stellar atmospheres.",
    ),
    dict(
        id="mg_ii", spectrum="Mg II", element="Magnesium", Z=12, charge=1,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e4, **SIMPLE,
        blurb="h & k at λλ2803,2796. Moore & Merrill draw this spectrum on "
              "page 10; the app reproduces that column layout.",
    ),
    dict(
        id="al_iii", spectrum="Al III", element="Aluminium", Z=13, charge=2,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e5, **SIMPLE,
        blurb="λλ1855,1863, an ionization diagnostic in damped Lyman-α systems "
              "and in the winds of hot stars.",
    ),
    dict(
        id="si_iv", spectrum="Si IV", element="Silicon", Z=14, charge=3,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e5, **SIMPLE,
        blurb="λλ1394,1403, formed in the transition region of the Sun and in "
              "the winds of hot stars.",
    ),
    dict(
        id="k_i", spectrum="K I", element="Potassium", Z=19, charge=0,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e4, **SIMPLE,
        blurb="λλ7665,7699, a diffuse-cloud tracer and, in brown dwarfs, a "
              "pressure-broadened wing that swallows the whole red spectrum.",
    ),
    dict(
        id="ca_ii", spectrum="Ca II", element="Calcium", Z=20, charge=1,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e3, **SIMPLE,
        blurb="H & K at λλ3968,3934, the infrared triplet, and the forbidden "
              "[Ca II] λλ7291,7324 drawn dot-dashed in the book.",
    ),
    dict(
        id="sr_ii", spectrum="Sr II", element="Strontium", Z=38, charge=1,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e4, **SIMPLE,
        blurb="λλ4078,4216. With Ba II it anchors the s-process abundance "
              "pattern in chemically peculiar stars.",
    ),
    dict(
        id="ba_ii", spectrum="Ba II", element="Barium", Z=56, charge=1,
        group="Alkali-like doublets", hydrogenic=False, min_aki=1.0e4, **SIMPLE,
        blurb="λ4554 and λ6497 — the defining lines of barium stars and a "
              "standard neutron-capture diagnostic.",
    ),

    # ------------------------------------------------------ carbon, nitrogen, oxygen
    dict(
        id="c_i", spectrum="C I", element="Carbon", Z=6, charge=0,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="The λ1656 multiplet and the fine-structure ground term whose "
              "populations measure pressure in diffuse molecular clouds.",
    ),
    dict(
        id="c_ii", spectrum="C II", element="Carbon", Z=6, charge=1,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λλ1334,1335 in absorption and the 158 µm fine-structure line "
              "that is the main coolant of the neutral interstellar medium.",
    ),
    dict(
        id="c_iii", spectrum="C III", element="Carbon", Z=6, charge=2,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λ977 and the C III] λ1909 intercombination line used as a "
              "density diagnostic in nebulae and active galaxies.",
    ),
    dict(
        id="n_i", spectrum="N I", element="Nitrogen", Z=7, charge=0,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="The λ1200 resonance triplet, a standard nitrogen abundance "
              "probe along interstellar sightlines.",
    ),
    dict(
        id="n_ii", spectrum="N II", element="Nitrogen", Z=7, charge=1,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[N II] λλ6548,6583 flank Hα and, with [S II], separate "
              "star-forming galaxies from active nuclei on the BPT diagram.",
    ),
    dict(
        id="n_iii", spectrum="N III", element="Nitrogen", Z=7, charge=2,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λλ989,991 and the λ4640 emission complex that marks the "
              "nitrogen-sequence Wolf-Rayet stars.",
    ),
    dict(
        id="n_iv", spectrum="N IV", element="Nitrogen", Z=7, charge=3,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λ765 in resonance and the N IV] λ1486 intercombination line; the "
              "λ3480 complex marks the hottest nitrogen-sequence Wolf-Rayet stars.",
    ),
    dict(
        id="o_i", spectrum="O I", element="Oxygen", Z=8, charge=0,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="The λ7774 triplet used as a stellar abundance diagnostic, plus "
              "the forbidden [O I] λλ6300,6364 airglow and shock lines.",
    ),
    dict(
        id="o_ii", spectrum="O II", element="Oxygen", Z=8, charge=1,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[O II] λλ3726,3729 — the resolved pair whose ratio is the "
              "classic electron-density meter for H II regions.",
    ),
    dict(
        id="o_iii", spectrum="O III", element="Oxygen", Z=8, charge=2,
        group="Carbon, nitrogen, oxygen", hydrogenic=False, min_aki=1.0e-3,
        max_n=6, max_terms=40,
        blurb="The nebular pair [O III] λλ4959,5007 and the auroral λ4363 that "
              "together give the classic electron-temperature diagnostic.",
    ),

    # ------------------------------------------------------- nebular diagnostics
    dict(
        id="ne_iii", spectrum="Ne III", element="Neon", Z=10, charge=2,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ne III] λ3869, a high-excitation nebular line and a favourite "
              "of high-redshift emission-line surveys.",
    ),
    dict(
        id="ne_v", spectrum="Ne V", element="Neon", Z=10, charge=4,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ne V] λ3426 needs 97 eV to make, so its presence is taken as "
              "evidence of an accreting black hole.",
    ),
    dict(
        id="s_ii", spectrum="S II", element="Sulphur", Z=16, charge=1,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[S II] λλ6716,6731 — the other standard density diagnostic, and "
              "the line ratio that identifies supernova remnants.",
    ),
    dict(
        id="s_iii", spectrum="S III", element="Sulphur", Z=16, charge=2,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[S III] λλ9069,9531 in the near infrared, with the auroral "
              "λ6312 giving a second temperature handle.",
    ),
    dict(
        id="ar_iii", spectrum="Ar III", element="Argon", Z=18, charge=2,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ar III] λ7136, a well-behaved abundance indicator because argon "
              "is a noble gas and never locks into dust.",
    ),
    dict(
        id="ar_iv", spectrum="Ar IV", element="Argon", Z=18, charge=3,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ar IV] λλ4711,4740, a density diagnostic that works in the "
              "high-excitation zones where [S II] has already gone.",
    ),

    # ---------------------------------------------------------------- iron peak
    dict(
        id="ca_i", spectrum="Ca I", element="Calcium", Z=20, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λ4227, one of the strongest lines in the spectrum of a cool "
              "star and a sensitive surface-gravity indicator.",
    ),
    dict(
        id="sc_ii", spectrum="Sc II", element="Scandium", Z=21, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Drawn on page 40 of the monograph. Its lines are narrow and "
              "sharp, which makes them useful for stellar rotation work.",
    ),
    dict(
        id="ti_ii", spectrum="Ti II", element="Titanium", Z=22, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="A dense optical forest in cool stars, and a standard "
              "iron-peak abundance comparison for Fe II.",
    ),
    dict(
        id="cr_ii", spectrum="Cr II", element="Chromium", Z=24, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ2056,2062,2066 in the ultraviolet, used with Zn II to measure "
              "dust depletion in damped Lyman-α systems.",
    ),
    dict(
        id="mn_ii", spectrum="Mn II", element="Manganese", Z=25, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="The λλ2576,2594,2606 triplet. Manganese tracks the delayed "
              "contribution of type Ia supernovae to galactic chemistry.",
    ),
    dict(
        id="fe_i", spectrum="Fe I", element="Iron", Z=26, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e6, **COMPLEX,
        blurb="The single richest spectrum in stellar astrophysics: thousands "
              "of lines, and the reference against which metallicity is defined.",
    ),
    dict(
        id="fe_ii", spectrum="Fe II", element="Iron", Z=26, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Thousands of lines blanket the UV spectrum of almost every "
              "cool star and galaxy. Only the strongest multiplets are drawn.",
    ),
    dict(
        id="fe_iii", spectrum="Fe III", element="Iron", Z=26, charge=2,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Dominant in the ionized zones of hot-star winds and nebulae; "
              "drawn on page 60 of the monograph.",
    ),
    dict(
        id="ni_ii", spectrum="Ni II", element="Nickel", Z=28, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ1741,1751 and friends, a standard depletion probe in "
              "interstellar and intergalactic absorbers.",
    ),

    # ---------------------------------------------------- other metals of interest
    dict(
        id="mg_i", spectrum="Mg I", element="Magnesium", Z=12, charge=0,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="The b lines λλ5167,5173,5184 — a gravity diagnostic and one of "
              "the broadest features in a solar-type spectrum.",
    ),
    dict(
        id="al_ii", spectrum="Al II", element="Aluminium", Z=13, charge=1,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λ1670, among the strongest interstellar absorption lines in the "
              "ultraviolet, and λ1855 in its ionized partner Al III.",
    ),
    dict(
        id="si_ii", spectrum="Si II", element="Silicon", Z=14, charge=1,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λλ1260,1304,1526,1808 span two decades in strength, which makes "
              "silicon usable across an enormous range of column density.",
    ),
    dict(
        id="si_iii", spectrum="Si III", element="Silicon", Z=14, charge=2,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λ1206, one of the strongest lines in the far ultraviolet and a "
              "sensitive tracer of warm ionized gas around galaxies.",
    ),
    dict(
        id="zn_ii", spectrum="Zn II", element="Zinc", Z=30, charge=1,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λλ2026,2062. Zinc barely depletes onto dust, so it reads the "
              "true metallicity of a damped Lyman-α system.",
    ),

    # ------------------------------------------------- mid-infrared nebular
    # Their headline lines are fine-structure splittings inside the ground
    # term, which is why they only became worth adding once those were kept.
    dict(
        id="ne_ii", spectrum="Ne II", element="Neon", Z=10, charge=1,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ne II] 12.81 µm, the brightest mid-infrared nebular line and a "
              "standard star-formation tracer for Spitzer and JWST.",
    ),
    dict(
        id="o_iv", spectrum="O IV", element="Oxygen", Z=8, charge=3,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="[O IV] 25.89 µm needs 55 eV to make, so with [Ne V] it separates "
              "an accreting black hole from a starburst. O IV] λ1401 in the UV.",
    ),
    dict(
        id="s_iv", spectrum="S IV", element="Sulphur", Z=16, charge=3,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[S IV] 10.51 µm, which with [S III] and [Ne II] fixes the "
              "ionization parameter of a mid-infrared H II region.",
    ),
    dict(
        id="ar_ii", spectrum="Ar II", element="Argon", Z=18, charge=1,
        group="Nebular diagnostics", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ar II] 6.99 µm. Argon is a noble gas and never locks into "
              "dust, so its abundance is read straight.",
    ),

    # ------------------------------------------------ coronal & high ionization
    dict(
        id="o_v", spectrum="O V", element="Oxygen", Z=8, charge=4,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λ630 in resonance and the O V] λ1218 intercombination line, "
              "formed near 2.5×10⁵ K in the solar transition region.",
    ),
    dict(
        id="ne_iv", spectrum="Ne IV", element="Neon", Z=10, charge=3,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e4, **LIGHT,
        blurb="[Ne IV] λλ2422,2425, a high-excitation nebular pair that fills "
              "the ionization gap between [Ne III] and [Ne V].",
    ),
    dict(
        id="mg_x", spectrum="Mg X", element="Magnesium", Z=12, charge=9,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e5, **SIMPLE,
        blurb="λλ610,625, the lithium-like doublet of the million-degree solar "
              "corona and a standard SOHO/UVCS diagnostic.",
    ),
    dict(
        id="si_vi", spectrum="Si VI", element="Silicon", Z=14, charge=5,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e2, **LIGHT,
        blurb="[Si VI] 1.96 µm, the brightest near-infrared coronal line and a "
              "way to see an active nucleus through obscuring dust.",
    ),
    dict(
        id="si_x", spectrum="Si X", element="Silicon", Z=14, charge=9,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e2, **LIGHT,
        blurb="[Si X] 1.43 µm, needing 351 eV — among the highest-ionization "
              "lines reachable from the ground.",
    ),
    dict(
        id="fe_vii", spectrum="Fe VII", element="Iron", Z=26, charge=6,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e2, **COMPLEX,
        blurb="[Fe VII] λ6087, the classic optical coronal line of Seyfert "
              "nuclei and the marker of gas too hot for ordinary photoionization.",
    ),
    dict(
        id="fe_x", spectrum="Fe X", element="Iron", Z=26, charge=9,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e1, **COMPLEX,
        blurb="[Fe X] λ6374, the red coronal line — 10⁶ K gas, seen at solar "
              "eclipse and in active galaxies alike.",
    ),
    dict(
        id="fe_xi", spectrum="Fe XI", element="Iron", Z=26, charge=10,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e1, **COMPLEX,
        blurb="[Fe XI] λ7892, a coronal line whose ratio against [Fe X] λ6374 "
              "measures the temperature of the emitting plasma.",
    ),
    dict(
        id="fe_xiii", spectrum="Fe XIII", element="Iron", Z=26, charge=12,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e1, **COMPLEX,
        blurb="[Fe XIII] λλ10747,10798 in the near infrared — a density "
              "diagnostic for the corona and the target of coronal magnetometry.",
    ),
    dict(
        id="fe_xiv", spectrum="Fe XIV", element="Iron", Z=26, charge=13,
        group="Coronal & high ionization", hydrogenic=False, min_aki=1.0e1, **COMPLEX,
        blurb="[Fe XIV] λ5303, the green coronal line — the feature that in "
              "1869 was put down to a new element, 'coronium', for seventy years.",
    ),

    # ------------------------------------------------ photospheric neutrals
    dict(
        id="si_i", spectrum="Si I", element="Silicon", Z=14, charge=0,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="Drawn on page 26 of the monograph. λ3905 and the 1.06 µm "
              "multiplet anchor silicon abundances in cool stars.",
    ),
    dict(
        id="s_i", spectrum="S I", element="Sulphur", Z=16, charge=0,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="Page 34 of the monograph. The λ9212 triplet in the near infrared "
              "and λλ1807,1826 in the ultraviolet.",
    ),
    dict(
        id="al_i", spectrum="Al I", element="Aluminium", Z=13, charge=0,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λλ3944,3961 and the λλ6696,6698 doublet used for aluminium in "
              "globular-cluster stars, where it traces proton-capture burning.",
    ),
    dict(
        id="sc_i", spectrum="Sc I", element="Scandium", Z=21, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 42 of the monograph. Weak in the Sun but strong in cool "
              "giants, where it helps separate temperature from gravity.",
    ),
    dict(
        id="ti_i", spectrum="Ti I", element="Titanium", Z=22, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 46 of the monograph. Its many low-excitation lines make it "
              "one of the better thermometers for a cool photosphere.",
    ),
    dict(
        id="v_i", spectrum="V I", element="Vanadium", Z=23, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 50 of the monograph. Vanadium is strongly hyperfine-split, "
              "which broadens its lines and complicates abundance work.",
    ),
    dict(
        id="v_ii", spectrum="V II", element="Vanadium", Z=23, charge=1,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 48 of the monograph. The ionized stage dominates in warmer "
              "stars, where V I has largely disappeared.",
    ),
    dict(
        id="cr_i", spectrum="Cr I", element="Chromium", Z=24, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 54 of the monograph. λλ4254,4275,4290 are among the "
              "strongest metal lines in a solar-type spectrum.",
    ),
    dict(
        id="mn_i", spectrum="Mn I", element="Manganese", Z=25, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 58 of the monograph. The λ4030 triplet, hyperfine-split, "
              "tracks the delayed enrichment from type Ia supernovae.",
    ),
    dict(
        id="co_i", spectrum="Co I", element="Cobalt", Z=27, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Page 63 of the monograph. Cobalt follows iron closely, which "
              "makes departures from that ratio worth noticing.",
    ),
    dict(
        id="ni_i", spectrum="Ni I", element="Nickel", Z=28, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="Pages 64 and 65 of the monograph. Hundreds of measurable lines "
              "make nickel one of the best-determined iron-peak abundances.",
    ),
    dict(
        id="cu_i", spectrum="Cu I", element="Copper", Z=29, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ3247,3274 and λ5105. Copper's rise with metallicity is a test "
              "of how much of it comes from massive stars.",
    ),
    dict(
        id="zn_i", spectrum="Zn I", element="Zinc", Z=30, charge=0,
        group="Iron peak", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ4722,4810 and λ2139. Like Zn II it hardly depletes onto dust, "
              "so it reads the true metal content.",
    ),

    # ---------------------------------------------------- neutron capture
    dict(
        id="y_ii", spectrum="Y II", element="Yttrium", Z=39, charge=1,
        group="Neutron capture", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ4883,5087. With Zr II and Ba II it fixes the light end of the "
              "s-process distribution.",
    ),
    # Zr II is deliberately absent. NIST ASD carries 135 levels for it but its
    # line list is unclassified and unrated -- 207 rows, not one with a
    # transition probability or a level identification -- so there is nothing
    # to rank, draw or believe. The Zr II lines used in stellar work come from
    # Kurucz and VALD, which are outside this build's remit.
    dict(
        id="la_ii", spectrum="La II", element="Lanthanum", Z=57, charge=1,
        group="Neutron capture", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ3949,4086. Lanthanum against europium separates s-process "
              "from r-process enrichment in a metal-poor star.",
    ),
    dict(
        id="eu_ii", spectrum="Eu II", element="Europium", Z=63, charge=1,
        group="Neutron capture", hydrogenic=False, min_aki=1.0e5, **COMPLEX,
        blurb="λλ4129,6645 — almost purely r-process, and therefore the "
              "standard measure of neutron-star-merger enrichment.",
    ),

    # -------------------------------------------- interstellar absorption
    dict(
        id="ar_i", spectrum="Ar I", element="Argon", Z=18, charge=0,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λλ1048,1067. Argon ionizes easily, so a low Ar/H in a damped "
              "Lyman-α system is a sign of leaking ionizing photons.",
    ),
    dict(
        id="p_ii", spectrum="P II", element="Phosphorus", Z=15, charge=1,
        group="Other metals", hydrogenic=False, min_aki=1.0e5, **LIGHT,
        blurb="λ1152. Phosphorus barely depletes onto dust, so it gives an "
              "abundance uncomplicated by grain chemistry.",
    ),
]

BY_ID = {i["id"]: i for i in IONS}
