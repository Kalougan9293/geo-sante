import type { Metadata } from "next";
import Bientot from "../Bientot";

export const metadata: Metadata = { title: "Marchés" };

export default function Page() {
  return <Bientot titre="Marchés" texte="L'annuaire des praticiens et cabinets cités par les IA : arrive aux étapes suivantes." />;
}
