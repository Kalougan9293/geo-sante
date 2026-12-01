import type { Metadata } from "next";
import FormConnexion from "./FormConnexion";

export const metadata: Metadata = { title: "Connexion" };

export default function PageConnexion() {
  return (
    <main className="connexion">
      <div className="carte">
        <div className="marque">
          <img src="/img/logo-icone.png" alt="" />
          <div>
            <h1 style={{ fontSize: 20 }}>GEO Santé</h1>
            <p className="muet" style={{ fontSize: 13 }}>Administration</p>
          </div>
        </div>
        <FormConnexion />
      </div>
    </main>
  );
}
