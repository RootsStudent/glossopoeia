# ---- executed inside build.py: the 2000-word expansion, forms tables, and checks against real Italian
import re, glob, subprocess
sys.path.insert(0, 'scripts/example-italian')
from conv import it2int
from irv import spec as irv_spec

LATE = "Late word"
for w in words:   # the hand-made loans above used the old property name
    if w.get("f", {}).pop("Learned", None): w["f"][LATE] = "yes"

SRC = {"l": ("latin", "Classical Latin", 1300), "k": ("greek", "Ancient Greek", 1300), "g": ("germanic", "Germanic (Gothic, Lombard, Frankish)", 170),
       "f": ("french", "Old French and Provençal", 1250), "a": ("arabic", "Arabic", 1200), "s": ("spanish", "Spanish", 1500), "e": ("english", "English", 1900)}
src_words = {k: [] for k in SRC}
for lw in latin_words: src_words["l"].append(lw)
have = set()
for w in words:
    it = w.get("_it")
    if it: have.add((it, w["pos"]))
for it, wd in byit.items():
    if wd: have.add((it, wd["pos"]))
for w in words:
    if w["pos"] == "DET": have.add(({"illu": "il", "illa": "la", "illī": "i", "illae": "le", "ūnu": "un", "ūna": "una"}[w["proto"]], "DET"))
for it, lat, gloss, pos, ital, f, note in [(x[3].replace("ˈ", ""), x[0], x[1], x[2], x[3], x[4], x[5]) for x in LAT]:
    have.add((it, pos))

EXP = {}       # uid -> italian spelling
STRESS = {}    # uid -> italian with ˈ (for antepenultimate stress)
TOK = {}       # uid -> set of tokens
PLURAL_GIVEN = {}
for w in words:
    for it, wd in byit.items():
        pass
for it, wd in byit.items():
    if wd: EXP[wd["uid"]] = it
for w in words:
    if w["pos"] == "DET": EXP[w["uid"]] = {"illu": "il", "illa": "la", "illī": "i", "illae": "le", "ūnu": "un", "ūna": "una"}[w["proto"]]
    if w.get("how") == "loan" and w["uid"] not in EXP: EXP[w["uid"]] = w["proto"].replace("ˈ", "")

rows = []
for fn in sorted(glob.glob('scripts/example-italian/big*.txt')):
    for line in open(fn):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"): continue
        p = line.split("|")
        if len(p) < 5: raise SystemExit("bad line: " + line)
        while len(p) < 6: p.append("")
        rows.append(p[:6])
