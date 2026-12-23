# AGENTS.md — Contexte de travail Floorlight

> Fichier de reprise pour les futures sessions. **`CLAUDE.md` reste la constitution du projet et prime sur ce fichier.** Ce document résume l'état vérifié le 15/12/2026 et la feuille de route ; il ne remplace ni `docs/journal-de-bord.md` ni `docs/matrice-tracabilite.md`.
>
> Reprise du 17/12/2026 : utiliser Codex depuis l'interface ChatGPT. Lire l'état actuel dans `AI_HANDOFF.md` et le journal avant d'appliquer la feuille de route historique ci-dessous.

## 1. Projet

- **Floorlight** : simulateur de salle de marché pédagogique et professionnel (projet intégré ESPRIT, option Fintech, 2026-2027).
- **Périmètre** : trading virtuel multi-actifs (actions, obligations, matières premières, devises), portefeuilles et risque, stratégies et backtesting, Académie et Arène, IA des marchés expliquée (XAI), stress testing bancaire conventionnel et islamique, actuariat, administration, sécurité et audit.
- **Langues** : interface, documentation, commentaires utiles et commits en français ; code (classes, variables, tables, endpoints) en anglais simple.
- **Données** : aucune valeur de marché inventée. Toujours indiquer la nature (officielle, cotation différée, calculée, simulée), la source et la date. Argent en `BigDecimal` / `Decimal` ; calculs statistiques en `float64`.

## 2. Documents à lire au début d'une session

1. `CLAUDE.md` — règles d'or, stack, architecture, conventions, définition de « terminé ».
2. `AI_HANDOFF.md` — reprise immédiate : état réel, règles, commandes IA et prochaine action.
3. `AI_SETUP.md` — configuration OpenCode/Ollama, modèles gratuits, limites et dépannage.
4. `docs/journal-de-bord.md` — entrée la plus récente en haut (fichier très volumineux : ne pas le charger en entier dans un modèle local).
5. `docs/matrice-tracabilite.md` — statut de chaque exigence.
6. `docs/demandes/` — dernière mission en cours (`2026-11-29-ext243.md` actuellement).
7. `docs/decisions/ADR-110-command-center-et-pages-a-8.md` — décisions de la mission en cours.
8. `README.md` — démarrage, commandes, dépannage.

Autres références utiles : `PROMPTS.md` (phases), `docs/01-cahier-des-charges.md` (exigences), `docs/02-design-et-ux.md` (design), `docs/architecture.md`, `docs/modele-de-donnees.md`, `docs/formules.md` (428 fiches/formules), `docs/audit-conformite.md`, `docs/soutenance/`.

## 3. Architecture et organisation

```
apps/web/                 React 19 + TypeScript strict + Vite + Tailwind 4 + orval
services/gateway/         Spring Cloud Gateway (point d'entrée unique, JWT, rate limit, CORS)
services/core-api/        Java 21, Spring Boot 4.1, Spring Modulith (identité, trading, portefeuille, risque, formation, concours, admin, audit, WebSocket)
services/market-engine/   Python 3.14, FastAPI + workers (prix, historique, indicateurs, fondamentaux, exécution, backtests, actualités, données officielles)
services/ai-service/      Python, FastAPI + worker ai-jobs (prédiction, recommandations, anomalies, sentiment, agent RL, XAI)
services/risk-lab/        Python, FastAPI + worker risk-jobs (stress testing bancaire, actuariat, XAI)
libs/                     execution-model, observability, auth, jobs, datasets, audit
infra/                    PostgreSQL, Redis, Prometheus, Grafana, scripts, CI
docs/                     cahier des charges, ADR, architecture, matrice, journal, rapports, soutenance
```

- **Frontend** : parle uniquement au gateway ; client TypeScript généré depuis `apps/web/openapi/*.json` (`task api:export` puis `task api:generate`).
- **Données** : un schéma PostgreSQL par service (`core`, `market`, `ai`, `risklab`) ; Redis pour ticks, cache, `jobs.events` et rate limiting ; MLflow pour les modèles.
- **Jobs longs** : table `jobs` + worker dédié (`FOR UPDATE SKIP LOCKED`), progression sur Redis relayée en WebSocket ; pas de Celery.
- **Couches Java** : `api → application → domain`, `infrastructure → domain`, vérifiées par Spring Modulith et ArchUnit.
- **Couches Python** : `api → services → domain`, `ml/` pour l'entraînement, `workers/` pour les jobs.

