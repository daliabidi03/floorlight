# Modèle de données — Floorlight

> Entités par service, relations et diagrammes ER (Mermaid). Ce document décrit la **cible** ; chaque phase crée les tables dont elle a besoin par migration (Flyway pour `core-api`, Alembic pour les services Python) et met ce document à jour.
>
> Règles d'architecture : [ADR-002](decisions/ADR-002-architecture.md) D9. Glossaire des noms : `CLAUDE.md` §8.

---

## 1. Conventions communes

| Sujet | Règle |
|---|---|
| Schémas | `core` (core-api), `market` (market-engine), `ai` (ai-service), `risklab` (risk-lab). Un rôle PostgreSQL par service, sans droit sur les autres schémas. |
| Références entre services | identifiant stocké dans une colonne `*_id` ou `*_symbol`, **sans clé étrangère** (ex. `market.backtests.owner_id` contient l'UUID d'un `core.users`). Marquées « réf. externe » ci-dessous. |
| Identifiants | `uuid` pour toutes les entités ; `bigint` séquentiel uniquement pour `audit_logs` (l'ordre de la chaîne de hash compte). |
| Argent | `numeric(19,4)` ; jamais `float` (CLAUDE.md §9). |
| Prix et quantités | `numeric(20,8)` (les devises ont plus de 4 décimales ; certaines quantités sont fractionnaires). |
| Taux de change, taux d'intérêt | `numeric(20,10)`. |
| Devises | `text` de 3 lettres ISO 4217 (`USD`, `EUR`, `TND`) avec contrainte `CHECK`. |
| Dates | `timestamptz` en UTC ; `date` pour les données journalières ou annuelles. |
| Énumérations | `text` + contrainte `CHECK` (lisible, simple à migrer). Valeurs en anglais majuscule (`BUY`, `PENDING`). |
| Archivage | colonne `status` (`ACTIVE`, `ARCHIVED`) plutôt que suppression, pour les écrans d'administration. |
| Historique non modifiable | `core.transactions`, `core.executions` et `core.audit_logs` sont en **ajout seul** : un trigger refuse `UPDATE` et `DELETE` (SEC-04, SEC-07). |
| Statistiques (ADM-11, ADR-019) | Fonctions `core.client_activity_by_day`, `order_activity_by_day`, `trading_volume_by_day`, `risk_alerts_by_day`, `audited_actions_by_day` (une période, des jours UTC ; V34, V35 pour les seules actions faites par des personnes) ; vues matérialisées des jours clos `core.daily_client_activity`, `daily_order_activity`, `daily_trading_volume`, `daily_risk_alerts`, `daily_audited_actions` (index uniques, rafraîchies sans bloquer) ; `core.statistics_refreshes` (une ligne : jusqu'où vont les vues). Index `orders (created_at)`, `executions (executed_at)`. |
| Partitions par période (ADR-018) | `core.executions` (`executed_at`) et `core.audit_logs` (`occurred_at`) : une partition par mois depuis janvier 2026, une d'archive avant, une par défaut qui doit rester vide. `market.candles` (`open_time`) : une avant 2007, une par année de 2007 à 2025, une par mois depuis 2026, une par défaut. Mois en UTC, créés trois mois d'avance (`extend_monthly_partitions`). Clés primaires : la clé de partitionnement y entre (`(id, executed_at)`, `(id, occurred_at)`) ; l'unicité de `executions.id` et de `audit_logs.hash` est gardée par un déclencheur à l'insertion. |
| Données personnelles | minimales (SEC-05) : e-mail chiffré + empreinte HMAC pour la recherche, pseudonyme d'affichage. Aucune donnée personnelle dans les services Python. |
| Badges de données | toute table de données de marché ou bancaires porte `is_synthetic` ou `data_badge` pour l'affichage « Simulé » / « Synthétique » (règle d'or 6). |

### Table `jobs` (identique dans `market`, `ai`, `risklab`)

Définie une fois dans [`libs/jobs`](../libs/jobs/README.md), créée par la migration de chaque service (market-engine : 0029, Phase 5). ADR-002 D8, ADR-021 D6.

| Colonne | Type | Rôle |
|---|---|---|
| `id` | uuid PK | identifiant renvoyé par `202 Accepted` |
| `owner_id` | uuid | réf. externe `core.users` ; seul ce propriétaire lit le job |
| `kind` | text | type de calcul : `backtest` (Phase 5), puis entraînements, stress tests, provisionnement |
| `status` | text | `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `CANCELLED` |
| `progress` | smallint | 0 à 100 |
| `message` | text | étape en cours, en français |
| `parameters` | jsonb | paramètres vérifiés de la demande |
| `result_id` | uuid | résultat enregistré (ex. `market.backtests.id`), une fois réussi |
| `error` | text | explication si échec (prévu) ou message neutre (inattendu, détail dans les journaux) |
| `is_cancel_requested` | boolean | annulation demandée pendant le calcul |
| `created_at` · `started_at` · `heartbeat_at` · `finished_at` | timestamptz | `heartbeat_at` : un job en cours silencieux 2 minutes passe « interrompu » |

Index partiels sur les jobs en attente (`created_at`) et en cours (`heartbeat_at`), et par propriétaire. Écart avec le plan de la Phase 0 : pas de `correlation_id` ; les journaux du worker portent l'identifiant du job (`jobId`), qui relie la demande et le calcul.

---|---|---|
| `id` | uuid PK | identifiant renvoyé par `202 Accepted` |
| `type` | text | `BACKTEST`, `MODEL_TRAINING`, `AGENT_TRAINING`, `STRESS_TEST`, `RESERVING`… |
| `owner_id` | uuid | réf. externe `core.users` |
| `status` | text | `QUEUED`, `RUNNING`, `SUCCEEDED`, `FAILED`, `CANCELLED` |
| `progress` | int | 0 à 100 |
| `params` | jsonb | paramètres validés de la demande |
| `error_message` | text | message lisible si échec |
| `heartbeat_at` | timestamptz | détection des jobs interrompus |
| `correlation_id` | text | traçabilité de bout en bout |
| `created_at` · `started_at` · `finished_at` | timestamptz | |

---

## 2. Schéma `core` (core-api)

### 2.1 Identité, préférences, administration, audit

| Entité | Module | Rôle | Exigences |
|---|---|---|---|
| `users` | identity | compte : e-mail chiffré + empreinte HMAC, pseudonyme, hash Argon2id, type de compte, statut, verrouillage, 2FA (V3) ; nouvelle adresse en attente de confirmation, chiffrée (V71) ; client de démonstration (`is_demo`, `demo_cohort`, V29, V30, ADR-017) : étiqueté « Démonstration », retiré par désactivation, jamais effacé | SEC-01, SEC-03, SEC-05, CTX-01 |
| `roles` · `permissions` · `role_permissions` · `user_roles` | identity | RBAC à permissions fines ; catalogue créé par la migration V3 (4 rôles), 27 permissions depuis V72 (`game_room:manage` en V70, `announcements:send` en V72) | SEC-02, ADM-01 |
| `refresh_tokens` | identity | jetons de rafraîchissement hachés, famille de rotation (détection de réutilisation) (V3) | SEC-01 |
| `verification_tokens` | identity | jetons à usage unique hachés : vérification d'e-mail, mot de passe oublié, invitation, défi 2FA (V3) ; ticket de connexion sociale (1 minute) et changement d'adresse (24 heures) (V71) | SEC-01, CTX-01, EXT-50, EXT-52 |
| `external_identities` | identity | comptes reliés à un fournisseur OpenID Connect (Google, Microsoft, Apple, test) : sujet du fournisseur, indice d'adresse « j***@… », `PENDING` tant que le lien reçu par e-mail n'est pas ouvert (V71, ADR-051 D2) | EXT-50, EXT-51 |
| `oidc_requests` | identity | connexions commencées chez un fournisseur : `state` et cookie hachés, `nonce`, 10 minutes, une seule utilisation ; le vérificateur PKCE n'est pas gardé (V71, ADR-051 D1) | EXT-50 |
| `known_devices` | identity | appareils déjà vus d'un compte, en empreinte HMAC (navigateur, système, réseau) : alerte de nouvelle connexion (V71, ADR-051 D6) | EXT-52 |
| `notifications` | notifications | notifications rédigées par le serveur : type, titre, texte, lien interne, lue ou non (V72, ADR-052) | EXT-53 |
| `notification_preferences` | notifications | le choix de chaque compte, type par type : dans l'application, aussi par e-mail, ou désactivé ; jamais « par e-mail » seul pour la sécurité (V72, ADR-052 D3) | EXT-54 |
| `price_alerts` | notifications | alertes de prix : symbole, sens, seuil ; déclenchées une seule fois (`triggered_at`, `trigger_price`) (V72, ADR-052 D4) | EXT-53 |
| `announcements` | notifications | historique des annonces de l'administration : public (tous ou un rôle), titre, texte, nombre de destinataires (V72, ADR-052 D5) | EXT-55 |
| `user_preferences` | identity | thème (vide = celui du système), devise de référence, fuseau (V3, simplifiée par V7) | NFR-04 |
| `dashboard_layouts` ✅ | identity | widgets choisis par un utilisateur, dans leur ordre (12 au plus) ; sans ligne, la disposition par défaut de son rôle (ADR-012 D20) | UI-02 |
| `platform_settings` | admin | paramètres globaux (seuils, activation de l'assistant EXT-09…) | ADM-06 |
| `audit_logs` | audit | journal en ajout seul (trigger), chaîné par HMAC-SHA256 (V4) | SEC-07, EXT-07 |
| `audit_external_events` | audit | identifiants des actions reçues des autres services : chacune n'est inscrite qu'une fois (V5, ADR-007 D12) | SEC-07 |
| `event_publication` | (Spring Modulith) | registre des événements publiés (outbox) | ADR-002 D6 |

```mermaid
erDiagram
    users ||--o{ user_roles : "a"
    roles ||--o{ user_roles : "attribué via"
    roles ||--o{ role_permissions : "accorde"
    permissions ||--o{ role_permissions : "incluse dans"
    users ||--o{ refresh_tokens : "possède"
    users ||--o{ verification_tokens : "reçoit"
    users ||--|| user_preferences : "règle"
    users ||--o{ dashboard_layouts : "personnalise"
    users |o--o{ audit_logs : "acteur de (UUID seul)"

    users {
        uuid id PK
        text email_lookup UK "HMAC-SHA256 de l'e-mail normalisé, NULL après suppression"
        bytea email_encrypted "AES-256-GCM, NULL après suppression"
        text display_name "pseudonyme affiché (1 à 40 caractères)"
        text password_hash "Argon2id, NULL pour un invité ou après suppression"
        text account_type "COLLABORATOR ou CLIENT"
        text status "PENDING_VERIFICATION, INVITED, ACTIVE, DISABLED, DELETED"
        int failed_login_count
        timestamptz locked_until "verrouillage temporaire après 5 échecs"
        bool is_totp_enabled
        bytea totp_secret_encrypted "AES-256-GCM"
        bytea pending_totp_secret_encrypted "secret en attente du premier code"
        bigint last_totp_time_step "anti-rejeu des codes TOTP"
        timestamptz created_at
        timestamptz updated_at
        timestamptz last_login_at
        bool is_demo "client de démonstration (ADR-017)"
        int demo_cohort "numéro du rejeu qui l'a créé ; nul pour un vrai compte"
        bigint version "verrou optimiste"
    }
    roles {
        text code PK "ADMIN, INSTRUCTOR, ANALYST, TRADER"
        text label
        text description
        bool is_reserved_for_collaborators "ADMIN, INSTRUCTOR"
    }
    permissions {
        text code PK "ex. user:manage, stress_test:run"
        text description
    }
    role_permissions {
        text role_code PK, FK
        text permission_code PK, FK
    }
    user_roles {
        uuid user_id PK, FK
        text role_code PK, FK
        uuid granted_by FK
        timestamptz granted_at
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        text token_hash UK "SHA-256"
        uuid family_id "rotation"
        timestamptz created_at
        timestamptz expires_at
        timestamptz revoked_at
    }
    verification_tokens {
        uuid id PK
        uuid user_id FK
        text purpose "EMAIL_VERIFICATION, PASSWORD_RESET, INVITATION, TOTP_LOGIN"
        text token_hash UK "SHA-256"
        timestamptz created_at
        timestamptz expires_at
        timestamptz used_at
    }
    user_preferences {
        uuid user_id PK, FK
        text reference_currency "USD, EUR, TND"
        text timezone "IANA, ex. Africa/Tunis"
        timestamptz updated_at
    }
    dashboard_layouts {
        uuid user_id PK, FK "users"
        text widgets "codes dans l'ordre, séparés par des virgules"
        timestamptz updated_at
    }
    audit_logs {
        bigint id PK "ordre de la chaîne"
        timestamptz occurred_at "UTC, à la microseconde"
        uuid actor_id "sans clé étrangère : survit à la suppression des données personnelles"
        text actor_roles
        text action "LOGIN_SUCCEEDED, ROLES_CHANGED…"
        text target_type
        text target_id
        jsonb details "valeurs texte, sans donnée personnelle"
        text correlation_id
        text previous_hash "64 zéros pour la première ligne"
        text hash UK "HMAC-SHA256 (contenu canonique + previous_hash)"
    }
```

### 2.2 Trading, portefeuille, risque

| Entité | Module | Rôle | Exigences |
|---|---|---|---|
| `portfolios` ✅ | portfolio | portefeuille virtuel : nom unique par utilisateur (majuscules comprises), devise de référence parmi 6, capital initial, **liquidités dans la devise de référence** (jamais négatives, ADR-012 D1, D7) ; type `PERSONAL` ou `COMPETITION` : un portefeuille de concours a une fenêtre de trading et ne se réinitialise pas (V48, ADR-026 D1) | TRD-04, UI-03, FOR-06 |
| `positions` ✅ | portfolio | une ligne par position, de l'ouverture au retour à zéro : quantité **signée** (ADR-012 D1), prix moyen, base de coût et P&L réalisé en devise du portefeuille, prix de sortie moyen, fermeture (vente ou réinitialisation) | UI-04, TRD-03 |
| `portfolio_transactions` ✅ | portfolio | journal des mouvements de liquidités en **ajout seul** (déclencheur PostgreSQL) : capital initial, réinitialisation, achat, vente, frais ; montant signé et liquidités après, dans la devise du portefeuille | TRD-03, TRD-05, SEC-04 |
| ~~`fx_conversions`~~ | portfolio | remplacée par les colonnes de conversion de `portfolio_transactions` (taux, paires, source, heure, montant avant conversion) : chaque ligne du journal porte sa conversion (ADR-012 D9) | TRD-04, CLAUDE.md §9 |
| ~~`portfolio_valuations`~~ | portfolio | écartée (ADR-012 D19) : la courbe de performance est reconstruite à partir du journal, valorisé par market-engine aux clôtures historiques | UI-05 |
| `orders` ✅ | trading | ordre, type, validité (fin d'un ordre « jour »), statut et sa raison expliquée, quantité exécutée et prix moyen, clé d'idempotence unique par utilisateur, verrou optimiste | TRD-01, SEC-04 |
| `executions` ✅ | trading | chaque exécution, en ajout seul : prix, quantité, montant, frais, coûts de fourchette et de glissement, dernier prix donné au modèle, versions du modèle et de ses paramètres | TRD-02 |
| `protections` ✅ | trading | stop-loss, take-profit et stop suiveur d'une position (ou de l'ordre d'achat qui l'ouvrira) : seuils, plus haut cours vu, statut, déclenchement (source, cours, ordre de vente) ; une seule vivante par instrument et par portefeuille (index unique partiel), verrou optimiste (ADR-012 D12) | RSK-03, TRD-03, UI-04 |
| `risk_limits` ✅ | risk | limites du portefeuille, par type (part d'un instrument, d'une classe, d'une devise étrangère, VaR 95 % à 1 jour), générales ou pour une cible ; pour une même cible, un seuil d'avertissement (`WARN`) et un seuil de blocage (`BLOCK`) au plus, l'avertissement plus bas (V25) ; sans règle générale, les seuils de la plateforme s'appliquent (ADR-012 D14, D21) | RSK-01, RSK-03 |
| ~~`pre_trade_checks`~~ | risk | écartée (ADR-012 D14) : le feu de risque est recalculé à chaque saisie sans être enregistré ; seule la tentative bloquée est tracée, au journal d'audit (`ORDER_BLOCKED_BY_RISK`) | RSK-01 |
| `risk_snapshots` ✅ | risk | effet de chaque exécution sur le risque, en **ajout seul** (déclencheur PostgreSQL), une ligne par exécution : valeur totale, part sur les marchés, poids de l'instrument, VaR historique 95 % à 1 jour (part et montant), volatilité annualisée et score de diversification, juste avant et juste après (ADR-012 D16) | RSK-04, OBJ-06 |
| `risk_alerts` ✅ | risk | limites dépassées : une ligne par dépassement, de son ouverture (cause : après un ordre, par l'évolution des cours, après un changement de limites) à sa fermeture quand la mesure repasse sous le seuil ; une seule ouverte par limite et par cible (index unique partiel) ; dernière mesure, accusé de lecture, verrou optimiste (ADR-012 D17) | RSK-04, OBJ-06 |
| `weekly_reports` ✅ | reporting | rapport hebdomadaire d'un portefeuille (EXT-12) : ce que le rapport a lu, figé en JSON. **Ajout seul**, un par portefeuille et par semaine (ADR-040 D5) |
| `live_strategies` ✅ | trading | stratégie branchée sur un portefeuille et un instrument, ses règles et son capital alloué ; une seule en marche par instrument et par portefeuille (EXT-16, ADR-040 D6) |
| `live_strategy_decisions` ✅ | trading | ce qu'une stratégie a décidé à une clôture et pourquoi. **Ajout seul**, une par clôture |

Indicateurs de risque (RSK-02, UI-08) : calculés à la demande par market-engine sur l'historique des cours, à partir de la composition du moment ; rien n'est enregistré (ADR-012 D13).

Historique des transactions (TRD-05) : lu dans `executions` jointe à `orders` par le propriétaire de l'ordre, filtré et trié par le serveur ; index `orders (owner_id)` (migration `V23`, ADR-012 D18).

```mermaid
erDiagram
    portfolios ||--o{ positions : "contient"
    portfolios ||--o{ orders : "reçoit"
    portfolios ||--o{ portfolio_transactions : "enregistre"
    portfolios ||--o{ risk_limits : "encadré par"
    portfolios ||--o{ risk_snapshots : "mesuré après chaque exécution"
    portfolios ||--o{ risk_alerts : "alerte"
    orders ||--o{ executions : "exécuté en"
    portfolios ||--o{ protections : "protégé par"
    orders |o--o{ protections : "ouvre ou ferme"
    executions ||--o{ portfolio_transactions : "génère"

    portfolios {
        uuid id PK
        uuid owner_id FK "users"
        text name "1 à 60 caractères, unique par utilisateur sur lower(name)"
        text reference_currency "USD, EUR, GBP, JPY, CHF, TND"
        numeric initial_capital "24,8 ; de 100 à 1 000 000 000"
        numeric cash "24,8 ; >= 0, aux décimales de la devise (F-TRD-03)"
        timestamptz created_at
        timestamptz reset_at "nul sans réinitialisation"
        text kind "PERSONAL, COMPETITION (V48, ADR-026 D1)"
        timestamptz trading_opens_at "concours seulement"
        timestamptz trading_closes_at "concours seulement"
    }
    positions {
        uuid id PK
        uuid portfolio_id FK
        text symbol "réf. externe market.instruments ; une seule ouverte par portefeuille"
        text asset_class "EQUITY, BOND, COMMODITY, FOREX"
        text currency "devise de cotation"
        text reference_currency "devise du portefeuille"
        numeric quantity "24,8 signée (ADR-012 D1)"
        numeric average_price "24,10 ; sans les frais (F-TRD-08)"
        numeric cost_basis "24,8 ; frais compris, devise du portefeuille (F-TRD-09)"
        numeric realized_pnl "24,8"
        numeric closed_quantity "24,8"
        numeric average_exit_price "24,10"
        timestamptz opened_at
        timestamptz closed_at "nul : ouverte"
        text close_reason "TRADED ou RESET"
    }
    orders {
        uuid id PK
        uuid portfolio_id FK
        uuid owner_id FK
        uuid idempotency_key "unique par utilisateur (SEC-04)"
        text symbol
        text side "BUY ou SELL"
        text order_type "MARKET, LIMIT, STOP, STOP_LIMIT"
        numeric quantity "24,8"
        numeric filled_quantity "24,8"
        numeric average_fill_price "24,10"
        numeric limit_price "24,10 ; limite et stop-limite"
        numeric stop_price "24,10 ; stop et stop-limite"
        bool is_stop_triggered
        text time_in_force "DAY ou GTC"
        text status "PENDING, PARTIALLY_FILLED, FILLED, CANCELLED, REJECTED, EXPIRED"
        text status_reason "MARKET_CLOSED, LIMIT_NOT_REACHED, INSUFFICIENT_CASH, DAY_ENDED…"
        text status_detail "explication en français"
        text source "MANUAL, STOP_LOSS, TAKE_PROFIT, TRAILING_STOP"
        timestamptz expires_at "ordre jour : clôture de sa séance"
        bigint version "verrou optimiste"
        timestamptz created_at
    }
    executions {
        uuid id PK
        uuid order_id FK
        uuid portfolio_id FK
        text side
        numeric quantity "24,8"
        numeric price "24,10"
        text currency "devise de cotation"
        numeric notional "24,8"
        numeric commission "24,8"
        numeric spread_cost "24,8"
        numeric impact_cost "24,8"
        numeric reference_price "dernier prix donné au modèle"
        text model_version
        int parameters_version
        timestamptz executed_at
    }
    protections {
        uuid id PK
        uuid portfolio_id FK
        uuid owner_id FK
        text symbol "une seule vivante par portefeuille et par instrument"
        numeric stop_loss_price "24,10 ; sous le cours à la pose"
        numeric take_profit_price "24,10 ; au-dessus du cours à la pose"
        numeric trailing_percent "6,4 ; de 0,001 à 0,5"
        numeric trailing_peak "24,10 ; plus haut cours vu (F-TRD-12)"
        text status "WAITING_FOR_POSITION, ACTIVE, TRIGGERED, CANCELLED"
        uuid opening_order_id FK "ordre d'achat attendu"
        text triggered_by "STOP_LOSS, TAKE_PROFIT, TRAILING_STOP"
        numeric trigger_price "24,10"
        uuid closing_order_id FK "vente automatique"
        text status_detail "raison d'une annulation"
        bigint version "verrou optimiste"
        timestamptz created_at
        timestamptz updated_at
    }
    portfolio_transactions {
        uuid id PK
        uuid portfolio_id FK
        bigint sequence "ordre d'écriture (identité)"
        text kind "INITIAL_CAPITAL, RESET, BUY, SELL, FEE"
        text currency "devise du portefeuille"
        numeric amount "24,8 signé : + entrée, - sortie"
        numeric cash_after "24,8 ; >= 0"
        text symbol "nul sans instrument"
        numeric quantity "nul sans instrument"
        numeric price "24,10 ; dans la devise de cotation"
        text price_currency
        uuid execution_id "réf. executions (même transaction)"
        numeric instrument_amount "24,8 ; avant conversion"
        numeric exchange_rate "24,10 ; 1 devise de cotation = x devise du portefeuille"
        text exchange_pairs "EURUSD ou GBPUSD USDTND ; vide : même devise"
        text exchange_rate_source "SIMULATED, HISTORICAL_REPLAY, REAL_DELAYED"
        timestamptz exchange_rate_at
        text description
        timestamptz occurred_at
    }
    risk_limits {
        uuid id PK
        uuid portfolio_id FK
        text kind "MAX_POSITION_WEIGHT, MAX_ASSET_CLASS_WEIGHT, MAX_CURRENCY_WEIGHT, MAX_DAILY_VAR"
        text target "symbole, classe ou devise ; nul : règle générale ; unique par type et nature"
        numeric threshold "6,4 ; part de 0 exclu à 1"
        text severity "BLOCK ou WARN"
        timestamptz updated_at
    }
    risk_snapshots {
        uuid id PK
        uuid portfolio_id FK
        uuid owner_id FK "users"
        uuid execution_id UK "une mesure par exécution"
        text symbol
        text side "BUY ou SELL"
        numeric quantity "24,8 ; > 0"
        timestamptz executed_at
        timestamptz measured_at
        numeric value_before "24,8 ; et value_after"
        numeric exposure_before "10,6 ; part sur les marchés ; et exposure_after"
        numeric weight_before "10,6 ; poids de l'instrument ; et weight_after"
        numeric var_ratio_before "10,6 ; vide si non mesurée ; et var_ratio_after"
        numeric var_amount_before "24,8 ; et var_amount_after"
        numeric volatility_before "10,6 ; et volatility_after"
        integer diversification_before "0 à 100 ; et diversification_after"
    }
    risk_alerts {
        uuid id PK
        uuid portfolio_id FK
        uuid owner_id FK "users"
        text kind "MAX_POSITION_WEIGHT, MAX_ASSET_CLASS_WEIGHT, MAX_CURRENCY_WEIGHT, MAX_DAILY_VAR"
        text subject "instrument, classe ou devise ; nul pour la VaR"
        text severity "BLOCK ou WARN, celle de la règle du moment"
        numeric threshold "6,4"
        numeric observed_at_opening "10,6"
        numeric latest_observed "10,6 ; au dernier contrôle"
        text cause "AFTER_TRADE, MARKET_MOVE, LIMIT_CHANGE"
        timestamptz opened_at
        timestamptz checked_at
        timestamptz resolved_at "nul : ouverte ; une seule ouverte par limite et cible"
        timestamptz acknowledged_at "nul : pas encore lue"
        bigint version "verrou optimiste"
    }
```

### 2.3 Formation et concours

| Entité | Module | Rôle | Exigences |
|---|---|---|---|
| `glossary_terms` | learning | **glossaire central** : terme, définition en français simple, exemple chiffré, rubrique ; source unique des bulles « C'est quoi ? » ; `lesson_slug` : la leçon qui explique le terme (V8, étape A ; V39, ADR-023 D5) | EXT-08, CTX-02, CTX-03 |
| `courses` · `lessons` | learning | parcours Débutant / Intermédiaire / Avancé ; leçon : plan (titre, résumé, durée, classe d'actifs d'une fiche) et contenu en JSONB (compétences, mots du glossaire, sections de blocs typés, schéma interactif, lien « Essayer dans le simulateur ») ; chargés par V40 depuis `resources/academy/*.json` (V39-V40, ADR-023 D1-D2) ; `status` : brouillon, publiée (vue des élèves), archivée, rang unique vérifié en fin de transaction pour « Monter / Descendre » (V50, ADR-027 D2) | FOR-01, FOR-02, ADM-03 |
| `quiz_questions` · `quiz_attempts` | learning | questions de chaque leçon (PK leçon + rang, réponses possibles en JSONB, bonne réponse, explication ; V42 ; `archived_at` : une question modifiée est retirée et remplacée, jamais réécrite, V50, ADR-027 D3) ; tentatives : quiz d'une leçon ou évaluation d'un parcours, questions tirées et réponses en JSONB, score, réussite (V41, ADR-023 D8) | FOR-08 |
| `exercises` · `exercise_attempts` | learning | exercices réalisés dans le simulateur, chargés par V44 depuis `resources/academy/exercices.json` ; chaque vérification gardée avec son explication, corrigée sur les ordres, protections et positions lus par les API des modules (V43, ADR-023 D11) ; `archived_at` : retiré de sa leçon (V50, ADR-027 D4) | FOR-03, ADM-03 |
| `lesson_reads` | learning | première lecture de chaque leçon par chaque élève (V41) ; la validation, les compétences et l'activité se calculent depuis les tentatives (ADR-023 D9) | FOR-07 |
| `competitions` ✅ | challenges | concours écrit par un formateur : titre, description, règles, dates, capital et devise de chaque portefeuille dédié ; archivé (caché aux élèves) ; `finalized_at` quand le classement final est figé (V48, ADR-026) | FOR-06 |
| `competition_entries` ✅ | challenges | une inscription par élève et par concours (PK concours + élève), avec son portefeuille dédié (unique) ; rang, rendement, drawdown, score et valeur finals, écrits une fois à la fin (F-ARN-01) | FOR-06 |
| `competition_snapshots` ✅ | challenges | valeur de chaque portefeuille de concours, relevée à l'inscription, chaque heure et à la fin (PK portefeuille + instant) : la base du drawdown maximal | FOR-06 |
| `challenge_completions` ✅ | challenges | défis individuels réussis (PK élève + code du défi), datés de l'événement qui les a remplis ; le catalogue des neuf défis et de leurs badges est dans le code (`Challenge`), un défi réussi donne son badge (V49, ADR-026 D5-D6) | FOR-06 |

Les parties des scénarios de marché (FOR-05) sont dans le schéma `market` (`scenario_runs`, ADR-025), pas ici.

```mermaid
erDiagram
    courses ||--|{ lessons : "contient"
    lessons |o--o{ glossary_terms : "explique"
    lessons ||--|{ quiz_questions : "quiz de la leçon"
    lessons ||--o{ quiz_attempts : "quiz tenté"
    courses ||--o{ quiz_attempts : "évaluation finale tentée"
    lessons ||--o{ lesson_reads : "lue"
    lessons ||--o{ exercises : "propose"
    exercises ||--o{ exercise_attempts : "tenté"
    competitions ||--o{ competition_entries : "réunit"
    portfolios ||--o| competition_entries : "portefeuille dédié"
    portfolios ||--o{ competition_snapshots : "valeur relevée"

    courses {
        text level PK "BEGINNER, INTERMEDIATE, ADVANCED"
        smallint position UK
        text title
        text summary
        timestamptz updated_at
    }
    lessons {
        text slug PK "cible des bulles « C'est quoi ? »"
        text course_level FK
        smallint position "unique dans le parcours"
        text title
        text summary
        smallint duration_minutes "1 à 15"
        text asset_class UK "fiche FOR-02, sinon NULL"
        jsonb content "blocs typés, schéma, lien vers le simulateur"
        int version
        timestamptz updated_at
    }
    quiz_questions {
        text lesson_slug PK, FK
        smallint position PK
        text prompt
        jsonb choices "3 à 5 réponses possibles"
        smallint answer_index "jamais envoyé avant la réponse"
        text explanation "pourquoi la bonne réponse"
    }
    quiz_attempts {
        uuid id PK
        uuid user_id FK
        text kind "LESSON ou EVALUATION"
        text lesson_slug FK "quiz d'une leçon"
        text course_level FK "évaluation d'un parcours"
        jsonb questions "questions posées, dans l'ordre"
        jsonb answers "réponses choisies, une fois l'envoi fait"
        smallint score
        bool is_passed
        timestamptz started_at
        timestamptz submitted_at
    }
    lesson_reads {
        uuid user_id PK, FK
        text lesson_slug PK, FK
        timestamptz read_at "première lecture"
    }
    exercises {
        text code PK
        text lesson_slug FK
        smallint position "unique dans la leçon"
        text title
        text instructions
        text check_type "MARKET_BUY_FILLED, STOP_LOSS_BETWEEN…"
        jsonb parameters "ex. minPercent 4, maxPercent 6"
        text asset_class "pour HOLD_ASSET_CLASS"
        text simulator_label
        text simulator_path
    }
    exercise_attempts {
        uuid id PK
        uuid user_id FK
        text exercise_code FK
        bool is_passed
        text explanation "ce qui a été trouvé, ou ce qu'il reste à faire"
        timestamptz checked_at
    }
    competitions {
        uuid id PK
        text title "1 à 80 caractères"
        text description "1 à 1 000 caractères"
        text rules "1 à 2 000 caractères"
        timestamptz starts_at
        timestamptz ends_at "après starts_at"
        numeric initial_capital "24,8 ; > 0"
        text reference_currency "USD, EUR, GBP, JPY, CHF, TND"
        uuid created_by FK "users"
        timestamptz created_at
        timestamptz updated_at
        timestamptz archived_at "nul tant que visible des élèves"
        timestamptz finalized_at "classement final figé"
    }
    competition_entries {
        uuid competition_id PK, FK
        uuid user_id PK, FK
        uuid portfolio_id FK, UK "portefeuille dédié"
        timestamptz joined_at
        int final_rank "nul avant la fin"
        float8 final_return
        float8 final_drawdown
        float8 final_score "F-ARN-01"
        numeric final_value
    }
    competition_snapshots {
        uuid portfolio_id PK, FK
        timestamptz taken_at PK
        numeric total_value "24,8 ; >= 0"
    }
    challenge_completions {
        uuid user_id PK, FK
        text challenge_code PK "FIRST_TRADE, FOUR_MARKETS… (catalogue dans le code)"
        timestamptz achieved_at "date de l'événement qui a rempli le défi"
        timestamptz recorded_at "première fois que l'Arène l'a constaté"
    }
```

Les tables `portfolios`, `users` et les tables de formation sont dans le même schéma : les clés étrangères entre modules de `core` sont autorisées (intégrité garantie par la base), mais le code d'un module n'accède aux tables d'un autre module que par l'API publique de ce module.

---

## 3. Schéma `market` (market-engine)

| Entité | Rôle | Exigences |
|---|---|---|
| `markets` | places de cotation, fuseau, horaires de séance, jours fériés et séances écourtées avec leur source (migration 0014, ADR-009) ; ville, coordonnées et instrument repère de la carte des places (migration 0018, EXT-11) | TRD-01, TRD-02, EXT-11 |
| `instruments` | instruments des 4 classes d'actifs et indices de référence non négociables : 62 au catalogue d'origine (migration 0014, ADR-009), **1 082 depuis l'étape D** (migration 0026, ADR-016) ; prix de départ et sa source ; secteur commun (11 secteurs GICS, colonne indexée, filtre du serveur) ; `is_featured` pour les 62 d'origine (bandeau des cotations, recherche sans texte) ; ajoutés, modifiés (informations descriptives, secteur), archivés par l'administrateur, versionnés et audités (migration 0013, ADR-007 D20) | TRD-01, OBJ-02, ADM-02 |
| `index_lists` · `index_members` | listes de constituants des indices (S&P 500, Euro Stoxx 50, CAC 40, DAX, FTSE 100, SMI, TOPIX Core30, NIFTY 50, Hang Seng, TUNINDEX), leur page source (Wikipédia, CC BY-SA 4.0), et l'appartenance de chaque action : une société de plusieurs listes est un seul instrument (migration 0026, ADR-016 D1) | TRD-01, ANA-02 |
| `data_sources` | fournisseurs, flux RSS, sources macro : licence et date de récupération ; nom, lien et licence corrigés par l'administrateur, audités (ADR-007 D20) ; `is_official` (migration 0025) : institution publique citée au pied de la page d'accueil (ADR-015 D6) | règle d'or 6, ADM-02, NFR-10 |
| `candles` | bougies M1, M5, H1, D1 par série (LIVE, HISTORICAL, REPLAY, REAL) ; W1 et MN1 calculées à partir de D1 (ADR-007 D8). REAL : mode Réel différé, cours du fournisseur ou, pour les obligations, prix simulés (source citée par bougie, ADR-007 D17) | UI-07, ANA-03 |
| `history_ranges` | premier et dernier jour de l'historique journalier de chaque instrument, et sa source (une seule : l'historique est toujours écrit d'un bloc) ; écrite dans la même transaction que l'historique (`add_histories`, `replace_history`), lue par les réglages du moteur et les dates possibles du rejeu au lieu de regrouper 1,6 million de bougies (migration 0027, NFR-01) | ADM-06, NFR-01 |
| `company_fundamentals` | comptes annuels des actions (chiffre d'affaires, résultat, BPA dilué, dividende par action et sa nature, dette financière, trésorerie, capitaux propres, actif d'une banque), exercice publié et précédent, concepts XBRL et rapport d'origine ; instantané du 28/10/2026 (migration 0007), élargi le 29/10/2026 à toutes les sociétés qui publient des données structurées, 10-K, 20-F et ESEF (migration 0021, ADR-014 D4), mis à jour par `task data:import` (ADR-007 D15) | ANA-02 |
| `issuer_ratings` | notes S&P, Moody's, Fitch des États émetteurs (US, FR, DE) : note, perspective, dernière décision, source ; relevé du 28/10/2026 (migration 0008) | ANA-02 |
| `commodity_factors` | facteurs d'offre, de demande, de stocks ou financiers de chaque matière première, leur effet sur le prix et la publication à suivre (contenu pédagogique, migration 0008) | ANA-02 |
| `yield_curves` | paramètres Nelson-Siegel par date : courbe de départ, puis historique réel importé (τ commun par devise, ADR-007 D9) | ANA-03, EXT-06, RSK-02 |
| `official_curves` | courbe officielle du jour de chaque source (Trésor américain, BCE courbe AAA, Bundesbank) : facteurs de Nelson-Siegel ajustés sur les taux publiés, avec l'échelle τ de la source, et heure de récupération ; relevée toutes les heures par le processus `official-data`, historique depuis 2007 par `task data:import` (migration 0019, ADR-014). Le prix des obligations du mode Réel différé en est calculé (source `COMPUTED_FROM_CURVE`) | UI-06, ANA-02 |
| `engine_settings` | mode actif, vitesse et date de départ du rejeu, version (contrôle des conflits), version des paramètres des modèles (le fil se reconstruit, ADR-007 D18), auteur du dernier changement | ADM-06 |
| `audit_outbox` | actions d'administration en attente de livraison au journal chaîné de core-api, écrites dans la transaction du changement (0005, ADR-007 D12) | ADM-06, SEC-07 |
| `execution_parameters` ✅ | coûts du modèle d'exécution par classe d'actifs (fourchette, frais, impact, part du volume par passage, volatilité et volume par défaut), réglés par l'administrateur, versionnés et audités (ADR-012 D10) | TRD-02, ADM-06 |
| `simulation_parameters` · `curve_parameters` · `correlation_matrices` | modèle et paramètres de chaque instrument (GBM, Merton, retour à la moyenne, courbe) ; dynamique de Vasicek des courbes ; réglés par l'administrateur, versionnés et audités (ADR-007 D18) ; matrice de corrélation estimée (tranche 3) | ADM-06 |
| `execution_parameters` | spread, frais, slippage, liquidité — versionnés | TRD-02, ADR-002 D7 |
| `market_scenarios` | krach, hausse des taux, bulle, flash crash, crise de liquidité, rejeu de crise | FOR-05, ADM-10, EXT-01 |
| `news_feeds` | flux RSS lus par le processus `news-feed` : 5 banques centrales (étiquetés par zone) et Yahoo Finance par instrument (étiquetés par symbole), état de la dernière lecture (migration 0009, ADR-007 D16) ; ajoutés, modifiés, archivés par l'administrateur, versionnés et audités (migration 0012, ADR-007 D19) | UI-06, ADM-02 |
| `news_articles` | titre, lien, date, flux, instruments et zones concernés — **jamais le texte ni le résumé** ; un lien n'est gardé qu'une fois, ses étiquettes réunies ; 90 jours de conservation, sauf éditeur qui interdit l'archivage (FT : titres retirés dès qu'ils sortent du flux) | UI-06, OBJ-03, CLAUDE.md §10 |
| `news_keywords` | mots qui relient un titre aux instruments qu'il cite (« Airbus », « Brent », « dinar »), sensibles ou non à la casse (migration 0016, ADR-011) | UI-06 |
| `macro_indicators` | taux directeurs, inflation, chômage, croissance du PIB des 6 zones des devises (dont la Tunisie depuis la migration 0022), en taux décimaux, par période publiée ; jour du dernier chiffre d'un mois en cours lu chaque jour (`observed_on`) et date de mise à jour annoncée par la source (`source_updated_on`) ; instantané du 28/10/2026 dans la migration 0006, historique depuis 2007 par `task data:import` (ADR-007 D14), relevé horaire par `official-data` (ADR-014 D5) | UI-06, ANA-02 |
| `economic_events` | calendrier économique officiel : publications et décisions à venir de 6 calendriers (BEA, Eurostat, BNS, FOMC, BCE, INS), zone, catégorie, titre d'origine, jour, heure quand la source la publie, date provisoire ; relu chaque jour par `official-data`, chaque relevé remplace le calendrier de sa source (migration 0023, ADR-014 D6) | UI-06 |
| `link_checks` | dernière vérification de chaque lien officiel des instruments (`official_links.py`) : atteint, site qui refuse les robots, mort, injoignable, avec le code HTTP et l'heure ; refaite chaque semaine par `official-data` (migration 0024, ADR-014 D7) | règle d'or 6 |
| `official_reports` | dernier chiffre de chaque période d'un rapport officiel, avec celui de la période d'avant et l'heure du relevé : stocks commerciaux de brut des États-Unis (EIA, chaque semaine ; migration 0022, ADR-014 D5) | ANA-02 |
| `backtests` | un backtest par ligne (migration 0029, ADR-021 D7) : instrument, devise, période, capital, sources, historique synthétique ou non, versions du modèle et des paramètres d'exécution ; ses stratégies (règles, paramètres, mesures, courbe de valeur, exécutions) en JSON, écrites et lues d'un bloc. Écart avec le plan de la Phase 0 : ni table `strategies` (les stratégies de la bibliothèque sont dans le code, les règles de chaque stratégie testée dans son backtest), ni tables de points et d'exécutions (lues toujours ensemble, jamais à part) | ANA-03, ANA-04, ANA-05, UI-09 |
| `pairs_backtests` | un backtest de trading de paires par ligne (migration 0033, ADR-024 D4) : les deux instruments et leurs noms, devise commune, période de formation et de trading, capital, règles (formation, seuils d'entrée, de sortie et d'arrêt), modèle estimé (bêta, moyenne et écart-type de l'écart, corrélation) ; la paire et sa référence (mesures, courbe de valeur, exécutions jambe par jambe) et l'écart réduit de chaque séance en JSON ; sources, historique synthétique ou non, versions du modèle et des paramètres d'exécution de chaque instrument | FOR-04, UI-09 |
| `market_scenarios` | un scénario de marché par ligne (migration 0034, ADR-025) : sa définition en JSON (actifs génériques, répartition de départ, phases avec mouvements, volatilités et liquidité, objectif, textes), sa place dans la liste, archivé ou non ; cinq livrés | FOR-05, ADM-10 |
| `scenario_runs` | une partie par ligne, à son seul joueur : le scénario copié au départ, la graine, tous les cours générés (révélés séance par séance), la séance jouée, les liquidités, les quantités, les ordres en attente, les exécutions, la valeur à chaque clôture, l'objectif tenu et le rendement final | FOR-05 |
| `game_placements` | un essai du test de niveau par ligne : numéro de l'essai, chapitre de départ, bonnes réponses, réponses choisies, date ; `reset_at` marque ceux d'avant une remise à zéro (migration 0057) | EXT-249 |
| `tuning_trials` | chaque réglage distinct essayé par personne, instrument, période et stratégie (migration 0041, ADR-040 D2) | EXT-14 |
| `strategy_studies` | un test de robustesse par ligne : surapprentissage ou éventail des chemins (migration 0041) | EXT-14, EXT-15 |
| `jobs` | file des calculs longs, voir §1 (migration 0029) | NFR-01 |

```mermaid
erDiagram
    markets ||--|{ instruments : "cote"
    instruments ||--o{ candles : "agrégé en"
    instruments ||--o{ company_fundamentals : "décrit par"
    instruments ||--o{ commodity_factors : "expliqué par"
    instruments ||--o{ simulation_parameters : "simulé avec"
    index_lists ||--|{ index_members : "compte"
    instruments ||--o{ index_members : "membre de"
    data_sources ||--o{ candles : "fournit"
    data_sources ||--o{ company_fundamentals : "fournit"
    data_sources ||--o{ news_feeds : "publie"
    news_feeds ||--o{ news_articles : "apporte"
    data_sources ||--o{ macro_indicators : "publie"
    data_sources ||--o{ official_curves : "publie"
    data_sources ||--o{ official_reports : "publie"
    data_sources ||--o{ economic_events : "annonce"
    jobs ||--o| backtests : "produit"
    instruments ||--o{ backtests : "testé sur"
    jobs ||--o| pairs_backtests : "produit"
    instruments ||--o{ pairs_backtests : "A et B de la paire"
    market_scenarios ||--o{ scenario_runs : "joué dans"

    markets {
        text code PK "30 places (21 d'origine, 9 de l'étape D : LSE, BORSA_ITALIANA, BME…) : NYSE, NASDAQ, XETRA, TSE, HKEX, BVMT, CME_GLOBEX, FOREX, BONDS_TND…"
        text name
        text timezone "fuseau IANA de la place"
        jsonb schedule "séances en heure locale (deux par jour à Tokyo, Hong Kong), pré-ouverture, closedDates, earlyCloses, calendarSource, calendarUntil, note"
        int display_order
        text city "ville sur la carte des places (EXT-11) ; nul pour un marché de gré à gré"
        numeric latitude "Natural Earth v5.1.2, domaine public (migration 0018)"
        numeric longitude
        text reference_symbol FK "instrument dont la variation du jour représente la place"
    }
    instruments {
        text symbol PK "KO, UST-2035, EURUSD (format vérifié par CHECK)"
        text name
        text asset_class "EQUITY, BOND, COMMODITY, FOREX, INDEX (indice, non négociable)"
        text market_code FK
        text currency
        numeric tick_size
        numeric lot_size
        text description "une phrase, affichée sur la fiche"
        jsonb attributes "activité détaillée (« Luxe »), ISIN, LEI, site officiel (Wikidata), coupon, échéance, devises, unité… ; officialCurve des obligations (ADR-014)"
        text sector "un des 11 secteurs GICS (CHECK), nul hors actions — ADR-016 D3"
        bool is_featured "vrai pour les 62 instruments d'origine : bandeau, recherche sans texte"
        text history_symbol "symbole chez le fournisseur d'historique"
        numeric reference_price "départ de la simulation sans historique"
        date reference_price_as_of
        text reference_price_source "d'où vient ce prix (fiche de l'instrument)"
        numeric provider_price_scale "0,01 : cotation du fournisseur en cents américains"
        text quote_provider "YAHOO_FINANCE, BCT, OFFICIAL_CURVE ou vide (toujours simulé) — ADR-010, ADR-014"
        int quote_delay_minutes "délai publié par le fournisseur pour la place ; 0 = temps réel"
        int display_order
        bool is_active "faux : archivé, ni coté ni affiché"
        int version "contrôle des conflits (ADM-02)"
        uuid updated_by
        timestamptz updated_at
    }
    index_lists {
        text code PK "SPX, SX5E, CAC40, DAX, FTSE100, SMI, TPXC30, NIFTY50, HSI, TUNINDEX"
        text name
        text source_url "page de la liste des constituants (Wikipédia)"
        int member_count "lignes de la liste, avant les retraits d'ADR-016 D7"
    }
    index_members {
        text index_code PK, FK
        text symbol PK, FK "instruments.symbol"
    }
    data_sources {
        text code PK "SIMULATED, SYNTHETIC, YAHOO_FINANCE, BCT_RATES, US_TREASURY, ECB_YIELD_CURVE, BIS_STATISTICS, OECD_DATA, ECB_DATA, SEC_EDGAR, ESEF_FILINGS…"
        text name
        text kind "MODEL, DATASET, PROVIDER, RSS, MACRO, EDITORIAL"
        text url
        text licence "citée à l'écran"
        timestamptz retrieved_at
        int version "contrôle des conflits (ADM-02)"
        uuid updated_by
        timestamptz updated_at
    }
    candles {
        text symbol PK, FK
        text timeframe PK "M1, M5, H1, D1 (W1 et MN1 calculées)"
        text series PK "LIVE, HISTORICAL, REPLAY, REAL"
        timestamptz open_time PK "UTC ; D1 : date de la journée de bourse"
        numeric open
        numeric high "CHECK : encadre ouverture et clôture"
        numeric low
        numeric close
        bigint volume
        text source FK "data_sources.code"
    }
    issuer_ratings {
        text issuer_country PK "US, FR, DE (attribut issuerCountry des obligations)"
        text agency PK "SP_GLOBAL, MOODYS, FITCH"
        text rating "AA+, Aa3…"
        text outlook "POSITIVE, STABLE, NEGATIVE, DEVELOPING"
        date decided_on "dernière décision ou revue publiée"
        text source_name
        text source_url
    }
    commodity_factors {
        text symbol PK, FK "instruments.symbol"
        integer position PK
        text side "SUPPLY, DEMAND, STOCKS, FINANCIAL"
        text title
        text explanation
        text price_effect
        text reference_name "publication à suivre"
        text reference_url
    }
    company_fundamentals {
        text symbol PK, FK "instruments.symbol"
        text metric PK "REVENUE, NET_INCOME, DILUTED_EPS, DIVIDEND_PER_SHARE, FINANCIAL_DEBT, CASH, EQUITY, TOTAL_ASSETS"
        integer fiscal_year PK
        date period_end
        numeric value "montant publié, jamais NaN"
        text currency "devise de chaque chiffre (TotalEnergies : USD, dividende en EUR)"
        text dividend_basis "PROPOSED, PAID, DECLARED (dividende seulement)"
        text concepts "concepts XBRL lus, additionnés"
        text source FK "SEC_EDGAR (10-K, 20-F), ESEF_FILINGS"
        text filing_url "rapport annuel d'origine"
    }
    yield_curves {
        text currency PK
        date curve_date PK
        float level "beta0"
        float slope "beta1"
        float curvature "beta2"
        float decay_time "tau"
        text source "Trésor US, BCE, date"
    }
    economic_events {
        text source PK, FK "data_sources.code : BEA_CALENDAR, EUROSTAT_CALENDAR…"
        text external_id PK "identifiant de la source (UID de l'ICS) ou jour"
        text zone "US, EA, CH, TN"
        text category "CENTRAL_BANK, GDP, INFLATION, EMPLOYMENT"
        text title "titre publié par la source"
        date day
        timestamptz starts_at "vide si la source ne publie que le jour"
        bool is_tentative "date provisoire (FOMC)"
    }
    official_reports {
        text report PK "US_COMMERCIAL_CRUDE_STOCKS"
        date period_end PK "fin de la semaine publiée"
        numeric value
        text unit "MILLION_BARRELS"
        date previous_period_end
        numeric previous_value
        text source FK "data_sources.code : EIA_WPSR"
        timestamptz retrieved_at "heure du relevé"
    }
    official_curves {
        text curve PK, FK "data_sources.code : US_TREASURY, ECB_YIELD_CURVE, BUNDESBANK_YIELD_CURVE"
        date curve_date PK "journée de la courbe publiée"
        float level "beta0"
        float slope "beta1"
        float curvature "beta2"
        float decay_time "tau, commun à la source (CHECK > 0)"
        timestamptz retrieved_at "heure du relevé"
    }
    engine_settings {
        smallint id PK "ligne unique (id = 1)"
        text mode "SIMULATED, HISTORICAL_REPLAY, REAL_DELAYED"
        int tick_interval_ms "250 à 10 000"
        bool is_session_schedule_enforced
        int replay_speed "1 à 1000"
        date replay_start_date
        int version "réglages : le rejeu reprend sa position avec elle"
        int parameters_version "paramètres des modèles : le fil se reconstruit (hors rejeu)"
        uuid updated_by
        timestamptz updated_at
    }
    simulation_parameters {
        text symbol PK, FK
        text model "GBM, MERTON, MEAN_REVERTING, YIELD_CURVE"
        jsonb parameters "drift, volatility, jumpIntensity, meanReversion, averageDailyVolume…"
        int version
        uuid updated_by
        timestamptz updated_at
    }
    curve_parameters {
        text currency PK
        float mean_reversion "Vasicek des facteurs"
        float level_volatility
        float slope_volatility
        float curvature_volatility
        int version
        uuid updated_by
        timestamptz updated_at
    }
    audit_outbox {
        uuid id PK "identifiant de l'événement (déduplication chez core-api)"
        timestamptz occurred_at
        uuid actor_id "réf. externe core.users"
        text_array actor_roles
        text action "SIMULATION_SETTINGS_CHANGED…"
        text target_type
        text target_id
        jsonb details "avant → après, sans donnée personnelle"
        text correlation_id
        int attempts
        text last_error
        timestamptz delivered_at "null : en attente"
    }
    correlation_matrices {
        int id PK
        jsonb drivers "symboles et facteurs de courbe (CURVE-USD-LEVEL…)"
        jsonb matrix "définie positive"
        date estimated_from
        date estimated_to
        int observations
        timestamptz created_at
        bool is_active "une seule active"
    }
    execution_parameters {
        uuid id PK
        text version UK
        text asset_class
        numeric spread_bps
        numeric commission_rate
        numeric min_commission
        numeric slippage_coefficient
        numeric max_participation_rate "exécution partielle"
        bool is_active
    }
    market_scenarios {
        uuid id PK
        text code UK
        text title
        text kind "CRASH, RATE_HIKE, BUBBLE, FLASH_CRASH, LIQUIDITY_CRISIS, HISTORICAL_REPLAY"
        jsonb shocks
        int duration_minutes
        text status
    }
    news_feeds {
        text code PK "ECB_PRESS, YAHOO_KO…"
        text source FK "data_sources.code (sorte RSS)"
        text publisher "éditeur affiché"
        text url UK "https seulement"
        text language "en, fr, de"
        text_array symbols "instruments concernés"
        text_array zones "zones monétaires concernées"
        boolean is_active "faux : archivé, ni lu ni affiché"
        timestamptz last_fetched_at
        text last_error "vue par l'administrateur"
        int version "contrôle des conflits (ADM-02)"
        uuid updated_by
        timestamptz updated_at
    }
    news_articles {
        bigint id PK
        text link UK "http ou https seulement"
        text title "300 caractères au plus"
        timestamptz published_at
        text feed_code FK "news_feeds.code"
        text_array symbols
        text_array zones
        timestamptz fetched_at
    }
    macro_indicators {
        text zone PK "US, EA (zone euro), GB, JP, CH"
        text kind PK "POLICY_RATE, INFLATION, UNEMPLOYMENT, GDP_GROWTH"
        text period PK "2026-09 (mois), 2026-Q2 (trimestre), 2025 (année)"
        text frequency "M, Q, A : la plus fine publiée"
        date period_end "dernier jour de la période"
        numeric value "taux décimal, 8 décimales, jamais NaN"
        text source FK "data_sources.code : BIS_STATISTICS, OECD_DATA, ECB_DATA"
    }
    backtests {
        uuid id PK
        uuid owner_id "réf. externe core.users"
        uuid job_id FK "unique"
        text name
        text symbol FK
        text currency "devise de cotation"
        date first_day
        date last_day
        numeric initial_capital
        text_array sources "codes data_sources"
        boolean is_synthetic
        text execution_model_version
        int execution_parameters_version
        jsonb strategies "règles, mesures, courbe de valeur, exécutions"
        timestamptz created_at
    }
    pairs_backtests {
        uuid id PK
        uuid owner_id "réf. externe core.users"
        uuid job_id FK "unique"
        text name
        text symbol_a FK
        text symbol_b FK "différent de symbol_a"
        text currency "devise commune"
        date formation_first_day
        date first_day "dernière séance de formation, première décision"
        date last_day
        numeric initial_capital
        jsonb rules "formation, seuils d'entrée, de sortie, d'arrêt"
        jsonb model "bêta, moyenne et écart-type de l'écart, corrélation"
        jsonb strategies "paire et référence : mesures, courbe, exécutions"
        jsonb z_scores "écart réduit de chaque séance"
        jsonb execution_parameters_versions "par instrument"
        timestamptz created_at
    }
    market_scenarios {
        text code PK "krach, hausse-des-taux, bulle, flash-crash, crise-de-liquidite…"
        jsonb definition "actifs, répartition, phases, objectif, textes"
        boolean is_archived
        int display_order "unique"
        uuid updated_by "réf. externe core.users"
    }
    scenario_runs {
        uuid id PK
        uuid owner_id "réf. externe core.users"
        text scenario_code FK
        jsonb scenario "copie du scénario au départ"
        bigint seed
        jsonb closes "toutes les séances, révélées une à une"
        int step "dernière séance jouée"
        numeric cash
        jsonb quantities
        jsonb pending
        jsonb trades
        jsonb closing_values
        text status "IN_PROGRESS, FINISHED"
        boolean is_objective_met
        double final_return
    }
    jobs {
        uuid id PK
        uuid owner_id
        text kind
        text status
        smallint progress
        uuid result_id
    }
```

---

## 4. Schéma `ai` (ai-service)

| Entité | Rôle | Exigences |
|---|---|---|
| `datasets` | jeux de données d'entraînement : source, licence, version, empreinte | ADM-04, NFR-09 |
| `models` | modèles entraînés : algorithme, version, run MLflow, métriques, graine, actif ou non | ADM-07, NFR-09 |
| `predictions` | prédiction avec intervalle d'incertitude, avec / sans sentiment | IA-PRD-01, IA-SNT-03 |
| `explanations` | contributions SHAP / LIME, locales ou globales, phrase en français | XAI-INT-*, XAI-VIS-* |
| `sentiment_scores` · `sentiment_daily` · `emerging_topics` | sentiment par article, par actif et par jour ; thèmes émergents | IA-SNT-01, IA-SNT-02 |
| `anomalies` · `market_regimes` | anomalies et régimes de marché | IA-PRD-03, IA-AGT-03 |
| `asset_scores` | score de risque et de performance attendue par actif | IA-PRD-04 |
| `recommendations` | rééquilibrages proposés, gain attendu, statut | IA-PRD-02 |
| `agents` · `agent_runs` · `agent_decisions` | agent RL : configuration, entraînements et évaluations, journal des décisions | IA-AGT-01 à 04 |
| `scenario_agent_plays` | ce que l'agent a joué sur chaque crise réelle : une seule fois, pour tous les joueurs (migration 0011, ADR-040 D8) |
| `jobs` | voir §1 | |

### 4.1 Construit en tranche 7a (prédiction de tendance, ADR-028) — écarts avec le plan

Migration Alembic `0002_tendance`. Les entités prévues ci-dessous restent la cible des tranches suivantes ; pour la tendance, l'implémentation diffère ainsi :

| Table | Rôle | Écart avec le plan |
|---|---|---|
| `jobs` | calculs longs (§1) ; type `trend_training` | — |
| `audit_outbox` | boîte d'envoi du journal d'audit (paquet `libs/audit`), livrée à core-api par le worker `ai-jobs` | non prévue : même mécanisme que market-engine (ADR-007 D12) |
| `trend_models` | une version entraînée par instrument : modèle retenu, mesures hors échantillon de chaque modèle (`scores`, jsonb), importance globale (jsonb), sources des journées avec nom, licence et date (`data_sources`, jsonb), période d'entraînement et de test, graine, exécution MLflow ; au plus une version active par instrument (index unique partiel `trend_models_one_active`) | remplace `models` pour cette tâche ; le jeu de données est décrit par ses sources (pas encore de table `datasets`, tranche 7f) |
| `prediction_analyses` | prédiction gardée par un utilisateur dans « Mes analyses » : la réponse affichée, explication comprise (jsonb), et la version qui l'a produite (`model_id` → `trend_models`) | `predictions` et `explanations` ne sont pas stockées à chaque calcul : la prédiction est calculée à la demande (cache de 10 minutes) et n'est écrite que si l'utilisateur la garde |

Les modèles ajustés eux-mêmes (paquet de la version) sont des artefacts MLflow, pas des lignes de la base.

```mermaid
erDiagram
    datasets ||--o{ models : "entraîne"
    models ||--o{ predictions : "produit"
    models ||--o{ sentiment_scores : "note"
    models ||--o{ anomalies : "détecte"
    models ||--o{ market_regimes : "classe"
    models ||--o{ asset_scores : "évalue"
    models ||--o{ recommendations : "propose"
    agents ||--o{ agent_runs : "exécuté en"
    models ||--o{ agent_runs : "politique utilisée"
    jobs ||--o| agent_runs : "produit"
    agent_runs ||--o{ agent_decisions : "journalise"
    predictions ||--o{ explanations : "expliquée par"
    agent_decisions |o--o| explanations : "expliquée par"

    datasets {
        uuid id PK
        text name
        text version
        text source
        text licence
        text content_hash
        bool is_synthetic
        timestamptz retrieved_at
    }
    models {
        uuid id PK
        text task "TREND_PREDICTION, SENTIMENT, ANOMALY, REGIME, ASSET_SCORING, RECOMMENDATION, RL_AGENT"
        text algorithm "NAIVE, ARIMA, XGBOOST, LSTM, FINBERT, ISOLATION_FOREST, PPO, DQN…"
        text version
        text mlflow_run_id
        uuid dataset_id FK
        jsonb metrics
        int seed
        bool is_active
    }
    predictions {
        uuid id PK
        uuid model_id FK
        text instrument_symbol
        text horizon
        timestamptz predicted_at
        numeric predicted_value
        numeric interval_low
        numeric interval_high
        numeric confidence_level
        bool uses_sentiment
    }
    explanations {
        uuid id PK
        text subject_type "PREDICTION, RECOMMENDATION, ANOMALY, ASSET_SCORE, AGENT_DECISION"
        uuid subject_id
        text method "SHAP ou LIME"
        text scope "LOCAL ou GLOBAL"
        jsonb contributions "variable, valeur, contribution"
        numeric base_value
        text sentence "phrase en français simple"
    }
    sentiment_scores {
        uuid id PK
        bigint article_id "réf. externe market.news_articles"
        text instrument_symbol
        text label "POSITIVE, NEGATIVE, NEUTRAL"
        numeric score
        uuid model_id FK
    }
    sentiment_daily {
        text instrument_symbol PK
        date day PK
        numeric average_score
        int article_count
    }
    emerging_topics {
        uuid id PK
        date period_start
        date period_end
        text topic_label
        jsonb keywords
        numeric trend_score
    }
    anomalies {
        uuid id PK
        uuid model_id FK
        text instrument_symbol
        timestamptz observed_at
        text method "ISOLATION_FOREST ou Z_SCORE"
        numeric score
    }
    market_regimes {
        uuid id PK
        uuid model_id FK
        text instrument_symbol
        timestamptz start_at
        timestamptz end_at
        text regime "BULL, BEAR, VOLATILE, SIDEWAYS"
    }
    asset_scores {
        uuid id PK
        uuid model_id FK
        text instrument_symbol
        numeric risk_score
        numeric expected_performance_score
        timestamptz computed_at
    }
    recommendations {
        uuid id PK
        uuid model_id FK
        uuid owner_id "réf. externe core.users"
        uuid portfolio_id "réf. externe core.portfolios"
        text method "MARKOWITZ, RISK_PARITY, ML_EXPECTED_RETURNS"
        jsonb current_weights
        jsonb proposed_weights
        numeric expected_return_delta
        numeric expected_risk_delta
        text status "PROPOSED, APPLIED, DISMISSED"
    }
    agents {
        uuid id PK
        uuid owner_id
        text name
        text algorithm "PPO ou DQN"
        text reward_function
        jsonb config
        bool uses_sentiment
    }
    agent_runs {
        uuid id PK
        uuid agent_id FK
        uuid job_id FK
        uuid model_id FK
        text kind "TRAINING, EVALUATION, DUEL"
        text execution_parameters_version
        jsonb metrics
        jsonb baseline_metrics "buy and hold, croisement de moyennes"
    }
    agent_decisions {
        uuid id PK
        uuid run_id FK
        timestamptz decided_at
        jsonb state "prix, indicateurs, sentiment, position"
        text action "BUY, SELL, HOLD"
        numeric quantity
        numeric confidence
        text regime
        uuid explanation_id FK
    }
    jobs {
        uuid id PK
        uuid owner_id
        text kind
        text status
        smallint progress
        uuid result_id
    }
```

### 4.2 Construit en tranche 7b (score des actifs, ADR-028 D9)

Migration Alembic 0003.

| Table | Rôle | Exigences |
|---|---|---|
| `asset_score_models` | une ligne par version du modèle commun : mesures et références (`scores`), importances, panier (`symbols`), sources, périodes, graine, identifiant MLflow, version active | IA-PRD-04, ADM-07 |
| `asset_analyses` | signaux et notes gardés par un utilisateur, figés en JSON (`content`) ; `kind` vaut `MARKET_SIGNALS` ou `ASSET_SCORE` | IA-PRD-03, IA-PRD-04, UI-09 |

### 4.3 Construit en tranche 7c (sentiment des actualités, ADR-028 D10)

Migration Alembic 0004. Le titre et ses métadonnées sont copiés depuis `market` par `GET /internal/v1/news/articles` : aucune jointure entre schémas. Jamais le texte de l'article (CLAUDE.md §10).

| Table | Rôle | Exigences |
|---|---|---|
| `article_sentiments` | un titre analysé : `article_id` (identifiant côté `market`, sans clé étrangère), titre, éditeur, date, lien, langue, `symbols`, probabilités, `score` de -1 à +1, `label`, modèle, `scored_at` | IA-SNT-01, IA-SNT-02 |
| `sentiment_runs` | une ligne par analyse : nombre de titres, mesures de chaque modèle par langue (`scores`), graine, identifiant MLflow, auteur, `finished_at` | IA-SNT-01, ADM-07 |

Migration Alembic 0005 : `trend_models.sentiment_comparison` (jsonb), la comparaison « avec / sans sentiment » d'une version, vide tant qu'aucune séance testée n'a de titre (IA-SNT-03, F-AI-13).

### 4.4 Construit en tranche 7d (recommandations, ADR-028 D12)

Migration Alembic 0006.

| Table | Rôle | Exigences |
|---|---|---|
| `portfolio_recommendations` | chaque proposition, figée telle que montrée (`content`) ; `portfolio_id` et `owner_id` viennent de `core`, sans clé étrangère | IA-PRD-02 |

### 4.5 Construit en tranche 7e (agent de trading, ADR-028 D13) — écarts avec le plan

Migration Alembic 0007. Les tables prévues `agents` et `agent_decisions` ne sont pas créées : un entraînement, ses mesures et ses décisions forment un tout figé, lu d'un seul bloc et jamais interrogé ligne à ligne.

| Table | Rôle | Exigences |
|---|---|---|
| `agent_runs` | chaque entraînement, figé tel que montré (`content`) : comparaison, régimes, importance, courbes, décisions, sources ; `owner_id` vient de `core`, sans clé étrangère | IA-AGT-01 à 04, UI-09 |
| `agent_decision_reviews` | l'avis d'un utilisateur sur une décision (`run_id`, `day`), à part du résultat figé | IA-AGT-04 |

### 4.6 Construit en tranche 7f (Données IA, ADR-028 D14) — écarts avec le plan

Migration Alembic 0008. La table prévue `datasets` n'est pas créée : la description d'un jeu vit dans le code (`domain/ai_datasets.py`), et ses chiffres se mesurent à la lecture. Seule la décision de l'administrateur se garde.

| Table | Rôle | Exigences |
|---|---|---|
| `dataset_settings` | la décision sur un jeu (`is_used`), sa raison, son auteur et sa date ; sans ligne, le jeu est utilisé ; `updated_by` vient de `core`, sans clé étrangère | ADM-04 |

### 4.7 Construit en tranche 7g (XAI de tous les modèles, ADR-028 D15)

Migrations Alembic 0009 (liens en HTTPS) et 0010.

| Table | Rôle | Exigences |
|---|---|---|
| `article_explanations` | le poids de chaque mot d'un titre, calculé à la première demande ; un seul résultat par titre | XAI-00 |

---

## 5. Schéma `risklab` (risk-lab)

### 5.1 Stress testing bancaire

**Construit en Phase 8 (ADR-037), écarts avec le plan :** les banques, leurs indicateurs et les chiffres publiés vivent dans `risk-lab/app/data/` et le code, sans table : aucun utilisateur ne les édite. Tables créées : `jobs`, `stress_test_runs` (résultat figé, `content`), `stress_scenarios` (composés et générés ; modèles et crises restent dans le code). Tranche 8g (ADR-037 D10) : `stress_scenarios` accepte le type `SHARED` ; `stress_scenario_states` (archivé ou non, par code, jamais de suppression), `stress_thresholds` (seuils réglés, une ligne absente garde la valeur par défaut) et `audit_outbox` (table de `floorlight-audit`).

| Entité | Rôle | Exigences |
|---|---|---|
| `banks` | banque, type `CONVENTIONAL` ou `ISLAMIC`, réelle ou synthétique | ST-BNK-01 |
| `bank_financials` · `bank_exposures` | bilan annuel et expositions par catégorie (crédits, Murabaha, Ijara, Musharaka, Moudaraba, sukuk, obligations…) | ST-BNK-03, ADR-003 |
| `bank_indicators` | solvabilité, NPL, coût du risque, ROA, ROE, marge, liquidité | ST-MDL-01 |
| `macro_series` | séries macroéconomiques annuelles utilisées par les modèles satellites | ST-SCN-02 |
| `stress_scenarios` · `scenario_shocks` · `scenario_components` | scénarios prédéfinis, personnalisés, générés, historiques, inversés ; chocs année par année ; combinaisons | ST-SCN-01 à 11, ADM-05 |
| `vulnerability_thresholds` | seuils verte / orange / rouge paramétrables | ST-MDL-04, ADM-05 |
| `stress_models` | modèles comparés (régression de panel, XGBoost, réseau de neurones…) et leurs métriques | ST-MDL-07, ADM-07 |
| `stress_test_runs` · `stress_results` · `stress_outcomes` | trajectoires des indicateurs, pertes, impact sur les fonds propres, score de résilience | ST-MDL-01 à 06, ST-RES-* |
| `explanations` | explications XAI des résultats (même structure que `ai.explanations`) | XAI-ST-* |

```mermaid
erDiagram
    banks ||--o{ bank_financials : "publie"
    banks ||--o{ bank_exposures : "expose"
    banks ||--o{ bank_indicators : "mesurée par"
    stress_scenarios ||--|{ scenario_shocks : "définit"
    stress_scenarios ||--o{ scenario_components : "combine"
    stress_models ||--o{ stress_test_runs : "utilisé par"
    jobs ||--o| stress_test_runs : "produit"
    stress_test_runs ||--o{ stress_results : "produit"
    stress_test_runs ||--o{ stress_outcomes : "résume"
    banks ||--o{ stress_results : "concernée"
    stress_scenarios ||--o{ stress_results : "appliqué"
    banks ||--o{ stress_outcomes : "concernée"
    stress_scenarios ||--o{ stress_outcomes : "appliqué"
    stress_outcomes ||--o{ explanations : "expliqué par"

    banks {
        uuid id PK
        text name "anonymisable : Banque A"
        text bank_type "CONVENTIONAL ou ISLAMIC"
        text country
        bool is_synthetic
        text data_source
    }
    bank_financials {
        uuid id PK
        uuid bank_id FK
        int fiscal_year
        numeric total_assets "19,4"
        numeric deposits
        numeric investment_accounts "comptes d'investissement participatifs, 0 si conventionnelle"
        numeric tier1_capital
        numeric total_capital
        numeric risk_weighted_assets
        numeric net_income
        numeric interest_or_profit_income
        text currency
    }
    bank_exposures {
        uuid id PK
        uuid bank_id FK
        int fiscal_year
        text category "RETAIL_LOANS, CORPORATE_LOANS, MURABAHA, IJARA, MUSHARAKA, MUDARABA, SUKUK, GOVERNMENT_BONDS…"
        text sector
        numeric amount
        numeric risk_weight
    }
    bank_indicators {
        uuid bank_id PK, FK
        int fiscal_year PK
        text indicator_code PK "SOLVENCY_RATIO, NPL_RATIO, COST_OF_RISK, ROA, ROE, NET_MARGIN, LIQUIDITY_RATIO"
        numeric value
    }
    macro_series {
        text country PK
        text variable PK "GDP_GROWTH, UNEMPLOYMENT, POLICY_RATE, INFLATION, EQUITY_INDEX"
        int year PK
        numeric value
        text source
        bool is_synthetic
    }
    stress_scenarios {
        uuid id PK
        text name
        text kind "PREDEFINED, CUSTOM, MONTE_CARLO, HISTORICAL, REVERSE"
        text template_code "RATE_HIKE, MARKET_CRASH, UNEMPLOYMENT, RECESSION, DEFAULT_RATE, ASSET_QUALITY, REVENUE_DROP, MULTI_FACTOR"
        int horizon_years "1 à 3"
        numeric severity_score
        numeric plausibility_score
        uuid created_by
        text status
    }
    scenario_shocks {
        uuid id PK
        uuid scenario_id FK
        text variable
        int year
        numeric shock_value
        text unit "PERCENTAGE_POINTS, PERCENT, LEVEL"
    }
    scenario_components {
        uuid scenario_id PK, FK
        uuid component_scenario_id PK, FK
    }
    vulnerability_thresholds {
        uuid id PK
        text indicator_code
        text bank_type "nul = les deux"
        numeric orange_threshold
        numeric red_threshold
        text direction "HIGHER_IS_BETTER ou LOWER_IS_BETTER"
        text regulatory_reference
    }
    stress_models {
        uuid id PK
        text family "LINEAR_PANEL, RANDOM_FOREST, XGBOOST, NEURAL_NETWORK, LSTM"
        text target_indicator
        text version
        text mlflow_run_id
        jsonb metrics "RMSE, MAE, R2, validation sur crise"
        bool is_active
    }
    stress_test_runs {
        uuid id PK
        uuid job_id FK
        uuid model_id FK
        uuid owner_id
        jsonb bank_ids
        jsonb scenario_ids
    }
    stress_results {
        uuid id PK
        uuid run_id FK
        uuid bank_id FK
        uuid scenario_id FK
        text indicator_code
        int year
        numeric baseline_value
        numeric stressed_value
        text zone "GREEN, ORANGE, RED"
    }
    stress_outcomes {
        uuid id PK
        uuid run_id FK
        uuid bank_id FK
        uuid scenario_id FK
        numeric credit_loss
        numeric market_loss
        numeric revenue_loss
        numeric capital_impact
        numeric capital_need
        numeric resilience_score
        int periods_before_breach
    }
    explanations {
        uuid id PK
        text subject_type "STRESS_OUTCOME, PREMIUM_QUOTE, CLAIM_PROBABILITY"
        uuid subject_id
        text method
        text scope
        jsonb contributions
        text sentence
    }
    jobs {
        uuid id PK
        uuid owner_id
        text kind
        text status
        smallint progress
        uuid result_id
    }
```

### 5.2 Actuariat

**Construit en Phase 9 (ADR-038), écarts avec le plan :** les contrats et les triangles vivent dans `risk-lab/app/data/` et le paquet `chainladder`, sans table : aucun utilisateur ne les édite. Tables créées : `insurance_products`, `pricing_models`, `claim_models` (mesures figées ; le modèle se refait à la demande), `actuarial_studies` (provisionnement et ruine, type `RESERVING` ou `RUIN`). Une prime et une marge se recalculent à chaque lecture : rien n'est gardé.

| Entité | Rôle | Exigences |
|---|---|---|
| `insurance_products` | produit d'assurance : garanties, franchise, plafond, chargements | ACT-00, ACT-02 |
| `actuarial_datasets` | freMTPL2 ou équivalent, triangles publics : source, licence, version | ACT-01 |
| `actuarial_models` | modèles de fréquence, coût moyen, prime pure, probabilité de sinistre ; métriques (déviance, Gini, calibration) | ACT-01, ACT-03 |
| `premium_quotes` | tarification d'un profil d'assuré : prime pure, prime commerciale, explication | ACT-01 |
| `margin_simulations` | marge et ratio sinistres / primes, simulation « et si » | ACT-02 |
| `development_triangles` · `reserving_runs` | triangles et provisionnement (Chain-Ladder, Mack, Bornhuetter-Ferguson, ML) | ACT-04 |
| `ruin_simulations` | Monte Carlo de la charge totale et probabilité de ruine | ACT-00 |

```mermaid
erDiagram
    insurance_products ||--o{ actuarial_models : "modélisé par"
    actuarial_datasets ||--o{ actuarial_models : "entraîne"
    insurance_products ||--o{ premium_quotes : "tarifé"
    actuarial_models ||--o{ premium_quotes : "calcule"
    insurance_products ||--o{ margin_simulations : "analysé"
    development_triangles ||--o{ reserving_runs : "provisionné par"
    insurance_products ||--o{ ruin_simulations : "simulé"
    jobs ||--o| reserving_runs : "produit"
    jobs ||--o| ruin_simulations : "produit"

    insurance_products {
        uuid id PK
        text name
        text line_of_business "MOTOR…"
        jsonb guarantees
        numeric deductible "19,4"
        numeric coverage_limit "19,4"
        numeric expense_loading "taux"
        numeric profit_loading "taux"
        text currency
        text status
    }
    actuarial_datasets {
        uuid id PK
        text name "freMTPL2freq, freMTPL2sev…"
        text source
        text licence
        text version
        bool is_synthetic
    }
    actuarial_models {
        uuid id PK
        uuid product_id FK
        uuid dataset_id FK
        text target "FREQUENCY, SEVERITY, PURE_PREMIUM, CLAIM_OCCURRENCE"
        text algorithm "GLM_POISSON, GLM_GAMMA, TWEEDIE, LOGISTIC_REGRESSION, GRADIENT_BOOSTING"
        jsonb features
        jsonb metrics "déviance, Gini, calibration"
        text mlflow_run_id
        text status
    }
    premium_quotes {
        uuid id PK
        uuid product_id FK
        uuid frequency_model_id FK
        uuid severity_model_id FK
        jsonb policyholder_profile "profil fictif, aucune donnée réelle"
        numeric expected_frequency
        numeric expected_severity
        numeric pure_premium "19,4"
        numeric commercial_premium "19,4"
    }
    margin_simulations {
        uuid id PK
        uuid product_id FK
        jsonb segment
        numeric premium_change_pct
        numeric deductible_change
        numeric expected_premiums
        numeric expected_claims
        numeric margin
        numeric loss_ratio
    }
    development_triangles {
        uuid id PK
        text name
        text kind "PAID ou INCURRED"
        jsonb cells "année d'origine x développement"
        text source
        bool is_synthetic
        text currency
    }
    reserving_runs {
        uuid id PK
        uuid job_id FK
        uuid triangle_id FK
        text method "CHAIN_LADDER, MACK, BORNHUETTER_FERGUSON, ML"
        jsonb parameters
        numeric ibnr "19,4"
        numeric total_reserve "19,4"
        numeric standard_error
        jsonb development_factors
    }
    ruin_simulations {
        uuid id PK
        uuid job_id FK
        uuid product_id FK
        numeric initial_surplus
        jsonb frequency_params
        jsonb severity_params
        int simulation_count
        int seed
        numeric ruin_probability
    }
    jobs {
        uuid id PK
        uuid owner_id
        text kind
        text status
        smallint progress
        uuid result_id
    }
```

---

## 5 bis. Tables relevées par l'audit de la Phase 12

Comparaison du 07/11/2026 entre la base réelle et ce document : huit tables manquaient. Les partitions (`audit_logs_*`, `executions_*`, `candles_*`) suivent leur table mère et ne sont pas listées.

| Table | Rôle | Colonnes principales |
|---|---|---|
| `core.saved_views` | vues enregistrées des tableaux d'administration (V38) | `user_id`, `screen`, `name`, `state` (JSON) |
| `core.portfolio_visits` | dernière visite d'un portefeuille, pour dire ce qui a changé (V56) | `portfolio_id`, `visited_at`, `total_value`, `previous_visited_at`, `previous_total_value` |
| `market.country_indicators` | indicateurs par pays de la Banque mondiale | `country_code`, `indicator`, `year`, `value`, `source`, `retrieved_at` |
| `market.data_refreshes` | demandes de relance d'un flux par l'administrateur | `feed`, `requested_at`, `handled_at` |
| `market.islamic_screening_settings` | seuils du filtre islamique, une seule ligne (ADR-040) | `max_debt_share`, `max_cash_share`, `updated_at`, `updated_by` |
| `market.period_statistics` | variation et volatilité déjà calculées par période (0030) | `symbol`, `period`, `start_close`, `end_close`, `volatility`, `relative_volume`, `points` (JSON) |
| `market.strategy_showcases` | vitrine des stratégies, recalculée (0031) | `audience`, `symbol`, `first_day`, `last_day`, `strategies` (JSON), `computed_at` |
| `risklab.stress_model_comparisons` | comparaisons des trois familles de modèles (ADR-037 D7) | `content` (JSON), `mlflow_run_id`, `started_by`, `created_at` |

## 6. Références entre services (sans clé étrangère)

| Colonne | Pointe vers | Remarque |
|---|---|---|
| `core.positions.instrument_symbol`, `core.orders.instrument_symbol` | `market.instruments.symbol` | `core-api` garde les instruments en cache, rechargés depuis `market-engine` |
| `market.backtests.owner_id`, `market.pairs_backtests.owner_id`, `market.scenario_runs.owner_id`, `*.jobs.owner_id`, `ai.agents.owner_id` | `core.users.id` | UUID seul, aucune donnée personnelle copiée |
| `ai.recommendations.portfolio_id` | `core.portfolios.id` | l'application d'une recommandation passe par `POST /api/v1/orders` (feu de risque compris) |
| `ai.sentiment_scores.article_id` | `market.news_articles.id` | |
| `market.backtests.execution_parameters_version`, `ai.agent_runs.execution_parameters_version` | `market.execution_parameters` | garantit le « même modèle d'exécution » |
