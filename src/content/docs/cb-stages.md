# 21. Creating multiple historical stages

A long history passes through stages: Latin, Vulgar Latin, Old Spanish, Modern Spanish. This chapter shows how to organize changes by period, see the form of each word at each stage, and manage several daughter languages that share part of their history.

## Proto-language to intermediate language

A line `== Name ==` starts a **section**. Everything below it, up to the next section, belongs to that period, and the form of each word at the end of the section is kept:

```
== Early Kesh ==
{ai au} > {eː oː}
stress penult

== Middle Kesh ==
[+plosive, -voice] > [+voice] / V_V
UNSTRESSED > ə / _#
```

| Input | Output |
|---|---|
| taupaka | toːˈbagə |
| kaiti | ˈkeːdə |
| patana | paˈdanə |

For each word, the results list the form at the end of every section:

| Word | Early Kesh | Middle Kesh |
|---|---|---|
| taupaka | toːˈpaka | toːˈbagə |
| kaiti | ˈkeːti | ˈkeːdə |
| patana | paˈtana | paˈdanə |

*kaiti* becomes *keːti*, a word of two syllables, so the penult is the first syllable. When words are derived into a dictionary, these intermediate forms are recorded in each entry’s etymology.

## Intermediate language to modern language

Add a section for each later period. Each one starts from the result of the one before:

```
== Early Kesh ==
{ai au} > {eː oː}
stress penult

== Middle Kesh ==
[+plosive, -voice] > [+voice] / V_V
UNSTRESSED > ə / _#

== Modern Kesh ==
ə > 0 / _#
[+obstruent] > [-voice] / _#
```

| Input | Output |
|---|---|
| taupaka | toːˈbak |
| kaiti | ˈkeːt |
| patana | paˈdan |

| Word | Early Kesh | Middle Kesh | Modern Kesh |
|---|---|---|---|
| taupaka | toːˈpaka | toːˈbagə | toːˈbak |
| kaiti | ˈkeːti | ˈkeːdə | ˈkeːt |
| patana | paˈtana | paˈdanə | paˈdan |

Notice *taupaka*: k voiced to g in Middle Kesh, and devoiced again in Modern Kesh once it became final. The modern form looks as if nothing happened to the k, but the history shows two changes. That is why the intermediate stages are worth keeping.

## Organizing chronological sound changes

Some habits that keep a long history manageable:

- **One section per period**, named after the stage it produces (*Old Keshi*, not *Changes 2*).
- **A comment on each change** saying what it is (`// rhotacism`), so the file reads as a history.
- **Stress at the right moment**: place it at the start of the period whose changes depend on it, and again after any change that moves it.
- **Functions for processes that recur** (a harmony rule that must apply after several later changes): define once, call in each section that needs it (see [chapter 10](cb-vowel-harmony#a-complete-system-finnish)).
- **Expected results for every period.** In Test words, a line `== Middle Kesh ==` runs the words below it with that section only, so you can check each period on its own:

```
== Middle Kesh ==
toːpaka = toːbagə
```

## Comparing historical stages

Four ways to compare stages:

| Where | What it shows |
|---|---|
| the results for each test word | the form at the end of every section |
| **Trace** for a word | every change, in order, with the form before and after |
| the **Outline** ▶ for a section | that section alone, run on every test word |
| a derived entry’s **Etymology** | the source word, every intermediate form, and every change |

To compare stages across the whole lexicon, make each important stage a language of its own (below), derive it, and use [Compare languages](statistics-and-analysis).

## Maintaining multiple daughter languages

Real families split: Latin gave Spanish, French and Italian, which share some changes and not others. There are two ways to model a family.

**Each daughter derives from the proto-language.** Give every daughter the proto-language as its parent, and write each daughter’s full history in its own Sound changes. Shared early changes are repeated in each daughter’s rules. This is simplest when the daughters share little.

**A shared intermediate language.** When daughters share a long common period, make that period a language of its own:

| Language | Parent | Its sound changes |
|---|---|---|
| Proto-Kesh | none | none: the starting point |
| Common Keshic | Proto-Kesh | the shared changes |
| West Keshic | Common Keshic | West Keshic’s own changes |
| East Keshic | Common Keshic | East Keshic’s own changes |

Derive Common Keshic from Proto-Kesh first, then each daughter from Common Keshic. A change to the shared period is then made once, in Common Keshic: derive it again (**Update changed**), and then update each daughter.

**Keep the daughters comparable.** Use the same test words in every daughter’s sound changes, so you can see how each one treats the same proto-word.
