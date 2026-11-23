# Rapport EXT-237 et EXT-236 — Métriques du backtest, puis l'Intelligence Lab lisible

Demande : [`docs/demandes/2026-11-23-intelligence-lab-lisibilite.md`](../demandes/2026-11-23-intelligence-lab-lisibilite.md). Décisions : [ADR-104](../decisions/ADR-104-intelligence-lab-lisibilite.md). Vérification locale (ADR-032 : minutes de GitHub Actions épuisées).

- **Images de référence :** elles n'étaient pas lisibles dans la session ; le tableau qui les décrit (demande du 22/11/2026) fait foi, comme la demande le prévoit. Chaque critique s'est faite sur cette description.
- **Sous-agents :** un seul, « critique de design », relancé pour chaque passage d'une page (Stratégies : trois passages). Il ne voit que les captures avant/après et la description de la référence, jamais le code.

---

## 1. EXT-237 — Les métriques manquantes du backtest (PR #85, mergée)

| Mesure | Fiche | Où | Convention |
|---|---|---|---|
| Taux de réussite, positions gagnantes et perdantes | F-STR-13 | `market-engine/app/domain/backtest/performance.py` | une position = d'un achat à la vente qui ramène la quantité à zéro (ventes fractionnées comprises) ; une position ouverte à la fin n'est pas comptée (`hasOpenPosition`) ; un résultat nul n'est ni gagnant ni perdant |
| Gain moyen, perte moyenne, meilleure et pire position | F-STR-13 | idem | nets de tous les coûts, devise de cotation, au centime |
| Facteur de profit | F-STR-13 | idem | non défini (null) sans position perdante, jamais un grand nombre |
| Rendement de chaque mois | F-STR-10 (déjà utilisée par le rapport expliqué) | idem | de la fin du mois précédent (ou du capital) à la fin du mois ; premier et dernier mois éventuellement partiels |
| Série de drawdown | F-STR-14 | idem | une valeur par point de la courbe ; plus haut compté depuis le capital ; son maximum est `maxDrawdown` |
| Drawdown maximal | F-RSK-06 | existait | aucun champ en double |

- **Ajouts seulement.** Les mesures sont calculées au moment du backtest et gardées avec lui (`strategies[].performance`). Un backtest calculé avant porte `performance: null` : l'écran dit « Non calculé pour ce backtest ». Aucun champ existant ne change (test de contrat `test_backtest_strategies_announce_their_performance_or_null_for_older_ones`) ; client TypeScript régénéré.
- **Erreur trouvée et corrigée (ADR-104 D2).** `round_trips` (F-STR-09) retirait deux fois la fourchette et l'impact, déjà compris dans le prix exécuté. Le test `test_closed_results_add_up_to_the_change_in_value_of_a_real_run` le reproduit (il échoue sans la correction) : pour une stratégie qui finit en liquidités, la somme des résultats égale désormais valeur finale − capital. Les phrases « Meilleure et pire opération » de tous les backtests s'en trouvent un peu meilleures, et cohérentes avec la courbe.
- **Non ajoutés :** ratio de Calmar et facteur de récupération (aucune définition fixée dans le projet) ; tableau par scénario de marché (le moteur ne découpe pas un backtest en scénarios) ; P&L mensuel en devise (seul le rendement est publié).
- **Preuve sur la plateforme réelle :** un backtest KO du 02/01/2023 au 03/11/2026, par le gateway : 23 ordres = 11 positions refermées + 1 ouverte ; maximum de la série = drawdown maximal (0,124301) ; facteur de profit 1,63 = 5 × 603,59 / (6 × 307,65).
- **Vérification :** market-engine 1 471 tests (dont intégration), ruff, mypy ; lint, `npm run typecheck`, Vitest 1 842, suite d'interface 464, infrastructure 54, Dali ; images market-engine, market-jobs et core-api (`en-ligne-ext237`, retour `retour-ext237`) ; série réelle 300 réussis, 1 échec environnemental (page de connexion non chargée en 2 minutes, machine en swap, `scenarios.spec.ts`), fichier rejoué : 2 réussis ; budget de requêtes seul : 8 réussis.

---

## 2. EXT-236 — Grammaire commune (ADR-104 D6)

Les quatre pages partagent quatre pièces, sans nouveau composant de carte :

