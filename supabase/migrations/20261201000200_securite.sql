-- GEO Santé — Étape 1 : règles d'intégrité, RLS, stockage

-- ---------------------------------------------------------------------------
-- Règles d'intégrité (s'appliquent à tous, y compris n8n avec la clé service_role)
-- ---------------------------------------------------------------------------

-- Jamais de suppression définitive d'un client, d'un bilan ou d'une requête
create or replace function public.interdire_suppression()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Suppression interdite sur % : archiver plutôt que supprimer.', tg_table_name
    using errcode = 'P0001';
end $$;

create trigger clients_pas_de_suppression  before delete on public.clients
  for each row execute function public.interdire_suppression();
create trigger bilans_pas_de_suppression   before delete on public.bilans
  for each row execute function public.interdire_suppression();
create trigger requetes_pas_de_suppression before delete on public.requetes
  for each row execute function public.interdire_suppression();

-- Une réponse brute enregistrée ne peut plus être modifiée
create or replace function public.figer_reponse_brute()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.reponse_brute is not null and (
       new.reponse_brute is distinct from old.reponse_brute or
       new.sources       is distinct from old.sources or
       new.modele        is distinct from old.modele or
       new.ia            is distinct from old.ia or
       new.question_id   is distinct from old.question_id or
       new.bilan_id      is distinct from old.bilan_id
     ) then
    raise exception 'La réponse brute d''une requête est figée une fois enregistrée.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger requetes_reponse_figee before update on public.requetes
  for each row execute function public.figer_reponse_brute();

-- Un jeu de questions validé est figé (nouvelle version = nouvelle base de comparaison)
create or replace function public.question_set_transition()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.statut = 'valide' then
    if new.statut <> 'valide' or new.version <> old.version or new.client_id <> old.client_id then
      raise exception 'Un jeu de questions validé est figé : créez une nouvelle version.' using errcode = 'P0001';
    end if;
  elsif new.statut = 'valide' then
    new.valide_at = coalesce(new.valide_at, now());
  end if;
  return new;
end $$;
create trigger question_sets_transition before update on public.question_sets
  for each row execute function public.question_set_transition();

create or replace function public.question_set_pas_de_suppression_si_valide()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.statut = 'valide' then
    raise exception 'Un jeu de questions validé ne peut pas être supprimé.' using errcode = 'P0001';
  end if;
  return old;
end $$;
create trigger question_sets_suppression before delete on public.question_sets
  for each row execute function public.question_set_pas_de_suppression_si_valide();

create or replace function public.questions_jeu_modifiable()
returns trigger language plpgsql set search_path = '' as $$
declare
  s text;
begin
  select statut into s from public.question_sets
   where id = coalesce(new.question_set_id, old.question_set_id);
  if s = 'valide' then
    raise exception 'Ce jeu de questions est validé : créez une nouvelle version pour le modifier.' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.question_set_id <> old.question_set_id then
    select statut into s from public.question_sets where id = old.question_set_id;
    if s = 'valide' then
      raise exception 'Ce jeu de questions est validé.' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger questions_jeu_modifiable before insert or update or delete on public.questions
  for each row execute function public.questions_jeu_modifiable();

-- ---------------------------------------------------------------------------
-- RLS : seul l'administrateur connecté lit et écrit
-- ---------------------------------------------------------------------------
-- Fonctions du schéma : chemin de recherche figé
alter function public.set_updated_at() set search_path = '';
alter function public.ia_valide(text) set search_path = '';
alter function public.tarifs_calcul_total() set search_path = '';

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.admins enable row level security;
create policy "admin lit sa ligne" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));
-- Aucune écriture sur admins depuis l'application : l'ajout se fait en SQL.

do $$
declare
  t text;
begin
  foreach t in array array[
    'clients','question_sets','questions','bilans','requetes','entites',
    'citations','actions','rapports','controles_manuels','tarifs','reglages_bilan'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "admin lecture" on public.%I for select to authenticated using ((select public.is_admin()))', t);
    execute format('create policy "admin ajout" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admin modification" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;

  -- Suppression autorisée seulement là où elle a un sens (jamais clients, bilans, requêtes, actions, rapports, tarifs)
  foreach t in array array['question_sets','questions','entites','citations','controles_manuels'] loop
    execute format('create policy "admin suppression" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- Le rôle anonyme n'a rien à faire sur ces tables
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- Stockage des captures de contrôles manuels (privé)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('controles', 'controles', false)
on conflict (id) do nothing;

create policy "admin lit les captures" on storage.objects
  for select to authenticated using (bucket_id = 'controles' and (select public.is_admin()));
create policy "admin ajoute des captures" on storage.objects
  for insert to authenticated with check (bucket_id = 'controles' and (select public.is_admin()));
create policy "admin modifie des captures" on storage.objects
  for update to authenticated using (bucket_id = 'controles' and (select public.is_admin()));
