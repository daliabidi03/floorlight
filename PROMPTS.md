# PROMPTS — Construire Floorlight phase par phase avec Claude Code

## Mode d'emploi

1. Crée un dossier vide `simulateur-salle-marche` et ouvre-le dans VS Code.
2. Copie dedans : `CLAUDE.md`, `PROMPTS.md` et le dossier `docs/` (avec `01-cahier-des-charges.md` et `02-design-et-ux.md`).
3. Mets le PDF officiel du sujet dans `docs/` sous le nom `00-cahier-des-charges-original.pdf`.
4. Installe les prérequis (versions dans `docs/decisions/ADR-001-stack.md`) : Git, Docker Desktop (12 Go de mémoire), Node.js 26 LTS, JDK 21 (Temurin), Python 3.14, uv, Task (taskfile.dev). Sur macOS : `brew install --cask temurin@21` puis `brew install go-task uv node python@3.14`.
5. Lance Claude Code dans VS Code et colle le prompt de la **Phase 0**.
6. **Une phase à la fois.** À la fin d'une phase : lis le résumé, teste toi-même ce qu'il indique, puis tape `/clear` et ouvre la session suivante avec le **prompt de reprise**, suivi du prompt de la phase suivante.
7. **Mode autonome** (CLAUDE.md §14) : au sein d'une phase, Claude présente son plan en quelques lignes puis exécute sans attendre ; il ne s'arrête qu'à la fin de la phase (rituel) ou face à une décision irréversible ou réellement ambiguë.
8. Projet individuel : une branche `feature/<ID>-...` par fonctionnalité si besoin, fusionnée dans `main` quand la CI est verte. Calendrier : `docs/planning.md`.

---

## Prompt de reprise (début de chaque nouvelle session)

```
Lis CLAUDE.md, docs/journal-de-bord.md et docs/matrice-tracabilite.md.
Résume-moi en 10 lignes maximum : où en est le projet, la phase en cours,
la prochaine étape et les problèmes ouverts. Puis attends mes instructions.
```

## Rituel de fin de phase (inclus dans chaque phase)

```
Rituel de fin de phase :
1. Relis un par un les identifiants de la phase dans docs/01-cahier-des-charges.md
   et vérifie chaque critère d'acceptation. Pour chacun, montre-moi la preuve :
   test, commande, capture d'écran ou URL.
2. Lance `task check` : tout doit passer.
3. Mets à jour docs/matrice-tracabilite.md, docs/journal-de-bord.md,
   docs/planning.md, docs/formules.md et les ADR si besoin.
4. Commit(s) en Conventional Commits avec les identifiants.
5. Donne-moi : ce qui est fait, comment le tester moi-même en 5 étapes maximum,
   ce qui reste ou ce qui présente un risque.
N'enchaîne pas sur la phase suivante.
```

---

## Phase 0 — Comprendre, décider, planifier (aucun code applicatif)

```
Tu démarres le projet décrit dans CLAUDE.md. Aucun code applicatif dans cette phase.

1. Lis en entier CLAUDE.md, docs/01-cahier-des-charges.md, docs/02-design-et-ux.md
   et le PDF docs/00-cahier-des-charges-original.pdf. Vérifie que chaque phrase du PDF
   est couverte par au moins un identifiant de docs/01. Liste les écarts éventuels
   sans modifier docs/01.
2. Vérifie les outils installés sur ma machine (git, docker, node, java, python, task)
   et donne-moi ce qui manque avec la commande d'installation pour mon système.
3. Vérifie les dernières versions stables ou LTS de la stack et rédige
   docs/decisions/ADR-001-stack.md.
4. Rédige docs/decisions/ADR-002-architecture.md et docs/architecture.md
   (diagrammes C4 niveaux 1 et 2 en Mermaid, flux des prix, flux d'un ordre,
   flux d'un job long).
5. Rédige docs/modele-de-donnees.md : entités par service, relations, diagramme ER
   en Mermaid.
6. Rédige docs/decisions/ADR-003-banques-non-conventionnelles.md : interprétation
   « banques islamiques », spécificités à modéliser, questions à poser à l'encadrant.
7. REF-01 : rédige docs/benchmark.md à partir des simulateurs listés dans le sujet
   (vérifie lesquels sont encore en ligne, propose des alternatives actuelles pour
   ceux qui ne le sont plus) et ce que notre plateforme fera mieux.
8. Crée docs/matrice-tracabilite.md avec TOUS les identifiants de docs/01
   → phase prévue (selon PROMPTS.md) → statut ⬜.
9. Crée docs/journal-de-bord.md et docs/formules.md (vide, avec le modèle de fiche).
10. Propose 5 noms originaux et courts pour la plateforme, avec leur signification,
    en vérifiant qu'ils ne sont pas déjà une marque connue dans la finance.
11. Pose-moi tes questions : nombre de membres dans l'équipe (pour proposer une
    répartition du travail par phase), contraintes imposées par les professeurs,
    date de la soutenance et des jalons intermédiaires.

Présente-moi tout cela de façon courte, puis attends ma validation.
```

