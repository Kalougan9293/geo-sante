// Types et libellés partagés par l'administration.

export type Segment = "esthetique" | "medecine_douce";
export type Formule = "diagnostic" | "abonnement";
export type StatutClient = "prospect" | "actif" | "termine";

export type Client = {
  id: string;
  titre: "Dr" | null;
  prenom: string | null;
  nom: string;
  cabinet: string | null;
  site_url: string | null;
  email: string | null;
  telephone: string | null;
  profession: string | null;
  specialites: string[];
  ville: string | null;
  zone: string | null;
  segment: Segment;
  formule: Formule;
  duree_mois: 3 | 6 | 12 | null;
  date_debut: string | null;
  mesure_rang: 1 | 2 | 3 | 4 | -1 | null;
  mesure_jour: number | null;
  mesure_heure: string | null;
  statut: StatutClient;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Tarif = {
  id: string;
  segment: Segment;
  formule: Formule;
  duree_mois: 3 | 6 | 12 | null;
  prix_mensuel_ht: number | null;
  prix_total_ht: number;
};

export type ReglageBilan = {
  segment: Segment;
  nb_questions: number;
  nb_formulations: number;
  nb_relances: number;
};

// Pour le moment, une seule grille de tarifs et de réglages pour tous les clients.
export const SEGMENT_UNIQUE: Segment = "medecine_douce";

export const SEGMENTS: Record<Segment, string> = {
  esthetique: "Esthétique",
  medecine_douce: "Médecine douce",
};

export const FORMULES: Record<Formule, string> = {
  diagnostic: "Diagnostic",
  abonnement: "Abonnement",
};

export const STATUTS: Record<StatutClient, string> = {
  prospect: "Prospect",
  actif: "Actif",
  termine: "Terminé",
};

export const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const RANGS: { valeur: number; libelle: string }[] = [
  { valeur: 1, libelle: "1er" },
  { valeur: 2, libelle: "2e" },
  { valeur: 3, libelle: "3e" },
  { valeur: 4, libelle: "4e" },
  { valeur: -1, libelle: "Dernier" },
];

export function nomComplet(c: Pick<Client, "titre" | "prenom" | "nom">) {
  return [c.titre, c.prenom, c.nom].filter(Boolean).join(" ");
}

export function formuleDuree(c: Pick<Client, "formule" | "duree_mois">) {
  return c.formule === "abonnement" && c.duree_mois
    ? `Abonnement ${c.duree_mois} mois`
    : FORMULES[c.formule];
}

export function libelleMesure(c: Pick<Client, "mesure_rang" | "mesure_jour" | "mesure_heure">) {
  if (!c.mesure_rang || !c.mesure_jour) return null;
  const rang = RANGS.find((r) => r.valeur === c.mesure_rang)?.libelle.toLowerCase() ?? "";
  const heure = c.mesure_heure ? `, ${c.mesure_heure.slice(0, 5)}` : "";
  return `${rang} ${JOURS[c.mesure_jour - 1]} du mois${heure}`;
}

const TZ = "Europe/Paris";

/** Date (jour) de la mesure d'un mois donné : rang 1..4 ou -1 (dernier), jour ISO 1..7. */
function jourDeMesure(annee: number, mois: number, rang: number, jourIso: number) {
  if (rang === -1) {
    const d = new Date(Date.UTC(annee, mois + 1, 0));
    while (((d.getUTCDay() + 6) % 7) + 1 !== jourIso) d.setUTCDate(d.getUTCDate() - 1);
    return d;
  }
  const d = new Date(Date.UTC(annee, mois, 1));
  while (((d.getUTCDay() + 6) % 7) + 1 !== jourIso) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCDate(d.getUTCDate() + (rang - 1) * 7);
  return d;
}

/** Prochaine mesure mensuelle (date du jour, heure de Paris), pour un client actif en abonnement. */
export function prochaineMesure(c: Client, maintenant = new Date()): Date | null {
  if (c.archived_at || c.statut !== "actif" || c.formule !== "abonnement") return null;
  if (!c.mesure_rang || !c.mesure_jour) return null;
  const [h, m] = (c.mesure_heure ?? "00:00").split(":").map(Number);
  // Date « locale Paris » courante, comparée comme une chaîne AAAA-MM-JJ HH:MM
  const parts = new Intl.DateTimeFormat("fr-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(maintenant);
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
  const ici = `${p("year")}-${p("month")}-${p("day")} ${p("hour")}:${p("minute")}`;
  let annee = Number(p("year"));
  let mois = Number(p("month")) - 1;
  const debut = c.date_debut ? new Date(c.date_debut + "T00:00:00Z") : null;
  for (let i = 0; i < 24; i++) {
    const d = jourDeMesure(annee, mois, c.mesure_rang, c.mesure_jour);
    const cle = `${d.toISOString().slice(0, 10)} ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    if (cle > ici && (!debut || d >= debut)) {
      d.setUTCHours(h, m);
      return d; // heure « murale » de Paris, stockée en UTC pour l'affichage
    }
    mois++;
    if (mois > 11) { mois = 0; annee++; }
  }
  return null;
}

export function formatDate(d: Date | string | null, avecHeure = false) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric", month: "short", year: "numeric",
    ...(avecHeure ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: typeof d === "string" ? TZ : "UTC",
  }).format(date);
}

export function euros(n: number | null) {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n);
}

// ---------------------------------------------------------------------------
// Bilans
// ---------------------------------------------------------------------------
export type TypeBilan = "flash" | "diagnostic" | "mensuel";
export type StatutBilan = "brouillon" | "pret" | "en_cours" | "termine" | "erreur";

export const TYPES_BILAN: Record<TypeBilan, string> = {
  flash: "Flash (prospect)",
  diagnostic: "Diagnostic",
  mensuel: "Mensuel",
};

export const STATUTS_BILAN: Record<StatutBilan, string> = {
  brouillon: "Brouillon",
  pret: "Prêt",
  en_cours: "En cours",
  termine: "Terminé",
  erreur: "Erreur",
};

export type Bilan = {
  id: string;
  client_id: string;
  question_set_id: string;
  type: TypeBilan;
  statut: StatutBilan;
  ias: string[];
  nb_questions: number;
  nb_formulations: number;
  nb_relances: number;
  cout_estime: number | null;
  cout_reel: number | null;
  question_ids: string[];
  est_test: boolean;
  lance_at: string | null;
  termine_at: string | null;
  created_at: string;
};
