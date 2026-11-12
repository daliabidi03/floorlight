import type { AssetClass } from "@/shared/lib/api/generated/market-engine";

import type { WordsPart } from "../types/words";

/**
 * Les textes de l'accueil (ADR-063). Aucun chiffre ici : chaque nombre affiché vient de l'API. Aucun
 * témoignage, partenaire ni prix : seulement ce que fait Floorlight.
 */

/** Le mot-logo, écrit en capitales par le CSS : le nom reste « Floorlight » pour un lecteur d'écran. */
export const WORDMARK = "Floorlight";

/** Les trois moments en police script, et pas un de plus (spécification de l'accueil). */
export const SCRIPT_MOMENTS = {
  overline: "la lumière du trading floor",
  statement: "virtuel.",
  faq: "avant de commencer",
} as const;

export const HERO_LEDE =
  "Un simulateur de salle de marché : de l'argent virtuel, de vraies règles, et le coût de chaque ordre sous vos yeux.";

/** Les bandeaux du bas de l'ouverture ; le premier dit à quoi sert la page (EXT-62). */
export const HERO_STRAPS = [
  "Argent virtuel, aucun conseil en investissement",
  "0 €, sans carte bancaire",
];

export const STATEMENT: WordsPart[] = [
  { text: "Comprendre les marchés" },
  { text: "en y passant des ordres,", voice: "italic" },
  { text: "avec de l'argent" },
  { text: SCRIPT_MOMENTS.statement, voice: "script" },
];

export const STATEMENT_COLUMNS = [
  {
    title: "Apprendre",
    text: "Des parcours guidés pas à pas, du premier ordre au risque d'un portefeuille, et une Salle des jeux qui rejoue de vraies crises.",
  },
  {
    title: "Trader",
    text: "Actions, obligations, matières premières et devises. Avant chaque ordre, son coût : écart, frais et glissement.",
  },
  {
    title: "Analyser",
    text: "Des stratégies testées sur l'historique, le risque mesuré, des stress tests bancaires et l'actuariat. Chaque méthode a sa fiche.",
  },
] as const;

export const REVEAL_TITLE: WordsPart[] = [{ text: "Une salle de marché, ouverte à tous." }];

export const MARKETS_TITLE: WordsPart[] = [
  { text: "Quatre marchés," },
  { text: "une seule salle.", voice: "italic" },
];

/** L'ordre des lignes de l'étage « Quatre marchés ». */
export const MARKET_CLASSES: AssetClass[] = ["EQUITY", "BOND", "COMMODITY", "FOREX"];

/** La date de la capture du tableau de bord (public/media/accueil, ADR-063 D5). */
export const DASHBOARD_CAPTURED_ON = "12/11/2026";

export interface FaqEntry {
  question: string;
  answer: string;
  link?: { to: string; label: string };
}

export const FAQ: FaqEntry[] = [
  {
    question: "Est-ce vraiment gratuit ?",
    answer:
      "Oui. Floorlight coûte 0 €, sans carte bancaire, et tout s'y fait avec de l'argent virtuel.",
  },
  {
    question: "Les prix sont-ils réels ?",
    answer:
      "Chaque valeur dit sa nature : officielle, cotation différée, calculée ou simulée. Une valeur simulée porte toujours le badge « Simulé ».",
    link: { to: "/sources", label: "Sources et méthodologie" },
  },
  {
    question: "Faut-il déjà savoir trader ?",
    answer:
      "Non. L'Académie part de zéro : ce qu'est un marché, lire un prix, passer un premier ordre et suivre son portefeuille.",
    link: { to: "/learn", label: "Voir les parcours" },
  },
  {
    question: "Est-ce un conseil en investissement ?",
    answer:
      "Non. Floorlight est une simulation éducative : rien n'y est un conseil, et aucun ordre n'atteint un vrai marché.",
  },
  {
    question: "Qui a construit Floorlight ?",
    answer:
      "C'est le projet intégré d'ESPRIT, option Fintech, 2026-2027, construit par une seule personne.",
    link: { to: "/about", label: "À propos" },
  },
];
