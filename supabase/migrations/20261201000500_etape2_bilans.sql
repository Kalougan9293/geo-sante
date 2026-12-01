-- GEO Santé — Étape 2 : préparer un bilan (questions versionnées, coûts, création des requêtes)

-- ---------------------------------------------------------------------------
-- Statuts : bilan « prêt », requête « à faire »
-- ---------------------------------------------------------------------------
alter table public.bilans drop constraint bilans_statut_check;
alter table public.bilans add constraint bilans_statut_check
  check (statut in ('brouillon','pret','en_cours','termine','erreur'));

alter table public.requetes drop constraint requetes_statut_check;
alter table public.requetes alter column statut set default 'a_faire';
update public.requetes set statut = 'a_faire' where statut = 'en_attente';
alter table public.requetes add constraint requetes_statut_check
  check (statut in ('a_faire','en_cours','ok','erreur'));

-- Questions retenues pour le bilan (flash : un sous-ensemble ; sinon toutes)
alter table public.bilans add column question_ids uuid[] not null default '{}';

-- Ordre des questions : réordonnancement sans conflit d'unicité
alter table public.questions drop constraint questions_question_set_id_numero_key;
alter table public.questions add constraint questions_question_set_id_numero_key
  unique (question_set_id, numero) deferrable initially deferred;

-- Origine d'un jeu de questions (proposé par IA, copie d'une version, saisi à la main)
alter table public.question_sets add column origine text;

-- ---------------------------------------------------------------------------
-- Coûts unitaires estimés (en dollars) et taux de change
-- ---------------------------------------------------------------------------
create table public.couts_ia (
  cle        text primary key,
  libelle    text not null,
  valeur     numeric(12,6) not null check (valeur >= 0),
  ordre      smallint not null default 0,
  updated_at timestamptz not null default now()
);
create trigger couts_ia_updated_at before update on public.couts_ia
  for each row execute function public.set_updated_at();

insert into public.couts_ia (cle, libelle, valeur, ordre) values
  ('chatgpt',      'ChatGPT',                                0.03,  1),
  ('claude',       'Claude',                                 0.016, 2),
  ('gemini',       'Gemini',                                 0.015, 3),
  ('google_aio',   'Google aperçu IA (DataForSEO)',          0.004, 4),
  ('mistral',      'Mistral',                                0.035, 5),
  ('copilot',      'Copilot (Apify)',                        0.013, 6),
  ('analyse',      'Analyse de chaque réponse (extraction)', 0.002, 7),
  ('taux_usd_eur', 'Taux de change $ → €',                   0.86,  8)
on conflict (cle) do nothing;

alter table public.couts_ia enable row level security;
create policy "admin lecture" on public.couts_ia for select to authenticated using ((select public.is_admin()));
create policy "admin modification" on public.couts_ia for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.couts_ia from anon;

-- ---------------------------------------------------------------------------
-- Nouvelle version d'un jeu de questions (copie de la dernière version)
-- ---------------------------------------------------------------------------
create or replace function public.nouvelle_version_questions(p_client uuid, p_origine text default 'copie')
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_source  uuid;
  v_version integer;
  v_nouveau uuid;
begin
  -- Un brouillon existe déjà : on le réutilise
  select id into v_nouveau from public.question_sets
   where client_id = p_client and statut = 'brouillon'
   order by version desc limit 1;
  if v_nouveau is not null then
    return v_nouveau;
  end if;

  select id, version into v_source, v_version from public.question_sets
   where client_id = p_client order by version desc limit 1;

  insert into public.question_sets (client_id, version, origine)
  values (p_client, coalesce(v_version, 0) + 1, p_origine)
  returning id into v_nouveau;

  if v_source is not null and p_origine = 'copie' then
    insert into public.questions (question_set_id, numero, theme, texte, type, formulations)
    select v_nouveau, numero, theme, texte, type, formulations
      from public.questions where question_set_id = v_source;
  end if;
  return v_nouveau;
end $$;
revoke all on function public.nouvelle_version_questions(uuid, text) from public, anon;
grant execute on function public.nouvelle_version_questions(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Préparer un bilan : crée le bilan (statut « prêt ») et toutes ses requêtes
-- (question × formulation × relance × IA), sans appeler aucune IA.
-- Règles : questions « identité » = 1 formulation, 1 relance ;
--          Google aperçu IA = 1 relance quel que soit le réglage.
-- ---------------------------------------------------------------------------
create or replace function public.preparer_bilan(
  p_client          uuid,
  p_question_set    uuid,
  p_type            text,
  p_ias             text[],
  p_nb_formulations smallint,
  p_nb_relances     smallint,
  p_question_ids    uuid[],
  p_cout_estime     numeric
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_bilan uuid;
  v_nb    integer;
begin
  if not exists (select 1 from public.question_sets
                  where id = p_question_set and client_id = p_client and statut = 'valide') then
    raise exception 'Le bilan doit utiliser une version de questions validée de ce client.' using errcode = 'P0001';
  end if;
  if coalesce(array_length(p_ias, 1), 0) = 0 then
    raise exception 'Choisissez au moins une IA.' using errcode = 'P0001';
  end if;

  select count(*) into v_nb from public.questions
   where question_set_id = p_question_set and id = any(p_question_ids);
  if v_nb = 0 or v_nb <> coalesce(array_length(p_question_ids, 1), 0) then
    raise exception 'Questions invalides pour cette version.' using errcode = 'P0001';
  end if;

  insert into public.bilans (client_id, question_set_id, type, statut, ias, nb_questions,
                             nb_formulations, nb_relances, cout_estime, question_ids)
  values (p_client, p_question_set, p_type, 'pret', p_ias, v_nb,
          p_nb_formulations, p_nb_relances, p_cout_estime, p_question_ids)
  returning id into v_bilan;

  insert into public.requetes (bilan_id, question_id, formulation_num, relance_num, ia, statut)
  select v_bilan, q.id, f.n, r.n, ia.ia, 'a_faire'
    from public.questions q
    cross join unnest(p_ias) as ia(ia)
    cross join lateral generate_series(1,
      case when q.type = 'identite' then 1
           else least(p_nb_formulations, greatest(coalesce(array_length(q.formulations, 1), 0), 1)) end) as f(n)
    cross join lateral generate_series(1,
      case when q.type = 'identite' or ia.ia = 'google_aio' then 1 else p_nb_relances end) as r(n)
   where q.question_set_id = p_question_set and q.id = any(p_question_ids);

  return v_bilan;
end $$;
revoke all on function public.preparer_bilan(uuid, uuid, text, text[], smallint, smallint, uuid[], numeric) from public, anon;
grant execute on function public.preparer_bilan(uuid, uuid, text, text[], smallint, smallint, uuid[], numeric) to authenticated;
