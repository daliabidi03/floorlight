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

---

## 6. Structuration (`/structuring`, PR `feat/ext236-structuration`)

### 6.1 Audit initial (captures de fin d'EXT-235, état en ligne jusqu'à cette PR)

| Constat | Où |
|---|---|
| Titre de 44 px, onglets de taille normale, discrets | en-tête |
| La construction d'un modèle est une fenêtre modale : pas d'espace de travail, pas d'aperçu | portefeuilles |
| Carte du modèle : grand vide sous les pastilles, le choix de la répartition loin du graphique qu'il pilote | portefeuilles |
| Cartes à titres de 20 à 24 px, même poids que la page | partout |

### 6.2 Architecture finale

En-tête à fil d'Ariane, titre demandé « Structuration financière » (Dali vérifié). Onglets métier agrandis (`Tabs isLarge`, même style) : Portefeuilles modèles, Politiques, Produits structurés, **Construire un modèle** (gestion seulement), Méthode ; l'onglet ouvert dans l'adresse. Portefeuilles : comparaison des modèles, puis modèle ouvert (paramètres, publication, pastilles du risque) et répartition (choix de la dimension, anneau, barre empilée, lignes). Construire un modèle : étapier qui marque l'étape en cours, paramètres à gauche (40 %), aperçu à droite (60 %, collant) avec la validation du total et l'anneau des parts saisies ; l'enregistrement ramène aux portefeuilles. Détail : ADR-104 D12.

### 6.3 Cinq différences visibles à l'œil nu

1. **En-tête** : fil d'Ariane, pictogramme, « Structuration financière » à 28 px et la phrase « Construisez et consultez des modèles de portefeuille et des produits structurés. »
2. **Onglets** agrandis (16 px, soulignement épais) et un onglet nouveau, « Construire un modèle ».
3. **Construire un modèle** : à la place d'une fenêtre, un espace en deux colonnes, les cinq étapes en tête (l'étape en cours marquée), les paramètres à gauche et l'aperçu à droite.
4. **Aperçu de la répartition** : bandeau vert « Total de 100 % : le modèle peut être construit. », anneau et barre empilée des parts saisies, mis à jour pendant la saisie.
5. **Modèle ouvert** : panneaux à bandeau ; le choix « Secteur, Zone, Classe… » est passé dans le panneau de répartition, qu'il pilote.

### 6.4 Captures avant/après

`docs/rapport/captures/ext236/structuration/` : `avant-apres-portefeuilles-1440.webp` et `-390.webp` (un modèle ouvert ; l'« avant » est la capture de fin d'EXT-235, avec le modèle d'exemple de l'époque, effacé depuis par le nettoyage des séries : un modèle d'exemple a été recréé par l'API pour l'« après »), `avant-apres-construction-1440.webp` et `-390.webp` (avant : l'onglet des portefeuilles, la construction n'étant qu'une fenêtre ; après : l'onglet « Construire un modèle » rempli, AAPL 40 %, KO 35 %, XOM 25 %), `apres-portefeuilles-1024.webp`, `-768.webp`. Aucun débordement horizontal, console sans erreur ni avertissement. Un trait bleu sur la capture pleine page à 390 px est un élément fixe de l'en-tête déplacé par la capture : absent de la capture de l'écran visible.

### 6.5 Critique de design (sous-agent n° 3, captures et référence seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 6 | 7 | 7 |
| Séparation des sections | 7 | 7 | **8** |
| Lisibilité | 7 | 7 | 7 |
| Proportions | 5 | 5 | 6 |
| Ressemblance avec la référence | 6 | 6 | 6 |

Corrigé après le passage 1 : bouton de construction secondaire, choix de la répartition dans son panneau, étapier qui marque l'étape en cours, message du total vide. Après le passage 2 : carte du modèle à sa hauteur naturelle (elle s'étirait), sélecteur à la largeur de son contenu, titre « Modèles », « Détail » sous un filet.

**Écart noté (§ 0.1) :** l'étapier ne distingue pas les étapes franchies (composant commun `StepChain`), la validation est dite à deux endroits (près des champs et en tête de l'aperçu), un vide reste sous l'aperçu et sous la carte du modèle, les pastilles du risque s'alignent mal, et le téléphone garde ses troncatures (tableau, onglets, légende).

### 6.6 Demandé mais sans donnée

- Grecques, payoff dessiné, PDF de l'allocation, profil d'investisseur : non calculés (ADR-103 D14).
- « Conditions » des politiques : les politiques ont des cibles par dimension (montrées telles quelles), aucune règle n'est inventée.
- « Enregistrer / charger / envoyer » de l'image : l'enregistrement est « Construire le modèle », le chargement est le choix dans la comparaison ; aucune autre action n'existe.

### 6.7 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `StructuringPage.test.tsx` « construit un modèle… » | contenu déplacé : le formulaire est dans l'onglet (région « Paramètres du modèle ») et plus dans une fenêtre ; le test vérifie aussi l'aperçu |
| `e2e/structuring.spec.ts` | même déplacement (région au lieu de fenêtre) |
| `useStartupReads.test.tsx` | libellé changé : titre « Structuration financière » |

