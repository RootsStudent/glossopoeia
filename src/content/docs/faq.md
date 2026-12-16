# Questions and answers

## Accounts and data

**Is my work private?**
Yes, until you share or publish it. Access is enforced by the database itself, so nobody without access can read a private language. See [Sharing and publishing](sharing-and-publishing).

**Can I get all my data out?**
Yes. **Export → JSON** saves a whole language, with every entry and setting, in one file; CSV, TSV and Excel give you tables. See [Import and export](import-export#exporting).

**I deleted something by mistake.**
Entries: **Language settings → Deleted entries → Restore**. A change to an entry: its **Edit history → Restore the version before this**. A language or project: the **Trash**, for 30 days. See [History, trash and backups](history-and-safety).

**Does it work offline?**
The dictionary needs a connection. The [studio](studio) keeps an offline copy of the projects you have opened on a device.

**Does it work on a phone?**
Yes. Every page works on a phone; wide tables become cards, and the sidebar opens from the menu button.

## Dictionary

**How many entries can a dictionary have?**
Tens of thousands. The table only draws the rows on screen, and searching and filtering happen instantly in the browser.

**What’s the difference between a definition, a translation and a gloss?**
A *definition* explains the meaning in full; a *translation* is the equivalent word in English (or your working language); a *gloss* is the short label used in interlinear examples, such as `go.PST`. Use any combination. See [Entries](entries#meaning).

**Can I add my own fields?**
Yes: **Language settings → Custom fields** (short or long text, number, a choice or several choices from a list, yes/no, a date, a link). See [Language settings](language-settings#custom-fields).

**Why don’t my inflected forms show up in search?**
They do, if they come from an [inflection table](inflection-tables) or are typed into an entry’s **Forms**. After changing a table, search uses the new forms straight away.

**How do I type IPA?**
With your system’s keyboard or an IPA keyboard app, or paste from the Pronunciation page’s inventory. Easier: set up [spelling rules](pronunciation#from-spelling-to-pronunciation), then **From spelling** next to an entry’s IPA field fills it in, and **Add IPA to N entries** on the Pronunciation page does it for many entries at once.

## Sound changes

**Do I need to learn Lexurgy?**
No. The [simple notation](sound-change-notation) covers most rules in a readable form, such as `p > f / V _ V`. The [advanced notation](advanced-notation) is there when you need it, and is compatible with Lexurgy files.

**Will running sound changes change my words?**
Trying words never changes anything. **Deriving** creates or updates entries in a daughter language, each with its own history; the source language is never changed.

**Why does a word show “syllables?”**
The rules use syllables, and that form couldn’t be divided by your syllable pattern. Check the `Syllables:` line covers it. See [Advanced notation](advanced-notation#syllables).

**I have rules from the studio.**
Open them in **Classic** mode, which runs them exactly as the studio did, or **Convert classic rules** to the new notation. See [The studio](studio#moving-to-the-dictionary).

## Sharing

**Can someone help me edit?**
Put the language in a project and invite them as an editor. See [Sharing and publishing](sharing-and-publishing#working-with-others).

**What does a published dictionary show?**
Headwords, pronunciations, meanings, forms and tables, examples and origins. Never notes, comments, history, recordings or deprecated entries.

## Problems

**A page says the database needs an update.**
The site’s database is missing a newer script. Whoever runs the site should run `supabase/fix-10.sql` in the Supabase SQL editor; it is safe to run more than once and never deletes data.

**Something is broken.**
Reload the page first: work is saved as you go. If it keeps happening, note what you did and the message shown.
