# Guide de soutenance — Floorlight

Ce guide sert à préparer la présentation : le scénario de démonstration en 15 minutes, 20 questions probables avec leurs réponses, et le plan des slides. Chaque réponse renvoie à la décision ou à la formule qui la prouve.

## 1. Préparer la démonstration

À faire la veille, puis à revérifier une heure avant.

1. `MARKET_SESSION_HOURS=ignored task up` : les ordres s'exécutent même si la Bourse de New York est fermée.
2. `task seed` : comptes de démonstration et histoire. La commande affiche les quatre situations créées, et prépare le calcul des marges : sans elle, la première lecture après un redémarrage prend plusieurs secondes.
3. Ouvrir `https://localhost:5443` et accepter le certificat autosigné.
4. Ouvrir trois fenêtres privées, une par compte. Le mot de passe est `DEMO_ACCOUNTS_PASSWORD` dans `.env`.

| Fenêtre | Compte | Rôle dans l'histoire |
|---|---|---|
| 1 | `debutant@floorlight.test` | le débutant, inscrit au concours |
| 2 | `analyste@floorlight.test` | stress test et produit d'assurance |
| 3 | `admin@floorlight.test` | supervision et journal d'audit |

**Plan B.** Si la connexion Internet tombe, le fil de prix repasse seul en mode Simulé et l'interface l'affiche : continuer et le dire. Si je perds le fil, la visite guidée (menu du compte, mode démonstration) reprend les écrans principaux un par un. Si la plateforme ne démarre pas, passer aux slides et montrer les captures du guide utilisateur.

**Les chiffres de ce guide** viennent de la démonstration préparée le 07/11/2026. Le tarif et le stress test se recalculent à chaque `task seed` : relire les valeurs à l'écran la veille, et annoncer celles de l'écran.

## 2. Scénario de démonstration (15 minutes)

Le fil rouge : **une personne qui apprend, un marché réel, puis ce que les professionnels regardent derrière.**

| Temps | Écran | Ce que je montre | Ce que je dis |
|---|---|---|---|
| 0:00 | Accueil | la vidéo, les places ouvertes, le nombre d'instruments | « Floorlight reproduit une salle de marché pour apprendre sans risquer d'argent. » |
| 1:00 | Fenêtre 1, tableau de bord | le haut de page : ce qui a changé, ce qui bouge, la prochaine échéance | « Le tableau de bord commence par ce qui compte maintenant, avec un lien vers l'action. » |
| 2:00 | Académie › Ma progression | quatre leçons validées, un quiz raté puis réussi | « Le débutant s'est trompé, a lu la correction, puis a validé. La progression vient de ses vraies tentatives. » |
| 3:00 | Marchés › fiche KO | badge de source, heure, lien de la place de cotation, historique | « Chaque cours dit d'où il vient : officiel, différé, calculé ou simulé. » |
| 4:00 | Trader › ticket d'ordre | coût estimé, feu de risque, envoi | « Le coût est estimé par le même modèle d'exécution que le backtest et l'agent. » |
| 5:00 | Portefeuille | position, P&L latent, transaction | « Exécution, liquidités et position sont écrites dans la même transaction. » |
| 5:30 | Trader, ordre énorme | le refus avant exécution, avec sa raison | « Le contrôle pré-trade est côté serveur : le bouton n'est pas la sécurité. » |
| 6:30 | Arène › Concours de la promotion | classement de 5 participants | « Le classement tient compte du risque pris, pas seulement du gain. » |
| 7:30 | Fiche KO › IA, puis Agent de trading | prévision avec intervalle, SHAP, comparaison à la référence | « Quand le modèle ne bat pas la référence, l'écran le dit. C'est le résultat attendu sur un marché presque efficient. » |
| 9:30 | Fenêtre 2, Mes analyses › Hausse des taux | Banque conventionnelle C : solvabilité de 11,6 % à 8,2 %, sous le minimum de 10 %, besoin en capital | « Cette banque est synthétique et l'écran le dit. Elle tombe dès la première année. » |
| 10:30 | Même résultat, Banque islamique C | même scénario, autre mécanisme de pertes | « Une banque islamique partage ses pertes avec les titulaires de comptes : c'est ce qui change le calcul. » |
| 11:30 | Actuariat › Marges | tarif « arbres de décision », produit « Auto sans chargement » : 104,1 % de sinistres sur primes, 178,9 % chez les 61 ans et plus | « Le tarif a été mesuré sur 20 000 contrats qu'il n'a jamais vus. Sans chargement, rien n'absorbe l'écart. » |
| 12:30 | Même écran, « Et si ? » | tarif à +10 % | « La marge se recalcule à portefeuille égal. C'est une simulation, et elle est étiquetée. » |
| 13:00 | Fenêtre 3, Supervision puis Journal d'audit | santé des services, chaîne de hachage | « Chaque ligne contient le hash de la précédente : une modification se voit. » |
| 14:00 | Matrice de traçabilité | exigence, écran, test | « Chaque phrase du sujet mène à un écran, une route et un test. » |

## 3. Vingt questions probables

### Architecture

