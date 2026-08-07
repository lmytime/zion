#!/usr/bin/env python3
"""Fetch atomic data from the NIST Atomic Spectra Database and bake it into the
static JSON the Grotrian diagram web app reads.

The app draws *multiplets between terms*, the way Moore & Merrill (1968) do, not
individual fine-structure components.  So this script does two aggregations:

  levels (conf, term, J)  ->  terms (conf, term), statistically weighted
  lines  (J_i -> J_k)     ->  multiplets (term_i -> term_k)

Individual components survive inside each multiplet so the app can expand one on
demand.

Usage
-----
    python3 build_data.py            # build every ion in ions.py
    python3 build_data.py he_i c_iv  # build just these
    python3 build_data.py --offline  # rebuild from the cache, no network

Raw NIST responses are cached under build/cache/ so re-runs are free and the
build is reproducible without a network connection.
"""

from __future__ import annotations

import csv
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ions import IONS, BY_ID  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, "cache")
OUT = os.path.join(ROOT, "app", "data")

ASD_LEVELS = "https://physics.nist.gov/cgi-bin/ASD/energy1.pl"
ASD_LINES = "https://physics.nist.gov/cgi-bin/ASD/lines1.pl"
USER_AGENT = "zion/0.1.1 (Grotrian diagram builder; https://preview.lmytime.com/zion)"

# A_ki [s^-1] = 6.6702e15 * (g_i/g_k) * f_ik / lambda_vac[A]^2
#   =>  g_i f_ik = 1.49919e-16 * lambda_vac[A]^2 * g_k * A_ki
GF_CONST = 1.4991938e-16

# Orbital angular momentum letters in spectroscopic order.
L_LETTERS = "SPDFGHIKLMNOQRTUVWXYZ"
ORBITALS = "spdfghiklmn"

# Forbidden multipole tags in ASD's "Type" column.  They combine -- [Ar IV]
# 4711 is listed as "M1+E2" -- so this is a substring test, not a set lookup.
FORBIDDEN_TYPES = ("M1", "E2", "M2", "E3", "M3", "2P", "HF")

# Both non-permitted classes need their own floor, far below the one that suits
# electric-dipole lines, or the ranking throws away exactly the transitions
# astronomers reach for:
#   forbidden        [O III] 5007 radiates at 2e-2 s^-1 and still dominates a
#                    planetary nebula
#   intercombination the semi-forbidden density diagnostics -- C III] 1909,
#                    C II] 2325 at 44 s^-1, O III] 1661,1666 -- are ordinary
#                    electric-dipole lines that merely break the spin rule
FORBIDDEN_MIN_AKI = 1.0e-5
INTERCOMB_MIN_AKI = 1.0

MAX_MULTIPLETS = 400


# --------------------------------------------------------------------------
# NIST ASD access
# --------------------------------------------------------------------------

def _get(url: str, params: dict, cache_name: str, offline: bool) -> str:
    path = os.path.join(CACHE, cache_name)
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            return fh.read()
    if offline:
        raise SystemExit(f"--offline but {cache_name} is not cached")

    os.makedirs(CACHE, exist_ok=True)
    full = url + "?" + urllib.parse.urlencode(params)
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(full, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=120) as resp:
                text = resp.read().decode("utf-8", errors="replace")
            break
        except Exception as exc:  # network hiccups are common against ASD
            last = exc
            time.sleep(2 + 3 * attempt)
    else:
        raise SystemExit(f"could not fetch {cache_name}: {last}")

    if "<html" in text[:400].lower():
        raise SystemExit(f"NIST returned HTML (not data) for {cache_name}; "
                         f"first line: {text.splitlines()[0][:120]}")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)
    time.sleep(1.0)  # be polite to NIST
    return text


def fetch_levels(spectrum: str, offline: bool) -> str:
    return _get(ASD_LEVELS, {
        "de": 0, "spectrum": spectrum, "units": 0, "format": 2, "output": 0,
        "page_size": 15, "multiplet_ordered": 0,
        "conf_out": "on", "term_out": "on", "level_out": "on",
        "unc_out": 1, "j_out": "on", "g_out": "on",
        "submit": "Retrieve Data",
    }, _slug(spectrum) + "_levels.csv", offline)


def fetch_lines(spectrum: str, offline: bool) -> str:
    return _get(ASD_LINES, {
        "spectra": spectrum, "limits_type": 0, "unit": 0, "de": 0,
        "format": 2, "line_out": 0, "en_unit": 0, "output": 0, "bibrefs": 1,
        "page_size": 15, "show_obs_wl": 1, "show_calc_wl": 1, "unc_out": 1,
        "order_out": 0, "show_av": 2, "tsb_value": 0, "A_out": 0,
        "intens_out": "on", "allowed_out": 1, "forbid_out": 1,
        "conf_out": "on", "term_out": "on", "enrg_out": "on",
        "J_out": "on", "g_out": "on",
        "submit": "Retrieve Data",
    }, _slug(spectrum) + "_lines.csv", offline)


