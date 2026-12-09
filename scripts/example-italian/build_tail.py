
# ---------------------------------------------------------------- additions for the full Latin → Italian example
ACC = "{A E I O U Ɛ Ɔ} > {à é ì ò ù è ò} / V C* _ #"
# two extra sound changes, found while adding the 2000 words
_items = cfg["items"]
if not any(it.get("text") == "k > * / n _ t" for it in _items):
    k = next(i for i, it in enumerate(_items) if it.get("text", "").startswith("{k p} t > t t"))
    _items.insert(k, {"t": "r", "text": "k > * / n _ t", "note": "nct lost its k: sanctu → santo, cinctūra → cintura.", "on": True})
    k = next(i for i, it in enumerate(_items) if it.get("text", "").startswith("t l > k l"))
    _items.insert(k, {"t": "r", "text": "e k s > * * s / # _ C", "note": "Initial ex- before a consonant became s-: excūsāre → scusare, extendere → stendere.", "on": True})
EXTRA_SP = "ké > ché\nkè > chè\nkì > chì\ngé > ghé\ngè > ghè\ngì > ghì\nčà > čjà\nčò > čjò\nčù > čjù\nǧà > ǧjà\nǧò > ǧjò\nǧù > ǧjù\nʃʃà > ʃʃjà\nʃʃò > ʃʃjò\nʃʃù > ʃʃjù"
if ACC not in cfg["roman"]:
    cfg["roman"] = ACC + "\n" + EXTRA_SP + "\n" + cfg["roman"] + "\nā > a\nē > e\nī > i\nō > o\nū > u"

FEM_E = set("neve luce valle radice notte chiave carne noce pelle volpe ape morte legge gente città virtù".split())
for r in ROWS:
    w = byit.get(r[0])
    if not w or w["pos"] != "N": continue
    it = r[0]
    g = "feminine" if (it in FEM_E or it == "mano" or (it.endswith("a") and w["proto"].endswith("a"))) else "masculine"
    w["f"] = {"Gender": g}
for it in ("amico", "porco"): byit[it]["f"]["Plural"] = "soft"
byit["finire"]["f"] = {"Conjugation": "-isc-"}; byit["ferire"]["f"] = {"Conjugation": "-isc-"}

def irr(it, *rules):
    byit[it]["irr"] = [{"y": y, "rule": r, "n": n} for (y, r, n) in rules]
irr("io", (900, "Ɛ > I / # _ o #", "eo became io: the e was said like i before another vowel."))
for it in ("lui", "lei", "loro"):
    irr(it, (1000, "{e E} l > * * / # _ l", "The first syllable of ille was lost, as in the articles il, la, i, le."))
