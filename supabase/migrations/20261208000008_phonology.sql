-- Phonology settings used by the word generator and automatic IPA.
alter table languages add column if not exists phonology jsonb not null
  default '{"syllables":"CV","stress":"penultimate","minSyllables":2,"maxSyllables":3,"notes":""}'::jsonb;
