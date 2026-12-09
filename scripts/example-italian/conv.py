"""Italian spelling -> the engine's internal notation (so the spelling rules give the word back)."""
import re
VOW = "aeiouàèéìòóù"
ACC = {"à": "A", "è": "Ɛ", "é": "E", "ì": "I", "ò": "O", "ó": "O", "ù": "U"}

def it2int(word):
    w = word.strip()
    mark = None
    if "ˈ" in w:
        mark = w.index("ˈ"); w = w.replace("ˈ", "")
    w = w.lower()
    sv = None
    if mark is not None:
        sv = next((k for k in range(mark, len(w)) if w[k] in VOW), None)
    nvow = sum(1 for k, ch in enumerate(w) if ch in VOW and not (ch in "iu" and k + 1 < len(w) and w[k + 1] in VOW))
    if nvow == 1 and any(ch in ACC for ch in w):
        # monosyllables keep their written accent as it is (già, può, più)
        r = w.replace("ch", "k").replace("gh", "g")
        r = re.sub(r"ci(?=[àòù])", "čj", r); r = re.sub(r"gi(?=[àòù])", "ǧj", r)
        r = re.sub(r"c(?=[eièéì])", "č", r); r = re.sub(r"g(?=[eièéì])", "ǧ", r)
        r = r.replace("qu", "q").replace("c", "k").replace("z", "ʦ")
        r = re.sub(r"(?<=[^aeiou])i(?=[aeiouàòùèé])", "j", r); r = re.sub(r"(?<=[^aeiouq])u(?=[aeiouàòùèé])", "w", r)
        return r
    out = []
    i = 0
    stress_at = None
    def isv(c): return c in VOW
    while i < len(w):
        c = w[i]; nx = w[i + 1] if i + 1 < len(w) else ""; nn = w[i + 2] if i + 2 < len(w) else ""
        if mark is not None and i == mark: out.append("ˈ")
        if c in ACC:
            out.append("ˈ" if mark is None else ""); out.append(ACC[c].lower()); i += 1; continue
        if w.startswith("sci", i) and i + 3 < len(w) and isv(w[i + 3]) and sv != i + 2: out.append("ʃʃ" + ("j" if w[i + 3] in "eèé" else "")); i += 3; continue
        if w.startswith("sc", i) and nn in ("e", "i", "è", "é", "ì"): out.append("ʃʃ"); i += 2; continue
        if w.startswith("gli", i) and (i + 3 >= len(w) or not isv(w[i + 3])): out.append("ʎʎi"); i += 3; continue
        if w.startswith("gli", i): out.append("ʎʎ"); i += 3; continue
        if w.startswith("gn", i): out.append("ɲɲ"); i += 2; continue
        if c in "cg" and nx == "h": out.append("k" if c == "c" else "g"); i += 2; continue
        if c in "cg" and nx == "i" and nn and isv(nn) and nn not in "ìi" and sv != i + 1:
            # cia, gio: the i is only spelling (cie, gie keep it in writing: cielo); stressed i is a vowel (farmacia)
            out.append(("č" if c == "c" else "ǧ") + ("j" if nn in "eèé" else "")); i += 2; continue
        if c in "cg" and nx and nx in "eiéèì": out.append("č" if c == "c" else "ǧ"); i += 1; continue
        if c == "c" and nx == "q": out.append("k"); i += 1; continue
        if c == "c": out.append("k"); i += 1; continue
        if c == "q": out.append("q"); i += 2 if nx == "u" else 1; continue
        if c == "z": out.append("ʦ"); i += 1; continue
        if c == "h": i += 1; continue
        if c == "i" and i > 0 and not isv(w[i - 1]) and nx and isv(nx) and sv != i and w[i - 1] not in "cg":
            out.append("j"); i += 1; continue
        if c == "i" and i == 0 and nx and isv(nx): out.append("j"); i += 1; continue
        if c == "u" and i > 0 and w[i - 1] == "g" and nx and isv(nx): out.append("w"); i += 1; continue
        if c == "u" and nx in ("o", "ò") and i > 0 and not isv(w[i - 1]) and sv != i: out.append("w"); i += 1; continue
        out.append(c); i += 1
    s = "".join(out)
    s = s.replace("ˈˈ", "ˈ")
    return s
