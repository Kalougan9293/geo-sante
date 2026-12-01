"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { IAS_ACTIVES, type CleIa } from "@/lib/ias";
import { compterRequetes, estimerCout, type CoutsUnitaires } from "@/lib/couts";
import { iasSansCle } from "@/lib/ia/cles";

export type EtatBilan = { erreur?: string };

/** Crée le bilan (statut « prêt ») et toutes ses requêtes, sans appeler aucune IA. */
export async function preparerBilan(clientId: string, setId: string, _: EtatBilan, f: FormData): Promise<EtatBilan> {
  const type = String(f.get("type"));
  if (!["flash", "diagnostic", "mensuel"].includes(type)) return { erreur: "Type de bilan inconnu." };

  const actives = new Set(IAS_ACTIVES.map((i) => i.cle));
  const ias = f.getAll("ias").map(String).filter((x): x is CleIa => actives.has(x as CleIa));
  if (!ias.length) return { erreur: "Cochez au moins une IA." };

  const nbF = Number(f.get("nb_formulations"));
  const nbR = Number(f.get("nb_relances"));
  if (![nbF, nbR].every((n) => Number.isInteger(n) && n >= 1 && n <= 10)) {
    return { erreur: "Formulations et relances : des nombres entiers entre 1 et 10." };
  }

  let questionIds: string[];
  try {
    questionIds = JSON.parse(String(f.get("question_ids") ?? "[]"));
  } catch {
    return { erreur: "Sélection de questions invalide." };
  }
  if (!Array.isArray(questionIds) || !questionIds.length) return { erreur: "Sélectionnez au moins une question." };

  const supabase = await createClient();
  const [{ data: qs }, { data: couts }] = await Promise.all([
    supabase.from("questions").select("id, type, formulations").eq("question_set_id", setId).in("id", questionIds),
    supabase.from("couts_ia").select("cle, valeur"),
  ]);
  if (!qs || qs.length !== questionIds.length) return { erreur: "Questions introuvables dans la version validée." };

  // Coût recalculé côté serveur avec les mêmes règles que l'écran
  const comptes = compterRequetes(
    qs.map((q) => ({ type: q.type, nbFormulations: q.formulations?.length ?? 1 })),
    ias, nbF, nbR
  );
  const unitaires: CoutsUnitaires = Object.fromEntries((couts ?? []).map((c) => [c.cle, Number(c.valeur)]));
  const estimation = estimerCout(comptes, unitaires);
  const estTest = iasSansCle(ias).length > 0;

  const { data: bilanId, error } = await supabase.rpc("preparer_bilan", {
    p_client: clientId,
    p_question_set: setId,
    p_type: type,
    p_ias: ias,
    p_nb_formulations: nbF,
    p_nb_relances: nbR,
    p_question_ids: questionIds,
    p_cout_estime: estimation.totalEur,
    p_est_test: estTest,
  });
  if (error || !bilanId) return { erreur: error?.message ?? "Préparation impossible." };

  revalidatePath(`/admin/clients/${clientId}`);
  revalidatePath("/admin/bilans");
  redirect(`/admin/bilans/${bilanId}`);
}