1. un **token de titre** à 28 px (`text-page`), 24 px sur téléphone ;
2. un **en-tête d'espace de travail** avec fil d'Ariane « Accueil › Intelligence Lab › page », pictogramme, titre, ligne d'objectif visible, actions à droite ;
3. des **panneaux** (`Card isPanel`) : titre à 16 px dans un bandeau séparé par un filet ;
4. des **zones** (`WorkspaceSection`) : titre à 24 px et une ligne de sous-titre au-dessus de plusieurs panneaux.

Échelle : page 28 → zone 24 → panneau 16 → libellé 12–14 px ; valeurs 20–24 px en JetBrains Mono. Aucun texte utile sous 12 px. Les autres pages et les pages publiques ne changent pas (`Card` sans `isPanel` est intact).

---

## 3. Stratégies (`/strategies`, PR `feat/ext236-strategies`)

### 3.1 Audit initial (captures du 23/11/2026, image `en-ligne-ext237`)

| Constat | Où |
|---|---|
| Titre de 44 px, aucun fil d'Ariane, page sans repère dans l'Intelligence Lab | en-tête |
| Colonne de réglages à 256 px : préréglages en trois cartes (400 px avant la première étape), étapes en boîtes imbriquées, texte des stratégies choisies coupé mot à mot | gauche |
| Colonne de robustesse très longue, qui laisse un vide de 400 px au centre | droite |
| Après la grille, cinq cartes pleine largeur à la file : la page se lit comme un document | bas |
| Titre de carte (20 px) aussi gros qu'un titre de section ; descriptions et chiffres secondaires au même poids | partout |
| État vide : un grand cadre et une image d'archive, rien à droite | sans résultat |

### 3.2 Architecture finale

Trois zones dès 1 280 px, **23 / 52 / 25 %** : réglages collants à gauche ; résultats au centre (résumé des performances, courbe de valeur, analyse complémentaire) ; à droite, gagnantes et perdantes, journal des ordres, tests de robustesse. Dessous : « Comparer et comprendre » (mesures côte à côte, puis explication et règles en deux colonnes), la barre d'état, les stratégies en direct. De 1 024 à 1 280 px : réglages 5/12, résultats 7/12, la droite sous les résultats. Sous 1 024 px : une colonne ; avec un résultat, le résultat d'abord et un bouton « Modifier les réglages ». Détail : ADR-104 D7.

### 3.3 Cinq différences visibles à l'œil nu

1. **En-tête** (toutes largeurs) : fil d'Ariane « Accueil › Intelligence Lab › Stratégies », pictogramme, titre à 28 px au lieu de 44, phrase « Concevez, testez et comparez vos stratégies sur des données historiques. », bouton « Mes backtests » à droite.
2. **Résumé des performances** (centre, 1 440) : six grands chiffres avec une ligne en mots simples (« Rendement ajusté au risque », « Perte maximale depuis un sommet »…), dont le **taux de réussite** nouveau.
3. **Analyse complémentaire** (centre, sous la courbe) : un graphique de **rendement mensuel** vert et rouge et une **courbe de drawdown** rouge sous zéro, jusque-là absents.
4. **Gagnantes et perdantes** (droite, en tête) : un anneau vert et rouge « 11 refermées », le facteur de profit, les moyennes et les extrêmes.
5. **Réglages** (gauche) : préréglages en lignes serrées, étapes numérotées dans un cercle et séparées d'un filet, plus aucune boîte imbriquée ; à vide, trois étapes au centre et « Derniers backtests » à droite.

### 3.4 Captures avant/après

`docs/rapport/captures/ext236/strategies/` : `avant-apres-vide-1440.webp`, `avant-apres-vide-390.webp`, `avant-apres-resultat-1440.webp`, `avant-apres-resultat-390.webp` (avant à gauche, après à droite, une image par largeur), `apres-resultat-1024.webp`, `apres-resultat-768.webp`, et les mots visibles (`mesures-*.json`). Aucun débordement horizontal, console sans erreur ni avertissement, aux quatre largeurs.

### 3.5 Critique de design (sous-agent, captures et référence seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 7 | 7 | **8** |
| Séparation des sections | 7 | 7 | **8** |
| Lisibilité | 6 | 6 | 7 |
| Proportions | 6 | 6 | 7 |
| Ressemblance avec la référence | 7 | 7 | 7 |

