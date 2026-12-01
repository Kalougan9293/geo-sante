"use client";

import { useState } from "react";

const NB_IA = 4; // ChatGPT, Gemini, Claude, aperçu IA de Google

type Valeurs = { questions: number; formulations: number; relances: number };

export default function ChampsReglages({ initial }: { initial: Valeurs }) {
  const [v, setV] = useState<Valeurs>(initial);
  const parIa = v.questions * v.formulations * v.relances;
  const ok = [v.questions, v.formulations, v.relances].every((n) => Number.isInteger(n) && n > 0);
  const fr = new Intl.NumberFormat("fr-FR");

  const champs: [keyof Valeurs, string, string][] = [
    ["questions", "Questions", "Questions de patients posées"],
    ["formulations", "Formulations", "Façons différentes de poser chaque question"],
    ["relances", "Relances", "Nombre de fois où chaque formulation est reposée"],
  ];

  return (
    <>
      <div className="form-grille trois">
        {champs.map(([k, lib, aide]) => (
          <div className="champ" key={k}>
            <label htmlFor={`nb_${k}`}>{lib}</label>
            <input
              id={`nb_${k}`}
              name={k}
              type="number"
              min={1}
              step={1}
              required
              value={Number.isNaN(v[k]) ? "" : v[k]}
              onChange={(e) => setV({ ...v, [k]: e.target.valueAsNumber })}
            />
            <small>{aide}</small>
          </div>
        ))}
      </div>
      <div className="total-bilan" aria-live="polite">
        {ok ? (
          <>
            <span>
              {v.questions} × {v.formulations} × {v.relances} = <b>{fr.format(parIa)} réponses par IA</b>
            </span>
            <span className="muet">
              soit <b>{fr.format(parIa * NB_IA)}</b> réponses pour {NB_IA} IA
            </span>
          </>
        ) : (
          <span className="muet">Saisissez des nombres entiers supérieurs à 0.</span>
        )}
      </div>
    </>
  );
}
