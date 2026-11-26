# Inventaire de la fiche instrument (EXT-23)

> Mis à jour le 21/11/2026 (EXT-230) : l'inventaire de la fiche « terminal hybride » est dans l'[ADR-102 D1](../decisions/ADR-102-fiche-instrument-et-finitions.md). Le relevé ci-dessous est celui d'EXT-23.

Relevé le 07/11/2026 dans `InstrumentPage.tsx` et `PublicInstrumentPage.tsx`, avant la refonte. Chaque ligne dit où l'élément se trouve après. Vérifié par `InstrumentPage.test.tsx` (« rien de l'ancienne fiche ne disparaît ») et `PublicInstrumentPage.test.tsx`.

## Fiche connectée

| Élément avant | Où après | Condition |
|---|---|---|
| Lien « Tous les marchés » | en-tête, toujours visible | |
| Classe d'actif et place, avec bulles | en-tête | |
| Nom (transition de vue), symbole | en-tête | |
| État de séance et bulle | en-tête | |
| « Non négociable » et bulle | en-tête | indice |
| Bouton « Trader » | en-tête | `order:place`, instrument négociable |
| Chargement, 404, erreur | avant les onglets | |
| Cotation (`InstrumentQuoteCard`) | Aperçu | |
| Graphique, indicateurs, mouvements inhabituels (`InstrumentChartCard`) | Graphique | |
| Prédiction de tendance (`TrendPredictionCard`) | Prédiction IA | `ai:use` |
| Signaux de marché (`MarketSignalsCard`) | Technique | `ai:use` |
| Score de l'actif (`AssetScoreCard`) | Prédiction IA | `ai:use` |
| Sentiment (`SentimentCard`) | Actualités et sentiment | `ai:use` |
| Fondamentaux et laboratoire de courbe (`InstrumentFundamentalsCard`) | Fondamentaux | |
| Actualités (`NewsCard`) | Actualités et sentiment | |
| Caractéristiques (`InstrumentTermsCard`) | Aperçu | |
| Horaires (`TradingHoursCard`) | Aperçu | |
| Liens officiels (`OfficialLinksCard`) | Liens officiels | |
| Historique et provenance (`InstrumentHistoryCard`) | Données et provenance | |
| Prix de départ du mode Simulé (dans Caractéristiques jusqu'à EXT-242) | Données et provenance | |

**Ajout :** une lecture des indicateurs (`TechnicalReadingsCard`) dans Technique, pour que cet onglet ait du contenu sans `ai:use`.

## Fiche publique

| Élément avant | Où après | Condition |
|---|---|---|
| Lien « Tous les marchés » | en-tête | |
| Classe, place, nom, symbole, état, « Non négociable » | en-tête | |
| Chargement, 404, erreur | avant les onglets | |
| Dernier cours, ou cours réservé et connexion | Aperçu | |
| « Un an de séances » et son squelette | Aperçu | cours affichable |
| Caractéristiques, horaires | Données et provenance | |
| Actualités | Actualités | au moins un titre |
| Liens officiels | Liens officiels | |
| Historique et provenance | Données et provenance | |
| « Se connecter pour trader » | sous les onglets, toujours visible | instrument négociable |
