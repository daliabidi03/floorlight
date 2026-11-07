/**
 * La visite guidée (EXT-13) : une étape par écran principal. Chacune désigne un élément de l'écran,
 * qui montre les vraies données de l'API ; aucune étape n'écrit quoi que ce soit.
 */
export interface TourStep {
  id: string;
  path: string;
  /** L'élément expliqué ; à défaut, le titre de la page. */
  target: string;
  title: string;
  text: string;
  /** Sans cette permission, l'écran n'existe pas pour cette personne : l'étape est sautée. */
  permission?: string;
}

const PAGE_TITLE = "main h1";

export const TOUR_STEPS: TourStep[] = [
  {
    id: "dashboard",
    path: "/dashboard",
    target: PAGE_TITLE,
    title: "Votre tableau de bord",
    text: "Ce qui compte maintenant : ce qui a changé, vos alertes, les positions qui bougent le plus.",
  },
  {
    id: "markets",
    path: "/markets",
    target: PAGE_TITLE,
    title: "Les marchés",
    text: "Actions, obligations, matières premières et devises. Chaque cours dit d'où il vient : réel différé, officiel, calculé ou simulé.",
    permission: "market:read",
  },
  {
    id: "trade",
    path: "/trade",
    target: PAGE_TITLE,
    title: "Trader",
    text: "Passez un ordre avec de l'argent virtuel. Le coût est estimé avant l'envoi, et le feu de risque vous prévient.",
    permission: "order:place",
  },
  {
    id: "portfolios",
    path: "/portfolios",
    target: PAGE_TITLE,
    title: "Vos portefeuilles",
    text: "Positions, performance et risque. Le coach explique chaque position fermée, et un rapport arrive chaque lundi.",
    permission: "portfolio:manage",
  },
  {
    id: "strategies",
    path: "/strategies",
    target: PAGE_TITLE,
    title: "Stratégies",
    text: "Testez une stratégie sur l'historique, cherchez le surapprentissage, puis faites-la tourner en direct.",
    permission: "strategy:run",
  },
  {
    id: "ai-agent",
    path: "/ai-agent",
    target: PAGE_TITLE,
    title: "L'agent de trading",
    text: "Une IA apprend sur le passé et décide sur une année qu'elle n'a jamais vue. Chaque décision est expliquée.",
    permission: "ai:use",
  },
  {
    id: "academy",
    path: "/academy",
    target: PAGE_TITLE,
    title: "L'Académie",
    text: "Des leçons courtes, des quiz, des crises réelles à rejouer, et un assistant pour les mots difficiles.",
    permission: "academy:learn",
  },
  {
    id: "arena",
    path: "/arena",
    target: PAGE_TITLE,
    title: "L'Arène",
    text: "Des concours et des défis, à capital égal.",
    permission: "arena:compete",
  },
  {
    id: "stress-testing",
    path: "/stress-testing",
    target: PAGE_TITLE,
    title: "Le stress testing",
    text: "Comment une banque conventionnelle ou islamique résiste à un choc. Chaque résultat s'explique.",
    permission: "stress_test:run",
  },
  {
    id: "actuarial",
    path: "/actuarial",
    target: PAGE_TITLE,
    title: "L'actuariat",
    text: "Tarifer un contrat, calculer des marges, provisionner des sinistres et mesurer le risque de ruine.",
    permission: "actuarial:use",
  },
  {
    id: "my-analyses",
    path: "/my-analyses",
    target: PAGE_TITLE,
    title: "Mes analyses",
    text: "Tous vos calculs sont gardés ici : rouvrez-les, comparez-les, exportez-les.",
  },
];

/** Les étapes que cette personne peut voir. */
export function stepsFor(hasPermission: (permission: string) => boolean): TourStep[] {
  return TOUR_STEPS.filter(
    (step) => step.permission === undefined || hasPermission(step.permission),
  );
}
