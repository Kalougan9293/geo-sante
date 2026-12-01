import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STATUTS_BILAN, TYPES_BILAN, euros, formatDate, nomComplet, type Bilan } from "@/lib/domaine";
import { libelleIa } from "@/lib/ias";

export const metadata: Metadata = { title: "Bilan" };

export default async function PageBilan({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("bilans")
    .select("*, clients(id, titre, prenom, nom, cabinet), question_sets(version)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const b = data as Bilan & {
    clients: { id: string; titre: "Dr" | null; prenom: string | null; nom: string; cabinet: string | null };
    question_sets: { version: number };
  };

  // Requêtes prêtes, par IA
  const comptes = await Promise.all(
    b.ias.map(async (ia) => {
      const { count } = await supabase.from("requetes").select("id", { count: "exact", head: true }).eq("bilan_id", id).eq("ia", ia);
      return { ia, n: count ?? 0 };
    })
  );
  const { count: aFaire } = await supabase.from("requetes").select("id", { count: "exact", head: true })
    .eq("bilan_id", id).eq("statut", "a_faire");
  const total = comptes.reduce((s, x) => s + x.n, 0);
  const fr = new Intl.NumberFormat("fr-FR");

  return (
    <>
      <div className="entete">
        <div>
          <div className="fil">
            <Link href="/admin/bilans">Bilans</Link> / <Link href={`/admin/clients/${b.clients.id}`}>{nomComplet(b.clients)}</Link>
          </div>
          <h1>
            Bilan {TYPES_BILAN[b.type].toLowerCase()}{" "}
            <span className={`pastille statut-${b.statut}`}>{STATUTS_BILAN[b.statut]}</span>{" "}
            {b.est_test && <span className="pastille test">Test</span>}
          </h1>
          <p>Préparé le {formatDate(b.created_at, true)} · questions v{b.question_sets.version}</p>
        </div>
      </div>

      {b.est_test && (
        <div className="bandeau-test" role="status">
          <b>Données de test</b> — ce bilan est marqué « test » : il sera exclu de tous les calculs, listes de résultats et rapports réels.
        </div>
      )}

      <div className="fiche">
        <div>
          <div className="carte">
            <h2>{fr.format(aFaire ?? 0)} requêtes prêtes</h2>
            <table className="recap-table">
              <thead><tr><th>IA</th><th>Requêtes « à faire »</th></tr></thead>
              <tbody>
                {comptes.map((c) => <tr key={c.ia}><td>{libelleIa(c.ia)}</td><td>{fr.format(c.n)}</td></tr>)}
              </tbody>
              <tfoot><tr><td>Total</td><td>{fr.format(total)}</td></tr></tfoot>
            </table>
          </div>
          <div className="carte">
            <h2>Réglages</h2>
            <dl className="infos">
              <dt>Questions</dt><dd>{b.nb_questions}</dd>
              <dt>Formulations</dt><dd>{b.nb_formulations} (identité : 1)</dd>
              <dt>Relances</dt><dd>{b.nb_relances} (identité et Google aperçu IA : 1)</dd>
              <dt>IA</dt><dd>{b.ias.map(libelleIa).join(", ")}</dd>
              <dt>Coût estimé</dt><dd>{euros(b.cout_estime === null ? null : Number(b.cout_estime))} <span className="muet">(estimation)</span></dd>
            </dl>
          </div>
        </div>
        <aside className="carte recap">
          <h2>Lancement</h2>
          <button className="btn" type="button" disabled style={{ width: "100%", justifyContent: "center" }}>Lancer</button>
          <p className="muet" style={{ fontSize: 13, marginTop: 8 }}>Disponible à l&apos;étape 3.</p>
        </aside>
      </div>
    </>
  );
}
