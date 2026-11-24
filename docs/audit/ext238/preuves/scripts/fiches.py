"""Fiches d'audit par page (02) : données saisies par l'auditeur ; mesures ajoutées par render_fiches.py.

Champs : route, capture (nom, rôle) pour relier aux mesures, objectif, utilisateurs, actions,
operationnel (preuves), problemes (texte, ID), gravite (la plus haute des problèmes ouverts), reco.
"""

F = []


def fiche(route, capture, objectif, utilisateurs, actions, operationnel, problemes="", gravite="Conforme", reco="—"):
    F.append(dict(route=route, capture=capture, objectif=objectif, utilisateurs=utilisateurs, actions=actions,
                  operationnel=operationnel, problemes=problemes, gravite=gravite, reco=reco))


# A. Trading Floor
fiche("/dashboard", [("tableau-de-bord", "trader"), ("tableau-de-bord", "analyste"), ("tableau-de-bord", "instructeur"), ("tableau-de-bord", "admin"), ("tableau-de-bord", "debutant")],
      "Répondre en un coup d'œil : où en est mon capital, quel est mon risque, que faire ensuite (tableau de bord propre à chaque rôle).",
      "Tous les rôles connectés ; contenu différent par rôle (trader : portefeuille ; analyste : analyses et stress tests ; formateur : apprenants ; administrateur : plateforme).",
      "Choisir le portefeuille affiché ; ouvrir une position, un ordre, une leçon, un concours ; personnaliser et replier des widgets ; visite guidée.",
      "Parcours `dashboard.spec.ts` (5), `roles.spec.ts` (chaque rôle voit exactement son tableau de bord), `screen-states.spec.ts` (avec et sans données) ; requêtes mesurées (14/17 trader).",
      "Le portefeuille montré par défaut au trader est le portefeuille de concours (1 position), pas le portefeuille d'exemple (7 positions) : le choix est possible mais la valeur par défaut n'est pas la plus parlante. Chiffres du portefeuille d'exemple faussés par AUD-01. Budget de requêtes à 14/15 (AUD-13) ; Lighthouse 93 (AUD-12) ; signaux IA lents, 504 sous charge (AUD-21) ; « 0,0 % » à côté de « +0,03 % » pour la même variation (AUD-30) ; Dali en pictogramme seul à 1 440 px (AUD-17) ; pour l'administrateur, « Sources à revoir : 3 » (AUD-29) et des clients actifs qui sont des comptes de test (AUD-28).",
      "P0 (via AUD-01)", "Corriger AUD-01 avant toute démonstration ; différer les blocs sous le pli ; choisir par défaut le portefeuille le plus récent ou le plus fourni.")
fiche("/markets", [("marches", "trader"), ("marches-public", "visiteur")],
      "Trouver un instrument, suivre son cours et ouvrir sa fiche ; vue publique pour un visiteur.",
      "Tout compte avec `market:read` ; vue publique pour le visiteur (instruments simulés ou calculés seulement, licence Yahoo).",
      "Rechercher (Ctrl+K), filtrer par classe d'actifs et par place, trier, lire les plus fortes variations, actualités et économie, ouvrir une fiche.",
      "Parcours `markets.spec.ts` (10), `asset-classes.spec.ts`, `places.spec.ts`, `realtime.spec.ts` ; cotations temps réel par WebSocket.",
      "Volume relatif faux (10 à 19×) dans les plus fortes variations (AUD-03) ; 20-22 logos sans jeton sur le quota IP (AUD-11) ; Lighthouse 93 (AUD-12).",
      "P1 (AUD-03)", "Retirer le volume relatif des séances réelles jusqu'à la correction de AUD-03 ; logos statiques.")