---

## Phase 1 — Socle technique et design system

**Identifiants :** NFR-03, NFR-04, NFR-05, NFR-06, NFR-07, NFR-08 (base), NFR-10, UI-01 (structure), EXT-08 (préférence enregistrée)

```
Phase 1 — Socle. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire :
- Monorepo selon CLAUDE.md §6 : .gitignore, .editorconfig, .env.example, README
  d'installation pas à pas (Windows et macOS/Linux), Taskfile.yml
  (up, down, dev:web, test, lint, format, check, seed).
- docker-compose.yml : postgres (schémas core, market, ai, risklab créés au démarrage),
  redis, mlflow, mailpit, gateway, core-api, market-engine, ai-service, risk-lab, web,
  avec healthchecks partout.
- gateway : routes /api/v1/** et /ws/** vers chaque service, CORS, en-têtes de sécurité,
  correlation-id.
- core-api : squelette Spring Boot + Spring Modulith avec les modules vides de §6,
  Flyway, springdoc, Actuator, logs JSON, test de vérification des modules + ArchUnit.
- market-engine, ai-service, risk-lab : même structure FastAPI (§6), Python 3.14 + uv,
  /health, configuration, logs JSON, pytest, Ruff, mypy, Alembic.
- Nom « Floorlight » dans l'interface : titre de la page, page d'accueil, en-tête.
- web : Vite + React + TypeScript strict, ESLint, Prettier, Vitest, Playwright,
  Tailwind branché sur styles/tokens.css (valeurs exactes de docs/02 §3),
  thèmes sombre / clair / daltonien, polices, AppShell avec la barre latérale
  groupée de docs/02 §5, TopBar avec emplacement de l'horloge de séance,
  bandeau d'avertissement NFR-10, une route vide par écran,
  et la page /design montrant tokens et composants de base
  (Button, Card, KpiCard, DataBadge, InfoBubble, TakeawayLine, EmptyState,
  ErrorState, Skeleton, DataTable, Tabs, Modal, Toast).
- Génération automatique du client TypeScript depuis les OpenAPI.
- CI GitHub Actions : lint + typecheck + tests + build pour chaque app et service.

Vérification : `task up` démarre tout, chaque /health répond via le gateway,
la page /design s'affiche correctement en sombre, en clair et en daltonien,
la CI passe.

Termine par le rituel de fin de phase.
```

---

## Phase 2 — Identité, sécurité, rôles, audit

**Identifiants :** SEC-00 à SEC-07, ADM-01, EXT-07, CTX-01

```
Phase 2 — Sécurité. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire (core-api module identity + audit, gateway, web features auth/profile/admin) :
- Inscription avec vérification d'e-mail (Mailpit), connexion, déconnexion,
  mot de passe oublié, refresh token rotatif en cookie httpOnly, verrouillage après
  échecs, politique de mot de passe, 2FA TOTP optionnelle.
- Rôles ADMIN, INSTRUCTOR, ANALYST, TRADER et permissions fines ; vérification côté
  serveur partout (core-api et services Python via le JWT transmis par le gateway).
- Distinction comptes collaborateurs / comptes clients (CTX-01).
- Chiffrement AES-GCM des champs sensibles, hachage Argon2id ou BCrypt.
- Rate limiting au gateway, validation de toutes les entrées.
- Journal d'audit en ajout seul chaîné par hash + écran admin « Journal d'audit »
  avec filtres et bouton « Vérifier l'intégrité » (EXT-07).
- Profil : thème, Mode Découverte / Pro, palette daltonien, devise de référence,
  2FA, export et suppression du compte (SEC-05).
- Écran admin « Utilisateurs & rôles » (ADM-01).
- `task seed` crée un compte de démonstration par rôle.

Tests obligatoires : un test par refus d'accès attendu (chaque rôle × chaque zone
protégée), brute force, jeton expiré ou falsifié, injection, intégrité de la chaîne
d'audit après modification manuelle d'une ligne (doit être détectée).

Termine par le rituel de fin de phase.
```

