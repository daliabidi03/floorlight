import {
  Activity,
  Bell,
  ArrowLeftRight,
  BookOpen,
  Bot,
  BrainCircuit,
  Calculator,
  ChartCandlestick,
  ChartColumn,
  Database,
  FileBarChart,
  FlaskConical,
  FolderSearch,
  Gamepad2,
  GraduationCap,
  History,
  Landmark,
  LayoutDashboard,
  LogIn,
  type LucideIcon,
  Megaphone,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  Waves,
  Globe,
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
   * Permission fine qui donne accès à l'écran (ADR-005 §4) ; absente : tout utilisateur connecté.
   * L'interface masque l'écran sans elle, le serveur refuse ses appels (SEC-02).
   */
  permission?: string;
}

export interface NavigationGroup {
  label: string;
  screens: Screen[];
}

export const NAVIGATION: NavigationGroup[] = [
  {
    label: "Marchés",
    screens: [
      {
        path: "/dashboard",
        label: "Tableau de bord",
        title: "Comment va mon portefeuille ?",
        description: "Vue d'ensemble personnalisable : valeur, performance et risque, en widgets.",
        requirements: ["UI-02", "UI-03", "UI-05", "UI-08"],
        phase: 4,
        icon: LayoutDashboard,
      },
      {
        path: "/markets",
        label: "Marchés",
        title: "Marchés",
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
    label: "Mon argent virtuel",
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
    label: "Laboratoire",
    screens: [
      {
        path: "/strategies",
        label: "Stratégies",
        title: "Stratégies et backtesting",
        description:
          "Bibliothèque de stratégies, constructeur sans code, comparaison des performances.",
        requirements: ["ANA-03", "ANA-04", "ANA-05"],
        phase: 5,
        icon: FlaskConical,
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
      },
    ],
  },
  {
    label: "Apprendre",
    screens: [
      {
        path: "/academy",
        label: "Académie",
        title: "Académie",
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
        permission: "academy:learn",
      },
      {
        path: "/arena",
        label: "Arène",
        title: "Arène",
        description: "Concours, défis, classements ajustés au risque et badges.",
        requirements: ["FOR-06"],
        phase: 6,
        icon: Trophy,
        permission: "arena:compete",
      },
      {
        path: "/academy/learners",
        label: "Suivi des apprenants",
        title: "Où en sont mes élèves ?",
        description: "Ce que chaque élève a lu et réussi, et sa progression (formateur).",
        requirements: ["ADM-03", "FOR-07"],
        phase: 6,
        icon: Users,
        permission: "learner_progress:read",
      },
    ],
  },
  {
    label: "Risk Lab",
    screens: [
      {
        path: "/stress-testing",
        label: "Stress testing",
        title: "Cette banque résiste-t-elle au scénario ?",
        description:
          "Banques conventionnelles et islamiques, scénarios, modèles, résultats, questions XAI.",
        requirements: ["ST-00", "ST-SCN-01", "ST-BNK-01", "ST-MDL-01", "ST-RES-01", "XAI-ST-01"],
        phase: 8,
        icon: Landmark,
        permission: "stress_test:run",
      },
      {
        // Dans la section Stress testing, à côté des tests qu'il règle (EXT-71)
        path: "/stress-testing/scenarios-and-thresholds",
        label: "Scénarios et seuils",
        title: "Scénarios de stress et seuils",
        description: "Scénarios publiés pour tous et seuils des zones verte, orange, rouge.",
        requirements: ["ADM-05", "EXT-71"],
        phase: 8,
        icon: ShieldCheck,
        permission: "stress_scenario:manage",
      },
      {
        path: "/actuarial",
        label: "Actuariat",
        title: "Ce produit d'assurance est-il bien tarifé ?",
        description: "Tarification, marges, sinistralité et provisionnement des sinistres.",
        requirements: ["ACT-00", "ACT-01", "ACT-02", "ACT-03", "ACT-04"],
        phase: 9,
        icon: Calculator,
        permission: "actuarial:use",
      },
    ],
  },
  {
    label: "Administration",
    screens: [
      {
        path: "/admin/users",
        label: "Utilisateurs & rôles",
        title: "Utilisateurs et rôles",
        description: "Comptes collaborateurs et clients, rôles et permissions.",
        requirements: ["ADM-01", "SEC-02", "CTX-01"],
        phase: 2,
        icon: Users,
        permission: "user:read",
      },
      {
        path: "/admin/market-data",
        label: "Données de marché",
        title: "Données de marché et actualités",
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
        title: "Données des modèles d'IA",
        description: "Jeux de données d'entraînement : source, licence, version.",
        requirements: ["ADM-04"],
        phase: 7,
        icon: FileBarChart,
        permission: "ai_data:manage",
      },
      {
        path: "/admin/ai-models",
        label: "Modèles IA",
        title: "Modèles d'IA",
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
        title: "Quelles données font bouger les marchés ?",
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
        icon: Gamepad2,
        permission: "game_room:manage",
      },
      {
        path: "/admin/announcements",
        label: "Annonces",
        title: "Annonces",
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
        icon: FolderSearch,
        permission: "results:read",
      },
      {
        path: "/admin/statistics",
        label: "Statistiques",
        title: "Comment la plateforme est-elle utilisée ?",
        description: "Utilisateurs actifs, ordres, concours, usage des modules.",
        requirements: ["ADM-09", "ADM-11"],
        phase: 10,
        icon: ChartColumn,
        permission: "statistics:read",
      },
      {
        path: "/admin/supervision",
        label: "Supervision",
        title: "Les services répondent-ils ?",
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
    title: "Toutes les places boursières du monde",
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
    path: "/game-room/runs/:gameRunId",
    label: "Partie de niveau",
    title: "Partie de niveau",
    description:
      "Une partie de la Salle des jeux : séance par séance, puis le rapport de fin de niveau.",
    requirements: ["EXT-39", "EXT-40", "EXT-41"],
    phase: 13,
    icon: Gamepad2,
    permission: "academy:learn",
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
    icon: Users,
    permission: "learner_progress:read",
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
    permission: "arena:compete",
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
    path: "/profile",
    label: "Profil",
    title: "Mon profil",
    description: "Devise de référence, fuseau horaire, 2FA, export et suppression.",
    requirements: ["EXT-08", "NFR-04", "SEC-01", "SEC-05"],
    phase: 2,
    icon: Users,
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
    title: "Connexion",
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
    screens: group.screens.filter(
      (screen) => screen.permission === undefined || hasPermission(screen.permission),
    ),
  })).filter((group) => group.screens.length > 0);
}
