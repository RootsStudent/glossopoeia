# History, trash and backups

Glossopoeia is built so that work is hard to lose. Every change to an entry is recorded and can be undone, deleted entries can be brought back, deleted projects and languages wait in the Trash for 30 days, and you can export everything at any time.

## Entry history

Every save, import, restore and sound-change derivation is recorded in the entry’s **Edit history** (on the entry page): who changed it, when, and a short summary of what changed. Entries derived by sound changes show *Derived by sound changes*; imported ones show *Imported*.

**Restore the version before this** on an edit puts the entry back exactly as it was before that edit (owners and editors only). The restore is itself a change in the history, so it can be undone too.

## Deleted entries

Deleting an entry removes it from the dictionary with its meanings, examples and relationships, but it stays in the language’s history. **Language settings → Deleted entries** lists everything deleted, with when; **Restore** brings an entry back as it was. Editors and owners can restore.

Relationships pointing at a deleted entry from other entries are restored along with it, when the other entry still exists.

## Language settings, rules and tables

Changes to language settings, inflection tables, spelling rules and sound changes are saved as you make them. Sound-change runs never change the source language; deriving into a daughter language creates or updates entries there, each with its own history.

## Archive

**Archive** takes a project or language out of your lists without changing anything: it stays complete and editable.

- A project is archived from its menu; find it under **Archived** in the project list, and bring it back with **Restore from archive**.
- A language is archived from its menu on the Overview or **All languages**, or with **Archive the language** in its settings; **All languages** still lists it, and **Unarchive** (or **Restore from the archive** in its settings) brings it back.

## Trash

**Move to Trash** (from the menu, with a confirmation) deletes a project or language softly:

- It disappears from your lists and from everyone it was shared with.
- It is kept for **30 days**: projects in the **Trash** (in the project list, or under **More** in the sidebar), visible only to you; languages under **Deleted languages** on the **All languages** page.
- **Restore** brings it back with all its entries, members and settings.
- After 30 days it is deleted for good. **Delete forever** (or, for projects, **Empty Trash**) does that sooner, after a confirmation; this cannot be undone.

## Version history of projects

Projects also keep earlier versions of their content in **Version history** (from the project’s menu, editors only). A copy is kept before the project changes: at most one every 15 minutes while you work, and always before a save from another device replaces it or before a version is restored. The 25 most recent versions are kept.

Restoring a version keeps the current one as a new version first, so a restore can always be undone.

## Saving and conflicts

- Entries save by themselves as you edit them, and again when you leave the editor; a change that could not be saved is shown, with **Try again**. Sound changes and grammar documents save with **Save** or <kbd>Ctrl</kbd> <kbd>S</kbd>, and leaving them with unsaved changes asks first.
- If someone else saved the same entry while you were editing it, your save is stopped instead of overwriting their work, and **Reload the entry** shows their version (copy anything of yours you want to keep first).

## Backups

The safest backup is your own copy: **Export → JSON** saves a complete language with all its entries and settings in one file; see [Import and export](import-export#exporting). Keep a copy before large changes such as a big import or a sound-change derivation over the whole dictionary.

## Privacy and access

- Everything is private unless you share or publish it; see [Sharing and publishing](sharing-and-publishing).
- Access is checked on the server for every request, not only by the pages: someone without access cannot read a private language in any way.
- See the [privacy notice](/privacy) and [terms](/terms) for how data is handled.