**1. Pourquoi Java et Python, et pas un seul langage ?**
Java porte ce qui exige de la cohérence : argent, identité, droits. Python porte ce qui exige des bibliothèques de calcul : modèles stochastiques, apprentissage, actuariat. Le navigateur ne parle qu'au gateway, et les services communiquent par des contrats OpenAPI (ADR-002).

**2. Pourquoi Spring Modulith, plutôt qu'un microservice par module ?**
Les modules du `core-api` partagent des transactions : un ordre touche au trading, au portefeuille et au risque. En microservices, il faudrait une saga pour ce que la base fait d'une seule transaction. Modulith garde un seul déploiement et vérifie les frontières par un test (`ModularityTests`).

**3. Comment garantissez-vous qu'un ordre n'est jamais à moitié exécuté ?**
L'exécution, les liquidités et la position sont écrites dans la même transaction, avec un verrou sur le portefeuille (ADR-002 D6). Une clé d'idempotence empêche qu'un double clic crée deux ordres. Les effets secondaires (audit, défis, WebSocket) partent après le commit, par événement.

**4. Pourquoi le modèle d'exécution est-il écrit une seule fois, en Python ?**
Pour que le coût d'un ordre manuel, d'un backtest et d'une décision de l'agent soit le même. Avec deux versions, un backtest pourrait paraître meilleur que la réalité. `core-api` appelle donc `market-engine` pour chaque exécution (ADR-002 D7).

**5. Pourquoi pas Celery pour les calculs longs ?**
Une table `jobs` et un worker avec `FOR UPDATE SKIP LOCKED` suffisent : pas de courtier de messages à ajouter, et l'état d'un calcul survit à un redémarrage. Le `POST` répond `202` avec un `jobId` (ADR-002 D8).

### Finance

**6. D'où viennent les prix ?**
Trois modes. **Simulé :** GBM, Merton à sauts, Ornstein-Uhlenbeck, Vasicek, Nelson-Siegel, corrélations par Cholesky. **Rejeu historique :** vraies données à vitesse réglable. **Réel différé :** fournisseur public, avec repli automatique sur le simulé. Le mode actif est toujours affiché.

**7. Pourquoi la Bourse de Tunis est-elle simulée ?**
Aucune source autorisée n'est gratuite. La règle du projet interdit de présenter une valeur inventée comme réelle : les cours portent donc « Simulé » partout. La démarche d'autorisation auprès de la BVMT est écrite au journal de bord (ADR-034).

**8. Comment calculez-vous la VaR ?**
Trois méthodes : historique, paramétrique et Monte Carlo (F-RSK-02 à 04). Une VaR est un nombre positif qui désigne une perte, toujours affichée avec son niveau et son horizon : « VaR 95 % à 1 jour ». L'Expected Shortfall complète, car il mesure la perte moyenne au-delà de la VaR.

**9. Comment calculez-vous le prix d'une obligation ?**
À partir d'une courbe officielle (Trésor américain, BCE ou Bundesbank) lissée par Nelson-Siegel, plus un écart de crédit tiré des statistiques de la BCE pour les États de la zone euro. La valeur porte le badge « Calculé », avec la courbe, sa date et la méthode. Deux approximations restent et sont dites à l'écran : les taux du Trésor sont au pair, lus comme des taux zéro, et le lissage s'écarte d'environ 10 points de base (ADR-034 D4).

### Intelligence artificielle

**10. Comment évitez-vous de tricher avec le futur ?**
Validation walk-forward avec purge de l'horizon : chaque prédiction est faite sur des données postérieures à l'entraînement (F-AI-02). La mise à l'échelle n'apprend que sur le passé. Des tests dédiés vérifient l'absence de fuite d'information.

**11. Votre modèle bat-il le marché ?**
Non, et l'écran le dit. Sur une marche presque aléatoire, le modèle ne bat pas la référence « zéro » : c'est le résultat attendu sur un marché presque efficient (ADR-028 D9). La valeur du projet est de mesurer et de montrer cet écart, pas de promettre un gain.

**12. Comment l'agent de trading apprend-il ?**
PPO et DQN, dans un environnement Gymnasium qui paie les coûts du modèle d'exécution unique. La récompense est le rendement total moins la baisse maximale. La première version pénalisait chaque jour de baisse : le calcul à la main a montré que ne jamais investir devenait la meilleure réponse, et l'agent l'avait appris (ADR-028 D13). Il est comparé à l'achat conservé et à un croisement de moyennes.

**13. Que disent SHAP et LIME, et quelle est leur limite ?**
Ils indiquent quelles variables ont le plus poussé une prédiction, pas une cause. Le stress testing utilise une valeur de Shapley exacte sur la chaîne de calcul : la somme des barres redonne exactement l'écart (ADR-037 D9).

**14. Comment détectez-vous le surapprentissage d'une stratégie ?**
Par le ratio de Sharpe dégonflé, qui tient compte du nombre de réglages essayés, et par un éventail de chemins tirés par bootstrap par blocs. Exemple réel : sur KO, le réglage de Momentum donne un Sharpe de 0,07 sur les séances de réglage et de 0,95 sur les séances gardées, mais le Sharpe dégonflé ne vaut que 37,4 % : l'écran avertit que ce résultat peut venir du hasard (ADR-040).