Ajouté : `draft-allocation.test.ts`. Aucun test supprimé, affaibli ou sauté.

### 6.8 Mesures et vérification

| Mesure | Avant (EXT-235) | Après |
|---|---|---|
| Requêtes au premier affichage (`/structuring`, analyste) | 6 | 6, aucune 429 |
| Lighthouse téléphone | 99 (trader et analyste) | 99 (analyste, passages 78, 99, 99), 98 (trader), accessibilité 100, CLS 0 |
| Mots visibles à 1 440 px, portefeuilles (prose) | — (autre modèle d'exemple) | 138 (104) |

Vérification (ADR-032, sans CI) : lint, `npm run typecheck`, Vitest 1 851, suite d'interface 464, infrastructure 54 (corpus régénéré), Dali 97,0 / 80,0 / 80,0 % avec le titre « Structuration financière » ; images web et core-api (`en-ligne-ext236t`, retour `retour-ext236t`) ; série réelle **300 réussis**, 1 échec : le second parcours de `structuring.spec.ts` ouvrait encore la fenêtre de construction (ma recherche dans `e2e/` s'était arrêtée à la première occurrence) ; corrigé (contenu déplacé), fichier rejoué : 2 réussis ; budget de requêtes seul : 8 réussis.

---

## 7. Synthèse

### 7.1 Composants réutilisés et modifiés

| Composant | Changement | Pages | Ailleurs |
|---|---|---|---|
| `styles/global.css` | token `--text-page` (28 px) | les quatre | aucun |
| `PageHeader` / `WorkspaceHeader` | `isCompactTitle` / `isCompact` (28 px, pictogramme masqué sur téléphone) | les quatre | inchangé sans l'option |
| `Card` / `ChartCard` | `isPanel` (bandeau titré, filet), `hasLargeTitle`, `hasSingleBubble` sur `ChartCard` | les quatre | inchangé sans l'option |
| `WorkspaceSection` (nouveau) | zone titrée à 24 px au-dessus de plusieurs panneaux | Stratégies, Agent IA | — |
| `Tabs` | `isLarge` (variante agrandie, même style, ADR-049 D1) | Structuration | classes par défaut identiques |
| `ColumnChart` | `isSigned`, marge gauche à la taille des graduations | Stratégies | marge plus juste partout (les graduations positives ne changent pas) |
| `LineChart` | `area.fillsTo` | Stratégies | inchangé sans l'option |
| `PriceChart` | `priceHeight` | Agent IA | 360 px par défaut |
| `CollapsibleSection` | étapes à filets, numéro en cercle | Stratégies (seul usage) | — |
| `DataTable`, `DonutChart`, `StepChain`, `SegmentedControl`, `InfoBubble`, `TermLabel`, `MoreDetails`, `DataBadge` | réutilisés tels quels | les quatre | — |

### 7.2 Réactivité (1 440, 1 024, 768, 390 px)

| Page | 1 440 | 1 024 | 768 | 390 |
|---|---|---|---|---|
| Stratégies | 23 / 52 / 25 | réglages 5/12, résultats 7/12, droite dessous | une colonne | une colonne, résultat d'abord, « Modifier les réglages » |
| Agent IA | 22 / 52 / 26 | gauche 5/12, centre 7/12, droite dessous | une colonne | une colonne, formulaire d'abord (CLS) ; comparaison en cartes |
| Mes analyses | 34 / 66 | historique puis détail | idem | idem |
| Structuration | portefeuilles 5/12 – 7/12 ; construction 40 / 60 | empilé | empilé | empilé |

Aucun débordement horizontal à 390 px sur les quatre pages (mesuré par le script de captures), console sans erreur ni avertissement aux quatre largeurs. Les tableaux larges défilent dans leur cadre.

### 7.3 Accessibilité

- Lighthouse accessibilité **100** sur les quatre pages.
- Suite d'interface (464 tests, dont les audits axe et l'audit de texte : phrases ≤ 15 mots, libellés ≤ 3 mots, textes ≥ 12 px, interlignes ≥ 1,4, aucun chevauchement) verte à chaque PR.
- Couleur jamais seule : signes et flèches sur les rendements, mots sur le verdict, lettres A/V sur les décisions, filet et semi-gras sur l'analyse ouverte.
- Graphiques nommés (`aria-label`) avec leurs données en tableau et leur CSV ; colonnes et graphique en drawdown navigables au clavier ; focus visible inchangé.

### 7.4 Lighthouse téléphone et requêtes (plateforme réelle, compte trader ou analyste)

| Page | Lighthouse avant | après | requêtes au premier affichage, 429 |
|---|---|---|---|
| Stratégies (sans résultat) | 96 | 97 | 8, 0 |
| Stratégies (résultat) | 95 | 97 | — |
| Agent IA | 92 à 98 | 97 | 9, 0 |
| Mes analyses | 98 | 97 | 7, 0 |
| Structuration | 99 | 99 (analyste), 98 (trader) | 6, 0 |

