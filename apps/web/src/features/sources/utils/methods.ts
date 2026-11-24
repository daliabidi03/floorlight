/**
 * Méthodes des chiffres calculés par Floorlight et montrés au public (ADR-029 D4, D5). Chaque
 * méthode a son ancre sur la page « Sources » : c'est la destination d'un lien « source » quand
 * l'origine d'un chiffre est un calcul de la plateforme.
 */
export const METHOD_ANCHORS = {
  catalogue: "methode-catalogue",
  openPlaces: "methode-places-ouvertes",
  variations: "methode-variations",
  rankings: "methode-classements",
  bondPrices: "methode-prix-des-obligations",
  inflation: "methode-inflation",
  strategies: "methode-strategies",
  dali: "methode-dali",
} as const;

export type MethodKey = keyof typeof METHOD_ANCHORS;

export interface Method {
  key: MethodKey;
  title: string;
  text: string;
}

export const METHODS: Method[] = [
  {
    key: "catalogue",
    title: "Instruments, places et sources",
    text: "Comptés par le serveur à chaque demande : les instruments actifs du catalogue, les places de cotation où ils se négocient, et les sources officielles citées.",
  },
  {
    key: "openPlaces",
    title: "Places ouvertes",
    text: "L'heure locale de chaque place comparée à ses horaires publiés et à son calendrier de jours fériés. Une place ouvre et ferme à la minute, même pour un instrument simulé.",
  },
  {
    key: "variations",
    title: "Variations",
    text: "Le dernier cours comparé à la clôture de la séance précédente (1 jour) ou au cours de départ de la période (1 semaine, 1 mois, 1 an, tout l'historique). Les cours de départ sont relevés tous les quarts d'heure ; le dernier cours suit le direct.",
  },
  {
    key: "rankings",
    title: "Plus fortes hausses et baisses",
    text: "Les instruments affichables à un visiteur, classés par variation sur la période choisie. Un instrument coté par un fournisseur réservé n'est pas classé : il est seulement compté.",
  },
  {
    key: "bondPrices",
    title: "Prix des obligations",
    text: "Le prix d'une émission type est calculé par Floorlight à partir de la courbe des taux officielle de son État (Trésor américain, Bundesbank, Banque centrale européenne), lissée par le modèle de Nelson-Siegel. Ce n'est pas une cotation : il porte le badge « Calculé » et la date de sa courbe.",
  },
  {
    key: "inflation",
    title: "Inflation dans le monde",
    text: "Le taux d'inflation sur un an publié par la Banque mondiale pour chaque pays, à sa dernière année disponible ; la médiane se calcule sur tous les pays publiés cette année-là.",
  },
  {
    key: "strategies",
    title: "Stratégies de la bibliothèque",
    text: "Chaque stratégie est testée sur l'historique des cinq dernières années d'un même instrument, avec le même capital de départ et le même modèle d'exécution que les ordres : frais, fourchette et glissement compris. Un rendement passé ne promet rien.",
  },
  {
    key: "dali",
    title: "Dali, l'assistant",
    text: "Dali cherche la réponse dans les contenus du site (pages, guide, glossaire, formules, décisions) et cite sa source. Quand un modèle de langue est configuré, la question et les précédentes de la conversation, la page ouverte, le rôle et les passages trouvés sont envoyés à son fournisseur, nommé dans le panneau avant la première question, pour comprendre et rédiger la réponse. Les chiffres de votre compte (portefeuille, ordres) sont lus sans modèle et ne lui sont jamais envoyés. N'écrivez pas de données personnelles dans une question.",
  },
];

/** L'adresse de la méthode d'un calcul de Floorlight, destination de son lien « source ». */
export function methodHref(key: MethodKey): string {
  return `/sources#${METHOD_ANCHORS[key]}`;
}

/** Le nom d'une méthode, pour le libellé accessible du lien « source ». */
export function methodSourceName(key: MethodKey): string {
  const method = METHODS.find((candidate) => candidate.key === key);
  return `calcul de Floorlight, méthode « ${method?.title ?? key} »`;
}

/** Le texte d'une méthode : la phrase « comment c'est calculé » d'une fiche de source. */
export function methodText(key: MethodKey): string {
  return METHODS.find((method) => method.key === key)?.text ?? "";
}
