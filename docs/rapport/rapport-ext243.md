# EXT-243 — Financial Command Center et toutes les pages à 8 sur 10

> Demande : [`docs/demandes/2026-11-29-ext243.md`](../demandes/2026-11-29-ext243.md) · Décisions : [ADR-110](../decisions/ADR-110-command-center-et-pages-a-8.md) · Audit du jury : [`docs/audit/ext243/jury.md`](../audit/ext243/jury.md) · Maquette : [`docs/design/ext243/maquette-command-center.dc.html`](../design/ext243/maquette-command-center.dc.html) · Journal : [`docs/journal-de-bord.md`](../journal-de-bord.md).
>
> **Mise à jour du 15/12/2026.** Ce rapport consigne l'intégration locale sur la branche `integration/ext243-reprise` (commit de code `50b62429`). Il ne remplace pas la preuve finale sur la pile reconstruite : la mission EXT-243 reste **en cours**.

## Ce que je dois savoir

- **Ce qui est intégré localement.** Les parties B (Financial Command Center), C (pages salle, labs, administration), D (worker résilient, densité fiable, sessions de démonstration fermées) et les corrections associées sont fusionnées dans `integration/ext243-reprise`. Les parties P (avertissements Java) et A (système visuel, champs de date) sont déjà sur `main` (PR #120 et #121).
- **Le Command Center.** `/dashboard` ouvre un écran à cinq zones pour l'apprenant — Pouls des marchés, Votre position, Radar, Votre prochaine étape, Espace d'intelligence — et un écran adapté aux autres rôles. La vue détaillée précédente reste derrière « Vue détaillée » (`?vue=detail`). Le Pouls et le Radar sont réutilisés sur `/markets` et dans les notifications.
- **Ce qui a changé dans les pages.** Trader sans instrument montre le portefeuille actif ; l'Arène a sa bande de tête ; l'Agent IA passe à trois onglets ; l'Actuariat a une barre d'étapes repliable ; les Modèles IA sont paginés par dix ; Portefeuilles, Historique, stress testing, Mes analyses, Utilisateurs, Journal d'audit, Données IA et Aperçu par rôle appliquent les décisions d'ADR-110 C1 et C2.
- **Le worker et les tests.** Le worker des calculs longs réessaie (1 à 30 s) quand la base est indisponible, ne bat plus avant un tour réussi et laisse un job coupé finir `FAILED` (« base de données indisponible ») au retour de la base. Le test de densité du tableau de bord administrateur attend ses lectures simulées avant de mesurer.
- **La preuve locale est partielle.** Les tests unitaires, Java, Python et la suite Playwright d'interface sont verts sur la branche locale. En revanche, la pile Docker locale tourne encore sur des images antérieures à l'intégration : `task test:e2e:stack`, Lighthouse, `public-pixels`, `task audit:site`, l'évaluation Dali et la mesure finale de densité ne sont pas encore rejoués sur la pile finale.
- **Démonstration locale prête.** `task seed` relancé le 15/12 sur la pile locale a recréé les exemples manquants (analyse de l'agent pour `Trader (démo)`, partie de scénario pour `Formateur (démo)`) ; `task demo:check` est **prêt** sur cette pile locale (images antérieures à l'intégration). Il faudra le reconfirmer sur la pile finale reconstruite, en relançant le seed idempotent si besoin.
- **Le jury n'a pas encore atteint son seuil partout.** ADR-110 C3 consigne 3 pages à 8 sur les quatre critères et 3 pages à un point du seuil. La grille page par page n'est pas archivée et le seuil « 8 sur chaque critère, sur chaque page » reste à démontrer sur les captures finales.
- **Ce qu'il ne faut pas montrer.** Les captures et chiffres antérieurs à la preuve finale, une pile lancée depuis des images anciennes, ou `task demo:check` tant qu'il n'écrit pas « prêt » sur la pile finale. Ne pas présenter une page sous 8 comme validée par le jury.
- **À faire avant de déclarer la mission close.** Fusionner la branche après revue, reconstruire et mettre en ligne la pile finale, exécuter la série réelle complète d'un seul tenant, la garde de provenance, la densité aux quatre tailles, Lighthouse (17 pages, accueil, Modèles IA), `public-pixels`, `task audit:site`, Dali et `task demo:check` ; reconfirmer `task demo:check` « prêt » sur la pile finale (déjà prêt localement le 15/12) ; produire la grille finale du jury et la capture 1 920 × 1 080. Les gestes opérationnels déjà suivis (mot de passe Redis, sessions de démonstration, charge et disque) restent valables.

## Notes du jury

Le détail disponible est dans [`docs/audit/ext243/jury.md`](../audit/ext243/jury.md). En résumé :

- 31 pages et les tableaux de bord de rôle notés quatre fois, captures seules, à 1 366 × 768 et 1 280 × 720 ;
- **3 pages à 8 ou plus sur les quatre critères** (2 à la première notation) ;
- **3 pages à un point du seuil** ;
- corrections communes : un seul bouton plein par écran, variations signées et fléchées, barre latérale sans demi-ligne, compteurs cohérents, bandeau commun de l'Intelligence Lab, Horloge des places repliée quand aucune place n'est en séance ;
- remarques écartées par la règle D0 : listes natives, images d'archive, démos exclues par défaut, couleurs Acheter / Vendre, Aperçu par rôle hors du menu, Modèles IA ouvert sur « Entraîner », nombres des pastilles de Marchés.

**Limite.** La grille page par page et les captures finales manquent dans les artefacts locaux ; aucune note n'est reconstituée dans ce rapport.

## Avant / après

Les mesures chiffrées finales de densité et de Lighthouse restent à produire lors de la preuve finale. Les changements déjà intégrés, décidés par ADR-110, sont les suivants.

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
| `task test:e2e:stack` | **non lancé** : les conteneurs locaux utilisent des images antérieures à l'intégration |
| Lighthouse, `public-pixels`, `task audit:site`, Dali, mesure finale de densité | **non rejoués** sur la pile finale |
| `task demo:check` | **prêt** sur la pile locale le 15/12 après relance de `task seed` (`Trader (démo)` agent 1, `Formateur (démo)` partie de scénario 1) ; à reconfirmer sur la pile finale |

**Correction de code du 15/12.** Le parcours d'interface du tableau de bord administrateur ouvre maintenant l'espace « Supervision et usage » avant de capturer les réponses lentes ; le test vérifie les mêmes 120 mots et la même lecture lente. La Salle des jeux ramène sa copie visible du premier écran à 120 mots en conservant le nom accessible complet du bouton (`Continuer au niveau 2 : La rumeur`). Ces deux corrections sont dans le commit `50b62429`.

**Ce que cette preuve ne couvre pas.** Elle ne prouve ni le comportement de la pile Docker reconstruite avec les changements EXT-243, ni les parcours sur les images finales, ni les seuils de performance, d'audit du site, de Dali, de densité, de provenance et de démonstration. Elle ne remplace donc pas la partie E de la demande.

### Preuve finale encore attendue

1. Revue et fusion de `integration/ext243-reprise` selon la procédure du projet.
2. Reconstruction et mise en ligne de la pile finale, puis série réelle complète d'un seul tenant (`task test:e2e:stack`), avec résultat brut et garde de provenance à 0.
3. `density.spec.ts` aux quatre tailles et mesure page par page dans `docs/audit/ext243/`.
4. Lighthouse téléphone, médiane de 3, sur les 17 pages, l'accueil et Modèles IA, avec accessibilité 100 et CLS ≤ 0,1.
5. `public-pixels.spec.ts`, `task audit:site`, évaluation Dali avec ses marges.
6. `task seed` si nécessaire, puis `task demo:check` « prêt » sur la pile finale — déjà prêt sur la pile locale le 15/12 après le seed.
7. Dernière notation du jury sur les captures finales et grille page par page ; capture 1 920 × 1 080 du Command Center ; mise à jour de `docs/soutenance/scenario-demo.md`, de la liste de contrôle et du rapport.

## Ce qui reste ouvert

| # | Point | Pourquoi c'est ouvert | Action attendue |
|---|---|---|---|
| 1 | Preuve finale sur la pile reconstruite | La pile locale tourne sur des images antérieures ; la branche n'est pas encore fusionnée sur `main` | Fusionner après revue, reconstruire/mettre en ligne, puis lancer toute la liste de la preuve finale |
| 2 | Démonstration à reconfirmer sur la pile finale | `task seed` du 15/12 a recréé les exemples manquants et `task demo:check` est « prêt » sur la pile locale (images antérieures) | Reconstruire la pile finale, relancer le seed idempotent si besoin, puis reconfirmer `task demo:check` « prêt » |
| 3 | Seuil du jury non démontré sur toutes les pages | ADR-110 C3 consigne 3 pages à 8 sur les quatre critères et 3 pages à un point ; la grille page par page n'est pas archivée | Dernière itération, grille complète et captures finales dans `docs/audit/ext243/` |
| 4 | Mesures finales absentes | Densité finale, Lighthouse, audit du site, Dali, `public-pixels` et provenance ne sont pas rejoués sur les images finales | Produire les sorties et les consigner dans ce rapport et au journal |
| 5 | Captures et documents de soutenance à finaliser | La capture 1 920 × 1 080 demandée en partie E n'est pas produite dans cette reprise locale | Capturer le Command Center final et mettre à jour le scénario et la liste de contrôle |
| 6 | CI GitHub Actions | Minutes épuisées (ADR-032) | Relancer la CI quand les minutes reviennent ; la vérification locale reste la preuve temporaire |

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