fiche("/markets/:symbol", [("fiche-ko", "trader"), ("fiche-obligation", "trader"), ("fiche-publique", "visiteur")],
      "Comprendre un instrument : graphique, analyse technique et fondamentale, actualités, sentiment, prédiction IA, provenance.",
      "Tout compte avec `market:read` ; vue publique réduite pour le visiteur.",
      "Changer de période et d'unité de temps, afficher des indicateurs, lire les fondamentaux (SEC), les actualités, la prédiction et son explication, poser une alerte de prix, aller trader.",
      "Parcours `markets.spec.ts`, `trend-prediction.spec.ts`, `sentiment.spec.ts`, `market-signals.spec.ts`, `notifications.spec.ts:117` (alerte de prix) ; provenance lue dans l'API (`03` § 2).",
      "Volumes gonflés depuis le 03/11, et deux volumes contradictoires pour la même séance sur la page (bande de cotation 29 988 173, bougie 490 466 774) (AUD-03) ; obligation : bougies datées le dimanche (AUD-05) ; « temps réel » pour AAPL (AUD-24) ; intervalle « 80 % » qui couvre 69 % (AUD-18).",
      "P1 (AUD-03)", "Voir AUD-03, AUD-05, AUD-18, AUD-24.")
fiche("/markets/places", [("places", "trader"), ("places-public", "visiteur")],
      "Voir les places de cotation, leurs horaires et leurs indices.", "Tout compte avec `market:read` ; visiteur.",
      "Filtrer, ouvrir la fiche d'une place.", "Parcours `places.spec.ts` (3) ; liens officiels vérifiés par `public-links.spec.ts`.", "Débordement de 8 px à 320 px (AUD-27) ; rien à 390 px et au-dessus.", "P3 (AUD-27)", "Laisser les colonnes se replier sous 360 px.")
fiche("/markets/places/:mic", [("place-xpar", "trader")],
      "Horaires, jours fermés, indice principal, composants et site officiel d'une place.", "Tout compte avec `market:read` ; visiteur.",
      "Lire l'état de la séance, ouvrir un composant, suivre le lien officiel.", "Parcours `places.spec.ts`.")
fiche("/trade", [("trader", "trader"), ("refus-trade", "analyste")],
      "Acheter ou vendre après un contrôle du risque, avec l'estimation des coûts.", "Trader et administrateur (`order:place`).",
      "Choisir l'instrument, le sens, le type (marché, limite, stop, stop limite), la quantité ; lire l'estimation (fourchette, impact, frais) et le feu de risque ; poser des protections ; suivre et annuler ses ordres.",
      "Parcours `trading.spec.ts` (3), `risk-limits.spec.ts`, `protections.spec.ts`, `notifications.spec.ts:38` ; frais recalculés (`03` § 3.3).",
      "Un ordre en attente peut être exécuté à un prix de rejeu quand le mode change (AUD-01) ; à 1 440 × 900 le feu de risque est caché sous le pied fixe du ticket (AUD-31) ; Lighthouse 93, CLS 0,02 (AUD-12).",
      "P0 (via AUD-01)", "Voir AUD-01.")
# B. My Capital
fiche("/portfolios", [("portefeuilles", "trader")],
      "Voir ses portefeuilles, leur valeur, leur performance et leur risque.", "Trader et administrateur (`portfolio:manage`).",
      "Ouvrir un portefeuille (devise, capital), le renommer, le réinitialiser, ouvrir sa fiche.",
      "Parcours `portfolios.spec.ts` (5), `positions.spec.ts`, `risk.spec.ts` ; recalcul complet `03` § 3.",
      "Valeurs justes mais entrées faussées par AUD-01 (portefeuille d'exemple) ; bouton « Affiché » nommé « Afficher … » pour les aides techniques (AUD-38).", "P0 (via AUD-01)", "Voir AUD-01.")
fiche("/portfolios/:portfolioId", [("portefeuille", "trader")],
      "Suivre un portefeuille : valeur, positions, performance contre un indice, risque, répartition, journal, recommandations.",
      "Propriétaire du portefeuille (`portfolio:manage`) ; 403/404 pour un autre compte (sondes IDOR).",
      "Lire les positions ouvertes et fermées, la VaR et l'ES, la répartition, le journal ; poser des protections et des limites ; demander une recommandation et un rééquilibrage ; rapport hebdomadaire PDF.",
      "Recalcul indépendant : 42/42 grandeurs et toutes les mesures de risque conformes (`03` § 3.1-3.2) ; parcours `portfolios`, `positions`, `risk`, `risk-limits`, `recommendations`.",
      "AUD-01 (exécutions à des prix de rejeu dans le portefeuille d'exemple) ; AUD-05 (fenêtre de risque arrêtée au 19/11) ; AUD-23 (indice à 0,00 % le matin) ; AUD-04 (source des exécutions absente).",
      "P0 (via AUD-01)", "Voir AUD-01, AUD-04, AUD-05, AUD-23.")
