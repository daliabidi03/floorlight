# EXT-243 — Financial Command Center et toutes les pages à 8 sur 10

> Demande : [`docs/demandes/2026-11-29-ext243.md`](../demandes/2026-11-29-ext243.md) · Décisions : [ADR-110](../decisions/ADR-110-command-center-et-pages-a-8.md) · Audit du jury : [`docs/audit/ext243/jury.md`](../audit/ext243/jury.md) · Maquette : [`docs/design/ext243/maquette-command-center.dc.html`](../design/ext243/maquette-command-center.dc.html) · Journal : [`docs/journal-de-bord.md`](../journal-de-bord.md).
>
> **Mise à jour du 21/12/2026.** Ce rapport couvre l’intégration locale sur `integration/ext243-reprise` et les validations sur sa pile isolée. La mission EXT-243 reste **en cours** avec le seuil global du jury et la preuve obligatoire sur le commit fusionné à satisfaire.

## Tableaux de bord et listes métiers du 22/12

Les espaces de l’analyste et du formateur précèdent les marchés et se chargent à l’ouverture. Le Radar est plus large, la frise reste consultable. La vue des portefeuilles rapproche les positions et une courbe entière à 1 280 × 720. Le registre garde le bouton de détail accessible, l’actuariat affiche ses actions et le formulaire de stratégie présente son bouton de lancement dans le premier écran.

Le contrôle des sessions ouvre et ferme chaque connexion de démonstration. Le nombre de familles actives est inchangé. Les 12 familles Admin historiques restent en place. Sept logos vérifiés auprès des émetteurs et attribués portent le cache à 868 visuels. La suite complète reprend sur la pile isolée. [Mesures, captures et preuves](../audit/ext243/finalisation-metiers-2026-12-22/README.md)

## Marchés, Mes analyses et fiche publique du 22/12

Le catalogue affiche les six classes en une rangée à 1 280 × 720. La liste des analyses donne davantage de place aux filtres. Le volet d’aperçu suit les résultats effectivement affichés, y compris quand la liste est vide. Les deux vues sont relues à 8 en proportions à cette taille.

La fiche publique KO charge seulement les modules nécessaires à son état. Lighthouse mobile passe de 81 à 90 en performance et conserve une accessibilité de 100 et un CLS de 0. Le graphique de TUNINDEX est vérifié dans Chromium. [Contrôles et captures](../audit/ext243/metiers-2026-12-22/README.md)

## Audit administrateur et visuels du 21/12

Le parcours réel couvre 20 vues et 32 onglets, complétés par la fiche de progression vérifiée le 22/12. Sept vues ont été corrigées et repassent la relecture des proportions à 1 280 × 720 et Axe. La prise en charge de 768 px dans la barre de navigation supprime le débordement observé. Les 42 mesures à six tailles donnent zéro débordement horizontal de page. Lighthouse mobile sur KO reste à 81 en performance pour une cible de 90 et à 100 en accessibilité.

Le catalogue est inventorié au symbole. Sur 1 105 instruments, 861 disposent d’une image locale attribuée et décodable et 244 actions gardent leur monogramme. Les thèmes clair public et sombre connecté ont été vérifiés sur les contrôles ciblés. Ce relevé complète les preuves historiques du jury. [Audit, captures, inventaire et mesures](../audit/ext243/admin-2026-12-21/README.md)

## Livraison locale vérifiée le 21/12

Lors du premier contrôle du 21/12, la pile habituelle servait l’image de la série complète. Les quatre API et leurs bases répondaient et `demo:check` donnait « prêt ». Le relevé de démonstration de la pile isolée signalait encore des sessions de test au-dessus du seuil.

## Ajustements des proportions à 1 280 × 720

La reprise reprend les quatre écarts de la dernière relecture et les deux écarts administrateur liés à l’action principale et au début du tableau. AAPL, Agent IA, Académie, Salle des jeux, Paramètres de simulation et Contenus pédagogiques ont été remesurés avec leurs comptes réels. Les modifications se concentrent sur la largeur du graphique, la place laissée aux actions, la lisibilité des cartes et l’arrivée du tableau dans le premier écran. Les preuves de la série complète du 20/12 restent attachées à l’image de cette série. [Grille et captures comparatives](../audit/ext243/jury.md)

