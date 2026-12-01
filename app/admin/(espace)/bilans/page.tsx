import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { STATUTS_BILAN, TYPES_BILAN, euros, formatDate, nomComplet, type Bilan } from "@/lib/domaine";

export const metadata: Metadata = { title: "Bilans" };

type Ligne = Bilan & { clients: { id: string; titre: "Dr" | null; prenom: string | null; nom: string; cabinet: string | null } };

export default async function PageBilans() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bilans")
    .select("*, clients(id, titre, prenom, nom, cabinet)")
    .order("created_at", { ascending: false })
    .limit(200);
  const bilans = (data ?? []) as Ligne[];

  return (
    <>
      <div className="entete">
        <div>
          <h1>Bilans</h1>
          <p>Pour préparer un bilan, ouvrez la fiche d&apos;un client.</p>
        </div>
      </div>
      {error && <div className="erreur">Chargement impossible : {error.message}</div>}
      {bilans.length === 0 && !error ? (
        <div className="carte vide-bloc"><p>Aucun bilan pour l&apos;instant.</p></div>
      ) : (
        <div className="tableau-wrap">
          <table>
            <thead>
              <tr><th>Client</th><th>Type</th><th>Préparé le</th><th>Statut</th><th>Coût estimé</th><th aria-label="Ouvrir" /></tr>
            </thead>
            <tbody>
              {bilans.map((b) => (
                <tr key={b.id} className="cliquable">
                  <td className="nom">{nomComplet(b.clients)}{b.clients.cabinet && <span className="muet" style={{ fontWeight: 400 }}> · {b.clients.cabinet}</span>}</td>
                  <td>{TYPES_BILAN[b.type]}</td>
                  <td>{formatDate(b.created_at)}</td>
                  <td>
                    <span className={`pastille statut-${b.statut}`}>{STATUTS_BILAN[b.statut]}</span>{" "}
                    {b.est_test && <span className="pastille test">Test</span>}
                  </td>
                  <td>{euros(b.cout_estime === null ? null : Number(b.cout_estime))}</td>
                  <td className="fleche"><Link href={`/admin/bilans/${b.id}`} aria-label="Ouvrir le bilan">→</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