fiche("/transactions", [("transactions", "trader")],
      "Retrouver, filtrer, trier et exporter toutes ses exécutions.", "Trader et administrateur.",
      "Filtrer par période, symbole, sens, type ; trier ; ouvrir le détail d'une exécution ; dictionnaire des colonnes ; export CSV.",
      "Parcours `history.spec.ts:46` ; sondes : export d'un autre portefeuille sans fuite.",
      "La source du prix, le prix de référence et les coûts de fourchette et d'impact ne sont pas affichés (AUD-04) ; la première ligne est la vente AAPL du rejeu (AUD-01) ; frais à 4 ou 5 décimales (AUD-33) ; export d'un portefeuille étranger en 200 vide (AUD-20).",
      "P2 (AUD-04)", "Ajouter la provenance et les coûts au détail d'une exécution.")
# C. Intelligence Lab
fiche("/strategies", [("strategies", "trader")],
      "Concevoir, tester et comparer des stratégies sur des données historiques ; en passer une en direct.", "Trader, analyste, administrateur (`strategy:run`).",
      "Choisir des stratégies (bibliothèque ou constructeur sans code), instrument, période, capital, frais ; lancer ; comparer à l'achat-conservation ; éprouver la robustesse ; ranger dans Mes analyses ; passer en direct et arrêter.",
      "Parcours `strategies.spec.ts` (6) ; recalcul du backtest d'exemple conforme (`03` § 3.4) ; critique indépendante EXT-236-R2 8/8,5/8/8/8.",
      "Le seul backtest du trader date du 08/11 : les mesures d'EXT-237 y sont « Non calculé » (AUD-10) ; convention d'annualisation non écrite (AUD-19).",
      "P2 (AUD-10)", "Relancer un backtest de démonstration avant la soutenance.")
fiche("/ai-agent", [("agent-ia", "trader")],
      "Entraîner et évaluer un agent de trading sur des données historiques, et lire ses décisions expliquées.", "Trader, analyste, administrateur (`ai:use`).",
      "Choisir l'instrument et l'algorithme, entraîner (tâche longue), lire le verdict, la comparaison à l'achat-conservation, le journal des décisions et leur explication, donner un avis.",
      "Parcours `trading-agent.spec.ts` (3) ; critique indépendante EXT-236-R2 8/8,5/7,5/7,5/8 (écart noté).",
      "Lighthouse 94 depuis EXT-236-R2 (97 avant) (AUD-12) ; lisibilité et proportions à 7,5 (critique R2) ; fiches `shap-value` et `lime` incomplètes (AUD-09).",
      "P2 (AUD-09)", "Différer les panneaux d'entraînement ; compléter les fiches SHAP et LIME.")
fiche("/my-analyses", [("mes-analyses", "trader"), ("mes-analyses", "analyste")],
      "Retrouver, comparer, rouvrir et exporter toutes ses analyses (backtests, prédictions, agent, stress tests, actuariat).",
      "Qui a au moins une permission d'analyse (trader, analyste, administrateur).",
      "Filtrer, prévisualiser, rouvrir, comparer des backtests, exporter.",
      "Parcours `my-analyses.spec.ts`, `strategies.spec.ts:236`, `actuarial.spec.ts:120` ; critique indépendante EXT-236-R2 8/8/8/7,5/8 (écart noté).",
      "Peu de contenu pour les comptes de démonstration (trader : 1 backtest du 08/11, 1 entraînement, 1 scénario ; analyste : 0 étude actuarielle) (AUD-10).",
      "P2 (AUD-10)", "Créer des analyses de démonstration par l'interface (voir `10`).")
fiche("/structuring", [("structuration", "trader"), ("construction", "analyste")],
      "Lire les portefeuilles modèles, les politiques de diversification et les produits ; l'analyste construit et publie.",
      "Lecture : tout compte avec `structuring:read` ; construction : analyste et administrateur (`structuring:manage`).",
      "Construire un modèle (lignes, parts, total 100 %), le publier ; adopter une politique ; lire la méthode.",
      "Parcours `structuring.spec.ts` (2) ; critique indépendante EXT-236-R2 8/8,5/8/8/8.",
      "**Aucun portefeuille modèle sur la plateforme** (0 en base) : l'onglet « Portefeuilles modèles » est vide pour tous (AUD-10).",
      "P2 (AUD-10)", "Créer un ou deux modèles publiés par l'interface avant la soutenance.")
