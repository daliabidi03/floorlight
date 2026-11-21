# ADR-102 — La fiche instrument en « terminal hybride », et les finitions des pages de trading

- **Statut :** accepté le 21/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-21-fiche-instrument-et-finitions.md`](../demandes/2026-11-21-fiche-instrument-et-finitions.md)).
- **Exigences :** EXT-230 (fiche instrument), EXT-231 (finitions de Marchés, Trader, Portefeuilles et Historique).
- **Prolonge :** EXT-23 (fiche à onglets, `docs/inventaires/fiche-instrument.md`), ADR-094 (requêtes, blocs différés), ADR-096 (design system), ADR-101 (pages de trading).

## D1 — Inventaire : rien de l'ancienne fiche ne disparaît

Relevé le 21/11/2026 dans `InstrumentPage.tsx` (fiche connectée). La fiche publique (`PublicInstrumentPage.tsx`) n'est pas touchée : identique au pixel près.

| Élément avant | Où il était | Où il est maintenant | Condition |
|---|---|---|---|
| Lien « Tous les marchés » | en-tête | en-tête | |
| Classe d'actif et place, avec bulles | en-tête | en-tête | |
| Logo, nom (transition de vue), symbole | en-tête | en-tête ; logo, symbole et nom repris dans la barre collée | |
| Dernier cours en grand, variation, origine du cours | en-tête | en-tête | |
| Objectif de la page | en-tête | en-tête | |
| État de séance et bulle | en-tête | en-tête | |
| « Non négociable » et bulle | en-tête | en-tête | indice |
| Bouton « Suivre » (et message d'échec) | en-tête | **barre collée** au-dessus des onglets | |
| Bouton « Trader {symbole} » | en-tête | **barre collée** au-dessus des onglets | `order:place`, négociable |
| Dernier cours dans la barre d'onglets | barre collée, dès 1 536 px | barre collée, **à toutes les largeurs** | |
| Chargement, 404, erreur | avant les onglets | avant les onglets | |
| Cotation : dernier cours, variation, heure, fraîcheur, mode des données | Aperçu | Aperçu, colonne secondaire (« instantané ») | |
| Cotation : ouverture, plus haut, plus bas, clôture précédente, volume | Aperçu (dans la carte Cotation) | Aperçu, **rangée « Chiffres de la séance »** sous le graphique | cotation reçue |
| Alerte de prix (création, liste, retrait) | Aperçu | Aperçu, colonne secondaire | |
| Caractéristiques (secteur, activité, indices, ISIN, LEI, devise, pas, prix de départ, sources) | Aperçu | Aperçu, sous le graphique | |
| Horaires (séances, fuseau, pré-ouverture, jours fériés, séances écourtées, source) | Aperçu | Aperçu, colonne secondaire | |
| Graphique (bougies et ligne, unités de temps, indicateurs, volume, zoom, séances inhabituelles, « À retenir », sources) | Graphique | Graphique **et** Aperçu (colonne principale) | |
| Lecture des indicateurs (RSI 14, moyennes 20 et 50, MACD 12/26/9, Bollinger, ATR 14) | Technique | Technique ; trois premiers chiffres dans l'aperçu « Technique » | |
| Signaux de marché (régime, séances inhabituelles) | Technique | Technique | `ai:use` |
| Fondamentaux, comptes, ratios, laboratoire de courbe, sources SEC/EDGAR | Fondamentaux | Fondamentaux ; deux ou trois chiffres dans l'aperçu « Fondamentaux » | |
| Sentiment (score, moyenne sur 7 jours, historique, méthode FinBERT) | Actualités et sentiment | idem ; trois chiffres dans l'aperçu | `ai:use` |
| Fil d'actualités de l'instrument (titres vers l'éditeur) | Actualités et sentiment | Actualités et sentiment | |
| Tendance prévue (prévision, intervalle à 80 %, référence naïve, comparaison des modèles, SHAP/LIME, version, graine, avertissement) | Prédiction IA | Prédiction IA ; variation, intervalle, prix attendu et verdict face à la référence naïve dans l'aperçu | `ai:use` |
| Risque et performance attendue (deux notes distinctes) | Prédiction IA | Prédiction IA (section à part, inchangée) | `ai:use` |
| Historique et provenance | Données et provenance | Données et provenance ; résumé dans la bande « Données et provenance » de l'Aperçu | |
| Provenance du logo | Données et provenance | Données et provenance | logo |
| Liens officiels et date de vérification | Liens officiels | Liens officiels | |

Vérifié par `InstrumentPage.test.tsx`, `MarketsLive.test.tsx` (chiffres de la séance dans leur rangée) et le parcours `markets.spec.ts` qui ouvre les huit onglets de KO (réel) et de SIAME (simulé).

## D2 — La barre collée porte l'instrument et ses actions

« Suivre » et « Trader » passent de l'en-tête à la rangée collée au-dessus des onglets, avec le logo, le symbole, le nom, le dernier cours, la variation et l'origine du cours. L'en-tête garde tout le reste. Ils restent ainsi à portée pendant tout le défilement, téléphone compris. Pourquoi les déplacer plutôt que de les dupliquer : deux liens « Trader KO » dans la même page seraient ambigus pour un lecteur d'écran (et pour les parcours, en mode strict). La barre d'onglets partagée (`Tabs`) reçoit l'option `isAsideAlwaysShown` : l'aparté sur sa propre rangée, au-dessus des onglets, à toutes les largeurs ; les autres pages ne changent pas.

## D3 — L'Aperçu « hybride, graphique équilibré »

- **Colonne principale (8 colonnes sur 12, environ 66 %) :** le graphique existant (le même composant que l'onglet Graphique, jamais plein écran), puis les chiffres de la séance, puis les caractéristiques. Celles-ci étaient prévues dans la colonne secondaire : elles passent sous le graphique, sinon la colonne secondaire faisait le double de la principale. À cette largeur, l'ISIN et le LEI tiennent sur leur ligne.
- **Colonne secondaire (4 sur 12) :** l'instantané (dernier cours, variation, heure, fraîcheur, mode des données), les alertes de prix, les horaires. Leurs phrases d'explication passent derrière ⓘ (`QuietCardsContext`) ; le graphique garde la sienne, qui dit sa devise et son unité de temps.
- **Plus bas, lus à l'approche (ADR-094) :** quatre aperçus (Technique et Fondamentaux, puis Prédiction IA et Actualités et sentiment pour les rôles avec `ai:use`), chacun avec deux ou trois chiffres et « Voir l'onglet », et la bande « Données et provenance ».
- **Tablette :** la colonne secondaire passe sous le graphique, sur deux colonnes ; **téléphone :** une colonne.

## D4 — Les aperçus lisent les mêmes données que leurs onglets

Chaque aperçu appelle le même crochet que son onglet (indicateurs, fondamentaux, prédiction, sentiment) : passer à l'onglet ne redemande rien. Ils ne calculent rien : `overview-previews.ts` met en forme des valeurs du serveur (testé). Une donnée absente est dite telle quelle : « Pas encore assez de séances », la raison du serveur pour les comptes, « Aucun modèle entraîné pour cet instrument », « Aucun titre analysé ». L'aperçu de la prédiction donne la variation prévue, l'intervalle à 80 %, le prix attendu et dit si le modèle fait mieux ou non que la référence naïve, suivi de « Aide à la décision, pas un conseil en investissement ».

## D5 — « Seul l'onglet ouvert lit ses données » : ce qui change pour l'Aperçu

L'Aperçu lisait la cotation, les alertes et la fiche. Il lit désormais aussi les bougies (graphique) au premier affichage, et, à l'approche, les indicateurs, les fondamentaux, la prédiction et le sentiment : la demande les y place. Les autres onglets (fil d'actualités, signaux de marché, notes de risque, liens) ne lisent toujours rien tant qu'ils ne sont pas ouverts. Le test d'EXT-23 qui vérifiait « ni bougies ni fondamentaux sur l'Aperçu » vérifie maintenant le fil d'actualités, qui n'est lu qu'à l'ouverture de son onglet.

## D6 — Chiffres de la séance

Ouverture, plus haut, plus bas, clôture précédente et volume sont lus dans la cotation en direct (`dayFiguresOf`, partagée par la carte Cotation et la rangée). Un volume nul (devises) est dit « non disponible », jamais 0.

## D7 — Marchés : une rangée de chiffres par classe d'actifs, la grille reste à 8/4

La rangée de quatre indicateurs devient une seule rangée compacte de huit chiffres (`MarketsOverview`, `OverviewFigure`) : instruments (avec le nombre de secteurs), actions, obligations, matières premières, devises, indices (« Suivis, non négociables »), valeurs réelles (avec sa bulle sur la source), places en séance. Chaque compte est celui que le serveur joint à la page de totaux du catalogue (comptes par classe d'actifs, `countsByClass`, testé) : rien n'est compté ni estimé dans le navigateur. Chaque libellé réserve la hauteur de sa bulle ⓘ, et deux lignes sur la rangée de huit, pour que les valeurs restent alignées. Un clic sur une ligne du tableau ouvre toujours la fiche de l'instrument.

La demande proposait l'exploration à 7/12 si le tableau restait lisible. Il ne l'est pas : ses colonnes « Place », « Secteur » et « Devise » n'apparaissent qu'à partir d'une largeur de conteneur de 40 et 52 rem (règle axe `target-size` d'EXT-226) ; à 7/12 d'une page de 1 440 px, le tableau perdait la colonne « Devise ». La grille reste donc à 8/4 (noté dans « Demandé mais sans donnée » du rapport).

## D8 — Moins de prose, sans rien retirer

- **Marchés et Portefeuilles :** les descriptions de cartes passent derrière ⓘ (`QuietCardsContext`), et les phrases « À retenir » des cartes de Portefeuilles aussi (`HintedExplanationsContext`). Le texte existe toujours, à un clic, lu par les lecteurs d'écran à la demande.
- **Sources sous les graphiques** (`SourcesLine isCompact`) : le nom de la source et sa date restent visibles, le texte de la licence passe derrière une bulle « Licence : {source} ». Graphique de Marchés, graphique de la fiche et minutes récentes du Trader.
- **Carnet d'ordres, alerte de prix, agenda compact :** leur bulle de glossaire et leur bulle de description étaient deux ⓘ côte à côte ; elles n'en font plus qu'une (option `hasSingleBubble` de `Card`, choisie carte par carte pour ne changer aucune autre page). La licence, répétée sous le carnet et sous les minutes, n'est plus dite qu'une fois par carte, derrière sa bulle.

## D9 — Le pied du ticket n'est plus collé sur téléphone (revient sur ADR-049 D4)

Sur téléphone, le pied collant du ticket (coût, total, bouton) couvrait le tiers bas de l'écran pendant toute la saisie, y compris les champs de protection. Il reste collant sur tablette (`md:sticky`), où il ne masque rien, et redevient statique sur téléphone et sur ordinateur. Le bouton reste à sa place logique, sous le total.

## D10 — En-têtes et barre du haut à 1 024 px

- **Barre du haut :** le champ de recherche prend `w-44` jusqu'à 1 279 px et `w-64` au-delà ; à 1 024 px il chevauchait l'horloge.
- **En-tête partagé (`WorkspaceHeader` → `PageHeader hasActionsBesideFromXl`) :** les actions passent sous le titre jusqu'à 1 279 px, à côté au-delà. À 1 024 px, un titre long et trois boutons se partageaient 700 px et le titre se coupait sur trois lignes.
- **Agenda compact :** le prochain événement daté n'apparaît plus deux fois (en vedette et dans la liste) ; `nextTimedPublicationOf` le choisit (testé) et la liste compacte l'écarte.

## D11 — Trader : l'instrument choisi dans l'en-tête, et chaque champ de l'ordre

- L'en-tête du Trader montre l'instrument choisi : symbole, dernier cours, variation, état de la place et origine du cours (`InstrumentBarQuote`, le même composant que la barre collée de la fiche).
- Le tableau des ordres gagne la colonne « Validité » (`timeInForce`), la mention « seuil franchi » (`isStopTriggered`) sous le type, et « modifié le … » sous la date quand l'ordre a changé plus d'une minute après son envoi (`updatedAt` ; en deçà, c'est l'exécution immédiate d'un ordre au marché, sans intérêt). Les autres champs de `OrderResponse` y étaient déjà, ou sont dans l'analyse de l'ordre (raison écrite, `note`). `remainingQuantity` se lit dans « Exécuté / total » ; `statusReason` est le code dont `statusDetail`, affiché, est l'explication en français.
- **Frais :** `OrderResponse` n'en porte pas. Ils existent par exécution ; ils sont dans l'analyse de l'ordre (« ses coûts ») et dans l'Historique. Pas de colonne « Frais » dans le tableau des ordres, pas de changement d'API (ligne dans « Demandé mais sans donnée »).

## D12 — Portefeuilles à 7/5

Performance à 7 colonnes, colonne de droite (répartition, exposition par devise, transactions récentes) à 5. Le risque (VaR, Expected Shortfall) reste sur toute la largeur, sous les positions : dans 5 colonnes, la VaR était coupée (ADR-101 D11). Vérifié à 1 440 et 1 024 px : les montants de la répartition et des transactions tiennent sur leur ligne. Le sélecteur « Portefeuille affiché » prend la largeur du nom le plus long (« Concours : Concours de la promotion · USD » se coupait dans 320 px).

## D13 — Historique : chaque champ d'une exécution, et le choix des colonnes

- **Détail :** chaque ligne a un bouton « Ouvrir » (texte complet pour les lecteurs d'écran : « Ouvrir le détail de l'exécution AAPL du … »). Il ouvre un panneau latéral (`ExecutionDetailPanel`) avec tous les champs que renvoie le serveur pour une exécution, identifiants d'exécution, d'ordre et de portefeuille compris.
- **Colonnes :** un sélecteur (`ColumnPicker`, déjà utilisé ailleurs) masque ou réaffiche les colonnes ; toutes sont visibles d'abord ; la date et l'instrument restent toujours (ils disent de quelle ligne il s'agit). Aucune colonne n'est retirée d'office.
- **« Statut » :** l'Historique liste des exécutions, pas des ordres ; une exécution n'a pas de statut dans l'API. Pas de colonne « Statut » (ligne dans « Demandé mais sans donnée »).
- Le cadre défilant du registre est `relative` : sans cela, le texte pour lecteur d'écran des boutons (positionné en absolu) échappait au défilement et élargissait la page de 437 px à 1 024 px.

## Inventaire d'EXT-231 : ancien emplacement → nouvel emplacement

| Élément | Avant | Après |
|---|---|---|
| Descriptions des cartes de Marchés et de Portefeuilles | sous chaque titre | derrière ⓘ du titre |
| « À retenir » de Portefeuilles | phrase sous la carte | derrière ⓘ « À retenir » |
| Licence sous les graphiques et les minutes | phrase visible | bulle « Licence : {source} », à côté de la source |
| Deux ⓘ du carnet d'ordres | deux bulles | une bulle (glossaire et description) |
| Quatre indicateurs de Marchés | quatre cartes | rangée de huit chiffres (les quatre d'avant y sont) |
| Prochain événement de l'agenda compact | en vedette et dans la liste | en vedette seulement |
| Actions de l'en-tête à 1 024 px | à côté du titre | sous le titre |
| Validité, seuil franchi, dernier changement d'un ordre | absents du tableau | dans le tableau des ordres |
| Identifiants d'une exécution, tous ses champs | absents de l'écran | panneau « Détail de l'exécution » |
