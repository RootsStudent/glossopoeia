# 2. Your first sound change

This chapter takes you from an empty editor to three working sound changes, and explains what the sound changer does with each.

## Changing one sound into another

Type this into the editor:

```
p > f
```

and these words under **Test words**, one per line:

```
pater
kapa
tika
```

The results appear next to each word as you type:

| Input | Output |
|---|---|
| pater | fater |
| kapa | kafa |
| tika | tika |

This is the change Proto-Indo-European *p* underwent in Germanic, which is why Latin has *pater* and English *father*. *tika* has no p, so the rule leaves it alone.

## The structure of a rule

```
p > f
```

| Input | Output |
|---|---|
| pip | fif |

- `p` is the **target**: the sound that changes.
- `>` is the **arrow**. It is always written `>`; other arrows (`->`, `=>`, `→`) are errors, so there is one way to write every rule.
- `f` is the **change**: what the target becomes.

Spaces around the parts don’t matter: `p>f` is the same rule. A line that starts with `//` is a comment, and so is anything after `//` on a line.

## A rule applies to the whole word

A rule changes every place in the word where it matches, as you saw with *pip*. To limit it, add an **environment** after a `/`:

```
p > f / #_
```

| Input | Output |
|---|---|
| pip | fip |

`#` is the edge of the word and `_` stands for the target, so `#_` means “at the start of the word”. Chapter 4 covers environments in full.

## Applying a rule to a word list

Every line under Test words is a word, and each is run through all the rules separately. Two things help with longer lists:

- **Expected results.** Write `word = expected` to check a result: `pater = fater`. The word gets ✓ when the result matches and ✗ when it doesn’t, so when you add a rule later you see at once if it broke an earlier result.
- **Several words on a line.** A line can hold a short phrase; each space is a word boundary, and rules never reach from one word into the next.

To apply your rules to a whole dictionary, use them inside a language and **Derive** its words from the parent language; see [Developing a daughter language](cb-daughter).

## Understanding the output

For each word the results show:

- the **output** in IPA;
- the **spelling**, if you have `write` lines (see [Spelling](cb-notation#spelling-and-ipa));
- the form at the end of each **section**, if your rules have sections (chapter 21);
- a ✓ or ✗ if you gave an expected result.

Click a word to see its **Trace**: every rule that changed it, in order, with the form before and after. When a result surprises you, the trace tells you which rule did it.

## Your first three sound changes

Now write a short history of three changes, one after another:

```
// 1. Grimm's law, first step: voiceless stops become fricatives
{p t k} > {f θ x}
// 2. voiced stops between vowels become fricatives
{b d g} > {β ð ɣ} / V_V
// 3. a final vowel is lost
V > 0 / _#
```

| Input | Output |
|---|---|
| pater | faθer |
| kaba | xaβ |
| dogu | doɣ |

Three new pieces of notation appear here:

- **Lists.** `{p t k} > {f θ x}` pairs the lists item by item: p becomes f, t becomes θ, k becomes x, all in one rule.
- **Classes.** `V` is the built-in class of all vowels, so `V_V` is “between any two vowels”.
- **Deletion.** `0` after the arrow means nothing: `V > 0 / _#` deletes a final vowel.

Follow *kaba* through the rules: k becomes x (*xaba*), b becomes β between vowels (*xaβa*), and the final a is lost (*xaβ*). The order matters: rule 3 removes the vowel after β, but by then rule 2 has already applied. If rule 3 came first, *kaba* would become *kab*, and the b would no longer be between vowels. [Chapter 18](cb-rule-ordering) is about exactly this.

## Next

[Chapter 3](cb-notation) explains the notation: IPA, classes, features, and the special symbols.