# D. Formation
fiche("/academy", [("academie", "trader")],
      "Apprendre : parcours, leçons, exercices, quiz, scénarios et stratégies avancées.", "Tout compte avec `academy:learn`.",
      "Choisir un parcours, ouvrir la leçon suivante, lire les fiches des classes d'actifs.", "Parcours `academy.spec.ts` (4) ; `guided-tour.spec.ts`.")
fiche("/academy/lessons/:slug", [("lecon", "trader")],
      "Lire une leçon courte, manipuler son schéma, répondre au quiz, aller pratiquer.", "Tout compte avec `academy:learn`.",
      "Lire, manipuler, répondre, passer à la leçon suivante.", "Parcours `academy.spec.ts:62`, `:139` ; leçon inconnue : `:122`.")
fiche("/academy/evaluations/:level", [("evaluation", "trader")],
      "Évaluation finale d'un parcours : 10 questions tirées au sort, corrigées et expliquées.", "Tout compte avec `academy:learn`.",
      "Commencer, répondre, lire les corrections.", "Parcours `academy.spec.ts:139`.")
fiche("/academy/progress", [("progression", "trader")],
      "Voir ses leçons validées, ses scores et ses compétences.", "Tout compte avec `academy:learn`.", "Lire, reprendre une leçon.",
      "Parcours `academy.spec.ts:139` (après validation).")
fiche("/academy/scenarios", [("scenarios", "trader")],
      "Jouer une crise (krach, hausse des taux, bulle, flash crash, crise de liquidité).", "Tout compte avec `academy:learn`.",
      "Choisir un scénario, démarrer une partie.", "Parcours `scenarios.spec.ts`, `scenario-admin.spec.ts:20`.")
fiche("/academy/scenarios/runs/:runId", [("partie-scenario", "trader")],
      "Jouer une crise séance par séance, puis lire le débriefing.", "Propriétaire de la partie.",
      "Passer des ordres simulés, avancer d'une séance, lire le débriefing, comparer à l'agent.", "Parcours `scenarios.spec.ts` ; données simulées étiquetées.")
fiche("/academy/advanced-strategies", [("strategies-avancees", "trader")],
      "Options (Black-Scholes), diagrammes de gain et de perte, couverture, trading de paires.", "Tout compte avec `academy:learn`.",
      "Composer une stratégie d'options, une couverture, un backtest de paires.", "Parcours `advanced-strategies.spec.ts` (3).")
fiche("/game-room", [("salle-des-jeux", "trader")],
      "S'entraîner sur vingt niveaux de crises réelles et de mondes inventés.", "Trader et administrateur (`game_room:play`).",
      "Choisir un chapitre et un niveau, lire le briefing, démarrer.", "Parcours `game-room.spec.ts:18`, `game-room-interface.spec.ts` (2), `game-room-admin.spec.ts` (2).",
      "Le trader de démonstration n'a joué aucun niveau (0 partie) : progression et classement vides pour lui (AUD-10).",
      "P3 (AUD-10)", "Jouer un niveau avec le compte de démonstration avant la soutenance.")
fiche("/game-room/runs/:gameRunId", [],
      "Une partie : séance par séance, puis le rapport de fin de niveau.", "Propriétaire de la partie.",
      "Agir, avancer, lire la baisse maximale autorisée, le rapport.", "Parcours `game-room.spec.ts:18` (réussite du premier niveau et classement).",
      "Non capturé : aucune partie du trader de démonstration à ouvrir.", "Non vérifiable (capture)", "—")
fiche("/arena", [("arene", "trader"), ("arene", "instructeur")],
      "Participer à des concours et des défis, comparer ses résultats (classement ajusté au risque).",
      "Trader et administrateur (concourir) ; formateur (gérer, sans concourir).",
      "S'inscrire à un concours, lire les classements et les défis ; le formateur crée, publie, annonce, archive.",
      "Parcours `arena.spec.ts:40` (concours écrit, rejoint, tradé, classé puis archivé), `statistics.spec.ts:69`.")