## 4. Commandes utiles

| Commande | Effet |
|---|---|
| `task up` / `task down` | démarrer / arrêter la plateforme Docker |
| `task ps` · `task logs -- core-api` | état des conteneurs · logs d'un service |
| `task dev:web` | interface Vite sur http://localhost:5174 |
| `task seed` | comptes et histoire de démonstration |
| `task lint` · `task format` · `task typecheck` | qualité |
| `task test` | tests unitaires et d'intégration |
| `task test:e2e` · `task test:e2e:stack` | Playwright interface seule · parcours réels sur la plateforme |
| `task check` | lint + format + types + tests + build (éviter le build complet en journée) |
| `task api:export` · `task api:generate` | contrats OpenAPI puis client TypeScript |
| `task audit:site` · `task demo:check` | audit complet des pages · contrôle avant soutenance |
| `task db:backup` · `task db:backups` · `task db:restore NAME=...` | sauvegardes et restauration |
| `task lighthouse:session -- /dashboard` | mesure Lighthouse d'une page connectée |

Adresses : interface `https://localhost:5443`, gateway `http://localhost:8080/api/v1/health`, Grafana `http://localhost:3000`, Prometheus `http://localhost:9090`, MLflow `http://localhost:5050`, Mailpit `http://localhost:8025`.

## 5. État vérifié le 15/12/2026

