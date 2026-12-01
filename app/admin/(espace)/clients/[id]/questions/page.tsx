import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SEGMENT_UNIQUE, formatDate, nomComplet, type Client } from "@/lib/domaine";
import { questionsEnModeTest } from "@/lib/ia/cles";
import type { QuestionEdit } from "@/lib/ia/questions";
import EditeurQuestions from "./EditeurQuestions";
import { BoutonNouvelleVersion, BoutonProposer } from "./Boutons";
import { creerVide } from "./actions";

export const metadata: Metadata = { title: "Questions" };
export const maxDuration = 120; // génération par IA : jusqu'à ~1 minute

type Set = { id: string; version: number; statut: string; valide_at: string | null; created_at: string; est_test: boolean; origine: string | null };
type Q = { theme: string | null; texte: string; type: "marche" | "identite"; formulations: string[]; numero: number };

export default async function PageQuestions({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ genere?: string; site?: string; retirees?: string; valide?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: c }, { data: sets }, { data: reg }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("question_sets").select("*").eq("client_id", id).order("version", { ascending: false }),
    supabase.from("reglages_bilan").select("nb_formulations").eq("segment", SEGMENT_UNIQUE).maybeSingle(),
  ]);
  if (!c) notFound();
  const client = c as Client;
  const versions = (sets ?? []) as Set[];
  const brouillon = versions.find((s) => s.statut === "brouillon");
  const validee = versions.find((s) => s.statut === "valide");
  const affichee = brouillon ?? validee;

  let questions: Q[] = [];
  if (affichee) {
    const { data } = await supabase.from("questions").select("theme, texte, type, formulations, numero")
      .eq("question_set_id", affichee.id).order("numero");
    questions = (data ?? []) as Q[];
  }
  const modeTest = questionsEnModeTest();
  const nbF = reg?.nb_formulations ?? 3;

  return (
    <>
      <div className="entete">
        <div>
          <div className="fil">
            <Link href="/admin/clients">Clients</Link> / <Link href={`/admin/clients/${id}`}>{nomComplet(client)}</Link> / Questions
          </div>
          <h1>Questions</h1>
          <p>
            {validee ? <>Version validée en cours : <b>v{validee.version}</b> (le {formatDate(validee.valide_at)})</> : "Aucune version validée."}
            {brouillon && <> · Brouillon <b>v{brouillon.version}</b> en préparation</>}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
          {brouillon && <BoutonProposer clientId={id} remplace={questions.length > 2} secondaire libelle="Reproposer toutes les questions" />}
          {!brouillon && validee && <BoutonNouvelleVersion clientId={id} />}
        </div>
      </div>

      {(modeTest || affichee?.est_test) && (
        <div className="bandeau-test" role="status">
          <b>Données de test</b> —{" "}
          {modeTest ? "clé Anthropic absente : les questions proposées sont des exemples fictifs." : "cette version contient des questions d'exemple."}{" "}
          Tout bilan créé avec elles sera marqué « test » et exclu des résultats réels.
        </div>
      )}

      {sp.genere && (
        <div className="succes">
          Questions proposées{sp.site === "1" ? " à partir du site du praticien" : client.site_url ? " (site du praticien injoignable : proposées sans son contenu)" : ""}.
          {Number(sp.retirees) > 0 && ` ${sp.retirees} formulation(s) contenant le nom du client ont été retirées.`} Relisez, modifiez, puis validez.
        </div>
      )}
      {sp.valide && <div className="succes">Questions validées : cette version est figée et peut servir aux bilans.</div>}

      {brouillon && validee && (
        <div className="avertissement">
          Nouvelle version = les prochains bilans ne seront plus comparables aux précédents (v{validee.version}).
        </div>
      )}

      {!affichee && (
        <div className="carte vide-bloc">
          <p>Aucune question pour ce client.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", alignItems: "flex-start" }}>
            <BoutonProposer clientId={id} remplace={false} />
            <form action={creerVide.bind(null, id)}><button className="btn secondaire" type="submit">Saisir à la main</button></form>
          </div>
        </div>
      )}

      {brouillon && (
        <EditeurQuestions
          key={brouillon.id + questions.length + (sp.genere ?? "")}
          clientId={id}
          setId={brouillon.id}
          nbFormulations={nbF}
          versionValideeExiste={!!validee}
          initiales={questions.map<QuestionEdit>((q) => ({ theme: q.theme ?? "Général", texte: q.texte, type: q.type, formulations: q.formulations }))}
        />
      )}

      {!brouillon && validee && <LectureSeule questions={questions} />}
    </>
  );
}

function LectureSeule({ questions }: { questions: Q[] }) {
  const marche = questions.filter((q) => q.type === "marche");
  const themes = [...new Set(marche.map((q) => q.theme ?? "Général"))];
  const identite = questions.filter((q) => q.type === "identite");
  return (
    <>
      {themes.map((t) => (
        <section className="carte theme-bloc" key={t}>
          <div className="theme-tete"><h2 style={{ margin: 0 }}>{t}</h2><span className="muet">{marche.filter((q) => (q.theme ?? "Général") === t).length} questions</span></div>
          <ol className="q-lecture">
            {marche.filter((q) => (q.theme ?? "Général") === t).map((q) => (
              <li key={q.numero}>
                <b>{q.texte}</b>
                {q.formulations.slice(1).map((f, i) => <span key={i} className="muet">{f}</span>)}
              </li>
            ))}
          </ol>
        </section>
      ))}
      {identite.length > 0 && (
        <section className="carte theme-bloc">
          <div className="theme-tete"><h2 style={{ margin: 0 }}>Identité</h2><span className="muet">exclues des calculs de citation</span></div>
          <ol className="q-lecture">{identite.map((q) => <li key={q.numero}><b>{q.texte}</b></li>)}</ol>
        </section>
      )}
    </>
  );
}
