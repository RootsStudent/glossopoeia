import json, sys, re, subprocess
sys.path.insert(0,'scripts/example-italian'); from lex import ROWS
cfg=json.load(open('scripts/example-italian/cfg.json'))
POS={'N','Vt','Vi','A','ADV','PRON','CONJ','DET','NUM','ADP','PART'}
words=[]; uid=1; byit={}
for it,lat,gloss,pos,theme in ROWS:
    assert pos in POS, pos
    w={"uid":"it%d"%uid,"proto":lat,"pos":pos,"gloss":gloss,"how":"root","parts":[],"note":""}
    uid+=1; words.append(w); byit[it]=w
notes={"fuoco":"Short ŏ in an open next-to-last syllable became the diphthong uo.","piede":"Short ĕ in an open next-to-last syllable became the diphthong ie.",
 "cielo":"ae became open e, which then became ie; c before e became the sound written c (tʃ).","oro":"au became o.","cosa":"Latin causa ‘cause, case’ came to mean ‘thing’.",
 "figlio":"li before a vowel became the sound written gli.","occhio":"oculu lost its middle vowel (oclu), cl became chi, and the consonant doubled.",
 "notte":"ct became tt.","acqua":"qu doubled between vowels.","piazza":"ti before a vowel became zz.","pesce":"sc before e became the sound written sc (ʃ).",
 "cavallo":"Vulgar Latin caballu (a workhorse) replaced classical equus; b became v between vowels.","duomo":"Latin domu ‘house’ survives as duomo, the house of God: the cathedral.",
 "donna":"Vulgar Latin domna (from domina ‘mistress’) lost its middle vowel early; mn became nn.","popolo":"No diphthong: the stress is on the third-to-last syllable.",
 "vecchio":"vetulu → vetlu → veclu: tl became cl, then chi.","noi":"In nōs and vōs, final s became i.","pieno":"pl became pi.","chiave":"cl became chi.","fiore":"fl became fi.",
 "legge":"g between vowels before e doubled.","braccio":"ci before a vowel became cc.","faccia":"ci before a vowel became cc.","vigna":"ni before a vowel became gn."}
for k,v in notes.items():
    if k in byit: byit[k]["note"]=v
# meaning changes over time
byit["cosa"]["hist"]=[{"y":500,"k":"shift","g":"thing"}]; byit["cosa"]["gloss"]="cause; case"
byit["duomo"]["gloss"]="house"; byit["duomo"]["hist"]=[{"y":1000,"k":"shift","g":"cathedral"}]
byit["villa"]["gloss"]="farmstead"; byit["villa"]["hist"]=[{"y":800,"k":"shift","g":"country house"}]
byit["cavallo"]["gloss"]="workhorse"; byit["cavallo"]["hist"]=[{"y":400,"k":"shift","g":"horse"}]
byit["capo"]["hist"]=[{"y":900,"k":"add","g":"chief"}]
byit["testa"]=None
# compounds built in Vulgar Latin (two-word expressions that became one)
def comp(gloss,pos,parts,note):
    global uid
    src=[byit[p] for p in parts]
    w={"uid":"it%d"%uid,"proto":"".join(x["proto"] for x in src),"pos":pos,"gloss":gloss,"how":"comp","parts":[[x["gloss"].split(";")[0],x["proto"]] for x in src],"note":note}
    uid+=1; words.append(w); return w
def T(id,name,pos,cols,rows,**kw):
    t={"id":id,"name":name,"pos":pos,"where":[],"rules":[],"after":[],"changes":[],"from":None,"until":None,"cond":"","origin":"italian","cols":cols,"rows":[{"label":r[0],"cells":r[1]} for r in rows]}
    t.update(kw); return t
