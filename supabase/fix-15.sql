-- fix-15: deletes all collections. Run in the Supabase SQL editor.
-- Same as supabase/migrations/20261220000019_remove_collections.sql.
-- Removes every collection and the entries listed in them. Collections are no longer part of the app.
-- A copy is kept in the "backup" schema first; drop it with the last line once you are sure.
-- The tables themselves stay (empty) because the dictionary functions still read them.
-- Entries, word classes, tags and etymologies are not touched. Safe to run more than once.
create schema if not exists backup;
create table if not exists backup.lx_collections_20261218 as table lx_collections with no data;
create table if not exists backup.lx_collection_entries_20261218 as table lx_collection_entries with no data;
insert into backup.lx_collections_20261218 select * from lx_collections;
insert into backup.lx_collection_entries_20261218 select * from lx_collection_entries;
revoke all on schema backup from anon, authenticated;
delete from lx_collection_entries;
delete from lx_collections;
-- When you no longer need the copy: drop schema backup cascade;
