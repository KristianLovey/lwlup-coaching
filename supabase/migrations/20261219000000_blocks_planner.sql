-- Walterov planer: postavke bloka (e1RM za SQ/BP/DL i deload tjedni).
-- Oblik: { "v": 1, "e1rm": { "SQ": 200, "BP": 120, "DL": 230 }, "deload": [5] }
-- Bez ovog stupca planer računa iz trenutnih 1RM-ova liftera, a promjene e1RM-a
-- i deloada vrijede samo do osvježavanja stranice.
alter table public.blocks add column if not exists planner jsonb;

comment on column public.blocks.planner is
  'Walterov planer: e1RM bloka po liftu i deload tjedni ({v,e1rm,deload}).';