---

## Phase 2B — Mise en ligne

**Identifiants :** NFR-11, NFR-12, NFR-13 (ajoutées le 27/10/2026)

> **En attente (décision du 27/10/2026).**
>
> - Cette phase ne fait **pas** partie de l'enchaînement des phases. Après la Phase 2, on passe directement à la Phase 3.
> - Elle se lance uniquement à ma demande, probablement avant la soutenance, au plus tard avant la Phase 12.
> - **Coût imposé : 0 €.** Option prioritaire : Oracle Cloud Always Free (ARM64), Supabase Free, Cloudflare Free, domaine `.me` du GitHub Student Pack, Brevo Free (ADR-006 §0).

**Avant de lancer la phase** :

- Claude réécrit les §7 et §8 de l'ADR-006 pour l'option 0 €.
- Je crée ensuite moi-même les comptes listés et je saisis les secrets dans `.env` et dans GitHub.
- Aucun mot de passe ne passe par la conversation.

```
Phase 2B — Mise en ligne. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14). Les comptes et les secrets sont prêts
(ADR-006 §8) ; ne me demande jamais de mot de passe.

À construire (infra, .github/workflows, apps/web, services) :
- Supabase comme simple hébergeur PostgreSQL (NFR-11) : un projet préprod et un
  projet prod ; script idempotent qui crée les schémas core, market, ai, risklab et
  un rôle par service ; Flyway et Alembic appliqués automatiquement au déploiement ;
  Data API désactivée (preuve : l'URL REST du projet ne répond pas) ; connexion en
  TLS via le pooler ; sauvegarde et restauration documentées et essayées une fois.
  Le développement local et les tests restent sur PostgreSQL dans Docker.
- Serveur selon ADR-006 : Docker Compose de production, reverse proxy HTTPS
  (Let's Encrypt), aucun port interne exposé, pare-feu, mises à jour automatiques.
- Déploiement continu (NFR-12) : à chaque push sur main et CI verte, images
  poussées sur GHCR, déploiement en préprod, tests de fumée et tests de bout en bout
  sur la préprod, puis production. Retour arrière documenté.
- SEO (NFR-13) : pages publiques (accueil, présentation, benchmark, aperçu de
  l'Académie) pré-rendues ; title, meta description, Open Graph, données
  structurées, sitemap.xml, robots.txt, URL lisibles ; pages connectées en noindex ;
  procédure Google Search Console dans la documentation.

Preuves en ligne obligatoires : URL publique HTTPS, migrations appliquées sur
Supabase, Data API désactivée, score Lighthouse SEO ≥ 95, sitemap.xml accessible.

Termine par le rituel de fin de phase.
```

---

## Phase 3 — Marchés et données

**Identifiants :** OBJ-03, UI-06, UI-07, ANA-01, ANA-02, ANA-03 (données historiques), ADM-02, ADM-06 (paramètres du moteur)

