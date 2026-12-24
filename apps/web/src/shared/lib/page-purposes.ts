import { matchedPattern } from "./route-patterns";

/**
 * « À quoi sert cette page », en haut de chaque page (EXT-62) : une phrase courte qui dit le but
 * de la page et ce qu'on peut y faire. Une seule source, lue par `PageHeader` et par les pages qui
 * ont leur propre en-tête ; un test vérifie que chaque route en a une.
 */
export const PAGE_PURPOSES: Record<string, string> = {
  // Pages publiques
  "/": "Découvrir Floorlight et entrer dans la salle de marché.",
  "/discover": "Voir ce qu'est Floorlight et ce qu'on y fait.",
  "/discover/trading-floor": "Comprendre qui fait quoi dans une vraie salle de marché.",
  "/learn": "Voir les parcours de l'Académie et lire une première leçon.",
  "/learn/lecon-exemple": "Lire une vraie leçon de l'Académie, sans compte.",
  "/about": "Le projet, son auteur, ses encadrants et ses technologies.",
  "/sources": "Savoir d'où vient chaque chiffre, et s'il est réel, calculé ou simulé.",
  "/design": "Voir les couleurs, les textes et les composants de l'interface.",
  "/login": "Retrouver votre portefeuille virtuel et vos ordres.",
  "/register": "Accéder gratuitement à la salle, avec de l'argent virtuel.",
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
  "/trade": "Acheter ou vendre, après un contrôle du risque.",
  "/portfolios": "Suivre vos portefeuilles : positions, gains et risques.",
  "/portfolios/:portfolioId": "Suivre un portefeuille : valeur, positions et mouvements.",
  "/transactions": "Retrouver chaque exécution, la filtrer et l'exporter.",
  "/notifications": "Relire toutes vos notifications et les filtrer.",
  "/dali": "Poser vos questions au site, avec ses sources.",
  "/profile": "Votre identité, vos résultats, votre sécurité et vos données.",
  // Laboratoire
  "/strategies": "Concevez, testez et comparez vos stratégies sur des données historiques.",
  "/ai-agent": "Entraînez et évaluez un agent de trading sur des données historiques.",
  "/my-analyses": "Retrouvez, consultez et exportez vos travaux d'analyse.",
  // Apprendre
  "/academy": "Apprendre la finance de marché, leçon par leçon.",
  "/academy/lessons/:slug": "Lire, manipuler, répondre.",
  "/academy/evaluations/:level": "Vérifier vos acquis sur tout un parcours.",
  "/academy/progress": "Voir vos leçons validées, vos scores et vos compétences.",
  "/academy/scenarios": "Jouer une crise de marché et voir comment vous réagissez.",
  "/academy/scenarios/runs/:runId": "Jouer une crise séance par séance, puis lire le débriefing.",
  "/academy/advanced-strategies": "Comprendre les options et la couverture, avec des graphiques.",
  "/academy/learners": "Suivre la progression de vos apprenants.",
  "/academy/learners/:userId": "Suivre la progression d'un élève.",
  "/game-room": "S'entraîner sur des marchés accélérés.",
  "/game-room/placement": "Seize questions, environ cinq minutes, pour commencer au bon niveau.",
  "/game-room/runs/:gameRunId": "Jouer un niveau, avec ses outils, jusqu'au rapport final.",
  "/arena": "Participer à des concours et comparer vos résultats.",
  "/arena/competitions/:competitionId": "Lire les règles d'un concours et suivre le classement.",
  "/structuring":
    "Construisez et consultez des modèles de portefeuille et des produits structurés.",
  // Risk Lab
  "/stress-testing": "Choisir une banque et une crise, puis lire le verdict.",
  "/stress-testing/published": "Lire comment les banques tiennent les crises publiées.",
  "/stress-testing/results/:runId": "Lire le verdict d'un test, puis ce qui l'explique.",
  "/actuarial": "Tarifer une assurance et provisionner ses sinistres.",
  // Administration
  "/admin/users": "Gérer les comptes, les rôles et les permissions.",
  "/admin/role-preview": "Voir ce que chaque rôle voit, sans agir à sa place.",
  "/admin/market-data": "Gérer les instruments, les sources et les flux d'actualités.",
  "/admin/learning-content": "Gérer les parcours, les leçons et les quiz.",
  "/admin/learning-content/new-lesson": "Écrire une nouvelle leçon, en brouillon.",
  "/admin/learning-content/lessons/:slug": "Modifier une leçon, puis la publier ou l'archiver.",
  "/admin/ai-data": "Voir les données d'entraînement de l'IA : source, licence, version.",
  "/admin/ai-models": "Comparer, activer et réentraîner les modèles d'IA.",
  "/admin/market-scenarios": "Créer et régler les scénarios de crise de marché.",
  "/stress-testing/scenarios-and-thresholds":
    "Publier les scénarios de stress et régler les seuils des zones.",
  "/admin/simulation-settings": "Choisir le mode des prix et régler la simulation.",
  "/admin/players": "Suivre les joueurs de la Salle des jeux.",
  "/admin/announcements": "Envoyer une annonce à tous ou à un rôle.",
  "/admin/results": "Consulter les résultats de toutes les simulations.",
  "/admin/statistics": "Voir l'usage de la plateforme : comptes, ordres, modules.",
  "/admin/supervision": "Vérifier que chaque service et chaque source répondent.",
  "/admin/audit-log": "Relire les opérations importantes et vérifier qu'aucune n'a été modifiée.",
};

/** L'objectif de la page à cette adresse ; null pour une adresse inconnue (page introuvable). */
export function purposeOf(pathname: string): string | null {
  const pattern = matchedPattern(pathname, Object.keys(PAGE_PURPOSES));
  return pattern === null ? null : (PAGE_PURPOSES[pattern] ?? null);
}
