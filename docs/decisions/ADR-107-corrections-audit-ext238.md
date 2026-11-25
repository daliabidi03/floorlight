# ADR-107 — Corriger ce que l'audit EXT-238 a trouvé (EXT-240)

- **Statut :** accepté le 24/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-24-ext240.md`](../demandes/2026-11-24-ext240.md) : « prends la décision la plus prudente, note-la dans l'ADR et continue »).
- **Exigence :** EXT-240 (corrections des lots 0, 1, 2 et 4 de [`docs/audit/ext238/08-remediation-roadmap.md`](../audit/ext238/08-remediation-roadmap.md)).
- **Prolonge :** ADR-034 (valeurs de marché, règle d'or 19), ADR-091 (historique détaillé, V94), ADR-045 (portefeuilles d'exemple), ADR-016 D10 (un module fournit un port déclaré par un autre), ADR-017 (clients de démonstration), ADR-032 (vérification locale).
- **Numéro :** ADR-107 est le premier numéro libre (ADR-105 est le dernier ; ADR-106 est réservé à la Formation).

## Contexte

L'audit EXT-238 a trouvé une anomalie P0 (AUD-01) : le 08/11/2026, un parcours de test a fait passer le moteur de marché de Réel différé à Rejeu historique puis à Simulé ; pendant ces 8 secondes, les ordres en attente des six portefeuilles d'exemple se sont exécutés aux prix d'une séance de 2024 (AAPL vendu 221,49 USD, JPM acheté 208,75 USD), et ces exécutions sont comptées dans des portefeuilles présentés comme « Réel différé ». La source du prix d'une exécution n'était ni exposée par l'API ni, avant le 18/11, enregistrée (AUD-04).

La demande fixe l'ordre des PR (provenance, puis secrets, puis données de marché, qualité et démonstration), donne l'autorisation de corriger AUD-01 et AUD-02, et demande la règle la plus prudente pour les ordres en attente pendant un changement de mode.

## D1 — Chaque exécution dit la source et le mode de son prix (AUD-04)

- **Enregistré.** `executions.price_source` (V94, depuis le 18/11) garde la nature du prix donné au modèle : `SIMULATED`, `HISTORICAL_REPLAY`, `REAL_DELAYED` ou `COMPUTED_FROM_CURVE`. V97 ajoute `price_quoted_at`, l'instant de ce prix sur sa place.
- **Le mode se déduit de la source, sans ambiguïté.** Un prix calculé sur la courbe officielle n'existe qu'en Réel différé (`real_delayed_feed.py`, seul producteur de `COMPUTED_FROM_CURVE`) ; les trois autres sources nomment leur mode. Le mode n'est donc pas une colonne de plus : c'est une fonction pure de la source (`PriceMode.ofSource`), testée.
- **Exposé, de façon additive.** `GET /api/v1/executions` rend `priceSource`, `priceMode`, `priceQuotedAt`, `referencePrice`, `spreadCost`, `impactCost` ; `GET /api/v1/orders/{id}/executions` rend `priceSource`, `priceMode`, `priceQuotedAt`. Les champs vides disent « non enregistré ».
- **À l'écran.** L'historique a une colonne « Source du prix » (badge Réel différé, Rejeu, Simulé, Calculé), et le détail d'une exécution dit la source, le mode, l'heure du prix, le cours de référence et les coûts de fourchette et d'impact. Une exécution d'avant le 18/11 affiche « Source non enregistrée (avant le 18/11/2026) » : **rien n'est reconstitué après coup**, même quand le journal d'audit permettrait de le deviner (V94, règle d'or 19).

## D2 — Un ordre ne s'exécute qu'avec un prix de son mode (AUD-01) : règle retenue

Options étudiées :

1. exécuter quand même et marquer le portefeuille « mixte » ;
2. annuler les ordres en attente à chaque changement de mode ;
3. **suspendre** : l'ordre garde son mode de passage et n'est jugé qu'avec un prix de ce mode.

**Choix : 3, la plus prudente.** Elle n'exécute jamais un ordre à un prix d'une autre nature que celui sur lequel son auteur l'a posé, et elle ne détruit rien (l'annulation obligerait l'utilisateur à tout reposer après un simple rejeu de démonstration).

- `orders.price_mode` et `protections.price_mode` (V97) gardent le mode du prix au passage de l'ordre, à la pose ou au dernier changement d'une protection.
- Un prix d'un autre mode : l'ordre reste `PENDING` avec la raison `MARKET_MODE_CHANGED` (« Ordre passé en Réel différé : il est suspendu tant que le moteur est en Rejeu historique, et reprend au retour du mode Réel différé. »). Il reprend seul au retour de son mode.
- **Le dire** : une notification « Ordre suspendu » (nouveau type `ORDER_SUSPENDED`, réglable comme les autres) part une seule fois, au moment où l'ordre passe en suspension.
- Une protection (stop-loss, take-profit, stop suiveur) n'est pas jugée sur un prix d'un autre mode : ni seuil, ni plus haut du stop suiveur.
- Une stratégie en direct décide sur les clôtures réelles : elle ne passe aucun ordre tant que le dernier prix de son instrument n'est pas réel ; la décision est reportée, jamais inscrite.
- **Ordres et protections d'avant V97** (mode non enregistré) : ils attendent un prix **réel** (`PriceMode.BEFORE_RECORDING`). Le moteur tourne en Réel différé depuis le 03/11 et c'est le seul mode où un portefeuille garde une valeur « réelle » : c'est l'hypothèse la plus prudente, écrite dans le code, jamais dans la base.
- Une source inconnue n'est jamais prise pour un prix réel (elle compte comme Simulé).
- Symétrie : un ordre passé pendant un rejeu attend un prix de rejeu ; il n'est pas exécuté au retour du réel.

Conséquence : un nouvel ordre au marché passé pendant un rejeu ou une simulation s'exécute à ce prix-là (l'utilisateur agit en voyant le badge du mode) et l'exécution porte sa source. C'est ce que D3 rend visible.

## D3 — Un portefeuille dit « provenance mixte »

`GET /api/v1/portfolios` et `GET /api/v1/portfolios/{id}` rendent `executionProvenance` : les modes des prix enregistrés de ses exécutions (dans l'ordre Réel différé, Rejeu historique, Simulé), le nombre d'exécutions sans source enregistrée et `isMixed` (plus d'un mode). Le trading fournit ce résumé par un port du module Portefeuilles (`ExecutionProvenance`, comme `WatchedSymbolSource`, ADR-016 D10) : Portefeuilles ne dépend pas du trading. Une seule lecture SQL pour toute une liste. L'écran d'un portefeuille l'écrit sous son titre (« Provenance mixte : des exécutions en Réel différé et Simulé. Voir l'historique »).

## D4 — Les six portefeuilles d'exemple : retirés, puis remplacés (§ 0.5)

Les exécutions et le journal des portefeuilles sont en ajout seul (déclencheurs, SEC-04) : « annuler » une exécution n'est pas possible, et une réinitialisation garde le journal et les positions fermées (ADR-012 D7), donc la vente AAPL à 221,49 resterait visible. Choix :

- **Retrait d'un portefeuille d'exemple** (V97 : `retired_at`, `retirement_reason`, contrainte : seulement `EXAMPLE`). Il reste en base, avec ses exécutions et son journal, pour l'audit ; l'entité `Portfolio` porte `@SQLRestriction("retired_at IS NULL")` : aucune lecture de l'application ne le voit plus (titulaire, statistiques, trading). Ses exécutions sortent de l'historique et de l'export de son titulaire (`RetiredPortfolios`). Ses ordres actifs et protections sont annulés et ses stratégies en direct arrêtées dans la transaction du retrait ; le retrait est inscrit au journal d'audit chaîné (`PORTFOLIO_RETIRED`), sans acteur, comme l'ouverture d'un exemple.
- **Jamais un portefeuille personnel ni de concours** : ils appartiennent à leur titulaire (refus 422, testé).
- **Route interne de développement** (`POST /internal/v1/example-portfolios/{id}/retirement`), absente en production comme celle qui ouvre un exemple (testé), jamais routée par le gateway.
- **Script versionné et rejouable** : `task demo:examples:replace`. La requête `infra/scripts/example_portfolios_off_real.sql` choisit les exemples qui ont au moins une exécution hors du mode réel — par la source enregistrée, ou, sans source, par les périodes de mode du journal d'audit chaîné (la méthode de l'audit) ; `seed_story.py replace-examples` vérifie que le moteur est en Réel différé, retire chaque exemple, en rouvre un et le remplit aux prix du moment, puis rebranche la stratégie en direct d'exemple. Relancé, il ne trouve plus rien : le nouvel exemple n'a que des exécutions réelles.
- Les index uniques « un exemple par compte » et « un nom par compte » ignorent les portefeuilles retirés : le nouvel exemple reprend son nom.
- Les 115 exécutions hors mode réel des clients synthétiques (ADR-017) et les 18 des comptes de test supprimés restent : ce sont des comptes « Synthétique » ou anonymisés, pas des comptes montrés au jury ; leurs exécutions affichent « Source non enregistrée ».

## D5 — Les parcours qui changent le mode ne touchent plus les comptes de démonstration (§ 0.4)

- Avec D2, un changement de mode n'exécute plus aucun ordre en attente ni aucune protection d'un autre mode, pour aucun compte.
- Le parcours qui prouve D2 sur la plateforme réelle trade avec un **client de parcours** neuf (« Parcours provenance »), jamais avec un compte de démonstration.
- **Garde de série** : `task test:e2e:stack` relève l'heure de début, puis, après Playwright et avant le nettoyage, `task db:provenance-guard` compte les exécutions `SIMULATED` ou `HISTORICAL_REPLAY` des comptes qui ne sont pas de parcours depuis ce début ; la tâche échoue si ce n'est pas 0 (critère de `08` § 0.4).
- Les avis « Ordre suspendu » que les changements de mode des parcours laissent sur les comptes de `task seed` partent au nettoyage (`clean_test_data.sql`, règle 3) : une fois la série finie, ils ne disent rien de vrai.

## D6 — AUD-06 corrigé dès la première PR

`task typecheck` était rouge sur `main` depuis le 20/11 (mypy, `test_boe_results.py:23`, AUD-06 du lot 2). Une PR qui ne peut pas être verte n'est pas fusionnée (demande § 8) : laissé tel quel, ce défaut aurait bloqué les deux PR du lot 0 et celle du lot 1. Il est corrigé dans la première PR, par deux assertions séparées qui vérifient les deux mêmes valeurs à la même précision (rien n'est affaibli). Son statut dans le registre cite cette PR ; le lot 2 garde le reste de la vérification (AUD-07).

## D7 — Ce que la relecture indépendante n° 1 a changé (lot 0)

Un sous-agent « intégrité financière », qui n'a vu que le code modifié, les tests et la base en lecture, a confirmé la règle principale (ordres limite et stop, restes d'exécutions partielles, ordres au marché en attente d'ouverture, ordres modifiés, protections, réinitialisation, retrait) et trouvé neuf défauts. Suite donnée :

| Défaut | Suite |
|---|---|
| D1 — la vente d'une protection et l'ordre d'une stratégie relisent le prix après leur décision | **corrigé** : l'ordre automatique porte le mode de sa décision ; si le prix relu est d'un autre mode, il est refusé et réessayé au prix suivant (la protection reste active ; la décision d'une stratégie est reportée, jamais inscrite) ; testé |
| D2 — changer une protection la rattache en silence au mode du moment | **corrigé** : une protection existante ne se change pas dans un autre mode (refus expliqué) ; une nouvelle prend le mode du moment, comme un ordre ; testé |
| D3 — le mode du taux de conversion n'est pas vérifié | **corrigé** : un taux croisé d'un autre mode fait attendre l'ordre ; exceptions écrites : la même devise, et une paire sans source réelle cotée en Simulé quand le moteur est en Réel différé |
| D4 — en Réel différé, les 71 instruments sans fournisseur (Bourse de Tunis, TN-2030, TN-2033) sont cotés `SIMULATED` : libellé « Mode du moteur » faux, stratégie en direct bloquée, garde trop large | **corrigé** : libellé « Mode du prix » (API et écran), une stratégie en direct décide quand le **moteur** est en Réel différé (`EngineMode`, lu dans l'état du fil), la garde vérifie la règle elle-même. Un portefeuille qui détient une action de Tunis et une action américaine dit « Réel différé et Simulé » : c'est exact (le prix tunisien est simulé, règle d'or 19), ce n'est pas une fausse alerte. Limite écrite : un ordre ou une protection d'avant V97 sur un instrument sans fournisseur attendrait un prix réel ; il n'en existe aucun (requête du 24/11) |
| D5 — la garde mesure la source, pas la règle ; ne tourne pas si un parcours échoue | **corrigé** : la garde compte les exécutions dont le mode du prix diffère du mode de leur ordre (tous les comptes) ; elle s'affiche avant le nettoyage même après un échec, et fait échouer la tâche quand les parcours sont verts |
| D6 — une alerte de risque d'un exemple retiré ne se refermerait jamais | **corrigé** (latent : aucune alerte ouverte sur les exemples) ; une évaluation en cours pendant un retrait peut échouer une fois puis repartir au prix suivant : laissé tel quel, sans effet sur les chiffres |
| D7 — le détail d'une exécution arrondissait les coûts à 6 décimales | **corrigé** : 10 décimales au plus, toutes celles enregistrées |
| D8 — les bornes des périodes du journal sont l'heure du changement, le fil suit 3 à 4 s plus tard | **corrigé** : période hors réel prolongée de 10 s (retirer un exemple de trop est sans risque) ; sur les données réelles, les 12 exécutions hors mode sont retrouvées, aucune manquée |
| D9 — `task seed:demo` (core-api au profil de rejeu) suspendrait les ordres réels en attente | **noté, non corrigé** : c'est le comportement voulu (avant, il les aurait exécutés aux prix rejoués) ; les ordres reprennent au retour du core-api normal. Les avis « Ordre suspendu » qu'il enverrait sont un effet connu, écrit dans le rapport |

## D8 — Secrets propres au poste et interface liée à localhost (AUD-02)

- **Quoi.** Les huit secrets restés à leur valeur d'exemple publiée (superutilisateur PostgreSQL, rôles `core_app`, `market_app`, `ai_app`, `risklab_app`, Redis, Grafana, comptes de démonstration) reçoivent une valeur aléatoire de 32 octets (`secrets.token_urlsafe`). La paire de clés des jetons est aussi régénérée (demande § 3 : la déconnexion de tout le monde est attendue). Les clés de chiffrement des champs, de recherche des e-mails et de chaîne d'audit **ne changent pas** : les changer rendrait illisibles les données chiffrées et invérifiable la chaîne d'audit ; elles étaient déjà propres au poste (`task env`).
- **Comment** (`task env:rotate`, `infra/env/rotate-example-secrets.sh`, rejouable) :
  1. copie chiffrée de l'ancien `.env` hors du dépôt (`~/Floorlight-retour/env-avant-<instant>.enc`, AES-256, PBKDF2 200 000 tours, droits 600, dossier 700), relue avant de continuer ; sa phrase de passe va dans le trousseau de macOS, jamais sur le disque en clair ;
  2. `ALTER ROLE … PASSWORD` dans PostgreSQL **avant** d'écrire `.env` (si PostgreSQL refuse, `.env` garde ce qui marche), dans une session où ni `pg_stat_statements` ni le journal ne gardent le texte ; le texte passe par l'entrée standard, jamais par la ligne de commande ;
  3. conteneurs redémarrés **un par un** (base et Redis d'abord), sans toucher aucun volume ;
  4. Grafana : son mot de passe d'administrateur vit dans son volume, il est remis à celui de `.env` (`grafana cli admin reset-admin-password`) ;
  5. les huit comptes de `task seed` changent leur mot de passe **par l'API**, comme un titulaire (`PUT /api/v1/me/password`) ; les 200 clients synthétiques partagent un hachage : le premier le change par l'API, son hachage est recopié sur les autres (SQL versionné, restreint à ceux qui ont encore l'ancien).
- **Rien n'est affiché** : seuls les noms des variables changées et l'état de chaque compte sortent. Le mot de passe des comptes de démonstration est dans `.env` seulement.
- **Réseau.** `web` est publié sur `127.0.0.1` par défaut (`WEB_BIND`, documenté dans `.env.example` : `0.0.0.0` seulement pour une démonstration en réseau voulue, après des secrets propres). Les autres ports l'étaient déjà. Le tunnel des enseignants (transfert de port de VS Code) passe par localhost : vérifié avant et après (200).
- **Retour arrière.** Tags `retour-ext240b` de chaque image ; `infra/env/restore-previous-secrets.sh ~/Floorlight-retour/env-avant-<instant>.enc` déchiffre la copie (phrase du trousseau) dans un fichier 600 effacé à la fin, remet les rôles et les huit secrets en une transaction, l'ancienne paire de clés, redémarre les conteneurs un par un, et rend leur ancien mot de passe aux comptes de démonstration par l'API. Vérifié en syntaxe seulement : le lancer annulerait la correction (il remet des valeurs publiques), il est réservé à une panne.
- **Rejouable.** Sans secret à sa valeur d'exemple, `task env:rotate` s'arrête avant toute action (vérifié : aucune copie, aucune nouvelle paire de clés).

### Relecture indépendante n° 2 (sécurité)

Verdicts : valeurs fortes et distinctes **juste** ; anciens mots de passe refusés (PostgreSQL depuis le réseau Docker, Redis, Grafana, connexions web) **juste** ; aucun port publié hors de 127.0.0.1 **juste** ; aucun secret dans le dépôt, l'historique récent, les images ni le bundle servi **juste** ; fuites possibles **défaut faible** ; retour arrière **défaut moyen**. Suite :

| Défaut | Suite |
|---|---|
| D1 `ALTER ROLE` non atomique ; une commande en échec part au journal avec son texte | corrigé : `psql -1`, `log_min_error_statement = panic` dans la session |
| D2 le retour arrière décrit n'était pas faisable | corrigé : `restore-previous-secrets.sh` et mode `restore` |
| D3 phrase de passe dans les arguments de `security` un instant ; trousseau lisible par la session | noté (limite écrite dans le script) : la copie vaut la protection du `.env` en clair, pas moins |
| D4 `.env.rotation` créé en 644 avant le `chmod` | corrigé : créé en 600 |
| D5 mot de passe de Grafana dans les arguments de `grafana cli` ; `--requirepass` de Redis (existant) | noté : frontière de confiance = le groupe Docker, qui lit déjà l'environnement |
| D6 pas idempotent ; coupure sous-estimée (471 refus d'authentification entre 15:36 et 15:41 UTC, surtout `market_app`) | corrigé : arrêt sans action s'il n'y a rien à changer ; la coupure d'environ cinq minutes est écrite dans le script et dans le rapport |

## D9 — Données de marché justes (lot 1 : AUD-03, AUD-05, AUD-16, AUD-23, AUD-24)

- **Volumes (AUD-03), cause prouvée.** Yahoo publie le volume cumulé de la séance dans sa réponse détaillée (« chart ») et aucun dans sa réponse groupée (« spark », volume 0). Le fil prenait l'écart avec la lecture précédente, même sans volume : après une lecture groupée, la lecture détaillée recomptait tout le volume du jour. Règle nouvelle (`domain/session_volume.py`, F-MKT-11) : une lecture sans volume garde le dernier volume connu de la séance ; l'écart se prend sur la lecture précédente **de la même séance** ; à la première lecture d'une séance, tout le volume cumulé (la bougie D1 vaut le volume publié de la séance : un seul volume par séance sur la fiche). Le test existant qui disait « 0 à la première lecture » change d'attendu pour cette raison (rapport § 3).
- **Recalcul (versionné, rejouable, `task data:rebuild-real-candles`).** Sauvegarde d'abord des 17 532 bougies concernées (`backups/ext240/*-candles-d1-real-avant-lot1.csv.gz`, compte relu). Les bougies D1 série REAL depuis le 02/11 reprennent le volume journalier publié par Yahoo (même graphique que l'historique de `task data:download`) ; les bougies M1, M5, H1 de la période gardent le leur : aucune source ne permet d'en reconstituer la répartition dans la journée (limite écrite, jamais une valeur inventée).
- **Rapprochement chaque soir.** Le fil ne connaît le volume qu'aux réponses détaillées : un instrument peu regardé garderait une bougie D1 à 0 ou incomplète. Chaque soir à 22 h UTC, official-data remet les séances **terminées** des 7 derniers jours au volume journalier publié par Yahoo (`real_volume_reconciliation.py`) ; la séance en cours n'est jamais touchée (le fil y ajoute ses écarts).
- **Volume relatif.** Calculé sur les séances **terminées** seulement, et seulement si au moins 20 séances de l'habitude ont un volume publié (un historique synthétique à volume 0 diluait la moyenne : des indices sortaient à 8 ou 9) : la séance en cours n'a qu'un volume partiel, connu seulement aux lectures détaillées ; sur « 1 jour », pendant la séance, il n'y a pas de mesure. Aucun écran ne l'affiche aujourd'hui (l'audit l'a lu dans l'API `overview/movers`) ; l'API rend désormais une valeur cohérente ou rien.
- **Obligations (AUD-05).** Le prix calculé sur une courbe était daté de minuit UTC, donc de la veille au soir à New York : la courbe du lundi donnait une bougie du dimanche, celle du vendredi écrasait le jeudi. Il est daté de **midi UTC**, le même jour civil sur toutes les places du catalogue. Les bougies D1 REAL des obligations depuis le 02/11 sont recalculées sur les courbes enregistrées (une par jour de courbe) ; celles datées d'un autre jour sont retirées (leur prix est celui d'un jour de courbe, réécrit à sa date).
- **Notation fixe (AUD-16).** `Decimal.normalize()` écrivait `2.4E+2` : remplacé partout dans market-engine par `without_trailing_zeros`, qui garde la notation fixe.
- **Indice sans clôture du jour (AUD-23).** Son rendement d'un jour n'est plus rendu tant que l'indice n'a pas coté ; l'écran écrit « pas encore de cours ».
- **« Temps réel » (AUD-24).** Jamais seul : « sans délai chez Yahoo », et le texte long dit que Floorlight relève le cours par intervalles.
- **Relecture indépendante n° 1, second passage (lot 1).** Verdicts : notation fixe **juste** ; obligations **juste** (462 prix recalculés sur les courbes, 0 écart ; 0 bougie le week-end) ; logique des volumes **juste**, mais données du 24/11 et séances peu regardées **fausses** ; volume relatif **logique juste, données fausses** ; retrait du rendement d'un jour **défaut faible**. Suite : rapprochement du soir et filtre « séances terminées » (D2, D3, D7), habitude publiée d'au moins 20 séances (D6), commentaire de midi UTC corrigé (Auckland est à UTC+13 ; seules New York et Paris ont des obligations calculées). Notés, non corrigés : la séance du soir du CME chez Yahoo (même volume publié deux jours de suite, recopié tel quel : c'est la valeur du fournisseur, D4) ; un jour férié en semaine, l'indice affiche « pas encore de cours » au lieu de 0 % (D5) ; deux obligations tunisiennes simulées gardent des bougies le week-end (hors AUD-05, série simulée).
- **Non fait dans ce lot** (rapport § 3) : AUD-29 (réimportation planifiée BCE, BRI, OCDE) ; AUD-28 est traité au lot 4, comme le demande la demande § 6.

## D10 — Glossaire : les quatre réponses de chaque fiche, sources vérifiables (AUD-09)

- **Migration V98**, une seule : méthode, données, source et norme des **129** fiches qui ne les avaient pas, d'abord les 75 que l'interface affiche en bulle (relevé des codes appelés par `InfoBubble` et les utilitaires d'explication), puis les 54 autres. Après V98 : 0 fiche incomplète sur 266 ; un bloc `DO` à la fin de la migration refuse de l'appliquer si une fiche visée reste incomplète.
- **Règle des sources.** Chaque « norme » cite une publication (auteurs, revue, année : Lundberg et Lee 2017 pour SHAP, Ribeiro, Singh et Guestrin 2016 pour LIME, Artzner et al. 1999, Sortino et Price 1994, Mack 1993…), un texte réglementaire (Bâle, IFRS 9, circulaires de la BCT, AAOIFI, IFSB, NIST FIPS 180-4) ou la fiche de `docs/formules.md` qui fait foi. Un concept propre à la plateforme cite son ADR ou sa règle (« définition interne de Floorlight » est écrit tel quel, jamais déguisé en norme). Chaque identifiant de fiche, chaque fichier et chaque fonction cités ont été vérifiés dans le dépôt ; quatorze textes ont été corrigés avant la migration parce que le code disait autre chose (clients actifs comptés sur le journal d'audit et sur trois fenêtres, confiance de l'agent PPO **ou** DQN, Sortino sur toutes les séances, etc.).
- **Bulles rendues** : « Contribution SHAP » et « LIME » dans le panneau « Explicabilité » de l'agent.
- **Une définition changée** : la prime d'une option nomme ses deux sortes (« call ou put ») ; elle est aussi un passage de Dali (D11).
- **Langage clair (V99, après la relecture n° 3).** V98 écrivait dans les « sources » des noms de fichiers et de fonctions (« value_at_risk.py::historical_loss ») : une bulle les montrait à l'élève, contre la règle du site. V99 réécrit 109 sources et deux autres champs (le service et ce qu'il calcule ; une clé secrète n'est plus nommée) ; V98, déjà appliquée en ligne, n'est pas modifiée (somme de contrôle de Flyway). Un nom de bibliothèque ou de jeu de données public (chainladder, FinBERT, WS_LONG_CPI de la BRI) reste : il sert à vérifier. Test : aucune fiche ne montre un fichier ni une fonction.

## D11 — Marge de Dali sans seuil baissé (AUD-08), et chez qui part une question (AUD-25)

- **Corrections générales, pas question par question.** (1) Une question de calcul veut la formule : le titre exact d'une définition du glossaire ne l'emporte plus (Q011, Q036, Q046). (2) Une suite « et la version Monte Carlo ? » demande une variante du sujet précédent : le titre exact est celui qui garde ce sujet (« VaR Monte Carlo »), pas un autre « Monte Carlo » ; seuls les mots « version », « variante », « variant » ouvrent cette lecture. (3) « stop loss » et « take profit » restent tels quels en français (« loss » devenait « perte »). (4) Une page publique prend pour titre son nom dans la barre publique (« Apprendre »), plus sa phrase d'objectif ; l'aperçu de l'Académie « sans compte » (`/learn`, `/learn/lecon-exemple`) est réservé au visiteur, comme la connexion : Dali ne répond qu'à un compte connecté, qui lit ses leçons dans l'Académie.
- **Marges mesurées** (seuils inchangés : 0,97, 0,93, 0,93, 0,80, 0,75, 1,0) : principal 101/101 (minimum 98, marge 3) ; contrôle 30/30 (minimum 28, marge 2) ; inédit-2 26/30 (minimum 24, marge 2) ; inédit-3 18/20 (minimum 15, marge 3) ; inédit 15/15 (minimum 14, marge **1**) ; rôles 100 % exigé (marge **0**).
- **Deux jeux ne peuvent pas avoir deux questions de marge sans baisser leur seuil**, et ce n'est pas fait : à 93 %, un jeu de 15 questions en tolère une seule fausse ; le jeu des rôles exige 100 % (un rôle qui lit ce qu'il ne doit pas lire est une faille, pas une erreur tolérable). Les agrandir avec des questions écrites maintenant, après avoir vu le moteur, leur ôterait leur caractère « inédit » : décision prudente, ils restent tels quels.
- **Chez qui part une question (AUD-25).** Le fournisseur du modèle de rédaction est lu dans l'adresse configurée (`DaliModelProvider` : `api.groq.com` → « Groq » ; `localhost`, `host.docker.internal` → modèle de ce poste ; un hôte inconnu est nommé par lui-même ; jamais la clé). Il est rendu par la réponse que le panneau charge déjà avant la première question (`GET /api/v1/dali/suggestions`, champ `writer` ajouté, nul sans modèle) : aucune requête de plus au premier affichage. L'accueil du panneau et de `/dali` dit, avant la première question, à qui part la question et de ne pas y écrire de données personnelles, avec un lien vers la méthode « Dali, l'assistant » de la page Sources (ce qui est envoyé : la question, les précédentes, la page, le rôle, les passages ; jamais les chiffres du compte, lus sans modèle).

- **Après la relecture n° 3** : phrase ramenée sous 15 mots par phrase (« Votre question part chez Groq, fournisseur de modèle de langue externe. N'y mettez aucune donnée personnelle. ») ; un modèle local se dit « installé sur le serveur de Floorlight » ; une ligne d'attente tant que la réponse n'est pas arrivée (la phrase ne change pas sous les yeux), la phrase prudente seulement si la réponse manque ; une adresse configurée mais illisible compte pour un fournisseur externe ; la méthode de Sources dit qu'une réponse de finance générale est marquée « sans source du site ». Noté, non changé : le repli de reformulation envoie la question telle quelle alors que le parcours principal la masque ; aucun texte ne promet de masquage, il ne faudra pas l'écrire avant d'avoir harmonisé les deux.

## D12 — La permission avant le corps de la requête (AUD-14)

- **Cause.** `@PreAuthorize` est vérifié à l'appel de la méthode du contrôleur, après la lecture et la validation du corps : un rôle interdit recevait 400 avec les noms des champs.
- **Règle retenue.** Un intercepteur MVC (`PermissionBeforeBodyInterceptor`) évalue la même règle `@PreAuthorize`, avec le même gestionnaire que la sécurité des méthodes, **avant** la lecture des arguments ; la sécurité des méthodes la vérifie encore à l'appel. Aucune des 80 règles du projet ne lit un argument (« #id ») : le verdict ne dépend pas des arguments vides. Option écartée : des règles d'URL par préfixe dans la chaîne de filtres, qui ne couvraient que `/api/v1/admin/**` et dupliquaient des permissions plus fines que le préfixe.
- **Test durci** : la matrice des rôles exige maintenant **403** (et plus seulement « pas de 2xx ») pour chaque écriture interdite.

## D13 — Petites dettes du lot 2 (AUD-19, AUD-20, AUD-22, AUD-26, AUD-35, AUD-37)

- **AUD-20** : l'export CSV de l'historique avec le portefeuille d'un autre compte répond 404 `PORTFOLIO_NOT_FOUND`, la même vérification que la page de l'historique.
- **AUD-19** : la fiche F-STR-02 écrit la convention du code : la courbe commence au capital, `n` = nombre de séances = nombre de rendements, le premier mesuré depuis le capital. Code inchangé.
- **AUD-22** : `TRADING_DAYS_PER_YEAR` défini une fois dans l'interface (`shared/lib/trading-calendar.ts`). Le découpage des quatre fichiers de plus de 450 lignes est laissé à leur prochaine modification, comme le dit la feuille de route.
- **AUD-26** : `task audit:site` lit `.env` (mot de passe des comptes de démonstration) et axe contrôle chaque page dans le thème de son espace (EXT-88), plus un thème forcé que personne ne voit.
- **AUD-37** : `linkFromMailpit` prend le dernier e-mail **de l'objet attendu** et l'attend ; le parcours « mot de passe oublié » attend « réinitialisation du mot de passe ».
- **AUD-35** : relevé des violations de la politique de sécurité du contenu (`securitypolicyviolation`) sur les sept pages de l'audit : une seule, `script-src` « eval », venue du test `new Function` que zod fait au premier schéma d'objet ; l'essai est rattrapé, mais la CSP le signale. `z.config({ jitless: true })`, posé avant tout schéma, le supprime (zod valide sans code généré, différence de vitesse sans effet sur des formulaires). La CSP n'est pas assouplie.

## D14 — Les comptes des parcours ne sont pas des clients réels (AUD-28)

- **Marque.** Colonne `users.is_test_account` (V100). Un client qui s'inscrit (formulaire ou connexion sociale, les deux passent par `UserAccount.registerClient`) avec une adresse d'un domaine réservé aux essais (RFC 2606, RFC 6761 : `.test`, `.example`, `.invalid`) est un compte de parcours dès son inscription : aucune vraie boîte n'y reçoit de courrier, donc aucun vrai client ne peut y confirmer son adresse. Les comptes de démonstration nommés (`trader@floorlight.test`…) sont créés par `task seed`, pas par une inscription : ils ne sont pas marqués et restent ce qu'ils étaient.
- **Comptes existants.** L'adresse est chiffrée : la migration marque les clients nommés « Parcours … » et les clients supprimés **sans trace de suppression** au journal d'audit (seul `clean_test_data.sql` anonymise sans écrire au journal, et seulement des comptes de parcours). 3 305 comptes marqués à la répétition ; les clients actifs sur 30 jours de la population « Clients réels » passent de 3 232 à 84. Limite écrite : 78 comptes supprimés par un administrateur (probablement des parcours aussi) restent comptés, faute de preuve.
- **Statistiques.** Population `TEST` ajoutée (`ALL`, `REAL`, `DEMO`, `TEST`) ; `REAL` exclut les comptes de parcours. Les vues matérialisées des jours clos et leurs fonctions (V34, V35) sont redéfinies avec la colonne, recalculées et leur limite remise au jour (ni trou ni double compte). Contrat : valeur d'énumération ajoutée, rien retiré. Les clients des tests d'intégration de core-api prennent une adresse `@clients.example.com` (domaine de documentation, pas un domaine d'essai) : ils restent des « clients » de leurs scénarios.

## D15 — Les données de démonstration survivent aux séries (AUD-10)

- **Cause.** Après chaque série, `clean_test_data.sql` retirait presque tout ce que les comptes de `task seed` créaient (portefeuilles modèles, parties, backtests, analyses, stress tests, études) : une donnée de démonstration créée à la main disparaissait à la série suivante.
- **Règle.** La série passe son début (`SERIES_START`) au nettoyage : sur un compte de `task seed`, seul ce qui est né depuis part. Lancé à la main sans date (`task db:clean-test`), le script retire tout comme avant. Une partie de la Salle des jeux gardée garde sa partie de scénario (clé étrangère). Test statique : chaque suppression qui atteint ces comptes est bornée par `since`.
- **Données créées par l'interface** (Playwright, comme un utilisateur, valeurs du moment) : liste au rapport, compte par compte.

## D16 — Petites corrections d'expérience du lot 4 (AUD-17, AUD-18, AUD-27, AUD-30 à AUD-34, AUD-36, AUD-38, saisie de `/dali`)

- **AUD-31** : le feu de risque suit la quantité, avant le coût et les champs facultatifs : visible au-dessus du pied fixe du ticket à 1 440 × 900, sans faire défiler le ticket.
- **AUD-30** : une variation de portefeuille s'écrit à deux décimales partout (« +0,03 % », plus « 0,0 % » à côté).
- **AUD-33** : la colonne « Frais » de l'historique s'écrit aux décimales de la devise (ISO 4217), arrondie au pair comme le journal ; la valeur exacte reste dans le détail de l'exécution.
- **AUD-17** : « Dali » visible dès 64 rem de barre (écran de 1 280 px), la phrase entière dès 88 rem ; nom accessible « Demander à Dali ».
- **AUD-32** : « Lancer le test » en bleu, la couleur de l'action principale. Le fil d'Ariane des pages de résultat et des tests publiés est **gardé** : il mène à la page parente, la règle d'ADR-105 D2 ; la page du terminal a déjà le sur-titre.
- **AUD-36** : un titre de zone `h2` (lu par les lecteurs d'écran) avant les graphiques `h3` de la vue d'ensemble des statistiques.
- **AUD-27** : un fuseau IANA (« America/New_York ») se coupe au lieu de pousser la liste des places à 320 px.
- **AUD-34** : `robots.txt` réel (pages publiques lisibles, API exclue). Le repli de toute adresse vers l'application n'est pas restreint route par route : trop de routes, risque de casser un lien ; écrit comme limite.
- **AUD-38** : le bouton d'un portefeuille n'a plus d'`aria-label` ; son nom est son texte visible suivi du nom du portefeuille.
- **AUD-18** : l'intervalle de prédiction porte sa couverture mesurée, puis sa cible (F-AI-03) ; pas de nouvel entraînement. Le score des actifs, sans couverture mesurée, dit « visé ».
- **Saisie de `/dali`** (relecture n° 3) : hauteur du panneau calculée sur ce qui l'entoure (et la barre du bas sous `lg`), plancher de 24 rem, plafond de 44 rem.

## Conséquences

- Contrat d'API : champs ajoutés seulement (exécutions, ordres, protections, portefeuilles ; au lot 2, `writer` des suggestions de Dali et son schéma `DaliWriterResponse`), deux valeurs d'énumération ajoutées (`ORDER_SUSPENDED`, `PORTFOLIO_RETIRED`). Client TypeScript régénéré.
- Lot 2 : V98 et V99 ne touchent que les champs des fiches du glossaire et une définition ; une écriture interdite répond 403 avant toute lecture du corps.
- Base : V97, colonnes ajoutées, aucune ligne en ajout seul modifiée ; seuls les six portefeuilles d'exemple reçoivent `retired_at`, par le script, après une sauvegarde `pg_dump` vérifiée par `pg_restore --list` (`backups/ext240/`, hors de la rotation des 7 sauvegardes).
- Limite connue : un ordre posé avant V97 pendant un rejeu (mode non enregistré) attend désormais un prix réel. Au moment de la migration, les 14 ordres actifs appartiennent tous à des clients synthétiques (ADR-017) et ont été posés avant le premier changement de mode inscrit au journal ; les 30 protections vivantes sont jugées sur les prix réels.
