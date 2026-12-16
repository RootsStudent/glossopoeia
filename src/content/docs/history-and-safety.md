# History, trash and backups

Glossopoeia is built so that work is hard to lose. Every change to an entry is recorded and can be undone, deleted entries can be brought back, deleted projects and languages wait in the Trash for 30 days, and you can export everything at any time.

## Entry history

Every save, import, restore and sound-change derivation is recorded in the entry’s **Edit history** (on the entry page): who changed it, when, and what changed, field by field. Entries derived by sound changes show *Derived by sound changes*; imported ones show *Imported*.

**Restore the version before this** on any change puts the entry back exactly as it was before that change. The restore is itself a change in the history, so it can be undone too.

## Deleted entries

Deleting an entry removes it from the dictionary with its meanings, examples and relationships, but it stays in the language’s history. **Language settings → Deleted entries** lists everything deleted, with when; **Restore** brings an entry back as it was. Editors and owners can restore.

Relationships pointing at a deleted entry from other entries are restored along with it, when the other entry still exists.

## Language settings, rules and tables

Changes to language settings, inflection tables, spelling rules and sound changes are saved as you make them. Sound-change runs never change the source language; deriving into a daughter language creates or updates entries there, each with its own history.

## Archive

**Archive** (from a language’s or project’s menu) takes it out of your lists without changing anything: it stays complete and editable. Find it under **Archived**, and **Restore from the archive** to bring it back.

## Trash

**Move to Trash** (from the menu, with a confirmation) deletes a project or language softly:

- It disappears from your lists and from everyone it was shared with.
- The **Trash** keeps it, read-only, for **30 days**. Only you can see it there.
- **Restore** brings it back with all its entries, members and settings.
- After 30 days it is deleted for good. **Delete forever** or **Empty Trash** does that sooner, after a confirmation; this cannot be undone.

## Version history of projects

Projects also keep earlier versions of their content in **Version history** (from the project’s menu, editors only). A copy is kept before the project changes: at most one every 15 minutes while you work, and always before a save from another device replaces it or before a version is restored. The 25 most recent versions are kept.

Restoring a version keeps the current one as a new version first, so a restore can always be undone.

## Saving and conflicts

- Entries save with **Save** or <kbd>Ctrl</kbd> <kbd>S</kbd>. Leaving a page with unsaved changes asks first.
- If someone else saved the same entry while you were editing it, your save is stopped instead of overwriting their work, and **Reload the entry** shows their version (copy anything of yours you want to keep first).

## Backups

The safest backup is your own copy: **Export → JSON** saves a complete language with all its entries and settings in one file; see [Import and export](import-export#exporting). Keep a copy before large changes such as a big import or a sound-change derivation over the whole dictionary.

## Privacy and access

- Everything is private unless you share or publish it; see [Sharing and publishing](sharing-and-publishing).
- Access is enforced by the database itself (row-level security), not only by the pages: someone without access cannot read a private language even by asking the database directly.
- See the [privacy notice](/privacy) and [terms](/terms) for how data is handled.
