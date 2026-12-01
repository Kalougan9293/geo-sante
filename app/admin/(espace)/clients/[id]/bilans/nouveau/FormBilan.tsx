"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { IAS, IAS_ACTIVES, libelleIa, type CleIa } from "@/lib/ias";
import { compterRequetes, estimerCout, type CoutsUnitaires } from "@/lib/couts";
import { TYPES_BILAN, type TypeBilan } from "@/lib/domaine";
import { preparerBilan, type EtatBilan } from "./actions";

type Q = { id: string; theme: string; texte: string; type: "marche" | "identite"; nbFormulations: number };

const fr = new Intl.NumberFormat("fr-FR");
const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(n);
const usd = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 4 }).format(n)} $`;

/** Flash : 2 questions par thème principal (les 3 thèmes les plus fournis), questions de marché uniquement. */
function selectionFlash(qs: Q[]) {
  const marche = qs.filter((q) => q.type === "marche");
  const parTheme = new Map<string, Q[]>();
  for (const q of marche) parTheme.set(q.theme, [...(parTheme.get(q.theme) ?? []), q]);
  const principaux = [...parTheme.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  const choix = principaux.flatMap(([, l]) => l.slice(0, 2));
  // si moins de 3 thèmes, compléter jusqu'à 6
  for (const q of marche) if (choix.length < 6 && !choix.includes(q)) choix.push(q);
  return new Set(choix.map((q) => q.id));
}

export default function FormBilan({
  clientId,
  setId,
  version,
  questions,
  defauts,
  couts,
  typeParDefaut,
  iasSansCle,
}: {
  clientId: string;
  setId: string;
  version: number;
  questions: Q[];
  defauts: { formulations: number; relances: number };
  couts: CoutsUnitaires;
  typeParDefaut: TypeBilan;
  iasSansCle: CleIa[];
}) {
  const [etat, action, enCours] = useActionState<EtatBilan, FormData>(preparerBilan.bind(null, clientId, setId), {});
  const [type, setType] = useState<TypeBilan>(typeParDefaut);
  const [ias, setIas] = useState<Set<CleIa>>(() => new Set(IAS_ACTIVES.filter((i) => i.coche).map((i) => i.cle)));
  const [nbF, setNbF] = useState(typeParDefaut === "flash" ? 1 : defauts.formulations);
  const [nbR, setNbR] = useState(typeParDefaut === "flash" ? 1 : defauts.relances);
  const [choixFlash, setChoixFlash] = useState<Set<string>>(() => selectionFlash(questions));

  const changerType = (t: TypeBilan) => {
    setType(t);
    setNbF(t === "flash" ? 1 : defauts.formulations);
    setNbR(t === "flash" ? 1 : defauts.relances);
  };

  const retenues = type === "flash" ? questions.filter((q) => choixFlash.has(q.id)) : questions;
  const iasListe = IAS_ACTIVES.map((i) => i.cle).filter((c) => ias.has(c));
  const valides = Number.isInteger(nbF) && nbF >= 1 && Number.isInteger(nbR) && nbR >= 1;

  const estimation = useMemo(() => {
    const comptes = compterRequetes(retenues.map((q) => ({ type: q.type, nbFormulations: q.nbFormulations })), iasListe, valides ? nbF : 1, valides ? nbR : 1);
    return { comptes, cout: estimerCout(comptes, couts) };
  }, [retenues, iasListe, nbF, nbR, valides, couts]);

  const sansCle = iasListe.filter((c) => iasSansCle.includes(c));
  const themes = [...new Set(questions.filter((q) => q.type === "marche").map((q) => q.theme))];
  const nbMarche = retenues.filter((q) => q.type === "marche").length;
  const nbIdentite = retenues.length - nbMarche;
  const googleCoche = ias.has("google_aio");
  const infoGoogle = IAS.find((i) => i.cle === "google_aio")?.pourquoiUneRelance;

  return (
    <form action={action}>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="question_ids" value={JSON.stringify(retenues.map((q) => q.id))} />

      {etat.erreur && <div className="erreur" role="alert">{etat.erreur}</div>}
      {sansCle.length > 0 && (
        <div className="bandeau-test" role="status">
          <b>Données de test</b> — clé API absente pour : {sansCle.map(libelleIa).join(", ")}. Ce bilan sera marqué « test » et exclu
          de tous les résultats et rapports réels.
        </div>
      )}

      <div className="fiche">
        <div>
          <div className="carte">
            <h2>Type de bilan</h2>
            <div className="choix-type" role="radiogroup" aria-label="Type de bilan">
              {(Object.keys(TYPES_BILAN) as TypeBilan[]).map((t) => (
                <label key={t} className={`choix${type === t ? " actif" : ""}`}>
                  <input type="radio" name="type_choix" checked={type === t} onChange={() => changerType(t)} />
                  <span>
                    <b>{TYPES_BILAN[t]}</b>
                    <small>
                      {t === "flash" && "6 questions, 1 formulation, 1 relance"}
                      {t === "diagnostic" && "Toutes les questions, réglages par défaut"}
                      {t === "mensuel" && "Les mêmes questions, chaque mois"}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            <p className="muet" style={{ marginTop: 10, fontSize: 13 }}>Questions de la version validée v{version}.</p>
          </div>

          {type === "flash" && (
            <div className="carte">
              <h2>Questions du flash <span className="muet" style={{ fontWeight: 500, fontSize: 14 }}>({choixFlash.size} cochées)</span></h2>
              <p className="muet" style={{ fontSize: 13, marginBottom: 10 }}>
                Préréglé : 2 questions par thème principal. Pour modifier un texte, passez par l&apos;écran Questions (nouvelle version).
              </p>
              {[...themes, "Identité"].map((t) => {
                const qs = questions.filter((q) => (t === "Identité" ? q.type === "identite" : q.type === "marche" && q.theme === t));
                if (!qs.length) return null;
                return (
                  <fieldset key={t} className="groupe-q">
                    <legend>{t}</legend>
                    {qs.map((q) => (
                      <label key={q.id} className="case">
                        <input
                          type="checkbox"
                          checked={choixFlash.has(q.id)}
                          onChange={(e) => {
                            const s = new Set(choixFlash);
                            if (e.target.checked) s.add(q.id);
                            else s.delete(q.id);
                            setChoixFlash(s);
                          }}
                        />
                        <span>{q.texte}</span>
                      </label>
                    ))}
                  </fieldset>
                );
              })}
            </div>
          )}

          <div className="carte">
            <h2>IA interrogées</h2>
            <div className="cases-ia">
              {IAS_ACTIVES.map((i) => (
                <label key={i.cle} className="case">
                  <input
                    type="checkbox"
                    name="ias"
                    value={i.cle}
                    checked={ias.has(i.cle)}
                    onChange={(e) => {
                      const s = new Set(ias);
                      if (e.target.checked) s.add(i.cle);
                      else s.delete(i.cle);
                      setIas(s);
                    }}
                  />
                  <span>{i.libelle}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="carte">
            <h2>Formulations et relances</h2>
            <div className="form-grille">
              <div className="champ">
                <label htmlFor="nb_formulations">Formulations par question</label>
                <input id="nb_formulations" name="nb_formulations" type="number" min={1} max={10} value={Number.isNaN(nbF) ? "" : nbF} onChange={(e) => setNbF(e.target.valueAsNumber)} required />
                <small>Questions d&apos;identité : toujours 1.</small>
              </div>
              <div className="champ">
                <label htmlFor="nb_relances">Relances</label>
                <input id="nb_relances" name="nb_relances" type="number" min={1} max={10} value={Number.isNaN(nbR) ? "" : nbR} onChange={(e) => setNbR(e.target.valueAsNumber)} required />
                <small>Questions d&apos;identité et Google (aperçu IA) : toujours 1.</small>
              </div>
            </div>
          </div>
        </div>

        <aside className="carte recap">
          <h2>Récapitulatif</h2>
          <p className="muet" style={{ fontSize: 14 }}>
            {nbMarche} question{nbMarche > 1 ? "s" : ""} de marché + {nbIdentite} d&apos;identité
          </p>
          <table className="recap-table">
            <thead>
              <tr><th>IA</th><th>Requêtes</th><th>Coût</th></tr>
            </thead>
            <tbody>
              {estimation.cout.lignes.map((l) => (
                <tr key={l.cle}>
                  <td>{libelleIa(l.cle)}{l.cle === "google_aio" && <sup title={infoGoogle}> *</sup>}</td>
                  <td>{fr.format(l.requetes)}</td>
                  <td>{eur(l.eur)}</td>
                </tr>
              ))}
              <tr>
                <td>Analyse des réponses</td>
                <td>{fr.format(estimation.cout.analyse.requetes)}</td>
                <td>{eur(estimation.cout.analyse.eur)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr><td>Total</td><td>{fr.format(estimation.comptes.total)}</td><td>{eur(estimation.cout.totalEur)}</td></tr>
            </tfoot>
          </table>
          <p className="muet" style={{ fontSize: 12.5, marginTop: 8 }}>
            Estimation : {usd(estimation.cout.totalUsd)} au taux de {String(estimation.cout.taux).replace(".", ",")} €/$.
            Coûts unitaires modifiables dans <Link href="/admin/reglages">Réglages</Link>.
          </p>
          {googleCoche && nbR > 1 && <p className="note-google">* {infoGoogle}</p>}
          <button className="btn" type="submit" disabled={enCours || !retenues.length || !iasListe.length || !valides} style={{ width: "100%", justifyContent: "center", marginTop: 14 }}>
            {enCours ? "Préparation…" : "Préparer le lancement"}
          </button>
          <p className="muet" style={{ fontSize: 12.5, marginTop: 8 }}>Crée le bilan et ses requêtes « à faire ». Aucune IA n&apos;est appelée.</p>
        </aside>
      </div>
    </form>
  );
}