def _slug(spectrum: str) -> str:
    return spectrum.lower().replace(" ", "_")


# --------------------------------------------------------------------------
# Parsing helpers
# --------------------------------------------------------------------------

def declean(value: str) -> str:
    """Undo the Excel-armouring ASD applies to CSV fields: ="1s.2p" -> 1s.2p."""
    v = (value or "").strip()
    if v.startswith('="') and v.endswith('"'):
        v = v[2:-1]
    return v.strip()


_NUM_RE = re.compile(r"-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?")


def parse_energy(raw: str):
    """ASD decorates energies: [123.4] predicted, (123.4) questionable,
    '123.4 +x' unknown offset, trailing letters for footnotes."""
    s = declean(raw)
    if not s:
        return None, ""
    flag = ""
    if "[" in s:
        flag = "predicted"
    elif "(" in s:
        flag = "questionable"
    if "+x" in s or "+y" in s:
        flag = flag or "offset"
    m = _NUM_RE.search(s.replace(",", ""))
    if not m:
        return None, flag
    return float(m.group(0)), flag


def parse_float(raw: str):
    s = declean(raw)
    if not s:
        return None
    m = _NUM_RE.search(s.replace(",", ""))
    return float(m.group(0)) if m else None


_TERM_RE = re.compile(r"^(?:([a-z])\s*)?(\d+)\s*([A-Z])(\*?)")
_JK_RE = re.compile(r"^(\d+)?\s*\[(\d+)(?:/(\d+))?\](\*?)")


def parse_term(raw: str):
    """Return (multiplicity, L index, parity, sortable label).

    Handles LS terms ('3P*', 'a6D', 'z6F*') and falls back gracefully for the
    J1K / jj notations ASD uses for heavier or highly excited configurations.
    """
    t = declean(raw)
    if not t or t in {"Limit", "---"}:
        return None
    m = _TERM_RE.match(t)
    if m:
        seniority, mult, letter, star = m.groups()
        if letter in L_LETTERS:
            return dict(mult=int(mult), L=L_LETTERS.index(letter),
                        letter=letter, parity="odd" if star else "even",
                        seniority=seniority or "", coupling="LS", raw=t)
    m = _JK_RE.match(t)
    if m:
        mult, num, den, star = m.groups()
        return dict(mult=int(mult) if mult else 0, L=-1, letter="",
                    parity="odd" if star else "even", seniority="",
                    coupling="JK", raw=t)
    return dict(mult=0, L=-1, letter="", parity="even", seniority="",
                coupling="other", raw=t)


def parse_g(raw: str):
    s = declean(raw)
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


_J_RE = re.compile(r"^(\d+)(?:/(\d+))?$")


def parse_j(raw: str):
    """'3/2' -> 1.5.  Returns None for anything ASD leaves ambiguous:
    unresolved groups ('0,1,2') and uncertain assignments
    ('9/2 or 11/2 or 13/2').  The g column carries the weight in those cases."""
    m = _J_RE.match(declean(raw))
    if not m:
        return None
    num, den = m.groups()
    return float(num) / float(den) if den else float(num)


def g_from_j(j):
    return None if j is None else 2.0 * j + 1.0


_CONF_PAREN = re.compile(r"\([^)]*\)")
_NL_RE = re.compile(r"(\d+)([spdfghiklmn])")


def outer_orbital(conf: str):
    """Shorthand label the book uses for a level: the outermost subshell.

    '1s.2p'          -> ('2p', 2, 1)
    '3d6.(5D).4s'    -> ('4s', 4, 0)
    '1s2'            -> ('1s2', 1, 0)
    '2s2.2p2'        -> ('2p2', 2, 1)
    """
    c = declean(conf)
    if not c:
        return "", None, None
    parts = [p for p in c.split(".") if p and not p.startswith("(")]
    parts = [_CONF_PAREN.sub("", p) for p in parts]
    parts = [p for p in parts if p]
    label = parts[-1] if parts else c
    m = _NL_RE.match(label)
    if m:
        return label, int(m.group(1)), ORBITALS.index(m.group(2))
    return label, None, None


def norm_key(conf: str, term: str) -> str:
    return f"{declean(conf).replace(' ', '')}|{declean(term).replace(' ', '')}"


def vac_to_air(wl_vac_A: float) -> float:
    """Morton (2000) index of refraction of standard air; the conversion used
    throughout modern atomic-line databases."""
    if wl_vac_A is None or wl_vac_A <= 0:
        return wl_vac_A
    s = 1.0e4 / wl_vac_A
    n = (1.0 + 8.34254e-5
         + 2.406147e-2 / (130.0 - s * s)
         + 1.5998e-4 / (38.9 - s * s))
    return wl_vac_A / n


