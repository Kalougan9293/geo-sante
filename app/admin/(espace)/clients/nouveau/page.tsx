import type { Metadata } from "next";
import Link from "next/link";
import FormClient from "../FormClient";
import { creerClient } from "../actions";

export const metadata: Metadata = { title: "Nouveau client" };

export default function NouveauClient() {
  return (
    <>
      <div className="entete">
        <div>
          <div className="fil"><Link href="/admin/clients">Clients</Link> / Nouveau</div>
          <h1>Ajouter un client</h1>
        </div>
      </div>
      <FormClient action={creerClient} annuler="/admin/clients" />
    </>
  );
}
