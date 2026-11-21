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
