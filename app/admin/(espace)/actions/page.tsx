import type { Metadata } from "next";
import Bientot from "../Bientot";

export const metadata: Metadata = { title: "Actions" };

export default function Page() {
  return <Bientot titre="Actions" texte="Le suivi des actions recommandées à chaque client : arrive aux étapes suivantes." />;
}
