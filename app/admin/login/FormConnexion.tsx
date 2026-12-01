"use client";

import { useActionState } from "react";
import { seConnecter, type EtatConnexion } from "../auth-actions";

export default function FormConnexion() {
  const [etat, action, enCours] = useActionState<EtatConnexion, FormData>(seConnecter, {});
  return (
    <form action={action}>
      {etat.erreur && <div className="erreur" role="alert">{etat.erreur}</div>}
      <div className="champ">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
      </div>
      <div className="champ">
        <label htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn" type="submit" disabled={enCours} style={{ justifyContent: "center", marginTop: 6 }}>
        {enCours ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