### Stress testing et actuariat

**15. Qu'est-ce qui distingue une banque islamique dans votre calcul ?**
Le choc de taux ne change pas la marge des Mourabaha, mais la banque reverse une part aux titulaires pour les retenir : c'est le risque commercial déplacé. Les titulaires de comptes participatifs absorbent une part des pertes, sauf le coefficient alpha, et ces dépôts peuvent être retirés si les taux montent (ADR-037 D4).

**16. Pourquoi garder la régression si elle n'est pas le meilleur modèle ?**
Sur la crise de 2007-2010, **aucun modèle ne bat la référence** : RMSE de 2,29 pour « rien ne change », 2,31 pour la régression, 2,36 pour la forêt, 2,68 pour le réseau. La régression garantit qu'un choc plus fort n'améliore jamais une banque et se vérifie à la main (ADR-037 D7).

**17. Vos banques sont-elles réelles ?**
Les deux agrégats (banques conventionnelles et islamiques) viennent du rapport de la Banque centrale de Tunisie, avec la page citée. Les banques A, B et C sont synthétiques, étiquetées comme telles, parce que les données par banque ne sont pas publiées sous cette forme. Les hypothèses (duration de 3 ans, gap de 5 %, alpha de 0,35) sont citées à l'écran et restent à valider.

**18. Pourquoi votre produit d'assurance est-il déficitaire ?**
Il n'a aucun chargement : les primes égalent les sinistres que le tarif prévoit. Sur 20 000 contrats mis de côté, le gradient boosting prévoit moins que le coût réel, à cause de quelques sinistres très lourds. Rien n'absorbe cet écart, et le ratio observé dépasse 100 %. Avec le GLM, le même produit reste à 94,7 %. Le jeu est freMTPL2 (ADR-038 D5).

**19. Comment validez-vous votre provisionnement ?**
Chain-Ladder et Bornhuetter-Ferguson sont écrits à la main et redonnent les valeurs publiées par Mack (1993) : 52 135 sur le triangle RAA. Un rétro-test cache la dernière diagonale, puis compare les méthodes (ADR-038 D7).

### Qualité et sécurité

**20. Comment prouvez-vous que tout marche ?**
Par la traçabilité : chaque phrase du sujet est reliée à un écran, une route et un test (`docs/audit-conformite.md`, `docs/matrice-tracabilite.md`), et un test refuse qu'on y cite un test inexistant. La vérification complète joue les tests de chaque service, les parcours sur l'interface, puis les parcours sur la vraie plateforme. La revue OWASP est dans `docs/audit-securite.md`, et les exigences WCAG 2.2 AA sont contrôlées sur chaque route, dans les deux thèmes.

**Question piège : pourquoi la CI n'est-elle pas verte ?**
Les minutes gratuites de GitHub Actions sont épuisées depuis le 05/11/2026. Le choix était de ne rien payer et de garder le dépôt privé. Chaque fusion a été vérifiée en local sur le commit exact, et le relevé est au journal. Ces fusions restent à rejouer dès que les minutes reviennent (ADR-032). À dire avant qu'on le demande.

## 4. Limites à annoncer

Mieux vaut les dire que les laisser trouver.

- La Bourse de Tunis est simulée, faute d'autorisation.
- Les seuils du filtre islamique ne couvrent que 22 sociétés et restent à valider avec l'encadrant.
- Les hypothèses du stress testing (D4) sont des choix de modélisation, pas des données publiées.
- Le risque de change n'entre pas dans la matrice de covariance.
- L'agent de trading est entraîné avec une seule graine et testé sur une seule année : le résultat ne prouve rien de général.
- La plateforme tourne en local : la mise en ligne (NFR-11 à NFR-13) est reportée.

## 5. Plan des slides

Douze slides, environ 3 minutes de parole avant la démonstration et 2 après.

| N° | Titre | Contenu |
|---|---|---|
| 1 | Floorlight | nom, sujet, option Fintech, année |
| 2 | Le problème | apprendre les marchés coûte cher ; les outils réels sont fermés ; les simulateurs sont pauvres (benchmark) |
| 3 | La réponse | une salle de marché complète : trader, comprendre, tester, expliquer |
| 4 | Ce que couvre le sujet | les modules du cahier des charges, reliés aux écrans |
| 5 | Architecture | schéma du gateway et des services, et pourquoi deux langages |
| 6 | Données honnêtes | les quatre catégories de valeurs, et le badge à l'écran |
| 7 | Démonstration | passage à l'application, 15 minutes |
| 8 | IA et référence | modèle contre référence, ce qui ne marche pas et pourquoi on le montre |
| 9 | Stress test et actuariat | la chaîne de calcul, banque conventionnelle ou islamique, produit déficitaire |
| 10 | Qualité | tests, traçabilité, sécurité, accessibilité |
| 11 | Limites | ce qui est simulé, supposé ou reporté |
| 12 | Conclusion | ce que le projet apporte et les suites possibles |
