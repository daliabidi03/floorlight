/**
 * L'inventaire de l'audit d'accessibilité (NFR-02) : une adresse pour chaque route de l'application,
 * et plusieurs là où l'écran change selon la classe d'actifs. `src/test/audited-screens.test.ts`
 * refuse une route absente d'ici : un nouvel écran ne peut pas échapper à l'audit.
 */
export interface AuditedScreen {
  name: string;
  path: string;
  /** Pages publiques : polices préchargées et squelettes à la bonne taille, aucun décalage. */
  isPublic?: boolean;
}

/** Les adresses qui dépendent des données de la plateforme, relevées pendant le parcours. */
export interface ClientPaths {
  portfolioPath: string;
  scenarioRunPath: string;
  gameRunPath: string;
}

export interface AdminPaths {
  learnerPath: string;
  competitionPath: string;
  // Un stress test lancé par le parcours : son espace de résultats (EXT-176)
  stressRunPath: string;
}

export const PUBLIC_SCREENS: AuditedScreen[] = [
  { name: "accueil", path: "/", isPublic: true },
  { name: "découvrir", path: "/discover", isPublic: true },
  { name: "places du monde", path: "/markets/places", isPublic: true },
  { name: "fiche d'une place", path: "/markets/places/XASX", isPublic: true },
  { name: "salle de marché", path: "/discover/trading-floor", isPublic: true },
  { name: "connexion", path: "/login", isPublic: true },
  { name: "inscription", path: "/register", isPublic: true },
  { name: "mot de passe oublié", path: "/forgot-password", isPublic: true },
  { name: "nouveau mot de passe", path: "/reset-password?token=jeton-inconnu", isPublic: true },
  { name: "adresse à vérifier", path: "/verify-email?token=jeton-inconnu", isPublic: true },
  { name: "invitation", path: "/accept-invitation?token=jeton-inconnu", isPublic: true },
  { name: "retour d'un fournisseur d'identité", path: "/auth/social", isPublic: true },
  { name: "liaison d'un compte", path: "/link-account", isPublic: true },
  { name: "nouvelle adresse e-mail", path: "/confirm-email-change", isPublic: true },
  { name: "design", path: "/design", isPublic: true },
  { name: "à propos", path: "/about", isPublic: true },
  { name: "apprendre", path: "/learn", isPublic: true },
  { name: "leçon d'exemple", path: "/learn/lecon-exemple", isPublic: true },
  { name: "sources", path: "/sources", isPublic: true },
  { name: "page introuvable", path: "/page-inconnue", isPublic: true },
  { name: "marchés (visiteur)", path: "/markets", isPublic: true },
  { name: "fiche d'une action (visiteur)", path: "/markets/KO", isPublic: true },
  { name: "fiche d'une obligation (visiteur)", path: "/markets/UST-2031", isPublic: true },
];

export function clientScreens(paths: ClientPaths): AuditedScreen[] {
  return [
    { name: "tableau de bord", path: "/dashboard" },
    { name: "marchés", path: "/markets" },
    { name: "fiche d'un actif", path: "/markets/KO" },
    { name: "fiche d'une obligation", path: "/markets/UST-2031" },
    { name: "fiche d'une matière première", path: "/markets/GC" },
    { name: "fiche d'une devise", path: "/markets/EURUSD" },
    { name: "trader", path: "/trade?symbol=KO" },
    { name: "portefeuilles", path: "/portfolios" },
    { name: "portefeuille", path: paths.portfolioPath },
    { name: "historique", path: "/transactions" },
    { name: "stratégies", path: "/strategies" },
    { name: "profil", path: "/profile" },
    { name: "toutes les notifications", path: "/notifications" },
    { name: "mes analyses", path: "/my-analyses" },
    { name: "agent de trading", path: "/ai-agent" },
    { name: "académie", path: "/academy" },
    // Une leçon et ses deux sortes de dessins : diagramme de gain et courbes (ADR-023 D4)
    { name: "leçon d'options", path: "/academy/lessons/strategies-d-options" },
    { name: "leçon des moyennes mobiles", path: "/academy/lessons/moyennes-mobiles" },
    { name: "ma progression", path: "/academy/progress" },
    { name: "évaluation finale", path: "/academy/evaluations/debutant" },
    { name: "stratégies avancées", path: "/academy/advanced-strategies" },
    { name: "couverture", path: "/academy/advanced-strategies?onglet=couverture" },
    { name: "trading de paires", path: "/academy/advanced-strategies?onglet=paires" },
    { name: "scénarios de marché", path: "/academy/scenarios" },
    { name: "débriefing d'un scénario", path: paths.scenarioRunPath },
    { name: "salle des jeux", path: "/game-room" },
    { name: "test de niveau", path: "/game-room/placement" },
    { name: "partie de niveau", path: paths.gameRunPath },
    { name: "arène", path: "/arena" },
    { name: "défis et badges", path: "/arena?onglet=defis" },
    { name: "classement de la salle des jeux", path: "/arena?onglet=salle-des-jeux" },
  ];
}

export function adminScreens(paths: AdminPaths): AuditedScreen[] {
  return [
    { name: "utilisateurs", path: "/admin/users" },
    { name: "données de marché", path: "/admin/market-data" },
    { name: "paramètres de simulation", path: "/admin/simulation-settings" },
    // Chaque onglet, dans les deux thèmes (refonte 2, ADR-022 D11)
    { name: "modèles de prix", path: "/admin/simulation-settings?onglet=modeles" },
    { name: "courbes des taux", path: "/admin/simulation-settings?onglet=courbes" },
    { name: "coûts d'exécution", path: "/admin/simulation-settings?onglet=execution" },
    { name: "historique des réglages", path: "/admin/simulation-settings?onglet=historique" },
    { name: "scénarios de marché (administration)", path: "/admin/market-scenarios" },
    { name: "scénarios de stress et seuils", path: "/stress-testing/scenarios-and-thresholds" },
    { name: "résultats", path: "/admin/results" },
    { name: "suivi des joueurs", path: "/admin/players" },
    { name: "annonces", path: "/admin/announcements" },
    { name: "statistiques", path: "/admin/statistics" },
    { name: "statistiques de l'Arène", path: "/admin/statistics?onglet=arene" },
    { name: "contenus pédagogiques", path: "/admin/learning-content" },
    { name: "nouvelle leçon", path: "/admin/learning-content/new-lesson" },
    { name: "modifier une leçon", path: "/admin/learning-content/lessons/moyennes-mobiles" },
    { name: "modèles d'IA", path: "/admin/ai-models" },
    { name: "données des modèles d'IA", path: "/admin/ai-data" },
    { name: "suivi des apprenants", path: "/academy/learners" },
    { name: "aperçu par rôle", path: "/admin/role-preview" },
    { name: "suivi d'un élève", path: paths.learnerPath },
    { name: "classement d'un concours", path: paths.competitionPath },
    { name: "stress testing", path: "/stress-testing" },
    { name: "stress tests publiés", path: "/stress-testing/published" },
    { name: "résultats d'un stress test", path: paths.stressRunPath },
    { name: "structuration", path: "/structuring" },
    { name: "Dali en plein écran", path: "/dali" },
    { name: "actuariat", path: "/actuarial" },
    { name: "supervision", path: "/admin/supervision" },
    { name: "journal d'audit", path: "/admin/audit-log" },
  ];
}
