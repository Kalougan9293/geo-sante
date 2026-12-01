"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SEGMENT_UNIQUE } from "@/lib/domaine";
import {
  genererQuestions,
  regenererQuestion,
  questionsIdentite,
  type ContexteClient,
  type QuestionEdit,
} from "@/lib/ia/questions";

type Supa = Awaited<ReturnType<typeof createClient>>;
export type Etat = { erreur?: string; ok?: string };

const chemin = (id: string) => `/admin/clients/${id}/questions`;

async function contexte(supabase: Supa, clientId: string) {
  const [{ data: c, error }, { data: r }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", clientId).maybeSingle(),
    supabase.from("reglages_bilan").select("*").eq("segment", SEGMENT_UNIQUE).maybeSingle(),
  ]);
  if (error || !c) throw new Error("Client introuvable.");
  const ctx: ContexteClient = {
    prenom: c.prenom, nom: c.nom, cabinet: c.cabinet, profession: c.profession,
    specialites: c.specialites ?? [], ville: c.ville, zone: c.zone, segment: c.segment, site_url: c.site_url,
  };
  return { ctx, nbQuestions: r?.nb_questions ?? 20, nbFormulations: r?.nb_formulations ?? 3 };
}

/** Remplace toutes les questions d'un brouillon (refusé par la base si la version est validée). */
async function remplacer(supabase: Supa, setId: string, questions: QuestionEdit[]) {
  const propres = questions
    .map((q) => {
      const formulations = q.formulations.map((f) => f.trim()).filter(Boolean);
      const texte = (formulations[0] ?? q.texte).trim();
      return {
        theme: q.theme.trim() || "Général",
        type: q.type === "identite" ? "identite" : "marche",
        texte,
        formulations: q.type === "identite" ? [texte] : formulations.length ? formulations : [texte],
      };
    })
    .filter((q) => q.texte);

  const { error: e1 } = await supabase.from("questions").delete().eq("question_set_id", setId);
  if (e1) throw new Error(e1.message);
  if (!propres.length) return 0;
  const { error: e2 } = await supabase
    .from("questions")
    .insert(propres.map((q, i) => ({ ...q, question_set_id: setId, numero: i + 1 })));
  if (e2) throw new Error(e2.message);
  return propres.length;
}

async function brouillonDuClient(supabase: Supa, setId: string, clientId: string) {
  const { data } = await supabase
    .from("question_sets").select("id, statut").eq("id", setId).eq("client_id", clientId).maybeSingle();
  if (!data) throw new Error("Version de questions introuvable.");
  if (data.statut !== "brouillon") throw new Error("Cette version est validée : créez une nouvelle version pour la modifier.");
}

/** « Proposer des questions » : génère (ou questions d'exemple en mode test) dans le brouillon. */
export async function proposerQuestions(clientId: string, _: Etat, _f: FormData): Promise<Etat> {
  const supabase = await createClient();
  let parametres = "";
  try {
    const { ctx, nbQuestions, nbFormulations } = await contexte(supabase, clientId);
    const res = await genererQuestions(ctx, nbQuestions, nbFormulations);
    const { data: setId, error } = await supabase.rpc("nouvelle_version_questions", {
      p_client: clientId, p_origine: res.test ? "test" : "ia",
    });
    if (error || !setId) throw new Error(error?.message ?? "Création de la version impossible.");
    await remplacer(supabase, setId as string, res.questions);
    await supabase.from("question_sets").update({ est_test: res.test, origine: res.test ? "test" : "ia" }).eq("id", setId);
    parametres = `?genere=1&site=${res.siteLu ? 1 : 0}&retirees=${res.retirees}`;
  } catch (e) {
    return { erreur: e instanceof Error ? e.message : "Génération impossible." };
  }
  revalidatePath(`/admin/clients/${clientId}`);
  redirect(chemin(clientId) + parametres);
}

/** Saisie à la main : brouillon avec seulement les 2 questions « identité ». */
export async function creerVide(clientId: string) {
  const supabase = await createClient();
  const { ctx } = await contexte(supabase, clientId);
  const { data: setId, error } = await supabase.rpc("nouvelle_version_questions", { p_client: clientId, p_origine: "manuel" });
  if (error || !setId) throw new Error(error?.message ?? "Création impossible.");
  const { count } = await supabase.from("questions").select("id", { count: "exact", head: true }).eq("question_set_id", setId);
  if (!count) await remplacer(supabase, setId as string, questionsIdentite(ctx));
  revalidatePath(`/admin/clients/${clientId}`);
  redirect(chemin(clientId));
}

/** Enregistre le brouillon (appelé depuis l'éditeur). */
export async function enregistrerQuestions(clientId: string, setId: string, questions: QuestionEdit[]): Promise<Etat> {
  const supabase = await createClient();
  try {
    await brouillonDuClient(supabase, setId, clientId);
    const n = await remplacer(supabase, setId, questions);
    revalidatePath(chemin(clientId));
    return { ok: `${n} questions enregistrées.` };
  } catch (e) {
    return { erreur: e instanceof Error ? e.message : "Enregistrement impossible." };
  }
}

/** Enregistre puis fige la version (question_set validé). */
export async function validerQuestions(clientId: string, setId: string, questions: QuestionEdit[]): Promise<Etat> {
  const supabase = await createClient();
  try {
    await brouillonDuClient(supabase, setId, clientId);
    if (!questions.some((q) => q.type === "marche")) throw new Error("Ajoutez au moins une question de marché avant de valider.");
    await remplacer(supabase, setId, questions);
    const { error } = await supabase.from("question_sets").update({ statut: "valide" }).eq("id", setId);
    if (error) throw new Error(error.message);
  } catch (e) {
    return { erreur: e instanceof Error ? e.message : "Validation impossible." };
  }
  revalidatePath(`/admin/clients/${clientId}`);
  redirect(`${chemin(clientId)}?valide=1`);
}

/** Modifier une version validée = créer une nouvelle version (copie) en brouillon. */
export async function nouvelleVersion(clientId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("nouvelle_version_questions", { p_client: clientId, p_origine: "copie" });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/clients/${clientId}`);
  redirect(chemin(clientId));
}

/** Régénère une seule question (non enregistrée tant que le brouillon n'est pas enregistré). */
export async function regenerer(
  clientId: string,
  theme: string,
  autres: string[]
): Promise<{ question?: QuestionEdit; test?: boolean; erreur?: string }> {
  const supabase = await createClient();
  try {
    const { ctx, nbFormulations } = await contexte(supabase, clientId);
    return await regenererQuestion(ctx, theme, autres, nbFormulations);
  } catch (e) {
    return { erreur: e instanceof Error ? e.message : "Régénération impossible." };
  }
}
