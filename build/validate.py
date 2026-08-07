#!/usr/bin/env python3
"""Regression test for the built JSON.

Every entry below is a line an astronomer would recognise on sight, checked
against its accepted laboratory wavelength.  Run this after any change to
build_data.py:

    python3 build/validate.py

The medium matters and is stated per line.  NIST ASD (and Moore & Merrill)
quote vacuum below 2000 A, air from 2000 to 20000 A, and vacuum again above
2 um; the UV line lists astronomers use for Fe II (Morton 2003) are vacuum
throughout, which is why the Fe II entries here are marked 'vac'.
"""

from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_data import vac_to_air  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "app", "data")

AIR, VAC = "air", "vac"

# (wavelength, medium, name)
CHECKS = {
    "h_i": [
        (1215.67, VAC, "Ly-alpha"), (1025.72, VAC, "Ly-beta"),
        (6562.79, AIR, "H-alpha"), (4861.35, AIR, "H-beta"),
        (4340.47, AIR, "H-gamma"), (4101.73, AIR, "H-delta"),
        (18751.0, AIR, "Paschen-alpha"), (12818.1, AIR, "Paschen-beta"),
        (21661.2, VAC, "Brackett-gamma"), (40522.6, VAC, "Brackett-alpha"),
    ],
    "he_i": [
        (584.334, VAC, "resonance 1s2-2p"), (537.03, VAC, "1s2-3p"),
        (10830.3, AIR, "2s3S-2p3P (10830)"), (20586.9, VAC, "2s1S-2p1P"),
        (5875.62, AIR, "D3"), (6678.15, AIR, "6678"), (4471.48, AIR, "4471"),
        (3888.65, AIR, "3889"), (5015.68, AIR, "5016"), (4026.19, AIR, "4026"),
        (7065.2, AIR, "7065"), (3187.7, AIR, "3188"), (4921.93, AIR, "4922"),
        (4713.1, AIR, "4713"), (3964.73, AIR, "3965"),
    ],
    "he_ii": [
        (303.78, VAC, "303.8"), (256.32, VAC, "256"), (1640.42, VAC, "1640"),
        (1215.13, VAC, "1215"), (1084.94, VAC, "1085"),
        (4685.7, AIR, "4686"), (3203.1, AIR, "3203"), (10123.6, AIR, "10124"),
    ],
    "c_iv": [
        (1548.19, VAC, "1548"), (1550.77, VAC, "1551"), (312.42, VAC, "312"),
        (5801.33, AIR, "5801"), (5811.98, AIR, "5812"),
    ],
    "n_v": [
        (1238.82, VAC, "1239"), (1242.80, VAC, "1243"),
        (4603.7, AIR, "4604"), (4619.9, AIR, "4620"),
    ],
    "o_vi": [
        (1031.91, VAC, "1032"), (1037.61, VAC, "1038"),
        (3811.3, AIR, "3811"), (3834.2, AIR, "3834"),
    ],
    "na_i": [
        (5889.95, AIR, "D2"), (5895.92, AIR, "D1"), (3302.37, AIR, "3302"),
        (8194.8, AIR, "8195"), (11381.5, AIR, "11382"), (5688.2, AIR, "5688"),
    ],
    "mg_ii": [
        (2795.53, AIR, "k"), (2802.70, AIR, "h"), (4481.2, AIR, "4481"),
        (2790.8, AIR, "2791"), (1239.93, VAC, "1240"), (9218.2, AIR, "9218"),
    ],
    "si_iv": [
        (1393.76, VAC, "1394"), (1402.77, VAC, "1403"),
        (4088.9, AIR, "4089"), (4116.1, AIR, "4116"),
    ],
    "ca_ii": [
        (3933.66, AIR, "K"), (3968.47, AIR, "H"),
        (8498.02, AIR, "IR triplet"), (8542.09, AIR, "IR triplet"),
        (8662.14, AIR, "IR triplet"), (3179.33, AIR, "3179"),
        (7291.47, AIR, "[Ca II] 7291"), (7323.89, AIR, "[Ca II] 7324"),
    ],
    "n_iv": [
        (765.147, VAC, "765 resonance"), (1486.496, VAC, "N IV] 1486"),
        (3478.71, AIR, "3479"), (1718.55, VAC, "1719"),
    ],
    "o_i": [
        (1302.17, VAC, "1302"), (1304.86, VAC, "1305"),
        (7771.94, AIR, "7772 triplet"), (8446.36, AIR, "8446"),
        (6300.30, AIR, "[O I] 6300"), (6363.78, AIR, "[O I] 6364"),
        (5577.34, AIR, "[O I] 5577"),
    ],
    "o_iii": [
        (5006.84, AIR, "[O III] 5007"), (4958.91, AIR, "[O III] 4959"),
        (4363.21, AIR, "auroral 4363"), (3132.79, AIR, "3133"),
        (1660.81, VAC, "1661"), (1666.15, VAC, "1666"), (833.74, VAC, "834"),
        (2320.95, AIR, "2321"),
    ],
    "fe_ii": [
        (2382.7642, VAC, "UV1 2382 (Morton)"), (2600.1729, VAC, "UV1 2600"),
        (2586.6500, VAC, "UV1 2587"), (2344.2139, VAC, "UV3 2344"),
        (2374.4612, VAC, "UV2 2374"),
    ],
    "li_i": [
        (6707.76, AIR, "Li 6708"), (6103.6, AIR, "6104"), (3232.6, AIR, "3233"),
    ],
    "al_iii": [
        (1854.72, VAC, "1855"), (1862.79, VAC, "1863"), (5696.6, AIR, "5697"),
    ],
    "k_i": [
        (7664.90, AIR, "7665"), (7698.96, AIR, "7699"), (4044.14, AIR, "4044"),
    ],
    "sr_ii": [
        (4077.71, AIR, "4078"), (4215.52, AIR, "4216"),
    ],
    "ba_ii": [
        (4554.03, AIR, "4554"), (4934.08, AIR, "4934"), (6141.71, AIR, "6142"),
    ],
    "c_i": [
        (1656.93, VAC, "1657"), (1560.31, VAC, "1560"), (9094.83, AIR, "9095"),
    ],
    "c_ii": [
        (1334.53, VAC, "1334"), (1335.71, VAC, "1336"), (2325.4, AIR, "C II] 2325"),
    ],
    "c_iii": [
        (977.02, VAC, "977"), (1908.73, VAC, "C III] 1909"), (4647.42, AIR, "4647"),
    ],
    "n_i": [
        (1199.55, VAC, "1200"), (1134.17, VAC, "1134"), (8683.4, AIR, "8683"),
    ],
    "n_ii": [
        (6583.45, AIR, "[N II] 6583"), (6548.05, AIR, "[N II] 6548"),
        (5754.59, AIR, "auroral 5755"), (1083.99, VAC, "1084"),
    ],
    "n_iii": [
        (989.80, VAC, "990"), (991.58, VAC, "992"), (4640.64, AIR, "4641"),
    ],
    "o_ii": [
        (3728.82, AIR, "[O II] 3729"), (3726.03, AIR, "[O II] 3726"),
        (7319.99, AIR, "auroral 7320"), (4649.13, AIR, "4649"),
    ],
    "ne_iii": [
        (3868.76, AIR, "[Ne III] 3869"), (3967.47, AIR, "[Ne III] 3967"),
    ],
    "ne_v": [
        (3425.87, AIR, "[Ne V] 3426"), (3345.83, AIR, "[Ne V] 3346"),
    ],
    "s_ii": [
        (6716.44, AIR, "[S II] 6716"), (6730.82, AIR, "[S II] 6731"),
        (1253.81, VAC, "1254"), (4068.60, AIR, "4069"),
    ],
    "s_iii": [
        (9530.62, AIR, "[S III] 9531"), (9068.62, AIR, "[S III] 9069"),
        (6312.06, AIR, "auroral 6312"), (1194.06, VAC, "1194"),
    ],
    "ar_iii": [
        (7135.79, AIR, "[Ar III] 7136"), (7751.11, AIR, "[Ar III] 7751"),
    ],
    "ar_iv": [
        (4711.37, AIR, "[Ar IV] 4711"), (4740.17, AIR, "[Ar IV] 4740"),
    ],
    "ca_i": [
        (4226.73, AIR, "4227"), (6162.17, AIR, "6162"),
    ],
    "sc_ii": [
        (4246.82, AIR, "4247"), (4400.39, AIR, "4400"),
    ],
    "ti_ii": [
        (3383.76, AIR, "3384"), (3361.21, AIR, "3361"), (4501.27, AIR, "4501"),
    ],
    "cr_ii": [
        (2056.256, VAC, "2056"), (2062.236, VAC, "2062"), (2066.164, VAC, "2066"),
    ],
    "mn_ii": [
        (2576.877, VAC, "2577"), (2594.499, VAC, "2594"), (2606.462, VAC, "2606"),
    ],
    "fe_i": [
        (3859.91, AIR, "3860"), (3719.93, AIR, "3720"), (5269.54, AIR, "5270"),
        (2484.02, AIR, "2484"),
    ],
    "fe_iii": [
        (4658.05, AIR, "[Fe III] 4658"), (1122.52, VAC, "1123"),
    ],
    # Most of the Ni II ultraviolet lines used in absorption work (1370, 1454,
    # 1709, 1741) are listed by ASD with no transition probability, so they
    # cannot be ranked and are not drawn.  These two carry A values.
    "ni_ii": [
        (1751.910, VAC, "1752"), (2217.170, VAC, "2217"),
    ],
    "mg_i": [
        (5183.60, AIR, "b1 5184"), (5172.68, AIR, "b2 5173"), (5167.32, AIR, "b4 5167"),
        (2852.9631, VAC, "2853 resonance"),
    ],
    "al_ii": [
        (1670.789, VAC, "1671"), (2669.15, AIR, "2669"),
    ],
    "si_ii": [
        (1260.422, VAC, "1260"), (1526.707, VAC, "1527"), (1808.013, VAC, "1808"),
        (6347.10, AIR, "6347"),
    ],
    # Si III] 1892 has no entry at all in the ASD Si III line list, so the
    # intercombination check for this ion uses 1206 and the 1113 triplet.
    "si_iii": [
        (1206.500, VAC, "1206"), (1113.23, VAC, "1113"),
    ],
    "zn_ii": [
        (2026.137, VAC, "2026"), (2062.660, VAC, "2063"),
    ],
    # --- fine structure inside a ground term: the far-infrared coolants -----
    # Quoted in vacuum, which is the convention past 2 um.
    "c_ii":   [(1577409.0, VAC, "[C II] 158 um")],
    "n_ii":   [(1218000.0, VAC, "[N II] 122 um"), (2053000.0, VAC, "[N II] 205 um")],
    "ne_ii":  [(128136.0, VAC, "[Ne II] 12.81 um")],
    "o_iv":   [(259130.0, VAC, "[O IV] 25.9 um"), (1067.83, VAC, "O IV 1068")],
    "s_iv":   [(105105.0, VAC, "[S IV] 10.51 um")],
    "ar_ii":  [(69853.0, VAC, "[Ar II] 6.985 um")],

    # --- coronal and high ionization ---------------------------------------
    "o_v":    [(629.73, VAC, "O V 630"), (1218.39, VAC, "O V] 1218")],
    "ne_iv":  [(2422.56, VAC, "[Ne IV] 2423"), (2425.14, VAC, "[Ne IV] 2425")],
    "mg_x":   [(609.79, VAC, "Mg X 610"), (624.94, VAC, "Mg X 625")],
    "si_vi":  [(19646.0, VAC, "[Si VI] 1.96 um")],
    "si_x":   [(14305.0, VAC, "[Si X] 1.43 um")],
    "fe_vii": [(6086.97, AIR, "[Fe VII] 6087")],
    "fe_x":   [(6374.51, AIR, "[Fe X] 6374 red coronal")],
    "fe_xi":  [(7891.94, AIR, "[Fe XI] 7892")],
    "fe_xiii": [(10746.80, AIR, "[Fe XIII] 10747"), (10797.95, AIR, "[Fe XIII] 10798")],
    "fe_xiv": [(5302.86, AIR, "[Fe XIV] 5303 green coronal")],

    # --- photospheric neutrals ---------------------------------------------
    "si_i":   [(3905.52, AIR, "Si I 3906"), (10827.09, AIR, "Si I 10827")],
    "s_i":    [(9212.86, AIR, "S I 9213"), (1807.31, VAC, "S I 1807")],
    "al_i":   [(3961.52, AIR, "Al I 3962"), (6696.02, AIR, "Al I 6696")],
    "sc_i":   [(3907.48, AIR, "Sc I 3907")],
    "ti_i":   [(4981.73, AIR, "Ti I 4982"), (5210.39, AIR, "Ti I 5210")],
    "v_i":    [(4379.24, AIR, "V I 4379")],
    "v_ii":   [(3093.11, AIR, "V II 3093")],
    "cr_i":   [(4254.33, AIR, "Cr I 4254"), (5206.04, AIR, "Cr I 5206")],
    "mn_i":   [(4030.75, AIR, "Mn I 4031"), (5394.67, AIR, "Mn I 5395")],
    "co_i":   [(3845.47, AIR, "Co I 3845")],
    "ni_i":   [(3414.76, AIR, "Ni I 3415")],
    "cu_i":   [(3247.54, AIR, "Cu I 3248"), (5105.54, AIR, "Cu I 5106")],
    "zn_i":   [(3345.01, AIR, "Zn I 3345"), (2138.57, AIR, "Zn I 2139")],

    # --- neutron capture ----------------------------------------------------
    "y_ii":   [(4883.68, AIR, "Y II 4884"), (5087.42, AIR, "Y II 5087")],
    "la_ii":  [(3949.10, AIR, "La II 3949"), (4086.71, AIR, "La II 4087")],
    "eu_ii":  [(4129.70, AIR, "Eu II 4130"), (3819.67, AIR, "Eu II 3820")],

    # --- interstellar absorption --------------------------------------------
    "ar_i":   [(1048.22, VAC, "Ar I 1048"), (1066.66, VAC, "Ar I 1067")],
    "p_ii":   [(4602.08, AIR, "P II 4602")],
}