fiche("/arena/competitions/:competitionId", [("concours", "trader")],
      "Règles, dates, ma participation et classement d'un concours.", "Participants et gestionnaires.",
      "Rejoindre, lire son score et son explication, lire les annonces ; gérer (formateur).", "Parcours `arena.spec.ts:40`.",
      "Clôture d'un concours non observable pendant l'audit (aucun concours terminé) : Non vérifiable.", "Conforme", "—")
fiche("/academy/learners", [("apprenants", "instructeur")],
      "Suivre la progression de ses apprenants.", "Formateur et administrateur (`learner_progress:read`).",
      "Filtrer, ouvrir la progression d'un élève.", "Parcours `roles.spec.ts` (tableau de bord du formateur), `learning-content.spec.ts:43` (« suivie »).")
fiche("/academy/learners/:userId", [("progression-eleve", "instructeur")],
      "Parcours, scores, compétences et activité d'un élève.", "Formateur et administrateur.", "Lire.", "Capture ; `learning-content.spec.ts:43`.")
# E. Risk & Quant Lab
fiche("/stress-testing", [("stress-testing", "analyste"), ("refus-stress", "trader")],
      "Éprouver des banques conventionnelles et islamiques face à des scénarios, avec modèles, résultats et explications.",
      "Analyste et administrateur (`stress_test:run`).",
      "Lire le panel (sources officielles), composer et générer des scénarios, lancer un stress test, comparer des modèles, lire les résultats et explications, publier.",
      "Parcours `stress-testing.spec.ts` (7), `stress-admin.spec.ts`, `demo-story.spec.ts` (banque fragile).", "Le verdict affiché est celui du dernier test de l'analyste (07/11, anciens profils pédagogiques et une banque fictive, étiquetés « Simulé ») sous la banque réelle sélectionnée (AUD-10) ; tuile « Lancer le test » en vert (AUD-32).", "P2 (AUD-10)", "Relancer un test sur des banques réelles avant la soutenance ; bouton principal bleu.")
fiche("/stress-testing/results/:runId", [("resultats-stress", "analyste")],
      "Un stress test enregistré : verdict, indicateurs, trajectoires et banques.", "Analyste et administrateur.",
      "Lire, exporter le rapport PDF, publier.", "Parcours `stress-testing.spec.ts:101`.")
fiche("/stress-testing/published", [("stress-publies", "trader")],
      "Lire comment les banques tiennent les crises publiées par les analystes.", "Tout compte avec `stress_results:read`.",
      "Lire un stress test publié et son rapport.", "Parcours `stress-admin.spec.ts` (publier, archiver).",
      "**Aucun stress test publié** sur la plateforme (0 en base) : la page est vide pour tous les comptes (AUD-10).",
      "P2 (AUD-10)", "Publier un ou deux stress tests par l'interface avant la soutenance.")
fiche("/stress-testing/scenarios-and-thresholds", [("scenarios-seuils", "analyste")],
      "Scénarios publiés pour tous et seuils des zones verte, orange, rouge.", "Analyste (lecture) ; administrateur (gestion, `stress_scenario:manage`).",
      "Lire, créer, archiver un scénario ; régler un seuil (audité).", "Parcours `stress-admin.spec.ts:21`.")
fiche("/actuarial", [("actuariat", "analyste")],
      "Tarifer une assurance, en calculer les marges, la sinistralité, le provisionnement et la ruine.", "Analyste et administrateur (`actuarial:use`).",
      "Créer un produit, entraîner et comparer des modèles de prime, expliquer une prime, provisionner (méthodes côte à côte), simuler la ruine.",
      "Parcours `actuarial.spec.ts` (5), `demo-story.spec.ts` (produit déficitaire).",
      "Analyste de démonstration sans étude actuarielle enregistrée (AUD-10).", "P3 (AUD-10)", "Enregistrer une étude de provisionnement de démonstration.")
