# Workspace audit and information architecture (December 2026)

This document records the audit of the studio before the "professional workspace" change, the
information architecture that replaced it, and what is still open. The studio is `public/studio`
(plain JS); the website around it is `src`.

## 1. Audit: what was there

### 1.1 Navigation before the change

Five separate navigation surfaces, overlapping:

| Surface | Where | Items |
|---|---|---|
| ☰ drawer (`cloud.js`) | top-left | New conlang, Home, Explore, Favourites, *project*: Share and publish, View mode, Settings and data, Guide, Recent projects, Account, Appearance, Sound effects, Sign out |
| Language pill | top bar | Centred modal listing every language as a coloured tile, plus "+ New language" and "Family tree and settings" |
| Sidebar (desktop) | left | brand, **New word**, *language*: Overview, Dictionary, Phonology, Sound changes, Grammar, Translate, Learn; *project*: Languages and family tree, Settings and data, Guide; XP card |
| Bottom bar (phones) | bottom | Overview, Words, Sounds, Grammar, Learn |
| Header icons | top-right | XP chip, sync badge, share, view, guide, settings (most hidden by `cloud.js`) |

Global, project and language levels were mixed: the sidebar put language tools and project tools
side by side with the Guide, the drawer mixed account items with project items (Share, View mode,
Settings and data), and "Settings and data", "Guide" and "New word" each had two or three entry points.

### 1.2 Duplication

- **Overview** (`#/overview`) and the **language page** (`#/lang/<id>`) rendered the same screen through
  `renderOverviewInto`, with different headers and actions.
- **Phonology settings** were split: inventory, syllables and stress on Phonology; classes, stress
  again, spelling, IPA and features under Sound changes → "Sounds, stress and spelling".
- **Word history** existed twice: "How it changed" on the entry, and a separate `#/ety` page.
- **New word**: sidebar button, floating button, Overview button, `n` key, Quick add.
- **Settings and data** in the sidebar and in the drawer; **Guide** in the sidebar, the drawer and the header.
- **Language switching**: the pill's modal, a hidden `<select>`, the Languages page and the Overview's
  "Open workspace" button.

### 1.3 Workflows: interactions before → after

Counted as clicks/keypresses that change screen or open something, from the Dictionary on a computer.

| Workflow | Before | After |
|---|---|---|
| Add an entry | 3 screens: New word → full form → Save → entry page (list lost) | Quick-entry row on the Lexicon (type, Enter); full form opens beside the list |
| Edit an entry | row → entry page → Edit → form page → Save → entry page (4 screen changes) | row (record opens beside the list) → Edit (form in the same pane) → Save |
| See a word's sound history | row → entry → "Word history" page, or expand "Every sound change" | row: the record shows stage forms and every rule that applied, each rule linked |
| Open the rule that changed a word | not possible: find it by hand in Sound changes | one click on the rule number in the record |
| Test a word against the rules | Sound changes → scroll past every rule → open "Test a word" → type the word by hand | "Test in sound changes" on the record; the word is already in the test bench |
| See which words a rule affects | not possible (only "Check collisions", which gave a count) | every rule shows how many entries it changes; click the number for the list |
| See what a draft would change in the lexicon | Apply, then look | "Lexicon" tab of the test bench: every entry that would change, old → new, with collisions |
| Add a rule | scroll to the bottom of the rule list | "Add a rule" is above the list |
| Switch to a daughter language and keep working on the same tool | pill → modal → pick → lands on the dictionary for some tools; Overview and Phonology kept showing the **old** language (bug) | language switcher in the sidebar shows the family tree; the current tool re-renders for the new language |
| Grammar example referring to a word | type the form by hand; no link | search the lexicon from the section editor and insert a link or a ready glossed example; `[[word]]` links; words in glossed examples link to their entries automatically |
| Word → grammar that mentions it | not possible | "Grammar references" and "Inflection" sections on the record |

### 1.4 Disconnected features

- Dictionary entries did not link to the rules that changed them, and rules did not show which words
  they changed.
