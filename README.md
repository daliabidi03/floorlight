# Floorlight

**Simulateur de salle de marché pédagogique** — trading virtuel multi-actifs, gestion du risque, formation, IA expliquée (XAI), stress testing bancaire conventionnel et islamique, actuariat.

Projet Intégré ESPRIT · option Fintech · 2026-2027.

> Prix réels de sources publiques ou simulés, toujours signalés · argent virtuel · aucun conseil en investissement.

---

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Démarrer la plateforme](#2-démarrer-la-plateforme)
3. [Commandes](#3-commandes)
4. [Développer](#4-développer)
5. [Organisation du dépôt](#5-organisation-du-dépôt)
6. [Documentation](#6-documentation)
7. [Dépannage](#7-dépannage)

---

## 1. Prérequis

| Outil | Version | Rôle |
|---|---|---|
| Git | récente | cloner le dépôt |
| Docker Desktop (ou Docker Engine + Compose) | 29 / Compose 5 | faire tourner toute la plateforme ; environ 2,2 Go utilisés en Phase 1, **10 à 12 Go conseillés** pour les phases d'IA |
| Task | 3.54 | lancer les commandes du projet (`task …`) |
| mkcert | 1.4 | certificat HTTPS de `localhost` reconnu par le navigateur, sans avertissement (`task cert`) |
| Node.js | 26 LTS | interface web (développement) |
| JDK Eclipse Temurin | 21 LTS | `gateway`, `core-api` (développement) |
| Python + uv | 3.14 + uv 0.13 | `market-engine`, `ai-service`, `risk-lab` (développement) |

Pour seulement **lancer** la plateforme, Git, Docker, Task et mkcert suffisent : tout le reste est construit dans des conteneurs. Les autres outils servent à développer et à lancer les tests.

Les versions exactes sont figées dans [`docs/decisions/ADR-001-stack.md`](docs/decisions/ADR-001-stack.md).

### macOS (Homebrew)

```bash
brew install git go-task uv node mkcert nss   # nss : pour que Firefox reconnaisse le certificat local
brew install libomp                           # OpenMP : XGBoost d'ai-service, pour ses tests sur le poste
brew install --cask docker temurin@21
uv python install 3.14
mkcert -install                               # une seule fois : mot de passe macOS demandé
```

### Linux (Ubuntu / Debian)

```bash
sudo apt-get install -y git curl
# Docker Engine + Compose : https://docs.docker.com/engine/install/ubuntu/
sh -c "$(curl --location https://taskfile.dev/install.sh)" -- -d -b ~/.local/bin   # Task
curl -LsSf https://astral.sh/uv/install.sh | sh                                    # uv
uv python install 3.14
# Node.js 26 : https://nodejs.org (ou nvm install 26)
# JDK Temurin 21 : https://adoptium.net/installation/linux/
sudo apt-get install -y mkcert libnss3-tools                                       # mkcert (+ Firefox, Chrome)
mkcert -install                                                                    # une seule fois
```

### Windows (PowerShell, winget)

```powershell
winget install Git.Git Docker.DockerDesktop Task.Task astral-sh.uv OpenJS.NodeJS.LTS EclipseAdoptium.Temurin.21.JDK FiloSottile.mkcert
uv python install 3.14
mkcert -install   # une seule fois : Windows demande de confirmer l'ajout de l'autorité locale
```

Sous Windows, activez le moteur WSL 2 de Docker Desktop. Les fins de ligne sont normalisées par `.gitattributes` : les scripts fonctionnent sans réglage particulier.

### Vérifier l'installation

```bash
git --version && docker compose version && task --version && node --version && java -version && uv --version && mkcert -CAROOT
```

**Pourquoi mkcert ?** `mkcert -install` crée sur votre poste une petite autorité de certification et la fait reconnaître par le système et par les navigateurs. `task cert` (lancée par `task up`) l'utilise pour créer le certificat de `localhost` dans `infra/certs/` (jamais dans git). https://localhost:5443 s'ouvre alors sans avertissement, dans Safari, Chrome et Firefox. Ne copiez ni ne partagez jamais le fichier `rootCA-key.pem` du dossier donné par `mkcert -CAROOT`.

---

## 2. Démarrer la plateforme

```bash
git clone https://github.com/daliabidi03/floorlight.git
cd floorlight
task up
```

`task up` crée `.env` à partir de `.env.example` s'il n'existe pas, y **génère les clés de sécurité** manquantes (chiffrement, signature des jetons, chaîne d'audit : jamais dans git), crée le **certificat HTTPS local** s'il manque (`task cert`), construit les images et attend que **chaque conteneur soit en bonne santé**. La première fois, comptez une dizaine de minutes (téléchargement des images et des dépendances).

Puis créez les comptes de démonstration et leur histoire :

```bash
task seed
```

La commande passe par l'API, comme un utilisateur, et peut être relancée sans rien recréer. Elle raconte quatre situations, à voir avec les comptes ci-dessous :

| Histoire | Où la voir | Compte |
|---|---|---|
| Un débutant qui progresse : quatre leçons, un quiz raté puis réussi, ses premiers ordres | Académie › Ma progression | `debutant@floorlight.test` |
| Un concours en cours, avec cinq participants | Arène | `debutant@floorlight.test` |
| Une banque fragile face à une hausse des taux | Mes analyses › Hausse des taux | `analyste@floorlight.test` |
| Un produit d'assurance déficitaire | Actuariat › Marges, produit « Auto sans chargement » | `analyste@floorlight.test` |

Le scénario complet est dans [docs/soutenance.md](docs/soutenance.md), l'usage de chaque écran dans [docs/guide-utilisateur.md](docs/guide-utilisateur.md).

| Compte | Rôle | Type | Son tableau de bord et son menu |
|---|---|---|---|
| `admin@floorlight.test` | Administrateur | collaborateur | santé de la plateforme, comptes par rôle, audit, Dali, aperçu des autres rôles ; tous les écrans |
| `instructeur@floorlight.test` | Formateur | collaborateur | classe active, apprenants en difficulté, concours, contenus ; Marchés, Académie, Arène (suivi), Suivi des apprenants, Contenus pédagogiques, Scénarios de marché |
| `analyste@floorlight.test` | Analyste de risque | collaborateur | dernier stress test, banques sous le seuil, dernier calcul actuariel ; Marchés, Stratégies, Agent IA, Mes analyses, Académie, Stress testing, Scénarios et seuils (lecture), Actuariat |
| `trader@floorlight.test` | Apprenant (TRADER) | client | portefeuille, Académie, Salle des jeux, rang dans l'Arène ; Marchés, Trader, Portefeuilles, Historique, Stratégies, Agent IA, Mes analyses, Académie, Salle des jeux, Arène |
| `debutant@floorlight.test` | Apprenant (TRADER) | client, personnage de l'histoire | comme `trader@` |
| `concurrent1@floorlight.test` à `concurrent3@floorlight.test` | Apprenant (TRADER) | clients, participants du concours | comme `trader@` |

Chaque rôle voit exactement ces écrans, ni plus ni moins ; le serveur vérifie chaque permission (ADR-086, ADR-087, [`docs/securite/matrice-roles.md`](docs/securite/matrice-roles.md)).

Mot de passe : la valeur `DEMO_ACCOUNTS_PASSWORD` de votre `.env`. Le domaine `.test` est réservé : aucun e-mail ne peut partir vers une vraie personne.

| Adresse | Contenu |
|---|---|
| https://localhost:5443 | interface Floorlight, en HTTPS, sans avertissement (certificat de `task cert`, reconnu grâce à `mkcert -install`) ; http://localhost:5173 y redirige |
| https://localhost:5443/login | connexion ; « Créer un compte » pour une inscription client avec vérification de l'e-mail |
| https://localhost:5443/admin/users | utilisateurs et rôles (compte administrateur) |
| https://localhost:5443/admin/audit-log | journal d'audit et vérification d'intégrité |
| https://localhost:5443/design | design system (thèmes sombre et clair) |
| http://localhost:8080/api/v1/health | gateway → `core-api` (depuis cette machine seulement) |
| http://localhost:3000 | Grafana, tableau « Floorlight — Santé de la plateforme » (identifiants dans `.env`) |
| http://localhost:9090 | Prometheus |
| http://localhost:5050 | MLflow |
| http://localhost:8025 | Mailpit : tous les e-mails envoyés (confirmation d'adresse, mot de passe oublié, invitation) |

Arrêter : `task down` (les données restent dans les volumes Docker).

**Données de marché.** Une nouvelle installation démarre en mode **Réel différé** : cours de Yahoo Finance (différés selon la place) et cours officiels du dinar de la Banque centrale de Tunisie ; obligations et TUNINDEX simulés. Sans accès à ces sources, les instruments repassent automatiquement au mode Simulé, et l'écran le dit. Les conditions de Yahoo n'autorisent pas la collecte automatisée : ce mode convient à un usage pédagogique local, **pas à une mise en ligne** (ADR-010). Le mode se change dans Administration › Paramètres de simulation.

Les valeurs de `.env.example` sont des valeurs **de développement** : changez tous les mots de passe avant toute autre utilisation. `.env` n'est jamais commité.

---

## 3. Commandes

| Commande | Effet |
|---|---|
| `task up` / `task down` | démarrer / arrêter toute la plateforme |
| `task ps` · `task logs -- core-api` | état des conteneurs · logs d'un service |
| `task dev:web` | interface en développement sur http://localhost:5174 (relayée vers le gateway) |
| `task install` | installer les dépendances de développement |
| `task lint` · `task format` · `task typecheck` | linters · formatage · types |
| `task test` | tests unitaires et d'intégration (Docker requis pour Testcontainers) |
| `task test:e2e` · `task test:e2e:stack` | tests Playwright sur l'interface seule (API simulée) · parcours réels sur la plateforme démarrée (après `task seed`) |
| `task check` | **tout vérifier avant un commit** |
| `task perf:reference RUN=<numéro>` | relevé de référence du budget de latence, depuis une exécution réussie de la CI dont le job « Plateforme réelle » a été relancé une fois ; demande `gh` et `unzip` (ADR-004 §4 ter) |
| `task api:export` | exporter les contrats OpenAPI puis régénérer le client TypeScript |
| `task db:slow-queries` | les 15 requêtes PostgreSQL les plus coûteuses depuis la dernière remise à zéro du suivi (`pg_stat_statements`, ADR-018) |
| `task env` | créer `.env` et y générer les clés de sécurité manquantes (lancé par `task up`) |
| `task cert` | créer le certificat HTTPS de `localhost` avec mkcert, s'il manque (lancé par `task up`) |
| `task seed` | comptes de démonstration, un par rôle |
| `task audit:site` | audit complet sur la plateforme démarrée : chaque page de chaque rôle, liens, textes, axe dans les deux thèmes, 4 largeurs |
| `task db:backup` · `task db:backups` | sauvegarder la base et MLflow dans `backups/` · lister les sauvegardes |
| `task db:restore NAME=<nom>` | restaurer une sauvegarde (une sauvegarde de sécurité est prise avant) |
| `task db:restore:test` | preuve de bout en bout, en développement : sauvegarde, base vidée, restauration, mêmes comptes et même chaîne d'audit |

`task --list` affiche toutes les commandes.

### Sauvegardes

`task db:backup` écrit dans `backups/`, **hors de Docker** et ignoré par git, un dossier horodaté : un `pg_dump` compressé de chaque schéma (`core`, `market`, `ai`, `risklab`), l'export de MLflow, un manifeste et les sommes de contrôle. Les 7 dernières sauvegardes sont gardées.

Une sauvegarde est prise automatiquement :

- à `task up`, s'il existe une migration que la dernière sauvegarde n'a pas connue ;
- avant `task seed:demo`, `task seed:demo:reset`, `task data:import` et `task db:restore` ;
- une fois par jour, tant que la plateforme tourne (service `backup`).

Pour restaurer : `task db:backups`, puis `task db:restore NAME=<nom>`. La restauration remplace tous les schémas en une seule transaction, puis compare les comptes et le journal d'audit à la sauvegarde.

Deux limites à connaître : `backups/` est sur le même disque que Docker, donc une copie ailleurs reste nécessaire contre une panne du poste ; et lire les données chiffrées d'une sauvegarde demande les clés de `.env`, à conserver à part. Détails : [ADR-031](docs/decisions/ADR-031-sauvegardes.md).

> **Ne réduisez jamais la taille du disque virtuel de Docker Desktop** : cela recrée un disque vide et efface tous les volumes, base de données comprise.

---

## 4. Développer

- **Interface** : `task dev:web`, puis http://localhost:5174. La plateforme doit tourner (`task up`) pour que les appels à l'API aboutissent.
- **Client API** : il est **généré** depuis les contrats OpenAPI (`apps/web/openapi/*.json`) par orval, jamais écrit à la main. Après un changement d'API : `task api:export`.
- **Avant chaque commit** : `task check`, puis un message en Conventional Commits avec l'identifiant de l'exigence, ex. `feat(trading): ordres à cours limité [TRD-01]`.
- **Règles du projet** : [`CLAUDE.md`](CLAUDE.md) ; plan de construction : [`PROMPTS.md`](PROMPTS.md).

---

## 5. Organisation du dépôt

```
apps/web/                 interface React + TypeScript (design system, écrans)
services/gateway/         point d'entrée unique (Spring Cloud Gateway)
services/core-api/        cœur métier (Java 21, Spring Boot 4.1, Spring Modulith)
services/market-engine/   moteur de marché (Python 3.14, FastAPI)
services/ai-service/      IA des marchés (Python 3.14, FastAPI)
services/risk-lab/        stress testing bancaire et actuariat (Python 3.14, FastAPI)
libs/observability/       logs JSON, correlation-id et métriques communs aux services Python
libs/auth/                vérification des jetons d'accès et des permissions pour les services Python
infra/env/                générateur des clés de sécurité (task env)
infra/                    PostgreSQL, Prometheus, Grafana
docs/                     cahier des charges, décisions (ADR), architecture, matrice, journal
```

---

## 6. Documentation

| Document | Contenu |
|---|---|
| [`docs/01-cahier-des-charges.md`](docs/01-cahier-des-charges.md) | les 160 exigences et leurs critères d'acceptation |
| [`docs/02-design-et-ux.md`](docs/02-design-et-ux.md) | identité visuelle, carte des écrans |
| [`docs/architecture.md`](docs/architecture.md) | diagrammes C4, flux des prix, d'un ordre, d'un job long, de l'authentification |
| [`docs/modele-de-donnees.md`](docs/modele-de-donnees.md) | entités par service |
| [`docs/decisions/`](docs/decisions/) | décisions techniques (ADR), dont la mise en ligne (ADR-006) |
| [`docs/matrice-tracabilite.md`](docs/matrice-tracabilite.md) | exigence → module → écran → test → statut |
| [`docs/audit-conformite.md`](docs/audit-conformite.md) · [`docs/audit-securite.md`](docs/audit-securite.md) | le sujet relu phrase par phrase, la revue OWASP |
| [`docs/guide-utilisateur.md`](docs/guide-utilisateur.md) | chaque écran, avec captures |
| [`docs/soutenance.md`](docs/soutenance.md) | scénario de 15 minutes, 20 questions, plan des slides |
| [`docs/journal-de-bord.md`](docs/journal-de-bord.md) · [`docs/planning.md`](docs/planning.md) | avancement et calendrier |

---

## 7. Dépannage

| Symptôme | Solution |
|---|---|
| `port is already allocated` | un autre programme utilise le port : changez `WEB_PORT`, `GATEWAY_PORT`… dans `.env` |
| un conteneur reste `unhealthy` | `task logs -- <service>` ; vérifiez la mémoire de Docker Desktop (10 à 12 Go) |
| la base garde d'anciens mots de passe | les rôles sont créés au premier démarrage : remettez dans `.env` les mots de passe d'origine. Effacer les volumes supprime **toutes les données** : sauvegardez d'abord (`task db:backup`) |
| les tests Java échouent sur Testcontainers | Docker doit être démarré |
| `task: command not found` | installez Task (section 1) et rouvrez le terminal |
| `task up` s'arrête : « mkcert est introuvable » ou « autorité … pas installée » | installez mkcert (section 1), lancez une fois `mkcert -install`, puis `task up` |
| le navigateur signale un certificat non sûr sur https://localhost:5443 | lancez `mkcert -install`, puis supprimez `infra/certs/localhost.*` et relancez `task up` (puis `docker compose restart web`) ; Firefox sous Linux : installez `libnss3-tools` avant `mkcert -install` |
| core-api ne démarre pas : « … est obligatoire (task env) » | une clé de sécurité manque dans `.env` : lancez `task env` |
| connexion refusée avec « Trop de requêtes » | 30 tentatives par minute et par adresse IP au plus (ADR-005 §6) : patientez une minute |
