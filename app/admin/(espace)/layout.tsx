import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { seDeconnecter } from "../auth-actions";
import Menu from "./Menu";

// Toujours rendu à la demande : contenu privé, dépend de la session.
export const dynamic = "force-dynamic";

export default async function EspaceAdmin({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: estAdmin } = await supabase.rpc("is_admin");
  if (!estAdmin) {
    return (
      <main className="vide-page">
        <h1>Accès refusé</h1>
        <p className="muet">Ce compte n&apos;a pas accès à l&apos;administration.</p>
        <form action={seDeconnecter}><button className="btn secondaire">Se déconnecter</button></form>
      </main>
    );
  }

  return (
    <div className="adm">
      <aside className="menu">
        <a className="menu-logo" href="/admin/clients">
          <img src="/img/logo-icone.png" alt="" />
          <span>GEO Santé<small>Administration</small></span>
        </a>
        <Menu />
        <div className="bas">
          {user.email}
          <form action={seDeconnecter}><button type="submit">Se déconnecter</button></form>
        </div>
      </aside>
      <main className="contenu">{children}</main>
    </div>
  );
}
