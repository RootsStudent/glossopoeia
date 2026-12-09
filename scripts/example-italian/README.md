# Latin to Italian example

Builds `public/studio/example.json`: Vulgar Latin evolving into Italian, with about 2,100 common words.

    sh scripts/example-italian/build.sh

- `lex.py`: the first words, each `Italian|Vulgar Latin|meaning|part of speech|theme`.
- `big*.txt`: the rest. Each line is `italian|source|meaning|part of speech|kind|extras`.
  Kinds: `i` inherited, `l` learned from Latin, `g` Germanic, `f` French or Provençal, `k` Greek, `a` Arabic, `s` Spanish, `e` English, `n` formed in Italian.
  Extras (separated by `;`): `m`/`f` gender, `inv`, `soft`/`hard` plural, `isc`, `pl=…`, `p=…` (the Vulgar Latin form, if it differs from the source), `n:…` a note, or the Italian word with `ˈ` before the stressed syllable.
- `irv.py`: irregular verbs (only the forms that differ from the regular ones).
- `bigpipe.py`: derives every word and every table form, compares it with real Italian, and records what the rules miss as an irregular change or a typed-in form.
