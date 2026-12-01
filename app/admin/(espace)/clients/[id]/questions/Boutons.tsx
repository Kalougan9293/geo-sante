"use client";

import { useActionState } from "react";
import { nouvelleVersion, proposerQuestions, type Etat } from "./actions";

export function BoutonProposer({
  clientId,
  remplace,
  libelle = "Proposer des questions",
  secondaire = false,
}: {
  clientId: string;
  remplace: boolean;
  libelle?: string;
  secondaire?: boolean;
}) {
  const [etat, action, enCours] = useActionState<Etat, FormData>(proposerQuestions.bind(null, clientId), {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (remplace && !window.confirm("Les questions du brouillon seront remplacées par une nouvelle proposition. Continuer ?")) e.preventDefault();
      }}
      style={{ display: "inline-flex", flexDirection: "column", gap: 8 }}
    >
      <button className={`btn${secondaire ? " secondaire" : ""}`} type="submit" disabled={enCours}>
        {enCours ? "Génération en cours (30 à 60 s)…" : libelle}
      </button>
      {etat.erreur && <span className="erreur" role="alert" style={{ margin: 0 }}>{etat.erreur}</span>}
    </form>
  );
}

export function BoutonNouvelleVersion({ clientId }: { clientId: string }) {
  return (
    <form
      action={nouvelleVersion.bind(null, clientId)}
      onSubmit={(e) => {
        if (!window.confirm("Nouvelle version = les prochains bilans ne seront plus comparables aux précédents.\n\nCréer une nouvelle version à modifier ?")) e.preventDefault();
      }}
    >
      <button className="btn secondaire" type="submit">Modifier les questions (nouvelle version)</button>
    </form>
  );
}
