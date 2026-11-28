# ADR-019 — Console d'administration : clients et performances, statistiques, supervision (étape E3)

- **Statut :** accepté le 31/10/2026.
- **Exigences concernées :**
  - ADM-09 (utilisateurs et leurs performances) ;
  - ADM-11 (statistiques globales) ;
  - ADM-12 (supervision) ;
  - NFR-05 (observabilité), NFR-01 (performance), NFR-02 (accessibilité).
- **Liens :**
  - [ADR-002](ADR-002-architecture.md) : modules et schémas ;
  - [ADR-017](ADR-017-clients-de-demonstration.md) : clients de démonstration ;
  - [ADR-018](ADR-018-base-de-donnees.md) : partitions, `pg_stat_statements` ;
  - formule F-ADM-01 dans [formules.md](../formules.md).

## Contexte

L'utilisateur demande trois écrans natifs, homogènes avec le reste du site, « le tout en temps réel » :

- **ADM-09** : les utilisateurs et leurs performances ;
- **ADM-11** : les statistiques globales (clients actifs, ordres et volumes par jour, instruments les plus traités, répartition des performances, alertes) ;
- **ADM-12** : la supervision (taux d'erreur, temps de réponse, disponibilité des services et des sources de données).

Les clients de démonstration (ADR-017) doivent pouvoir être comptés à part.

## D1 — Où vit la console

- **Module `admin` de core-api.** Il lit les autres modules par leurs API publiques, sans toucher à leurs classes internes :
  - `ClientAccounts` (identité) : les comptes clients, par une projection JPQL, sans lire ni déchiffrer les adresses e-mail ;
  - `PortfolioValues` (portefeuilles) : chaque portefeuille au cours du moment, en deux lectures (tous les portefeuilles, toutes les positions ouvertes) ;
  - `OrderActivity` (trading) : ordres des 30 derniers jours et dernier ordre, par propriétaire, en une requête groupée ;
  - `OpenRiskAlerts` (risque) : alertes ouvertes par propriétaire ;
  - `ExchangeRates` (marché) : taux du moment vers le dollar.
- **Statistiques : une lecture SQL dédiée** (vues et fonctions du schéma `core`, D3). Elle lit les tables de plusieurs modules : ordres, exécutions, journal, comptes, alertes.
  - C'est un modèle de lecture, sans aucune écriture.
  - Spring Modulith vérifie les dépendances Java, pas le SQL : la dérogation est écrite ici, et limitée au schéma `core`.

## D2 — Les clients et leurs performances (ADM-09)

- **Formule F-ADM-01** :
  - la valeur et le capital de chaque portefeuille sont convertis en dollars **au même taux, celui du moment**, puis additionnés ;
  - rendement = gain total ÷ capital total ;
  - on compare ainsi des portefeuilles en dinars, euros et dollars sans y mêler la variation des changes depuis l'ouverture.
- **Calcul à chaque demande** : quatre lectures quel que soit le nombre de clients. Filtre (tous, vrais clients, démonstration), recherche, tri et pagination se font en mémoire.
  - Mesuré le 30/10/2026 sur 1 240 clients, 1 211 portefeuilles : **77 ms** de médiane à travers le gateway, 355 ms au premier appel après démarrage.
- **Écran** : Statistiques › Clients et performances.
  - Quatre nombres en haut : clients, en gain, en perte, rendement médian.
  - Dessous, une liste triée, avec le badge « Démonstration », et les portefeuilles d'un client dans une fenêtre.

## D3 — Les statistiques globales (ADM-11)

- **Une seule définition par mesure** : une fonction SQL par mesure, qui agrège par jour UTC une période quelconque (V34) :
  - `client_activity_by_day` ;
  - `order_activity_by_day` ;
  - `trading_volume_by_day` ;
  - `risk_alerts_by_day` ;
  - `audited_actions_by_day`.
- **Jours clos** : cinq vues matérialisées les gardent, une par fonction, appelée jusqu'au début du jour UTC.
  - Elles sont rafraîchies sans bloquer les lectures (`REFRESH MATERIALIZED VIEW CONCURRENTLY`, avec un index unique), au démarrage de core-api, puis dans les cinq minutes qui suivent la fin d'un jour UTC (vérification toutes les cinq minutes, même après une nuit manquée : ADR-109 D22).
  - core-api redémarre après un rejeu de démonstration (`task seed:demo`) : les jours rejoués y entrent tout de suite.
- **La suite, calculée à la demande** : par les mêmes fonctions, depuis la limite gardée dans `statistics_refreshes`.
  - Cette limite est écrite dans la même transaction que le rafraîchissement : ni trou ni double compte.
  - Si un rafraîchissement échoue, il est journalisé et core-api continue. La partie calculée à la demande repart simplement de la dernière limite.
- **Un seul instantané** : toutes les lectures d'un appel se font en lecture répétable. Un rafraîchissement pendant l'appel ne compte rien deux fois.
- **Client actif** : un client avec au moins une action **faite par lui-même** au journal d'audit (V35).
  - Le journal inscrit aussi, au nom du propriétaire, ce que la plateforme fait pour lui hors de sa requête, sans rôle : exécution d'un ordre en attente, déclenchement d'une protection, expiration.
  - Défaut trouvé sur les données réelles : 103 clients de démonstration « actifs » un jour sans rejeu, à cause de leurs protections déclenchées. Ils sont 6 après la correction : ceux connectés par le parcours réel.
- **Usage des modules** : les actions faites par des personnes, rangées par module (`PlatformModule`).
  - Le choix est un `switch` exhaustif sur `AuditAction` : une nouvelle action sans module ne compile pas.
  - L'audit dit ce que les gens **font** ; les métriques HTTP mêleraient les rechargements automatiques des écrans.
- **Répartition des rendements** : huit tranches, de « moins de −20 % » à « +20 % et plus », calculées au cours du moment par F-ADM-01.
- **Montants** : additionnés devise par devise, côté serveur (`BigDecimal`). Des devises différentes ne s'additionnent jamais.
- **Index de la partie à la demande** : `orders (created_at)`, `executions (executed_at)`.
- Mesuré : 96 ms de médiane pour 30 jours de clients de démonstration.

## D4 — La supervision (ADM-12)

- **Mesures des services** : l'API de Prometheus, sur le réseau Docker, avec les mêmes requêtes que le tableau Grafana « Santé de la plateforme » :
  - disponibilité sur 24 h ;
  - débit, part des 5xx et 95e centile sur 5 minutes ;
  - latence de l'API au gateway, face aux 300 ms de NFR-01.
  - Un service sans aucune 5xx compte 0 % d'erreurs (`or 0 × débit`) ; « — » ne veut dire que « aucune requête ».
  - Délais de 1 s (connexion) et 2 s (lecture). Si Prometheus ne répond pas, l'écran le dit, et l'état de chaque service reste vérifié.
- **Sources de données** : l'état publié dans Redis par market-engine (`market:status`, `news:status`), jugé avec les mêmes seuils que ses vérifications de santé :
  - fil des prix muet au-delà de 30 s ;
  - collecte des actualités muette au-delà de 2 minutes ;
  - fournisseur « dégradé » quand la plateforme simule ses prix à sa place.
  - L'état se lit à l'icône et au mot (« Répond », « Dégradée », « Muette »), jamais à la seule couleur.
- **Base de données** :
  - taille ;
  - lignes dans les partitions par défaut, qui doivent rester vides (ADR-018 D4) ;
  - les 5 requêtes les plus coûteuses, tous services confondus (`pg_stat_statements`).

## D5 — Droits de `core_app`

Ajoutés dans `infra/postgres/init/02-suivi-des-requetes.sql`, que `task up` rejoue :

- `pg_read_all_stats` et l'usage du schéma `extensions` : lire les statistiques des requêtes de tous les services, sans aucune donnée de leurs schémas ;
- `TEMPORARY` sur la base : `REFRESH … CONCURRENTLY` compare l'ancienne et la nouvelle vue dans une table temporaire, et `01-schemas-and-roles.sh` retire ce droit à tous.

**Défaut trouvé** : les tests d'intégration se connectent en superutilisateur et ne pouvaient pas le voir.

- core-api refusait de démarrer sur la plateforme réelle (« permission denied to create temporary tables »).
- Le parcours réel `statistics.spec.ts` vérifie désormais que la limite des jours clos est le début du jour UTC : le rafraîchissement a donc marché avec les vrais droits.

## D6 — « En temps réel »

- Chaque écran se recalcule de lui-même : toutes les 15 s pour les statistiques et les clients, toutes les 10 s pour la supervision.
- L'image précédente reste affichée, atténuée, pendant le calcul : aucun saut.
- **Écarté : un envoi par WebSocket.** Peu d'administrateurs regardent ces écrans, et chaque chiffre est calculé à la demande côté serveur. Un abonnement ajouterait de l'état sans rien rendre plus juste.

## D7 — Graphiques

- **Trois composants SVG** (`shared/ui/charts`) :
  - `ColumnChart` : colonnes d'une série ;
  - `HorizontalBars` : barres horizontales ;
  - `ChartCard` : titre, unité et période, « À retenir », données en tableau.
- **Règles suivies** :
  - barres de 24 px au plus, au bout arrondi de 4 px, qui partent de 0 ;
  - graduations rondes, une seule teinte ;
  - valeurs écrites au bout des barres ;
  - infobulle au survol **et au clavier** (le graphique prend le focus, les flèches passent d'une colonne à l'autre), annoncée aux lecteurs d'écran ;
  - le même jeu de données en tableau, déplié à la demande ;
  - aucun débordement à 390 px.
- **Teinte vérifiée** au validateur de palettes (`--chart-5`, `#0072B2`) : elle passe dans les deux thèmes, sur leur surface (bande de luminosité, chroma, contraste ≥ 3:1).
- **ECharts n'est pas installé** : ces formes simples n'en ont pas besoin (environ 110 Ko gzippés). Il reste prévu pour les cartes de chaleur et les graphiques XAI (ADR-001).
- **Constat** (docs/02, design) : en thème sombre, la bande de luminosité attendue est [0,48 ; 0,67]. En sortaient :
  - trois couleurs de la palette Okabe-Ito : `#56B4E9` 0,735, `#E69F00` 0,753, `#CC79A7` 0,679 ;
  - la paire gain / perte : `#2bd4a4` 0,777, `#ff6b6b` 0,712.
- **Décision de l'utilisateur (31/10/2026) : pas sombres propres au thème sombre, appliqués.**
  - Mêmes teintes (OKLCH), luminosité ramenée dans la bande : `--chart-1` `#3c9cd0`, `--chart-2` `#c18503`, `--chart-4` `#c976a4` ; les trois autres (`#009e73`, `#0072b2`, `#d55e00`) y étaient déjà.
  - Validateur de palettes sur les trois fonds sombres (`--bg`, `--surface-1`, `--surface-2`) : bande, chroma, séparation pour la vision normale (ΔE 19,1) et contraste ≥ 3:1 **passent** ; séparation daltonienne la plus faible ΔE 6,8 (`--chart-4` et `--chart-3`, deutéranopie), dans la bande « légale avec un second encodage » : tirets, légende, noms au bout des courbes et tableau des données sont déjà là (ADR-021 D8).
  - Le thème clair garde la palette d'origine. Le rapport PDF, imprimé sur fond blanc, aussi.
  - La paire gain / perte **ne change pas** : elle colore aussi du texte, qui doit rester à 4,5:1 sur fond sombre (`--gain-text`, `--loss-text`) ; plus sombre, elle perdrait ce contraste. Sur un graphique, elle reste accompagnée de ▲ ▼ et des signes (NFR-02).
  - Test : `tokens.test.ts` (palette d'origine en clair, chaque pas sombre ≥ 3:1 sur les trois fonds sombres).

## Écartés

- **Un cadre Grafana dans la console** : ce n'est pas un écran natif, et il demande une seconde authentification. Grafana reste l'historique détaillé.
- **Le rendement dans les vues SQL** : il dépend des cours du moment, que seul core-api connaît (cache des cotations).
- **Rafraîchir les vues chaque minute** : le coût croîtrait avec tout l'historique, pour ne changer que la journée en cours.

## Conséquences

- **ADM-11 reste 🟨** : son critère d'acceptation cite « concours ». Ils arrivent avec l'Arène (Phase 6) et entreront alors dans `PlatformModule` et dans les statistiques.
- **Supabase (NFR-11)** : donner `pg_read_all_stats` à un rôle demande le droit d'administrer ce rôle prédéfini, que le rôle `postgres` de Supabase n'a peut-être pas.
  - Sans lui, l'écran dit « suivi des requêtes indisponible », et le reste fonctionne.
  - À vérifier en Phase 2B.
- **Les jours clos ne changent plus** jusqu'au rafraîchissement suivant. Un ordre passé en attente hier et exécuté aujourd'hui garde, pour hier, son état de la nuit dernière.
