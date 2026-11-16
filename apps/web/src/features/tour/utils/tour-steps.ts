import { canOpen } from "@/app/navigation";
import type { DashboardRole } from "@/features/dashboard/utils/dashboard-role";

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
  },
  {
    id: "trade",
    path: "/trade",
    target: PAGE_TITLE,
    title: "Trader",
    text: "Passez un ordre avec de l'argent virtuel. Le coût est estimé avant l'envoi, et le feu de risque vous prévient.",
  },
  {
    id: "portfolios",
    path: "/portfolios",
    target: PAGE_TITLE,
    title: "Vos portefeuilles",
    text: "Positions, performance et risque. Le coach explique chaque position fermée, et un rapport arrive chaque lundi.",
  },
  {
    id: "strategies",
    path: "/strategies",
    target: PAGE_TITLE,
    title: "Stratégies",
    text: "Testez une stratégie sur l'historique, cherchez le surapprentissage, puis faites-la tourner en direct.",
  },
  {
    id: "ai-agent",
    path: "/ai-agent",
    target: PAGE_TITLE,
    title: "L'agent de trading",
    text: "Une IA apprend sur le passé et décide sur une année qu'elle n'a jamais vue. Chaque décision est expliquée.",
  },
  {
    id: "academy",
    path: "/academy",
    target: PAGE_TITLE,
    title: "L'Académie",
    text: "Des leçons courtes, des quiz, des crises réelles à rejouer, et un assistant pour les mots difficiles.",
  },
  {
    id: "arena",
    path: "/arena",
    target: PAGE_TITLE,
    title: "L'Arène",
    text: "Des concours et des défis, à capital égal.",
  },
  {
    id: "stress-testing",
    path: "/stress-testing",
    target: PAGE_TITLE,
    title: "Le stress testing",
    text: "Comment une banque conventionnelle ou islamique résiste à un choc. Chaque résultat s'explique.",
  },
  {
    id: "actuarial",
    path: "/actuarial",
    target: PAGE_TITLE,
    title: "L'actuariat",
    text: "Tarifer un contrat, calculer des marges, provisionner des sinistres et mesurer le risque de ruine.",
  },
  {
    id: "learners",
    path: "/academy/learners",
    target: PAGE_TITLE,
    title: "Le suivi des apprenants",
    text: "Ce que chaque apprenant a lu et réussi, sous son pseudonyme, et sa progression.",
  },
  {
    id: "learning-content",
    path: "/admin/learning-content",
    target: PAGE_TITLE,
    title: "Les contenus pédagogiques",
    text: "Écrivez une leçon, son quiz et ses exercices ; publiez-la quand elle est prête.",
  },
  {
    id: "admin-users",
    path: "/admin/users",
    target: PAGE_TITLE,
    title: "Les comptes et les rôles",
    text: "Invitez un collaborateur, changez un rôle, désactivez un compte : chaque geste est audité.",
  },
  {
    id: "supervision",
    path: "/admin/supervision",
    target: PAGE_TITLE,
    title: "La supervision",
    text: "L'état de chaque service et de chaque source de données, en direct.",
  },
  {
    id: "audit-log",
    path: "/admin/audit-log",
    target: PAGE_TITLE,
    title: "Le journal d'audit",
    text: "Chaque action sensible, dans une chaîne dont on vérifie qu'elle n'a pas été modifiée.",
  },
  {
    id: "my-analyses",
    path: "/my-analyses",
    target: PAGE_TITLE,
    title: "Mes analyses",
    text: "Tous vos calculs sont gardés ici : rouvrez-les, comparez-les, exportez-les.",
  },
];

/**
 * Les étapes que cette personne peut voir : celles des écrans que son rôle ouvre, selon la même
 * source que le menu et le routeur (`navigation.ts`, EXT-121). Un écran fermé est sauté. C'est la
 * visite complète du mode démonstration (soutenance).
 */
export function stepsFor(hasPermission: (permission: string) => boolean): TourStep[] {
  return TOUR_STEPS.filter((step) => canOpen(step.path, hasPermission));
}

/** Le parcours de découverte de chaque rôle (EXT-125) : 4 à 5 étapes, l'essentiel de son métier. */
const ROLE_TOURS: Record<DashboardRole, string[]> = {
  TRADER: ["dashboard", "markets", "trade", "portfolios", "academy"],
  INSTRUCTOR: ["dashboard", "academy", "learners", "learning-content", "arena"],
  ANALYST: ["dashboard", "markets", "stress-testing", "actuarial", "my-analyses"],
  ADMIN: ["dashboard", "admin-users", "supervision", "audit-log"],
};

/** Le parcours de découverte du rôle, sans les écrans qu'il n'ouvre pas. */
export function roleStepsFor(
  role: DashboardRole,
  hasPermission: (permission: string) => boolean,
): TourStep[] {
  return ROLE_TOURS[role]
    .map((id) => TOUR_STEPS.find((step) => step.id === id))
    .filter((step): step is TourStep => step !== undefined && canOpen(step.path, hasPermission));
}