Corrigé après le passage 1 : grille élargie au centre, barre d'état en bas, sélecteur en pleine largeur, titres de zone à 24 px, descriptions des stratégies sur deux lignes, bouton de lancement sur une ligne, titre et accès aux réglages sur téléphone. Après le passage 2 : pied de formulaire qui recouvrait les préréglages sur téléphone (régression du passage 1), graphiques complémentaires trop petits côte à côte à 1 440 (pleine largeur jusqu'à 1 536 px), bulles ⓘ des grands chiffres dans le fil du libellé. Après le passage 3, sans nouvelle note (limite de trois passages) : valeurs des grands chiffres alignées (zone de libellé de hauteur fixe), colonne de droite à 25 %.

**Écart noté (§ 0.1) :** lisibilité, proportions et ressemblance restent à 7 au dernier passage noté. Ce qui les retient, selon la critique : le journal des ordres sur trois niveaux à 1 440 px, les curseurs de la colonne de gauche dont libellé et valeur passent à la ligne (`RangeField`, composant commun), mensuel et drawdown empilés à 1 440 px au lieu d'être côte à côte (choix fait après le passage 2, où côte à côte les rendait illisibles), barre d'état sur deux lignes.

### 3.6 Demandé mais sans donnée

- **Calmar, facteur de récupération, tableau par scénario** : pas de définition ou pas de calcul dans le moteur (§ 1).
- **Unité de temps (« timeframe »)** : le backtest est journalier (F-STR-03) ; aucun choix n'existe, donc aucun sélecteur.
- **Export depuis la colonne de réglages** : les exports existent là où sont les données (CSV des courbes, des mesures, du journal, des mois, du drawdown ; rapport PDF) ; rien de plus n'est inventé.
- **Comparaison multi-backtests** : elle est dans Mes analyses (onglet Backtests), où mène le bouton « Mes backtests ».

**Écart à la demande :** le titre reste « Stratégies et backtesting » au lieu de « Stratégies de trading ». Avec le nouveau titre, Dali ne trouvait plus la page pour « où sont mes résultats de backtest » : l'évaluation passait sous ses seuils (97 % et 75 à 80 %, que rien n'autorise à baisser), et le titre de navigation doit rester celui de la page (`routes.test.tsx`). Détail : ADR-104 D9. Même raison pour le terme « courbe de drawdown », retiré du glossaire : le panneau porte la bulle du drawdown maximal.

### 3.6 bis Mesures et vérification