irr("con", (1000, "* > n / # k {o O} _ #", "con kept its n, because it was said together with the next word (con amore)."))
irr("in", (1100, "{e E} > i / # _ #", "As an unstressed little word, in kept its i."), (1100, "* > n / # i _ #", "…and its n, said together with the next word."))
irr("di", (1100, "{e E} > i / # d _ #", "Unstressed dē became di."))
irr("da", (600, "E > * / d _ a", "dē ab ‘from’ ran together into one word."), (600, "b > * / _ #", "The final b was lost."))
irr("già", (1100, "* > j / # ǧ _ {a A} #", "Spelled with i to keep the g soft."), (1100, "{a A} > à / j _ #", "Written with an accent, to show the stress."))
irr("più", (1100, "U > ù / _ #", "Written with an accent, to show the stress."))
irr("sì", (1100, "I > ì / # s _ #", "Written sì, with an accent, to tell it from si ‘oneself’."))
irr("oggi", (1100, "e > i / ǧ ǧ _ #", "The final e became i, perhaps under the influence of words like dieci."))
irr("due", (1000, "O > U / d _ e #", "duae became due, perhaps from the masculine duo."))
irr("quattro", (600, "o o r > r o * / _ #", "quattuor became quattor, and then the r swapped places: quattro."))
irr("cinque", (400, "q > k / # _", "The first qu became k by dissimilation (qu…qu → c…qu), so quīnque became cinque."))
irr("sei", (50, "k s > ī * / _ #", "sex became sei: the final ks became i, as in Old French sis and Spanish seis."))
irr("nove", (1300, "w > * / n _ Ɔ", "nove, not nuove: probably to match nono ‘ninth’."))
irr("non", (1000, "* > n / # n {o O} _ #", "As the word before the verb, non kept its n; said alone it became no."))
irr("dieci", (1100, "e > i / _ #", "The final e became i."))
irr("tre", (50, "s > * / _ #", "In this short word the -s was simply lost; it did not become -i as in canēs → cani."))
irr("re", (450, "g > * / _ e #", "The g between vowels was lost: rēge → ree."), (450, "e > * / E _ #", "…and the two e's merged."))
irr("città", (700, "v e t > t t * / i _ A", "cīvitāte lost a syllable: civtate → cittate."), (1200, "t e > * * / A _ #", "The last syllable -te was lost (cittade, then città), so the stress is now on the last vowel."))
irr("virtù", (1100, "e > i / # v _ r", "Influenced by written Latin, the first vowel stayed i."), (1200, "t e > * * / U _ #", "The last syllable -te was lost (virtude, then virtù)."))
irr("giocare", (1000, "č > k", "The c stays hard in every form (giochi, giocherò), to match gioco."), (1300, "w > * / ǧ _ Ɔ", "Old Italian giuoco became gioco: the uo after gi was simplified."))
irr("levare", (1300, "j > * / l _ Ɛ", "levo, not lievo: the diphthong was dropped to match levare, leviamo."))
irr("volare", (1300, "w > * / v _ Ɔ", "volo, not vuolo: the diphthong was dropped to match volare, voliamo."))
irr("leggere", (600, "g > g g / V _ o", "leggo, leggono: the gg of legge, leggi spread to every form."))

# ---- articles, with properties the translator uses to agree with the noun
def add(gloss, pos, proto, f, rules=None, note=""):
    global uid
    w = {"uid": "it%d" % uid, "proto": proto, "pos": pos, "gloss": gloss, "how": "root", "parts": [], "note": note, "f": f}
    if rules: w["irr"] = [{"y": y, "rule": r, "n": n} for (y, r, n) in rules]
    uid += 1; words.append(w); return w
ART = "From Latin ille, illa ‘that’, which lost its first syllable."
add("the", "DET", "illu", {"Gender": "masculine", "Number": "singular"}, [(1000, "{e E} l l o > i l * * / # _ #", "illu → (i)l(lo) → il.")], ART)
add("the", "DET", "illa", {"Gender": "feminine", "Number": "singular"}, [(1000, "{e E} l > * * / # _ l", "illa → la.")], ART)
add("the", "DET", "illī", {"Gender": "masculine", "Number": "plural"}, [(1000, "{e E} l l > * * * / # _", "illī → li → i.")], ART)
add("the", "DET", "illae", {"Gender": "feminine", "Number": "plural"}, [(1000, "{e E} l > * * / # _ l", "illae → le.")], ART)
add("a", "DET", "ūnu", {"Gender": "masculine", "Number": "singular"}, [(1100, "o > * / n _ #", "Before a noun, uno lost its o: un cane.")], "From Latin ūnus ‘one’.")
add("a", "DET", "ūna", {"Gender": "feminine", "Number": "singular"}, None, "From Latin ūna ‘one’.")

# ---- learned words, borrowed from written (Classical) Latin around 1300
LAT = [("medicus", "doctor", "N", "ˈmedico", {"Gender": "masculine", "Learned": "yes", "Plural": "soft"}, "Borrowed from written Latin, so it skipped the older changes: by the rules it would be “medeco”."),
       ("rosa", "rose", "N", "ˈrosa", {"Gender": "feminine", "Learned": "yes"}, "Borrowed from written Latin: by the rules it would be “ruosa”."),
       ("via", "road; way", "N", "ˈvia", {"Gender": "feminine", "Learned": "yes"}, "Borrowed from written Latin: by the rules it would be “vea”."),
       ("asinus", "donkey", "N", "ˈasino", {"Gender": "masculine", "Learned": "yes"}, "Borrowed from written Latin; the stress stays on the first syllable."),
       ("brevis", "short", "A", "ˈbreve", {"Learned": "yes"}, "Borrowed from written Latin. Old Italian also had the regular form “brieve”.")]
