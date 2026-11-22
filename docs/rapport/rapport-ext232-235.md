# Rapport — Mission EXT-232 à EXT-235 : l'Intelligence Lab en espaces de travail

- **Demande :** [`docs/demandes/2026-11-22-intelligence-lab.md`](../demandes/2026-11-22-intelligence-lab.md).
- **Décisions :** [ADR-103](../decisions/ADR-103-intelligence-lab.md), avec l'inventaire « avant → après » de chaque page (D1, D6, D9, D12) et les parcours métier.
- **Quatre missions, quatre PR, fusionnées l'une après l'autre :**

| Mission | Branche | PR | Fusion |
|---|---|---|---|
| Stratégies (EXT-232) | `feat/ext232-strategies` | #81 | `7e488cd7` |
| Agent IA (EXT-233) | `feat/ext233-agent-ia` | #82 | `f9b0fba9` |
| Mes analyses (EXT-234) | `feat/ext234-mes-analyses` | #83 | `85a56e73` |
| Structuration (EXT-235) | `feat/ext235-structuration` | #84 | voir le journal |

- **Sous-agents :** aucun. Les trois de la session ont servi aux missions précédentes ; la critique de design face aux images de référence est faite sans sous-agent, sur les captures (§ 7).
- **Traçabilité :** EXT-232 à EXT-235 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md) ; journal du 22/11/2026.

## 1. Ce qui a changé

### Stratégies (`/strategies`, EXT-232, image 1)

- **Trois colonnes dès 1 280 px** (24, 48 et 28 %) :
  - à gauche, les réglages, collants, qui défilent dans leur cadre ; la bibliothèque de stratégies s'ouvre dans un tiroir ; « Lancer le backtest » reste collé en bas ;
  - au centre, le résultat : la stratégie détaillée (choisie dans une liste), six grands chiffres (rendement, rendement annualisé, Sharpe, drawdown maximal, transactions, valeur finale) et cinq secondaires (volatilité, frais, fourchette et impact, capital de départ, séances), puis les courbes, dont la légende masque ou remontre chaque courbe, référence achat-conservation comprise ;
  - à droite, le **journal des ordres** de la stratégie détaillée (séance, sens et motif, montant, quantité × prix ; 20 par page ; CSV avec commission, fourchette et impact), puis les tests de robustesse.
- **Barre d'état** sous les colonnes : instrument, période, séances, durée du calcul (lue sur le job), date de calcul, données (badge, source, licence derrière ⓘ), moteur, « sans biais d'anticipation ».
- Les mesures comparées, le guide, « Pourquoi ce résultat », les règles, l'avertissement, les études et les stratégies en direct restent dessous, sur toute la largeur.
- Le journal des ordres est une donnée que l'API renvoyait déjà et que l'écran n'affichait nulle part.

### Agent IA (`/ai-agent`, EXT-233, image 2)

- **À gauche**, collants : l'entraînement (instrument, méthode, « Entraîner », suivi du job) avec « Ce qu'elle apprend » écrit et le reste de la fiche de méthode dans un volet ; puis la **liste des entraînements** (instrument, méthode, rendement, date, « bat ses références » ou « sous sa référence »).
- **Au centre** : le régime et la stratégie proposée, le **verdict en mots** (« Ne bat pas sa référence sur le test » en pastille d'alerte, ou « Bat ses références sur le test ») et « Aide à la décision, pas un ordre. » ; le **cours et les décisions** (bougies d'un jour et volume du moteur de marché, une flèche et une lettre A ou V à chaque changement de position) ; l'agent face à ses références ; ce qu'il fait selon le marché.
- **À droite** : rendement et baisse maximale de l'agent et de ses deux références (barres), fiche du modèle (méthode, données, découpage, récompense, coûts, version, graine) et ses limites.
- **Dessous** : le journal des décisions, ses explications SHAP et LIME, la méthode et les sources.

### Mes analyses (`/my-analyses`, EXT-234, image 3)

