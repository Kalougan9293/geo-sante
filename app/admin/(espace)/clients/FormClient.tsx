"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { JOURS, RANGS, type Client, type Formule } from "@/lib/domaine";
import type { EtatForm } from "./actions";

type Props = {
  action: (etat: EtatForm, f: FormData) => Promise<EtatForm>;
  client?: Client;
  annuler: string;
};

export default function FormClient({ action, client, annuler }: Props) {
  const [etat, envoyer, enCours] = useActionState<EtatForm, FormData>(action, {});
  const [formule, setFormule] = useState<Formule>(client?.formule ?? "diagnostic");
  const c = client;

  return (
    <form action={envoyer}>
      {etat.erreur && <div className="erreur" role="alert">{etat.erreur}</div>}

      <div className="carte">
        <h2>Identité</h2>
        <div className="form-grille trois">
          <div className="champ">
            <label htmlFor="titre">Titre</label>
            <select id="titre" name="titre" defaultValue={c?.titre ?? ""}>
              <option value="">Aucun</option>
              <option value="Dr">Dr</option>
            </select>
          </div>
          <div className="champ">
            <label htmlFor="prenom">Prénom</label>
            <input id="prenom" name="prenom" defaultValue={c?.prenom ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="nom">Nom *</label>
            <input id="nom" name="nom" required defaultValue={c?.nom ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="cabinet">Cabinet</label>
            <input id="cabinet" name="cabinet" defaultValue={c?.cabinet ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="profession">Profession</label>
            <input id="profession" name="profession" placeholder="Chirurgien esthétique, ostéopathe…" defaultValue={c?.profession ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="specialites">Spécialités</label>
            <input id="specialites" name="specialites" placeholder="rhinoplastie, blépharoplastie" defaultValue={c?.specialites.join(", ") ?? ""} />
            <small>Séparées par des virgules</small>
          </div>
          <div className="champ">
            <label htmlFor="ville">Ville</label>
            <input id="ville" name="ville" defaultValue={c?.ville ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="zone">Zone</label>
            <input id="zone" name="zone" placeholder="Paris 16e, Lyon 6e…" defaultValue={c?.zone ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="site_url">Site web</label>
            <input id="site_url" name="site_url" placeholder="www.cabinet.fr" defaultValue={c?.site_url ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" defaultValue={c?.email ?? ""} />
          </div>
          <div className="champ">
            <label htmlFor="telephone">Téléphone</label>
            <input id="telephone" name="telephone" type="tel" defaultValue={c?.telephone ?? ""} />
          </div>
        </div>
      </div>

      <div className="carte">
        <h2>Offre et suivi</h2>
        <div className="form-grille trois">
          <div className="champ">
            <label htmlFor="segment">Segment *</label>
            <select id="segment" name="segment" required defaultValue={c?.segment ?? "esthetique"}>
              <option value="esthetique">Esthétique</option>
              <option value="medecine_douce">Médecine douce</option>
            </select>
          </div>
          <div className="champ">
            <label htmlFor="formule">Formule *</label>
            <select id="formule" name="formule" required value={formule} onChange={(e) => setFormule(e.target.value as Formule)}>
              <option value="diagnostic">Diagnostic</option>
              <option value="abonnement">Abonnement</option>
            </select>
          </div>
          <div className="champ">
            <label htmlFor="duree_mois">Durée</label>
            <select id="duree_mois" name="duree_mois" disabled={formule !== "abonnement"} defaultValue={c?.duree_mois ?? 3}>
              <option value="3">3 mois</option>
              <option value="6">6 mois</option>
              <option value="12">12 mois</option>
            </select>
            {formule !== "abonnement" && <small>Sans objet pour un diagnostic</small>}
          </div>
          <div className="champ">
            <label htmlFor="statut">Statut</label>
            <select id="statut" name="statut" defaultValue={c?.statut ?? "prospect"}>
              <option value="prospect">Prospect</option>
              <option value="actif">Actif</option>
              <option value="termine">Terminé</option>
            </select>
          </div>
          <div className="champ">
            <label htmlFor="date_debut">Date de début</label>
            <input id="date_debut" name="date_debut" type="date" defaultValue={c?.date_debut ?? ""} />
          </div>
          <div className="champ double">
            <span className="label">Mesure mensuelle</span>
            <div className="groupe-mesure">
              <select name="mesure_rang" aria-label="Rang dans le mois" defaultValue={c?.mesure_rang ?? ""}>
                <option value="">—</option>
                {RANGS.map((r) => (
                  <option key={r.valeur} value={r.valeur}>{r.libelle}</option>
                ))}
              </select>
              <select name="mesure_jour" aria-label="Jour" defaultValue={c?.mesure_jour ?? ""}>
                <option value="">—</option>
                {JOURS.map((j, i) => (
                  <option key={j} value={i + 1}>{j}</option>
                ))}
              </select>
              <input name="mesure_heure" type="time" aria-label="Heure" defaultValue={c?.mesure_heure?.slice(0, 5) ?? "10:00"} />
            </div>
            <small>Ex. 1er lundi, 10:00 (heure de Paris)</small>
          </div>
          <div className="champ large">
            <label htmlFor="notes">Notes</label>
            <textarea id="notes" name="notes" defaultValue={c?.notes ?? ""} />
          </div>
        </div>
      </div>

      <div className="actions-form">
        <button className="btn" type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
        <Link className="btn secondaire" href={annuler}>Annuler</Link>
      </div>
    </form>
  );
}
