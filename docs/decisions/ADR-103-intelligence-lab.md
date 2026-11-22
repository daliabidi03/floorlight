# ADR-103 — L'Intelligence Lab en espaces de travail : Stratégies, Agent IA, Mes analyses, Structuration

- **Statut :** accepté le 22/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-22-intelligence-lab.md`](../demandes/2026-11-22-intelligence-lab.md)).
- **Exigences :** EXT-232 (Stratégies), EXT-233 (Agent IA), EXT-234 (Mes analyses), EXT-235 (Structuration).
- **Prolonge :** ANA-03 à ANA-05 (backtesting), EXT-14 à EXT-16 et EXT-32 à EXT-35 (robustesse, stratégies en direct, bibliothèque, explication), ADR-094 (requêtes), ADR-096 (design system), ADR-102 (fiche instrument, `hasSingleBubble`).
- **Règle commune :** les images de référence donnent une composition (proportions, densité, types de composants), jamais un contenu. Un chiffre, un graphique ou un tableau des images n'est repris que si le moteur ou l'API le calcule déjà ; sinon il est noté « Demandé mais sans donnée » (rapport `docs/rapport/rapport-ext232-235.md`, § 3), sans bloc et sans API modifiée.

## D1 — Stratégies (EXT-232) : inventaire avant → après

Relevé le 22/11/2026 dans `StrategiesPage.tsx`, `BacktestSetupForm.tsx`, `BacktestResultView.tsx` et leurs cartes. Rien n'est retiré.

| Élément avant | Où il était | Où il est maintenant | Condition |
|---|---|---|---|
| Titre, ⓘ de la page (définition du backtest), objectif, Dali | en-tête | en-tête, sans vignette d'archive (`isDataFirst`) | |
| Préréglages (3) | formulaire, sur toute la largeur | colonne des réglages, à gauche, collante | |
| Stratégies choisies (1 à 6), réglages en curseurs, retrait | formulaire, section 1 | colonne des réglages, section 1 | |
| Bibliothèque de stratégies (quand elle marche, quand elle échoue, « déjà choisie ») | formulaire, section 1, en clair | **tiroir « Bibliothèque de stratégies »**, ouvert par le bouton « Bibliothèque » de la section 1 | |
| « Construire une stratégie » (constructeur sans code) | formulaire, section 1 | colonne des réglages, section 1, à côté de « Bibliothèque » | |
| Instrument (recherche dans le catalogue), historique et badge, début, fin | formulaire, section 2 | colonne des réglages, section 2 | |
| Capital de départ, phrase sur les frais | formulaire, section 3 | colonne des réglages, section 3 | |
| Stop-loss, take-profit, phrase sur la référence | formulaire, section 4 | colonne des réglages, section 4 | |
| Refus du serveur expliqué | formulaire | colonne des réglages | refus |
| Pied « N stratégies · symbole · période » et « Lancer le backtest » | bas du formulaire, collant | bas de la colonne des réglages, collant dans son cadre | |
| Suivi du job (progression, annulation), job introuvable | colonne de droite | colonne centrale | `?job=` |
| État vide « Aucun backtest affiché » | colonne de droite | colonne centrale (avec la droite) | ni job ni résultat |
| Nom du résultat (titre de niveau 2), « Rapport PDF » | carte du résultat | carte du résultat, au centre | `?backtest=` |
| « Calculé le » | description de la carte | **barre d'état** (« Calculé le ») | |
| Instrument, période | carte du résultat | **barre d'état** | |
| Capital de départ | carte du résultat | **chiffres secondaires** de la stratégie détaillée | |
| Badge des données, source et licence | carte du résultat | **barre d'état** : badge et nom de la source en clair, la licence derrière ⓘ « Source et licence » | |
| « Sans biais d'anticipation » et sa définition | carte du résultat | **barre d'état** (terme du glossaire) | |
| « Comment c'est calculé » (décision à la clôture, versions du modèle d'exécution, Sharpe sans taux sans risque) | carte du résultat | carte du résultat, au centre ; les versions aussi dans la barre d'état (« Moteur ») | |
| Courbes superposées, « À retenir », tableau séance par séance, CSV | carte « Valeur de chaque stratégie » | colonne centrale ; la **légende masque ou remontre chaque courbe**, référence achat-conservation comprise | |
| Mesures de chaque stratégie (9 lignes, meilleure valeur dite), CSV | pleine largeur, sous la grille | pleine largeur, sous la grille ; six d'entre elles aussi en **grands chiffres** au centre, pour la stratégie détaillée | |
| « Comment ce résultat est obtenu » (guide) | sous les mesures | sous les mesures | |
| « Pourquoi ce résultat » (choix de la stratégie expliquée) | sous les mesures | sous les mesures | |
| Règles de chaque stratégie | sous les mesures | sous les mesures | |
| « Simulation éducative » | sous les mesures | sous les mesures | |
| Robustesse : stratégie à tester, éventail de 200 chemins, incertitude, surapprentissage, suivi, refus | pleine largeur, après les mesures | **colonne de droite**, sous le journal des ordres (petits boutons) | résultat |
| Faire tourner en direct (portefeuille, capital alloué) | dans la carte de robustesse | dans la carte de robustesse (champs empilés quand la colonne est étroite) | `portfolio:manage` |
| Résultats des études (chemins, réglage, incertitude) | pleine largeur | pleine largeur | `?chemins=`, `?reglage=`, `?incertitude=` |
| Mes stratégies en direct (suivre, arrêter, décisions) | pleine largeur, en bas | pleine largeur, en bas | `portfolio:manage` |
| — | — | **nouveau** : journal des ordres de la stratégie détaillée (séance, sens, motif, montant, quantité × prix ; CSV avec commission, fourchette et impact), il défile dans son cadre | `trades` déjà renvoyés par l'API, jamais affichés jusque-là |
| — | — | **nouveau** : séances, durée du calcul (lue sur le job), moteur, dans la barre d'état | job lisible |
| — | — | **nouveau** : sélecteur « Stratégie détaillée » (chiffres et journal) | plus d'une stratégie |

Historique des backtests et comparaison de plusieurs backtests : ils sont dans « Mes analyses » (onglet Backtests), comme avant ; le lien de la barre latérale y mène.

## D2 — Stratégies : la grille et ses proportions

- Dès 1 280 px, trois colonnes de **24, 48 et 28 %** (`grid-cols-[6fr_12fr_7fr]`), au lieu des 20/58/22 de l'image 1 : avec la barre latérale, la colonne de droite à 22 % (environ 250 px) coupait la colonne « Montant » du journal et passait chaque bouton de robustesse sur deux lignes (vu sur les captures du 22/11/2026). La colonne de gauche garde la largeur de l'image.
- De 1 024 à 1 280 px : réglages sur 5 douzièmes, résultat sur 7 ; la colonne de droite passe sous le résultat. Sous 1 024 px, tout s'empile, réglages d'abord, comme avant.
- Les réglages défilent dans leur cadre (`sticky`, hauteur de l'écran) ; le bouton « Lancer le backtest » reste collé au bas de ce cadre.
- Les colonnes internes du formulaire suivent sa propre largeur (requêtes de conteneur `@container`), plus celle de l'écran : étroit dans la colonne, il s'empile ; plein écran, il garde ses deux colonnes. Même chose pour les deux champs de « Faire tourner en direct ».
- Les grands chiffres prennent une taille qui suit leur case (`11cqi`, entre 18 et 24 px), la devise en petit après le nombre, et qui passe à la ligne s'il le faut (le nombre jamais : ses espaces sont insécables) : « 10 310,15 USD » tient dans une case de 115 px (1 024 px).
- Le journal des ordres montre 20 ordres par page, qui défilent dans leur cadre. Avec toutes les lignes, Lighthouse téléphone de la page avec un résultat passait de 95 (avant la refonte) à 92, avec un temps de blocage de 240 → 320 ms ; par pages de 20 : 95 et 93.

## D3 — Stratégies : ce que l'image 1 montre et que le moteur ne calcule pas

Taux de réussite, facteur de profit, ratio de Calmar, facteur de récupération, P&L mensuel en barres, courbe de drawdown, anneau gains / pertes, tableau par scénario de marché : aucun n'est calculé par le moteur de backtest (`BacktestMetricsResponse` : valeur finale, rendements, volatilité, Sharpe, drawdown maximal, transactions, frais, coûts d'exécution, séances ; `TradeResponse` n'a pas de P&L par opération). Décision prudente : **aucun calcul nouveau dans le navigateur** (une formule ajoutée côté interface échapperait à `docs/formules.md` et aux tests du moteur). Les six grands chiffres sont donc : rendement, rendement annualisé, Sharpe, drawdown maximal, transactions, valeur finale. Les « mois décisifs » et la « plus forte baisse » restent les phrases calculées par le serveur dans « Pourquoi ce résultat ».

La « référence à cocher » existe : c'est l'achat-conservation, une des stratégies ; la légende du graphique la masque ou la remontre (`LineChart isToggleable`, déjà utilisé ailleurs).

## D4 — Correction commune : libellé de date au bord d'un graphique en courbes

Dans la colonne centrale, le dernier mois de l'axe (« 10/2026 ») était coupé : il n'était pas la dernière séance, donc centré, et dépassait du tracé. `LineChart` place désormais ses dates avec `placeAxisLabels` : centrées, sauf à moins d'une demi-largeur du bord droit, où elles s'alignent sur lui ; une date ainsi alignée qui chevaucherait la précédente est retirée (vu à 1 024 px : « 04/2026 » et « 09/2026 » superposées). Trois tests de la fonction, et un test du graphique qui échoue sans la correction. `LineChart` ne sert sur aucune page publique : la comparaison au pixel près n'est pas concernée.

## D5 — `DataTable isDense`

Option ajoutée, désactivée par défaut : cellules à 8 px de marge au lieu de 16, pour un tableau dans une colonne étroite (journal des ordres). Aucun autre tableau ne change.

## Parcours métier de Stratégies (preuve : rapport, § 6)

1. Choisir un préréglage → régler → lancer → lire courbes et mesures → rouvrir par l'adresse : `strategies.spec.ts` « compare quatre stratégies, puis rouvre le résultat ».
2. Construire une stratégie sans code → la comparer à la référence : « construit une stratégie sans code ».
3. Ajouter une stratégie de la bibliothèque → lancer → lire chiffres, journal des ordres, référence à cocher, barre d'état : **nouveau** parcours « ajoute une stratégie de la bibliothèque… (EXT-232) ».
4. Éprouver le résultat (surapprentissage, 200 chemins) → le retrouver dans Mes analyses : « éprouve son résultat ».
5. Faire tourner en direct → suivre ses décisions → l'arrêter : « une stratégie tourne en direct ».
6. Retrouver ses backtests dans Mes analyses → les comparer → rapport PDF → rouvrir : « retrouve ses backtests dans « Mes analyses » ».

## D6 — Agent IA (EXT-233) : inventaire avant → après

Relevé le 22/11/2026 dans `AiAgentPage.tsx`, `AgentRunResult.tsx` et leurs cartes. Rien n'est retiré.

| Élément avant | Où il était | Où il est maintenant | Condition |
|---|---|---|---|
| Titre, badge « Simulé », objectif, Dali | en-tête | en-tête, sans vignette d'archive (`isDataFirst`) | |
| « Comprendre l'agent » (questions, étapes d'une décision, méthodes et réglages) | volet sous l'en-tête | volet sous l'en-tête | |
| Entraîner : instrument, méthode, « Entraîner », historique trop court | carte pleine largeur | **colonne de gauche**, collante | |
| La méthode choisie en bref (apprend, forces, limites, quand la choisir) | carte « Entraîner l'agent » | colonne de gauche, même carte : « Ce qu'elle apprend » écrit, forces, limites et « quand la choisir » dans le volet « Forces, limites, quand la choisir » | |
| Entraînement refusé, suivi du job (progression, annulation) | carte « Entraîner l'agent » | colonne de gauche, même carte | |
| Chargement, erreur de la liste ou de l'entraînement, « Pas encore d'entraînement » | pleine largeur | colonne centrale ; l'erreur de la liste reste dite à gauche quand un entraînement est ouvert par son adresse | |
| Régime actuel, stratégie proposée, badge des données, avertissement (`role="note"`) | bandeau pleine largeur | **haut de la colonne centrale** ; s'y ajoutent le verdict en mots et « Aide à la décision, pas un ordre. » | |
| L'agent face à ses références : courbes sur 100, « À retenir », tableau des mesures, CSV | pleine largeur | colonne centrale, sous le cours ; sa description reste écrite (« une période qu'il n'a jamais vue ») | |
| Ce qu'il fait selon le marché (temps investi et stratégie par régime) | pleine largeur, deux colonnes | colonne centrale, sous la comparaison ; temps investi écrit, stratégie de chaque régime derrière ⓘ (celle du régime actuel est écrite en haut) | |
| Fiche du modèle (méthode, données, découpage, récompense, coûts, version, graine) | pleine largeur, 2/3 | **colonne de droite** | |
| Ses limites | pleine largeur, 1/3 | **colonne de droite**, sous la fiche | |
| Journal des décisions (changements ou toutes les séances, confiance, pourquoi, avis, CSV) et son explication SHAP / LIME | pleine largeur | pleine largeur, sous la grille | |
| Méthode et sources | volet en bas | volet en bas | |
| Entraînements précédents | seulement dans « Mes analyses » (onglet Agent) | **nouveau** : liste dense à gauche (instrument, méthode, rendement, date, verdict), lien `?run=` ; « Mes analyses » inchangé | au moins un entraînement |
| — | — | **nouveau** : « Cours et décisions », bougies d'un jour et volume du moteur de marché sur la période de test, une flèche et une lettre (▲ A sous la bougie, ▼ V au-dessus, couleur du texte, jamais l'ambre de l'alerte) à chaque changement de position, légende écrite | bougies lisibles |
| — | — | **nouveau** : « Face à ses références », rendement (barres divergentes) et baisse maximale (barres) de l'agent et de ses deux références | |

## D7 — Agent IA : le verdict, toujours en mots

« Bat ses références sur le test » ou « Ne bat pas sa référence sur le test » (pastille d'alerte) s'affiche en haut de la colonne centrale. La règle (`beatsReferences`) est celle de la phrase « À retenir » : l'agent est dit meilleur s'il fait au moins le rendement de la meilleure référence ; un test vérifie que les deux disent la même chose. Rien n'est caché derrière ⓘ : la carte de comparaison sort du mode discret (`QuietCardsContext` à faux).

## D7 bis — Agent IA : le premier affichage d'abord

- Mots entiers « Acheter » et « Vendre » superposés sur une année de bougies : une flèche et une lettre, avec la légende sous le graphique (`PriceChart` : `direction` et `tone` facultatifs ; sans eux, le repère d'alerte des séances inhabituelles ne change pas).
- Lighthouse téléphone bimodal (97 ou 86, contre 97 et 98 avant la refonte) : le catalogue entier des instruments (380 Ko, lu par le choix d'instrument) ou l'entraînement complet (457 Ko) arrivait parfois juste avant le premier affichage et comptait dans le LCP simulé (1,9 s ou 3,8 s). Les deux sont lus après le premier affichage (`useHasPainted`, une image puis la fin de la tâche en cours, testé). Résultat : 92, 98, 96 ; Stratégies passe à 98. Le résultat d'un entraînement et le graphique de prix se chargent à la demande.
- La fiche de méthode reste écrite : la replier entière déplaçait le plus grand affichage vers l'en-tête et créait un décalage de 0,018.

## D8 — Agent IA : ce que l'image 2 montre et que l'API ne fournit pas

- **Courbes d'entraînement** (récompense, perte, par épisode) : l'ai-service ne les renvoie pas (`AgentRunResponse` n'a que le résultat du test) ; le suivi MLflow (`modelRunId`) n'est pas exposé à l'interface. Pas de bloc ; la colonne de droite montre à la place les deux mesures que l'ai-service calcule face aux références.
- **Liste d'épisodes** : l'API ne garde pas les épisodes d'entraînement ; la navigation liste les entraînements.
- **Volume dans le run** : absent du run ; le graphique lit les bougies et leur volume au moteur de marché (deux lectures de plus : instrument et bougies, pas de nouvelle API).

## Parcours métier de l'Agent IA (preuve : rapport, § 6)

1. Choisir un instrument et une méthode → entraîner → suivre le job → lire la comparaison, le verdict, le journal → expliquer une décision (SHAP, LIME, modèle en général) → juger une décision → la retrouver dans Mes analyses : `trading-agent.spec.ts` « de l'entraînement à l'avis sur une décision ».
2. Rouvrir un entraînement → lire cours et décisions, verdict, suivi face aux références, fiche du modèle et limites : **nouveau** parcours « un trader rouvre son entraînement… (EXT-233) ».
3. Un entraînement sans connexion est refusé par le serveur : « un entraînement sans connexion est refusé ».

## D9 — Mes analyses (EXT-234) : inventaire avant → après

Relevé le 22/11/2026 dans `MyAnalysesPage.tsx` et `AllAnalysesPanel.tsx`. Rien n'est retiré ; l'historique reste la fonction principale.

| Élément avant | Où il était | Où il est maintenant | Condition |
|---|---|---|---|
| Titre, ⓘ (« Rouvrez, comparez, exportez en CSV ou en PDF »), objectif | en-tête | en-tête | |
| « Pas de backtest pour votre rôle » | sous l'en-tête | sous l'en-tête | sans `strategy:run` |
| Onglets par type (Toutes, Backtests, Robustesse, Paires, Prédictions, Signaux et notes, Rapports, Recommandations, Agent, Stress tests, Actuariat) | sous l'en-tête | sous l'en-tête, inchangés | permissions de chaque type |
| « Toutes » : filtres type, statut, période, recherche par instrument (gardés dans l'adresse) | pleine largeur | **colonne de gauche** (7/12 dès 1 280 px, en haut sur téléphone) ; filtres sur deux ou quatre colonnes selon la largeur de la liste | |
| « Toutes » : tableau (analyse, type, instrument, statut et raison d'un échec, date), tri, pages, CSV | pleine largeur | colonne de gauche ; une colonne **« Aperçu »** (bouton « Voir ») s'ajoute | |
| Export détaillé et son dictionnaire | sous le tableau | sous le tableau | |
| Liste partielle, « Réessayer » | au-dessus du tableau | au-dessus de la grille | une source indisponible |
| Rouvrir (lien, ou fenêtre de la prédiction et des signaux) | titre de chaque ligne | titre de chaque ligne, **et** bouton « Rouvrir » de l'aperçu | |
| Onglets par type : tables, comparaison de backtests (lettres A à D, base 100), rapports PDF, téléchargements | dans leur onglet | dans leur onglet, inchangés | |
| Fenêtres « Prédiction gardée » et « Signaux gardés » | fenêtres | fenêtres, ouvertes aussi depuis l'aperçu | |
| — | — | **nouveau** : aperçu de l'analyse choisie (`?apercu=`), à droite, collant : titre, type, badge **IA**, **Manuelle** ou **Automatique** avec son libellé, données synthétiques, instrument, date de calcul, statut ; « Rouvrir », « Rapport PDF » (backtest) ou téléchargement (rapport hebdomadaire), « Fiche de {symbole} » ; groupes de chiffres titrés lus dans les résumés | au moins une analyse |

## D10 — Mes analyses : l'aperçu reste simple, et dit d'où vient l'analyse

- **Origine** : IA = calculée par un modèle de l'ai-service (prédiction, signal ou note, recommandation, agent) ; Manuelle = lancée et réglée par l'utilisateur (backtest, robustesse, paires, stress test, étude actuarielle) ; Automatique = rapport hebdomadaire, produit chaque lundi. Un calcul sans résultat (« Autre calcul ») n'a pas de badge plutôt qu'un badge faux. Le stress test utilise des modèles satellites, mais ses scénarios et paramètres sont choisis par l'utilisateur : il est dit « Manuelle » (décision prudente, révisable).
- **Chiffres** : seulement ceux des résumés déjà reçus par la page (aucune lecture de plus, aucun calcul) : réglages et rendement de chaque stratégie (backtest), paire et rendements (paires), dernier cours, séance, horizon, variation attendue, intervalle, référence naïve, méthode, version et date d'entraînement (prédiction), méthode, période de test, graine et rendements face aux références (agent). Les autres types n'ont que l'en-tête et « Rouvrir ».
- **Trois colonnes** : les groupes titrés se mettent sur une, deux ou trois colonnes selon la largeur de l'aperçu. Le graphique central de l'image 3 n'est pas repris : les résumés ne portent aucune série ; le résultat complet, graphique compris, s'ouvre par « Rouvrir » dans sa page.
- **Pas de fiche instrument** : l'aperçu ne montre ni cours en direct ni « Acheter », seulement le lien « Fiche de {symbole} » (EXT-230), pour un instrument unique (pas une paire).

## D11 — Mes analyses : ce que l'image 3 montre et que l'API ne fournit pas

Cours, variation, plus haut et plus bas « au moment de l'analyse » pour les backtests et l'agent ; objectifs d'analystes ; recommandation d'achat : absents des résumés (et, pour les deux derniers, contraires à la règle : aucun conseil). Seule la prédiction garde son dernier cours et sa séance : ils sont montrés.

## Parcours métier de Mes analyses (preuve : rapport, § 6)

1. Ouvrir « Toutes » → filtrer par type, statut, période, instrument → rouvrir un résultat : Vitest « filtre par type, statut et instrument » ; parcours réels `strategies.spec.ts` (« éprouve son résultat », lien depuis Mes analyses).
2. Choisir une analyse → lire son aperçu (origine, chiffres, fiche, rouvrir) : **nouveau** parcours réel « un trader prévisualise une analyse… (EXT-234) ».
3. Onglet Backtests → cocher deux backtests → comparer → rapport PDF → rouvrir : `strategies.spec.ts` « retrouve ses backtests dans Mes analyses ».
4. Onglet Agent → rouvrir un entraînement : `trading-agent.spec.ts`.
5. Exporter la liste et le détail en CSV : Vitest « exporte le détail… (EXT-79) », « exporte la liste en CSV ».

## D12 — Structuration (EXT-235) : inventaire avant → après

Relevé le 22/11/2026 dans `StructuringPage.tsx` et ses onglets. Rien n'est retiré.

| Élément avant | Où il était | Où il est maintenant | Condition |
|---|---|---|---|
| Titre, objectif, Dali | en-tête avec vignette d'archive | en-tête, sans vignette (`isDataFirst`) | |
| Onglets Portefeuilles modèles, Politiques, Produits structurés | sous l'en-tête | sous l'en-tête, même style ; **« Méthode »** s'ajoute | Produits : `structuring:manage` |
| « Construire un modèle » (fenêtre du formulaire, parts à 100 %) | haut de l'onglet | haut de l'onglet | `structuring:manage` |
| Comparaison des modèles (volatilité, VaR 95 % à 1 jour, perte maximale, lignes effectives, ratio de diversification ; choix d'un modèle) | pleine largeur | pleine largeur | |
| Modèle ouvert : nom, description, « Publier » / « Retirer la publication », refus | carte pleine largeur | **carte de gauche** (5/12 dès 1 280 px) | le mien |
| « Mesuré sur … séances d'historique » | carte du modèle | carte de gauche | |
| Choix « Répartition par » (secteur, zone, classe, devise, instrument) | carte du modèle | carte de gauche | |
| Répartition ligne par ligne (8 lignes, barres) | carte du modèle | **carte de droite** (7/12), sous l'anneau | |
| — | — | **nouveau** : pastilles « Résumé du risque » (les cinq mesures de la comparaison, pour le modèle ouvert) | mesure lisible |
| — | — | **nouveau** : anneau, barre empilée et légende en % (cinq plus grandes parts et « Autres », somme au centre) | |
| Politiques : « Proposer une politique », cartes (valider, adopter, refus, succès) | onglet | onglet, inchangé | rôles |
| Produits : avertissement « Simulation éducative », formulaire (produit, sous-jacent, durée, nominal, marge) | pleine largeur | **colonne de gauche**, carte « Paramètres du produit » | `structuring:manage` |
| Produits : « Calcul en cours… », refus du serveur, chiffres clés, décomposition, à l'échéance, données du modèle et sources | pleine largeur | **colonne de droite** ; s'ajoute « Paramètres validés par le serveur » quand le serveur a valorisé | |
| — | — | **nouveau** : onglet « Méthode » (risque d'un modèle, diversification, politiques, produits), avec les fiches de `docs/formules.md` | |

## D13 — Structuration : un seul style d'onglets, un bandeau de validation qui ne dit que le vrai

- L'image 4 montre des onglets segmentés. ADR-049 D1 impose un seul composant et un seul style d'onglets (barre soulignée) dans toute l'application : décision prudente, le style ne change pas ; seul l'ordre et l'onglet « Méthode » s'ajoutent. Pas d'onglet « Comparer » : la comparaison des modèles existe déjà, en tête de l'onglet des portefeuilles modèles.
- Le bandeau « Paramètres validés par le serveur » ne s'affiche que lorsque market-engine a accepté et valorisé le produit ; un refus garde son message d'erreur. Aucune validation n'est ajoutée dans l'interface.
- Les parts de l'anneau sont celles que market-engine renvoie, triées ; au-delà de six, les plus petites sont réunies dans « Autres (n lignes) », leur poids additionné. La somme des parts est testée (100 % pour un modèle complet). La répartition ligne par ligne d'avant reste dessous.
- Pas d'« enregistrer / charger / envoyer vers Expliquer » de l'image : enregistrer est « Construire le modèle », charger est le choix dans la comparaison ; aucune autre action n'existe.

## D14 — Structuration : ce que l'image 4 montre et que l'API ne fournit pas

- **Grecques d'un produit structuré** (delta, gamma, vega…) : `StructuredValuationResponse` donne le prix de l'obligation et de l'option, la participation ou le coupon, et le profil à l'échéance, pas de sensibilités. Le profil de gain reste un tableau (« À l'échéance »).
- **Profil d'investisseur** (pastilles « prudent », « horizon »…) : la structuration n'a pas de profil ; les pastilles résument le risque mesuré du modèle.
- **PDF de l'allocation** : aucun rapport PDF n'existe pour un modèle ou un produit.

## Parcours métier de la Structuration (preuve : rapport, § 6)

1. L'analyste construit un modèle (parts à 100 %) → market-engine le mesure → il le publie ; il propose une politique → l'administration la valide → un client voit le modèle publié et adopte la politique : `structuring.spec.ts` « l'analyste construit et publie, l'administration valide, le client adopte ».
2. L'analyste ouvre un modèle → lit son risque, son anneau par instrument (100 %) → la méthode → valorise un produit et lit le vrai résultat des contrôles : **nouveau** parcours « l'analyste lit un modèle en paramètres et anneau… (EXT-235) ».
