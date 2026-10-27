# ADR-007 — Marchés et données (Phase 3)

- **Statut :** accepté le 27/10/2026, complété à chaque tranche de la Phase 3. Les décisions ont été prises en autonomie (CLAUDE.md §14).
- **Exigences :**
  - de la phase : OBJ-03, UI-06, UI-07, ANA-01, ANA-02, ANA-03, ADM-02, ADM-06 ;
  - touchées : TRD-01 (catalogue), SEC-06 (WebSocket), NFR-01 (latence), NFR-03 (320 px).
- **Documents liés :**
  - [ADR-002](ADR-002-architecture.md) : D4 WebSocket, D5 prix temps réel, D7 exécution, D9 données ;
  - [ADR-005](ADR-005-securite-identite-audit.md) : permissions ;
  - [`docs/formules.md`](../formules.md), [`docs/modele-de-donnees.md`](../modele-de-donnees.md) §3.

La phase est construite en **7 tranches verticales** (règle d'or 14). Chaque tranche va de la base de données à l'écran ; chacune ajoute ici ses décisions.

| Tranche | Contenu | Statut |
|---|---|---|
| 1 | Instruments, places de cotation, horaires, écran Marchés, recherche Ctrl+K | ✅ |
| 2 | Prix en temps réel : modèles, Redis, core-api, WebSocket authentifié | à faire |
| 3 | Bougies, historique, Rejeu, Fiche actif avec graphique | à faire |
| 4 | Analyse technique | à faire |
| 5 | Fondamentaux, actualités, macroéconomie | à faire |
| 6 | Mode Réel différé | à faire |
| 7 | Administration (ADM-02, ADM-06) | à faire |

---

## D1 — Catalogue : 21 instruments sur 6 places de cotation (tranche 1)

**Classes d'actifs** (TRD-01 : au moins 5 instruments par classe, sur au moins 3 places) :

| Classe | Instruments | Place |
|---|---|---|
| Actions (6) | Coca-Cola, JPMorgan Chase, IBM | NYSE |
| | TotalEnergies, Sanofi, Airbus | Euronext Paris |
| Obligations (5) | Trésor US 2028, 2035, 2055 | Bons du Trésor US (de gré à gré) |
| | OAT France 2036, Bund Allemagne 2035 | Emprunts d'État de la zone euro (de gré à gré) |
| Matières premières (5) | Pétrole WTI, gaz naturel, or, argent, cuivre | CME Globex |
| Devises (5) | EUR/USD, GBP/USD, USD/JPY, USD/CHF, EUR/GBP | Forex |

**Pourquoi ces instruments ?**

- Ils sont connus des étudiants.
- Ils couvrent les deux places européenne et américaine.
- Ils ont un historique gratuit (tranche 3).

**Obligations : des émissions types.**

- Leurs caractéristiques (coupon, échéance) sont choisies pour l'apprentissage, et l'écran l'indique.
- Leur prix suivra la courbe des taux réelle de leur devise : Trésor américain, BCE.

**Symboles internes.** Ils sont courts et stables : `KO`, `UST-2035`, `EURUSD`.

- Ils servent dans les URL, les canaux Redis et les destinations WebSocket.
- Format imposé : majuscules, chiffres et tirets, au plus 20 caractères. Il est vérifié par la base (`CHECK`), le domaine et l'API.
- Le symbole chez le fournisseur d'historique (`TTE.PA`, `CL=F`) est rangé à part, dans `history_symbol`.

**Prix de référence.**

- Ce sont les derniers cours relevés le 27/10/2026 (Yahoo Finance, graphique journalier).
- Ils servent uniquement à démarrer la simulation quand aucun historique n'est importé.
- Le prix de référence d'une obligation est calculé à partir des courbes du 26/10/2026 : Trésor américain, et courbe AAA de la BCE.

**Données de référence versionnées.** Le catalogue est écrit dans une migration Alembic (`0002`) : une base neuve est complète dès `task up`.

## D2 — Horaires de séance (tranche 1)

**Description.**

- Chaque place est décrite dans **son heure locale**, avec un fuseau IANA : `America/New_York`, `Europe/Paris`, `America/Chicago`.
- Chaque séance a une ouverture, une clôture et, au besoin, une pré-ouverture :
  - NYSE : 06:30 → 09:30 ;
  - Euronext Paris : 07:15 → 09:00 ;
  - CME Globex : une heure le dimanche.
- Une séance peut se terminer un autre jour. Exemples :
  - CME : du dimanche 17:00 au lundi 16:00 ;
  - Forex : du dimanche 17:00 au vendredi 17:00.

**Changements d'heure.**

- Ils sont calculés par `zoneinfo`, jamais à la main.
- Ils sont vérifiés par des tests calculés à la main sur l'automne 2026 : Europe le 25/10, États-Unis le 01/11.

**États** (docs/02 §4) :

- `PRE_OPEN` (pré-ouverture) ;
- `OPEN` (séance) ;
- `CLOSED` (clôture).

Le serveur calcule l'état et le prochain changement ; l'interface les affiche dans le fuseau de l'utilisateur.

**Limite assumée : les jours fériés ne sont pas modélisés.** Le fil des prix s'arrêterait un 25 décembre réel ; ici, il continue. L'écran le signale.

**Temps de séance par an**, pour annualiser une volatilité (tranche 2) : 252 jours, multipliés par la durée moyenne d'une séance de la place.

- NYSE : 6,5 h × 252 = 5 896 800 s.
- Forex : 24 h × 252 jours.

## D3 — Erreurs et contrat du moteur de marché (tranche 1)

**Erreurs au format Problem Details, comme core-api.**

- Paramètre invalide : 400 `VALIDATION_FAILED`, avec `errors[{field, message}]` en français.
- Instrument inconnu : 404 `INSTRUMENT_NOT_FOUND`.

**Contrat OpenAPI exact.**

- La réponse 422 que FastAPI ajoute d'office est retirée.
- Toutes les erreurs sont déclarées en `application/problem+json`.
- Un test le vérifie route par route.

**Montants et pas de cotation** : `Decimal` côté Python, texte en JSON (`"0.01"`), jamais un nombre à virgule flottante (CLAUDE.md §9).

**Permission.** Lire le catalogue exige `market:read`. Tous les rôles l'ont ; un jeton sans elle reçoit 403.

## D4 — Recherche et barre du haut (tranche 1)

**Recherche.**

- Le catalogue est petit (21 instruments). Il est lu une fois, gardé 5 minutes, puis filtré dans le navigateur, sans accents ni majuscules.
- Le serveur sait aussi filtrer (`assetClass`, `query`), pour les autres clients de l'API.

**`Ctrl+K` (ou `Cmd+K`)** ouvre une palette de commandes accessible au clavier :

- motif « combobox » de l'ARIA Authoring Practices ;
- flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.

**Barre du haut.**

- Elle montre l'heure dans le fuseau de l'utilisateur et le nombre de places en séance. Un menu détaille chaque place et son prochain changement.
- Elle tient dès 320 px : la correction du problème ouvert n° 7 est vérifiée sur tous les écrans par `e2e/responsive.spec.ts`.

---

## Conséquences

- Le moteur de marché lit désormais sa base. Ses tests d'intégration utilisent un vrai PostgreSQL (Testcontainers), avec le même rôle et les mêmes migrations qu'en production.
- Un instrument n'est jamais créé à la main en base : on l'ajoute par une migration, puis par l'administration en tranche 7.