```
Phase 3 — Marchés. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire :
- market-engine : les 3 modes de CLAUDE.md §5 (Simulé, Rejeu historique, Réel différé)
  derrière l'interface MarketDataProvider ; instruments des 4 classes d'actifs
  (au moins 5 par classe) ; obligations pricées à partir d'une courbe des taux
  Nelson-Siegel ; corrélations par Cholesky ; horaires de séance par marché ;
  agrégation en bougies (1 min, 5 min, 1 h, 1 jour) ; import d'historique avec
  script de téléchargement et README de chaque jeu de données ;
  indicateurs techniques (SMA, EMA, RSI, MACD, Bollinger, ATR).
- Données fondamentales par classe d'actif (ANA-02) avec source et date.
- Actualités (sources RSS configurables : titre, source, date, lien) et
  indicateurs macroéconomiques (taux, inflation, chômage, PIB) avec source.
- Publication des prix sur Redis ; core-api s'abonne, met en cache et pousse
  au navigateur par WebSocket.
- Web : écran Marchés (liste par classe, recherche Ctrl+K), Fiche actif
  (PriceChart avec unités de temps, indicateurs superposables avec InfoBubble,
  onglet fondamental, actualités), TickerBand, horloge de séance, badges de données.
- Admin : écran « Données de marché & actualités » (ADM-02) et
  « Paramètres de simulation » pour le moteur (ADM-06 : mode, volatilités,
  dérives, sauts, vitesse du rejeu).
- docs/formules.md : GBM, Merton, Vasicek / Ornstein-Uhlenbeck, Nelson-Siegel,
  Cholesky, chaque indicateur technique — avec tests aux valeurs calculées à la main.

Vérification : un prix généré apparaît à l'écran en moins d'1 seconde (NFR-01),
changer de mode depuis l'admin bascule l'affichage et le badge.

Termine par le rituel de fin de phase.
```

---

## Phase 4 — Trading, portefeuille et risque

**Identifiants :** OBJ-02, OBJ-04, OBJ-06, TRD-01 à TRD-05, RSK-01 à RSK-04, UI-02, UI-03, UI-04, UI-05, UI-08, NFR-01

```
Phase 4 — Trading. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire (core-api modules trading, portfolio, risk ; web features trading,
portfolio, dashboard) :
- Ordres au marché, limite, stop, stop-limite ; validité jour / jusqu'à annulation ;
  modification et annulation ; clé d'idempotence.
- Modèle d'exécution unique et paramétrable : spread, frais, slippage selon taille
  et liquidité, horaires de séance, exécution partielle. Écrit une seule fois en
  Python dans libs/execution-model, exposé par market-engine
  (POST /internal/v1/executions/simulate) et appelé par core-api (ADR-002 D7).
  Ordres en attente évalués à chaque prix reçu.
- Portefeuilles multiples par utilisateur, capital initial, devise de référence,
  conversions tracées, réinitialisation.
- Positions : prix moyen pondéré, P&L réalisé et latent ; stop-loss, take-profit,
  stop suiveur déclenchés automatiquement.
- Indicateurs de risque RSK-02 (volatilité, VaR historique / paramétrique /
  Monte Carlo, CVaR, bêta, Sharpe, Sortino, max drawdown, exposition, HHI,
  corrélations, duration et sensibilité des obligations).
- Limites d'exposition configurables et score de diversification (RSK-03).
- Feu de risque pré-trade bloquant ou d'avertissement (RSK-01) et vue avant / après
  post-trade avec alertes (RSK-04).
- Exécution, liquidités et position écrites dans la même transaction, avec verrou
  sur le portefeuille (ADR-002 D6) ; puis événement OrderExecuted → audit, défis,
  risque post-trade, push WebSocket.
- Web : ticket d'ordre + RiskLight, Portefeuilles (onglets positions ouvertes /
  fermées, performance avec indice de référence, risque), Historique filtrable
  et exportable, Tableau de bord à widgets personnalisable et sauvegardé par
  utilisateur, avec dispositions par défaut selon le rôle.

Tests obligatoires : P&L et prix moyen sur des exemples calculés à la main
(achats multiples, ventes partielles, frais, devises), deux ordres simultanés
sur le même portefeuille (aucune double dépense), déclenchement des stop-loss,
chaque indicateur de risque contre un exemple de référence.

Termine par le rituel de fin de phase.
```

---

## Phase 5 — Stratégies et backtesting

**Identifiants :** ANA-03, ANA-04, ANA-05, OBJ-05, UI-09 (première version)

