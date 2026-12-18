# 29. Large lexicons

Sound changes are developed on a sample of test words and then applied to an entire dictionary. This chapter describes derivation at that scale, the cost of different rule types, and the organization of long rule sets.

## Derivation

Rules are applied in the browser, one word at a time. A set of about a dozen rules processes several thousand words per second on an ordinary computer; in Glossopoeia’s tests, 10,000 words passed through the fourteen rules of the [walkthrough](cb-walkthrough) in about one and a half seconds. Mobile devices are slower, but a dictionary of a few thousand words still derives within seconds.

To derive a dictionary:

1. Save the rules. The preview indicates when it is based on unsaved rules.
2. Open **Derive**, below the workspace. It applies the rules to every headword of the source language and groups the results as **Not derived yet**, **Would change** and **Up to date**.
3. **Create new entries** or **Update changed**. Entries are written in batches of 200, with a progress count.

Derivation is unavailable while the rules contain errors.

## The cost of rules

Most rules cost little. A few constructions examine many positions for every sound and become noticeable with long words and large dictionaries:

| Construction | Reason for its cost | Alternative, where appropriate |
|---|---|---|
| `…` | considers every position before or after the target | `C*`, `V C*`, or an explicit context |
| `@repeat` | applies the rule repeatedly, up to 100 times | a list rule, or `@ltr` |
| `@ltr`, `@rtl` with distant conditions | re-examines the word after each change | apply directionally only where a change must feed the next match |
| functions called with long lists | one application per item | a single list rule, if the items need not apply in sequence |

In the same tests, three long-distance rules applied to 10,000 long words took about three seconds. Clarity should take precedence: write the rule that states the change most directly, and simplify only if derivation is perceptibly slow.

## Testing before deriving

| Tool | Use |
|---|---|
| expected results (`word = expected`) | every result is rechecked after each edit |
| **Would change** | lists exactly which entries a revision affects, before anything is written |
| the **Run** menu | applies one section, one function or a selection of lines |
| entry history | every update to a derived entry is recorded and can be reverted |

A representative test set of twenty to fifty words, covering every sound in every position and each interaction of interest, catches most errors before a derivation.

## Organizing long rule sets

A history of a hundred or more rules remains manageable with consistent structure:

- **Sections** for historical periods, each with a brief comment summarizing the period.
- **Classes and variables** declared at the top, so that the same sets of sounds have the same names throughout.
- **Functions** for processes that recur or that should be testable in isolation ([Variables and functions](sc-functions)).
- **Comments** identifying each change (`// rhotacism`, `// Verner’s law`).
- **Download** to keep versions of the rules as text files, and **Open** to restore them.
- **Intermediate languages** for long shared histories ([Language families](cb-stages#language-families)), which keep each language’s rules shorter.