added = 0
BIG_ORDER = []
for it, src, gloss, pos, kind, extra in rows:
    if (it, pos) in have: continue
    have.add((it, pos))
    toks = [t.strip() for t in extra.split(";") if t.strip()]
    note = ""; proto_over = None; stressed = None; tk = set(); pl = None
    for t in toks:
        if t.startswith("n:"): note = t[2:]
        elif t.startswith("p="): proto_over = t[2:]
        elif t.startswith("pl="): pl = t[3:]
        elif "ˈ" in t: stressed = t
        else: tk.add(t)
    if stressed and stressed.replace("ˈ", "") != it: raise SystemExit("stress mark does not match: " + it + " " + stressed)
    ital = stressed or it
    f = {}
    if pos == "N":
        if "m" in tk: f["Gender"] = "masculine"
        elif "f" in tk: f["Gender"] = "feminine"
        elif re.search(r"[oò]$", it): f["Gender"] = "masculine"
        elif re.search(r"[aà]$", it): f["Gender"] = "feminine"
        else: raise SystemExit("needs a gender: " + it)
    if "soft" in tk: f["Plural"] = "soft"
    if "hard" in tk: f["Plural"] = "hard"
    if pos in ("N", "A") and ("inv" in tk or re.search(r"[àèéìòù]$|[^aeiou]$|ie$|i$", it)): f["Plural"] = "invariable"
    if "isc" in tk: f["Conjugation"] = "-isc-"
    w = {"uid": "it%d" % uid, "pos": pos, "gloss": gloss, "parts": [], "note": note}
    uid += 1
    if kind == "i" or (kind == "g" and proto_over):
        w["proto"] = proto_over or src; w["how"] = "root"
        if kind == "g":
            sw = {"uid": "%s%d" % (kind, len(src_words[kind]) + 1), "proto": src, "pos": pos, "gloss": gloss, "how": "root", "parts": [], "note": ""}
            src_words[kind].append(sw)
            lid, lname, yr = SRC[kind]
            w["how"] = "loan"; w["entry"] = yr
            w["from"] = {"lang": lid, "id": lid + ".m" + sw["uid"], "year": yr, "form": src, "was": src, "ipa": ""}
    elif kind == "n":
        w["proto"] = it2int(ital); w["how"] = "root"; w["entry"] = 1300; f[LATE] = "yes"
        if not note: w["note"] = "Formed in Italian."
    else:
        lid, lname, yr = SRC[kind]
        sw = {"uid": "%s%d" % (kind, len(src_words[kind]) + 1), "proto": src, "pos": pos, "gloss": gloss, "how": "root", "parts": [], "note": ""}
        src_words[kind].append(sw)
        w["proto"] = it2int(ital); w["how"] = "loan"; w["entry"] = 1300; f[LATE] = "yes"
        w["from"] = {"lang": lid, "id": lid + ".m" + sw["uid"], "year": yr, "form": src, "was": src, "ipa": ""}
        if not note: w["note"] = {"l": "Borrowed from written Latin, so it skipped the sound changes of the spoken language.", "k": "Borrowed from Greek, through written Latin.",
                                  "f": "Borrowed from French or Provençal.", "a": "Borrowed from Arabic.", "s": "Borrowed from Spanish.", "e": "Borrowed from English.", "g": "Borrowed from a Germanic language."}[kind]
    if f: w["f"] = f
    words.append(w); EXP[w["uid"]] = it; STRESS[w["uid"]] = ital; TOK[w["uid"]] = tk; BIG_ORDER.append(w["uid"])
    if pl: PLURAL_GIVEN[w["uid"]] = pl
    added += 1
print("new words", added)

def node(script, payload):
    r = subprocess.run(["node", script], input=json.dumps(payload, ensure_ascii=False), capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr[:2000])
    return json.loads(r.stdout)
def wpay(w): return {"proto": w["proto"], "after": w.get("entry") or 0, "irr": [{"y": r["y"], "rule": r["rule"]} for r in w.get("irr", [])]}

# ---- 1. every word must come out right; where the rules miss, record the irregular jump
res = node("scripts/example-italian/forms_batch.js", {"cfg": cfg, "words": [wpay(w) for w in words], "jobs": []})
jumps = []; broken = []
for w, got in zip(words, res["base"]):
    want = EXP.get(w["uid"])
    if want is None or got == want: continue
    if got.startswith("!"): broken.append((w["proto"], got)); continue
    if w.get("entry") == 1300: broken.append((w["proto"], got + " ≠ " + want)); continue
    w.setdefault("irr", []).append({"y": 1300, "rule": "= " + it2int(STRESS.get(w["uid"], want)), "n": "Irregular: by the sound changes alone it would be “" + got + "”; Italian has “" + want + "”."})
    jumps.append((w["proto"], got, want))
if broken: print("BROKEN", len(broken), broken[:40])
print("irregular jumps", len(jumps))
json.dump(jumps, open('scripts/example-italian/jumps.json', 'w'), ensure_ascii=False, indent=0)
res = node("scripts/example-italian/forms_batch.js", {"cfg": cfg, "words": [wpay(w) for w in words], "jobs": []})
still = [(w["proto"], g, EXP[w["uid"]]) for w, g in zip(words, res["base"]) if w["uid"] in EXP and g != EXP[w["uid"]]]
if still: print("STILL WRONG", len(still), still[:30])

