"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function nombre(v: FormDataEntryValue | null) {
  const n = Number(String(v ?? "").replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export async function enregistrerTarifs(f: FormData) {
  const supabase = await createClient();
  const { data: tarifs, error } = await supabase.from("tarifs").select("id, formule");
  if (error) redirect(`/admin/tarifs?erreur=${encodeURIComponent(error.message)}`);

  for (const t of tarifs ?? []) {
    const champ = f.get(`prix_${t.id}`);
    if (champ === null) continue; // tarif d'un autre segment
    const prix = nombre(champ);
    if (prix === null) redirect(`/admin/tarifs?erreur=${encodeURIComponent("Prix invalide.")}`);
    const maj = t.formule === "diagnostic" ? { prix_total_ht: prix } : { prix_mensuel_ht: prix };
    const { error: e } = await supabase.from("tarifs").update(maj).eq("id", t.id);
    if (e) redirect(`/admin/tarifs?erreur=${encodeURIComponent(e.message)}`);
  }
  revalidatePath("/admin/tarifs");
  redirect("/admin/tarifs?ok=tarifs");
}

export async function enregistrerReglages(f: FormData) {
  const supabase = await createClient();
  for (const segment of ["esthetique", "medecine_douce"]) {
    const q = nombre(f.get(`${segment}_questions`));
    const fo = nombre(f.get(`${segment}_formulations`));
    const r = nombre(f.get(`${segment}_relances`));
    if (!q || !fo || !r || !Number.isInteger(q) || !Number.isInteger(fo) || !Number.isInteger(r)) {
      redirect(`/admin/tarifs?erreur=${encodeURIComponent("Les réglages doivent être des nombres entiers supérieurs à 0.")}`);
    }
    const { error } = await supabase
      .from("reglages_bilan")
      .update({ nb_questions: q, nb_formulations: fo, nb_relances: r })
      .eq("segment", segment);
    if (error) redirect(`/admin/tarifs?erreur=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/admin/tarifs");
  redirect("/admin/tarifs?ok=reglages");
}
