-- GEO Santé — Étape 2 : mode test, versions de questions, préparation d'un bilan

-- ---------------------------------------------------------------------------
-- Mode test : données fictives (clé API absente) — exclues de tous les calculs,
-- listes de résultats et rapports réels.
-- ---------------------------------------------------------------------------
alter table public.question_sets add column est_test boolean not null default false;
alter table public.bilans        add column est_test boolean not null default false;
comment on column public.bilans.est_test is
  'Bilan créé en mode test (clé API absente ou questions fictives) : à exclure de tout calcul, liste de résultats et rapport réel.';
comment on column public.question_sets.est_test is
  'Questions d''exemple générées sans clé API : tout bilan qui les utilise est un bilan de test.';
comment on column public.questions.type is
  'marche : question de marché (comptée dans les citations) ; identite : « Que sais-tu de… » — exclue de tous les calculs de citation, incluse dans le coût.';

-- Une nouvelle version copiée hérite du marquage test de sa source
create or replace function public.nouvelle_version_questions(p_client uuid, p_origine text default 'copie')
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_source  uuid;
  v_version integer;
  v_test    boolean;
  v_nouveau uuid;
begin
  select id into v_nouveau from public.question_sets
   where client_id = p_client and statut = 'brouillon'
   order by version desc limit 1;
  if v_nouveau is not null then
    return v_nouveau;
  end if;

  select id, version, est_test into v_source, v_version, v_test from public.question_sets
   where client_id = p_client order by version desc limit 1;

  insert into public.question_sets (client_id, version, origine, est_test)
  values (p_client, coalesce(v_version, 0) + 1, p_origine,
          case when p_origine = 'copie' then coalesce(v_test, false) else false end)
  returning id into v_nouveau;

  if v_source is not null and p_origine = 'copie' then
    insert into public.questions (question_set_id, numero, theme, texte, type, formulations)
    select v_nouveau, numero, theme, texte, type, formulations
      from public.questions where question_set_id = v_source;
  end if;
  return v_nouveau;
end $$;

-- ---------------------------------------------------------------------------
-- Préparer un bilan : version avec marquage test
-- ---------------------------------------------------------------------------
-- Ancienne version (sans marquage test) : conservée mais plus exécutable par personne.
revoke execute on function public.preparer_bilan(uuid, uuid, text, text[], smallint, smallint, uuid[], numeric) from authenticated, public, anon;

create or replace function public.preparer_bilan(
  p_client          uuid,
  p_question_set    uuid,
  p_type            text,
  p_ias             text[],
  p_nb_formulations smallint,
  p_nb_relances     smallint,
  p_question_ids    uuid[],
  p_cout_estime     numeric,
  p_est_test        boolean
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_bilan     uuid;
  v_nb        integer;
  v_set_test  boolean;
begin
  select est_test into v_set_test from public.question_sets
   where id = p_question_set and client_id = p_client and statut = 'valide';
  if not found then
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
                             nb_formulations, nb_relances, cout_estime, question_ids, est_test)
  values (p_client, p_question_set, p_type, 'pret', p_ias, v_nb,
          p_nb_formulations, p_nb_relances, p_cout_estime, p_question_ids,
          coalesce(p_est_test, false) or v_set_test)
  returning id into v_bilan;

  -- question × formulation × relance × IA ; identité = 1 formulation, 1 relance ; Google aperçu IA = 1 relance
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
revoke all on function public.preparer_bilan(uuid, uuid, text, text[], smallint, smallint, uuid[], numeric, boolean) from public, anon;
grant execute on function public.preparer_bilan(uuid, uuid, text, text[], smallint, smallint, uuid[], numeric, boolean) to authenticated;
