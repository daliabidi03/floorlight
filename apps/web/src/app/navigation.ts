import { matchPath } from "react-router";

import { type Access, canAccess } from "./access";
import {
  Activity,
  ArrowLeftRight,
  Bell,
  Blocks,
  BookOpen,
  Bot,
  BrainCircuit,
  ChartCandlestick,
  ChartColumn,
  Compass,
  ClipboardCheck,
  Database,
  FileChartColumn,
  Workflow,
  FolderSearch,
  Gamepad2,
  Gauge,
  Globe,
  GraduationCap,
  History,
  Joystick,
  Landmark,
  LayoutDashboard,
  LogIn,
  type LucideIcon,
  Megaphone,
  MessageCircleQuestion,
  Newspaper,
  School,
  ScrollText,
  SlidersHorizontal,
  Trophy,
  Umbrella,
  UserCog,
  UserPlus,
  UserRound,
  Wallet,
  Waves,
} from "lucide-react";

/**
 * Carte des écrans (docs/02-design-et-ux.md §5) : chaque écran, ses exigences et la phase qui le
 * construit (PROMPTS.md). Tant qu'un écran n'est pas construit, sa route affiche ces informations.
 */
export interface Screen {
  path: string;
  /** Libellé court dans la barre latérale. */
  label: string;
  /** Titre de la page ; pour un dashboard, c'est la question à laquelle il répond (docs/02 §6). */
  title: string;
  description: string;
  requirements: string[];
  phase: number;
  icon: LucideIcon;
  /**
   * Ce qui ouvre l'écran (ADR-005 §4, ADR-086) : une permission, ou l'une de plusieurs ; absent :
   * tout utilisateur connecté. L'interface masque l'écran sans elle, le serveur refuse ses appels
   * (SEC-02). C'est la seule liste des accès : barre latérale, barre du bas, routeur et tableau de
   * bord la lisent (EXT-121).
   */
  permission?: Access;
}

export interface NavigationGroup {
  label: string;
  screens: Screen[];
}

/** « Mes analyses » : qui lance au moins une sorte d'analyse (EXT-122, ADR-086). */
const ANALYSIS_ACCESS: Access = ["strategy:run", "ai:use", "stress_test:run", "actuarial:use"];

/** La structuration : l'analyste construit, les autres lisent ce qui est publié (ADR-090). */
const STRUCTURING_ACCESS: Access = ["structuring:manage", "structuring:read"];

/** L'Arène : qui concourt, et le formateur qui gère les concours sans concourir (ADR-086). */
const ARENA_ACCESS: Access = ["arena:compete", "competition:manage"];

/** Scénarios et seuils : l'analyste les lit, l'administration les écrit (ADR-086). */
const STRESS_SCENARIOS_ACCESS: Access = ["stress_test:run", "stress_scenario:manage"];

