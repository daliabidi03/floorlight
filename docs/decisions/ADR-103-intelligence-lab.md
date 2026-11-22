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