# F. Administration
fiche("/admin/users", [("utilisateurs", "admin"), ("refus-admin", "trader")],
      "Gérer les comptes collaborateurs et clients, leurs rôles et permissions.", "Administrateur (`user:read`, `user:manage`).",
      "Inviter, filtrer, trier, déconnecter, réinitialiser, renommer, désactiver en lot, supprimer, exporter, matrice des rôles.",
      "Parcours `admin-users.spec.ts`, `admin-tables.spec.ts:32` ; sondes RBAC (`06`).", "Le compte de test « Parcours chiffres » (créé par `task audit:site`) apparaissait en tête de liste avant le nettoyage (AUD-10, AUD-26).", "P3 (AUD-10)", "Nettoyage automatique après `audit:site`.")
fiche("/admin/role-preview", [("apercu-role", "admin")],
      "Voir le menu et le tableau de bord de chaque rôle, en lecture seule (ouverture inscrite au journal).", "Administrateur.",
      "Choisir un rôle, lire.", "Capture ; écriture refusée aux autres rôles (sondes).")
fiche("/admin/market-data", [("donnees-marche", "admin")],
      "Instruments, sources de données, flux d'actualités et places.", "Administrateur (`market_data:manage`).",
      "Modifier, archiver, réactiver un flux, un instrument, une source (audité) ; filtrer.", "Parcours `market-data.spec.ts` (3).", "Trois sources officielles (BCE, BRI, OCDE) en retard depuis le 04/11 (AUD-29).", "P3 (AUD-29)", "Réimportation planifiée.")
fiche("/admin/learning-content", [("contenus", "admin"), ("contenus", "instructeur")],
      "Gérer parcours, leçons, quiz et exercices.", "Formateur et administrateur (`learning_content:manage`).",
      "Créer, modifier, publier, déplacer, archiver.", "Parcours `learning-content.spec.ts:43`.")
fiche("/admin/learning-content/new-lesson", [("nouvelle-lecon", "admin")],
      "Écrire une leçon en brouillon.", "Formateur et administrateur.", "Remplir, enregistrer.", "Parcours `learning-content.spec.ts:43`.")
fiche("/admin/learning-content/lessons/:slug", [("edition-lecon", "admin")],
      "Contenu, quiz et exercices d'une leçon ; publier ou archiver.", "Formateur et administrateur.", "Modifier, publier, archiver.",
      "Parcours `learning-content.spec.ts:43`.")
fiche("/admin/ai-data", [("donnees-ia", "admin")],
      "Jeux de données d'entraînement : source, licence, version, usage.", "Administrateur (`ai_data:manage`).",
      "Exclure ou réintégrer un jeu de données (audité).", "Parcours `ai-data.spec.ts` (2).")
fiche("/admin/ai-models", [("modeles-ia", "admin")],
      "Comparer, activer et réentraîner les modèles d'IA.", "Administrateur (`ai_model:manage`).",
      "Entraîner, comparer à la référence, activer une version.", "Parcours `trend-prediction.spec.ts:51`, `asset-scores.spec.ts`.",
      "Aucun modèle de prédiction ne bat la référence naïve sur KO (`03` § 5) : c'est affiché, c'est honnête.", "Conforme", "—")
fiche("/admin/market-scenarios", [("scenarios-marche", "admin"), ("scenarios-marche", "instructeur")],
      "Écrire et gérer les scénarios de marché jouables.", "Formateur et administrateur (`market_scenario:manage`).",
      "Écrire, voir jouable, archiver.", "Parcours `scenario-admin.spec.ts:20`.")
fiche("/admin/simulation-settings", [("parametres-simulation", "admin")],
      "Mode du moteur de marché, volatilités, dérives, sauts, vitesse du rejeu, paramètres d'exécution, filtre islamique.",
      "Administrateur (`simulation_settings:manage`).",
      "Changer le mode (Réel différé, Rejeu, Simulé), régler un instrument, une courbe, les paramètres d'exécution ; tout est audité.",
      "Parcours `simulation-settings.spec.ts` (5).",
      "**Changer le mode exécute les ordres en attente de tous les comptes aux prix du nouveau mode, sans marque** (AUD-01) ; aucun avertissement à l'écran sur cet effet.",
      "P0 (AUD-01)", "Avertir à l'écran (« N ordres en attente seront évalués aux prix du rejeu ») en attendant la correction de AUD-01.")
fiche("/admin/players", [("joueurs", "admin")],
      "Suivre les joueurs de la Salle des jeux et régler les niveaux.", "Administrateur (`game_room:manage`).",
      "Ouvrir ou fermer un niveau pour un joueur, régler un niveau, tester hors classement.", "Parcours `game-room-admin.spec.ts` (2).")