latin_words = []
for k, (lat, gloss, pos, it, f, note) in enumerate(LAT):
    lw = {"uid": "la%d" % (k + 1), "proto": lat, "pos": pos, "gloss": gloss, "how": "root", "parts": [], "note": ""}
    latin_words.append(lw)
    w = {"uid": "it%d" % uid, "proto": it, "pos": pos, "gloss": gloss, "how": "loan", "parts": [], "note": note, "f": f, "entry": 1300,
         "from": {"lang": "latin", "id": "latin.m" + lw["uid"], "year": 1300, "form": lat, "was": lat, "ipa": ""}}
    uid += 1; words.append(w)

PLURAL_FIX = {"uomo": "uomini", "re": "re", "città": "città", "virtù": "virtù", "braccio": "braccia", "mano": "mani"}
exec(open('scripts/example-italian/bigpipe.py').read().replace('added = 0\n', 'added = 0\nfor _it, _pl in PLURAL_FIX.items():\n    PLURAL_GIVEN[byit[_it]["uid"]] = _pl\n', 1))
fields = [{"name": "Gender", "pos": ["N", "DET"], "choices": ["masculine", "feminine"]},
          {"name": "Number", "pos": ["DET"], "choices": ["singular", "plural"]},
          {"name": "Plural", "pos": ["N", "A"], "choices": ["hard", "soft", "invariable"]},
          {"name": "Conjugation", "pos": ["Vt", "Vi"], "choices": ["-isc-"]},
          {"name": "Late word", "pos": ["N", "A", "Vt", "Vi"], "choices": ["yes"]}]

