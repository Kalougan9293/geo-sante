import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { SEGMENTS, euros, type ReglageBilan, type Segment, type Tarif } from "@/lib/domaine";
import { enregistrerReglages, enregistrerTarifs } from "./actions";

export const metadata: Metadata = { title: "Tarifs" };

const ORDRE_SEGMENTS: Segment[] = ["esthetique", "medecine_douce"];

function libelle(t: Tarif) {
  return t.formule === "diagnostic" ? "Diagnostic" : `Abonnement ${t.duree_mois} mois`;
}

export default async function PageTarifs({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; erreur?: string }>;
}) {
  const { ok, erreur } = await searchParams;
  const supabase = await createClient();
  const [{ data: tarifsData, error: e1 }, { data: reglagesData, error: e2 }] = await Promise.all([
    supabase.from("tarifs").select("*"),
    supabase.from("reglages_bilan").select("*"),
  ]);
  const tarifs = ((tarifsData ?? []) as Tarif[]).sort(
    (a, b) => (a.formule === "diagnostic" ? 0 : a.duree_mois ?? 0) - (b.formule === "diagnostic" ? 0 : b.duree_mois ?? 0)
  );
  const reglages = (reglagesData ?? []) as ReglageBilan[];
  const chargement = e1?.message ?? e2?.message;

  return (
    <>
      <div className="entete">
        <div>
          <h1>Tarifs</h1>
          <p>Prix HT par segment. Pour un abonnement, le total est calculé automatiquement (prix mensuel × durée).</p>
        </div>
      </div>

      {ok === "tarifs" && <div className="succes">Tarifs enregistrés.</div>}
      {ok === "reglages" && <div className="succes">Réglages enregistrés.</div>}
      {(erreur || chargement) && <div className="erreur">{erreur ?? `Chargement impossible : ${chargement}`}</div>}

      <form action={enregistrerTarifs}>
        <div className="tarifs-grille">
          {ORDRE_SEGMENTS.map((s) => (
            <div className="carte" key={s}>
              <h2>{SEGMENTS[s]}</h2>
              {tarifs.filter((t) => t.segment === s).map((t) => (
                <div className="tarif-ligne" key={t.id}>
                  <label htmlFor={`prix_${t.id}`}>{libelle(t)}</label>
                  <div className="prix">
                    <input
                      id={`prix_${t.id}`}
                      name={`prix_${t.id}`}
                      inputMode="decimal"
                      defaultValue={String(t.formule === "diagnostic" ? t.prix_total_ht : t.prix_mensuel_ht)}
                      required
                    />
                    <span>{t.formule === "diagnostic" ? "€ HT" : "€/mois"}</span>
                  </div>
                  <div className="total">
                    {t.formule === "abonnement" ? <>Total {euros(Number(t.prix_total_ht))}</> : "Paiement unique"}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="actions-form">
          <button className="btn" type="submit">Enregistrer les tarifs</button>
        </div>
      </form>

      <form action={enregistrerReglages} style={{ marginTop: 32 }}>
        <div className="carte">
          <h2>Réglages par défaut d&apos;un bilan</h2>
          <p className="muet" style={{ marginBottom: 14, fontSize: 14 }}>
            Pré-remplis à la création d&apos;un bilan, et modifiables avant chaque lancement.
          </p>
          <div className="tableau-wrap" style={{ border: 0 }}>
            <table>
              <thead>
                <tr><th>Segment</th><th>Questions</th><th>Formulations</th><th>Relances</th></tr>
              </thead>
              <tbody>
                {ORDRE_SEGMENTS.map((s) => {
                  const r = reglages.find((x) => x.segment === s);
                  return (
                    <tr key={s}>
                      <td className="nom">{SEGMENTS[s]}</td>
                      {(["questions", "formulations", "relances"] as const).map((k) => (
                        <td key={k} style={{ width: 160 }}>
                          <input
                            name={`${s}_${k}`}
                            type="number"
                            min={1}
                            step={1}
                            required
                            aria-label={`${SEGMENTS[s]} : ${k}`}
                            defaultValue={r ? r[`nb_${k}`] : ""}
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="actions-form">
          <button className="btn" type="submit">Enregistrer les réglages</button>
        </div>
      </form>
    </>
  );
}