- **Git** : branche `integration/ext243-reprise`, dernier commit de code `50b62429` (45 commits d'avance sur `main`), `main` à `fc6d4cd3` (PR #121). La branche n'est ni fusionnée dans `main` ni poussée d'après les références locales. Les mises à jour documentaires du 15/12 (rapport, audit, journal, matrice, ADR-110 E1, ce fichier) sont locales à l'arbre de travail.
- **Derniers commits sur `main`** : PR #120 (avertissements Java à 0, partie P) et PR #121 (système visuel Command Center, partie A). Les parties B, C et D sont fusionnées dans `integration/ext243-reprise` ; la mission EXT-243 n'est pas terminée.
- **Docker** : 20 services démarrés et sains au dernier contrôle (ai-jobs, ai-service, backup, core-api, gateway, grafana, mailpit, market-engine, market-feed, market-jobs, mlflow, news-feed, official-data, oidc-fake, postgres, prometheus, redis, risk-jobs, risk-lab, web). Les images en service sont antérieures à l'intégration : ne pas les utiliser comme preuve finale et ne pas traiter la pile locale comme définitive.
- **Outils** : Node `v26.15.0`, OpenJDK `21.0.13.1`, uv `0.13.13`, Task `3.55.0`, mkcert présent. OpenCode `1.19.6` (schéma V1) avec Ollama local `qwen3.5:4b` (contexte 32 768, environ 4,1 à 4,6 Go chargé) et modèles cloud gratuits en secours manuel ; Antigravity App `2.41.1` ne supporte pas Ollama. Détail dans `AI_SETUP.md`.
- **Configuration locale** : `.env` présent (ignoré par git) avec les clés générées en plus de `.env.example` (chaîne d'audit, JWT, chiffrement, token interne, OIDC). Certificat `infra/certs/localhost.crt` et `.key` présents. Ne jamais afficher les secrets.
- **Machine** : environ 324 Go libres sur `/` au contrôle du 15/12. Une seule opération lourde à la fois. Depuis la décision du 17/12, le lancement ne dépend plus d'un seuil de charge.
- **Sauvegardes** : `backups/20261215T111703Z-before-import` et `backups/20261215T122003Z-before-reprise-ext243` présentes, ignorées par git.
- **Vérifications locales de la branche** : Playwright d'interface 475 réussis, 181 sautés ; Vitest web 2 032 tests ; typecheck, lint et format web verts ; `core-api` 1 215 tests Surefire (0 échec) et `spotless:check` ; `libs/jobs` 20 tests, Ruff et mypy ; `market-engine` 1 526 tests, couverture du domaine 98,34 %, Ruff et mypy. **Ce n'est pas la preuve finale sur la pile reconstruite.**
- **Documentation mise à jour le 15/12** : entrée EXT-243 du journal, ligne EXT-243 et décompte de la matrice, `docs/rapport/rapport-ext243.md`, `docs/audit/ext243/jury.md`, ADR-110 E1. `task test:e2e:stack`, Lighthouse, `public-pixels`, `task audit:site`, Dali, la mesure finale de densité et `task demo:check` « prêt » restent à produire sur la pile finale. Sur la pile locale (images antérieures), `task seed` relancé le 15/12 a recréé les exemples manquants et `task demo:check` est **prêt** ; à reconfirmer sur la pile finale.

## 6. Fonctionnalités et couverture

La matrice compte **373 exigences ✅, 6 🟨, 2 🟡, 3 ⏸, 0 ⬜ et 1 ➖** (EXT-243 comprise, statut 🟨).

- **Socle et sécurité** : auth e-mail, JWT + refresh rotatif, 2FA, RBAC fin, chiffrement AES-GCM, audit chaîné par hash, sauvegardes/restauration, OIDC social, notifications.
- **Marchés** : 3 modes (Simulé, Rejeu, Réel différé), catalogue élargi, 500+ instruments, bougies, indicateurs, fondamentaux, actualités, macro, courbes officielles, provenance des prix.
- **Trading / portefeuille / risque** : ordres marché/limite/stop/stop-limite, exécution unique Python, portefeuilles multiples, protections, performance, VaR/CVaR/Sharpe/etc., feu de risque pré/post-trade.
- **Stratégies** : backtesting sans biais, constructeur sans code, comparaison, métriques avancées, jobs asynchrones.
- **Académie et Arène** : parcours, leçons, quiz, exercices, stratégies avancées, scénarios jouables, concours, défis, badges, suivi des apprenants, contenus formateur.
- **IA marchés** : prédictions avec XAI, recommandations, anomalies/régimes, score d'actifs, sentiment, agent RL, MLflow.
- **Risk Lab** : stress testing banques conventionnelles/islamiques, scénarios, modèles, XAI, actifs et produits d'assurance, tarification, marges, sinistralité, provisionnement, ruine.
- **Administration et supervision** : utilisateurs/rôles, données de marché, contenus, modèles IA, paramètres, résultats, statistiques, supervision Prometheus/Grafana, journal d'audit.
- **Fonctionnalités originales et qualité** : Dali (assistant), command center en cours, visites, imports/exports, densité, accessibilité, design system, parité responsive.

## 7. Travail en cours et dette technique

### Mission EXT-243 en cours (demande du 29/11/2026, ADR-110)

- **Fait et fusionné sur `main`** : partie P (avertissements Java 487 → 0, contrôle Maven) et partie A (jetons Command Center, images d'en-tête retirées des pages de travail, champs de date `jj/mm/aaaa`).
- **Fait localement sur `integration/ext243-reprise`** : partie B (Financial Command Center : route agrégée, Pouls des marchés, Position, Radar, Prochaine étape, Espace d'intelligence, 4 rôles), partie C (pages salle/labs/admin à 8/10), partie D (worker `libs/jobs` résilient aux pannes base, test de densité administrateur après lectures lentes, fermeture des sessions e2e), corrections d'intégration (densité administrateur, copie Salle des jeux à 120 mots). Détail dans ADR-110 B1 à B8, C1 à C3, D1 à D3 et E1.
- **Reste** : revoir et fusionner la branche d'intégration ; reconstruire/mettre en ligne la pile finale ; lancer la série réelle complète (`task test:e2e:stack`), la garde de provenance, la densité aux quatre tailles, Lighthouse (17 pages, accueil, Modèles IA), `public-pixels`, `task audit:site`, Dali et `task demo:check` ; reconfirmer `task demo:check` « prêt » sur la pile finale (déjà prêt sur la pile locale après `task seed`) ; produire la grille finale du jury (3 pages à 8 sur les quatre critères et 3 pages à un point dans ADR-110 C3, grille page par page non archivée) et la capture 1 920 × 1 080 ; mettre à jour le scénario et la liste de contrôle avant de passer EXT-243 à ✅.

### Exigences partielles / reportées

- **EXT-89** 🟨 : tableau de bord professionnel — reste Lighthouse du tableau de bord non mesuré (sera couvert par EXT-243).
- **EXT-120** 🟨 : Dali — manque un vrai « avant » sans quota (pile isolée) ; l'enregistrement des réponses est en place.
- **EXT-140** 🟨 : crédit et liquidité faits ; scénario climatique NGFS reporté (licence).
- **EXT-153** 🟨 : salle des jeux — séances longues et décisions faites ; événements encore ceux des phases.
- **EXT-156** 🟨 : Arène — garde-fous, brouillon, annonces faits ; détection statistique de triche reste à faire.
- **NFR-11, NFR-12, NFR-13** ⏸ : Phase 2B (Supabase, déploiement HTTPS/CI, SEO) en attente, coût 0 €, à lancer à la demande avant la soutenance au plus tard.

### Points ouverts ou risques connus

- **CI GitHub Actions** : minutes épuisées ; vérification locale complète à la place (ADR-032). Relancer la CI sur `main` et les PR fusionnées dès retour des minutes.
- **Mot de passe Redis** : affiché une fois dans une sortie le 26/11 ; à changer dans `.env` avant la soutenance.
- **`text-density-app.spec.ts`** : corrigé localement en partie D — les lectures simulées du tableau de bord administrateur sont retardées de 1,5 s et la mesure a lieu après leur arrivée ; le correctif d'intégration ouvre « Supervision et usage » avant de capturer les réponses. À confirmer sur la pile finale.
- **Worker de calculs longs** : corrigé localement en partie D — réessaie de 1 à 30 s si la base est indisponible, ne bat qu'après un tour réussi et nomme `FAILED` un job coupé au retour de la base. À confirmer sur la pile finale.
- **Données de démonstration** : `task seed` relancé le 15/12 sur la pile locale a recréé les exemples manquants (`Trader (démo)` analyse de l'agent, `Formateur (démo)` partie de scénario) et `task demo:check` est **prêt** ; à reconfirmer sur la pile finale reconstruite (relancer le seed idempotent si besoin).
- **Performance** : Lighthouse < 95 sur Marchés (92), Stratégies (93), Agent IA (93), accueil (90) ; Modèles IA à 73 avant EXT-243 ; courbe de performance portefeuille 1,8 s p95 sous 30 sessions ; tableau de bord trader 13 requêtes sur téléphone (cible 10, budget 15).
- **UI/UX** : pages restantes de EXT-242 §6 (densité, hauteur > 2 écrans, projecteur 1 280 × 720) traitées par EXT-243 partie C.
- **Risques machine** : surveiller l’espace disque avant les builds et conserver le disque virtuel Docker. L’alimentation et la charge initiale ne conditionnent pas le lancement.
- **Sécurité** : ne jamais afficher `.env`, les clés ou les mots de passe ; sauvegardes hors dépôt et clés à conserver séparément.

## 8. Feuille de route recommandée

### Étape immédiate — Terminer EXT-243

1. Revoir la branche `integration/ext243-reprise` (HEAD de code `50b62429`) et la fusionner selon la procédure du projet, sans écraser les mises à jour documentaires locales.
2. Reconstruire et mettre en ligne la pile finale ; relancer `task seed` si nécessaire et confirmer `task demo:check` « prêt » (déjà prêt sur la pile locale le 15/12 après le seed).
3. Sur la pile finale, lancer la série réelle complète d'un seul tenant (`task test:e2e:stack`) avec résultat brut, garde de provenance 0, `density.spec.ts` aux quatre tailles, Lighthouse (17 pages, accueil, Modèles IA), `public-pixels.spec.ts`, `task audit:site` et Dali avec ses marges.
4. Finaliser la partie E : dernière notation du jury et grille page par page, capture 1 920 × 1 080, ADR-110 E1, rapport, journal, matrice, plan/captures, scénario et checklist de soutenance ; ensuite seulement passer EXT-243 à ✅.
5. Mettre à jour `AGENTS.md` et le journal après clôture.

### Avant la soutenance

1. Regénérer/vérifier les contrats OpenAPI et le client TypeScript si l'API agrégée a changé.
2. Changer `REDIS_PASSWORD` dans `.env`, recréer les conteneurs, vérifier `task demo:check`.
3. Vider les sessions des comptes de démonstration, redémarrer le Mac la veille pour libérer l'échange, garder le chargeur branché.
4. Relancer Lighthouse sur les 17 pages + accueil + Modèles IA, vérifier `public-pixels.spec.ts`, `task audit:site`, `task demo:check`.
5. Mettre à jour captures et documents de soutenance ; préparer vidéo et présentation de secours.
6. Dès retour des minutes CI : relancer la CI sur `main` et les PR fusionnées, corriger tout rouge, puis mettre à jour la règle ADR-032.

### Après la soutenance / en attente

- Traiter les exigences partielles restantes (EXT-120, EXT-140 NGFS, EXT-153 événements, EXT-156 anti-triche).
- Lancer la Phase 2B (NFR-11 à NFR-13) uniquement à la demande explicite de l'utilisateur : Supabase préprod/prod, déploiement HTTPS continu, SEO.
- Réduire la dette de tests intermittents et de performance identifiée dans les rapports EXT-241/EXT-242.
- Mettre à jour la documentation de reprise (journal, matrice, planning, `AGENTS.md`) à chaque fin d'étape.

## 9. Garde-fous à respecter

- Ne pas modifier `docs/01-cahier-des-charges.md` sans demande explicite ; ne pas supprimer de fichiers ni de données sans accord.
- Ne jamais commiter `.env`, les secrets, ni pousser sans demande explicite.
- Ne pas lancer de build complet `task check` en journée ; préférer `lint`, `typecheck`, `test`, `test:e2e`, puis constructions ciblées.
- Ne pas utiliser `docker system prune`, `docker volume prune` ni `docker image prune -a` ; seulement `docker builder prune` si nécessaire. Ne jamais réduire le disque virtuel de Docker Desktop.
- Une seule opération lourde à la fois, sur batterie comme sur secteur. Adapter le parallélisme en cas de saturation mémoire constatée.
- Aucun raccourci : ne pas affaiblir un test, un linter ou un contrôle CI. Chaque correction de bug commence par un test qui échoue avant.
- Chaque exigence touchée doit être reliée à une preuve (test, commande, capture) et répercutée dans la matrice et le journal.
- Signaler toute erreur trouvée dans le code existant avant de la corriger, avec un test de reproduction.
- Ne jamais coller de secret (`.env`, clé, jeton, mot de passe) dans un prompt, surtout cloud ; ne pas charger tout le journal dans le contexte d'un modèle local.

## 10. Outils IA et reprise entre agents

- **OpenCode 1.19.6 = schéma V1** : configuration globale dans `~/.config/opencode/opencode.jsonc` (`provider` au singulier, `npm: "@ai-sdk/openai-compatible"`). Ne pas recopier la configuration V2 des pages `opencode.ai/docs`.
- **Modèle par défaut** : `ollama/qwen3.5:4b` (local, contexte 32 768, sortie 8192, compaction activée, sortie d'outil limitée à 500 lignes / 20 000 octets). Lancer `opencode` ou `opencode -m ollama/qwen3.5:4b` ; Ollama doit tourner (`open -a Ollama`).
- **Secours cloud gratuit** : `opencode -m opencode/deepseek-v4.1-flash-free` (ou un autre modèle `opencode/*-free` listé par `opencode models opencode | grep free`). **Aucun fallback automatique** entre fournisseurs en 1.19.6 : la bascule est manuelle via `-m` ou `/models`.
- **Limites du local** : 16 Go de RAM, environ 1,5 à 3 minutes par petite tâche, 4,1 à 4,6 Go une fois chargé. Une seule opération lourde à la fois ; ne pas lancer de série E2E lourde pendant qu'un modèle local est chargé. Donner une action par prompt et vérifier le résultat sur disque (le modèle peut annoncer une action sans l'exécuter).
- **Antigravity App 2.41.1** : ne supporte pas Ollama dans l'interface ; seul le SDK séparé expose `LocalOpenAIAgentConfig`, sans rendre l'application compatible.
- **Reprise** : lire `AI_HANDOFF.md` en premier ; pour la configuration complète, les commandes de lancement et le dépannage, voir `AI_SETUP.md`.

## 11. Style de communication

- Répondre en français simple, concis, direct.
- Annoncer les actions de terminal non triviales et leur raison.
- À la fin d'une étape : résumé court (ce qui est fait, vérifications, ce qui reste, risques).
- Expliquer les choix techniques simplement, de façon défendable devant un jury.