- The rule test box took typed text only; it knew nothing of the dictionary.
- Grammar text and glossed examples had no link to dictionary entries; entries had no link back to grammar.
- The family tree, the Overview's "History" panel and the language switcher each showed a different
  partial picture of the lineage; none showed ancestors.

### 1.5 What made it feel like a prototype

- XP, levels, quests, a "Lv" chip, a "Game and sound" settings card, sound effects on save, confetti
  code, a 🧭 tutorial call-out, a floating action button.
- Learn (lessons, streaks) and Translate as top-level tools beside the dictionary.
- Saturated coloured language tiles everywhere, pill buttons, 16 px radii, cards for every block,
  a centred modal for a frequently used switcher.
- Full-page navigation for every step: no split views, no contextual panels.

## 2. Information architecture after the change

Four levels, each in one place only.

| Level | Where | Contains |
|---|---|---|
| **1. Global** | top bar: product name (→ all projects) and ☰ menu | Projects, Explore, Favourites, recent projects, account, appearance, sign out |
| **2. Project** | sidebar, lower block, under the project's name | Languages and family (tree + timeline), Import and export, Sharing (website page) |
| **3. Language** | sidebar, upper block: language switcher (family tree) and the language's tools | Overview, Lexicon, Phonology, Sound changes, Grammar |
| **4. Page actions** | toolbar at the top of each page; contextual toolbar on a record | e.g. Lexicon: New entry, Borrow; record: Edit, Full history, All forms, Test in sound changes, Derive, Lend; Sound changes: Discard, Check collisions, Apply to lexicon |

The top bar always shows a breadcrumb: **Project / Language / Section**. Switching language keeps
the current tool. On phones the bottom bar has the five language tools; the ☰ menu has the global
items and the project items.

### Lexicon (dictionary)
- Compact table by default. On screens 1100 px and wider, opening an entry, its history, its paradigm,
  the edit form or the new-entry form shows it **beside** the list instead of replacing it. ↑/↓ move
  between entries, Esc closes the panel.
- The record is a complete entry: lexical data, etymology, historical development (stage forms and
  every rule, linked), inflection, grammar references, related words (root, derived, compounds,
  same form), descendants and borrowings in other languages, meaning over time.

### Sound changes
- Rules on the left, a **test bench** on the right: test words (any form, or entries sent from the
  lexicon) through every stage; the **lexicon diff** (what the draft would change, with collisions);
  and the **selected rule**'s effect on the lexicon. Every rule shows how many entries it changes.
- `#/sc?rule=N` opens a rule; `#/sc?word=<entry>` sends an entry to the test bench.

### Grammar
- `[[headword]]` (or `[[headword|shown text]]`) links to the entry. Words and morphemes in glossed
  examples that match entries are linked automatically.
- The section editor can search the lexicon and insert a `[[link]]` or a glossed example built from an entry, or an empty example template.

### Historical development
- The Overview shows the lineage (every ancestor, with split points) and the daughters; every name
  switches to that language. The sidebar switcher is a tree.

## 3. Learn and Translate

Hidden, not removed. `FEATURES` in `public/studio/app.js` turns them back on. Their code
(`translate.js`, lesson code in `app.js`), their data (`L.lessons`, `WS.learn`, translator memory)
and the database are untouched; old `#/learn` and `#/translate` links go to the Overview.
XP is no longer counted or shown; stored XP values are kept in the workspace.

## 4. Fixed along the way

- Switching language on Overview or Phonology kept showing the previous language.
- Tag chips for category values (Gender: masculine) and yes/no categories (Late word) opened an empty
  lexicon: the filter only knew free tags.

## 5. Not done yet (next steps)

- Move "Sounds, stress and spelling" (classes, orthography, IPA, features) from Sound changes to
  Phonology, so phonology has one home. It is linked from Phonology for now.
- Sound correspondences between daughters (a table of regular correspondences derived from the rules).
- Bulk editing in the Lexicon (multi-select, change POS or tags for many entries).
- The website (`src`): the dashboard still uses cards; it was only cleaned of Learn and XP text.