export const NAVIGATION: NavigationGroup[] = [
  {
    label: "Salle de marché",
    screens: [
      {
        path: "/dashboard",
        label: "Tableau de bord",
        title: "Tableau de bord",
        description: "Vue d'ensemble personnalisable : valeur, performance et risque, en widgets.",
        requirements: ["UI-02", "UI-03", "UI-05", "UI-08"],
        phase: 4,
        icon: LayoutDashboard,
      },
      {
        path: "/markets",
        label: "Marchés",
        title: "Les marchés",
        description: "Instruments par classe d'actif, cotations en direct, recherche avec Ctrl+K.",
        requirements: ["UI-06", "OBJ-02"],
        phase: 3,
        icon: ChartCandlestick,
        permission: "market:read",
      },
      {
        path: "/trade",
        label: "Trader",
        title: "Passer un ordre",
        description: "Ticket d'ordre et feu de risque avant chaque transaction.",
        requirements: ["TRD-01", "TRD-02", "RSK-01"],
        phase: 4,
        icon: ArrowLeftRight,
        permission: "order:place",
      },
    ],
  },
  {
    label: "Mon capital",
    screens: [
      {
        path: "/portfolios",
        label: "Portefeuilles",
        title: "Mes portefeuilles",
        description: "Positions ouvertes et fermées, performance, risque, recommandations.",
        requirements: ["UI-03", "UI-04", "UI-05", "RSK-02", "RSK-03", "RSK-04", "IA-PRD-02"],
        phase: 4,
        icon: Wallet,
        permission: "portfolio:manage",
      },
      {
        path: "/transactions",
        label: "Historique",
        title: "Historique des transactions",
        description: "Toutes les transactions, filtrables, triables et exportables en CSV.",
        requirements: ["TRD-05"],
        phase: 4,
        icon: History,
        permission: "portfolio:manage",
      },
    ],
  },
  {
    label: "Analyse et IA",
    screens: [
      {
        path: "/strategies",
        label: "Stratégies",
        title: "Stratégies et backtesting",
        description:
          "Bibliothèque de stratégies, constructeur sans code, comparaison des performances.",
        requirements: ["ANA-03", "ANA-04", "ANA-05"],
        phase: 5,
        icon: Workflow,
        permission: "strategy:run",
      },
      {
        path: "/ai-agent",
        label: "Agent IA",
        title: "Agent de trading IA",
        description: "Configuration de l'agent, journal de ses décisions et explications.",
        requirements: ["IA-AGT-01", "IA-AGT-02", "IA-AGT-03", "IA-AGT-04"],
        phase: 7,
        icon: Bot,
        permission: "ai:use",
      },
      {
        path: "/my-analyses",
        label: "Mes analyses",
        title: "Mes analyses",
        description:
          "Backtests, prédictions, décisions de l'agent, stress tests et études actuarielles.",
        requirements: ["UI-09"],
        phase: 5,
        icon: FolderSearch,
        permission: ANALYSIS_ACCESS,
      },
      {
        path: "/structuring",
        label: "Structuration",
        title: "Structuration financière",
        description:
          "Portefeuilles modèles, politiques de diversification et produits structurés simples.",
        requirements: ["EXT-145", "EXT-146"],
        phase: 8,
        icon: Blocks,
        permission: STRUCTURING_ACCESS,
      },
    ],
  },
  {
    label: "Formation",
    screens: [
      {
        path: "/academy",
        label: "Académie",
        title: "Académie Floorlight",
        description: "Parcours, leçons, exercices, quiz, scénarios de marché, stratégies avancées.",
        requirements: [
          "FOR-00",
          "FOR-01",
          "FOR-02",
          "FOR-03",
          "FOR-04",
          "FOR-05",
          "FOR-07",
          "FOR-08",
        ],
        phase: 6,
        icon: GraduationCap,
        permission: "academy:learn",
      },
      {
        path: "/game-room",
        label: "Salle des jeux",
        title: "Salle des jeux",
        description:
          "Vingt niveaux de crises réelles et de mondes inventés : finir en gain sans dépasser la perte annoncée.",
        requirements: ["EXT-37", "EXT-38", "EXT-39", "EXT-40", "EXT-41"],
        phase: 13,
        icon: Gamepad2,
        permission: "game_room:play",
      },
      {
        path: "/arena",
        label: "Arène",
        title: "Arène des traders",
        description: "Concours, défis, classements ajustés au risque et badges.",
        requirements: ["FOR-06"],
        phase: 6,
        icon: Trophy,
        permission: ARENA_ACCESS,
      },
      {
        path: "/academy/learners",
        label: "Suivi des apprenants",
        title: "Suivi des apprenants",
        description: "Ce que chaque apprenant a lu et réussi, et sa progression (formateur).",
        requirements: ["ADM-03", "FOR-07"],
        phase: 6,
        icon: School,
        permission: "learner_progress:read",
      },
    ],
  },
  {
    label: "Risques",
    screens: [
      {
        path: "/stress-testing",
        label: "Stress testing",
        title: "Stress testing bancaire",
        description:
          "Banques conventionnelles et islamiques, scénarios, modèles, résultats, questions XAI.",
        requirements: ["ST-00", "ST-SCN-01", "ST-BNK-01", "ST-MDL-01", "ST-RES-01", "XAI-ST-01"],
        phase: 8,
        icon: Landmark,
        permission: "stress_test:run",
      },
      {
        // Lecture seule pour tous (EXT-138, ADR-089) : ni réglages ni lancement
        path: "/stress-testing/published",
        label: "Stress tests publiés",
        title: "Stress tests publiés",
        description: "Les stress tests publiés par les analystes, en lecture seule.",
        requirements: ["EXT-138"],
        phase: 8,
        icon: Newspaper,
        permission: "stress_results:read",
      },
      {
        // Dans la section Stress testing, à côté des tests qu'il règle (EXT-71)
        path: "/stress-testing/scenarios-and-thresholds",
        label: "Scénarios et seuils",
        title: "Scénarios et seuils",
        description: "Scénarios publiés pour tous et seuils des zones verte, orange, rouge.",
        requirements: ["ADM-05", "EXT-71"],
        phase: 8,
        icon: Gauge,
        permission: STRESS_SCENARIOS_ACCESS,
      },
      {
        path: "/actuarial",
        label: "Actuariat",
        title: "Actuariat de l'assurance",
        description: "Tarification, marges, sinistralité et provisionnement des sinistres.",
        requirements: ["ACT-00", "ACT-01", "ACT-02", "ACT-03", "ACT-04"],
        phase: 9,
        icon: Umbrella,
        permission: "actuarial:use",
      },
    ],
  },
  {
    label: "Administration",
    screens: [
      {
        path: "/admin/users",
        label: "Utilisateurs et rôles",
        title: "Utilisateurs et rôles",
        description: "Comptes collaborateurs et clients, rôles et permissions.",
        requirements: ["ADM-01", "SEC-02", "CTX-01"],
        phase: 2,
        icon: UserCog,
        permission: "user:read",
      },
      {
        path: "/admin/market-data",
        label: "Données de marché",
        title: "Données de marché",
        description: "Instruments, sources de données, flux d'actualités.",
        requirements: ["ADM-02"],
        phase: 3,
        icon: Database,
        permission: "market_data:manage",
      },
      {
        path: "/admin/learning-content",
        label: "Contenus pédagogiques",
        title: "Contenus pédagogiques",
        description: "Parcours, leçons, quiz et exercices.",
        requirements: ["ADM-03"],
        phase: 6,
        icon: BookOpen,
        permission: "learning_content:manage",
      },
      {
        path: "/admin/ai-data",
        label: "Données IA",
        title: "Données IA",
        description: "Jeux de données d'entraînement : source, licence, version.",
        requirements: ["ADM-04"],
        phase: 7,
        icon: FileChartColumn,
        permission: "ai_data:manage",
      },
      {
        path: "/admin/ai-models",
        label: "Modèles IA",
        title: "Modèles IA",
        description: "Versions, métriques, activation et ré-entraînement des modèles.",
        requirements: ["ADM-07"],
        phase: 7,
        icon: BrainCircuit,
        permission: "ai_model:manage",
      },
      {
        path: "/admin/market-scenarios",
        label: "Scénarios de marché",
        title: "Scénarios de marché",
        description: "Krach, hausse des taux, bulle, flash crash, crise de liquidité.",
        requirements: ["ADM-10"],
        phase: 6,
        icon: Waves,
        permission: "market_scenario:manage",
      },
      {
        path: "/admin/simulation-settings",
        label: "Paramètres de simulation",
        title: "Paramètres de simulation",
        description: "Mode du moteur de marché, volatilités, dérives, sauts, vitesse du rejeu.",
        requirements: ["ADM-06"],
        phase: 3,
        icon: SlidersHorizontal,
        permission: "simulation_settings:manage",
      },
      {
        path: "/admin/players",
        label: "Suivi des joueurs",
        title: "Suivi des joueurs",
        description:
          "Leçons lues, niveaux joués, score et temps passé de chaque joueur ; réglages des niveaux de la Salle des jeux.",
        requirements: ["EXT-48", "EXT-49"],
        phase: 14,
        icon: Joystick,
        permission: "game_room:manage",
      },
      {
        path: "/admin/announcements",
        label: "Annonces",
        title: "Annonces de la plateforme",
        description: "Une annonce à tous les comptes ou à un rôle ; l'historique des envois.",
        requirements: ["EXT-55"],
        phase: 14,
        icon: Megaphone,
        permission: "announcements:send",
      },
      {
        path: "/admin/results",
        label: "Résultats",
        title: "Résultats des simulations",
        description: "Résultats de toutes les simulations et analyses de la plateforme.",
        requirements: ["ADM-08"],
        phase: 10,
        icon: ClipboardCheck,
        permission: "results:read",
      },
      {
        path: "/admin/statistics",
        label: "Statistiques",
        title: "Statistiques d'usage",
        description: "Utilisateurs actifs, ordres, concours, usage des modules.",
        requirements: ["ADM-09", "ADM-11"],
        phase: 10,
        icon: ChartColumn,
        permission: "statistics:read",
      },
      {
        path: "/admin/supervision",
        label: "Supervision",
        title: "Supervision des services",
        description: "État de chaque service et de sa base de données, vérifié via le gateway.",
        requirements: ["ADM-12", "NFR-05"],
        phase: 1,
        icon: Activity,
        permission: "supervision:read",
      },
      {
        path: "/admin/audit-log",
        label: "Journal d'audit",
        title: "Journal d'audit",
        description: "Opérations importantes, chaînées par hash, avec vérification d'intégrité.",
        requirements: ["SEC-07", "EXT-07"],
        phase: 2,
        icon: ScrollText,
        permission: "audit:read",
      },
    ],
  },
];

