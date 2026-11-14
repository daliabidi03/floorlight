# ADR-081 — Laboratoire, Risk Lab et administration : l'essentiel d'abord, les explications repliées

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026 au soir, [`docs/demandes/2026-11-14-design-academie-dali.md`](../demandes/2026-11-14-design-academie-dali.md), lot 4).
- **Exigence :** EXT-115.
- **Prolonge :** [ADR-079](ADR-079-fondations-visuelles-application.md) (fondations), [ADR-080](ADR-080-academie-niveau-professionnel.md) D4 (le volet replié de l'Arène).

## Constat

Captures à 1 440 et 390 px, compte administrateur, de :
- Stratégies, Agent IA, Mes analyses ;
- Stress testing, Actuariat ;
- Supervision, Utilisateurs, Statistiques, Modèles d'IA, Paramètres de simulation.

Les fondations du lot 1 s'y appliquent déjà, sans rien à reprendre :
- image en bandeau ;
- ligne d'objectif ;
- titres équilibrés ;
- 75 signes par ligne ;
- états vides illustrés ;
- barre de progression.

Restaient deux défauts communs.

1. **Quatre façons de replier une explication.** Le triangle du navigateur à gauche (Agent IA, Stratégies, Prédictions, Modèles d'IA), sans flèche (Académie), ou ouverte en grand (Modèles d'IA, Arène).
2. **Des phrases répétées dans un tableau.** Chaque version du score des actifs portait la même phrase de trente mots.

## D1 — Un seul volet replié, fléché, pour toutes les explications

`FoldedPanel` (créé pour l'Arène) devient le seul volet des explications de page :
- « Comprendre l'agent » ;
- « Comment ce résultat est obtenu » ;
- « Comparaison des modèles (n) » ;
- « Comprendre cette page » (Modèles d'IA) ;
- « Comprendre l'Arène » ;
- « Comment apprendre ici ».

Il est natif (`details`), ouvert au clavier, avec une flèche à droite qui tourne à l'ouverture.

Un guide qui se lit dans un service n'est demandé qu'à la première ouverture (`onOpen`), comme avant.

**Modèles d'IA s'ouvre sur les modèles.** Ses quatre réponses passent dans « Comprendre cette page », comme l'Arène. Une erreur du guide reste visible.

Les petits volets internes (« Pourquoi chaque choix », « Jour par jour », « Dictionnaire des colonnes ») gardent leur forme. Ils sont à l'intérieur d'une carte, et une flèche de plus y serait du bruit.

## D2 — Un verdict court dans un tableau

Dans le tableau des versions, chaque version dit en deux lignes :
- « Risque 7,6 % d'erreur, contre 8,5 % » ;
- « Rendement 5,6 % d'erreur, contre 5,5 % ».

Une icône dit le verdict (« meilleur » ou « pas meilleur que sa référence »), lue par les lecteurs d'écran, jamais par la couleur seule.

Seuls les nombres sont dans la police à chiffres tabulaires. La phrase complète reste sur la fiche d'un instrument, où elle est lue une fois.

## Écarté

- **Refaire les pages d'administration une à une.** Elles suivent déjà le gabarit commun (en-tête, onglets, tableau, états) ; les captures n'ont montré aucun chevauchement ni texte coupé.
- **Raccourcir les libellés de la barre latérale qui passent sur deux lignes** (« Contenus pédagogiques », « Paramètres de simulation »). Ce sont les noms des pages, cités dans le guide et par Dali ; les changer casserait des repères.

## Conséquences

- `FoldedPanel` prend `onOpen`. `GuideDetails`, `BacktestGuide`, `TrendPredictionView` et `ModelsGuideCard` l'utilisent.
- `BaselineVerdict` et `baselineLines` (asset-score-text).
- Tests : `AiModelsPage.test.tsx` (verdict calculé à la main : 6,2 % contre 7,1 %, meilleur ; 5,5 % contre 5,4 %, pas meilleur), suites Vitest du laboratoire et de l'administration (646 tests verts), suite de l'interface.