```
Phase 5 — Laboratoire de stratégies. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire :
- market-engine : moteur de backtesting sans biais d'anticipation, utilisant
  exactement le même modèle d'exécution que la Phase 4.
- Bibliothèque : buy & hold, croisement de moyennes, RSI, momentum,
  retour à la moyenne ; paramètres modifiables.
- Constructeur de stratégie sans code (conditions d'entrée / sortie à partir
  des indicateurs, stop-loss / take-profit).
- Comparaison d'au moins 4 stratégies : courbes superposées + tableau de métriques
  (rendement, volatilité, Sharpe, max drawdown, nombre de transactions, frais).
- Jobs asynchrones avec progression (JobProgress) : table jobs dans le schéma du
  service + worker dédié (FOR UPDATE SKIP LOCKED), progression publiée sur Redis
  jobs.events et relayée par core-api en WebSocket ; pas de Celery (ADR-002 D8).
  Ce mécanisme est réutilisé tel quel par ai-service et risk-lab.
- Écran « Mes analyses » (UI-09) : liste des résultats, réouverture,
  comparaison, export CSV / PDF.

Tests obligatoires : un test qui échoue si la stratégie utilise une donnée future,
résultats d'un backtest simple vérifiés à la main.

Termine par le rituel de fin de phase.
```

---

## Phase 6 — Académie et Arène

**Identifiants :** OBJ-01, FOR-00 à FOR-08, CTX-02, CTX-03, EXT-08, ADM-03, ADM-10, ADM-11 (statistiques des concours, décision du 31/10/2026)

```
Phase 6 — Formation. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire (core-api modules learning, challenges ; web features academy, arena) :
- Parcours Débutant, Intermédiaire, Avancé. Rédige un vrai contenu pédagogique
  en français simple (pas de texte de remplissage) : au moins 6 leçons par parcours,
  une fiche complète par classe d'actif, chaque leçon avec schéma interactif et
  bouton « Essayer dans le simulateur ».
- Quiz de 5 questions minimum par leçon avec explication de chaque réponse,
  évaluation de fin de parcours.
- Exercices pratiques réalisés dans le simulateur et corrigés automatiquement.
- Stratégies avancées : options (call couvert, straddle, spreads) avec diagramme
  de gain/perte et prix Black-Scholes, couverture, trading de paires.
- Au moins 5 scénarios de marché jouables (krach, hausse des taux, bulle,
  flash crash, crise de liquidité) avec objectif, durée et débriefing.
- Concours (portefeuille dédié, règles, dates, classement ajusté au risque),
  défis, badges, indicateurs de progression.
- Mode Découverte / Mode Pro appliqué à toute l'interface (EXT-08).
- Lien inverse : chaque InfoBubble du simulateur renvoie à sa leçon (CTX-03).
- Admin : éditeur de contenus pédagogiques (ADM-03) et gestion des scénarios
  de marché (ADM-10). Le rôle INSTRUCTOR peut gérer les contenus.

Termine par le rituel de fin de phase.
```

---

## Phase 7 — IA des marchés et XAI

**Identifiants :** OBJ-07, IA-00, IA-PRD-01 à 04, IA-AGT-01 à 04, IA-SNT-01 à 03, XAI-00, XAI-INT-01 à 04, XAI-VIS-01 à 05, ADM-04, ADM-07, UI-09, NFR-09

```
Phase 7 — IA marchés. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).
Respecte strictement CLAUDE.md §10.

À construire (ai-service + web features markets, portfolio, ai-agent, my-analyses) :
- Prédiction de tendance : référence naïve ou ARIMA, XGBoost, LSTM ; validation
  walk-forward ; intervalle d'incertitude ; comparaison dans MLflow et à l'écran.
- Recommandations de portefeuille : Markowitz, parité de risque, rendements
  attendus estimés par ML ; gain attendu en rendement et risque ; application
  après confirmation.
- Tendances et anomalies : détection de régime et Isolation Forest / z-score,
  alertes sur le graphique.
- Score de risque et de performance par actif (IA-PRD-04).
- Sentiment : FinBERT ou équivalent, scores par article / actif / jour,
  thèmes émergents, ADR sur le traitement des actualités en français,
  comparaison des modèles « avec / sans sentiment ».
- Agent de trading : environnement Gymnasium utilisant le même modèle d'exécution,
  PPO et DQN, récompense ajustée au risque, détection du régime et stratégie
  proposée par régime, journal de chaque décision (état, action, confiance,
  explication), comparaison à buy & hold et au croisement de moyennes.
- XAI pour TOUS ces modèles : SHAP (+ LIME), composant ExplainCard avec phrase en
  français simple, importance des variables, contributions, tableau explicatif,
  bascule local / global.
- Admin : « Données IA » (ADM-04) et « Modèles IA » (ADM-07 : versions, métriques,
  activation, ré-entraînement en job asynchrone).
- Tous les résultats visibles dans « Mes analyses ».

Tests obligatoires : absence de fuite d'information (test dédié), reproductibilité
avec graine fixée, forme et cohérence des explications SHAP.

Termine par le rituel de fin de phase.
```