def to_air(wl_vac: float) -> float:
    return vac_to_air(wl_vac)


def check_ion(ion_id: str, wants) -> tuple[int, int, list[str]]:
    with open(os.path.join(DATA, ion_id + ".json")) as fh:
        ion = json.load(fh)

    vac_pool = [c["wl"] for m in ion["multiplets"] for c in m["components"]]
    vac_pool += [s["wl"] for s in ion.get("series", [])]
    # Fine-structure lines hang off their term rather than sitting between two.
    vac_pool += [f["wl"] for t in ion["terms"] for f in t.get("fs", [])]
    air_pool = [to_air(w) for w in vac_pool]

    failures = []
    for wl, medium, name in wants:
        pool = air_pool if medium == AIR else vac_pool
        if not pool:
            failures.append(f"{name}: no lines at all")
            continue
        hit = min(pool, key=lambda h: abs(h - wl))
        # ASD quotes the far-infrared fine-structure lines to four or five
        # significant figures, and its ground-term splittings can differ from
        # the astronomical literature in the fourth digit. Loosen there; the
        # candidates inside one term are decades apart, so this still cannot
        # match the wrong line.
        tol = max(0.25, wl * (1.5e-3 if wl > 1e5 else 4e-5))
        if abs(hit - wl) >= tol:
            failures.append(
                f"{name}: want {wl:.3f} ({medium}), nearest {hit:.3f}, "
                f"off by {hit - wl:+.3f} A")
    return len(wants) - len(failures), len(wants), failures


def main() -> int:
    total = passed = 0
    bad_ions = 0
    for ion_id, wants in CHECKS.items():
        ok, n, failures = check_ion(ion_id, wants)
        total += n
        passed += ok
        spectrum = json.load(open(os.path.join(DATA, ion_id + ".json")))["spectrum"]
        status = "ok  " if not failures else "FAIL"
        print(f"{status} {spectrum:<7} {ok:>2}/{n}")
        for f in failures:
            print(f"       - {f}")
        bad_ions += bool(failures)

    print(f"\n{passed}/{total} reference lines reproduced across "
          f"{len(CHECKS)} ions")
    if bad_ions:
        print(f"{bad_ions} ion(s) failed")
        return 1
    print("all good")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