Les six cibles tiennent dans le premier écran à 1 280 × 720, sans violation axe relevée. Aucun débordement à 1 366 × 768. TypeScript et les tests unitaires ciblés passent. Les vingt conteneurs de la dernière image sont sains, les quatre comptes ont été revérifiés, et les montages sont conservés. `demo:check` donne « prêt » avec avertissement de charge. La relecture ne clôt pas les écarts des autres vues ni la preuve sur `main`. [Version en service](https://localhost:5443/)

## Densité, jury et reprises du 20/12

- À 1 366 × 768, 31 pages sur 31 tiennent en deux écrans. Les mesures exactes des cinq vues signalées sont comprises entre 1 164 et 1 510 px. La Salle des jeux, identifiée à 1 550 px grâce à la mesure au pixel, descend à 1 518 px. [Relevé consolidé](../audit/ext243/mesure-apres.md)
- La relecture à 1 280 et à 1 366 donne au moins 8 sur les quatre critères pour Stress testing et Supervision. AAPL, Agent IA, Académie et Salle des jeux gardent des écarts de proportions. [Grille et captures](../audit/ext243/jury.md)
- Le passage intégral du 20/12 sur la dernière image donne 323 réussites en 32,3 min, avec 342 cas ignorés, zéro échec et zéro cas bloqué. Les huit tests de budget passent et la garde de provenance vaut 0. Les calendriers, la publication et l’archivage de scénarios ainsi que les citations dans le Radar passent après correction. Les essais interrompus et les contrôles ciblés restent consignés au journal. [Sortie de la suite et capture 1 920 × 1 080](../audit/ext243/preuves/e2e-2026-12-20.md)
- Lighthouse confirme Salle des jeux à 98, Académie à 99, Stress testing à 91 et Supervision à 99. Les quatre scores d’accessibilité valent 100. Sur Supervision, le CLS passe de 0,115 à 0,001 après réservation de la hauteur du résumé et des états en attente. Le test navigateur reproduit le déplacement avant la correction puis observe 0 px de déplacement sur les quatre cartes. [Rapports Lighthouse](../audit/ext243/lighthouse-2026-12-18.md)
- L’audit du site passe ses cinq contrôles en 10,6 min. Le tableau de bord et la fiche AAPL remesurés obtiennent chacun 98 en performance, 100 en accessibilité et un CLS de 0,000.

## Bilan de la version déployée le 19/12/2026

- Sur localhost, l’image a été contrôlée avec les vingt services et les quatre comptes de démonstration. Les contrôles mobiles, le ticket d’ordre à 1 280 × 720, TypeScript et les deux comparaisons visuelles publiques passent.
- La série réelle donne 310 réussites, 3 échecs, 342 ignorés et 8 non exécutés. La garde vaut 0 et les quatre scénarios de l’audit passent. Les trois reprises et les huit tests de budget passent ensuite. Cela donne 321 cas distincts réussis sur deux passages, aucun 429 et garde de provenance à 0.
- Les neuf routes Lighthouse remesurées passent. L’accueil est à 90, Portefeuilles à 99 et Actuariat à 100 avec un CLS de 0,000. [Mesures Lighthouse](../audit/ext243/lighthouse-2026-12-18.md)
- À 1 366 × 768, 26 pages sur 31 tiennent en deux écrans, contre 23 auparavant. Toutes présentent leur élément principal au premier écran. [Densité](../audit/ext243/mesure-apres.md) · [Grille et captures](../audit/ext243/jury.md)

## Ce que je dois savoir

- **Ce qui est intégré localement.** Les parties B (Financial Command Center), C (pages salle, labs, administration), D (worker résilient, densité fiable, sessions de démonstration fermées) et les corrections associées sont fusionnées dans `integration/ext243-reprise`. Les parties P (avertissements Java) et A (système visuel, champs de date) sont déjà sur `main` (PR #120 et #121).
- **Le Command Center.** `/dashboard` ouvre un écran à cinq zones pour l'apprenant — Pouls des marchés, Votre position, Radar, Votre prochaine étape, Espace d'intelligence — et un écran adapté aux autres rôles. La vue détaillée précédente reste derrière « Vue détaillée » (`?vue=detail`). Le Pouls et le Radar sont réutilisés sur `/markets` et dans les notifications.
- **Ce qui a changé dans les pages.** Trader sans instrument montre le portefeuille actif ; l'Arène a sa bande de tête ; l'Agent IA passe à trois onglets ; l'Actuariat a une barre d'étapes repliable ; les Modèles IA sont paginés par dix ; Portefeuilles, Historique, stress testing, Mes analyses, Utilisateurs, Journal d'audit, Données IA et Aperçu par rôle appliquent les décisions d'ADR-110 C1 et C2.
- **Le worker et les tests.** Le worker des calculs longs réessaie (1 à 30 s) quand la base est indisponible, ne bat plus avant un tour réussi et laisse un job coupé finir `FAILED` (« base de données indisponible ») au retour de la base. Le test de densité du tableau de bord administrateur attend ses lectures simulées avant de mesurer.
- **La preuve locale est partielle.** Les résultats du 15/12 sont complétés par deux mesures sur la branche avec correctifs le 16/12. La [densité](../audit/ext243/mesure-apres.md) atteint 30 pages sur 31 au premier écran à 1 366 × 768 pour une cible de 31. Les six jeux de [Dali](../evaluations/dali-2026-12-16-mesure-finale.md) atteignent leurs seuils en mode recherche. Le 17/12, Docker Desktop a redémarré avec 19 services sains. Le jeu des rôles de Dali repasse sur cette pile et la comparaison visuelle passe sur l'aperçu du build local du 16/12. Les contrôles sur le commit fusionné restent à produire.
- **Démonstration locale prête.** `task seed` relancé le 15/12 sur la pile locale a recréé les exemples manquants (analyse de l'agent pour `Trader (démo)`, partie de scénario pour `Formateur (démo)`) ; `task demo:check` est **prêt** sur cette pile locale (images antérieures à l'intégration). Il faudra le reconfirmer sur la pile finale reconstruite, en relançant le seed idempotent si besoin.
- **Le jury n’a pas encore atteint son seuil partout.** La première revue consignée dans ADR-110 C3 comptait trois pages au seuil. La grille archivée du candidat du 18/12 en compte neuf sur 34. La relecture du 19/12 précise les limites des vues ajustées sur projecteur.
- **Ce qu'il ne faut pas montrer.** Les captures et chiffres antérieurs à la preuve finale, une pile lancée depuis des images anciennes, ou `task demo:check` tant qu'il n'écrit pas « prêt » sur la pile finale. Ne pas présenter une page sous 8 comme validée par le jury.
- **À faire avant de déclarer la mission close.** Fusionner la branche après revue, reconstruire et mettre en ligne la pile finale, exécuter la série réelle complète d'un seul tenant, la garde de provenance, la densité aux quatre tailles, Lighthouse (17 pages, accueil, Modèles IA), `public-pixels`, `task audit:site`, Dali et `task demo:check` ; reconfirmer `task demo:check` « prêt » sur la pile finale (déjà prêt localement le 15/12) ; produire la grille finale du jury et la capture 1 920 × 1 080. Les gestes opérationnels déjà suivis (mot de passe Redis, sessions de démonstration, charge et disque) restent valables.

## Notes du jury

Le détail disponible est dans [`docs/audit/ext243/jury.md`](../audit/ext243/jury.md). En résumé :

- 31 pages et les tableaux de bord de rôle notés quatre fois, captures seules, à 1 366 × 768 et 1 280 × 720 ;
- **9 vues sur 34 à 8 ou plus sur les quatre critères** lors de la notation complète du candidat du 18/12 ;
- relectures ciblées sur les vues modifiées du 19/12, avec les captures aux deux tailles ;
- corrections communes : un seul bouton plein par écran, variations signées et fléchées, barre latérale sans demi-ligne, compteurs cohérents, bandeau commun de l'Intelligence Lab, Horloge des places repliée quand aucune place n'est en séance ;
- remarques écartées par la règle D0 : listes natives, images d'archive, démos exclues par défaut, couleurs Acheter / Vendre, Aperçu par rôle hors du menu, Modèles IA ouvert sur « Entraîner », nombres des pastilles de Marchés.

La grille indique les constats par vue et la version des captures. Le seuil global reste ouvert.

## Avant / après

La mesure locale du 16/12 rapporte une médiane de 301 px pour le haut de l'objet principal à 1 366 × 768, contre 426 px dans EXT-242. À cette taille, 29 pages sur 31 placent leur objet principal avant 360 px et 23 tiennent en deux écrans. Les mesures Lighthouse et la confirmation sur le commit fusionné restent à produire.

| Sujet | Avant EXT-243 | Après intégration locale |
|---|---|---|
| Tableau de bord par défaut | Tableau de bord à onglets ; pas de Pouls, de Radar ni de prochaine étape | Financial Command Center à cinq zones pour l'apprenant ; lecture agrégée `GET /api/v1/dashboard/command-center` ; vue détaillée conservée derrière `?vue=detail` |
| Marchés | Pas d'Horloge des places commune | Horloge des places réutilisée sur `/markets` ; Radar réutilisé dans les notifications |
| Trader sans instrument | Zone vide | Portefeuille actif (positions, ordres en attente), liste de suivi |
| Arène | Pas de bande de tête | Rang, score, rendement et plus forte baisse du concours en cours en bande de tête |
| Agent IA | Page longue | Trois onglets : Configuration, Entraînements, Décisions expliquées |
| Actuariat | Parcours guidé long | Barre d'étapes compacte et repliable ; tableau des produits et résultat au premier écran |
| Modèles IA | Catalogue complet lu au premier affichage | Onglets par famille ; versions paginées par dix, actives en tête ; catalogue lu à la demande |
| Portefeuilles | Tableau des rendements en tête | Positions sous les chiffres clés ; Performance compacte à côté ; rendements dans un volet |
| Historique | Filtres hors du registre | Filtres dans la carte du registre, au-dessus du tableau |
| Stress testing | Configuration d'abord | Verdict et évolution en tête après calcul, bande de configuration dessous |
| Mes analyses | Détail pouvait rester vide | Sans choix, le détail ouvre la première analyse de la liste filtrée |
| Modèles, administratif | Barres d'outils sur plusieurs lignes | Barres d'outils d'une ligne (Utilisateurs, Journal d'audit), Aperçu par rôle au Command Center |
| Champs de date | Format du navigateur (`dd/mm/yyyy`) | Format français `jj/mm/aaaa` sur neuf champs (`DateField`) |
| Worker des calculs longs | S'arrêtait si la base tombait ; restait « healthy » | Réessaie avec délai croissant, ne bat qu'après un tour réussi ; job coupé nommé `FAILED` |
| Densité administrateur | Test intermittent sous lectures lentes | Réponses simulées retardées de 1,5 s, mesure après leur arrivée |
| Sessions de démonstration | Listes longues après certaines tâches | Fermeture des sessions nées pendant la tâche à la fin de la série, de Lighthouse, des relevés, de la charge et de l'audit |

### Le Command Center en une page

- **Pouls des marchés** : régime calculé par market-engine (`F-MKT-23` à `F-MKT-26`) à partir de la largeur, de la tendance des grands indices sur 20 séances et de la volatilité réalisée sur 20 jours ; quatre indices ; largeur, volatilité, instruments suivis ; Horloge des places.
- **Votre position** : valeur du portefeuille actif, P&L du jour, courbe face au S&P 500, exposition par classe d'actifs, liquidités, capital virtuel, VaR 95 % à un jour ; choix du portefeuille actif.
- **Radar** (`F-DSH-01`, `F-DSH-02`) : cinq événements au plus, triés par importance, avec sources et nature ; « Tout le fil » mène au centre des notifications.
- **Votre prochaine étape** (`F-DSH-03`) : ordre décidé côté serveur (leçon à reprendre, concours, analyse d'un instrument, comparaison de stratégies, stress test, répartition, analyse IA), filtré par les droits d'ouverture.
- **Espace d'intelligence** : aperçu du dernier backtest, de la dernière prédiction, des solvabilités du dernier stress test face au minimum de 10 % de la BCT et du dernier modèle publié ; exemple marqué « Exemple » en l'absence de donnée.
- **Route agrégée** : `GET /api/v1/dashboard/command-center?portfolioId=` (core-api, module `commandcenter`), avec cache de 15 s par utilisateur et par portefeuille, lectures parallèles, disjoncteur par service, échéance commune de 7 s, aucune transaction tenue pendant un appel, et aucun droit élargi (RBAC « ni plus ni moins »).
- **Pouls** : `GET /api/v1/market/command-center/pulse` (market-engine, `market:read`), calculé à partir des mesures déjà relevées, gardé 15 s, sans lecture nouvelle des bougies.

## La preuve

### Vérifications locales du 15/12/2026

Branche `integration/ext243-reprise`, commit de code `50b62429` (avant la présente mise à jour documentaire).

| Vérification | Résultat |
|---|---|
| Suite Playwright d'interface (`apps/web`) | **475 réussis, 181 sautés** |
| Parcours ciblés après correction du test de densité administrateur et de la copie de la Salle des jeux | 3 parcours ciblés réussis |
| Vitest web | **383 fichiers, 2 032 tests réussis** |
| Typecheck, lint, format web | verts (`npm run typecheck`, `npm run lint`, `npm run format:check`) |
| `services/core-api` | `./mvnw -B -q verify` vert : 1 215 tests Surefire, 0 échec, 0 erreur, 0 sauté ; `spotless:check` vert |
| `libs/jobs` | 20 tests réussis ; `ruff check`, `ruff format --check`, `mypy src tests` verts |
| `services/market-engine` | 1 526 tests réussis ; couverture du domaine 98,34 % ; Ruff et mypy verts |
| `task test:e2e:stack` | Premier passage sur la pile isolée : 302 réussites, 6 échecs, 342 ignorés, 11 non exécutés, garde de provenance à 0. Les six reprises, les trois cas de simulation bloqués et les huit tests de budget passent le 18/12. Au total, 319 cas réussis sur deux passages. |
| Latence API | 23 lectures, 40 mesures par lecture. p95 global de 57 ms, p95 maximal de 101 ms pour un seuil de 300 ms. |
| Densité | 31/31 au premier écran aux quatre tailles sur la pile isolée le 18/12. À 1 366 × 768, 23/31 tiennent en deux écrans. [Relevés et comparaison](../audit/ext243/mesure-apres.md). |
| Dali | Mesures locales du 16/12 archivées et jeu des rôles repassé à 12/12 le 17/12. |
| `public-pixels` | 2 réussis le 17/12 sur l'aperçu du build du 16/12, à confirmer sur le commit fusionné |
| Lighthouse | [Médianes mobiles et rapports](../audit/ext243/lighthouse-2026-12-18.md). 15/19 routes respectent les seuils, dont 19/19 à 100 en accessibilité. |
| `task audit:site` | Deux contrôles passent. Les groupes client et administrateur détectent des débordements sur Portefeuilles et Actuariat à 390/320 px. Les deux scénarios de reproduction passent sur l’image web reconstruite à 390 et 320 px. Reprise de l’audit complet prévue sur l’itération suivante. |
| `task demo:check` | **prêt** sur la pile de validation isolée le 18/12. |
| Captures et grille | 34 vues à chacune des deux tailles, [capture 1 920 × 1 080](captures/20-command-center-1920x1080.jpg), [grille de relecture](../audit/ext243/jury.md). Neuf vues atteignent 8 sur les quatre critères. |

**Correction de code du 15/12.** Le parcours d'interface du tableau de bord administrateur ouvre maintenant l'espace « Supervision et usage » avant de capturer les réponses lentes ; le test vérifie les mêmes 120 mots et la même lecture lente. La Salle des jeux ramène sa copie visible du premier écran à 120 mots en conservant le nom accessible complet du bouton (`Continuer au niveau 2 : La rumeur`). Ces deux corrections sont dans le commit `50b62429`.

## Ce qui reste ouvert

| Point | Résultat et reprise attendue |
|---|---|
| Audit responsive | Les reproductions Portefeuilles, Actuariat, ticket d’ordre et Supervision passent. L’audit global passe 5/5 sur l’image finale avec les parcours aux quatre largeurs. |
| Lighthouse | Les quatre pages remesurées le 20/12 atteignent les seuils. Les résultats antérieurs restent disponibles pour les routes préservées. |
| Jury et densité | 31/31 tiennent en deux écrans à 1 366 × 768. Le 23/12, les écarts de proportions relevés sur captures à cette taille sont corrigés (Stress tests publiés, fiche AAPL, Agent IA). La notation complète des quatre critères reste à faire. |
| Livraison et série finale | Série du 23/12 sur la pile isolée : 313 réussites, puis les 2 parcours corrigés et les 8 non lancés réussissent au rejeu ([résultats](../audit/ext243/serie-finale-2026-12-23/README.md)). Les retouches d'interface du 23/12 ne sont pas encore dans l'image déployée. |
| Intégration | La branche est poussée (PR 124) et la CI GitHub Actions s'exécute de nouveau. La fusion dans `main` demande une autorisation séparée. |

## Lecture frontend

Les tableaux de bord différencient clairement la décision de l’apprenant, le suivi d’une promotion et la supervision. Les tableaux utilisent une présentation cohérente pour les montants, les titres et les actions. Les badges de provenance aident à distinguer les données simulées des données officielles. Sur projecteur, plusieurs pages métier demandent encore de descendre pour terminer la tâche en cours. La grille du jury documente ces écarts vue par vue.

| Priorité | Amélioration | Bénéfice | Complexité |
|---|---|---|---|
| Haute | Rapprocher les filtres, les graphiques et les actions dans les vues instrument et Agent IA à 1 280 × 720. | Lire la provenance, la courbe et le verdict en un regard puis agir depuis le même écran. | Moyenne |
| Haute | Donner la priorité aux colonnes de décision dans Marchés, Historique et Portefeuilles. Adapter les états de détail à la largeur. | Plus de lignes utiles pour comparer les données sur projecteur. | Moyenne |
| Haute | Mesurer, à 1 280 × 720, la fin de la tâche principale sur Stratégies et Paramètres de simulation. Rapprocher les paramètres indispensables de la validation. | Lancer un test ou appliquer un mode avec un parcours plus court. | Moyenne |
| Moyenne | Rééquilibrer les tableaux de bord et les vues d’administration dont les cartes vides prennent la place de la tâche principale. | Préserver la lisibilité avec les comptes neufs comme avec des données chargées. | Moyenne |

## Questions probables du jury

**Pourquoi une route agrégée plutôt que les appels de chaque widget ?**
Pour que le Command Center tienne son budget de requêtes et son délai, sans dupliquer les règles de droits : `GET /api/v1/dashboard/command-center` agrège les lectures des modules par leurs API publiques, en parallèle, avec une échéance commune de 7 s, un cache court de 15 s et un disjoncteur par service. Une zone en panne reste vide sans casser les autres.

**Le Command Center respecte-t-il « ni plus ni moins » ?**
Oui. Chaque zone n'est lue que si le rôle la lit déjà ailleurs : portefeuille et VaR avec `portfolio:manage`, leçon avec `academy:learn`, concours avec `arena:compete`, modèle publié avec `structuring:read` ou `structuring:manage`. Les appels aux services Python partent avec le jeton de l'utilisateur ; un refus ou une absence donne une zone vide, jamais une erreur.

**D'où viennent le régime du marché, la largeur et la volatilité ?**
De mesures déjà relevées par market-engine, sans nouvelle lecture des bougies. Les formules sont écrites dans `docs/formules.md` (`F-MKT-23` à `F-MKT-26`) et testées sur des valeurs connues. Le TUNINDEX simulé ne vote jamais pour la tendance. L'écran affiche « Calculé », la source et la nature ; il ne donne aucune recommandation d'investissement.

**Comment le radar choisit-il ses événements ?**
Cinq événements au plus, triés par importance, avec deux événements du même type au plus tant que d'autres types attendent (`F-DSH-01`, `F-DSH-02`). Chaque événement a son icône, son type et sa provenance ; le stop d'un ordre stop et le stop suiveur ne sont pas lus, faute de seuil dans l'API publique des ordres.

**Pourquoi la vue détaillée existe-t-elle encore ?**
Pour ne rien perdre des blocs que les rôles voyaient avant (période, Positions, Marchés, Mes widgets), sans encombrer le premier écran. La vue détaillée est derrière le bouton « Vue détaillée » (`?vue=detail`) et ne lit ses portefeuilles qu'ouverte.

**Que se passe-t-il si la base tombe pendant un calcul long ?**
Le worker ne meurt plus sur une erreur de connexion : il attend 1, 2, 4, 8, 16 puis 30 s au plus. Il ne donne son signe de vie qu'après un tour réussi, donc le conteneur devient « unhealthy » pendant la panne. Au retour de la base, un job interrompu en plein calcul finit `FAILED` avec « base de données indisponible », au lieu d'être relancé indéfiniment.

**Le nouveau tableau de bord tient-il dans les budgets ?**
Les budgets et tests sont en place dans la branche (lecture agrégée, 8 requêtes au plus pour le tableau de bord, densité, accessibilité et parcours rôle par rôle). Ils restent à mesurer sur la pile finale reconstruite ; le rapport ne les déclare pas encore acquis.

## Fichiers et liens utiles

- ADR-110 : [`docs/decisions/ADR-110-command-center-et-pages-a-8.md`](../decisions/ADR-110-command-center-et-pages-a-8.md)
- Demande : [`docs/demandes/2026-11-29-ext243.md`](../demandes/2026-11-29-ext243.md)
- Audit du jury : [`docs/audit/ext243/jury.md`](../audit/ext243/jury.md)
- Journal : [`docs/journal-de-bord.md`](../journal-de-bord.md)
- Matrice : [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md)
- Formules : [`docs/formules.md`](../formules.md)
- Maquette : [`docs/design/ext243/maquette-command-center.dc.html`](../design/ext243/maquette-command-center.dc.html)
- Scénario de démonstration : [`docs/soutenance/scenario-demo.md`](../soutenance/scenario-demo.md)
