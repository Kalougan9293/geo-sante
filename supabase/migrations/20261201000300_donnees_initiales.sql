-- GEO Santé — Étape 1 : tarifs et réglages par défaut
-- Prix HT. Pour un abonnement, prix_total_ht est recalculé automatiquement (mensuel × durée).

insert into public.tarifs (segment, formule, duree_mois, prix_mensuel_ht, prix_total_ht) values
  ('esthetique',     'diagnostic', null, null, 590),
  ('esthetique',     'abonnement', 3,    690,  0),
  ('esthetique',     'abonnement', 6,    590,  0),
  ('esthetique',     'abonnement', 12,   490,  0),
  ('medecine_douce', 'diagnostic', null, null, 149),
  ('medecine_douce', 'abonnement', 3,    149,  0),
  ('medecine_douce', 'abonnement', 6,    129,  0),
  ('medecine_douce', 'abonnement', 12,   99,   0)
on conflict (segment, formule, duree_mois) do nothing;

insert into public.reglages_bilan (segment, nb_questions, nb_formulations, nb_relances) values
  ('esthetique',     30, 3, 3),
  ('medecine_douce', 20, 3, 2)
on conflict (segment) do nothing;
