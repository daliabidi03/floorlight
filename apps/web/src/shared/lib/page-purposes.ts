import { matchPath } from "react-router";

/**
 * « À quoi sert cette page », en haut de chaque page (EXT-62) : une phrase courte qui dit le but
 * de la page et ce qu'on peut y faire. Une seule source, lue par `PageHeader` et par les pages qui
 * ont leur propre en-tête ; un test vérifie que chaque route en a une.
 */
export const PAGE_PURPOSES: Record<string, string> = {
  // Pages publiques
  "/": "Découvrir Floorlight et entrer dans la salle de marché.",
  "/discover": "Comprendre ce que fait une salle de marché, avant de créer un compte.",
  "/discover/trading-floor": "Visiter la salle de marché poste par poste.",
  "/learn": "Voir les parcours de formation et ce qu'ils apprennent.",
  "/about": "Savoir qui a fait Floorlight, pourquoi et avec quels outils.",
  "/sources": "Savoir d'où vient chaque chiffre, et s'il est réel, calculé ou simulé.",
  "/design": "Voir les couleurs, les textes et les composants de l'interface.",
  "/login": "Se connecter à son compte.",
  "/register": "Créer un compte gratuit, avec de l'argent virtuel.",
  "/forgot-password": "Recevoir un lien pour choisir un nouveau mot de passe.",
  "/reset-password": "Choisir un nouveau mot de passe.",
  "/verify-email": "Confirmer son adresse e-mail pour activer le compte.",
  "/accept-invitation": "Activer le compte créé pour vous par un administrateur.",
  "/auth/social": "Terminer la connexion commencée chez un fournisseur.",
  "/link-account": "Confirmer le lien entre votre compte et un fournisseur.",
  "/confirm-email-change": "Confirmer votre nouvelle adresse e-mail.",
  // Marchés et argent virtuel
  "/dashboard": "Voir d'un coup d'œil votre argent, vos risques et les marchés.",
  "/markets": "Trouver un instrument, suivre son cours et ouvrir sa fiche.",
  "/markets/:symbol":
    "Tout savoir d'un instrument avant de le trader : cours, graphique, chiffres.",
  "/markets/places": "Voir les places de cotation, leurs horaires et leurs indices.",
  "/markets/places/:mic": "Voir les horaires, les jours fermés et l'indice d'une place.",
  "/trade": "Passer un ordre, après un contrôle du risque.",
  "/portfolios": "Suivre vos portefeuilles : positions, gains et risques.",
  "/portfolios/:portfolioId": "Suivre un portefeuille : valeur, positions et mouvements.",
  "/transactions": "Retrouver chaque exécution, la filtrer et l'exporter.",
  "/notifications": "Relire toutes vos notifications et les filtrer.",
  "/profile": "Régler votre compte : devise, fuseau, sécurité, notifications.",
  // Laboratoire
  "/strategies": "Tester une stratégie sur le passé et la comparer à d'autres.",
  "/ai-agent": "Entraîner un agent qui trade seul, et lire ses décisions.",
  "/my-analyses": "Retrouver vos calculs : backtests, stress tests, analyses.",
  // Apprendre
  "/academy": "Apprendre la finance de marché, leçon par leçon.",
  "/academy/lessons/:slug": "Lire une leçon, puis faire son quiz et son exercice.",
  "/academy/evaluations/:level": "Vérifier vos acquis sur tout un parcours.",
  "/academy/progress": "Voir vos leçons validées, vos scores et vos compétences.",
  "/academy/scenarios": "Jouer une crise de marché et voir comment vous réagissez.",
  "/academy/scenarios/runs/:runId": "Jouer une crise séance par séance, puis lire le débriefing.",
  "/academy/advanced-strategies": "Comprendre les options et la couverture, avec des graphiques.",
  "/academy/learners": "Suivre la progression de vos élèves.",
  "/academy/learners/:userId": "Suivre la progression d'un élève.",
  "/game-room": "S'entraîner sur des niveaux de marché, en temps accéléré.",
  "/game-room/runs/:gameRunId": "Jouer un niveau, avec ses outils, jusqu'au rapport final.",
  "/arena": "Participer à des concours et comparer vos résultats.",
  "/arena/competitions/:competitionId": "Lire les règles d'un concours et suivre le classement.",
  // Risk Lab
  "/stress-testing": "Mesurer comment une banque résiste à une crise.",
  "/actuarial": "Tarifer une assurance et provisionner ses sinistres.",
  // Administration
  "/admin/users": "Gérer les comptes, les rôles et les permissions.",
  "/admin/market-data": "Gérer les instruments, les sources et les flux d'actualités.",
  "/admin/learning-content": "Gérer les parcours, les leçons et les quiz.",
  "/admin/learning-content/new-lesson": "Écrire une nouvelle leçon, en brouillon.",
  "/admin/learning-content/lessons/:slug": "Modifier une leçon, puis la publier ou l'archiver.",
  "/admin/ai-data": "Voir les données d'entraînement de l'IA : source, licence, version.",
  "/admin/ai-models": "Comparer, activer et réentraîner les modèles d'IA.",
  "/admin/market-scenarios": "Créer et régler les scénarios de crise de marché.",
  "/admin/stress-scenarios": "Créer les scénarios de stress bancaire et régler les seuils.",
  "/admin/simulation-settings": "Choisir le mode des prix et régler la simulation.",
  "/admin/players": "Suivre les joueurs de la Salle des jeux.",
  "/admin/announcements": "Envoyer une annonce à tous ou à un rôle.",
  "/admin/results": "Consulter les résultats de toutes les simulations.",
  "/admin/statistics": "Voir l'usage de la plateforme : comptes, ordres, modules.",
  "/admin/supervision": "Vérifier que chaque service et chaque source répondent.",
  "/admin/audit-log": "Relire les opérations importantes et vérifier qu'aucune n'a été modifiée.",
};

/** Les adresses fixes d'abord, puis celles qui ont le moins de paramètres : « /markets/places »
 * passe avant « /markets/:symbol ». */
const PATTERNS = Object.keys(PAGE_PURPOSES).sort(
  (first, second) => parameterCount(first) - parameterCount(second),
);

function parameterCount(pattern: string): number {
  return pattern.split("/").filter((part) => part.startsWith(":")).length;
}

/** L'objectif de la page à cette adresse ; null pour une adresse inconnue (page introuvable). */
export function purposeOf(pathname: string): string | null {
  const pattern = PATTERNS.find((candidate) => matchPath(candidate, pathname) !== null);
  return pattern === undefined ? null : (PAGE_PURPOSES[pattern] ?? null);
}
