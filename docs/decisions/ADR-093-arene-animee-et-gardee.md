# ADR-093 — L'Arène animée par le formateur et gardée contre la triche

- **Statut :** accepté le 17/11/2026, décisions prises en autonomie (mission [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), lot E).
- **Exigences :** EXT-155, EXT-156.
- **Prolonge :** ADR-026 (l'Arène). **Formule :** F-ARN-03.

## Ce qui existait

Concours avec règles, portefeuille dédié et sans remise à zéro, ordres limités aux dates du concours, classement ajusté au risque, en direct puis figé, et neuf badges.

## D1 — Brouillon, puis publication (V95)

- Un concours naît **brouillon**. Seul qui gère les concours le voit (`competition:manage`) ; pour un élève, il n'existe pas (404, comme un concours archivé).
- « Publier » le montre aux élèves, une fois pour toutes. Le geste est audité (`COMPETITION_PUBLISHED`).
- Les concours d'avant restent visibles : ils sont publiés à leur date de création.

## D2 — Les annonces du formateur

- Le formateur écrit des annonces de 1 à 500 caractères sur un concours **publié**. Elles sont lues sur sa page, la plus récente d'abord, et auditées (`COMPETITION_ANNOUNCED`).
- Pas de notification poussée pour l'instant : la page du concours suffit, et le module des notifications reste inchangé. Ce point est à reprendre si les formateurs le demandent.

## D3 — Les garde-fous contre la triche

| Garde-fou | Pourquoi | Où |
|---|---|---|
| Portefeuille dédié, sans remise à zéro (déjà là) | on ne recommence pas après une mauvaise passe | ADR-026 |
| Ordres seulement pendant le concours (déjà là) | pas d'ordre placé avant le départ ou après la fin | ADR-026 |
| **Inscriptions closes dans le dernier cinquième** | on ne rejoint pas un concours presque fini pour un rang sur un seul ordre heureux | `Competition.entriesCloseAt` |
| **Au plus 50 ordres par jour** sur un portefeuille de concours | le bruit qui tente sa chance n'est pas une stratégie ; la plateforme n'est pas un banc de tir | `OrderService` |

Une détection de comportements suspects (statistique sur les ordres) n'est pas faite. Sans données réelles de concours pour la calibrer, elle produirait de faux coupables. Elle reste à faire, avec les données des premiers concours.

**Les données pendant le concours.** Ce sont les cours de la plateforme : réels différés quand une source existe, sinon simulés. Chaque cours porte son badge. La page du concours le dit avec les garde-fous. Un mode « réel seulement » par concours exclurait les instruments sans source : il est écarté pour l'instant.

## D4 — Statistiques par participant

- Le classement gagne le **Sharpe** quotidien (F-ARN-03) et le nombre d'**ordres exécutés**, lu par l'API du module Trading (`OrderCounts`).
- Le Sharpe vient du dernier relevé de chaque jour, et il en faut cinq au moins. Avant, l'écran écrit « — » plutôt qu'un chiffre sans sens.

## D5 — Calendrier et concours passés

- L'Arène range les concours en cours et à venir **par mois de début** (le calendrier), puis les **concours passés**, du plus récent au plus ancien, avec leur classement figé.
- Le serveur dit si l'inscription est ouverte (`isOpenForEntries`) : son horloge fait foi, pas celle du navigateur.
