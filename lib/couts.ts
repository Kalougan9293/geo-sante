// Nombre de requêtes et coût estimé d'un bilan.
// Mêmes règles que la fonction SQL preparer_bilan :
//  - question « identité » : 1 formulation, 1 relance ;
//  - question « marché » : min(formulations choisies, formulations disponibles) × relances ;
//  - Google aperçu IA : 1 relance quel que soit le réglage.
import { IAS, type CleIa } from "./ias";

export type QuestionCalcul = { type: "marche" | "identite"; nbFormulations: number };

export type Comptes = { parIa: { ia: CleIa; requetes: number }[]; total: number };

export function compterRequetes(
  questions: QuestionCalcul[],
  ias: CleIa[],
  nbFormulations: number,
  nbRelances: number
): Comptes {
  const parIa = ias.map((ia) => {
    const uneRelance = IAS.find((i) => i.cle === ia)?.uneRelance ?? false;
    let requetes = 0;
    for (const q of questions) {
      const f = q.type === "identite" ? 1 : Math.min(nbFormulations, Math.max(q.nbFormulations, 1));
      const r = q.type === "identite" || uneRelance ? 1 : nbRelances;
      requetes += f * r;
    }
    return { ia, requetes };
  });
  return { parIa, total: parIa.reduce((s, x) => s + x.requetes, 0) };
}

export type CoutsUnitaires = Record<string, number>; // cle couts_ia -> valeur (en $, sauf taux_usd_eur)

export type Estimation = {
  lignes: { cle: string; requetes: number; unitaireUsd: number; usd: number; eur: number }[];
  analyse: { requetes: number; unitaireUsd: number; usd: number; eur: number };
  totalUsd: number;
  totalEur: number;
  taux: number;
};

const arrondi = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export function estimerCout(comptes: Comptes, couts: CoutsUnitaires): Estimation {
  const taux = couts.taux_usd_eur ?? 0.86;
  const lignes = comptes.parIa.map(({ ia, requetes }) => {
    const unitaireUsd = couts[ia] ?? 0;
    const usd = requetes * unitaireUsd;
    return { cle: ia, requetes, unitaireUsd, usd: arrondi(usd), eur: arrondi(usd * taux) };
  });
  const unitAnalyse = couts.analyse ?? 0;
  const usdAnalyse = comptes.total * unitAnalyse;
  const totalUsd = lignes.reduce((s, l) => s + l.usd, 0) + usdAnalyse;
  return {
    lignes,
    analyse: { requetes: comptes.total, unitaireUsd: unitAnalyse, usd: arrondi(usdAnalyse), eur: arrondi(usdAnalyse * taux) },
    totalUsd: arrondi(totalUsd),
    totalEur: arrondi(totalUsd * taux, 2),
    taux,
  };
}