/** Écrans accessibles par lien mais absents de la barre latérale. */
export const OTHER_SCREENS: Screen[] = [
  {
    // Ouvert depuis Mes analyses, la fin d'un lancement ou une notification (EXT-176)
    path: "/stress-testing/results/:runId",
    label: "Résultats du stress test",
    title: "Résultats du stress test",
    description: "Un stress test enregistré : verdict, indicateurs, trajectoires et banques.",
    requirements: ["ST-RES-01", "EXT-176"],
    phase: 8,
    icon: Landmark,
    permission: "stress_test:run",
  },
  {
    path: "/portfolios/:portfolioId",
    label: "Portefeuille",
    title: "Mon portefeuille",
    description: "Valeur, liquidités, gain depuis le début et journal des mouvements.",
    requirements: ["UI-03", "TRD-04"],
    phase: 4,
    icon: Wallet,
    permission: "portfolio:manage",
  },
  {
    path: "/markets/places",
    label: "Places du monde",
    title: "Places boursières du monde",
    description: "Codes MIC, fuseaux, horaires, indices principaux et sites officiels.",
    requirements: ["EXT-24", "EXT-25"],
    phase: 13,
    icon: Globe,
    permission: "market:read",
  },
  {
    path: "/markets/places/:mic",
    label: "Fiche d'une place",
    title: "Fiche d'une place",
    description: "Horaires, jours fermés, indice principal, composants et site officiel.",
    requirements: ["EXT-24", "EXT-25"],
    phase: 13,
    icon: Globe,
    permission: "market:read",
  },
  {
    path: "/markets/:symbol",
    label: "Fiche actif",
    title: "Fiche actif",
    description:
      "Graphique, analyse technique et fondamentale, actualités, sentiment, prédiction IA.",
    requirements: ["UI-07", "ANA-01", "ANA-02", "IA-PRD-01", "IA-SNT-01"],
    phase: 3,
    icon: ChartCandlestick,
    permission: "market:read",
  },
  {
    path: "/academy/lessons/:slug",
    label: "Leçon",
    title: "Leçon",
    description:
      "Une leçon courte, son schéma interactif et le lien pour essayer dans le simulateur.",
    requirements: ["FOR-01", "FOR-02", "CTX-03"],
    phase: 6,
    icon: GraduationCap,
    permission: "academy:learn",
  },
  {
    path: "/academy/evaluations/:level",
    label: "Évaluation finale",
    title: "Évaluation finale",
    description: "10 questions tirées au sort sur tout un parcours, corrigées et expliquées.",
    requirements: ["FOR-08"],
    phase: 6,
    icon: GraduationCap,
    permission: "academy:learn",
  },
  {
    path: "/academy/progress",
    label: "Ma progression",
    title: "Ma progression",
    description: "Leçons validées, scores aux quiz, compétences acquises, activité.",
    requirements: ["FOR-07"],
    phase: 6,
    icon: GraduationCap,
    permission: "academy:learn",
  },
  {
    path: "/game-room/placement",
    label: "Test de niveau",
    title: "Test de niveau",
    description: "Seize questions pour commencer la Salle des jeux au bon niveau.",
    requirements: ["EXT-249"],
    phase: 13,
    icon: Compass,
    permission: "game_room:play",
  },
  {
    path: "/game-room/runs/:gameRunId",
    label: "Partie de niveau",
    title: "Partie de niveau",
    description:
      "Une partie de la Salle des jeux : séance par séance, puis le rapport de fin de niveau.",
    requirements: ["EXT-39", "EXT-40", "EXT-41"],
    phase: 13,
    icon: Gamepad2,
    permission: "game_room:play",
  },
  {
    path: "/academy/scenarios",
    label: "Scénarios de marché",
    title: "Scénarios de marché",
    description: "Krach, hausse des taux, bulle, flash crash, crise de liquidité : à jouer.",
    requirements: ["FOR-05"],
    phase: 6,
    icon: GraduationCap,
    permission: "academy:learn",
  },
  {
    path: "/academy/scenarios/runs/:runId",
    label: "Partie de scénario",
    title: "Partie de scénario",
    description: "Une partie : séance par séance, puis le débriefing.",
    requirements: ["FOR-05"],
    phase: 6,
    icon: GraduationCap,
    permission: "academy:learn",
  },
  {
    path: "/academy/advanced-strategies",
    label: "Stratégies avancées",
    title: "Stratégies avancées",
    description: "Options au prix de Black-Scholes, diagrammes de gain et de perte, couverture.",
    requirements: ["FOR-04"],
    phase: 6,
    icon: GraduationCap,
    permission: "academy:learn",
  },
  {
    path: "/academy/learners/:userId",
    label: "Progression d'un élève",
    title: "Progression d'un élève",
    description: "Parcours, scores aux quiz, compétences acquises et activité d'un élève suivi.",
    requirements: ["FOR-07"],
    phase: 6,
    icon: School,
    permission: "learner_progress:read",
  },
  {
    path: "/admin/role-preview",
    label: "Aperçu par rôle",
    title: "Aperçu par rôle",
    description:
      "Le menu et le tableau de bord de chaque rôle, en lecture seule ; chaque ouverture est inscrite au journal d'audit.",
    requirements: ["EXT-127"],
    phase: 6,
    icon: UserCog,
    permission: "user:read",
  },
  {
    path: "/admin/learning-content/new-lesson",
    label: "Nouvelle leçon",
    title: "Nouvelle leçon",
    description: "Écrire une leçon, en brouillon.",
    requirements: ["ADM-03"],
    phase: 6,
    icon: BookOpen,
    permission: "learning_content:manage",
  },
  {
    path: "/admin/learning-content/lessons/:slug",
    label: "Leçon (édition)",
    title: "Leçon",
    description: "Le contenu d'une leçon, son quiz et ses exercices ; la publier ou l'archiver.",
    requirements: ["ADM-03"],
    phase: 6,
    icon: BookOpen,
    permission: "learning_content:manage",
  },
  {
    path: "/arena/competitions/:competitionId",
    label: "Concours",
    title: "Concours",
    description: "Règles, dates, ma participation et classement ajusté au risque.",
    requirements: ["FOR-06"],
    phase: 6,
    icon: Trophy,
    permission: ARENA_ACCESS,
  },
  {
    path: "/notifications",
    label: "Notifications",
    title: "Toutes les notifications",
    description: "Ordres, alertes, calculs, concours, sécurité et annonces ; filtres par type.",
    requirements: ["EXT-53", "EXT-54"],
    phase: 14,
    icon: Bell,
  },
  {
    // Dali en plein écran (EXT-151) : ouvert depuis son panneau, pour tout compte connecté
    path: "/dali",
    label: "Dali",
    // Le titre de la page (EXT-151) ; le menu garde le nom court
    title: "Assistant Dali",
    description:
      "Poser ses questions au site sur toute la largeur, et voir ce que Dali sait faire.",
    requirements: ["EXT-151"],
    phase: 14,
    icon: MessageCircleQuestion,
  },
  {
    path: "/profile",
    label: "Profil",
    title: "Mon profil",
    description:
      "Photo, résultats, mot de passe, double authentification, sessions, devise et données.",
    requirements: ["EXT-08", "EXT-102", "NFR-04", "SEC-01", "SEC-05"],
    phase: 2,
    icon: UserRound,
  },
];