---

## Phase 8 — AI Stress Testing bancaire et XAI

**Identifiants :** OBJ-08, OBJ-09, OBJ-10, ST-00, ST-SCN-01 à 11, ST-BNK-01 à 03, ST-MDL-01 à 07, ST-RES-01 à 07, XAI-ST-01 à 06, ADM-05

```
Phase 8 — Stress testing. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).
Relis docs/decisions/ADR-003-banques-non-conventionnelles.md avant de commencer.

À construire (risk-lab + web feature stress-testing) :
- Données : panel de banques conventionnelles et islamiques (données publiques
  réelles quand elles existent : rapports annuels, publications de la banque
  centrale ; sinon générateur synthétique calibré et étiqueté) + séries
  macroéconomiques ; README de chaque jeu de données.
- Chaîne de calcul : scénario macro → modèles satellites → indicateurs de la banque
  (solvabilité, NPL, coût du risque, ROA, ROE, marge, liquidité) → fonds propres
  → zones verte / orange / rouge selon seuils paramétrables.
- Spécificités des deux modèles bancaires (ST-BNK-03) documentées dans
  docs/formules.md.
- Scénarios : éditeur (ScenarioEditor), les 8 modèles prédéfinis ST-SCN-03 à 10
  combinables, génération IA (Monte Carlo corrélé, historiques, stress test inversé),
  classement par sévérité et plausibilité avec résumé des conséquences (ST-SCN-11).
- Modèles : au moins 3 familles comparées (ST-MDL-07), prédiction des indicateurs,
  facteurs d'impact, pertes potentielles, vulnérabilités, score de résilience,
  comparaison de scénarios.
- Résultats : dashboard avant / après, trajectoires, carte de chaleur scénarios ×
  indicateurs, comparaison conventionnelle vs islamique, lignes « À retenir »,
  export PDF.
- XAI : panneau « Questions » avec une carte par question XAI-ST-02 à 06
  (réponse en une phrase + graphique qui la justifie).
- Admin : gestion des scénarios de stress et des seuils (ADM-05).
- Accès réservé aux rôles ANALYST et ADMIN.

Tests obligatoires : un scénario « aucun choc » redonne la trajectoire de base,
un choc plus fort ne peut pas améliorer la solvabilité, chaque formule vérifiée
à la main.

Termine par le rituel de fin de phase.
```

---

## Phase 9 — Actuariat

**Identifiants :** ACT-00 à ACT-04 (+ XAI-00 appliqué aux modèles actuariels)

```
Phase 9 — Actuariat. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

À construire (risk-lab + web feature actuarial) :
- Jeux de données : freMTPL2 (fréquence et sévérité, depuis OpenML) ou équivalent
  documenté ; triangles de développement (exemples du package chainladder +
  un triangle synthétique étiqueté).
- Tarification (ACT-01) : l'utilisateur choisit variables et algorithme
  (GLM Poisson, Gamma, Tweedie, gradient boosting), entraîne, compare
  (déviance, courbe de Lorenz, Gini), enregistre ; prime pure = fréquence × coût
  moyen, prime commerciale avec chargements ; calculateur pour un profil d'assuré
  avec explication XAI.
- Marges (ACT-02) : marge et ratio sinistres / primes par produit et segment,
  simulation « et si » (tarif, franchise).
- Sinistralité (ACT-03) : probabilité de sinistre selon les paramètres du contrat,
  courbe de calibration, explication XAI.
- Provisionnement (ACT-04) : triangle, Chain-Ladder, Mack, Bornhuetter-Ferguson,
  IBNR, provision totale ; approche ML optionnelle comparée.
- Gestion des risques (ACT-00) : simulation Monte Carlo de la charge totale
  de sinistres et probabilité de ruine.
- Toutes les formules dans docs/formules.md avec tests à la main.

Termine par le rituel de fin de phase.
```