def air_to_vac(wl_air_A: float) -> float:
    """Invert Morton (2000) by fixed-point iteration (converges in 2 passes)."""
    if wl_air_A is None or wl_air_A <= 0:
        return wl_air_A
    wl = wl_air_A * 1.000277
    for _ in range(4):
        wl = wl_air_A * (wl / vac_to_air(wl))
    return wl


# NIST ASD serves wavelengths in the standard three-regime spectroscopic
# convention -- vacuum below 2000 A, air from 2000 A to 20000 A, vacuum again
# above 2 um -- regardless of what its CSV header claims.  The header always
# reads "obs_wl_vac(A)" and passing an explicit medium parameter is rejected by
# the CGI, so the regime has to be inferred from the value itself.
#
# Verified on the air side against Na I D2 5889.951, Mg II h & k, Ca II H & K
# and the IR triplet, H-alpha 6562.79, He I D3 5875.62 and Fe II UV1 2382.037;
# on the lower vacuum side against C IV 1548.187, Si IV 1393.760 and
# O VI 1031.912; and on the upper vacuum side against He I 20586.92 (air
# 20581.3) and H I Brackett-gamma 21661.18 (air 21655.3).
#
# Everything below is stored in vacuum; the app converts for display.
AIR_LOW_A = 2000.0
AIR_HIGH_A = 20000.0


def in_air(wl_A: float) -> bool:
    return wl_A is not None and AIR_LOW_A <= wl_A < AIR_HIGH_A


def asd_to_vac(wl_A: float) -> float:
    if wl_A is None:
        return None
    return air_to_vac(wl_A) if in_air(wl_A) else wl_A


# --------------------------------------------------------------------------
# Level table -> terms
# --------------------------------------------------------------------------

def read_levels(csv_text: str):
    rows = list(csv.reader(io.StringIO(csv_text)))
    if not rows:
        return [], None
    header = [h.strip() for h in rows[0]]
    idx = {name: i for i, name in enumerate(header)}

    def col(row, *names):
        for n in names:
            i = idx.get(n)
            if i is not None and i < len(row):
                return row[i]
        return ""

    level_col = next((h for h in header if h.startswith("Level")), "Level (cm-1)")

    levels, limit = [], None
    for row in rows[1:]:
        if not row or all(not c.strip() for c in row):
            continue
        conf = declean(col(row, "Configuration"))
        term_raw = declean(col(row, "Term"))
        energy, flag = parse_energy(col(row, level_col))
        if energy is None:
            continue
        if term_raw == "Limit":
            if limit is None:
                limit = energy
            continue
        j = parse_j(col(row, "J"))
        g = parse_g(col(row, "g")) or g_from_j(j)
        if g is None:
            continue
        term = parse_term(term_raw)
        if term is None:
            continue
        levels.append(dict(conf=conf, term_raw=term_raw, term=term, J=j, g=g,
                           E=energy, flag=flag))
    return levels, limit


def build_terms(levels, limit, cfg):
    """Statistically-weighted collapse of J-levels onto terms."""
    buckets = {}
    for lv in levels:
        if limit is not None and lv["E"] >= limit:
            continue  # autoionising / doubly-excited: not drawn by the book
        key = norm_key(lv["conf"], lv["term_raw"])
        buckets.setdefault(key, []).append(lv)

    terms = {}
    for key, group in buckets.items():
        gtot = sum(x["g"] for x in group)
        if gtot <= 0:
            continue
        energy = sum(x["g"] * x["E"] for x in group) / gtot
        first = group[0]
        label, n, l = outer_orbital(first["conf"])
        t = first["term"]
        comps = sorted(
            ({"J": x["J"], "g": x["g"], "E": round(x["E"], 4)} for x in group),
            key=lambda x: (x["E"]),
        )
        terms[key] = dict(
            key=key,
            conf=first["conf"],
            term=first["term_raw"],
            label=label,
            n=n, l=l,
            mult=t["mult"], L=t["L"], Lletter=t["letter"],
            parity=t["parity"], coupling=t["coupling"], sen=t["seniority"],
            g=gtot,
            E=round(energy, 4),
            levels=comps,
            flag=first["flag"],
        )

    # n-cut, then keep the lowest-lying `max_terms` (always keeping the ground
    # term, which is the lowest by construction).
    max_n = cfg.get("max_n")
    if max_n:
        terms = {k: t for k, t in terms.items()
                 if t["n"] is None or t["n"] <= max_n}
    ordered = sorted(terms.values(), key=lambda t: t["E"])
    keep = ordered[: cfg.get("max_terms", 30)]
    return {t["key"]: t for t in keep}, ordered