/** Écrans de l'application connectée (dans le cadre avec barre latérale). */
export const ALL_SCREENS: Screen[] = [
  ...NAVIGATION.flatMap((group) => group.screens),
  ...OTHER_SCREENS,
];

/** Écrans publics d'authentification (SEC-01) : présentés dans le cadre des pages publiques. */
export const AUTHENTICATION_SCREENS: Screen[] = [
  {
    path: "/login",
    label: "Connexion",
    title: "Se connecter",
    description: "Connexion sécurisée, avec double authentification (2FA) optionnelle.",
    requirements: ["SEC-01"],
    phase: 2,
    icon: LogIn,
  },
  {
    path: "/register",
    label: "Inscription",
    title: "Créer un compte",
    description: "Inscription avec vérification de l'adresse e-mail.",
    requirements: ["SEC-01", "CTX-01"],
    phase: 2,
    icon: UserPlus,
  },
];

/** Les quatre écrans de la barre du bas d'un téléphone, dans cet ordre, s'ils sont permis. */
const PRIMARY_PATHS = ["/dashboard", "/markets", "/trade", "/portfolios"];
const PRIMARY_COUNT = PRIMARY_PATHS.length;
/** Libellés courts de la barre du bas : 76 px par rubrique sur un écran de 390 px. */
const SHORT_LABELS: Record<string, string> = {
  "/dashboard": "Tableau",
};