F=lambda it: subprocess.check_output(["node","-e","const W=require('./public/studio/evolve.js'),c=require('./scripts/example-italian/cfg.json');process.stdout.write(W.makeEngine(c).derive(process.argv[1]).was)",it]).decode()
G=lambda id,t,b: {"id":id,"title":t,"body":b}
grammar=[
 G("g1","About this example","This is a real language history: how **Vulgar Latin**, the everyday spoken Latin of the late Roman Empire, became **Italian**. Every word in the dictionary is entered in its Vulgar Latin form, and the 24 sound changes on the **Changes** tab turn it into modern Italian spelling. Nothing is typed in by hand: *focu* becomes *fuoco* because of the rules.\n\n- Open any word and look at **How it changed** to see each step, or drag the **time machine** to see it in any year from 100 to 1300.\n- The rules are in three dated stages: **Vulgar Latin** (100–500), **Early Italo-Romance** (500–900) and **Old Italian** (900–1300).\n- **Forms tables** make noun plurals and adjective endings from the Latin endings, so *cane* → *canēs* → **cani**.\n- A few meanings change over time: *causa* ‘cause’ became *cosa* ‘thing’, and *domu* ‘house’ became *duomo* ‘cathedral’.\n- Real languages have exceptions. *Words that don't follow the rules* lists some famous ones and why."),
 G("g2","Writing Vulgar Latin","The earliest forms are written like Latin, with a few conventions:\n\n- A **macron** marks a long vowel: *ā ē ī ō ū*. Length matters, because long and short vowels develop differently.\n- Final **-m** is already gone (it had stopped being pronounced), so nouns appear as *focu*, *rosa*, *cane*.\n- **c** is always [k], **qu** is [kʷ], **x** is [ks]; **h** was silent and is dropped.\n- **j** is written for consonantal i (*jūstu*, *jocāre*) and **v** for consonantal u.\n\nThese are handled by the **Input spelling** under Sounds, stress and spelling: `c > k`, `qu > q`, `x > ks`, `h > *`."),
 G("g3","Stress","Latin stress depends on syllable weight, and the first rule, `stress weight`, places it:\n\n- the **next-to-last** syllable if it is heavy (a long vowel, or followed by two consonants): *amĪcu*, *cabAllu*;\n- otherwise the **third-to-last**: *pOpulu*, *fĪliu*.\n\nThe stressed vowel then decides how each vowel develops."),
 G("g4","Vowels","Latin had ten vowels, five short and five long. Length disappeared and became a difference in quality:\n\n| Latin | ī | i | ē | e | a ā | o | ō | u | ū |\n|---|---|---|---|---|---|---|---|---|---|\n| Stressed | i | e | e | ɛ | a | ɔ | o | o | u |\n| Unstressed | i | e | e | e | a | o | o | o | u |\n\nSo *pira* gives **"+F("piru")+"**, *siccu* gives **"+F("siccu")+"**, and *russu* gives **"+F("russu")+"**. The diphthongs **ae** and **au** became open e and o: *caecu* → **"+F("caecu")+"**, *auru* → **"+F("auru")+"**."),
 G("g5","The diphthongs ie and uo","A stressed open **ɛ** or **ɔ** in an open next-to-last syllable split into a diphthong:\n\n| Vulgar Latin | Italian |\n|---|---|\n| pede | **"+F("pede")+"** |\n| petra | **"+F("petra")+"** |\n| leve | **"+F("leve")+"** |\n| focu | **"+F("focu")+"** |\n| bonu | **"+F("bonu")+"** |\n| novu | **"+F("novu")+"** |\n| homō | **"+F("homō")+"** |\n\nIt didn't happen in closed syllables (*lectu* → **"+F("lectu")+"**, *porta* → **"+F("porta")+"**) or when the stress was further back (*populu* → **"+F("populu")+"**)."),
 G("g6","Consonants","- **Palatalization**: c and g before e and i became the sounds written *c* and *g*: *centu* → **"+F("centu")+"**, *gente* → **"+F("gente")+"**.\n- **l after a consonant became i**: *plēnu* → **"+F("plēnu")+"**, *clāve* → **"+F("clāve")+"**, *flōre* → **"+F("flōre")+"**.\n- **Clusters assimilated**: *nocte* → **"+F("nocte")+"**, *septem* → **"+F("septem")+"**, *saxu* → **"+F("saxu")+"**, *somnu* → *sonno*, *mēnse* → **"+F("mēnse")+"**.\n- **Consonant + i before a vowel**: *platea* → **"+F("platea")+"**, *fīliu* → **"+F("fīliu")+"**, *vīnea* → *vigna*, *facia* → **"+F("facia")+"**.\n- **b between vowels became v**: *caballu* → **"+F("caballu")+"**, *faba* → **"+F("faba")+"**.\n- **qu doubled**: *aqua* → **"+F("aqua")+"**.\n- **sc before e** became the sound written *sc*: *pisce* → **"+F("pisce")+"**."),
 G("g7","Endings","Italian words end in a vowel:\n\n- final **-m** was gone already in Vulgar Latin;\n- final **-s**, **-t** and **-n** were lost: *tempus* → **"+F("tempus")+"**, *caput* → **"+F("caput")+"**, *nōmen* → **"+F("nōmen")+"**, *et* → **"+F("et")+"**;\n- but plural **-ēs** became **-i** (*canēs* → *cani*), and *nōs*, *vōs* became **"+F("nōs")+"**, **"+F("vōs")+"**.")]
