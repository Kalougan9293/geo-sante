-- GEO Santé — Étape 1 : schéma
-- Conventions : identifiants uuid, horodatages timestamptz, valeurs fermées contrôlées par CHECK.

-- ---------------------------------------------------------------------------
-- Utilitaires
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- Liste des IA connues (utilisée par les CHECK)
create or replace function public.ia_valide(ia text)
returns boolean language sql immutable as $$
  select ia in ('chatgpt','gemini','claude','google_aio','mistral','copilot')
$$;

-- ---------------------------------------------------------------------------
-- Administrateurs (un seul compte prévu)
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------
create table public.clients (
  id           uuid primary key default gen_random_uuid(),
  titre        text check (titre in ('Dr')),            -- null = aucun titre
  prenom       text,
  nom          text not null check (length(trim(nom)) > 0),
  cabinet      text,
  site_url     text,
  email        text,
  telephone    text,
  profession   text,
  specialites  text[] not null default '{}',
  ville        text,
  zone         text,
  segment      text not null check (segment in ('esthetique','medecine_douce')),
  formule      text not null check (formule in ('diagnostic','abonnement')),
  duree_mois   smallint check (duree_mois in (3,6,12)),
  date_debut   date,
  -- Mesure mensuelle : « 1er lundi, 10:00 » = rang 1, jour 1, heure 10:00 ; rang -1 = dernier
  mesure_rang  smallint check (mesure_rang in (1,2,3,4,-1)),
  mesure_jour  smallint check (mesure_jour between 1 and 7),  -- ISO : 1 = lundi … 7 = dimanche
  mesure_heure time,
  statut       text not null default 'prospect' check (statut in ('prospect','actif','termine')),
  notes        text,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint clients_duree_coherente check (
    (formule = 'diagnostic' and duree_mois is null) or
    (formule = 'abonnement' and duree_mois is not null)
  )
);
create index clients_actifs_idx on public.clients (archived_at, statut);
create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Jeux de questions versionnés
-- ---------------------------------------------------------------------------
create table public.question_sets (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients(id),
  version    integer not null check (version > 0),
  statut     text not null default 'brouillon' check (statut in ('brouillon','valide')),
  valide_at  timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, version)
);
create trigger question_sets_updated_at before update on public.question_sets
  for each row execute function public.set_updated_at();