/**
 * Les écrans sous le pouce sur un téléphone : les plus utilisés que l'utilisateur a le droit de
 * voir, complétés par ses premiers écrans (un rôle sans portefeuille garde quatre destinations).
 */
export function primaryDestinations(
  groups: NavigationGroup[],
): (Screen & { shortLabel?: string })[] {
  const screens = groups.flatMap((group) => group.screens);
  const preferred = PRIMARY_PATHS.flatMap((path) => {
    const screen = screens.find((candidate) => candidate.path === path);
    return screen === undefined ? [] : [screen];
  });
  const others = screens.filter((screen) => !preferred.includes(screen));
  return [...preferred, ...others].slice(0, PRIMARY_COUNT).map((screen) => {
    const shortLabel = SHORT_LABELS[screen.path];
    return shortLabel === undefined ? screen : { ...screen, shortLabel };
  });
}

/** Écrans visibles pour un utilisateur, selon ses permissions ; les groupes vides disparaissent. */
export function visibleNavigation(
  hasPermission: (permission: string) => boolean,
): NavigationGroup[] {
  return NAVIGATION.map((group) => ({
    ...group,
    screens: group.screens.filter((screen) => canAccess(screen.permission, hasPermission)),
  })).filter((group) => group.screens.length > 0);
}

/**
 * Vrai si l'écran de cette adresse est ouvert à la personne (EXT-121) : les liens d'un écran vers
 * un autre (actions rapides du tableau de bord, boutons de l'Académie) suivent la même règle que
 * le menu et le routeur. Une adresse qui n'est pas un écran (page publique) est ouverte.
 */
export function canOpen(path: string, hasPermission: (permission: string) => boolean): boolean {
  const pathname = path.split(/[?#]/)[0] ?? path;
  const screen = ALL_SCREENS.find((candidate) => matchPath(candidate.path, pathname) !== null);
  return screen === undefined || canAccess(screen.permission, hasPermission);
}

/**
 * L'icône d'un écran (EXT-133) : la même dans la barre latérale, le dock d'un téléphone, les tuiles
 * et les notifications. Lucide (licence ISC), un seul style au trait.
 */
export function screenIcon(path: string): LucideIcon | undefined {
  return [...ALL_SCREENS, ...AUTHENTICATION_SCREENS].find((screen) => screen.path === path)?.icon;
}
