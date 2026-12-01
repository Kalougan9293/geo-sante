-- GEO Santé — Étape 1 : ajustements après analyse Supabase (advisors)

-- is_admin() n'a pas besoin de privilèges élevés : chaque utilisateur peut lire sa propre ligne dans admins.
alter function public.is_admin() security invoker;

-- Index sur les clés étrangères
create index if not exists actions_bilan_idx              on public.actions (bilan_id);
create index if not exists bilans_question_set_idx        on public.bilans (question_set_id);
create index if not exists controles_manuels_bilan_idx    on public.controles_manuels (bilan_id);
create index if not exists controles_manuels_question_idx on public.controles_manuels (question_id);
create index if not exists entites_client_idx             on public.entites (client_id);
create index if not exists rapports_bilan_idx             on public.rapports (bilan_id);
create index if not exists requetes_question_idx          on public.requetes (question_id);
