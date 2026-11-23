# ADR-104 — Intelligence Lab lisible : métriques du backtest (EXT-237) et hiérarchie visuelle des quatre pages (EXT-236)

- **Statut :** accepté le 23/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-23-intelligence-lab-lisibilite.md`](../demandes/2026-11-23-intelligence-lab-lisibilite.md)).
- **Exigences :** EXT-237 (métriques du backtest), EXT-236 (Stratégies, Agent IA, Mes analyses, Structuration).
- **Prolonge :** ADR-103 (Intelligence Lab en espaces de travail), ADR-096 (design system), ADR-049 D1 (un seul style d'onglets), ADR-021 (backtests), ADR-032 (vérification locale).

## D1 — EXT-237 : les mesures sont calculées par le moteur, une fois, et gardées avec le backtest

- **Contexte.** Le rapport EXT-232 à 235 listait comme « demandé mais sans donnée » : taux de réussite, facteur de profit, P&L mensuel, courbe de drawdown, répartition gagnants / perdants. Tout se déduit du journal des ordres et de la courbe de valeur que le moteur produit déjà.
- **Options.** (a) Calcul dans le navigateur : refusé (ADR-103 D3 : une formule côté interface échappe à `docs/formules.md` et aux tests du moteur). (b) Calcul à chaque lecture, à partir du journal stocké : tous les backtests, anciens compris, auraient leurs mesures, mais la réponse changerait de sens selon la version du code qui la relit. (c) **Calcul au moment du backtest, dans le domaine du moteur (`app/domain/backtest/performance.py`), stocké avec la stratégie (clé `performance` du JSON `backtests.strategies`)**.
- **Choix : (c).** Comme la version du modèle d'exécution, les mesures sont celles du moteur qui a fait le calcul. Un backtest enregistré avant EXT-237 n'a pas la clé : la réponse porte `performance: null`, que l'interface dit « non calculé pour ce backtest ». Aucune migration : la colonne est déjà du JSON ; aucun champ existant ne change (test de contrat `test_backtest_strategies_announce_their_performance_or_null_for_older_ones`).
- **Périmètre.** Seul le backtest d'un instrument (`BacktestService.compute`). Le trading de paires (deux jambes), les études de robustesse et les stratégies en direct ne changent pas.

## D2 — Erreur trouvée et corrigée : la fourchette et l'impact comptés deux fois dans F-STR-09

`round_trips` (rapport expliqué, EXT-34) ajoutait au coût d'un achat et retirait d'une vente le courtage **et** la fourchette et l'impact. Or le montant d'une exécution est au prix exécuté, qui les contient déjà (`simulate_execution` : prix = cours ± demi-fourchette ± impact) ; les liquidités du backtest ne retirent que le courtage. Les phrases « Meilleure et pire opération » sous-estimaient donc chaque résultat d'environ deux fois la fourchette et l'impact de l'opération.

- Test qui reproduit l'erreur : `test_closed_results_add_up_to_the_change_in_value_of_a_real_run` (une vraie simulation qui finit en liquidités : la somme des résultats doit égaler valeur finale − capital) ; il échoue sans la correction.
- Correction : seul le courtage s'ajoute au montant. L'exemple de `test_explanation.py` change en conséquence (+96 → +98, −54 → −52, prix moyens 100,20 → 100,10 et 105,20 → 105,10) ; la fiche F-STR-09 dit la correction.
- Effet visible : les phrases « Meilleure et pire opération » de tous les backtests (elles sont recalculées à la lecture) donnent des résultats un peu meilleurs, désormais cohérents avec la courbe de valeur. Aucune autre mesure ne bouge.
- Cette correction est nécessaire à EXT-237 : sans elle, « meilleure position » et la phrase du rapport sur la même page auraient divergé, ou les nouvelles mesures auraient hérité de l'erreur.

## D3 — Conventions des mesures (fiches F-STR-10, F-STR-13, F-STR-14)

- **Position** : d'un achat à la vente qui ramène la quantité à zéro ; une vente fractionnée par le volume du jour reste **une** position. Résultat net de tous les coûts (F-STR-09 corrigée).
- **Position ouverte en fin de période** : non comptée (résultat non réalisé, déjà dans la courbe) ; `hasOpenPosition` le dit. L'achat-conservation n'a donc jamais de position refermée : ses mesures de positions valent null, ce qui est vrai.
- **Résultat nul** : ni gagnant ni perdant, compté dans les positions refermées.
- **Facteur de profit** sans position perdante : non défini (null), jamais un grand nombre.
- **Rendement par mois** : celui de F-STR-10 (déjà utilisé par le rapport expliqué), publié avec la dernière séance du mois ; premier et dernier mois éventuellement partiels.
- **Série de drawdown** : une valeur par point de `equity`, même ordre, plus haut compté depuis le capital de départ, comme le drawdown maximal publié (F-RSK-06) : `max(drawdown) = metrics.maxDrawdown` (testé à l'unité et en intégration). Le drawdown maximal existait déjà : aucun champ en double.

## D4 — Ce qui n'est pas ajouté

- **Ratio de Calmar, facteur de récupération** : aucune définition fixée dans le projet (rendement annualisé ou total, période de mesure du drawdown) ; en ajouter une serait une décision de méthode, pas une déduction.
- **Tableau par scénario de marché** : le moteur ne découpe pas un backtest en scénarios ; les régimes de l'agent IA sont un autre calcul (ai-service).
- **P&L mensuel en devise** : seul le rendement mensuel (fraction) est publié ; le montant se déduirait de la valeur, mais n'a pas été demandé comme mesure distincte.

## D5 — Poids de la réponse

La série de drawdown est un tableau de nombres aligné sur `equity` (pas d'objets répétant la date), arrondi au millionième : environ 9 octets par séance, soit ~11 Ko pour 1 250 séances et une stratégie. Les montants des positions sont rendus au centime, comme la courbe.

## D6 — EXT-236 : une grammaire commune aux quatre pages, sans nouveau composant de carte

Les missions EXT-232 à EXT-235 ont été jugées trop peu visibles : même taille de titre pour une section et une carte, cartes empilées, en-tête de 44 px sans fil d'Ariane. La grammaire ajoutée tient en quatre pièces, toutes réutilisables, documentées ici plutôt que des valeurs isolées (§ 0.4 de la demande) :

| Pièce | Ce qu'elle fait | Où |
|---|---|---|
| Token `--text-page` (28 px, interligne 1,2) | titre d'un espace de travail, entre `text-xl` (24) et `text-2xl` (32), absents de l'échelle ; 24 px sur téléphone | `styles/global.css` |
| `WorkspaceHeader isCompact` | fil d'Ariane « Accueil › Intelligence Lab › page », pictogramme de 44 px (masqué sur téléphone), titre `text-page`, ligne d'objectif visible, actions à droite | `shared/ui/WorkspaceHeader.tsx`, `PageHeader isCompactTitle` |
| `Card isPanel` (et `ChartCard isPanel`) | un panneau : titre à 16 px semi-gras dans un bandeau séparé du contenu par un filet, contenu à 20 px de marge | `shared/ui/Card.tsx` |
| `WorkspaceSection` | une zone qui regroupe plusieurs panneaux : titre à 24 px, une ligne de sous-titre, panneaux en titres de niveau 3 | `shared/ui/WorkspaceSection.tsx` |

Échelle qui en résulte : page 28 px → zone 24 px → panneau 16 px → libellé 12 à 14 px ; valeurs financières 20 à 24 px en JetBrains Mono. Aucun texte utile sous 12 px (les graduations des graphiques restent à 11 px, comme partout depuis ADR-096, hors audit de texte). `Card` sans `isPanel` ne change pas : les autres pages de l'application et les pages publiques sont intactes.

Le style d'onglets reste unique (ADR-049 D1) ; une éventuelle variante est décidée avec la page qui en a besoin (Structuration, D-suivantes).

## D7 — Stratégies (EXT-236) : composition et ses arbitrages

Inventaire ADR-103 D1 rejoué : rien n'est retiré. Ce qui change de place ou d'aspect :

| Élément | Avant (EXT-232) | Après (EXT-236) |
|---|---|---|
| En-tête | titre 44 px « Stratégies et backtesting », ⓘ, objectif | fil d'Ariane, pictogramme, titre à 28 px (« Stratégies et backtesting » gardé, D9), objectif demandé visible, bouton « Mes backtests » (onglet Backtests de Mes analyses) |
| Grille | 24 / 48 / 28 % | 23 / 52 / 25 % dès 1 280 px (le centre domine) ; 22 / 53 / 25 a été essayé : à 236 px le bouton « Lancer le backtest » passait sur deux lignes |
| Réglages | carte « Backtest à lancer », préréglages en trois cartes (400 px), étapes en boîtes imbriquées qui coupaient le texte mot à mot | panneau « Réglages du backtest » ; préréglages en lignes serrées ; étapes séparées d'un filet, numéro dans un cercle ; ordre demandé : 1 stratégies, 2 instrument et période, 3 protections, 4 capital et frais (le modèle d'exécution en une ligne, son explication derrière ⓘ) ; descriptions des stratégies sur deux lignes au plus |
| Pied « Lancer le backtest » | collé partout | collé dès 1 024 px seulement : sur téléphone il recouvrait les préréglages |
| Résultat | carte du nom, 6 chiffres (dont la valeur finale) | panneau du nom et du rapport PDF, « Résumé des performances » : rendement, rendement annualisé, Sharpe, drawdown maximal, **taux de réussite** (EXT-237), transactions, chacun avec une ligne en mots simples (§ 8.1) ; la valeur finale passe dans les chiffres secondaires |
| Analyse complémentaire | absente (pas de donnée, ADR-103 D3) | zone de deux panneaux : **rendement mensuel** (colonnes signées) et **courbe de drawdown** (aire sous zéro), l'un sous l'autre jusqu'à 1 536 px, côte à côte au-delà (à 1 440 px, côte à côte, chacun n'avait que 270 px : critique n° 2) |
| Droite | journal, robustesse | **gagnantes et perdantes** (anneau, facteur de profit, gain et perte moyens, meilleure et pire position, position ouverte signalée), journal resserré, « Tests de robustesse » (titre plus court que « Peut-on croire ce résultat ? », explication repliée dans « Méthode des tests ») |
| Barre d'état | sous la grille, au milieu de la page | tout en bas de l'espace de travail, comme dans un terminal |
| Mesures, guide, explication, règles | cinq cartes pleine largeur à la file | zone « Comparer et comprendre » : le tableau des mesures, puis l'explication (7/12) et, collés à côté, règles, guide et avertissement (5/12) |
| État vide | carte et image d'archive | trois étapes numérotées (une suite réelle : le formulaire de gauche) et, à droite, les cinq derniers backtests (liste existante de Mes analyses, 1 requête de plus) |
| Téléphone | réglages d'abord, résultat ensuite | avec un résultat, le résultat d'abord ; bouton « Modifier les réglages » dans l'en-tête, qui mène aux réglages |

Arbitrages non résolus (critique n° 3, notés au rapport) : le journal garde trois niveaux par ligne à 1 440 px (sa colonne « Séance » ne tient pas la date et la pastille sur une ligne) ; la barre d'état tient sur deux lignes ; les libellés des curseurs passent à la ligne dans la colonne de gauche (composant `RangeField` commun) ; les sélecteurs natifs tronquent un long nom de portefeuille.

## D8 — Graphiques : deux options ajoutées aux composants existants

- `ColumnChart isSigned` : colonnes vers le haut (couleur de gain) ou vers le bas (couleur de perte) depuis une ligne de zéro marquée ; graduations `signedTicks` d'un seul pas rond de part et d'autre de zéro (testées) ; la marge gauche suit la plus longue graduation (`axisLabelSpace`, « +10,0 % » était rognée à 40 px). Le signe reste écrit dans l'infobulle et le tableau : la couleur n'est jamais seule (skill dataviz).
- `LineChart area.fillsTo` : l'aire se remplit vers une valeur (zéro) plutôt que vers le bas du tracé, plus dense loin d'elle ; testée. Sans l'option, rien ne change.
- Aucune bibliothèque ajoutée ; l'anneau est `DonutChart` (couleurs de gain et de perte, libellés et parts écrits).

## D9 — Glossaire : trois termes ajoutés

`win-rate` (taux de réussite), `profit-factor` (facteur de profit), `monthly-return` (rendement mensuel) : migration core-api `V96__glossaire_mesures_du_backtest.sql`, codes dans `GLOSSARY_CODES`, export de test `glossary.json` ; le test « chaque code existe dans le glossaire, et réciproquement » les couvre. Les autres termes demandés existaient déjà (`sharpe-ratio`, `max-drawdown`, `backtest`, `benchmark-index`, `slippage`).

Un quatrième terme, « courbe de drawdown », a été retiré avant le commit : l'évaluation de Dali (`DaliEvaluationIntegrationTest`, jeu inédit n° 2) passait de 80,0 à 76,7 %, sous son seuil de 80 %. À la question « explain the drawdown », Dali hésitait entre deux termes et demandait une précision, au lieu de définir le drawdown maximal. Le panneau « Courbe de drawdown » porte donc la bulle du drawdown maximal, et son sous-titre dit ce que montre la courbe. Le seuil n'a pas été touché.

**Le titre de Stratégies reste « Stratégies et backtesting » (écart à la demande, décision prudente).** Avec « Stratégies de trading », la question « où sont mes résultats de backtest » (et sa version anglaise) ne trouvait plus la page : l'évaluation principale de Dali passait de 97,0 à 96,0 % (seuil 97 %) et le jeu inédit n° 3 de 80,0 à 75,0 %. Mettre « backtesting » dans la description de navigation n'a pas suffi : le titre du passage pèse plus. Garder l'ancien titre seulement dans la navigation est impossible, puisqu'un test exige que le titre de la page soit celui de la navigation (`routes.test.tsx`). Aucun seuil n'a été touché. Le fil d'Ariane, la phrase d'objectif demandée et la composition ne changent pas. Sur `main`, ces deux jeux étaient exactement à leur seuil.

## D10 — Agent IA (EXT-236) : composition et ses arbitrages

Inventaire ADR-103 D6 rejoué : rien n'est retiré.

| Élément | Avant (EXT-233) | Après (EXT-236) |
|---|---|---|
| En-tête | titre 44 px, badge « Simulé », ⓘ | fil d'Ariane, pictogramme, titre à 28 px, objectif demandé (« Entraînez et évaluez… »), badge « Simulé », bandeau pleine largeur « Simulation : capital virtuel, aucune exécution réelle. Aide à la décision et à l'analyse — ne constitue pas un ordre de trading. » ; le titre ne change pas, l'objectif ne fait pas bouger l'évaluation de Dali (97,0 / 80,0 / 80,0 %, vérifié) |
| « Comprendre l'agent » | bande pleine largeur avant l'espace de travail | zone « Pour aller plus loin », sous l'espace de travail |
| Grille | 24 / 48 / 28 | 22 / 52 / 26 dès 1 280 px (20 % essayé : instrument et méthode coupés) |
| Gauche | carte « Entraîner l'agent » en ligne, méthode au long nom (« PPO : apprend une f… ») | panneau en colonne : instrument, méthode au nom court (code), ce qu'elle apprend, bouton pleine largeur ; liste des entraînements en panneau ; sur téléphone, toujours en tête : le placer après l'entraînement, lu après le premier affichage, faisait sauter la page (CLS 0,338, Lighthouse 80 → 97 une fois retiré) |
| Verdict | petite pastille à côté de la phrase | **ligne pleine largeur** sous le titre (16 px, icône, fond teinté), jamais derrière ⓘ, même règle `beatsReferences` |
| Résultats comparatifs | courbes, puis le tableau dans « Voir les données » (sept colonnes) | tableau d'abord, **inversé** (mesures en lignes, l'agent et ses deux références en colonnes : il tient dans la zone centrale), puis les courbes, puis « À retenir » |
| Cours et décisions | 360 px | 460 px (`PriceChart priceHeight`, facultatif : la fiche instrument garde 360 px) |
| Comportement selon le marché | liste de textes | même liste et une barre de temps investi par régime (les chiffres de l'ai-service, `exposure`, vérifiés : 33 % de 120 séances, etc.) |
| Droite | « Face à ses références », fiche du modèle (neuf lignes de texte), limites | « Face à ses références » ; **fiche du modèle** : méthode, données, entraînement, test, version écrits, le reste replié sous « Configuration technique » ; **Explicabilité** : SHAP et LIME en une phrase chacun, sans bulle (les termes `shap-value` et `lime` n'ont pas encore méthode, données, source et norme, qu'exige le test EXT-77 pour les écrans de l'agent ; leurs bulles restent dans l'explication de chaque décision) ; **Ses limites** (lues dans l'entraînement, `limits_of` d'ai-service : graine, une année de test sans validation glissante, tout ou rien, synthétique ou ton écarté selon le cas) |
| Journal et explication | carte pleine largeur, explication dessous | inchangé dans son ordre (côte à côte essayé : à 1 440 px, la colonne « Pourquoi » passait à un mot par ligne), en panneau |

Demandé mais sans donnée (ADR-103 D8, inchangé) : courbes d'entraînement (récompense, perte), liste d'épisodes ; « nombre de seeds » : une seule graine, dite par la fiche et les limites ; validation glissante : absente, dite par les limites.

## D11 — Mes analyses (EXT-236) : l'historique compact, le détail en onglets

Inventaire ADR-103 D9 rejoué : rien n'est retiré.

| Élément | Avant (EXT-234) | Après (EXT-236) |
|---|---|---|
| En-tête | titre 44 px, vignette d'archive, ⓘ | fil d'Ariane, pictogramme, titre à 28 px, objectif demandé (« Retrouvez, consultez et exportez vos travaux d'analyse. », Dali vérifié : 97,0 / 80,0 / 80,0 %), nombre d'analyses en pastille ; ⓘ gardé |
| Grille de « Toutes » | 7/12 et 5/12 dès 1 280 px | **34 / 66 %** : l'historique compact à gauche, le détail à droite, collant |
| Historique | filtres sur deux ou quatre colonnes, puis un tableau de six colonnes | panneau « Historique » : la recherche « Instrument ou titre » d'abord, puis type et statut côte à côte, période sur toute la largeur ; tableau de **deux colonnes** : l'analyse (titre sur toute la largeur ; « type · instrument · date » et le statut, avec la raison d'un échec, dessous ; un filet émeraude marque l'analyse ouverte) et « Voir », au même style sur chaque ligne. Le CSV garde chaque champ (date, type, instrument, statut en colonnes à part) |
| Tri | par analyse, type, instrument, statut, date | par analyse ; la liste reste du plus récent au plus ancien ; type, statut, période et instrument restent des **filtres** (le tri par ces colonnes disparaît avec elles, décision notée) |
| Détail | carte : type, badge d'origine, une ligne sans intitulés, actions, groupes de chiffres | panneau au titre de 20 px (`Card hasLargeTitle`), actions dans le bandeau (rouvrir, rapport PDF, téléchargement) ; **en-tête d'objet étiqueté** (type, instrument et lien vers sa fiche, date et heure, statut, origine en clair) ; puis les groupes en **onglets** « Vue d'ensemble », « Paramètres » (réglages), « Méthodologie » (modèle), seulement quand ils ont un contenu (une seule partie : pas d'onglets) ; dans la vue d'ensemble, le premier groupe en **grands chiffres**, la première valeur (le résultat) plus grande que ses références ; les onglets reviennent à « Vue d'ensemble » à chaque analyse (défaut trouvé par le test : un onglet absent de la suivante laissait le détail vide) |
| Exports | CSV, export détaillé, dictionnaire, sous la liste | l'export CSV de la liste sous elle (il appartient au composant de tableau commun) ; **l'export détaillé, le dictionnaire et sa légende sous les deux colonnes**, sur les analyses affichées (filtres lus dans l'adresse, `analysis-url-filters.ts`) ; un menu déroulant demanderait de sortir l'export CSV du composant commun : décision prudente |
| Onglets par type | inchangés | inchangés |

Demandé mais sans donnée (ADR-103 D11, inchangé) : onglets « Résultats » et « Données et détails » distincts : les résumés n'ont pas d'autre contenu que les groupes déjà montrés ; graphique dans le détail : les résumés ne portent aucune série, le résultat complet s'ouvre par « Rouvrir ».

## D12 — Structuration (EXT-236) : onglets métier agrandis, la construction en onglet

Inventaire ADR-103 D12 rejoué : rien n'est retiré.

| Élément | Avant (EXT-235) | Après (EXT-236) |
|---|---|---|
| En-tête | titre 44 px « Structuration » | fil d'Ariane, pictogramme, titre demandé **« Structuration financière »** à 28 px (navigation comprise : le titre de la page est celui du menu), objectif demandé (« Construisez et consultez des modèles de portefeuille et des produits structurés. ») ; évaluation de Dali vérifiée avec ce titre : 97,0 / 80,0 / 80,0 %, identique à `main` |
| Onglets | style unique, taille normale | **même style** (ADR-049 D1), variante documentée `Tabs isLarge` : 16 px, 48 px de haut, soulignement de 3 px ; onglet gardé dans l'adresse (`?onglet=`) |
| Construire un modèle | bouton qui ouvre une fenêtre | **onglet « Construire un modèle »** (gestion seulement) : la chaîne « Actifs → Pondérations → Validation → Visualisation → Enregistrement », les paramètres à gauche (40 %), l'**aperçu de la répartition** à droite (60 %) : total à 100 % en clair, anneau et barre empilée des parts saisies (rien n'est complété ni réparti ; le risque est mesuré par le serveur après l'enregistrement). Le bouton de l'onglet des portefeuilles mène à cet onglet ; l'enregistrement ramène à la liste |
| Portefeuilles, politiques, produits, méthode | onglets | inchangés dans leur contenu |
| Panneaux | cartes à titre de 20 à 24 px | modèle ouvert, répartition, politiques, paramètres et résultat d'un produit, méthode : panneaux à bandeau (`Card isPanel`) |
| Validation du total | « Total » sous les lignes | gardé sous les lignes, et redit en tête de l'aperçu : « Total de 100 % : le modèle peut être construit. » en vert, sinon le total saisi « sur 100 % », ou « Saisissez les parts » quand rien n'est saisi |

Tests déplacés : `StructuringPage.test.tsx` et `e2e/structuring.spec.ts` lisaient le formulaire dans une fenêtre ; ils le lisent dans la région « Paramètres du modèle » (contenu déplacé), le premier vérifie aussi l'aperçu. `useStartupReads.test.tsx` attend le nouveau titre. Nouveau : `draft-allocation.test.ts`.

## Conséquences

- Les quatre pages partagent une grammaire (titre de 28 px, fil d'Ariane, panneaux à bandeau, zones titrées) sans toucher aux autres pages ni aux pages publiques : chaque pièce est une option, désactivée par défaut.
- Les mesures du backtest viennent du moteur et ont leur fiche ; un ancien backtest dit « non calculé ».
- Deux titres ont été changés (Agent IA inchangé, Mes analyses inchangé, « Structuration financière »), un gardé (Stratégies, D9) : chaque changement de titre ou d'objectif a été vérifié par l'évaluation de Dali, sans baisse de seuil.
- Le seuil de 8 sur 10 de la critique n'est pas atteint partout : les écarts et leurs causes sont au rapport (`docs/rapport/rapport-ext236.md` § 3.5, 4.5, 5.5, 6.5, 7.7). Les pistes suivantes touchent des composants communs (journal, SHAP, filtres, étapier, tableaux sur téléphone) et feraient l'objet d'une demande à part.
