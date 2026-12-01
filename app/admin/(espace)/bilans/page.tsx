import type { Metadata } from "next";
import Bientot from "../Bientot";

export const metadata: Metadata = { title: "Bilans" };

export default function Page() {
  return <Bientot titre="Bilans" texte="Lancement et suivi des bilans (flash, diagnostic, mensuel) : arrive aux étapes suivantes." />;
}