---

## Phase 10 — Administration et supervision

**Identifiants :** ADM-01 à ADM-12, NFR-05

```
Phase 10 — Administration. Présente ton plan en quelques lignes, puis exécute
sans attendre mon accord (CLAUDE.md §14).

Complète la console d'administration pour que chaque élément ADM-01 à ADM-12
ait son écran (liste, recherche, création, modification, archivage) :
- ADM-08 résultats des simulations, ADM-09 utilisateurs et leurs performances,
  ADM-11 statistiques globales (utilisateurs actifs, ordres, concours, usage
  des modules, en dashboard conforme à docs/02 §6),
  ADM-12 supervision (état des services, erreurs, latences ; Prometheus + Grafana
  avec un tableau de bord prêt à l'emploi).
- Vérifie que chaque action d'administration est auditée.

Termine par le rituel de fin de phase.
```

---

## Phase 11 — Fonctionnalités originales

**Identifiants :** EXT-01 à EXT-06, EXT-09, EXT-10, EXT-12, EXT-13 (complétée en Phase 12), EXT-14 à EXT-16 (ajoutées le 31/10/2026)

```
Phase 11 — Fonctionnalités originales. Vérifie d'abord dans la matrice que toutes
les exigences des sections 0 à 11 de docs/01 sont ✅. Sinon, liste ce qui manque
et arrête-toi.

Ensuite, présente en quelques lignes un plan pour EXT-01 à EXT-06, EXT-09, EXT-10,
EXT-12 à EXT-16 avec
l'effort estimé de chacune et l'ordre recommandé, puis exécute dans cet ordre
sans attendre mon accord (CLAUDE.md §14).
```

---

## Phase 12 — Qualité finale et soutenance

**Identifiants :** tous ; en particulier CTX-01 à CTX-06, NFR-02, NFR-06, NFR-08

```
Phase 12 — Qualité finale.

1. Audit de conformité : reprends le PDF original phrase par phrase et montre,
   pour chacune, l'écran, l'endpoint et le test qui la réalisent. Corrige tout écart.
2. Revue de sécurité selon l'OWASP Top 10, avec corrections.
3. Audit d'accessibilité (axe) sur tous les écrans, avec corrections.
4. Revue design de chaque écran selon docs/02 §6 et §10, avec corrections.
5. Tests de bout en bout Playwright des parcours critiques, tous verts.
6. `task seed` : données de démonstration réalistes racontant une histoire
   (un débutant qui progresse, un concours en cours, une banque fragile dans
   un scénario de hausse des taux, un produit d'assurance déficitaire).
7. Documentation finale : README, guide utilisateur avec captures d'écran,
   docs/architecture.md à jour.
8. docs/soutenance.md : scénario de démonstration de 15 minutes, 20 questions
   probables des professeurs avec leurs réponses, plan des slides.
9. Matrice de traçabilité : 100 % ✅.
```

---

## Prompts utiles à tout moment

**Audit de conformité**
```
Compare l'état actuel du code avec docs/01-cahier-des-charges.md, identifiant par
identifiant. Donne-moi un tableau : identifiant · statut réel · preuve · ce qui manque.
Ne modifie rien.
```

**Corriger un bug**
```
Bug : <décris ce que tu vois et comment le reproduire>.
Trouve la cause, écris d'abord un test qui reproduit le bug, corrige, vérifie que
tous les tests passent, puis explique-moi la cause en 3 phrases.
```

**Revue d'un écran**
```
Fais la revue de l'écran <nom> selon docs/02-design-et-ux.md (§4, §6, §8, §9, §10).
Liste les écarts par gravité, puis corrige-les.
```

**Comprendre un module (pour la soutenance)**
```
Explique-moi le module <nom> comme à un camarade de classe : à quoi il sert,
comment les données circulent, les fichiers les plus importants, les formules
utilisées, et 5 questions qu'un professeur pourrait poser avec leurs réponses.
```
