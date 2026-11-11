# ADR-060 — Stratégies, Agent IA, Mes analyses et Modèles d'IA expliqués

- **Statut :** accepté le 11/11/2026, décisions prises en autonomie (programme de la semaine, lot G).
- **Exigences :** EXT-77, EXT-78, EXT-79, EXT-80 ; renforce ANA-03 à ANA-05, IA-AGT-01 à IA-AGT-04, UI-09, EXT-21, ADM-07, ADM-04 ; corrige EXT-16.
- **Liens :** [ADR-002](ADR-002-architecture.md) D7 (un seul modèle d'exécution), [ADR-021](ADR-021-strategies-et-backtesting.md), [ADR-028](ADR-028-ia-des-marches.md), [ADR-046](ADR-046-strategies-et-agent.md), [ADR-058](ADR-058-marches-expliques.md) (guides écrits une fois, lus dans le code).

## Contexte

La demande : des stratégies claires (quel outil, comment, pourquoi ce résultat), avec le moins de texte possible ; un agent de trading dont on sait ce qu'il est, à quoi il sert, où il tourne, comment il fonctionne et sur quelles données il apprend ; un export CSV de « Mes analyses » beaucoup plus détaillé (paramètres, provenance, versions, résultats étape par étape, horodatage) avec un dictionnaire des colonnes ; une page « Modèles d'IA » qui dit pourquoi elle existe, quand s'en servir, à quoi elle sert et sur quels critères les modèles sont choisis.

## D1 — Les explications sont écrites une fois, par le service qui calcule

Comme au lot E (ADR-058) : market-engine écrit le guide du backtest (`GET /api/v1/market/backtest-guide`), ai-service ceux de l'agent (section `agent` de `GET /api/v1/ai/guide`) et de la page « Modèles d'IA » (`GET /api/v1/ai/models-guide`, réservé à `ai_model:manage`). Chaque réglage cité (nombre de séances, pas d'apprentissage, couches du réseau, fenêtres de validation, références) est lu dans le code qui l'applique : un test échoue si le texte et le code divergent. L'écran n'écrit aucun chiffre lui-même (règle d'or 15).

**Écarté :** des textes dans le frontend, qui vieilliraient au premier réglage changé.

## D2 — Le moins de texte possible : un schéma, une liste, des bulles

Le backtest s'explique dans un volet replié : cinq étapes en schéma (historique → signaux → ordres au modèle d'exécution → courbe → mesures), chacune avec son outil, puis une ligne par mesure (comment on l'obtient, ce qu'elle dit, sa fiche de `docs/formules.md`). Les termes ont leurs quatre réponses au glossaire (V81). L'agent suit la même forme : cinq questions, une décision en cinq étapes, ses deux méthodes avec leurs réglages. Sur téléphone, aucun tableau ne défile de côté : les lignes s'empilent.

## D3 — L'export détaillé : une ligne par valeur, relue dans l'API

| Option | Pour | Contre |
|---|---|---|
| **Format long, construit dans le navigateur à partir du détail de chaque analyse, retenu** | une seule forme de tableau pour les onze sortes d'analyses ; tout ce que le service garde, sans rien recopier à la main ; le client généré lit le détail, comme l'écran qui rouvre l'analyse | une analyse de l'agent fait environ 17 000 lignes |
| Une colonne par champ | lisible pour une sorte d'analyse | onze schémas différents dans un même fichier |
| Un export par service, réuni par le gateway | calcul côté serveur | quatre implémentations, et le gateway n'assemble pas de contenu |

Chaque ligne dit l'analyse, son service, l'adresse d'API lue, le niveau de détail (« complet », ou « résumé » quand le service ne garde que la ligne de la liste : rapport hebdomadaire, recommandation, calcul en cours), la section, le chemin dans le contrat OpenAPI, l'étape et sa date, la valeur sans arrondi (virgule décimale) et sa nature, et l'heure de lecture. Les sections se déduisent des noms du contrat par des règles testées (provenance, méthode et versions, explications, paramètres, identifiants, horodatage, étapes, résultats). Une valeur est une étape quand son élément de série porte sa date, ou quand un axe de dates de même longueur (`days`, `years`) la donne. Vingt analyses au plus par export (les plus récentes de la sélection) ; une lecture impossible devient une ligne « Lecture impossible » avec le message de l'API, jamais un oubli. Les modèles de tarif et de sinistralité joignent la fiche du jeu d'assurance sur lequel ils apprennent (nom, lien, licence, date), leur provenance. Le dictionnaire (chaque colonne avec un exemple, chaque section) est à l'écran et en CSV.

## D4 — « Modèles d'IA » : les quatre réponses visibles, les critères dans un volet

Les quatre réponses (pourquoi, quand, à quoi, comment) ouvrent la page. Les critères se lisent famille par famille dans un volet : modèles en concurrence, séances qui les jugent, critère du retenu, référence à battre, qui active une version. Quatre familles d'ai-service : tendance (plus petite erreur absolue moyenne hors échantillon, face à la référence naïve), note des actifs (chaque cible face à sa référence), sentiment (face à la classe majoritaire), agent (face à l'achat-conservation et au croisement de moyennes). Les modèles du stress test gardent leur section, écrite par risk-lab.

## D5 — Correction trouvée en vérifiant : la marche en direct (EXT-16)

En ouvrant un backtest, un compte sans `portfolio:manage` (l'analyste) déclenchait un 403 sur `/api/v1/portfolios` : le formulaire de marche en direct lisait ses portefeuilles. Il n'apparaît plus qu'avec cette permission, comme la liste des stratégies en direct de la même page. Un test reproduit le défaut.
