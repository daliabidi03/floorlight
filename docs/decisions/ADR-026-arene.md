# ADR-026 — L'Arène : concours, défis et badges (Phase 6, tranche 6f)

- **Statut :** accepté le 03/11/2026 (concours D1-D4 ; défis et badges D5-D7 ; statistiques D8).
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

## D5 — Défis individuels : un catalogue livré, vérifié sur l'historique du compte

- Options :
  - (a) un catalogue de défis livré avec l'application, chacun vérifié sur l'historique réel du compte, lu par les API publiques des modules ;
  - (b) des défis écrits par le formateur avec un moteur de règles ;
  - (c) des défis générés chaque semaine.
- **Choix : (a).** Comme les exercices (ADR-023 D11), un défi se vérifie sur ce que l'élève a vraiment fait ; (b) demanderait un langage de règles à valider et à expliquer, pour peu de défis ; (c) n'a de sens qu'avec beaucoup d'élèves.
- **Neuf défis** (FOR-06), chacun avec une cible : premier ordre exécuté ; acheter dans les quatre classes d'actifs ; poser un stop (stop-loss ou suiveur) ; dix ordres exécutés ; cinq leçons lues ; trois quiz de leçon réussis ; une évaluation finale réussie ; s'inscrire à un concours ; finir dans les trois premiers d'un concours d'au moins cinq participants (un podium à trois inscrits ne dirait rien).
- **Toujours sur l'historique, jamais sur l'état du moment** : ordres exécutés et leur dernière exécution, protections posées un jour (en place, déclenchées ou retirées), lectures et réussites datées, inscriptions et classements finals. Vendre ensuite ne retire rien ; la date d'un défi réussi est celle de l'événement qui l'a rempli (le 5e ordre, la 4e classe d'actifs…), pas celle où l'Arène l'a vu.
- **Vérifié à la lecture** (`GET /api/v1/me/challenges`) ; la première réussite constatée est gardée (`challenge_completions`) : le badge reste acquis même si l'historique change (portefeuille réinitialisé, concours archivé).
- Le module `challenges` lit `portfolio.OwnerPositions`, `trading.OwnerTrading`, `market.InstrumentCatalogue` et la nouvelle API `learning.LearnerMilestones` (dates des leçons lues, des quiz et évaluations réussis).

## D6 — Badges : un par défi réussi

- Options : (a) des badges à part, avec leurs propres règles ; (b) un badge par défi, gagné à sa réussite.
- **Choix : (b).** Un seul mécanisme à expliquer : « réussir un défi donne son badge ». Le nom et l'icône du badge sont dans le catalogue ; l'Arène montre les badges gagnés (avec leur date) et ceux qui restent à gagner, avec leur défi.

## D7 — Données personnelles

- L'export des données personnelles (SEC-05) reçoit une section « arène » : inscriptions aux concours (concours, date, rang et score finals) et défis réussis. La suppression d'un compte l'anonymise (identité) : ses lignes de classement montrent « Compte supprimé ».

## D8 — Statistiques de l'Arène pour l'administration (ADM-11)

- Options :
  - (a) un champ de plus dans la vue d'ensemble (`GET /api/v1/admin/statistics`) ;
  - (b) un onglet « Arène » et sa route, `GET /api/v1/admin/statistics/arena?days&population`, mêmes filtres et même permission `statistics:read` ;
  - (c) les chiffres dans l'Arène, pour le formateur.
- **Choix : (b).** La vue d'ensemble reste légère (relue toutes les 15 s) ; (c) donnerait au formateur des chiffres de toute la population, réservés à `statistics:read`. L'onglet vit dans l'adresse (`?onglet=arene`), comme ceux de l'Arène.
- **Lecture SQL dédiée** (ADR-019 D3) : `admin.infrastructure.JdbcArenaReadings`, sur un même instantané ; à la demande, sans vue des jours clos (quelques concours, une ligne par défi réussi). Comptes clients de la population choisie (tous, vrais, démonstration), comme les autres statistiques. Les titres des défis viennent du catalogue, par l'API publique `challenges.ChallengeCatalogue` : l'administration n'en garde aucune copie.
- **Ce qu'on voit :**
  - quatre nombres : concours en cours, à venir, inscriptions de la période, badges gagnés pendant la période ;
  - les concours qui finissent pendant la période ou après (en cours, à venir, terminés, puis archivés ; les plus récents d'abord dans chaque groupe) : inscrits, inscrits qui ont fait exécuter au moins un ordre dans le portefeuille du concours, meilleur score et score médian finals (F-ARN-02) une fois le classement figé ; chacun mène à son classement ;
  - chaque défi du catalogue, même sans réussite : comptes qui l'ont réussi, et ceux de la période.
- **Limite dite à l'écran :** un défi se vérifie quand l'élève ouvre l'Arène (D5) : les réussites comptées sont celles **constatées**. Évaluer tous les comptes à chaque lecture des statistiques relirait l'historique de chacun.

## Écartés

- **Classement au rendement brut** : exclu par le sujet.
- **Recalcul de toute la courbe par market-engine à chaque lecture du classement** : un appel par participant ; les relevés horaires suffisent et répondent en quelques millisecondes.
- **Inscription automatique de tous les élèves** : un concours se choisit.

## Conséquences

- `core.portfolios` reçoit un type et une fenêtre de trading ; nouvelles tables `competitions`, `competition_entries`, `competition_snapshots` (V48), puis `challenge_completions` (V49).
- Nouvelles API publiques : `portfolio.CompetitionPortfolios`, `learning.LearnerMilestones`, `challenges.ChallengeCatalogue` ; `trading.OwnerTrading` donne aussi l'historique des protections.
- Statistiques : `GET /api/v1/admin/statistics/arena`, onglet « Arène » de Administration › Statistiques.
- L'écran des portefeuilles montre le type « Concours » et ne propose pas de réinitialiser un tel portefeuille.
