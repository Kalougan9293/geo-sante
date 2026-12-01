import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SEGMENT_UNIQUE, nomComplet, type Client, type TypeBilan } from "@/lib/domaine";
import { IAS_ACTIVES } from "@/lib/ias";
import { iasSansCle } from "@/lib/ia/cles";
import FormBilan from "./FormBilan";

export const metadata: Metadata = { title: "Nouveau bilan" };

export default async function NouveauBilan({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { id } = await params;
  const { type } = await searchParams;
  const supabase = await createClient();
  const [{ data: c }, { data: set }, { data: reg }, { data: couts }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("question_sets").select("id, version").eq("client_id", id).eq("statut", "valide")
      .order("version", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("reglages_bilan").select("*").eq("segment", SEGMENT_UNIQUE).maybeSingle(),
    supabase.from("couts_ia").select("cle, valeur"),
  ]);
  if (!c) notFound();
  const client = c as Client;

  const fil = (
    <div className="fil">
      <Link href="/admin/clients">Clients</Link> / <Link href={`/admin/clients/${id}`}>{nomComplet(client)}</Link> / Nouveau bilan
    </div>
  );

  if (!set) {
    return (
      <>
        <div className="entete"><div>{fil}<h1>Nouveau bilan</h1></div></div>
        <div className="carte vide-bloc">
          <p>Il faut d&apos;abord une version de questions <b>validée</b> pour ce client.</p>
          <Link className="btn" href={`/admin/clients/${id}/questions`}>Préparer les questions</Link>
        </div>
      </>
    );
  }

  const { data: qs } = await supabase.from("questions").select("id, theme, texte, type, formulations")
    .eq("question_set_id", set.id).order("numero");
  const questions = (qs ?? []).map((q) => ({
    id: q.id as string,
    theme: (q.theme as string | null) ?? "Général",
    texte: q.texte as string,
    type: q.type as "marche" | "identite",
    nbFormulations: (q.formulations as string[] | null)?.length ?? 1,
  }));

  const typeDemande = ["flash", "diagnostic", "mensuel"].includes(type ?? "") ? (type as TypeBilan) : null;
  const typeParDefaut: TypeBilan =
    typeDemande ?? (client.statut === "prospect" ? "flash" : client.formule === "abonnement" ? "mensuel" : "diagnostic");

  return (
    <>
      <div className="entete"><div>{fil}<h1>Nouveau bilan</h1><p>{nomComplet(client)}{client.cabinet ? ` · ${client.cabinet}` : ""}</p></div></div>
      <FormBilan
        clientId={id}
        setId={set.id}
        version={set.version}
        questions={questions}
        defauts={{ formulations: reg?.nb_formulations ?? 3, relances: reg?.nb_relances ?? 2 }}
        couts={Object.fromEntries((couts ?? []).map((x) => [x.cle, Number(x.valeur)]))}
        typeParDefaut={typeParDefaut}
        iasSansCle={iasSansCle(IAS_ACTIVES.map((i) => i.cle))}
      />
    </>
  );
}