create table public.questions (
  id              uuid primary key default gen_random_uuid(),
  question_set_id uuid not null references public.question_sets(id) on delete cascade,
  numero          integer not null check (numero > 0),
  theme           text,
  texte           text not null,
  type            text not null check (type in ('marche','identite')),
  formulations    text[] not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (question_set_id, numero)
);
create trigger questions_updated_at before update on public.questions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Bilans et requêtes
-- ---------------------------------------------------------------------------
create table public.bilans (
  id              uuid primary key default gen_random_uuid(),
  client_id       uuid not null references public.clients(id),
  question_set_id uuid not null references public.question_sets(id),
  type            text not null check (type in ('flash','diagnostic','mensuel')),
  statut          text not null default 'brouillon' check (statut in ('brouillon','en_cours','termine','erreur')),
  ias             text[] not null default '{}'
                  check (ias <@ array['chatgpt','gemini','claude','google_aio','mistral','copilot']),
  nb_questions    smallint not null check (nb_questions > 0),
  nb_formulations smallint not null check (nb_formulations > 0),
  nb_relances     smallint not null check (nb_relances > 0),
  cout_estime     numeric(10,4),
  cout_reel       numeric(10,4),
  lance_at        timestamptz,
  termine_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index bilans_client_idx on public.bilans (client_id, created_at desc);
create trigger bilans_updated_at before update on public.bilans
  for each row execute function public.set_updated_at();

create table public.requetes (
  id              uuid primary key default gen_random_uuid(),
  bilan_id        uuid not null references public.bilans(id),
  question_id     uuid not null references public.questions(id),
  formulation_num smallint not null check (formulation_num > 0),
  relance_num     smallint not null check (relance_num > 0),
  ia              text not null check (public.ia_valide(ia)),
  statut          text not null default 'en_attente' check (statut in ('en_attente','en_cours','ok','erreur')),
  reponse_brute   text,
  sources         jsonb,
  modele          text,
  cout            numeric(10,6),
  erreur          text,
  created_at      timestamptz not null default now(),
  repondu_at      timestamptz,
  unique (bilan_id, question_id, formulation_num, relance_num, ia)
);
create index requetes_bilan_idx on public.requetes (bilan_id, statut);

-- ---------------------------------------------------------------------------
-- Annuaire du marché et citations
-- ---------------------------------------------------------------------------
create table public.entites (
  id            uuid primary key default gen_random_uuid(),
  nom_canonique text not null,
  type          text not null check (type in ('praticien','cabinet','centre','plateforme')),
  profession    text,
  ville         text,
  zone          text,
  alias         text[] not null default '{}',
  client_id     uuid references public.clients(id),
  valide        boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index entites_ville_idx on public.entites (ville, profession);
create trigger entites_updated_at before update on public.entites
  for each row execute function public.set_updated_at();

create table public.citations (
  id         uuid primary key default gen_random_uuid(),
  requete_id uuid not null references public.requetes(id),
  entite_id  uuid not null references public.entites(id),
  presence   text not null check (presence in ('texte','source_seulement')),
  created_at timestamptz not null default now(),
  unique (requete_id, entite_id)
);
create index citations_entite_idx on public.citations (entite_id);

-- ---------------------------------------------------------------------------
-- Actions, rapports, contrôles manuels
-- ---------------------------------------------------------------------------
create table public.actions (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients(id),
  bilan_id     uuid references public.bilans(id),
  titre        text not null,
  description  text,
  priorite     text not null check (priorite in ('urgent','important')),
  question_ids uuid[] not null default '{}',
  statut       text not null default 'a_faire'
               check (statut in ('a_faire','preparee','a_valider','publiee','abandonnee')),
  publie_le    date,
  preuve_url   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index actions_client_idx on public.actions (client_id, statut);
create trigger actions_updated_at before update on public.actions
  for each row execute function public.set_updated_at();

create table public.rapports (
  id         uuid primary key default gen_random_uuid(),
  bilan_id   uuid not null references public.bilans(id),
  statut     text not null default 'brouillon' check (statut in ('brouillon','valide','envoye')),
  contenu    jsonb not null default '{}'::jsonb,  -- points forts, faiblesses, constats, actions
  valide_at  timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger rapports_updated_at before update on public.rapports
  for each row execute function public.set_updated_at();

create table public.controles_manuels (
  id           uuid primary key default gen_random_uuid(),
  bilan_id     uuid not null references public.bilans(id),
  ia           text not null check (public.ia_valide(ia)),
  question_id  uuid references public.questions(id),
  capture_path text,   -- chemin dans le bucket Storage « controles »
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create trigger controles_manuels_updated_at before update on public.controles_manuels
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tarifs et réglages par défaut
-- ---------------------------------------------------------------------------
create table public.tarifs (
  id              uuid primary key default gen_random_uuid(),
  segment         text not null check (segment in ('esthetique','medecine_douce')),
  formule         text not null check (formule in ('diagnostic','abonnement')),
  duree_mois      smallint check (duree_mois in (3,6,12)),
  prix_mensuel_ht numeric(10,2) check (prix_mensuel_ht >= 0),
  prix_total_ht   numeric(10,2) not null check (prix_total_ht >= 0),
  updated_at      timestamptz not null default now(),
  constraint tarifs_coherents check (
    (formule = 'diagnostic' and duree_mois is null and prix_mensuel_ht is null) or
    (formule = 'abonnement' and duree_mois is not null and prix_mensuel_ht is not null)
  ),
  unique nulls not distinct (segment, formule, duree_mois)
);

-- Abonnement : le total est toujours prix mensuel × durée
create or replace function public.tarifs_calcul_total()
returns trigger language plpgsql as $$
begin
  if new.formule = 'abonnement' then
    new.prix_total_ht = new.prix_mensuel_ht * new.duree_mois;
  end if;
  new.updated_at = now();
  return new;
end $$;
create trigger tarifs_total before insert or update on public.tarifs
  for each row execute function public.tarifs_calcul_total();

create table public.reglages_bilan (
  segment         text primary key check (segment in ('esthetique','medecine_douce')),
  nb_questions    smallint not null check (nb_questions > 0),
  nb_formulations smallint not null check (nb_formulations > 0),
  nb_relances     smallint not null check (nb_relances > 0),
  updated_at      timestamptz not null default now()
);
create trigger reglages_bilan_updated_at before update on public.reglages_bilan
  for each row execute function public.set_updated_at();
