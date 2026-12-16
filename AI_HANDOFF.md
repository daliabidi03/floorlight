# AI_HANDOFF.md — Reprise immédiate Floorlight

> But : donner en deux minutes l'état réel du dépôt et l'action suivante, quel que soit l'agent (OpenCode, Antigravity, autre).
> À lire avec `CLAUDE.md` (constitution, prioritaire), `AGENTS.md` (contexte détaillé) et l'entrée la plus récente de `docs/journal-de-bord.md`.
> Ne pas charger `docs/journal-de-bord.md` en entier dans un modèle local : il fait environ 770 Ko ; n'en lire que les 80 premières lignes.
>
> Dernière mise à jour : 15/12/2026, Documentation locale **non commitée**.

## Où on en est

- **Dépôt** : `/Users/abidimedali/Projects/floorlight`.
- **Branche active** : `integration/ext243-reprise`.
- **HEAD** : `50b62429` (`fix(salle): la Salle des jeux revient sous 120 mots au premier écran [EXT-243]`).
- **`main`** : `fc6d4cd3` (PR #120 et #121 fusionnées). La branche d'intégration est locale, non poussée, 45 commits d'avance sur `main`.
- **PR ouvertes** : #122 (`feat/ext243-command-center`) et #123 (`fix/ext243-pages-salle`). Leur CI est limitée par l'épuisement des minutes GitHub Actions (ADR-032).
- **EXT-243** :
  - parties P et A sur `main` ;
  - parties B, C, D et corrections fusionnées localement dans la branche ;
  - documentation locale produite : `docs/rapport/rapport-ext243.md`, `docs/audit/ext243/jury.md`, ADR-110 E1, journal, matrice, `AGENTS.md`.
- **État de l'arbre de travail** : modifications non commitées sur `docs/decisions/ADR-110-command-center-et-pages-a-8.md`, `docs/journal-de-bord.md`, `docs/matrice-tracabilite.md` ; fichiers non suivis `AGENTS.md`, `AI_HANDOFF.md`, `AI_SETUP.md`, `docs/audit/ext243/` et `docs/rapport/rapport-ext243.md`.
- **Pile Docker locale** : 20 services sains, mais images antérieures à l'intégration. Elle reste intacte et **ne constitue pas la preuve finale**.
- **Vérifications locales déjà faites sur la branche** : Playwright d'interface 475 réussis / 181 sautés ; Vitest web 2 032 tests ; typecheck, lint et format web ; `core-api` 1 215 tests et `spotless:check` ; `libs/jobs` 20 tests, Ruff et mypy ; `market-engine` 1 526 tests, couverture domaine 98,34 %, Ruff et mypy.
- **Démonstration locale** : `task seed` relancé le 15/12 sur la pile locale a recréé les exemples manquants (analyse de l'agent du Trader, partie de scénario du Formateur) ; `task demo:check` est **prêt** sur cette pile (20 services, charge 3,4). À reconfirmer sur la pile finale reconstruite.
- **Écarts connus** :
  - `task test:e2e:stack`, la garde de provenance, Lighthouse, `public-pixels`, `task audit:site`, Dali et la densité finale n'ont pas été rejoués sur la pile reconstruite ;
  - le seuil du jury (« 8 sur chaque critère, sur chaque page ») n'est pas démontré par les artefacts locaux ; ADR-110 C3 ne consigne que 3 pages à 8 et 3 pages à un point du seuil ;
  - EXT-243 reste donc 🟨 dans la matrice.

## Reprendre le travail

1. Lire `CLAUDE.md`, `AGENTS.md`, `docs/rapport/rapport-ext243.md`, `docs/audit/ext243/jury.md` et ADR-110 E1 (sections B, C, D et E).
2. Vérifier l'état : `git status --short`, `git log -1 --oneline`, `git diff --stat`.
3. Revue du diff complet, puis commit des mises à jour documentaires et de la branche selon la procédure du projet. **Ne pas pousser sans demande explicite.**
4. Reconstruire et mettre en ligne la pile finale sur le commit retenu, puis lancer la série réelle complète d'un seul tenant (`task test:e2e:stack`) et les contrôles listés dans `AGENTS.md` §8.
5. Reconfirmer `task demo:check` « prêt » sur la pile finale (déjà prêt sur la pile locale le 15/12 après `task seed` ; relancer le seed idempotent si besoin).
6. Produire la grille finale du jury, la capture 1 920 × 1 080 et les documents de soutenance ; passer EXT-243 à ✅ seulement après ces preuves.

## Règles à ne pas oublier

- Répondre en français simple, concis et direct ; ne pas inventer de preuve.
- Ne pas committer de secrets, ne pas afficher `.env`, les clés ou les mots de passe.
- Ne pas supprimer de fichiers, volumes, sauvegardes ou données ; ne pas utiliser `docker system/volume/image prune -a` ; ne jamais réduire le disque Docker.
- Ne pas affaiblir un test, un linter ou un contrôle pour obtenir du vert.
- Une seule opération lourde à la fois ; pas de série lourde sur batterie ou machine chargée ; pas de `task check` complet en journée.
- Ne pas modifier `docs/01-cahier-des-charges.md` sans demande explicite.
- `CLAUDE.md` prime sur `AGENTS.md` et sur ce fichier.

## Outils IA et commandes

- **Modèle local par défaut** : `ollama/qwen3.5:4b` (Ollama, contexte 32 768). Lancer `opencode` dans le dépôt, ou `opencode -m ollama/qwen3.5:4b`. L'application Ollama doit tourner.
- **Modèles cloud gratuits** : ex. `opencode -m opencode/deepseek-v4.1-flash-free`. Le changement est manuel (`-m` ou `/models`) : OpenCode 1.19.6 n'offre pas de fallback automatique entre fournisseurs.
- **Limites du local** : environ 1,5 à 3 minutes par petite tâche, 4,1 à 4,6 Go de RAM une fois chargé. Donner une seule action par prompt et vérifier avec `git status`/`git diff` ; pour une tâche longue ou ambiguë, utiliser un modèle cloud gratuit.
- **Antigravity App 2.41.1** : ne supporte pas Ollama. Ne pas forcer d'URL personnalisée dans l'application ; voir `AI_SETUP.md` pour le détail et la voie SDK.
- Configuration et dépannage complets : `AI_SETUP.md`.

## Fichiers à connaître

- `CLAUDE.md` — constitution Floorlight, prioritaire.
- `AGENTS.md` — contexte détaillé pour agents, état vérifié et feuille de route.
- `AI_HANDOFF.md` — ce fichier, reprise immédiate.
- `AI_SETUP.md` — configuration OpenCode, Ollama, modèles gratuits et Antigravity.
- `docs/rapport/rapport-ext243.md` · `docs/audit/ext243/jury.md` · `docs/decisions/ADR-110-command-center-et-pages-a-8.md` — état et limites d'EXT-243.
- `docs/demandes/2026-11-29-ext243.md` — demande de la mission en cours.
- `docs/journal-de-bord.md` — journal très volumineux ; lire uniquement les premières lignes.
- `docs/matrice-tracabilite.md` — statut des exigences (EXT-243 🟨).
- `backups/20261215T111703Z-before-import` et `backups/20261215T122003Z-before-reprise-ext243` — sauvegardes disponibles, ne pas supprimer.