# --------------------------------------------------------------------------
# Line table -> multiplets
# --------------------------------------------------------------------------

def read_lines(csv_text: str):
    rows = list(csv.reader(io.StringIO(csv_text)))
    if not rows:
        return []
    header = [h.strip() for h in rows[0]]
    idx = {name: i for i, name in enumerate(header)}

    obs_col = next((h for h in header if h.startswith("obs_wl")), None)
    ritz_col = next((h for h in header if h.startswith("ritz_wl")), None)

    def col(row, name):
        i = idx.get(name)
        return row[i] if (i is not None and i < len(row)) else ""

    out = []
    for row in rows[1:]:
        if not row or all(not c.strip() for c in row):
            continue
        if declean(row[0]).startswith(("obs_wl", "ritz_wl")):
            continue  # ASD repeats its header part-way through long lists
        aki = parse_float(col(row, "Aki(s^-1)"))
        if aki is None or aki <= 0:
            continue  # without an A value the transition cannot be ranked

        wl = parse_float(col(row, obs_col)) if obs_col else None
        source = "obs"
        if wl is None and ritz_col:
            wl = parse_float(col(row, ritz_col))
            source = "ritz"
        if wl is None or wl <= 0:
            continue
        wl = asd_to_vac(wl)  # store vacuum throughout

        ei, _ = parse_energy(col(row, "Ei(cm-1)"))
        ek, _ = parse_energy(col(row, "Ek(cm-1)"))
        ttype = declean(col(row, "Type")).upper()
        out.append(dict(
            wl=wl, wl_source=source, aki=aki,
            acc=declean(col(row, "Acc")),
            intens=declean(col(row, "intens")),
            Ei=ei, Ek=ek,
            conf_i=declean(col(row, "conf_i")), term_i=declean(col(row, "term_i")),
            J_i=declean(col(row, "J_i")),
            conf_k=declean(col(row, "conf_k")), term_k=declean(col(row, "term_k")),
            J_k=declean(col(row, "J_k")),
            g_i=parse_g(col(row, "g_i")), g_k=parse_g(col(row, "g_k")),
            type=ttype,
        ))
    return out


def read_transition_routes(csv_text: str):
    """Every transition ASD lists, whether or not it has an A value.

    read_lines() drops rows without one, because a line that cannot be ranked
    cannot be drawn.  Metastability is a different question: it asks whether a
    decay route *exists*, which an unmeasured line answers just as well as a
    measured one.  S II's 3d levels are the case in point -- ASD lists
    3p3 4S* -> 3d 4D as an ordinary E1 transition but gives it no rate, and
    judging on the ranked list alone would call those levels metastable when
    they plainly are not.
    """
    rows = list(csv.reader(io.StringIO(csv_text)))
    if not rows:
        return []
    header = [h.strip() for h in rows[0]]
    idx = {name: i for i, name in enumerate(header)}

    def col(row, name):
        i = idx.get(name)
        return row[i] if (i is not None and i < len(row)) else ""

    out = []
    for row in rows[1:]:
        if not row or all(not c.strip() for c in row):
            continue
        if declean(row[0]).startswith(("obs_wl", "ritz_wl")):
            continue
        ei, _ = parse_energy(col(row, "Ei(cm-1)"))
        ek, _ = parse_energy(col(row, "Ek(cm-1)"))
        out.append(dict(
            Ei=ei, Ek=ek,
            conf_i=declean(col(row, "conf_i")), term_i=declean(col(row, "term_i")),
            conf_k=declean(col(row, "conf_k")), term_k=declean(col(row, "term_k")),
            type=declean(col(row, "Type")).upper(),
            # Carried so a route can be told apart from an *unrated* route:
            # the distinction is what decides "long-lived" from "unknown".
            aki=parse_float(col(row, "Aki(s^-1)")),
        ))
    return out


def classify(ttype: str, mult_i: int, mult_k: int) -> str:
    """Moore & Merrill's three line styles."""
    if any(tag in ttype for tag in FORBIDDEN_TYPES):
        return "forbidden"          # dot-dashed
    if mult_i and mult_k and mult_i != mult_k:
        return "intercombination"   # dashed
    return "allowed"                # solid


