// IA interrogées par les bilans. Mistral et Copilot sont prêts dans le code (et dans la table couts_ia)
// mais masqués pour le moment : passer `actif` à true pour les afficher.

export type CleIa = "chatgpt" | "gemini" | "claude" | "google_aio" | "mistral" | "copilot";

export type InfoIa = {
  cle: CleIa;
  libelle: string;
  actif: boolean;        // affichée dans l'outil
  coche: boolean;        // cochée par défaut dans « Nouveau bilan »
  uneRelance?: boolean;  // relances inutiles : 1 seule quel que soit le réglage
  pourquoiUneRelance?: string;
};

export const IAS: InfoIa[] = [
  { cle: "chatgpt", libelle: "ChatGPT", actif: true, coche: true },
  { cle: "gemini", libelle: "Gemini", actif: true, coche: true },
  { cle: "claude", libelle: "Claude", actif: true, coche: true },
  {
    cle: "google_aio",
    libelle: "Google (aperçu IA)",
    actif: true,
    coche: true,
    uneRelance: true,
    pourquoiUneRelance:
      "L'aperçu IA de Google est le même pour tous à un instant donné : le reposer ne change rien. 1 seule relance est comptée.",
  },
  { cle: "mistral", libelle: "Mistral", actif: false, coche: false },
  { cle: "copilot", libelle: "Copilot", actif: false, coche: false },
];

export const IAS_ACTIVES = IAS.filter((i) => i.actif);
export const libelleIa = (cle: string) => IAS.find((i) => i.cle === cle)?.libelle ?? cle;
