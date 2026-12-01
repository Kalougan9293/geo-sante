"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatConnexion = { erreur?: string };

export async function seConnecter(_: EtatConnexion, formData: FormData): Promise<EtatConnexion> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { erreur: "Saisissez votre e-mail et votre mot de passe." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { erreur: "E-mail ou mot de passe incorrect." };

  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (!estAdmin) {
    await supabase.auth.signOut();
    return { erreur: "Ce compte n'a pas accès à l'administration." };
  }
  redirect("/admin/clients");
}

export async function seDeconnecter() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