# A level is metastable when it cannot empty by an electric-dipole transition,
# so it holds population and radiates instead through the forbidden channels.
# Two criteria appear in the literature and this uses both, because each covers
# a case the other cannot:
#
#   structural   "All states of even parity that are located below the lowest
#                state of odd parity are by definition metastable" (FERRUM
#                project, Hartman et al.).  E1 is blocked by parity outright,
#                so this needs no transition data at all and cannot be fooled
#                by gaps in the line list.  It is sufficient, not necessary:
#                C III 2s2p 3P* has an odd-parity route down and is still
#                long-lived, because what blocks it is spin rather than parity.
#
#   lifetime     tau_rad >= 10^-2 s, the threshold nebular work uses, where
#                tau = 1 / sum(A) over every downward transition.  This is the
#                general definition, but it can only be applied where ASD gives
#                rates for all the E1 routes out of the level.
#
# So: no E1 route listed -> metastable on the structural argument.  E1 routes
# listed and all of them rated -> decide on the lifetime.  An E1 route listed
# with no rate attached -> unknown, and left unmarked, because the one number
# that would settle it is the one that is missing.  That last case is real:
# ASD lists S II 3p3 4S* -> 3d 4D as an ordinary E1 transition and gives it no
# A value, and treating the absent rate as zero would call those levels
# metastable when they plainly are not.  The unknown verdict needs *every* E1
# route out to be unrated, because ASD sometimes carries a rated line and an
# unrated duplicate of it: C III] 1908.7 appears both ways, and reading only
# the second would throw away the rate that settles the question.
META_TAU = 1.0e-2  # seconds


def mark_metastable(terms, rated_lines, all_lines, find_term):
    """Attach total decay rate, radiative lifetime and metastability."""
    by_energy = {}
    for t in terms.values():
        for lv in t["levels"]:
            lv["A"] = 0.0
            by_energy.setdefault(round(lv["E"], 2), lv)

    # Total downward decay rate of each J-level: every rated transition it sits
    # at the top of.
    for ln in rated_lines:
        if not ln.get("aki") or ln["Ei"] is None or ln["Ek"] is None:
            continue
        lv = by_energy.get(round(max(ln["Ei"], ln["Ek"]), 2))
        if lv is not None:
            lv["A"] += ln["aki"]

    # Does an E1 route lead down, and is it rated?  Judged on every listed
    # transition, rated or not.
    e1_route, e1_rated, e1_unrated = set(), set(), set()
    for ln in all_lines:
        ki = find_term(ln["conf_i"], ln["term_i"], ln["Ei"])
        kk = find_term(ln["conf_k"], ln["term_k"], ln["Ek"])
        if ki is None or kk is None or ki == kk:
            continue
        hi = ki if terms[ki]["E"] > terms[kk]["E"] else kk
        if any(tag in ln["type"] for tag in FORBIDDEN_TYPES):
            continue
        e1_route.add(hi)
        (e1_rated if ln.get("aki") else e1_unrated).add(hi)

    lowest = {"even": None, "odd": None}
    for t in terms.values():
        cur = lowest.get(t["parity"])
        if cur is None or t["E"] < cur:
            lowest[t["parity"]] = t["E"]
    ground = min((t["E"] for t in terms.values()), default=0.0)

    for key, t in terms.items():
        gtot = sum(lv["g"] for lv in t["levels"]) or 1.0
        a = sum(lv["g"] * lv["A"] for lv in t["levels"]) / gtot
        t["A"] = sig_round(a)
        t["tau"] = sig_round(1.0 / a) if a > 0 else None

        opposite = lowest["odd" if t["parity"] == "even" else "even"]
        t["belowOpposite"] = opposite is None or t["E"] < opposite

        if t["E"] <= ground:
            t["meta"] = False            # the ground term, by convention
        elif key not in e1_route:
            t["meta"] = True             # no E1 route down at all
        elif key in e1_unrated and key not in e1_rated:
            t["meta"] = False            # every E1 route out is unrated
        else:
            t["meta"] = a > 0 and (1.0 / a) >= META_TAU

    for t in terms.values():
        for lv in t["levels"]:
            lv["tau"] = sig_round(1.0 / lv["A"]) if lv["A"] > 0 else None
            lv["A"] = sig_round(lv["A"])


def finish_fine_structure(terms):
    """Sort, thin and round the fine-structure lines gathered per term.

    They are magnetic-dipole or electric-quadrupole transitions between the
    J-levels of one term: [C II] 158 um, [O III] 52 and 88 um, [Si II] 34.8 um.

    No strength floor at all applies here, and that is deliberate.  A rate
    scales as nu^3, so a far-infrared line has a minute one -- [C II] 158 um
    radiates at 2.3e-6 s^-1, two hundred times under the floor that suits the
    optical forbidden lines -- and is nonetheless the brightest line in most
    star-forming galaxies, because the upper level sits a few hundred kelvin up
    and is kept populated by collisions.  Judging these on A would throw away
    exactly the lines worth having.
    """
    for t in terms.values():
        raw = t.pop("fs", [])
        seen, out = set(), []
        for ln in sorted(raw, key=lambda c: -c["aki"]):
            if not ln["aki"]:
                continue
            pair = (ln["J_i"], ln["J_k"])
            if pair in seen:
                continue
            seen.add(pair)
            lo = min(ln["Ei"], ln["Ek"]) if None not in (ln["Ei"], ln["Ek"]) else None
            hi = max(ln["Ei"], ln["Ek"]) if None not in (ln["Ei"], ln["Ek"]) else None
            out.append(dict(
                wl=round(ln["wl"], 4),
                aki=sig_round(ln["aki"]),
                Ji=ln["J_i"], Jk=ln["J_k"],
                Elo=round(lo, 4) if lo is not None else None,
                Ehi=round(hi, 4) if hi is not None else None,
                type=ln["type"] or "E1",
                acc=ln["acc"],
            ))
        out.sort(key=lambda c: c["wl"])
        t["fs"] = out