grammar += [
 G("g8", "Nouns and plurals", "Italian plurals come straight from Latin plural endings, through the same sound changes:\n\n| Vulgar Latin | Italian |\n|---|---|\n| -u → -ī | -o → -i: *" + F("lectu") + "*, *" + F("lectī") + "* |\n| -a → -ae | -a → -e: *" + F("porta") + "*, *" + F("portae") + "* |\n| -e → -ēs | -e → -i: *" + F("cane") + "*, *" + F("canēs") + "* |\n| -us, -ut, -en → -ī | *tempo, tempi*, *nome, nomi* |\n\nThe **Nouns** tables do this for every noun.\n\n**-co and -go.** The sound changes give *amīcī* → **amici**, with a soft c. But many nouns kept a hard c to match the singular: *fuoco* → **fuochi**, not *fuoci*. These are marked with the property *Plural: soft* or left hard, and the hard table turns the c back (`after: č > k / _ i #`). Feminine -ca, -ga is always hard: *vacca, vacche*; *mosca, mosche*.\n\n**Gender.** Nouns in -o are masculine (except *la mano*), nouns in -a feminine, and nouns in -e can be either, so each noun has a *Gender* property."),
 G("g9", "Adjectives", "Adjectives agree with their noun in gender and number, from the Latin endings: *bonu, bona, bonī, bonae* → **buono, buona, buoni, buone**. Adjectives in -e have one form for both genders: *grande, grandi*.\n\nMost adjectives come after the noun (*il vino rosso*), but a few common ones usually come before: *un buon vino*, *una bella casa*, *un grande uomo*."),
 G("g-art", "Articles", "Latin had no word for ‘the’. Spoken Latin used *ille, illa* ‘that’, which lost its first syllable:\n\n| | Masculine | Feminine |\n|---|---|---|\n| Singular | **il** (*illu*) | **la** (*illa*) |\n| Plural | **i** (*illī*) | **le** (*illae*) |\n\n‘A’ comes from *ūnus* ‘one’: **un**, **una**.\n\nThe article changes with the next word. Before a vowel *il* and *la* become **l'** (*l'amico*), and before s + consonant or z the masculine is **lo**, plural **gli** (*lo specchio*, *gli amici*). These are the **joining rules** on the Translate tab, so the translator writes *l'amico* by itself."),
 G("g-pron", "Pronouns", "| | Subject | Object (before the verb) | After a preposition |\n|---|---|---|---|\n| I | **io** (*eo*) | **mi** | **me** (*mē*) |\n| you | **tu** | **ti** | **te** (*tē*) |\n| he | **lui** (*illūī*) | **lo** | **lui** |\n| she | **lei** (*illaeī*) | **la** | **lei** |\n| we | **noi** (*nōs*) | **ci** | **noi** |\n| you all | **voi** (*vōs*) | **vi** | **voi** |\n| they | **loro** (*illōrum*) | **li** | **loro** |\n\nThe object forms are short, unstressed words that lean on the verb and go **before** it: *ti vedo* ‘I see you’. They wore down differently from the stressed forms, so they are typed in as irregular forms of each pronoun.\n\nItalian usually leaves the subject out, because the verb ending already shows who: *vedo* ‘I see’, *vediamo* ‘we see’."),
 G("g10", "Verbs", "Italian keeps the three main Latin classes:\n\n| Latin | Italian | Examples |\n|---|---|---|\n| -āre | -are | *cantāre* → **" + F("cantāre") + "**, *clāmāre* → **" + F("clāmāre") + "** |\n| -ēre, -ere | -ere | *vidēre* → **" + F("vidēre") + "**, *legere* → **leggere** |\n| -īre | -ire | *dormīre* → **" + F("dormīre") + "**, *sentīre* → **" + F("sentīre") + "** |\n\nEach class has a table with four tenses:\n\n- **Present** from the Latin present: *amō, amat, amant* → *amo, ama, amano*.\n- **Imperfect** from the Latin imperfect in -ba-, where b became v: *amābam* → *amavo*.\n- **Past** (the *passato remoto*) from the Latin perfect: *amāvī* → *amai*, *amāvit* → *amò*.\n- **Future**, a new tense built from the infinitive plus *habeō* ‘I have’: *amāre habeō* → *amerò*. Its stress is marked by hand in the table with ˈ (*eˈrō*), because the ending was once a separate word.\n\nVerbs like *finire* add **-isc-** in some forms (*finisco, finisci, finisce*), from the Latin ending -ēscō ‘begin to’. They have the property *Conjugation: -isc-*."),
 G("g-irr", "Words that don't follow the rules", "Real languages have exceptions, and this dictionary has them too, each one explained. Open a word and its history marks the irregular steps **This word only**.\n\n- **Short, common words** wore down irregularly: *dieci*, *oggi*, *re*, *tre*, *io*, and the articles *il, la, i, le*.\n- **Analogy** made forms match each other: *volo* instead of *vuolo* to match *volare*; *leggo* instead of *lego* to match *legge*; *giochi* with a hard c to match *gioco*.\n- **Stress on the last vowel**: *città* and *virtù* lost their last syllable (*cīvitāte, virtūte*), so they are written with an accent.\n- **Irregular verbs** have forms typed in on their **All forms** page: *ho, hai, ha* for *avere*; *sono, sei, è* for *essere*; *vengo, vieni*; *letto, scritto, visto*.\n- **Learned words** were taken back from written Latin around 1300, so they skipped the older changes: *medico* (the rules give *medeco*), *rosa* (*ruosa*), *via* (*vea*), *asino*, *breve*. They are **borrowed from Classical Latin**, the second language in this project, and have their own plural tables."),
 G("g-order", "Word order", "Subject, verb, object, as in Latin's descendants generally. The Translate tab knows:\n\n- Adjectives go after the noun, except *buono*, *bello*, *grande* and *vecchio*, which go before.\n- Object pronouns go before the verb: *ti vedo*.\n- The subject pronoun is left out: *vediamo* ‘we see’.\n- The articles change before vowels and some consonants (*l'amico*, *lo*), and *a*, *di*, *in*, *da* join with the article (*al*, *del*, *nel*, *dal*).\n- English *will* uses the future: *vedrò* ‘I will see’.")]