# ---- 2. forms tables
def T(id, name, pos, cols, rows, **kw):
    t = {"id": id, "name": name, "pos": pos, "where": [], "rules": [], "after": [], "changes": [], "from": None, "until": None, "cond": "", "origin": "italian", "cols": cols, "rows": [{"label": r[0], "cells": r[1]} for r in rows]}
    t.update(kw); return t
NOTL = [LATE, "!=", "yes"]; ISL = [LATE, "=", "yes"]; NOINV = ["Plural", "!=", "invariable"]; NOSOFT = ["Plural", "!=", "soft"]; SOFT = ["Plural", "=", "soft"]
NOTM = ["Gender", "!=", "masculine"]; ISM = ["Gender", "=", "masculine"]
HARD = ["č č > k k / _ {i e} #", "ǧ ǧ > g g / _ {i e} #", "č > k / _ {i e} #", "ǧ > g / _ {i e} #"]
LSOFT = ["k > č / _ i #", "g > ǧ / _ i #"]
JI = ["j > * / _ i #"]
P6 = ["1st sg", "2nd sg", "3rd sg", "1st pl", "2nd pl", "3rd pl"]
G4 = ["Masculine", "Feminine", "Masculine plural", "Feminine plural"]
def conj(pres, impf, past, fut):
    return [("Present", ["V-3+" + x for x in pres.split()]), ("Imperfect", ["V-3+" + x for x in impf.split()]), ("Past", ["V-3+" + x for x in past.split()]), ("Future", ["V-3+" + x for x in fut.split()])]
