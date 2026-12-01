import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { IAS } from "@/lib/ias";
import { enregistrerCouts } from "./actions";

export const metadata: Metadata = { title: "Réglages" };

type Cout = { cle: string; libelle: string; valeur: number; ordre: number };

export default async function PageReglages({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { ok, erreur } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("couts_ia").select("cle, libelle, valeur, ordre").order("ordre");
  // IA non actives (Mistral, Copilot) : gardées en base, masquées ici
  const inactives = new Set(IAS.filter((i) => !i.actif).map((i) => i.cle as string));
  const couts = ((data ?? []) as Cout[]).filter((c) => !inactives.has(c.cle));
  const unitaires = couts.filter((c) => c.cle !== "taux_usd_eur");
  const taux = couts.find((c) => c.cle === "taux_usd_eur");

  return (
    <>
      <div className="entete">
        <div>
          <h1>Réglages</h1>
          <p>Coûts des IA : servent à estimer le coût d&apos;un bilan avant son lancement.</p>
        </div>
      </div>
      {ok && <div className="succes">Coûts enregistrés.</div>}
      {(erreur || error) && <div className="erreur">{erreur ?? error?.message}</div>}

      <form action={enregistrerCouts}>
        <div className="carte" style={{ maxWidth: 640 }}>
          <h2>Coûts des IA</h2>
          <p className="muet" style={{ fontSize: 14, marginBottom: 6 }}>Coût unitaire estimé par réponse, en dollars.</p>
          {unitaires.map((c) => (
            <div className="tarif-ligne" key={c.cle}>
              <label htmlFor={`cout_${c.cle}`}>{c.libelle}</label>
              <div className="prix">
                <input id={`cout_${c.cle}`} name={`cout_${c.cle}`} inputMode="decimal" defaultValue={String(Number(c.valeur))} required />
                <span>$</span>
              </div>
              <div className="total">{c.cle === "analyse" ? "par réponse analysée" : c.cle === "google_aio" ? "1 relance comptée" : "par réponse"}</div>
            </div>
          ))}
          {taux && (
            <div className="tarif-ligne">
              <label htmlFor="cout_taux_usd_eur">{taux.libelle}</label>
              <div className="prix">
                <input id="cout_taux_usd_eur" name="cout_taux_usd_eur" inputMode="decimal" defaultValue={String(Number(taux.valeur))} required />
                <span>€/$</span>
              </div>
              <div className="total">1 $ = {String(Number(taux.valeur)).replace(".", ",")} €</div>
            </div>
          )}
        </div>
        <div className="actions-form">
          <button className="btn" type="submit">Enregistrer les coûts</button>
        </div>
      </form>
    </>
  );
}
