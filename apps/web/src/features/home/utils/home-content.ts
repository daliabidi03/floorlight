import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import { BUILT_BY } from "@/shared/lib/authorship";

import type { WordsPart } from "../types/words";

/**
 * Les textes de l'accueil (ADR-063). Aucun chiffre ici : chaque nombre affiché vient de l'API. Aucun
 * témoignage, partenaire ni prix : seulement ce que fait Floorlight.
 */

/** L'ouverture : ce que Floorlight fait et que les autres simulateurs ne font pas (ADR-115). */
export const HERO_TITLE: WordsPart[] = [
  { text: "Voyez le risque" },
  { text: "avant d'acheter.", voice: "italic" },
];

export const HERO_LEDE =
  "Un simulateur de salle de marché, avec de l'argent virtuel et de vraies règles, pour apprendre sans risquer le vôtre.";

/** Sous les boutons de l'ouverture : l'argent virtuel et la gratuité. */
export const HERO_NOTES = [
  "Argent virtuel, aucun conseil en investissement",
  "0 €, sans carte bancaire",
];

export const PRODUCT_TITLE: WordsPart[] = [
  { text: "Un ordre," },
  { text: "en trois regards.", voice: "italic" },
];

/** Les trois approches de la capture, dans l'ordre du zoom (home.css). */
export const PRODUCT_STEPS = [
  {
    title: "La valeur",
    text: "Une action, une quantité. Le prix dit toujours s'il est réel ou simulé.",
  },
  {
    title: "Le risque",
    text: "Le feu passe au vert, à l'orange ou au rouge avant l'envoi, jamais après.",
  },
  {
    title: "Le marché",
    text: "Six mois de cours sous les yeux. Ensuite, c'est vous qui décidez.",
  },
] as const;

export const RISK_FIRST_TITLE: WordsPart[] = [
  { text: "Essayez" },
  { text: "le feu de risque.", voice: "italic" },
];

export const RISK_FIRST_LEDE =
  "Changez la quantité : le feu et la perte possible sont recalculés aussitôt.";

/** Trois tailles d'ordre pour la même action fictive : le feu passe du vert au rouge. */
export const RISK_QUANTITIES = [100, 450, 900] as const;

export const TUNISIA_TITLE: WordsPart[] = [
  { text: "La Tunisie," },
  { text: "au cœur de la salle.", voice: "italic" },
];

/** Le seul nombre écrit ici : le groupe « Banques conventionnelles tunisiennes (19) » de risk-lab. */
export const TUNISIA_CARDS = [
  {
    title: "19 banques tunisiennes",
    text: "Récession, retraits massifs, défauts en chaîne : choisissez une crise et voyez si elles tiennent.",
    action: "Tester les banques",
    to: "/stress-testing",
  },
  {
    title: "La Bourse de Tunis",
    text: "Ses valeurs en dinars, marquées «\u00a0Simulé\u00a0» faute de source autorisée.",
    action: "Voir ses valeurs",
    to: "/markets?place=BVMT",
  },
] as const;

export const STATEMENT: WordsPart[] = [
  { text: "Comprendre les marchés" },
  { text: "en y passant des ordres,", voice: "italic" },
  { text: "avec de l'argent virtuel." },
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

export const REVEAL_TITLE = "Une salle de marché, ouverte à tous.";

export const MARKETS_TITLE: WordsPart[] = [
  { text: "Quatre marchés," },
  { text: "une seule salle.", voice: "italic" },
];

/** L'ordre des lignes de l'étage « Quatre marchés ». */
export const MARKET_CLASSES: AssetClass[] = ["EQUITY", "BOND", "COMMODITY", "FOREX"];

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
    answer: BUILT_BY,
    link: { to: "/about", label: "À propos" },
  },
];
