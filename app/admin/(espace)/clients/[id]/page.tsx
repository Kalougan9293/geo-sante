import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  SEGMENTS, STATUTS, formatDate, formuleDuree, libelleMesure, nomComplet, prochaineMesure, type Client,
} from "@/lib/domaine";
import { archiverClient } from "../actions";

export const metadata: Metadata = { title: "Fiche client" };

const EMPLACEMENTS = [
  { titre: "Questions", texte: "Les questions de patients, versionnées, apparaîtront ici." },
  { titre: "Bilans", texte: "Flash, diagnostic et bilans mensuels, avec leurs résultats." },
  { titre: "Actions", texte: "Les corrections recommandées et leur avancement." },
  { titre: "Rapports", texte: "Les rapports PDF validés et envoyés au client." },
];

export default async function FicheClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as Client;
  const prochaine = prochaineMesure(c);
  const archiver = archiverClient.bind(null, id, !c.archived_at);

  const lignes: [string, React.ReactNode][] = [
    ["Nom", nomComplet(c)],
    ["Cabinet", c.cabinet],
    ["Profession", c.profession],
    ["Spécialités", c.specialites.length ? c.specialites.join(", ") : null],
    ["Ville", c.ville],
    ["Zone", c.zone],
    ["Site web", c.site_url && <a href={c.site_url} target="_blank" rel="noopener noreferrer">{c.site_url}</a>],
    ["E-mail", c.email && <a href={`mailto:${c.email}`}>{c.email}</a>],
    ["Téléphone", c.telephone && <a href={`tel:${c.telephone.replace(/\s/g, "")}`}>{c.telephone}</a>],
  ];
  const offre: [string, React.ReactNode][] = [
    ["Segment", SEGMENTS[c.segment]],
    ["Formule", formuleDuree(c)],
    ["Statut", STATUTS[c.statut]],
    ["Date de début", c.date_debut ? formatDate(c.date_debut) : null],
    ["Mesure mensuelle", libelleMesure(c)],
    ["Prochaine mesure", prochaine ? formatDate(prochaine, true) : null],
    ["Créé le", formatDate(c.created_at)],
    ["Modifié le", formatDate(c.updated_at, true)],
  ];

  const Infos = ({ l }: { l: [string, React.ReactNode][] }) => (
    <dl className="infos">
      {l.map(([k, v]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt>{k}</dt>
          <dd>{v || <span className="muet">—</span>}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <>
      <div className="entete">
        <div>
          <div className="fil"><Link href="/admin/clients">Clients</Link> / {nomComplet(c)}</div>
          <h1>
            {nomComplet(c)}{" "}
            {c.archived_at
              ? <span className="pastille archive">Archivé</span>
              : <span className={`pastille ${c.statut}`}>{STATUTS[c.statut]}</span>}
          </h1>
          {c.cabinet && <p>{c.cabinet}{c.ville ? ` · ${c.ville}` : ""}</p>}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {!c.archived_at && <Link className="btn" href={`/admin/clients/${id}/modifier`}>Modifier</Link>}
          <form action={archiver}>
            <button className={`btn ${c.archived_at ? "secondaire" : "danger"}`} type="submit">
              {c.archived_at ? "Restaurer" : "Archiver"}
            </button>
          </form>
        </div>
      </div>

      {c.archived_at && (
        <div className="succes" style={{ background: "var(--orange-pale)", color: "var(--orange)" }}>
          Client archivé le {formatDate(c.archived_at)}. Ses données sont conservées ; restaurez-le pour le modifier.
        </div>
      )}

      <div className="fiche">
        <div>
          <div className="carte"><h2>Coordonnées</h2><Infos l={lignes} /></div>
          <div className="carte"><h2>Offre et suivi</h2><Infos l={offre} /></div>
          <div className="carte">
            <h2>Notes</h2>
            {c.notes ? <p style={{ whiteSpace: "pre-wrap" }}>{c.notes}</p> : <p className="muet">Aucune note.</p>}
          </div>
        </div>
        <div>
          {EMPLACEMENTS.map((e) => (
            <section key={e.titre} className="emplacement">
              <h3>{e.titre}</h3>
              <p>{e.texte} <em>Bientôt.</em></p>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