lessons = []
TH = [("nature","Nature","Sky, water, earth and plants."),("time","Time","Years, nights and hours."),("home","Home","Beds, doors and walls."),("places","Places","Bridges, squares and roads."),
    ("things","Things","Gold, iron and keys."),("food","Food","Bread, wine and milk."),("people","People","Family and friends."),("body","The body","Head to foot."),
    ("animals","Animals","On the farm and in the wild."),("describing","Describing","Good, new, old and more."),("numbers","Numbers","One, three, ten, a hundred.")]
for i, (th, title, intro) in enumerate(TH):
    us = [byit[r[0]]["uid"] for r in ROWS if r[4] == th and byit.get(r[0])]
    lessons.append({"id": "l%d" % (i + 1), "title": title, "intro": intro, "items": [{"k": "w", "u": u} for u in us[:14]]})
vs = [r for r in ROWS if r[4] == "verbs"]
lessons.append({"id": "lv1", "title": "Verbs in -are", "intro": "From Latin -āre.", "items": [{"k": "w", "u": byit[r[0]]["uid"]} for r in vs if r[0].endswith("are")][:14]})
lessons.append({"id": "lv2", "title": "Verbs in -ere and -ire", "intro": "From Latin -ēre, -ere and -īre.", "items": [{"k": "w", "u": byit[r[0]]["uid"]} for r in vs if not r[0].endswith("are")][:14]})
lessons.append({"id": "ls", "title": "Small words", "intro": "Pronouns, and, or, yes, no.", "items": [{"k": "w", "u": byit[r[0]]["uid"]} for r in ROWS if r[4] == "small"][:14]})
PHR = json.load(open('scripts/example-italian/phrases.json')) if __import__('os').path.exists('scripts/example-italian/phrases.json') else []
if PHR:
    lessons.append({"id": "lp", "title": "First sentences", "intro": "Articles, verb endings and word order together.", "items": [{"k": "p", "text": a, "tr": b} for a, b in PHR]})

TR = {"rules": [{"a": "adj", "b": "noun", "o": "after", "s": "np", "ex": "the red wine"},
                {"a": "w:good", "b": "noun", "o": "before", "s": "np", "ex": "a good wine"},
                {"a": "w:beautiful", "b": "noun", "o": "before", "s": "np", "ex": "a beautiful house"},
                {"a": "w:big", "b": "noun", "o": "before", "s": "np", "ex": "a big man"},
                {"a": "w:old", "b": "noun", "o": "before", "s": "np", "ex": "an old friend"},
                {"a": "obj:pron", "b": "verb", "o": "before", "s": "cl", "ex": "I see you"}],
      "lex": {}, "drop": {}, "cells": {}, "ex": [], "prodrop": True,
      "joins": "# the articles before a vowel, s + consonant, z, gn\nil > l' / _ V\nil > lo / _ s C | _ z | _ gn | _ ps\ni > gli / _ V | _ s C | _ z | _ gn | _ ps\nla > l' / _ V\nun > uno / _ s C | _ z | _ gn | _ ps\nuna > un' / _ V\n# a, di, in, da join with the article\na il > al\na lo > allo\na l' > all'\na la > alla\na i > ai\na gli > agli\na le > alle\ndi il > del\ndi lo > dello\ndi l' > dell'\ndi la > della\ndi i > dei\ndi gli > degli\ndi le > delle\nin il > nel\nin lo > nello\nin l' > nell'\nin la > nella\nin i > nei\nin gli > negli\nin le > nelle\nda il > dal\nda lo > dallo\nda l' > dall'\nda la > dalla\nda i > dai\nda gli > dagli\nda le > dalle\n# buono and bello shorten before most nouns: un buon amico, un bel cane, un bell'albero\nbuono > buon / _ V | _ C V | _ C r | _ C l\nbello > bell' / _ V\nbello > bel / _ C V | _ C r | _ C l"}