| Mesure | Avant (EXT-232) | Après |
|---|---|---|
| Requêtes au premier affichage (`/strategies`, trader) | 7 | 8 (les derniers backtests de l'état vide), aucune 429 |
| Lighthouse téléphone, sans résultat | 96 | 97 (passages 74, 97, 98), accessibilité 100, CLS 0 |
| Lighthouse téléphone, avec un résultat | 95 | 97 (passages 73, 97, 97), accessibilité 100, CLS 0 |
| Mots visibles à 1 440 px, sans résultat (prose) | 372 (309) | 417 (339) : les trois étapes de l'état vide et la liste des derniers backtests |
| Mots visibles à 1 440 px, avec un résultat (prose) | 1 124 (760) | 1 283 (852) : les lignes en mots simples des grands chiffres et les trois nouveaux panneaux |

Vérification (ADR-032, sans CI) sur `b2c49f84` : lint, `npm run typecheck`, Vitest 1 850 (complet), suite d'interface 464, infrastructure 54 (corpus régénéré), core-api Glossaire et Dali (évaluation 97,0 / 80,0 / 80,0 %, identique à `main`) ; images web et core-api (`en-ligne-ext236s`, retour `retour-ext236s`) ; série réelle **309 réussis**, 0 échec. Console sans erreur ni avertissement, aucun débordement à 390 px.

### 3.7 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `market-engine/tests/domain/backtest/test_explanation.py` | calcul corrigé (F-STR-09, ADR-104 D2) : +96 → +98, −54 → −52, prix moyens 100,20 → 100,10 et 105,20 → 105,10 ; l'exemple est réécrit au prix exécuté |
| `StrategiesPage.test.tsx` « une erreur dans une section repliée » | libellé changé : l'étape « Capital et frais » est passée de 3 à 4 (ordre demandé) |
| `StrategiesPage.test.tsx`, `stubStrategies` | une réponse simulée ajoutée pour la nouvelle lecture des derniers backtests (état vide) |
| `src/test/fake-strategies.ts` | `performance: null` : un backtest d'exemple calculé avant EXT-237 |

Ajoutés : `test_performance.py` (7), test de contrat, test d'intégration (ancien backtest → null) ; Vitest « montre le taux de réussite, les mois, le drawdown et les positions… », `signedTicks` (3), aire remplie vers zéro (1). Aucun test supprimé, affaibli ou sauté.

---

## 4. Agent IA (`/ai-agent`, PR `feat/ext236-agent-ia`)

### 4.1 Audit initial (captures du 23/11/2026, image `en-ligne-ext236s`)

| Constat | Où |
|---|---|
| Titre de 44 px ; « Comprendre l'agent » prend une bande pleine largeur avant le travail | en-tête |
| Colonne de gauche : méthode tronquée (« PPO : apprend une f… »), grand vide sous la liste | gauche |
| Verdict en petite pastille à côté d'une phrase : il ne domine pas | centre |
| Tableau comparatif caché sous la courbe (« Voir les données »), sept colonnes | centre |
| Fiche du modèle : neuf blocs de texte à la file dans une colonne de 300 px | droite |
| Journal puis explication : longue page | bas |

### 4.2 Architecture finale

Trois zones dès 1 280 px, **22 / 52 / 26 %** (20 % essayé : instrument et méthode coupés) : entraînement et entraînements précédents à gauche ; au centre, le verdict, les résultats comparatifs (tableau inversé puis courbes), le cours et les décisions (460 px), le comportement par régime ; à droite, performance face aux références, fiche du modèle (configuration technique repliée), explicabilité, limites. Dessous : journal des décisions puis explication de la décision choisie, et « Pour aller plus loin » (comprendre l'agent, méthode et sources). Sur téléphone : une colonne, formulaire en tête (le déplacer après l'entraînement, lu après le premier affichage, faisait sauter la page : CLS 0,338, Lighthouse 80), comparaison en une carte par mesure. Détail : ADR-104 D10.

### 4.3 Cinq différences visibles à l'œil nu

1. **En-tête** (toutes largeurs) : fil d'Ariane, pictogramme, titre à 28 px, phrase « Entraînez et évaluez un agent de trading sur des données historiques. » et bandeau pleine largeur « Simulation : capital virtuel, aucune exécution réelle. Aide à la décision et à l'analyse — ne constitue pas un ordre de trading. »
2. **Verdict** (haut du centre) : « Ne bat pas sa référence sur le test » en bandeau orange pleine largeur, 16 px, avec icône, à la place d'une petite pastille.
3. **Résultats comparatifs** (centre) : le tableau vient d'abord, mesures en lignes et l'agent et ses deux références en colonnes, entier sans défilement ; les courbes dessous.
4. **Droite** : fiche du modèle courte (méthode, données, entraînement, test, version), « Configuration technique » repliée, nouveaux panneaux « Explicabilité » (SHAP, LIME en une phrase) et « Ses limites ».
5. **Cours et décisions** plus grand (460 px au lieu de 360) ; barres de temps investi par régime ; « Comprendre l'agent » passé en bas de page.

### 4.4 Captures avant/après

`docs/rapport/captures/ext236/agent-ia/` : `avant-apres-1440.webp`, `avant-apres-390.webp` (avant à gauche, après à droite), `apres-1024.webp`, `apres-768.webp`, mots visibles (`mesures-*.json`). Aucun débordement horizontal, console sans erreur ni avertissement, aux quatre largeurs.

### 4.5 Critique de design (sous-agent, captures et référence seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 7 | 7,5 | 7,5 |
| Séparation des sections | 7 | 7 | 7,5 |
| Lisibilité | 6 | 6,5 | 5,5 |
| Proportions | 6 | 7 | 7 |
| Ressemblance avec la référence | 7 | 7,5 | 7,5 |

Corrigé après le passage 1 : tableau comparatif inversé (il débordait), verdict en ligne pleine largeur, bougies à 460 px, méthode au nom court, bandeau pleine largeur, « Pour aller plus loin ». Après le passage 2 : comparaison en cartes sur téléphone (régression), libellés de mesures, avertissement de la carte du verdict réduit, « Méthode et sources » rangé. Le passage 3 a relevé une régression de ma correction (libellés sur une ligne : la troisième colonne débordait à 1 440 px, d'où le 5,5) : corrigée après lui (libellés qui passent à la ligne, bulle dans le fil du texte), vérifiée sur capture, sans nouvelle note.

**Écart noté (§ 0.1) :** aucun critère n'atteint 8. Ce qui reste, selon la critique : libellés sur trois lignes dans « Face à ses références » (barres du composant commun), instrument sur deux lignes et repli centré dans la colonne de gauche (composants communs), vide du graphique SHAP et ligne coupée du journal (composants communs à d'autres pages), centre jugé pas assez dominant. Les modifier aurait touché d'autres pages hors de cette PR.

### 4.6 Demandé mais sans donnée

- Courbes d'entraînement (récompense, perte), liste d'épisodes : l'API ne les fournit pas (ADR-103 D8).
- « Nombre de seeds » : une seule graine, dite par la fiche (« graine … ») et les limites ; validation glissante : absente, dite par les limites (lues dans l'entraînement réel, `limits_of`).
- Volume dans l'entraînement : lu au moteur de marché, comme avant.

### 4.7 Mesures et vérification

| Mesure | Avant | Après |
|---|---|---|
| Requêtes au premier affichage (`/ai-agent`, trader) | 9 | 9, aucune 429 |
| Lighthouse téléphone | 92 à 98 (EXT-233) | 97 (passages 75, 98, 97), accessibilité 100, CLS 0 |
| Mots visibles à 1 440 px (prose) | 985 (766) | 920 (714) |

Vérification (ADR-032, sans CI) : lint, `npm run typecheck`, Vitest 1 850, suite d'interface 464, infrastructure 54 (corpus régénéré), Dali 97,0 / 80,0 / 80,0 % avec le nouvel objectif (identique à `main`) ; images web et core-api (`en-ligne-ext236a`, retour `retour-ext236a`) ; série réelle **300 réussis**, 1 échec externe (`ENOTFOUND www.ecb.europa.eu`, DNS local : `dig` répond juste après), fichier rejoué : 3 réussis, budget de requêtes seul : 8 réussis. Après le correctif du téléphone (image web reconstruite) : parcours de l'agent, réactivité, états d'écran et audit du site 42 réussis, budget de requêtes 8 réussis.

### 4.8 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `AiAgentPage.test.tsx` « montre la fiche du modèle et ses limites » | contenu déplacé : récompense et coûts repliés sous « Configuration technique » (on l'ouvre) ; « Temps investi » devient une ligne du tableau inversé, plus une colonne |
| `AiAgentPage.test.tsx` « explique la dernière décision… » | « LIME » est aussi écrit dans le nouveau panneau « Explicabilité » : la recherche se fait dans la région de l'explication |

Aucun test supprimé, affaibli ou sauté.

---

## 5. Mes analyses (`/my-analyses`, PR `feat/ext236-mes-analyses`)

### 5.1 Audit initial (captures de fin d'EXT-234, état en ligne jusqu'à cette PR)

| Constat | Où |
|---|---|
| Titre de 44 px et grande vignette d'archive : l'en-tête prend de la place sans rien dire | en-tête |
| Historique en tableau de six colonnes dans 7/12 : titres sur quatre lignes, colonnes serrées | gauche |
| Trois boutons d'export, une légende et un repli empilés sous la liste | gauche |
| Aperçu : une ligne de faits sans intitulés, petits groupes encadrés, même poids partout | droite |

### 5.2 Architecture finale

« Toutes » en **34 / 66 %** dès 1 280 px : panneau « Historique » (recherche d'abord, type et statut, période ; liste à deux colonnes, analyse ouverte marquée ; export CSV de la liste) et détail de l'analyse choisie, collant (titre à 20 px, actions dans le bandeau, en-tête d'objet étiqueté, onglets selon le contenu, résultat principal en grands chiffres). Sous les deux colonnes, « Exports détaillés » (export, dictionnaire). Les onglets de catégories ne changent pas. Sur téléphone : une colonne, l'historique puis le détail. Détail : ADR-104 D11.

### 5.3 Cinq différences visibles à l'œil nu

1. **En-tête** : fil d'Ariane, pictogramme, titre à 28 px, phrase « Retrouvez, consultez et exportez vos travaux d'analyse. », pastille « 2 analyses » ; la vignette d'archive a disparu.
2. **Historique** (gauche, 1 440) : un panneau titré, la recherche en premier, une liste de deux colonnes où chaque titre tient sur une ou deux lignes, avec « type · instrument · date » et le statut dessous.
3. **Analyse ouverte** (liste) : un filet émeraude et un titre en semi-gras la désignent.
4. **Détail** (droite) : le titre de l'analyse à 20 px, un en-tête d'objet à intitulés (type, instrument et fiche, calculée le, statut, origine), puis les onglets « Vue d'ensemble » et « Paramètres ».
5. **Résultat principal** : en grand chiffre sur fond clair (« Agent PPO +22,9 % »), ses références plus petites à côté ; les exports détaillés sont descendus sous les deux colonnes, dans une zone titrée.

### 5.4 Captures avant/après

`docs/rapport/captures/ext236/mes-analyses/` : `avant-apres-1440.webp`, `avant-apres-390.webp`, `apres-1024.webp`, `apres-768.webp`, mots visibles. L'« avant » est la capture de fin d'EXT-234 (`docs/rapport/captures/intelligence-lab/apres/`), état en ligne jusqu'à cette PR. Aucun débordement horizontal, console sans erreur ni avertissement.

### 5.5 Critique de design (sous-agent n° 3, captures et référence seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 6 | 7 | 6 |
| Séparation des sections | 6 | 6 | 7 |
| Lisibilité | 5 | 7 | 7 |
| Proportions | 4 | 6 | 6 |
| Ressemblance avec la référence | 6 | 7 | 7 |

Corrigé après le passage 1 : liste à deux colonnes, analyse ouverte marquée, exports détaillés sous les deux colonnes, période en pleine largeur, titre du détail à 20 px, résultat principal mis en avant. Après le passage 2 : hauteurs alignées, zone « Exports détaillés », sélection renforcée. Le passage 3 a jugé ces deux derniers choix contre-productifs (titre d'exports plus fort que le détail, vide dans la carte étirée, fond de sélection mal découpé) : corrigés après lui, sans nouvelle note (titre de 16 px sous un filet, détail à sa hauteur et collant, sélection par filet et semi-gras, sous-titre en double retiré).

**Écart noté (§ 0.1) :** aucun critère n'atteint 8. Restent, selon la critique : filtres hauts et forts (champs communs à toute l'application), bordure du tableau dans le panneau (composant commun), pagination absente (la liste du compte de démonstration tient sur une page ; le composant pagine au-delà de 10 lignes), exports non regroupés dans l'en-tête du détail, téléphone (filtres au premier écran, rangée « Aperçu » des cartes, onglets de catégories coupés sans fondu).

### 5.6 Demandé mais sans donnée

- Onglets « Résultats » et « Données et détails » distincts de la vue d'ensemble : les résumés n'ont pas d'autre contenu que les groupes déjà montrés.
- Graphique dans le détail : les résumés ne portent aucune série ; le résultat complet, graphique compris, s'ouvre par « Rouvrir » (ADR-103 D11).
- Menu d'exports dans l'en-tête : l'export de la liste appartient au composant de tableau commun.

### 5.7 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `MyAnalysesPage.test.tsx` « montre à côté de l'historique l'aperçu… » | contenu déplacé : les réglages sont dans l'onglet « Paramètres » du détail (on l'ouvre). Le test a aussi révélé un défaut, corrigé : l'onglet choisi restait actif pour l'analyse suivante, qui ne l'avait pas, et le détail s'affichait vide |

Aucun test supprimé, affaibli ou sauté.

### 5.8 Mesures et vérification

| Mesure | Avant (EXT-234) | Après |
|---|---|---|
| Requêtes au premier affichage (`/my-analyses`, trader) | 7 | 7, aucune 429 |
| Lighthouse téléphone | 98 | 97 (passages 73, 98, 97), accessibilité 100, CLS 0 |
| Mots visibles à 1 440 px (prose) | 467 (404) | 472 (414) |

Vérification (ADR-032, sans CI) : lint, `npm run typecheck`, Vitest 1 850 (un passage groupé : `LoginPage.test.tsx` en échec sous charge, 5 réussis seul), suite d'interface 464, infrastructure 54, Dali 97,0 / 80,0 / 80,0 % avec le nouvel objectif ; images web et core-api (`en-ligne-ext236m`, retour `retour-ext236m`) ; série réelle **300 réussis**, 1 échec environnemental (`ERR_NETWORK_CHANGED`, `stress-testing.spec.ts`), fichier rejoué : 7 réussis ; budget de requêtes seul : 8 réussis.