### 7.5 Fonctionnalités conservées

Les inventaires de l'ADR-103 (D1, D6, D9, D12) ont été rejoués page par page : rien n'est retiré. Les parcours métier de l'ADR-103 passent sur la plateforme réelle à chaque série (`strategies.spec.ts`, `trading-agent.spec.ts`, `my-analyses.spec.ts`, `structuring.spec.ts` compris). RBAC inchangé : aucune permission ajoutée ni retirée ; l'onglet « Construire un modèle » n'existe que pour `structuring:manage`, comme l'ancien bouton. Pages publiques identiques au pixel près (`public-pixels.spec.ts` vert dans chaque suite d'interface).

### 7.6 Demandé mais sans donnée (récapitulatif)

| Demandé | Pourquoi absent |
|---|---|
| Ratio de Calmar, facteur de récupération | aucune définition fixée dans le projet (EXT-237, ADR-104 D4) |
| Tableau par scénario de marché (backtest) | le moteur ne découpe pas un backtest en scénarios |
| Unité de temps du backtest | le backtest est journalier, aucun choix n'existe |
| Courbes d'entraînement, épisodes (agent) | l'API ne les fournit pas (ADR-103 D8) |
| Plusieurs graines, validation glissante | absentes du modèle réel : dites par ses limites, lues dans l'entraînement |
| Onglets « Résultats » et « Données » distincts, graphique au détail (Mes analyses) | les résumés n'ont pas d'autre contenu ni de série |
| Grecques, payoff dessiné, PDF d'allocation (Structuration) | non calculés (ADR-103 D14) |
| « Conditions » des politiques | les politiques ont des cibles par dimension, montrées telles quelles ; aucune règle inventée |

### 7.7 Limites et écarts notés

- **Seuil de 8 non atteint partout** (§ 0.1) : Stratégies 8/8/7/7/7, Agent IA 7,5/7,5/5,5/7/7,5 (régression corrigée après le dernier passage), Mes analyses 6/7/7/6/7, Structuration 7/8/7/6/6. Les défauts restants touchent surtout des composants communs (journal, SHAP, filtres, tableaux, étapier, barres), dont la modification sortait du périmètre de chaque PR, et le téléphone.
- **Titre de Stratégies** : « Stratégies et backtesting » gardé (évaluation de Dali), ADR-104 D9.
- **Glossaire** : « courbe de drawdown » non ajouté ; SHAP et LIME sans bulle dans le panneau « Explicabilité » (fiches incomplètes au regard du test EXT-77).
- **Mots visibles** : en hausse sur Stratégies (nouvelles mesures) et en baisse sur l'Agent IA.
- **Captures de rôles** committées par erreur dans deux commits de documentation (journal du 23/11).
- **CI** à rejouer sur les PR #85 à #89 dès le retour des minutes (ADR-032).
- **Instabilités sous charge** (pas de la mission) : `GlobalSearch.test.tsx` et `LoginPage.test.tsx` ont échoué une fois chacun dans un passage groupé de Vitest, et réussi seuls ; dans les séries réelles, une coupure DNS (`www.ecb.europa.eu`), une coupure réseau (`ERR_NETWORK_CHANGED`) et une page de connexion trop lente (swap) ont été rejouées avec succès.

### 7.8 Questions probables du jury

1. **« Pourquoi le taux de réussite n'est-il pas calculé dans le navigateur ? »** Une formule côté interface échapperait aux fiches de `docs/formules.md` et aux tests du moteur ; elle est calculée une fois, dans market-engine, à partir du journal des ordres, et testée sur un exemple fait à la main (F-STR-13).
2. **« Comment comptez-vous une opération quand une vente est fractionnée ? »** Une position va d'un achat à la vente qui ramène la quantité à zéro : les ventes fractionnées forment une seule position ; une position ouverte à la fin n'est pas comptée, et l'écran le dit.
3. **« Vous avez modifié un calcul existant (F-STR-09) : pourquoi ? »** Il retirait deux fois la fourchette et l'impact ; un test le prouve (somme des résultats ≠ variation de la valeur) et échoue sans la correction.
4. **« Pourquoi l'agent est-il présenté comme battu par sa référence ? »** Parce qu'il l'est sur la période de test : le verdict suit la même règle que la phrase « À retenir », il n'est jamais caché.
5. **« Pourquoi ne pas avoir pris le titre demandé pour Stratégies ? »** Il faisait passer l'évaluation de Dali sous son seuil ; baisser un seuil pour faire passer une page est interdit (règle 12).
6. **« Comment prouvez-vous que la refonte n'a rien cassé ? »** Inventaire avant/après rejoué, quatre séries réelles complètes (≈ 300 parcours chacune), suite d'interface, Vitest, Dali, Lighthouse et requêtes mesurés avant et après.
7. **« Pourquoi un sous-agent pour juger le design ? »** Pour un regard qui ne voit que les captures et la référence, pas le code : ses notes sont rapportées telles quelles, écarts compris.
