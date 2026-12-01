"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SEGMENT_UNIQUE } from "@/lib/domaine";


function nombre(v: FormDataEntryValue | null) {
  const n = Number(String(v ?? "").replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const erreur = (m: string) => redirect(`/admin/tarifs?erreur=${encodeURIComponent(m)}`);

export async function enregistrerTarifs(f: FormData) {
  const supabase = await createClient();
  const { data: tarifs, error } = await supabase.from("tarifs").select("id, formule").eq("segment", SEGMENT_UNIQUE);
  if (error) erreur(error.message);

  for (const t of tarifs ?? []) {
    const champ = f.get(`prix_${t.id}`);
    if (champ === null) continue;
    const prix = nombre(champ);
    if (prix === null) erreur("Prix invalide.");
    const maj = t.formule === "diagnostic" ? { prix_total_ht: prix } : { prix_mensuel_ht: prix };
    const { error: e } = await supabase.from("tarifs").update(maj).eq("id", t.id);
    if (e) erreur(e.message);
  }
  revalidatePath("/admin/tarifs");
  redirect("/admin/tarifs?ok=tarifs");
}

export async function enregistrerReglages(f: FormData) {
  const q = nombre(f.get("questions"));
  const fo = nombre(f.get("formulations"));
  const r = nombre(f.get("relances"));
  if (!q || !fo || !r || !Number.isInteger(q) || !Number.isInteger(fo) || !Number.isInteger(r)) {
    erreur("Les réglages doivent être des nombres entiers supérieurs à 0.");
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("reglages_bilan")
    .update({ nb_questions: q, nb_formulations: fo, nb_relances: r })
    .eq("segment", SEGMENT_UNIQUE);
  if (error) erreur(error.message);
  revalidatePath("/admin/tarifs");
  redirect("/admin/tarifs?ok=reglages");
}
