import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  SEGMENTS, STATUTS, formatDate, formuleDuree, nomComplet, prochaineMesure, type Client,
} from "@/lib/domaine";

export const metadata: Metadata = { title: "Clients" };

const VUES = [
  { cle: "", libelle: "En cours" },
  { cle: "prospect", libelle: "Prospects" },
  { cle: "actif", libelle: "Actifs" },
  { cle: "termine", libelle: "Terminés" },
  { cle: "archives", libelle: "Archivés" },
];

export default async function PageClients({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue = "" } = await searchParams;
  const supabase = await createClient();

  let requete = supabase.from("clients").select("*").order("nom", { ascending: true });
  if (vue === "archives") requete = requete.not("archived_at", "is", null);
  else {
    requete = requete.is("archived_at", null);
    if (["prospect", "actif", "termine"].includes(vue)) requete = requete.eq("statut", vue);
  }
  const { data, error } = await requete;
  const clients = (data ?? []) as Client[];

  return (
    <>
      <div className="entete">
        <div>
          <h1>Clients</h1>
          <p>{clients.length} client{clients.length > 1 ? "s" : ""}</p>
        </div>
        <Link className="btn" href="/admin/clients/nouveau">+ Ajouter un client</Link>
      </div>

      <nav className="filtres" aria-label="Filtrer">
        {VUES.map((v) => (
          <Link key={v.cle} href={v.cle ? `/admin/clients?vue=${v.cle}` : "/admin/clients"} className={vue === v.cle ? "actif" : ""}>
            {v.libelle}
          </Link>
        ))}
      </nav>

      {error && <div className="erreur">Chargement impossible : {error.message}</div>}

      {clients.length === 0 && !error ? (
        <div className="carte vide-bloc">
          <p>{vue === "archives" ? "Aucun client archivé." : "Aucun client pour l'instant."}</p>
          {vue !== "archives" && <Link className="btn" href="/admin/clients/nouveau">Ajouter le premier client</Link>}
        </div>
      ) : (
        <div className="tableau-wrap">
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Cabinet</th>
                <th>Spécialité</th>
                <th>Ville</th>
                <th>Segment</th>
                <th>Formule</th>
                <th>Statut</th>
                <th>1er résultat</th>
                <th>Dernier résultat</th>
                <th>Prochaine mesure</th>
                <th aria-label="Ouvrir" />
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => {
                const prochaine = prochaineMesure(c);
                return (
                  <tr key={c.id} className={`cliquable${c.archived_at ? " ligne-archivee" : ""}`}>
                    <td className="nom">{nomComplet(c)}</td>
                    <td>{c.cabinet ?? <span className="muet">—</span>}</td>
                    <td>{c.specialites[0] ?? <span className="muet">—</span>}{c.specialites.length > 1 && <span className="muet"> +{c.specialites.length - 1}</span>}</td>
                    <td>{[c.ville, c.zone].filter(Boolean).join(" · ") || <span className="muet">—</span>}</td>
                    <td><span className={`pastille ${c.segment}`}>{SEGMENTS[c.segment]}</span></td>
                    <td>{formuleDuree(c)}</td>
                    <td>
                      {c.archived_at
                        ? <span className="pastille archive">Archivé</span>
                        : <span className={`pastille ${c.statut}`}>{STATUTS[c.statut]}</span>}
                    </td>
                    <td className="vide">—</td>
                    <td className="vide">—</td>
                    <td>{prochaine ? formatDate(prochaine, true) : <span className="muet">—</span>}</td>
                    <td className="fleche"><Link href={`/admin/clients/${c.id}`} aria-label={`Ouvrir la fiche de ${nomComplet(c)}`}>→</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