- **L'historique reste la fonction principale** : l'onglet « Toutes » garde ses filtres (type, statut, période, recherche par instrument, dans l'adresse), son tri, ses pages, son export CSV et l'export détaillé avec son dictionnaire. Il occupe la colonne de gauche (7/12 dès 1 280 px, en haut sur téléphone) ; une colonne « Aperçu » ajoute un bouton « Voir » par ligne.
- **L'aperçu de l'analyse choisie** (`?apercu=`, d'abord la plus récente), à droite et collant :
  - en-tête d'objet : titre, type, badge **IA**, **Manuelle** ou **Automatique** (son sens est lu par les lecteurs d'écran et s'affiche au survol), données synthétiques, instrument, date de calcul, statut et raison d'un échec ;
  - actions : « Rouvrir » (le lien ou la fenêtre d'avant), « Rapport PDF » d'un backtest, téléchargement d'un rapport hebdomadaire, « Fiche de {symbole} » vers la fiche instrument (EXT-230) ;
  - groupes de chiffres titrés, côte à côte quand la colonne a la place : réglages et rendement de chaque stratégie (backtest), paire et rendements (paires), cours au moment de l'analyse, prévision avec intervalle et référence naïve, modèle (prédiction), réglages et rendement face aux références (agent).
- Les onglets par type (backtests et leur comparaison, robustesse, paires, prédictions, signaux, rapports, recommandations, agent, stress tests, actuariat) ne changent pas.
- La page ne devient pas une fiche instrument : ni cours en direct, ni « Acheter », ni cible d'analyste ; seulement le lien vers la fiche.

### Structuration (`/structuring`, EXT-235, image 4)

- **Onglets** : Portefeuilles modèles, Politiques, Produits structurés (rôles qui structurent), et un nouvel onglet **Méthode** pour chacun. Le style reste celui de toute l'application (barre soulignée, ADR-049 D1) plutôt que les onglets segmentés de l'image.
- **Portefeuilles modèles** : la comparaison des modèles reste en tête. Le modèle ouvert se lit en deux colonnes dès 1 280 px :
  - à gauche (5/12), ses paramètres : nom, description, « Publier », mesure (« sur 100 000, n séances »), **pastilles du résumé du risque** (volatilité, VaR 95 % à 1 jour, perte maximale, lignes effectives, ratio de diversification) et le choix « Répartition par » ;
  - à droite (7/12), sa répartition : **anneau**, **barre empilée** et **légende en %** (les cinq plus grandes parts, puis « Autres »), la somme au centre (100,0 %), puis la répartition ligne par ligne d'avant.
- **Produits structurés** : paramètres à gauche ; à droite, le **vrai résultat des contrôles** (« Paramètres validés par le serveur » quand market-engine a valorisé, son message sinon), les chiffres clés, la décomposition, ce que rend le produit à l'échéance et les données du modèle.
- **Méthode** : ce que mesure chaque chiffre (risque d'un modèle, diversification, politiques, produits) et ses fiches de `docs/formules.md` (F-RSK-01, 02, 06, 08, 15, 16 ; F-OPT-01, 03, 05, 06).
- **Politiques** : inchangées (proposer, valider, adopter).

## 2. Inventaire : rien n'a disparu

Les inventaires complets sont dans l'ADR-103 : Stratégies D1 (32 lignes), Agent IA D6 (16 lignes), Mes analyses D9 (11 lignes), Structuration D12 (14 lignes). Chaque élément d'avant y a son nouvel emplacement et sa condition d'affichage (rôle, donnée présente). Les seuls éléments **nouveaux** sont des données que l'API calculait déjà : journal des ordres, durée du calcul, cours et décisions de l'agent, aperçu d'une analyse, anneau d'allocation.

## 3. Demandé mais sans donnée

Aucune API n'a été modifiée. Ce que les images montrent et que le moteur ne calcule pas n'a pas de bloc :

| Page | Demandé | Pourquoi absent |
|---|---|---|
| Stratégies | Taux de réussite, facteur de profit, ratio de Calmar, facteur de récupération | `BacktestMetricsResponse` ne les a pas ; les ordres n'ont pas de P&L par opération |
| Stratégies | P&L mensuel en barres, courbe de drawdown | non calculés (seul le drawdown maximal l'est) ; les « mois décisifs » restent les phrases du serveur dans « Pourquoi ce résultat » |
| Stratégies | Anneau gains / pertes | pas de résultat par opération |
| Stratégies | Tableau par scénario de marché | pas de scénario dans un backtest ; les études (200 chemins, incertitude, réglage) sont lancées à droite et s'affichent dessous |
| Agent IA | Courbes d'entraînement (récompense, perte), liste d'épisodes | l'ai-service ne renvoie que le résultat du test ; le suivi MLflow n'est pas exposé à l'interface |
| Agent IA | Volume dans le run | absent du run ; lu dans les bougies du moteur de marché |
| Mes analyses | Cours, variation, plus haut, plus bas au moment de l'analyse (backtest, agent) | absents des résumés ; seule la prédiction garde son dernier cours et sa séance, montrés |
| Mes analyses | Graphique au centre de l'analyse choisie | les résumés ne portent aucune série ; « Rouvrir » mène au résultat complet, graphique compris |
| Mes analyses | Objectifs d'analystes, recommandation d'achat | aucune donnée, et contraire à la règle « aucun conseil » |
| Structuration | Grecques d'un produit structuré | non calculées par market-engine (prix, participation ou coupon, profil à l'échéance seulement) |
| Structuration | Pastilles de profil d'investisseur | la structuration n'a pas de profil ; les pastilles résument le risque mesuré |
| Structuration | PDF de l'allocation, « envoyer vers Expliquer » | aucun rapport ni action de ce type n'existe |
| Structuration | Onglet « Comparer » | la comparaison existe déjà, en tête des portefeuilles modèles ; pas d'onglet en double |

Aucun calcul n'a été ajouté dans le navigateur pour combler un manque : une formule écrite côté interface échapperait à `docs/formules.md` et aux tests du moteur (ADR-103 D3).

## 4. Des zones des images aux composants

| Image | Zone | Composant Floorlight |
|---|---|---|
| 1 | Colonne de réglages (stratégie, instrument, période, paramètres, lancer) | `BacktestSetupForm` dans la colonne collante de `StrategiesPage` ; bibliothèque dans `SidePanel` |
| 1 | Six grands chiffres, chiffres secondaires | `BacktestFigures` (mesures de `backtest-measures`, les mêmes que le tableau comparé) |
| 1 | Courbe de capital, référence à cocher | `EquityCurvesCard` (`LineChart isToggleable`) |
| 1 | P&L mensuel, drawdown, anneau gains / pertes, tableau par scénario | absents (§ 3) ; robustesse dans `RobustnessCard` à droite |
| 1 | Journal des trades | `TradesJournalCard` (`DataTable isDense`, 20 ordres par page) |
| 1 | Barre d'état | `BacktestStatusBar` (durée lue par `useBacktestJobDuration`) |
| 2 | Navigation (modèles, entraînements) | `AgentRunsNav` |
| 2 | Bougies, volume, décisions | `AgentDecisionsChartCard` (`PriceChart`, repères `direction` et `tone`) |
| 2 | Graphique de barres sous le cours | `AgentComparisonCard` (courbes et tableau face aux références) |
| 2 | Pile de petits graphiques, tableau de chiffres | `AgentScoreboard` (barres), `AgentModelCard` |
| 3 | Liste des analyses | `AllAnalysesPanel` (colonne « Aperçu ») |
| 3 | En-tête d'objet, groupes de chiffres titrés | `AnalysisPreview`, `previewGroups` |
| 3 | Graphique central, objectifs d'analystes, « BUY » | absents (§ 3) |
| 4 | Onglets | `Tabs` (style unique), onglet `StructuringMethodTab` |
| 4 | Paramètres et actions à gauche | carte du modèle de `ModelDetail`, `ModelRiskPills` ; `StructuredProductForm` |
| 4 | Bandeau « Paramètres validés » | `Notice` « Paramètres validés par le serveur » (produits) |
| 4 | Anneau, barre empilée, légende en % | `AllocationRing` (`DonutChart`, `allocationSlices`) |

## 5. Mesures (plateforme réelle, 22/11/2026)

### Lighthouse, sur téléphone (médiane de trois passages ; avant = image de retour remise en ligne le temps de la mesure)

| Page | Avant | Après | Accessibilité | CLS |
|---|---|---|---|---|
| `/strategies` | 98 | 98 | 100 | 0 |
| `/strategies?backtest=…` (résultat ouvert) | 95 | 95 et 93 | 100 | 0 |
| `/ai-agent` | 97, 98, 97 | 92, 98, 96 | 100 | 0 |
| `/my-analyses` | 98 | 98 et 98 | 100 | 0 |
| `/structuring` (trader) | — | 99 et 99 | 100 | 0 |
| `/structuring` (analyste, avec un modèle) | 99 | 99 | 100 | 0 |

Seuil de 90 tenu partout ; objectif de 95 tenu sauf sur deux passages (Agent IA 92, résultat d'un backtest 93), avec une machine chargée (moyenne de 4 à 6, swap de 8 Go).

### Requêtes au premier affichage (`task requests:measure`)

| Page | Requêtes | 429 |
|---|---|---|
| `/strategies` | 7 | 0 |
| `/strategies?backtest=…` | 10 | 0 |
| `/ai-agent` | 9 | 0 |
| `/my-analyses` | 7 | 0 |
| `/structuring` (analyste) | 6 | 0 |

Ce qui est sous la ligne de flottaison ou dans un onglet fermé n'est lu qu'à son ouverture : bougies et instrument de l'agent après la lecture de l'entraînement, catalogue entier après le premier affichage, onglets non ouverts jamais montés.

### Prose visible à 1 440 px (mots d'au moins deux minuscules, page parcourue jusqu'en bas)

| Page | Avant | Après |
|---|---|---|
| Stratégies, sans résultat | 651 | 309 |
| Stratégies, résultat ouvert | 1 069 | 795 |
| Agent IA | 782 | 766 |
| Mes analyses | 60 | 91 |
| Structuration (analyste, sans modèle) | 39 | 40 |

Objectif tenu sur Stratégies et l'Agent IA. Sur Mes analyses, l'aperçu est un contenu nouveau demandé par la mission : ses intitulés seuls (« Réglages », « Rendement sur le test »…) font la différence, aucune phrase. Sur la Structuration, le mot de plus est le libellé de l'onglet « Méthode ».

### Captures

`docs/rapport/captures/intelligence-lab/avant/` et `…/apres/` : chaque page à 1 440, 1 024, 768 et 390 px, en WebP ; mesures en JSON à côté. Aucun débordement horizontal, console sans erreur ni avertissement, aux quatre largeurs.

## 6. Parcours métier → test

| Page | Parcours | Test |
|---|---|---|
| Stratégies | préréglage → réglages → lancer → courbes et mesures → rouvrir par l'adresse | `strategies.spec.ts` « compare quatre stratégies, puis rouvre le résultat » |
| Stratégies | construire sans code → comparer à la référence | « construit une stratégie sans code » |
| Stratégies | bibliothèque → lancer → chiffres, journal des ordres, référence à cocher, barre d'état | **nouveau** « ajoute une stratégie de la bibliothèque… (EXT-232) » |
| Stratégies | éprouver (surapprentissage, 200 chemins) → Mes analyses | « éprouve son résultat » |
| Stratégies | faire tourner en direct → suivre → arrêter | « une stratégie tourne en direct » |
| Stratégies | Mes analyses → comparer deux backtests → PDF → rouvrir | « retrouve ses backtests dans Mes analyses » |
| Agent IA | entraîner → suivre le job → comparaison, verdict, journal → expliquer (SHAP, LIME) → juger → Mes analyses | `trading-agent.spec.ts` « de l'entraînement à l'avis sur une décision » |
| Agent IA | rouvrir un entraînement → cours et décisions, verdict, suivi, fiche et limites | **nouveau** « un trader rouvre son entraînement… (EXT-233) » |
| Agent IA | entraînement refusé sans session | « un entraînement sans connexion est refusé » |
| Mes analyses | filtrer, rechercher, rouvrir, exporter | Vitest `MyAnalysesPage.test.tsx` (filtres, exports) ; parcours des stratégies et de l'agent qui rouvrent depuis Mes analyses |
| Mes analyses | choisir une analyse → aperçu manuel puis IA, fiche, adresse | **nouveau** `my-analyses.spec.ts` (EXT-234) |
| Structuration | construire → mesurer → publier → proposer → valider → adopter | `structuring.spec.ts` « l'analyste construit et publie, l'administration valide, le client adopte » |
| Structuration | ouvrir un modèle → risque, anneau à 100 % → méthode → produit validé | **nouveau** « l'analyste lit un modèle en paramètres et anneau… (EXT-235) » |

## 7. Critique de design face aux images, et ce qui a été corrigé

Critique faite sur les captures, sans sous-agent (§ en tête), avec la grille de `docs/02` §11 et l'image de chaque page.

| Page | Constat sur les captures | Correction |
|---|---|---|
| Stratégies | colonne de droite à 22 % : montant du journal coupé, boutons de robustesse sur deux lignes | 24/48/28 %, journal resserré sur deux colonnes, petits boutons |
| Stratégies | « 10 310,15 USD » coupé dans sa case ; valeurs de la première rangée désalignées | taille selon la case, devise à la ligne ; deux lignes réservées aux libellés |
| Stratégies | mois de l'axe coupé, puis deux mois superposés | `placeAxisLabels` (testé) |
| Stratégies | à 1 024 px, « Lancer le backtest » sur deux lignes | 5/7 à cette largeur |
| Stratégies | formulaire écrasé dans sa colonne ; « Portefeuille » coupé dans « Faire tourner en direct » | colonnes selon la largeur du bloc (`@container`) |
| Agent IA | « Acheter » et « Vendre » superposés sur le graphique | flèche et lettre, légende écrite |
| Agent IA | colonne centrale bien plus courte que celle de droite | régimes au centre |
| Agent IA | fiche de méthode trop longue : la liste des entraînements sous la ligne de flottaison | forces, limites et « quand la choisir » dans un volet |
| Mes analyses | intitulés de l'aperçu qui redisaient la ligne de la liste | en-tête sur une ligne, intitulés lus par les lecteurs d'écran |
| Structuration | proportions conformes à l'image (40/60 environ) ; anneau, barre et légende alignés | aucune |

## 8. Vérification (ADR-032 : vérification locale, minutes de CI épuisées)

| PR | Commit vérifié | Vitest | Interface | Infra | Dali | Série réelle | Image web |
|---|---|---|---|---|---|---|---|
| #81 Stratégies | `d7a94254` | 1 825 | 464 | 54 | 119 | 306 réussis, 0 échec | `f458538ff751` |
| #82 Agent IA | `75c1171e` | 1 831 | 464 | 54 | 119 | 297 réussis, 2 échecs environnementaux rejoués (5 réussis), budget seul 8 | `bbe334a462b1` |
| #83 Mes analyses | `f586a29b` | 1 837 | 464 | 54 | 119 | 308 réussis, 0 échec | `43b6b3a59450` |
| #84 Structuration | `3912546a` | 1 842 | 464 | 54 | 119 (corpus régénéré) | 309 réussis, 0 échec | `d655ff038707` (core-api `e6e5ee8e8830`) |

Lint et `npm run typecheck` verts à chaque PR. Chaque image a son étiquette `en-ligne-ext23x` et l'image précédente `retour-ext23x`.

## 9. Tests modifiés, et pourquoi

Aucun test supprimé, affaibli ou sauté. Chaque modification suit un contenu déplacé :

| Test | Modification | Raison |
|---|---|---|
| `StrategiesPage.test.tsx` « chaque stratégie de la bibliothèque est expliquée… (EXT-32) » | ouvre d'abord le tiroir « Bibliothèque » | le catalogue est passé dans un tiroir |
| `StrategiesPage.test.tsx` « lance le backtest, suit sa progression… » | ouvre la bulle « Source et licence » avant de lire la licence | la licence est passée derrière ⓘ dans la barre d'état |
| `AiAgentPage.test.tsx` « explique chaque méthode… (EXT-36) » | ouvre le volet « Forces, limites, quand la choisir » | ces trois parties sont passées dans un volet |
| `chart-format.test.ts` « rend une couleur des tokens à demi transparente » | ajoute `neutralMarker` à l'objet de couleurs | nouveau champ obligatoire du type `ChartColors` (aucune assertion changée) |

Tests ajoutés : Vitest (chiffres, journal et barre d'état d'un backtest ; placement des dates sur l'axe ; verdict et changements de position de l'agent ; graphique des décisions ; premier affichage ; origine et chiffres d'un aperçu ; parts de l'anneau à 100 % ; méthode ; validation d'un produit) et quatre parcours réels (un par page).

## 10. Limites

- **Prose** : objectif « inférieure ou égale à avant » non tenu sur Mes analyses (60 → 91, l'aperçu est nouveau) et sur la Structuration (39 → 40, l'onglet « Méthode »).
- **Lighthouse** : deux passages sous l'objectif de 95 (92 et 93), au-dessus du seuil de 90, machine en swap.
- **Critique de design sans sous-agent** : moins indépendante que d'habitude.
- **Dali** : le corpus régénéré avec l'ADR-103 n'a été mis en ligne qu'avec la dernière PR (core-api reconstruit pour EXT-235) ; entre les PR #81 et #84, Dali ne connaissait pas encore l'ADR-103.
- **Première série de Stratégies** lancée avec un argument qui faisait tourner latence et budget sans leur ordre ; une seconde série complète, dans l'ordre, a suivi (306 réussis).
- **Sur téléphone**, l'aperçu de Mes analyses est sous la liste : il faut descendre après « Voir ».
- **Profil de gain** d'un produit structuré : un tableau, pas un graphique ; **grecques** absentes (non calculées).
- **CI** à rejouer sur les PR #75 à #84 dès le retour des minutes (ADR-032).

## 11. Questions probables du jury

**Pourquoi pas de taux de réussite ni de P&L mensuel, comme sur l'image ?** Le moteur ne les calcule pas, et l'API ne donne pas de résultat par opération. Les calculer dans le navigateur ferait une formule sans fiche dans `docs/formules.md` ni test du moteur : c'est ce que la règle « aucune donnée inventée » interdit. Ils sont listés en « Demandé mais sans donnée ».

**Le journal des ordres, il vient d'où ?** De l'API de backtest, qui renvoyait déjà chaque ordre (séance, sens, motif, quantité, prix, frais). L'écran ne l'affichait nulle part ; il est maintenant à droite, et son CSV garde chaque champ.

**Comment savez-vous que l'agent ne bat pas sa référence ?** La règle est celle de la phrase « À retenir » : son rendement sur la période de test est comparé à la meilleure des deux références. Un test vérifie que la pastille et la phrase disent toujours la même chose, et la pastille n'est jamais cachée derrière ⓘ.

**Pourquoi des lettres A et V sur le graphique de l'agent, et pas les mots ?** Sur une année de bougies, « Acheter » et « Vendre » se superposaient. La lettre et la flèche gardent l'information sans dépendre de la couleur, la légende les explique, et le journal donne le détail de chaque séance.

**Lighthouse a baissé, puis remonté : que s'est-il passé ?** Sur l'Agent IA, le score alternait entre 97 et 86. Le catalogue des instruments (380 Ko) ou l'entraînement (457 Ko) arrivait parfois juste avant le premier affichage, et Lighthouse le comptait dans le temps du plus grand affichage. Ces deux lectures attendent maintenant le premier affichage. Le score est revenu à 92-98, et Stratégies en a profité (98).

**« IA » ou « manuelle », comment est-ce décidé ?** Par l'origine du résultat : un modèle de l'ai-service (prédiction, signal, recommandation, agent) est « IA » ; un calcul lancé et réglé par l'utilisateur (backtest, robustesse, paires, stress test, actuariat) est « manuelle » ; le rapport hebdomadaire est « automatique ». La table est dans le code (`analysis-preview.ts`) et testée.

**La légende de l'anneau fait-elle vraiment 100 % ?** Les parts sont celles que market-engine renvoie ; au-delà de six, les plus petites sont réunies dans « Autres », leur poids additionné. Un test unitaire et un test d'écran vérifient que la somme vaut 100 %.

**Pourquoi pas d'onglets segmentés en Structuration ?** ADR-049 D1 fixe un seul style d'onglets pour toute l'application. En changer pour une seule page casserait la cohérence. La composition de l'image (paramètres à gauche, résultats à droite) est reprise.
