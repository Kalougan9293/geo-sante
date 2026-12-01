import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { seDeconnecter } from "../auth-actions";
import Menu from "./Menu";
import { clesManquantes } from "@/lib/ia/cles";

// Toujours rendu à la demande : contenu privé, dépend de la session.
export const dynamic = "force-dynamic";

export default async function EspaceAdmin({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  // Jeton vérifié localement (clés asymétriques) : pas d'aller-retour vers Supabase Auth.
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) redirect("/admin/login");
  const email = typeof claims.email === "string" ? claims.email : "";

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

  const manquantes = clesManquantes();

  return (
    <div className="adm">
      <aside className="menu">
        <a className="menu-logo" href="/admin/clients">
          <img src="/img/logo-icone.png" alt="" />
          <span>GEO Santé<small>Administration</small></span>
        </a>
        <Menu />
        <div className="bas">
          {email}
          <form action={seDeconnecter}><button type="submit">Se déconnecter</button></form>
        </div>
      </aside>
      <main className="contenu">
        {manquantes.length > 0 && (
          <div className="bandeau-test global" role="status">
            <b>Mode test</b> — clé(s) API absente(s) : {manquantes.join(", ")}. Les données générées sont fictives (« Données de test ») et les bilans créés sont marqués « test ».
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
