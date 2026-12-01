import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { nomComplet, type Client } from "@/lib/domaine";
import FormClient from "../../FormClient";
import { modifierClient } from "../../actions";

export const metadata: Metadata = { title: "Modifier le client" };

export default async function ModifierClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const client = data as Client;

  return (
    <>
      <div className="entete">
        <div>
          <div className="fil">
            <Link href="/admin/clients">Clients</Link> / <Link href={`/admin/clients/${id}`}>{nomComplet(client)}</Link> / Modifier
          </div>
          <h1>Modifier {nomComplet(client)}</h1>
        </div>
      </div>
      <FormClient action={modifierClient.bind(null, id)} client={client} annuler={`/admin/clients/${id}`} />
    </>
  );
}