def build_multiplets(lines, terms, cfg, routes=None):
    by_energy = {}
    for t in terms.values():
        for lv in t["levels"]:
            by_energy.setdefault(round(lv["E"], 2), t["key"])

    def find_term(conf, term, energy):
        key = norm_key(conf, term)
        if key in terms:
            return key
        if energy is not None:
            hit = by_energy.get(round(energy, 2))
            if hit:
                return hit
        return None

    groups = {}
    unmatched = 0
    # A term is metastable when it has no electric-dipole route down: every
    # line leaving it downwards is a magnetic-dipole or electric-quadrupole
    # one, so it cannot empty quickly and instead accumulates population.  That
    # is exactly the condition behind Moore & Merrill's dot-dashed style, so
    # the marked levels and the dot-dashed lines always agree.  Judged on the
    # *whole* ASD line list, before any strength or window filtering, since
    # whether a level can decay is a fact about the atom, not about the plate.
    for ln in lines:
        ki = find_term(ln["conf_i"], ln["term_i"], ln["Ei"])
        kk = find_term(ln["conf_k"], ln["term_k"], ln["Ek"])
        if ki is None or kk is None:
            unmatched += 1
            continue
        if ki == kk:
            # Both ends on the same term: a fine-structure transition inside it.
            # These cannot be drawn as a line on the plate — the splitting is
            # thousandths of an eV, invisible against an axis that spans tens —
            # but they are the far-infrared coolants of the interstellar medium
            # and the lines current infrared facilities are built around, so
            # they are kept on the term and drawn there at their own scale.
            terms[ki].setdefault("fs", []).append(ln)
            continue
        lo, hi = (ki, kk) if terms[ki]["E"] <= terms[kk]["E"] else (kk, ki)
        groups.setdefault((lo, hi), []).append(ln)

    mark_metastable(terms, lines, routes if routes is not None else lines,
                    find_term)

    min_allowed = cfg.get("min_aki", 1.0e4)
    out = []
    for (lo, hi), comps in groups.items():
        tl, tu = terms[lo], terms[hi]
        kind = classify(comps[0]["type"], tl["mult"], tu["mult"])
        floor = {"forbidden": FORBIDDEN_MIN_AKI,
                 "intercombination": INTERCOMB_MIN_AKI}.get(kind, min_allowed)
        strongest = max(comps, key=lambda c: (c["g_k"] or 1.0) * c["aki"])
        if strongest["aki"] < floor:
            continue

        gf = 0.0
        for c in comps:
            gk = c["g_k"] or (2.0 * (parse_j(c["J_k"]) or 0) + 1.0)
            gf += GF_CONST * c["wl"] ** 2 * gk * c["aki"]
        gk_sum = sum((c["g_k"] or 1.0) for c in comps)
        a_repr = sum((c["g_k"] or 1.0) * c["aki"] for c in comps) / gk_sum

        dE = tu["E"] - tl["E"]
        wl_term = 1.0e8 / dE if dE > 0 else None

        comps_sorted = sorted(comps, key=lambda c: -((c["g_k"] or 1.0) * c["aki"]))
        out.append(dict(
            lower=lo, upper=hi, kind=kind,
            type=strongest["type"] or "E1",
            wl=round(strongest["wl"], 4),
            wl_term=round(wl_term, 4) if wl_term else None,
            aki=a_repr,
            aki_max=strongest["aki"],
            gf=gf,
            f=gf / tl["g"] if tl["g"] else None,
            acc=strongest["acc"],
            intens=strongest["intens"],
            components=[dict(
                wl=round(c["wl"], 4), aki=c["aki"], acc=c["acc"],
                Ji=c["J_i"], Jk=c["J_k"], gi=c["g_i"], gk=c["g_k"],
                src=c["wl_source"],
            ) for c in comps_sorted[:30]],
            n_components=len(comps),
        ))

    # gf scales as lambda^2, so ranking on it alone buries the optical lines
    # under far-infrared Rydberg transitions.  Keep whatever is strong by
    # *either* measure; the app ranks again, interactively, on whichever the
    # user cares about.
    by_gf = {id(m): r for r, m in enumerate(sorted(out, key=lambda m: -m["gf"]))}
    by_a = {id(m): r for r, m in enumerate(sorted(out, key=lambda m: -m["aki_max"]))}
    out.sort(key=lambda m: min(by_gf[id(m)], by_a[id(m)]))
    out = out[:MAX_MULTIPLETS]
    out.sort(key=lambda m: -m["gf"])
    return out, unmatched