fiche("/admin/announcements", [("annonces", "admin")],
      "Envoyer une annonce à tous ou à un rôle ; historique des envois.", "Administrateur (`announcements:send`).",
      "Écrire, choisir le public, envoyer.", "Parcours `notifications.spec.ts:91`.")
fiche("/admin/results", [("resultats", "admin")],
      "Consulter les résultats de toutes les simulations et analyses.", "Administrateur (`results:read`).", "Chercher, filtrer, ouvrir.",
      "Parcours `admin-results.spec.ts:17`.")
fiche("/admin/statistics", [("statistiques", "admin")],
      "Utilisateurs actifs, ordres, concours, usage des modules.", "Administrateur (`statistics:read`).",
      "Lire la vue d'ensemble, l'Arène, les performances par client.", "Parcours `statistics.spec.ts` (3).",
      "« Clients réels » = 122 actifs aujourd'hui, 3 232 sur 30 jours : ce sont les comptes de test des parcours (AUD-28) ; les clients synthétiques comptent 115 exécutions faites hors mode réel (AUD-01).",
      "P2 (AUD-28)", "Population « Tests » séparée ; part des exécutions non réelles signalée.")
fiche("/admin/supervision", [("supervision", "admin")],
      "Vérifier que chaque service, base et source répond.", "Administrateur (`supervision:read`).", "Lire, relancer la vérification.",
      "Parcours `supervision.spec.ts` (4) : service en ligne, base en panne, service injoignable distingués.")
fiche("/admin/audit-log", [("journal-audit", "admin")],
      "Lire les opérations importantes, chaînées par hash, et vérifier l'intégrité.", "Administrateur (`audit:read`, `audit:verify`).",
      "Filtrer, ouvrir le détail, exporter, vérifier la chaîne.", "Parcours `admin-tables.spec.ts:103`, `simulation-settings.spec.ts:190` ; journal utilisé pour reconstituer AUD-01.")
# G. Compte et assistance
fiche("/notifications", [("notifications", "trader")],
      "Relire et filtrer toutes ses notifications.", "Tout compte connecté.", "Filtrer par type, marquer comme lu.",
      "Parcours `notifications.spec.ts` (4).")
fiche("/dali", [("dali", "trader")],
      "Poser ses questions au site : réponses tirées du corpus de Floorlight (pages, glossaire, formules, guide, ADR), reformulées par un modèle de langue externe quand il est configuré (en service : Groq, modèles Qwen et GPT-OSS).", "Tout compte connecté.",
      "Poser une question (français, anglais, derja), suivre les liens proposés, ranger, renommer, supprimer une conversation.",
      "Parcours `dali.spec.ts` (2) ; évaluation `DaliEvaluationIntegrationTest` (`09` § 2).",
      "Marge nulle de l'évaluation (AUD-08) ; la question est envoyée à un fournisseur externe (Groq) sans que l'écran le dise, seule la mention « Reformulé par un modèle de langue » apparaît (AUD-25) ; 212 conversations dans l'historique du trader de démonstration, créées par des mesures du 15 au 18/11 (AUD-10).",
      "P2 (AUD-08)", "Voir AUD-08 ; vider l'historique du compte de démonstration (autorisation requise).")
fiche("/profile", [("profil", "trader")],
      "Identité, résultats, sécurité (mot de passe, 2FA, sessions), préférences et données personnelles.", "Tout compte connecté.",
      "Changer le mot de passe, activer la 2FA, fermer une session, changer de devise, exporter ses données, supprimer son compte.",
      "Parcours `identity.spec.ts` (5), `session-refresh.spec.ts`, `social-login.spec.ts`.")
fiche("/login", [("connexion", "visiteur")], "Se connecter (mot de passe, 2FA, fournisseurs).", "Visiteur.",
      "Se connecter, mot de passe oublié, créer un compte, fournisseurs OIDC.", "Parcours `identity.spec.ts:58`, `auth-page.spec.ts`.")
fiche("/register", [("inscription", "visiteur")], "Créer un compte avec vérification de l'adresse.", "Visiteur.",
      "S'inscrire, confirmer par e-mail.", "Parcours `identity.spec.ts:58`.")
