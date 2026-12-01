"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EtatForm = { erreur?: string };

const texte = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};

function lireClient(f: FormData) {
  const nom = texte(f, "nom");
  if (!nom) return { erreur: "Le nom est obligatoire." } as const;

  const segment = texte(f, "segment");
  if (segment !== "esthetique" && segment !== "medecine_douce") return { erreur: "Choisissez un segment." } as const;

  const formule = texte(f, "formule");
  if (formule !== "diagnostic" && formule !== "abonnement") return { erreur: "Choisissez une formule." } as const;

  let duree_mois: number | null = null;
  if (formule === "abonnement") {
    duree_mois = Number(texte(f, "duree_mois"));
    if (![3, 6, 12].includes(duree_mois)) {
      return { erreur: "Choisissez une durée d'abonnement (3, 6 ou 12 mois)." } as const;
    }
  }

  const statut = texte(f, "statut") ?? "prospect";
  if (!["prospect", "actif", "termine"].includes(statut)) return { erreur: "Statut inconnu." } as const;

  const rang = texte(f, "mesure_rang");
  const jour = texte(f, "mesure_jour");
  const heure = texte(f, "mesure_heure");
  if ((rang && !jour) || (!rang && jour)) {
    return { erreur: "Mesure mensuelle : indiquez à la fois le rang et le jour (ex. « 1er lundi »)." } as const;
  }

  let site = texte(f, "site_url");
  if (site && !/^https?:\/\//i.test(site)) site = "https://" + site;

  const specialites = String(f.get("specialites") ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    donnees: {
      titre: texte(f, "titre") === "Dr" ? "Dr" : null,
      prenom: texte(f, "prenom"),
      nom,
      cabinet: texte(f, "cabinet"),
      site_url: site,
      email: texte(f, "email"),
      telephone: texte(f, "telephone"),
      profession: texte(f, "profession"),
      specialites,
      ville: texte(f, "ville"),
      zone: texte(f, "zone"),
      segment,
      formule,
      duree_mois,
      date_debut: texte(f, "date_debut"),
      mesure_rang: rang ? Number(rang) : null,
      mesure_jour: jour ? Number(jour) : null,
      mesure_heure: rang ? heure : null,
      statut,
      notes: texte(f, "notes"),
    },
  } as const;
}

export async function creerClient(_: EtatForm, f: FormData): Promise<EtatForm> {
  const lu = lireClient(f);
  if ("erreur" in lu) return { erreur: lu.erreur };
  const supabase = await createClient();
  const { data, error } = await supabase.from("clients").insert(lu.donnees).select("id").single();
  if (error) return { erreur: `Enregistrement impossible : ${error.message}` };
  revalidatePath("/admin/clients");
  redirect(`/admin/clients/${data.id}`);
}

export async function modifierClient(id: string, _: EtatForm, f: FormData): Promise<EtatForm> {
  const lu = lireClient(f);
  if ("erreur" in lu) return { erreur: lu.erreur };
  const supabase = await createClient();
  const { error } = await supabase.from("clients").update(lu.donnees).eq("id", id);
  if (error) return { erreur: `Enregistrement impossible : ${error.message}` };
  revalidatePath("/admin/clients");
  revalidatePath(`/admin/clients/${id}`);
  redirect(`/admin/clients/${id}`);
}

export async function archiverClient(id: string, archiver: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .update({ archived_at: archiver ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/clients");
  revalidatePath(`/admin/clients/${id}`);
}