# --------------------------------------------------------------------------
# Hydrogenic spectra: the n-shell / spectral-series view
#
# Moore & Merrill draw H I and He II against principal quantum number, with the
# Lyman, Balmer, Paschen ... series as vertical bundles.  That needs the level
# structure collapsed one step further, from terms onto whole n-shells.
# --------------------------------------------------------------------------

SERIES_NAMES = {
    "H I": {1: "Lyman", 2: "Balmer", 3: "Paschen", 4: "Brackett",
            5: "Pfund", 6: "Humphreys"},
    "He II": {1: "Lyman", 2: "Balmer", 3: "Fowler", 4: "Pickering"},
}

# Balmer-series Greek suffixes, used for Ly-alpha, H-alpha and friends.
GREEK = ["α", "β", "γ", "δ", "ε", "ζ", "η"]


def build_shells(levels, limit, max_n):
    buckets = {}
    for lv in levels:
        if limit is not None and lv["E"] >= limit:
            continue
        _, n, _ = outer_orbital(lv["conf"])
        if n is None or n > max_n:
            continue
        buckets.setdefault(n, []).append(lv)

    shells = []
    for n, group in sorted(buckets.items()):
        gtot = sum(x["g"] for x in group)
        if gtot <= 0:
            continue
        shells.append(dict(
            n=n,
            E=round(sum(x["g"] * x["E"] for x in group) / gtot, 4),
            g=gtot,
            nSublevels=len(group),
        ))
    return shells


def build_series(spectrum, levels, raw_lines, shells, limit):
    """n -> n' transitions.

    ASD lists these directly for H I (rows whose configuration is a bare
    principal quantum number and whose term is blank); the A values there are
    already summed over l.  He II has no such rows, so the shell-to-shell rate
    is rebuilt from the l-resolved components as the statistically weighted
    mean, A(n'->n) = sum_k g_k A_ki / sum_k g_k.
    """
    shell_E = {s["n"]: s["E"] for s in shells}
    if not shell_E:
        return []
    max_n = max(shell_E)

    energy_to_n = {}
    for lv in levels:
        _, n, _ = outer_orbital(lv["conf"])
        if n is not None:
            energy_to_n.setdefault(round(lv["E"], 2), n)

    def shell_of(conf, energy):
        c = declean(conf)
        if c.isdigit():
            return int(c)
        _, n, _ = outer_orbital(c)
        if n is not None:
            return n
        return energy_to_n.get(round(energy, 2)) if energy is not None else None

    groups = {}
    for ln in raw_lines:
        ni = shell_of(ln["conf_i"], ln["Ei"])
        nk = shell_of(ln["conf_k"], ln["Ek"])
        if not ni or not nk or ni == nk or ni > max_n or nk > max_n:
            continue
        lo, hi = min(ni, nk), max(ni, nk)
        total = not declean(ln["term_i"]) and not declean(ln["term_k"])
        groups.setdefault((lo, hi), {"total": [], "parts": []})[
            "total" if total else "parts"].append(ln)

    out = []
    for (lo, hi), bag in sorted(groups.items()):
        dE = shell_E[hi] - shell_E[lo]
        if dE <= 0:
            continue
        wl_ritz = 1.0e8 / dE
        g_hi = 2.0 * hi * hi  # hydrogenic degeneracy of the upper shell

        if bag["total"]:
            # ASD already sums these over l for H I.
            best = max(bag["total"], key=lambda c: c["aki"])
            aki, basis = best["aki"], "nist-total"
            n_comp = len(bag["parts"]) or 1
        elif bag["parts"]:
            # A(n'->n) = sum_k g_k A_ki / 2n'^2.  The denominator must be the
            # *full* shell degeneracy, not the sum over the sublevels that
            # happen to radiate: metastable ones (2s) contribute weight but no
            # rate, which is exactly why A(2->1) of H is 4.70e8 and not 6.26e8.
            comps = bag["parts"]
            aki = sum((c["g_k"] or 1.0) * c["aki"] for c in comps) / g_hi
            basis = "summed"
            n_comp = len(comps)
        else:
            continue

        out.append(dict(
            lower=lo, upper=hi,
            wl=round(wl_ritz, 4), wl_ritz=round(wl_ritz, 4),
            aki=sig_round(aki),
            gf=sig_round(GF_CONST * wl_ritz ** 2 * g_hi * aki),
            series=SERIES_NAMES.get(spectrum, {}).get(lo, f"n={lo}"),
            greek=GREEK[hi - lo - 1] if hi - lo <= len(GREEK) else "",
            basis=basis, n_components=n_comp,
        ))
    return out


