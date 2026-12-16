# Sound changes and derivation

The **Sound changes** page holds the regular changes that turn words of an earlier language into this one. You write the changes, try them on any words step by step, then **derive** this language’s inherited words from the source language. Each derived entry keeps its earlier forms and the changes it went through.

## The source language

At the top, choose the **source language**: the earlier language whose words this one inherits. It defaults to the parent set in [Language settings](language-settings#details). The source must be in the same project (or be your own). You can write and test rules without one; deriving needs it.

## Writing rules

Rules are written in the editor, one change per line, applied from top to bottom:

```
V = a e i o u
C = p t k b d g m n s l r

Lenition: {p t k} > {b d g} / V _ V
Apocope: V > 0 / V C _ #
== Middle period ==
k > tʃ / _ {i e}
```

The full notation is described in [Sound change notation](sound-change-notation). The editor helps:

- **Insert** adds ready-made lines: a class, a change, a named rule, a rule with steps, a stage, syllables and stress, spelling.
- **Problems** are listed above the editor with their line numbers; click **Line N** to jump to it. Problem lines are marked in the margin.
- <kbd>Tab</kbd> indents (for rules with steps); <kbd>Ctrl S</kbd> saves.
- **Example** loads a complete example to learn from (after asking, if there are rules to replace).
- **Open a file** reads a `.txt` or Lexurgy `.lsc` file; **Download** saves the rules as a file.

### Three notations

The switch above the editor chooses the notation:

| Notation | For |
|---|---|
| **Simple** (default) | One change per line, `p > b / V _ V`. Covers classes, environments, lists, optional sounds, exceptions, simultaneous changes, named rules with steps, repeating rules, stages, syllables, stress, features, and spelling in and out. |
| **Advanced** | The full [Lexurgy notation](advanced-notation), for rule files written for Lexurgy or for features beyond the simple notation. |
| **Classic** | The studio’s original rule list, shown only for languages that already have rules in it. |

Each notation keeps its own text; only the selected one is used. **Open in advanced notation** writes your simple rules out in Lexurgy notation, to continue there. **Convert classic rules** turns a classic rule list into the selected notation; built-in commands such as `syncope` cannot be converted and are left as notes to rewrite.

Rules are saved only when you press **Save**. Until then, reloading the page brings the saved rules back.

## Trying words

Under **Try words**, type words of the source language, one per line. Each line shows its result and, if the rules write a spelling, its IPA. Select a word to see:

- its **stages**: the source form, the form at each stage you marked (`== Old Kel ==`), and the result;
- the **trace**: every rule that changed the word, with the form before and after, by your rule names (unnamed rules show their own text).

A **syllables?** mark means a word could not be divided by your syllable patterns at some point; the warning names the form, and rules about syllables treat it as one syllable. Usually a class is missing a sound.

## Deriving words

With a source language chosen and the rules saved, the **Derive** section shows what the rules make of every word of the source language:

| Tab | Shows |
|---|---|
| Not derived yet | Source words with no descendant in this language |
| Would change | Descendants that the current rules would now make differently |
| Up to date | Descendants that already match the rules |
| All | Everything |

Each row has the source word, its meaning, the derived form and IPA, what is now in the dictionary, and the changes.

- **Create N new entries** adds a descendant for every word not derived yet. Each new entry is a draft with the derived headword and IPA, the source word’s meanings and part of speech, an etymology recording the source word, its earlier forms and every change, and an *Inherited from* relationship to the source entry.
- **Update N changed** re-derives the descendants that would change (after asking): their headword, IPA and sound history are updated; meanings and everything else you added are kept.

Every created or updated entry records the change in its history, so it can be restored. Deriving is done in batches, so large dictionaries work, and the preview waits until you stop typing before recomputing.

> **Tip:** derive early and often. Write a few rules, derive, look at the results in the dictionary, adjust the rules, then **Update changed**.

## Notes

- The derived headword is the result after the **Write:** spelling rules, and the IPA is the form before them. Without Write rules, the result is the headword and no IPA is set.
- Words of the source language marked *Deprecated* are still derived; mark or delete the descendants you do not want.
- Your own edits to a derived headword are overwritten by **Update changed** for that entry; correct the rules instead, or add an exception with `unless`.
