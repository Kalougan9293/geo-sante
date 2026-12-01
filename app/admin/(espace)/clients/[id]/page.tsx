import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  STATUTS, STATUTS_BILAN, TYPES_BILAN, euros, formatDate, formuleDuree, libelleMesure, nomComplet, prochaineMesure,
  type Bilan, type Client,
} from "@/lib/domaine";
import { archiverClient } from "../actions";
import { BoutonProposer } from "./questions/Boutons";

export const metadata: Metadata = { title: "Fiche client" };
export const maxDuration = 120; // « Proposer des questions » appelle une IA

const EMPLACEMENTS = [
  { titre: "Actions", texte: "Les corrections recommandées et leur avancement." },
  { titre: "Rapports", texte: "Les rapports PDF validés et envoyés au client." },
];

type VersionQ = { id: string; version: number; statut: string; valide_at: string | null; est_test: boolean };

export default async function FicheClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: sets }, { data: bilansData }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("question_sets").select("id, version, statut, valide_at, est_test").eq("client_id", id).order("version", { ascending: false }),
    supabase.from("bilans").select("*").eq("client_id", id).order("created_at", { ascending: false }),
  ]);
  if (!data) notFound();
  const c = data as Client;
  const versions = (sets ?? []) as VersionQ[];
  const validee = versions.find((v) => v.statut === "valide");
  const brouillon = versions.find((v) => v.statut === "brouillon");
  const bilans = (bilansData ?? []) as Bilan[];
  let nbQuestions = 0;
  if (validee) {
    const { count } = await supabase.from("questions").select("id", { count: "exact", head: true })
      .eq("question_set_id", validee.id).eq("type", "marche");
    nbQuestions = count ?? 0;
  }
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
          <section className="carte bloc-fiche">
            <div className="bloc-tete">
              <h2>Questions</h2>
              {(validee || brouillon) && <Link href={`/admin/clients/${id}/questions`} className="lien-detail">Gérer →</Link>}
            </div>
            {validee ? (
              <p>
                Version <b>v{validee.version}</b> validée le {formatDate(validee.valide_at)} · {nbQuestions} questions
                {validee.est_test && <> <span className="pastille test">Test</span></>}
              </p>
            ) : (
              <p className="muet">Aucune version validée.</p>
            )}
            {brouillon && <p className="muet" style={{ fontSize: 13 }}>Brouillon v{brouillon.version} en préparation.</p>}
            {!validee && !brouillon && !c.archived_at && (
              <div style={{ marginTop: 10 }}><BoutonProposer clientId={id} remplace={false} /></div>
            )}
          </section>

          <section className="carte bloc-fiche">
            <div className="bloc-tete">
              <h2>Bilans</h2>
              {validee && !c.archived_at && <Link href={`/admin/clients/${id}/bilans/nouveau`} className="btn petit">+ Nouveau bilan</Link>}
            </div>
            <p className="muet" style={{ fontSize: 13, marginBottom: 8 }}>
              Prochaine mesure : {prochaine ? <b style={{ color: "var(--marine)" }}>{formatDate(prochaine, true)}</b> : "—"}
            </p>
            {bilans.length === 0 ? (
              <p className="muet">{validee ? "Aucun bilan." : "Validez d'abord les questions."}</p>
            ) : (
              <ul className="liste-bilans">
                {bilans.map((b) => (
                  <li key={b.id}>
                    <Link href={`/admin/bilans/${b.id}`}>
                      <span><b>{TYPES_BILAN[b.type]}</b> · {formatDate(b.created_at)}</span>
                      <span>
                        <span className={`pastille statut-${b.statut}`}>{STATUTS_BILAN[b.statut]}</span>
                        {b.est_test && <> <span className="pastille test">Test</span></>}
                      </span>
                      <span className="muet">{euros(b.cout_estime === null ? null : Number(b.cout_estime))} estimés</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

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
