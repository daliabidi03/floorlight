# ADR-094 — Moins de requêtes par page, sans relever le quota

- **Statut :** accepté le 18/11/2026 (demande [`docs/demandes/2026-11-18-requetes-par-page.md`](../demandes/2026-11-18-requetes-par-page.md)).
- **Exigences :** NFR-01 (performance), SEC-06 (rate limiting).
- **Prolonge :** ADR-005 §9 (quota de l'API : 20 requêtes par seconde et par utilisateur, rafale de 80), ADR-002 (propriété des données, contrats générés).
- **Mesure :** [`docs/evaluations/requetes-par-page-2026-11-18.md`](../evaluations/requetes-par-page-2026-11-18.md).

## Contexte

Le 18/11 au matin, mesuré sur la plateforme en ligne, écran par écran, pour les quatre rôles :

- chaque chargement complet payait **11 requêtes authentifiées pour le seul cadre** de l'application (compte, préférences, photo, liste de suivi, alertes, cloche, catalogue entier, catalogue d'origine, mode des données, places, cotations du bandeau) ;
- les tableaux de bord en demandaient 21 à 30 ; « Mes analyses » 21 à 24 ; le stress testing 20 ;
- trois chargements en deux secondes dépassaient donc la rafale de 80, et l'écran affichait « Trop de requêtes ».

Relever la rafale aurait caché le défaut sans le corriger. La demande l'exclut, sauf si l'objectif n'est pas tenu après les corrections.

## D1 — Des lectures groupées, une par service, rangées dans le cache de chaque lecture séparée

| Lecture groupée | Remplace | Service |
|---|---|---|
| `GET /api/v1/me/startup` | compte, préférences, photo, liste de suivi | core-api (`identity`) |
| `GET /api/v1/me/notifications/summary` | cloche, alertes de prix | core-api (`notifications`) |
| `GET /api/v1/market/opening` | mode des données, places de cotation | market-engine |
| `GET /api/v1/market/my-analyses` | backtests, robustesse, paires, calculs | market-engine |
| `GET /api/v1/ai/my-analyses` | prédictions, agent, recommandations, analyses d'actifs, calculs | ai-service |

- **Une par module ou service, jamais à cheval.** Une lecture qui irait chercher dans deux modules de core-api créerait une dépendance de plus entre eux (Spring Modulith). Le compte et la cloche restent donc deux lectures.
- **Chaque partie est exactement la lecture séparée**, construite par le même code. Un test d'intégration par lecture le prouve, en comparant les deux.
- **Chaque partie garde sa permission.** Sans la permission, elle vaut `null` et n'est pas lue (par exemple la liste de suivi sans `market:read`, les backtests sans `strategy:run`).
- **Côté interface**, chaque partie est rangée dans le cache TanStack Query de sa lecture séparée. Les écrans ne changent pas : ils lisent les mêmes clés. Les lectures séparées attendent la lecture groupée, puis trouvent leurs données déjà fraîches.
- **En cas d'échec** de la lecture groupée, chaque écran relit sa partie seule, comme avant.
- Les lectures séparées restent ouvertes : relectures périodiques, invalidations après une action.

## D2 — Le catalogue et le glossaire gardés le temps de la visite

- Le catalogue entier, le catalogue d'origine et le glossaire sont **identiques pour tous les comptes**. Ils sont gardés dans `sessionStorage` (cet onglet, cette visite), avec leur date de lecture.
- Une page rechargée ou ouverte par un lien les remet dans le cache avec cette date : **leur fraîcheur reste celle de la lecture** (5 minutes pour le catalogue, 30 pour le glossaire).
- Une invalidation, par exemple après la modification d'un instrument par l'administrateur, repart toujours vers le serveur.
- Rejeté : un en-tête `Cache-Control: max-age` sur ces réponses. Le cache du navigateur aurait servi l'ancienne copie même après une invalidation, jusqu'à 5 minutes après la modification d'un instrument.
- Rien de propre à un compte n'est gardé ainsi.

## D3 — Sous la ligne de flottaison, lu en devenant visible

- Sur les tableaux de bord, les blocs du bas ne lisent leurs données qu'en devenant visibles :
  - indicateurs de risque, derniers ordres, « Ce qui compte maintenant » ;
  - chez l'administrateur, tout le portefeuille d'exemple.
- L'observation commence une fois le premier écran lu, plus aucune lecture en cours : avant, ses cartes en chargement sont plus courtes, et le bloc paraîtrait à l'écran sans y être.
- La visite enregistrée pour « depuis votre dernière visite » part avec ce bloc. Elle compte donc quand le bloc a été vu, ce qui correspond à son sens.

## D4 — Les doublons supprimés à leur cause

- **Le portefeuille et la liste.** `/portfolios/{id}` et chaque élément de `/portfolios` sont construits par le même `PortfolioResponse.from`. Le portefeuille part donc de la liste, tant qu'elle est fraîche (`initialData`).
- **La liste de suivi de la barre latérale** lisait le catalogue entier (plus de 1 000 instruments) même vide. Elle ne le lit plus que s'il y a des lignes à montrer.
- **Les auteurs des résultats** (administrateur) étaient demandés trois fois, à l'arrivée de chacune des trois listes. Ils le sont maintenant une fois, les trois listes arrivées. Un test reproduit le défaut.
- **L'ouverture** était relancée par chaque nouvel abonné après un échec. Elle ne l'est plus (`retryOnMount: false`).

## D5 — Le quota ne change pas

L'objectif (15 requêtes authentifiées au plus par écran, cinq écrans en trois secondes sans 429) est vérifié sur la plateforme réelle par `e2e/request-budget.spec.ts`. Ce fichier passe seul, après tous les autres parcours. La rafale reste à 80 et le débit à 20 par seconde (ADR-005 §9). Si une mesure future dépasse l'objectif, la réponse reste une lecture de moins, pas un quota de plus.

## Conséquences

- Cinq routes nouvelles, chacune couverte par ses tests d'intégration et ses contrats OpenAPI. Les gardes de routes des services Python (protection, matrice des rôles) passent sans changement.
- La fausse plateforme des tests d'interface fabrique les lectures groupées à partir des lectures séparées de chaque test, comme le serveur, permissions comprises. Les tests existants gardent ainsi leur sens.
- Les parcours qui lisent un bloc du bas du tableau de bord descendent d'abord jusqu'à lui (`revealDeferredSections`).
- Les logos (images publiques, sans jeton) restent comptés par adresse IP, à part. Ils se chargent déjà en différé (`loading="lazy"`) et sont gardés une semaine par le navigateur. Un défilement très rapide de tout le catalogue de `/markets` peut encore en refuser quelques-uns : l'image laisse alors place au monogramme. C'est noté au journal, hors du périmètre de cette demande.
