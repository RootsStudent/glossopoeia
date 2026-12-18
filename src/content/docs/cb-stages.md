# 21. Historical stages

A language’s history passes through recognizable stages: Latin, Vulgar Latin, Old Spanish, Modern Spanish. Dividing sound changes into periods makes a long history intelligible and allows the form of each word to be inspected at each stage. This chapter describes sections, the comparison of stages, and the modelling of language families with several daughters.

## Sections

A line `== Name ==` begins a **section**, which extends to the next section line. The form of each word at the end of every section is recorded as an intermediate stage:

```
== Early Kesh ==
{aj aw} > {eː oː}
stress penult

== Middle Kesh ==
[+plosive, -voice] > [+voice] / V_V
UNSTRESSED > ə / _#
```

The examples in this chapter use a constructed language, Kesh.

| Input | Output | |
|---|---|---|
| *tawpaka* | *toːˈbagə* | aw > oː; stress; voicing; final reduction |
| *kajti* | *ˈkeːdə* | aj > eː; stress on the first of two syllables; voicing; reduction |
| *patana* | *paˈdanə* | stress; voicing of the second t; reduction |

The results for each word list every stage:

| Proto-Kesh | Early Kesh | Middle Kesh |
|---|---|---|
| *tawpaka* | *toːˈpaka* | *toːˈbagə* |
| *kajti* | *ˈkeːti* | *ˈkeːdə* |
| *patana* | *paˈtana* | *paˈdanə* |

When words are derived into a dictionary, these intermediate forms are recorded in each entry’s etymology.

## Successive periods

Each further section applies to the output of the one before:

```
== Early Kesh ==
{aj aw} > {eː oː}
stress penult

== Middle Kesh ==
[+plosive, -voice] > [+voice] / V_V
UNSTRESSED > ə / _#

== Modern Kesh ==
ə > 0 / _#
[+obstruent] > [-voice] / _#
```

| Input | Output | |
|---|---|---|
| *tawpaka* | *toːˈbak* | final ə is lost; final g devoices |
| *kajti* | *ˈkeːt* | final ə is lost; final d devoices |
| *patana* | *paˈdan* | final ə is lost |

| Proto-Kesh | Early Kesh | Middle Kesh | Modern Kesh |
|---|---|---|---|
| *tawpaka* | *toːˈpaka* | *toːˈbagə* | *toːˈbak* |
| *kajti* | *ˈkeːti* | *ˈkeːdə* | *ˈkeːt* |
| *patana* | *paˈtana* | *paˈdanə* | *paˈdan* |

The history of *tawpaka* illustrates why intermediate stages matter. Its second k was voiced to g in Middle Kesh, and devoiced again in Modern Kesh once the loss of the final vowel had made it word-final. Comparing Proto-Kesh *-ka* with Modern Kesh *-k*, the stop appears never to have changed; the stages reveal two changes.

## Organizing a long history

| Practice | Purpose |
|---|---|
| one section per period, named after the stage it produces | the results then show the language at each named stage |
| a comment on each change (`// rhotacism`) | the rules read as a history |
| stress assignment at the start of the period whose changes depend on it, and again after changes that move it | stress-conditioned rules see the intended stress |
| functions for processes that recur across periods | a harmony rule, for instance, can be reapplied after later changes ([Variables and functions](sc-functions)) |
| expected results for each period | errors are detected where they arise |

In Test words, a line `== Middle Kesh ==` applies only that section to the words that follow it, so that each period can be tested independently:

```
== Middle Kesh ==
toːpaka = toːbagə
```

## Comparing stages

| Where | What it shows |
|---|---|
| the results for each test word | the form at the end of every section |
| **Trace** | every change applied to one word, with the form before and after |
| the **Outline**, running one section | the effect of a single period on every test word |
| a derived entry’s **Etymology** | the source word, each intermediate form, and each change |

To compare stages across the whole lexicon, each significant stage can be made a language of its own, derived from the previous one, and compared with [Compare languages](statistics-and-analysis).

## Language families

Real families branch: Latin gave rise to Spanish, French and Italian, which share some changes and differ in others. A family can be modelled in two ways.

**Direct derivation.** Each daughter has the proto-language as its parent, and its sound changes contain its complete history, including any changes it shares with its sisters. This is simplest when the daughters share little.

**A shared intermediate language.** When daughters share a substantial common history, the common stage becomes a language in its own right:

| Language | Parent | Sound changes |
|---|---|---|
| Proto-Kesh | none | none |
| Common Keshic | Proto-Kesh | the shared changes |
| West Keshic | Common Keshic | West Keshic innovations |
| East Keshic | Common Keshic | East Keshic innovations |

Common Keshic is derived from Proto-Kesh, and each daughter from Common Keshic. A revision to a shared change is then made once, in Common Keshic; deriving again updates Common Keshic, after which each daughter is updated in turn.

Using the same test words in every daughter makes the treatment of each proto-form directly comparable across the family.
