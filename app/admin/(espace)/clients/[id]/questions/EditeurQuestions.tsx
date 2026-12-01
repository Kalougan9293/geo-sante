"use client";

import { useMemo, useState, useTransition } from "react";
import type { QuestionEdit } from "@/lib/ia/questions";
import { enregistrerQuestions, regenerer, validerQuestions } from "./actions";

type Ligne = QuestionEdit & { cle: string };

const THEME_IDENTITE = "Identité";
let compteur = 0;
const nouvelleCle = () => `q${Date.now()}-${compteur++}`;

export default function EditeurQuestions({
  clientId,
  setId,
  initiales,
  nbFormulations,
  versionValideeExiste,
}: {
  clientId: string;
  setId: string;
  initiales: QuestionEdit[];
  nbFormulations: number;
  versionValideeExiste: boolean;
}) {
  const [lignes, setLignes] = useState<Ligne[]>(() => initiales.map((q) => ({ ...q, cle: nouvelleCle() })));
  const [modifie, setModifie] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [regen, setRegen] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const maj = (f: (l: Ligne[]) => Ligne[]) => {
    setLignes(f);
    setModifie(true);
    setMessage(null);
  };

  const themes = useMemo(() => {
    const t = [...new Set(lignes.filter((l) => l.type === "marche").map((l) => l.theme))];
    return t;
  }, [lignes]);
  const identite = lignes.filter((l) => l.type === "identite");
  const nbMarche = lignes.filter((l) => l.type === "marche").length;

  // --- opérations ---
  const changer = (cle: string, patch: Partial<Ligne>) =>
    maj((ls) => ls.map((l) => (l.cle === cle ? { ...l, ...patch } : l)));
  const changerFormulation = (cle: string, i: number, val: string) =>
    maj((ls) =>
      ls.map((l) => {
        if (l.cle !== cle) return l;
        const formulations = [...l.formulations];
        formulations[i] = val;
        return { ...l, formulations, texte: formulations[0] ?? "" };
      })
    );
  const ajouterFormulation = (cle: string) =>
    maj((ls) => ls.map((l) => (l.cle === cle ? { ...l, formulations: [...l.formulations, ""] } : l)));
  const retirerFormulation = (cle: string, i: number) =>
    maj((ls) =>
      ls.map((l) => {
        if (l.cle !== cle || l.formulations.length <= 1) return l;
        const formulations = l.formulations.filter((_, j) => j !== i);
        return { ...l, formulations, texte: formulations[0] };
      })
    );
  const supprimer = (cle: string) => maj((ls) => ls.filter((l) => l.cle !== cle));
  const deplacer = (cle: string, sens: -1 | 1) =>
    maj((ls) => {
      const i = ls.findIndex((l) => l.cle === cle);
      const theme = ls[i].theme;
      // voisin du même thème dans le sens demandé
      let j = i + sens;
      while (j >= 0 && j < ls.length && ls[j].theme !== theme) j += sens;
      if (j < 0 || j >= ls.length) return ls;
      const copie = [...ls];
      [copie[i], copie[j]] = [copie[j], copie[i]];
      return copie;
    });
  const ajouter = (theme: string) =>
    maj((ls) => {
      const derniere = ls.map((l) => l.theme).lastIndexOf(theme);
      const nouvelle: Ligne = {
        cle: nouvelleCle(),
        theme,
        type: "marche",
        texte: "",
        formulations: Array.from({ length: nbFormulations }, () => ""),
      };
      const copie = [...ls];
      copie.splice(derniere >= 0 ? derniere + 1 : ls.filter((l) => l.type === "marche").length, 0, nouvelle);
      return copie;
    });
  const renommerTheme = (ancien: string, nouveau: string) =>
    maj((ls) => ls.map((l) => (l.type === "marche" && l.theme === ancien ? { ...l, theme: nouveau } : l)));
  const nouveauTheme = () => {
    let nom = "Nouveau thème";
    let n = 2;
    while (themes.includes(nom)) nom = `Nouveau thème ${n++}`;
    ajouter(nom);
  };

  const lancerRegeneration = (l: Ligne) => {
    setRegen(l.cle);
    setMessage(null);
    demarrer(async () => {
      const autres = lignes.filter((x) => x.type === "marche").map((x) => x.texte);
      const r = await regenerer(clientId, l.theme, autres);
      setRegen(null);
      if (r.erreur || !r.question) {
        setMessage({ type: "erreur", texte: r.erreur ?? "Régénération impossible." });
        return;
      }
      changer(l.cle, { texte: r.question.texte, formulations: r.question.formulations });
      if (r.test) setMessage({ type: "ok", texte: "Question d'exemple (mode test) : non enregistrée tant que vous n'enregistrez pas." });
    });
  };

  const sansCle = (): QuestionEdit[] => {
    // ordre final : thèmes de marché dans l'ordre affiché, puis identité
    const marche = themes.flatMap((t) => lignes.filter((l) => l.type === "marche" && l.theme === t));
    return [...marche, ...identite].map(({ cle: _c, ...q }) => q);
  };

  const enregistrer = () =>
    demarrer(async () => {
      const r = await enregistrerQuestions(clientId, setId, sansCle());
      if (r.erreur) setMessage({ type: "erreur", texte: r.erreur });
      else {
        setModifie(false);
        setMessage({ type: "ok", texte: r.ok ?? "Enregistré." });
      }
    });

  const valider = () => {
    const avert = versionValideeExiste
      ? "Nouvelle version = les prochains bilans ne seront plus comparables aux précédents.\n\nValider cette nouvelle version ?"
      : "Valider ces questions ? La version sera figée : toute modification ultérieure créera une nouvelle version.";
    if (!window.confirm(avert)) return;
    demarrer(async () => {
      const r = await validerQuestions(clientId, setId, sansCle());
      if (r?.erreur) setMessage({ type: "erreur", texte: r.erreur });
    });
  };

  const carte = (l: Ligne, rang: number, total: number) => (
    <div className="q-carte" key={l.cle}>
      <div className="q-entete">
        <span className="q-num">{rang}</span>
        <div className="q-outils">
          {l.type === "marche" && (
            <>
              <button type="button" className="btn-icone" onClick={() => deplacer(l.cle, -1)} disabled={rang === 1} aria-label="Monter">↑</button>
              <button type="button" className="btn-icone" onClick={() => deplacer(l.cle, 1)} disabled={rang === total} aria-label="Descendre">↓</button>
              <button type="button" className="btn petit secondaire" onClick={() => lancerRegeneration(l)} disabled={enCours}>
                {regen === l.cle ? "Régénération…" : "Régénérer"}
              </button>
            </>
          )}
          <button type="button" className="btn petit danger" onClick={() => supprimer(l.cle)}>Supprimer</button>
        </div>
      </div>
      {l.formulations.map((f, i) => (
        <div className="q-form" key={i}>
          <span className="q-etiq">{l.type === "identite" ? "Question" : i === 0 ? "Formulation 1 (principale)" : `Formulation ${i + 1}`}</span>
          <div className="q-ligne">
            <input
              value={f}
              onChange={(e) => changerFormulation(l.cle, i, e.target.value)}
              aria-label={`Question ${rang}, formulation ${i + 1}`}
              placeholder="Ex. Quel ostéopathe me conseilles-tu à Paris 17e pour un mal de dos ?"
            />
            {l.type === "marche" && l.formulations.length > 1 && (
              <button type="button" className="btn-icone" onClick={() => retirerFormulation(l.cle, i)} aria-label="Retirer cette formulation">×</button>
            )}
          </div>
        </div>
      ))}
      {l.type === "marche" && (
        <button type="button" className="lien-btn" onClick={() => ajouterFormulation(l.cle)}>+ Ajouter une formulation</button>
      )}
    </div>
  );

  return (
    <div className="editeur">
      <div className="editeur-barre">
        <span>
          <b>{nbMarche}</b> questions · <b>{themes.length}</b> thèmes · <b>{identite.length}</b> identité
          {modifie && <em className="muet"> · modifications non enregistrées</em>}
        </span>
        <div className="editeur-actions">
          <button type="button" className="btn secondaire" onClick={enregistrer} disabled={enCours}>
            {enCours && !regen ? "…" : "Enregistrer le brouillon"}
          </button>
          <button type="button" className="btn" onClick={valider} disabled={enCours}>Valider les questions</button>
        </div>
      </div>

      {message && <div className={message.type === "ok" ? "succes" : "erreur"} role="status">{message.texte}</div>}

      {themes.map((t) => {
        const qs = lignes.filter((l) => l.type === "marche" && l.theme === t);
        return (
          <section className="carte theme-bloc" key={t}>
            <div className="theme-tete">
              <input className="theme-nom" defaultValue={t} onBlur={(e) => e.target.value.trim() && e.target.value !== t && renommerTheme(t, e.target.value.trim())} aria-label="Nom du thème" />
              <span className="muet">{qs.length} question{qs.length > 1 ? "s" : ""}</span>
            </div>
            {qs.map((l, i) => carte(l, i + 1, qs.length))}
            <button type="button" className="lien-btn" onClick={() => ajouter(t)}>+ Ajouter une question à ce thème</button>
          </section>
        );
      })}

      <button type="button" className="btn secondaire" onClick={nouveauTheme} style={{ marginTop: 14 }}>+ Nouveau thème</button>

      <section className="carte theme-bloc" style={{ marginTop: 18 }}>
        <div className="theme-tete">
          <h2 style={{ margin: 0 }}>{THEME_IDENTITE}</h2>
          <span className="muet">1 formulation, 1 relance · exclues des calculs de citation</span>
        </div>
        {identite.length === 0 && <p className="muet">Aucune question d&apos;identité.</p>}
        {identite.map((l, i) => carte(l, i + 1, identite.length))}
      </section>
    </div>
  );
}