LAT_CFG = {"classes": cfg["classes"], "stress": "penult", "input": "", "roman": "", "ipa": "", "features": "", "items": []}
latin = {"exv": 3, "id": "latin", "name": "Classical Latin", "fam": "f-romance", "start": 0,
         "note": "Written Latin, as it was read and copied through the Middle Ages. Italian borrowed learned words from it, like medico and rosa, which skipped the sound changes of the spoken language.",
         "lbl": {"a": "Latin", "b": "Latin"}, "cfg": LAT_CFG, "words": latin_words, "parent": None, "paradigms": [], "grammar": [], "lessons": [], "pos": [], "fields": [],
         "tr": {"rules": [], "lex": {}, "drop": {}, "cells": {}, "ex": []}}
L = {"exv": 3, "id": "italian", "name": "Italian", "fam": "f-romance", "start": 0,
   "note": "Vulgar Latin, the spoken Latin of the late Roman Empire, evolving into Italian through 24 sound changes in three stages (100–1300). Every Italian word comes from its Vulgar Latin form by the rules, and the exceptions are marked and explained.",
   "lbl": {"a": "Vulgar Latin", "b": "Italian"}, "cfg": cfg, "words": words, "parent": None, "paradigms": paradigms,
   "grammar": grammar, "lessons": lessons, "pos": [], "fields": fields, "tr": TR}
NRULES = sum(1 for it in cfg["items"] if it.get("t") == "r")
for g in grammar:
    g["body"] = g["body"].replace("the 24 sound changes", "the %d sound changes" % NRULES)
L["note"] = L["note"].replace("24 sound changes", "%d sound changes" % NRULES)
from collections import Counter
_how = Counter()
for w in words:
    fr = (w.get("from") or {}).get("lang")
    _how[fr if w.get("how") == "loan" else ("new" if w.get("entry") == 1300 else "inherited")] += 1
_irr = sum(1 for w in words if any(r["rule"].startswith("=") for r in w.get("irr", [])))
grammar.insert(1, G("g-src", "Where the words come from",
  "The dictionary has **%d words**, about two thousand of the most common in Italian, and each one shows how it got into Italian:\n\n| Origin | Words | Examples |\n|---|---|---|\n| Inherited from Vulgar Latin | %d | *acqua, casa, fuoco, dire, bello* |\n| Learned words from written Latin | %d | *medico, importante, famiglia, decidere* |\n| Formed in Italian | %d | *finalmente, pomodoro, ragazza* |\n| From Germanic languages | %d | *guerra, bianco, guardare, ricco* |\n| From French and Provençal | %d | *mangiare, giardino, viaggio* |\n| From Greek | %d | *problema, idea, zio* |\n| From Arabic | %d | *zucchero, caffè, arancia* |\n| From Spanish and English | %d | *regalo, patata, sport, film* |\n\nInherited words come out of the sound changes. Real words don't always behave: **%d** inherited words took a turn the rules can't explain (sporadic voicing in *luogo, pagare, strada*, analogy in *muoviamo*), and their history ends with a step marked **This word only** that says what the rules alone would give. Borrowed and learned words enter around 1300 in their Italian shape, so they skip the older changes, exactly as they did in history." % (
    len(words), _how["inherited"], _how["latin"], _how["new"], _how["germanic"], _how["french"], _how["greek"], _how["arabic"], _how["spanish"] + _how["english"], _irr)))
# lessons of the most common words, in the order of the list
_lw = [u for u in BIG_ORDER if next(x for x in words if x["uid"] == u)["pos"] in ("N", "A", "Vt", "Vi", "ADV")][:140]
for i in range(0, len(_lw), 14):
    lessons.append({"id": "lc%d" % (i // 14 + 1), "title": "Common words %d" % (i // 14 + 1), "intro": "From the most common Italian words.", "items": [{"k": "w", "u": u} for u in _lw[i:i + 14]]})
ws = {"v": 2, "active": "italian", "families": [{"id": "f-romance", "name": "Romance languages", "note": "Latin and its descendants. This is your own copy: change anything, or add another Romance language from Vulgar Latin."}], "langs": [L, latin] + src_langs, "learn": {"xp": 0, "streak": 0, "last": "", "done": {}}}
json.dump(ws, open('public/studio/example.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(cfg, open('scripts/example-italian/cfg_final.json', 'w'), ensure_ascii=False)
print("words", len(words), "grammar", len(grammar), "lessons", len(lessons), "tables", len(paradigms))
