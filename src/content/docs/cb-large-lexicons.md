# 29. Performance and large lexicons

Sound changes are written and tested on a handful of words, then applied to a whole dictionary. This chapter covers working at that scale: how derivation runs, what makes rules slow, and how to keep a long set of changes manageable.

## Applying changes to large word lists

Rules run in your browser, one word at a time. As a guide, a set of about a dozen rules runs at several thousand words per second on an ordinary computer (in our tests, 10,000 words through the 14 rules of the [walkthrough](cb-walkthrough) took about a second and a half). A phone is slower, but a dictionary of a few thousand words still derives in seconds.

**Deriving a dictionary**:

1. **Save** the rules (the preview warns when it is using unsaved ones).
2. Open **Derive** below the workspace. It runs the rules on every headword of the source language and sorts the results into **Not derived yet**, **Would change** and **Up to date**.
3. **Create new entries** or **Update changed**. Entries are written in batches of 200, with a progress count.

Derivation only runs when the rules have no errors.

## Optimizing complex rules

Most rules cost almost nothing. A few patterns are more expensive, because they look across the whole word for every sound:

| Pattern | Cost | Cheaper alternative, if it fits |
|---|---|---|
| `…` (anything in between) | looks at every position before or after | `C*`, `V C*`, or a fixed context |
| `@repeat` | re-runs the rule until nothing changes (at most 100 times) | a list rule, or `@ltr` |
| `@ltr` / `@rtl` with long-distance environments | re-checks after each change | only where the change must be seen by the next match |
| many functions called with long lists | one run of the function per item | one list rule, if the items don’t need to apply in order |

These only matter with long words and large lexicons; in our tests, three long-distance rules over 10,000 long words took about three seconds. Write the rule that states the change most clearly first, and optimize only if deriving feels slow.

## Testing rules before applying them

The sound changer is built for testing before committing:

- **Test words with expected results** (`word = expected`) check every result each time you edit.
- **Would change** in Derive shows exactly which dictionary entries a rule change affects, before anything is written. Look through it after every significant change.
- **Run part of the rules** with the **Run** selector (a section, a function, or selected lines) to check one stage at a time.
- Every update to a derived entry is recorded in its **history** and can be undone.

A good routine: keep twenty to fifty test words that cover every sound in every position, plus words for each tricky interaction. Only derive the dictionary once those all have a ✓.

## Managing long sequences of changes

A history of a hundred rules or more stays readable with structure:

- **Sections** for periods, each with a short comment saying what happened in that period.
- **Classes and variables** at the top, so every rule uses the same names for the same sets of sounds.
- **Functions** for processes that apply more than once, or that you want to test alone.
- **Comments** on every rule that isn’t self-explanatory: `// rhotacism`, `// Verner's law`.
- **Download** the rules (plain text) to keep versions, or to share them; **Open** loads a file back.
- **Intermediate languages** for long shared histories ([chapter 21](cb-stages#maintaining-multiple-daughter-languages)): deriving in two steps keeps each language’s rules shorter.
