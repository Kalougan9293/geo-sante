import "server-only";
import type { CleIa } from "@/lib/ias";

// Clés d'API (variables d'environnement serveur, jamais exposées au navigateur).
// Une clé absente => MODE TEST : réponses fictives, bandeau « Données de test »,
// bilans marqués est_test = true (exclus de tous les calculs et rapports réels).

const present = (...noms: string[]) => noms.every((n) => !!process.env[n]?.trim());

export const CLES = {
  anthropic: () => present("ANTHROPIC_API_KEY"),
  openai: () => present("OPENAI_API_KEY"),
  gemini: () => present("GEMINI_API_KEY"),
  dataforseo: () => present("DATAFORSEO_LOGIN", "DATAFORSEO_PASSWORD"),
  mistral: () => present("MISTRAL_API_KEY"),
  apify: () => present("APIFY_TOKEN"),
};

/** Clé nécessaire pour interroger chaque IA (étape 3). */
const CLE_PAR_IA: Record<CleIa, keyof typeof CLES> = {
  chatgpt: "openai",
  gemini: "gemini",
  claude: "anthropic",
  google_aio: "dataforseo",
  mistral: "mistral",
  copilot: "apify",
};

export function iasSansCle(ias: CleIa[]): CleIa[] {
  return ias.filter((ia) => !CLES[CLE_PAR_IA[ia]]());
}

/** Génération des questions : nécessite la clé Anthropic. */
export const questionsEnModeTest = () => !CLES.anthropic();

/** Vrai si au moins une clé du projet manque (bandeau global). */
export function clesManquantes(): string[] {
  const noms: string[] = [];
  if (!CLES.anthropic()) noms.push("Anthropic");
  if (!CLES.openai()) noms.push("OpenAI");
  if (!CLES.gemini()) noms.push("Google AI Studio");
  if (!CLES.dataforseo()) noms.push("DataForSEO");
  return noms;
}