NOISC = ["Conjugation", "!=", "-isc-"]; ISC = ["Conjugation", "=", "-isc-"]
paradigms = [
  T("n-u", "Nouns in -o", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+ī"])], cond="[^cg]u$", where=[NOTL, NOINV]),
  T("n-cu", "Nouns in -co, -go: hard plural", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+ī"])], cond="[cg]u$", where=[NOTL, NOSOFT, NOINV], after=HARD),
  T("n-cu-soft", "Nouns in -co, -go: soft plural", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+ī"])], cond="[cg]u$", where=[NOTL, SOFT]),
  T("n-a", "Nouns in -a", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+ae"])], cond="[^cg]a$", where=[NOTL, NOINV]),
  T("n-ca", "Nouns in -ca, -ga", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+ae"])], cond="[cg]a$", where=[NOTL, NOINV], after=HARD),
  T("n-e", "Nouns in -e", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+ēs"])], cond="e$", where=[NOTL, NOINV]),
  T("n-cons", "Nouns in -us, -ut, -en", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V-2+ī"])], cond="(us|ut|en)$", where=[NOTL, NOINV]),
  T("n-o", "Nouns in -ō", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V-1+inī"])], cond="ō$", where=[NOTL, NOINV]),
  T("adj", "Adjectives in -o", ["A"], G4, [("Forms", ["V", "V~+a", "V~+ī", "V~+ae"])], cond="[^cg]u$", where=[NOTL, NOINV]),
  T("adj-c", "Adjectives in -co, -go", ["A"], G4, [("Forms", ["V", "V~+a", "V~+ī", "V~+ae"])], cond="[cg]u$", where=[NOTL, NOSOFT, NOINV], after=HARD),
  T("adj-c-soft", "Adjectives in -co, -go: soft plural", ["A"], G4, [("Forms", ["V", "V~+a", "V~+ī", "V~+ae"])], cond="[cg]u$", where=[NOTL, SOFT], after=["č č > k k / _ e #", "č > k / _ e #", "ǧ > g / _ e #"]),
  T("adj-e", "Adjectives in -e", ["A"], ["Singular", "Plural"], [("Forms", ["V", "V~+ēs"])], cond="e$", where=[NOTL, NOINV]),
  T("ln-o", "Later nouns in -o", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+i"])], cond="o$", where=[ISL, NOSOFT, NOINV], after=JI),
  T("ln-o-soft", "Later nouns in -co, -go: soft plural", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+i"])], cond="o$", where=[ISL, SOFT], after=LSOFT + JI),
  T("ln-a", "Later nouns in -a", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+e"])], cond="a$", where=[ISL, NOTM, NOINV]),
  T("ln-a-m", "Later masculine nouns in -a", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+i"])], cond="a$", where=[ISL, ISM, NOINV]),
  T("ln-e", "Later nouns in -e", ["N"], ["Singular", "Plural"], [("Forms", ["V", "V~+i"])], cond="e$", where=[ISL, NOINV]),
  T("ladj-o", "Later adjectives in -o", ["A"], G4, [("Forms", ["V", "V~+a", "V~+i", "V~+e"])], cond="o$", where=[ISL, NOSOFT, NOINV], after=JI),
  T("ladj-o-soft", "Later adjectives in -co: soft plural", ["A"], G4, [("Forms", ["V", "V~+a", "V~+i", "V~+e"])], cond="o$", where=[ISL, SOFT], after=LSOFT + JI),
  T("ladj-e", "Later adjectives in -e", ["A"], ["Singular", "Plural"], [("Forms", ["V", "V~+i"])], cond="e$", where=[ISL, NOINV]),
  T("inv", "Words that don't change", ["N", "A"], ["Singular", "Plural"], [("Forms", ["V", "V"])], where=[["Plural", "=", "invariable"]]),
  T("pron", "Personal pronouns", ["PRON"], ["Subject", "Object", "Prepositional"], [("Forms", ["V", "V", "V"])], cond="^(eo|tū|illūī|illaeī|nōs|vōs|illōru)$"),
  T("v-are", "Verbs in -are", ["Vt", "Vi"], P6, conj("ō ī at īāmus āte ano", "ābō ābī ābat ābāmus ābāte ābano", "ˈaī āstī ˈō ammō āste ārono", "eˈrō eˈraī eˈra erēmō erēte erannō"), cond="[^cg][āa]re$", where=[NOTL]),
  T("v-care", "Verbs in -care, -gare", ["Vt", "Vi"], P6, conj("ō ī at īāmus āte ano", "ābō ābī ābat ābāmus ābāte ābano", "ˈaī āstī ˈō ammō āste ārono", "eˈrō eˈraī eˈra erēmō erēte erannō"), cond="[cg][āa]re$", where=[NOTL], after=["č > k / V _ {i e I E}", "č > k / C _ {i e I E}", "ǧ > g / V _ {i e I E}", "ǧ > g / C _ {i e I E}"]),
  T("v-ere", "Verbs in -ere", ["Vt", "Vi"], P6, conj("ō ī et īāmus ēte ono", "ēbō ēbī ēbat ēbāmus ēbāte ēbano", "ettī ēstī ette emmō ēste ettero", "eˈrō eˈraī eˈra erēmō erēte erannō"), cond="[eē]re$", where=[NOTL]),
  T("v-ire", "Verbs in -ire", ["Vt", "Vi"], P6, conj("ō ī et īāmus īte ono", "ībō ībī ībat ībāmus ībāte ībano", "ˈīī īstī ˈī īmmō īste īrono", "īˈrō īˈraī īˈra īrēmō īrēte īrannō"), cond="īre$", where=[NOTL, NOISC]),
  T("v-isc", "Verbs in -ire (with -isc-)", ["Vt", "Vi"], P6, conj("īscō īscī īscet īāmus īte īscono", "ībō ībī ībat ībāmus ībāte ībano", "ˈīī īstī ˈī īmmō īste īrono", "īˈrō īˈraī īˈra īrēmō īrēte īrannō"), cond="īre$", where=[NOTL, ISC]),
  T("vn-are", "Other verb forms (-are)", ["Vt", "Vi"], ["Infinitive", "Gerund", "Participle"], [("Forms", ["V", "V-3+andō", "V-3+ātu"])], cond="[āa]re$", where=[NOTL]),
  T("vn-ere", "Other verb forms (-ere)", ["Vt", "Vi"], ["Infinitive", "Gerund", "Participle"], [("Forms", ["V", "V-3+endō", "V-3+ūtu"])], cond="[eē]re$", where=[NOTL]),
  T("vn-ire", "Other verb forms (-ire)", ["Vt", "Vi"], ["Infinitive", "Gerund", "Participle"], [("Forms", ["V", "V-3+endō", "V-3+ītu"])], cond="īre$", where=[NOTL]),
  T("lv-are", "Later verbs in -are", ["Vt", "Vi"], P6, conj("o i a iamo ate ano", "avo avi ava avamo avate avano", "ai asti ˈo ammo aste arono", "eˈro eˈrai eˈra eremo erete eranno"), cond="are$", where=[ISL], after=["j > * / _ i"]),
  T("lv-ere", "Later verbs in -ere", ["Vt", "Vi"], P6, conj("o i e iamo ete ono", "evo evi eva evamo evate evano", "etti esti ette emmo este ettero", "eˈro eˈrai eˈra eremo erete eranno"), cond="ere$", where=[ISL], after=["ʃ ʃ > s k / _ {o a O A}", "č > k / _ {o a O A}", "ǧ > g / _ {o a O A}"]),
  T("lv-ire", "Later verbs in -ire", ["Vt", "Vi"], P6, conj("o i e iamo ite ono", "ivo ivi iva ivamo ivate ivano", "ii isti ˈi immo iste irono", "iˈro iˈrai iˈra iremo irete iranno"), cond="ire$", where=[ISL, NOISC]),
  T("lv-isc", "Later verbs in -ire (with -isc-)", ["Vt", "Vi"], P6, conj("isco iʃʃi iʃʃe iamo ite iscono", "ivo ivi iva ivamo ivate ivano", "ii isti ˈi immo iste irono", "iˈro iˈrai iˈra iremo irete iranno"), cond="ire$", where=[ISL, ISC]),
  T("lvn-are", "Other forms of later verbs (-are)", ["Vt", "Vi"], ["Infinitive", "Gerund", "Participle"], [("Forms", ["V", "V-3+ando", "V-3+ato"])], cond="are$", where=[ISL]),
  T("lvn-ere", "Other forms of later verbs (-ere)", ["Vt", "Vi"], ["Infinitive", "Gerund", "Participle"], [("Forms", ["V", "V-3+endo", "V-3+uto"])], cond="ere$", where=[ISL]),
  T("lvn-ire", "Other forms of later verbs (-ire)", ["Vt", "Vi"], ["Infinitive", "Gerund", "Participle"], [("Forms", ["V", "V-3+endo", "V-3+ito"])], cond="ire$", where=[ISL]),
]
PID = {p["id"]: p for p in paradigms}
def tables_for(w):
    out = []
    pr = w["proto"].lower()
    for p in paradigms:
        if p["pos"] and w["pos"] not in p["pos"]: continue
        if p["cond"] and not re.search(p["cond"], pr): continue
        ok = True
        for k, op, v in p["where"]:
            val = (w.get("f") or {}).get(k, "")
            if (op == "=" and val != v) or (op == "!=" and val == v): ok = False
        if ok: out.append(p)
    return out

# ---- 3. what real Italian has in each cell
def antepen(s):  # is the stress on the third syllable from the end?
    if "ˈ" not in s: return False
    tail = s.split("ˈ")[1]
    return len(re.findall(r"[aeiouàèéìòù]+", tail)) >= 3
def hardsoft(st, ending, soft):
    if st[-1:] in "cg":
        return st + ending if soft else st + "h" + ending
    return st + ending
def noun_pl(w, it):
    u = w["uid"]
    if u in PLURAL_GIVEN: return PLURAL_GIVEN[u]
    f = w.get("f") or {}
    if f.get("Plural") == "invariable": return it
    if it.endswith("io"):
        return it[:-1] + "i" if re.search(r"ˈ[^aeiou]*io$|[^aeiou]ìo$", STRESS.get(u, "")) or it in ("zio",) else it[:-2] + "i"
    if it.endswith("o"):
        st = it[:-1]
        soft = f.get("Plural") == "soft" or (f.get("Plural") != "hard" and it.endswith("co") and antepen(STRESS.get(u, "")))
        return hardsoft(st, "i", soft)
    if it.endswith("a"):
        if f.get("Gender") == "masculine": return hardsoft(it[:-1], "i", False)
        m = re.search(r"([cg])ia$", it)
        if m and not re.search(r"ˈ[^aeiou]*ia$", STRESS.get(u, "")):
            return it[:-2] + "ie" if re.search(r"[aeiou][cg]ia$", it) else it[:-2] + "e"
        return hardsoft(it[:-1], "e", False)
    if it.endswith("e"): return it[:-1] + "i"
    return it
def adj_forms(w, it):
    f = w.get("f") or {}
    if f.get("Plural") == "invariable": return {"Masculine": it, "Feminine": it, "Masculine plural": it, "Feminine plural": it, "Singular": it, "Plural": it}
    if it.endswith("e"): return {"Singular": it, "Plural": it[:-1] + "i"}
    st = it[:-1]
    if it.endswith("io"):
        mp = st if not re.search(r"ˈ[^aeiou]*io$", STRESS.get(w["uid"], "")) else st + "i"
        return {"Masculine": it, "Feminine": st + "a", "Masculine plural": mp, "Feminine plural": st + "e"}
    soft = f.get("Plural") == "soft" or (f.get("Plural") != "hard" and it.endswith("co") and antepen(STRESS.get(w["uid"], "")))
    return {"Masculine": it, "Feminine": st + "a", "Masculine plural": hardsoft(st, "i", soft), "Feminine plural": hardsoft(st, "e", False)}
END = {"are": dict(pres="o i a iamo ate ano", impf="avo avi ava avamo avate avano", past="ai asti ò ammo aste arono", fut="erò erai erà eremo erete eranno", ger="ando", pp="ato"),
       "ere": dict(pres="o i e iamo ete ono", impf="evo evi eva evamo evate evano", past="etti esti ette emmo este ettero", fut="erò erai erà eremo erete eranno", ger="endo", pp="uto"),
       "ire": dict(pres="o i e iamo ite ono", impf="ivo ivi iva ivamo ivate ivano", past="ii isti ì immo iste irono", fut="irò irai irà iremo irete iranno", ger="endo", pp="ito")}
def join_are(st, e):
    if re.search(r"(c|g|sc)i$", st) and e[:1] in "ie": return st[:-1] + e          # cominci, mangerò, lasci
    if st.endswith("gli") and e[:1] in "i": return st[:-1] + e if False else st[:-1] + e
    if st.endswith("i") and e[:1] == "i": return st + e[1:]                        # studi, studiamo
    if st[-1:] in "cg" and e[:1] in "ie": return st + "h" + e                       # giochi, pagherò
    return st + e
def verb_forms(w, it):
    sp = irv_spec(it) or {}
    cls = sp.get("cls") or it[-3:]
    stem = sp.get("stem") or it[:-3]
    if cls not in END: return {}
    E = END[cls]; isc = (w.get("f") or {}).get("Conjugation") == "-isc-"
    out = {}
    def J(e):
        if cls == "are": return join_are(stem, e)
        if stem.endswith("i") and e[:1] == "i": return stem + e[1:]   # raccogli, raccogliamo
        return stem + e
    for row, key in (("Present", "pres"), ("Imperfect", "impf"), ("Past", "past"), ("Future", "fut")):
        ends = E[key].split()
        if key == "pres" and isc: ends = "isco isci isce iamo ite iscono".split()
        forms = [J(e) for e in ends]
        if key == "pres" and cls == "ere" and stem[-1:] in "cg" and False: pass
        over = sp.get(key)
        if over: forms = [o if o != "-" else f0 for o, f0 in zip(over.split(), forms)]
        for c, v in zip(P6, forms): out[(row, c)] = v
    out[("Forms", "Infinitive")] = sp.get("inf", it)
    out[("Forms", "Gerund")] = sp.get("ger", J(E["ger"]))
    out[("Forms", "Participle")] = sp.get("pp", J(E["pp"]))
    return out
PRON_FORMS = {"eo": ("io", "mi", "me"), "tū": ("tu", "ti", "te"), "illūī": ("lui", "lo", "lui"), "illaeī": ("lei", "la", "lei"), "nōs": ("noi", "ci", "noi"), "vōs": ("voi", "vi", "voi"), "illōru": ("loro", "li", "loro")}
def expected(w, p, row, col):
    it = EXP.get(w["uid"])
    if it is None: return None
    if p["id"] == "pron": return dict(zip(p["cols"], PRON_FORMS[w["proto"]]))[col]
    if w["pos"] == "N": return it if col == "Singular" else noun_pl(w, it)
    if w["pos"] == "A":
        a = adj_forms(w, it); return a.get(col)
    if w["pos"] in ("Vt", "Vi"): return verb_forms(w, it).get((row, col))
    return None

# ---- 4. compute every cell, and type in the real form where the rules miss it
jobs = []; meta = []
for wi, w in enumerate(words):
    for p in tables_for(w):
        for r in p["rows"]:
            for ci, t in enumerate(r["cells"]):
                key = p["id"] + "|" + r["label"] + "|" + p["cols"][ci]
                want = expected(w, p, r["label"], p["cols"][ci])
                jobs.append({"w": wi, "t": t, "after": p["after"]}); meta.append((w, key, want))
res = node("scripts/example-italian/forms_batch.js", {"cfg": cfg, "words": [wpay(w) for w in words], "jobs": jobs})
over_n = {}; nowant = 0; overrides = []
for (w, key, want), got in zip(meta, res["cells"]):
    if want is None: nowant += 1; continue
    if got == want:
        if w.get("forms", {}).get(key) == want: del w["forms"][key]
        continue
    w.setdefault("forms", {})[key] = want
    tid = key.split("|")[0]; over_n[tid] = over_n.get(tid, 0) + 1
    overrides.append((w["proto"], key, got, want))
for w in words:
    if "forms" in w and not w["forms"]: del w["forms"]
print("cells", len(jobs), "typed-in irregular forms", sum(over_n.values()), over_n, "no expectation", nowant)
json.dump(overrides, open('scripts/example-italian/overrides.json', 'w'), ensure_ascii=False, indent=0)
nt = [EXP.get(w["uid"]) for w in words if w["pos"] in ("N", "A", "Vt", "Vi") and not tables_for(w)]
print("words with no forms table:", len(nt), nt[:30])

src_langs = []
for k, (lid, lname, yr) in SRC.items():
    if k == "l" or not src_words[k]: continue
    src_langs.append({"exv": 3, "id": lid, "name": lname, "fam": "f-romance" if k in ("f", "s") else "", "start": 0, "note": "Words Italian borrowed from " + lname + ". Only the words Italian took are listed here.",
                      "lbl": {"a": lname, "b": lname}, "cfg": {"classes": cfg["classes"], "stress": "penult", "input": "", "roman": "", "ipa": "", "features": "", "items": []},
                      "words": src_words[k], "parent": None, "paradigms": [], "grammar": [], "lessons": [], "pos": [], "fields": [], "tr": {"rules": [], "lex": {}, "drop": {}, "cells": {}, "ex": []}})
latin_words = src_words["l"]
