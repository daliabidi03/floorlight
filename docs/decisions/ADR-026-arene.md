# ADR-026 — L'Arène : concours, défis et badges (Phase 6, tranche 6f)

- **Statut :** accepté le 03/11/2026 (concours ; défis, badges et statistiques complètent la tranche).
- **Exigences concernées :**
  - FOR-06 (concours avec portefeuille dédié, dates, règles et classement ajusté au risque, pas seulement le rendement brut ; défis individuels ; badges) ;
  - ADM-11 (statistiques des concours, décision du 31/10/2026) ;
  - TRD-04 (portefeuilles virtuels), SEC-05 (journal d'audit).
- **Liens :**
  - [ADR-002 D6](ADR-002-architecture.md) : argent en cohérence forte, verrou du portefeuille ;
  - [ADR-012 D7](ADR-012-trading-portefeuille-risque.md) : réinitialisation d'un portefeuille ;
  - [ADR-005 §4](ADR-005-securite-identite-audit.md) : permissions `arena:compete`, `competition:manage` ;
  - formules F-ARN-01 et suivantes dans [formules.md](../formules.md).

## Contexte

Le module `challenges` de core-api existe depuis la Phase 1, vide. Un concours met des élèves en compétition sur une période, chacun avec le même capital ; le sujet exige un classement « ajusté au risque, pas seulement le rendement brut ».

## D1 — Un portefeuille de concours, dans le module des portefeuilles

- Options :
  - (a) un portefeuille ordinaire, nommé d'après le concours ;
  - (b) un portefeuille d'un type à part (`COMPETITION`), avec une fenêtre de trading ;
  - (c) une comptabilité propre au module `challenges`.
- **Choix : (b).** (a) laisserait réinitialiser le portefeuille (le capital revient : la triche est trop facile) et trader hors des dates. (c) dupliquerait le grand livre, ses verrous et le modèle d'exécution (ADR-002 D6, D7).
- **Règles du type `COMPETITION`**, tenues par le module des portefeuilles :
  - ouvert à l'inscription, avec le capital et la devise du concours ; hors de la limite des 10 portefeuilles personnels ;
  - jamais réinitialisé (refus expliqué) ;
  - **fenêtre de trading** : un ordre ne se passe qu'entre le début et la fin du concours (`TradingAccount.isTradingOpen`, vérifié par le trading à la saisie) ; une exécution hors de la fenêtre, par exemple d'un ordre à cours limité déclenché après la fin, est refusée par le grand livre (`LedgerOutcome.Refused`), dans la transaction de l'exécution.
- Le module `challenges` n'appelle que l'API publique `CompetitionPortfolios` (ouvrir, valoriser) : les frontières de Spring Modulith restent vérifiées.

## D2 — Classement ajusté au risque : rendement moins la moitié du drawdown maximal

- Options :
  - (a) ratio de Sharpe ;
  - (b) ratio de Calmar (rendement / drawdown maximal) ;
  - (c) score = rendement − ½ × drawdown maximal.
- **Choix : (c)**, F-ARN-01. Un concours dure de quelques jours à quelques semaines : (a) se calcule sur trop peu de points, et n'existe pas pour un portefeuille resté en liquidités (écart-type nul). (b) récompense une perte plus forte : −5 % avec 10 % de drawdown donnerait −0,5, mieux que −5 % avec 2 % (−2,5). (c) se lit simplement (« chaque point de perte maximale coûte un demi-point de rendement »), existe toujours et ne s'inverse jamais.
- **Valeurs** : celle de chaque portefeuille de concours relevée à l'inscription, toutes les heures pendant le concours et à la fin (table `competition_snapshots`), plus la valeur du moment pour le classement en direct. Égalités : rendement, puis inscription la plus ancienne.
- **À la fin** : un passage planifié fige le classement final (rang, rendement, drawdown, score) dans les inscriptions.

## D3 — Inscriptions

- Une inscription par élève et par concours, avant la fin du concours. Permissions `arena:compete` **et** `order:place` : concourir, c'est trader le portefeuille dédié ; un analyste ou un formateur, qui ne passe pas d'ordres (ADR-005 §4), suit les classements sans s'inscrire, et l'écran le lui explique. Le classement montre le nom d'affichage choisi par chaque compte (modifiable dans « Mon profil ») ; jamais l'adresse électronique.

## D4 — Gestion des concours

- Permission `competition:manage` (formateur, administrateur), dans l'Arène : créer (titre, description, règles, dates, capital, devise), modifier tant que le concours n'a pas commencé, archiver (il disparaît de la liste des élèves ; inscriptions et classements restent). Chaque action est inscrite au journal d'audit.

## Écartés

- **Classement au rendement brut** : exclu par le sujet.
- **Recalcul de toute la courbe par market-engine à chaque lecture du classement** : un appel par participant ; les relevés horaires suffisent et répondent en quelques millisecondes.
- **Inscription automatique de tous les élèves** : un concours se choisit.

## Conséquences

- `core.portfolios` reçoit un type et une fenêtre de trading ; nouvelles tables `competitions`, `competition_entries`, `competition_snapshots`.
- L'écran des portefeuilles montre le type « Concours » et ne propose pas de réinitialiser un tel portefeuille.