# --------------------------------------------------------------------------
# Assembly
# --------------------------------------------------------------------------

def sig_round(x, digits=6):
    if x is None:
        return None
    return float(f"%.{digits}g" % x)


def build_ion(cfg, offline: bool) -> dict:
    spectrum = cfg["spectrum"]
    levels, limit = read_levels(fetch_levels(spectrum, offline))
    lines_csv = fetch_lines(spectrum, offline)
    raw_lines = read_lines(lines_csv)
    routes = read_transition_routes(lines_csv)
    terms, all_terms = build_terms(levels, limit, cfg)
    multiplets, unmatched = build_multiplets(raw_lines, terms, cfg, routes)

    # Drop terms that ended up isolated (no drawn transition), except the ground
    # term, which anchors the energy scale.
    used = {m["lower"] for m in multiplets} | {m["upper"] for m in multiplets}
    ground = min(terms.values(), key=lambda t: t["E"])["key"] if terms else None
    terms = {k: t for k, t in terms.items()
             if k in used or k == ground or t.get("fs")}
    multiplets = [m for m in multiplets
                  if m["lower"] in terms and m["upper"] in terms]

    finish_fine_structure(terms)

    for t in terms.values():
        t["gf_sum"] = sig_round(sum(m["gf"] for m in multiplets
                                    if t["key"] in (m["lower"], m["upper"])))
    for m in multiplets:
        for f in ("aki", "aki_max", "gf", "f"):
            m[f] = sig_round(m[f])
        for c in m["components"]:
            c["aki"] = sig_round(c["aki"])

    shells, series = [], []
    if cfg["hydrogenic"]:
        shells = build_shells(levels, limit, cfg.get("max_n", 9))
        series = build_series(spectrum, levels, raw_lines, shells, limit)

    drawn = len(multiplets) + sum(len(t["fs"]) for t in terms.values())
    if not drawn:
        raise SystemExit(
            f"{spectrum}: nothing to draw. ASD returned no rated, classified "
            f"transitions for it, so the plate would be empty. Drop it from "
            f"ions.py or source its data elsewhere.")

    ion_energy_eV = limit / 8065.543937 if limit else None
    print(f"  {spectrum:<7} levels={len(levels):<5} terms={len(terms):<4} "
          f"multiplets={len(multiplets):<4} fs={sum(len(t['fs']) for t in terms.values()):<4} "
          f"unmatched={unmatched:<5} "
          f"shells={len(shells):<3} series={len(series):<4} limit={limit}")

    return dict(
        shells=shells, series=series,
        id=cfg["id"], spectrum=spectrum, element=cfg["element"],
        Z=cfg["Z"], charge=cfg["charge"], group=cfg["group"],
        hydrogenic=cfg["hydrogenic"], blurb=cfg["blurb"],
        ionizationLimit=limit,
        ionizationEnergy=sig_round(ion_energy_eV, 8),
        terms=sorted(terms.values(), key=lambda t: t["E"]),
        multiplets=multiplets,
        source="NIST Atomic Spectra Database (ver. 5), physics.nist.gov/asd",
    )


def main(argv):
    offline = "--offline" in argv
    wanted = [a for a in argv if not a.startswith("-")]
    targets = [BY_ID[w] for w in wanted] if wanted else IONS

    os.makedirs(OUT, exist_ok=True)
    index = []
    print(f"Building {len(targets)} ion(s) -> {OUT}")
    for cfg in targets:
        ion = build_ion(cfg, offline)
        with open(os.path.join(OUT, cfg["id"] + ".json"), "w") as fh:
            json.dump(ion, fh, separators=(",", ":"))
        index.append(dict(
            id=ion["id"], spectrum=ion["spectrum"], element=ion["element"],
            Z=ion["Z"], charge=ion["charge"], group=ion["group"],
            hydrogenic=ion["hydrogenic"], blurb=ion["blurb"],
            ionizationEnergy=ion["ionizationEnergy"],
            nTerms=len(ion["terms"]), nMultiplets=len(ion["multiplets"]),
        ))

    if not wanted:
        with open(os.path.join(OUT, "index.json"), "w") as fh:
            json.dump(dict(
                generated=time.strftime("%Y-%m-%d"),
                source="NIST Atomic Spectra Database (ver. 5.12), "
                       "https://physics.nist.gov/asd",
                ions=index,
            ), fh, indent=1)
        print(f"wrote index.json with {len(index)} ions")


if __name__ == "__main__":
    main(sys.argv[1:])
