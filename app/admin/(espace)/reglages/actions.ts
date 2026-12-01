"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function enregistrerCouts(f: FormData) {
  const supabase = await createClient();
  const { data: lignes, error } = await supabase.from("couts_ia").select("cle");
  if (error) redirect(`/admin/reglages?erreur=${encodeURIComponent(error.message)}`);
  for (const { cle } of lignes ?? []) {
    const brut = f.get(`cout_${cle}`);
    if (brut === null) continue; // ligne masquée (IA non active)
    const valeur = Number(String(brut).replace(",", ".").replace(/\s/g, ""));
    if (!Number.isFinite(valeur) || valeur < 0) redirect(`/admin/reglages?erreur=${encodeURIComponent("Valeur invalide.")}`);
    const { error: e } = await supabase.from("couts_ia").update({ valeur }).eq("cle", cle);
    if (e) redirect(`/admin/reglages?erreur=${encodeURIComponent(e.message)}`);
  }
  revalidatePath("/admin/reglages");
  redirect("/admin/reglages?ok=1");
}
