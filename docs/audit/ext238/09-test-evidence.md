# 09 — Preuves : tests exécutés, mesures, limites

Audit EXT-238 · branche `audit/ext238` partie de `main` `732163e6` (24/11/2026) · toutes les heures en heure de Paris (UTC+1) sauf mention « UTC ».

## 1. Point de départ vérifié

- EXT-236, EXT-237 et EXT-236-R2 terminés : PR #85 à #94 fusionnées (journal : entrées du 23 et du 24/11) ; dernière fusion `732163e6` (PR #94). `main` local = `origin/main` = `732163e626962e09032185ece9c8f79d2b16d301`, arbre propre, 24/11 08:35.
- Images Docker en service au début de l'audit (identifiant court de l'image du conteneur) :

| Conteneur | Image | Identifiant |
|---|---|---|
| web | floorlight-web (= `en-ligne-ext236r2t`) | `0a0d1cd8d57d` |
| core-api | floorlight-core-api (= `en-ligne-ext236r2e`) | `c6c96f7dc9b5` |
| gateway | floorlight-gateway | `9b81ae86b211` |
| market-engine / market-jobs / market-feed | floorlight-market-engine / -jobs / -feed | `da41f44b708f` / `11f91c54c570` / `bb32c1deca7e` |
| ai-service / ai-jobs | floorlight-ai-service / -jobs | `39cad0eb4e97` / `a01f3c051e30` |
| risk-lab / risk-jobs | floorlight-risk-lab / -jobs | `a169b37aeb02` / `92b93e1d81a2` |
| news-feed / official-data | floorlight-news-feed / -official-data | `90eeb06e3b1d` / `5850ba147b9d` |
| backup / oidc-fake | floorlight-backup / -oidc-fake | `5d18560a8691` / `a54d990ada8d` |
| postgres / redis | postgres:18.6-alpine / redis:8.10.3-alpine | `10a5c69a8303` / `21090af93f83` |
| mlflow / prometheus / grafana / mailpit | v3.17.2 / v3.13.5 / 13.2.4 / v1.32.0 | `2cc40b320899` / `aafa9d694e6a` / `dbbc38ea2110` / `0790692be935` |

- Machine : Mac 24 Go, swap 10,9 Go utilisés sur 11,3 Go, 16,5 Go libres sur le disque, charge 4,8 au départ. Aucune construction d'image n'a été faite (aucune mesure ne l'exigeait) ; aucun `prune`, aucun volume touché.

## 2. Tests existants exécutés (sans rien affaiblir)

Chaîne lancée à 08:35 sur `732163e6`, la plateforme en service (règle du 12/11 : pas d'étape `build`) :

| Étape | Commande | Résultat | Durée |
|---|---|---|---|
| Lint et formatage | `task lint` (web, Python, Java) | **vert** | 08:35 → 08:37 |
| Types | `task typecheck` (TypeScript strict + mypy strict de 10 projets) | **ROUGE** (code 201) : `services/risk-lab/tests/test_boe_results.py:23: error: Non-overlapping equality check … [comparison-overlap]` ; tous les autres projets verts ; client TypeScript régénéré sans aucun changement | 08:37 → 08:38 |
| Infrastructure | `task test:ci` | **vert**, 54 tests | 08:38 |
| Interface (Vitest) | `task test:web` | **vert**, 344 fichiers, 1 866 tests | 08:38 → 08:41 |
| Python | `task test:python` | **vert** : market-engine 1 471, ai-service 268, risk-lab 491, bibliothèques 150 (22 + 46 + 23 + 33 + 17 + 3 + 6) | 08:41 → 08:49 |
| Java | `task test:java` (`mvnw verify`, JaCoCo) | **vert** : core-api 1 134 tests, gateway 95, 0 échec | 08:49 → 08:53 |
| Parcours d'interface | `task test:e2e` | **vert**, 464 réussis, 167 sautés (réservés à la plateforme réelle) | 08:53 → 08:58 |

Rapports de l'évaluation de Dali (`services/core-api/target/dali-evaluation*.md`, produits par `task test:java`) : principal 101 questions, 97,0 % ; contrôle 30, 96,7 % ; inédit 15, 100 % ; inédit-2 30, 80,0 % ; inédit-3 20, 80,0 % ; rôles 12, 100 %.

## 3. Sondes de l'API réelle (lecture seule, sauf refus attendus)

Scripts dans le dossier temporaire de la session (`probe.py`, `probe2.py`, `probe3.py`, `fetch.py`), recopiés en annexe § 6. Le mot de passe des comptes de démonstration est lu dans `.env` et jamais affiché ; les jetons restent en mémoire.

| Sonde | Heure | Requêtes | Résultat |
|---|---|---|---|
| Matrice GET (250 routes × visiteur + 4 rôles) | 08:52 → 08:56 | 1 250 | 0 × 429, 0 × 5xx, tous les écarts expliqués (`06` § 2.2) |
| Refus avec paramètres valides, IDOR, jetons falsifiés, exposition, en-têtes, CORS | 09:01 | 69 + 3 | 1 écart (export vide en 200), sans fuite |
| Écritures interdites | 09:02 | 424 | 0 × 2xx ; 78 × 400 avant 403 |
| Portefeuille, positions, répartition, performance, transactions, risque, exécutions du trader | 08:58 → 09:01 | 12 | `03` § 3 |
| Bougies de 8 instruments, cotations, fiches, fondamentaux, actualités, macro, calendrier, prédiction, signaux, sentiment, carnet | 09:05 → 09:12 | 30 | `03` § 2 |

Lectures SQL en lecture seule (`SELECT`) sur la base en service : permissions par rôle, comptes par rôle (sans adresse e-mail), données des comptes de démonstration, journal d'audit (changements de mode du 08/11), exécutions et leur source, ordres en attente et protections, glossaire.

## 4. Répétition des tests signalés instables

Charge sur 1 minute attendue sous 6 avant de commencer (09:00). `GlobalSearch.test.tsx` : 20 passages isolés, 20 verts (4 s chacun) ; `LoginPage.test.tsx` : 20 passages, 20 verts (3 s) ; suite complète deux fois : 1 866/1 866 (173 s, charge 10,8 puis 9,0 en fin). Avec la chaîne du § 2 : 3 suites complètes vertes. **Instabilité non reproduite sur machine calme.**

## 5. Décisions prudentes prises sans pouvoir demander

1. **Aucun sous-agent.** La mission demandait trois auditeurs indépendants. Cette session avait déjà lancé ses trois sous-agents pendant EXT-236-R2 ; la règle d'or 8 et la consigne du 05/11/2026 (« 3 au maximum par session, sans exception », même après un résumé de contexte) l'interdisent. L'audit a donc été fait seul, avec des méthodes qui limitent l'indulgence : recalculs par des scripts indépendants du code (`03`), sondes directes de l'API plutôt que de l'interface (`06`), mesures automatiques des captures (débordement, textes sous 12 px, console, requêtes) avant toute note de design (`05`). Les trois briefs d'auditeurs sont prêts au § 7 pour une nouvelle session.
2. **Journal de bord et matrice non mis à jour** : la mission limite les écritures à `docs/audit/ext238/` (§ 0.3), ce qui prime sur la règle d'or 9 pour cette mission.
3. **Un fichier de test temporaire** (`apps/web/src/zz-audit-dump.test.ts`) a servi à lire la carte des écrans (`navigation.ts`) par Vitest, puis a été supprimé dans la même commande ; `git status` propre ensuite. Aucun autre fichier du dépôt n'a été écrit hors de `docs/audit/ext238/`.
4. **La série réelle complète a été lancée** malgré AUD-01 : elle change le mode du moteur, ce qui peut exécuter des ordres en attente à des prix de rejeu. Avant de la lancer, les ordres en attente et protections actives ont été comptés : 14 ordres et 27 protections, **tous sur les 200 clients synthétiques** (`is_demo`), aucun sur les comptes de démonstration nommés. Les exécutions hors mode réel ont été comptées avant et après la série (§ 8). La série est la preuve principale des workflows, et la mission la demande (§ 0.6).
5. **Aucune correction**, même pour la P0 (AUD-01) : la mission interdit toute modification sans autorisation distincte (§ 0.3, § 12).
6. **Lighthouse à quatre catégories** : le script du dépôt ne mesure que la performance et l'accessibilité ; une **copie** dans le dossier temporaire ajoute « bonnes pratiques » et « SEO » (`preuves/scripts/lighthouse-audit.mjs`), sans modifier le dépôt. Rapports bruts gardés hors du dépôt.
7. **`audit:site` rejoué avec le mot de passe** : la tâche du dépôt ne charge pas `.env` (AUD-26) ; les parties client et administrateur ont été relancées par `npx playwright test e2e/site-audit.spec.ts --grep "client|administrateur"`, avec le mot de passe passé en variable d'environnement (jamais affiché), sans modifier ni le test ni la tâche.
8. **Nettoyage habituel par le même SQL** : `task db:clean-test:run` est une tâche interne qu'on ne peut pas appeler ; le compte « Parcours chiffres » créé par `audit:site` a été retiré en lançant le même script (`infra/scripts/clean_test_data.sql`, condition `APP_ENV=development` vérifiée), comme le fait la série réelle à sa fin.
9. **Captures de rôles restaurées** après chaque série (`git checkout -- docs/rapport/captures/roles`), rapports Lighthouse non suivis gardés hors du dépôt.
10. **Deux fichiers suivis supprimés hors de l'audit, non restaurés** : à 12:23, `git status` montre `docs/rapport/demo.webm` et `docs/rapport/presentation.pptx` supprimés. Ils étaient présents à 11:41 ; le dossier `docs/rapport/` et son `.DS_Store` (fichier du Finder) ont été modifiés à 12:20, alors qu'aucun processus de l'audit n'écrivait dans ce dossier (Lighthouse écrivait dans le dossier temporaire ; une seconde session était ouverte sur la machine). Ressemblant à une action volontaire dans le Finder, ces suppressions n'ont **ni été annulées, ni été commitées** : la PR ne contient que `docs/audit/ext238/`. À vérifier : `git checkout -- docs/rapport/demo.webm docs/rapport/presentation.pptx` les rétablit si elles sont involontaires.

## 6. Annexes : scripts et résultats de l'audit

Versés dans `preuves/` (aucun secret : le mot de passe est lu dans `.env` à l'exécution ; aucune donnée de Yahoo ni d'actualités, dont la licence interdit la redistribution).

| Script | Rôle |
|---|---|
| `run-tests.sh`, `flaky-run.sh`, `stack-run.sh` | chaîne des tests existants ; répétitions des tests instables ; mesure des requêtes, série réelle, audit du site |
| `java_authz.py`, `py_routes.py` | permission exigée par chaque route (core-api par `@PreAuthorize`, services Python par `role_matrix`) |
| `probe.py`, `analyse_matrix.py` | matrice GET (visiteur + 4 rôles) et comparaison aux permissions attendues |
| `probe2.py`, `idor-export.py` | refus avec paramètres valides, IDOR, jetons falsifiés, exposition, en-têtes, CORS |
| `probe3.py` | écritures interdites |
| `secret_scan.py` | valeurs des secrets cherchées dans le bundle servi, sans affichage |
| `fetch.py` | réponses de l'API enregistrées avec statut, durée et heure |
| `recompute_portfolio.py`, `recompute_risk.py`, `recompute_backtest.py` | recalculs indépendants |
| `mode-exec2.sql`, `mode-exec3.sql`, `demo-data.sql` | exécutions croisées avec les changements de mode ; données des comptes de démonstration |
| `audit-captures.mjs`, `sheets.py` | captures à 4 largeurs et mesures ; planches |
| `lighthouse-audit.mjs`, `lh-audit.sh` | Lighthouse à 4 catégories |

Résultats : `preuves/resultats/` (matrice GET, sondes, écritures, recalculs, croisements, requêtes par rôle, constats de l'audit du site, mesures des captures, glossaire incomplet, permissions).

## 7. Briefs prêts pour trois auditeurs indépendants (nouvelle session)

À lancer dans une **nouvelle session** (trois sous-agents au plus), chacun sans accès aux rapports d'audit (`docs/audit/`, `docs/rapport/`) ni au journal, pour garder un regard non ancré. Chaque brief donne le but, les entrées et la forme du rendu ; il ne donne pas les conclusions de cet audit.

**Auditeur 1 — intégrité financière.** « Tu audites les chiffres de Floorlight, plateforme pédagogique de salle de marché. Lis `docs/formules.md` (définitions, exemples calculés à la main) et rien d'autre de la documentation. Connecte-toi par l'API (`https://localhost:5443/api/v1/auth/login`, compte `trader@floorlight.test`, mot de passe lu dans `.env` sans l'afficher) et, pour au moins un exemple de chacune des formules F-TRD-02, F-TRD-06, F-TRD-09, F-TRD-10, F-TRD-11, F-PRF-02, F-RSK-01, F-RSK-02, F-RSK-03, F-RSK-05, F-RSK-06, F-STR-02, recalcule toi-même la valeur à partir des données servies (positions, transactions, bougies, courbes de valeur des backtests) et compare-la à la valeur renvoyée. Vérifie aussi la provenance de chaque prix utilisé (champ de source, horodatage) et la cohérence d'un même chiffre entre deux routes. Rends un tableau : formule, valeur affichée, valeur recalculée, écart, verdict, et la liste des données dont la provenance manque ou se contredit. Lecture seule : aucune écriture. »

**Auditeur 2 — sécurité et RBAC.** « Tu tentes les accès interdits de Floorlight **par l'API directement**, jamais par l'interface. Entrées : les contrats `apps/web/openapi/*.json`, les permissions par rôle (lecture SQL de `core.role_permissions`), les quatre comptes de démonstration (mot de passe lu dans `.env`, jamais affiché). Pour chaque route : visiteur, rôle sans la permission, rôle avec ; ressources d'un autre compte (IDOR) en lecture ; jetons modifiés ; routes internes et d'administration depuis l'adresse publique ; en-têtes ; CORS ; secrets dans le dépôt, l'historique, les images et le bundle servi (noms seulement). N'appelle jamais une écriture permise ; une écriture interdite se teste avec un corps vide et des identifiants aléatoires. Rends chaque accès obtenu à tort avec sa requête et sa réponse, puis les écarts mineurs. »

**Auditeur 3 — UX.** « Tu notes chaque page de Floorlight sur 10 à partir de **captures seulement** (dossier `docs/audit/ext238/captures/`, planches à 1 440, 1 024, 768 et 390 px) et de la grille de `docs/02-design-et-ux.md` § 11. Pour chaque page : hiérarchie, lisibilité, densité et défilement, cohérence avec les autres pages, réactivité, une note globale, et les trois défauts les plus visibles. Ne lis pas le code, ni aucun rapport. Signale toute page qui se montre vide ou cassée avec les comptes de démonstration. »

## 8. Série réelle, audit du site, captures, Lighthouse

### 8.1 Mesure des requêtes (chauffe de core-api avant la série)

`task requests:measure` pour les quatre comptes, 09:07 → 09:16, **aucune réponse 429, aucune erreur, aucun doublon** :

| Écran (premier chargement) | Trader : 1er écran / page | Analyste | Formateur | Administrateur |
|---|---|---|---|---|
| Tableau de bord | **14 / 17** | 9 / 9 | 7 / 7 | 11 / 11 |
| Marchés | 10 / 14 (21 sans jeton : 1 session + 20 logos) | 11 / 16 (22 sans jeton) | 10 / 15 | 10 / 15 |
| Trader | 7 / 7 | — | — | — |
| Portefeuilles | 10 / 16 | — | — | — |
| Historique | 8 / 8 | — | — | — |
| Stratégies | 8 / 8 | 7 / 7 | — | — |
| Agent IA | 9 / 9 | 9 / 9 | — | — |
| Mes analyses | 7 / 7 | 9 / 9 | — | — |
| Structuration | 5 / 5 | 5 / 5 | — | — |
| Académie, Salle des jeux, Arène, Stress publiés | 7, 5, 6, 6 | 7 (Académie) | 7, —, 6, 6 | — |
| Apprenants, Contenus, Scénarios de marché | — | — | 5, 6, 5 | — |
| Agent IA, Mes analyses, Stress testing, Modèles d'IA, Supervision | — | — | — | 9, 10, 11 / 14, 10, 9 |
| Stress testing, Scénarios et seuils, Actuariat | — | 11 / 14, 6, 7 | — | — |

Fichiers complets : `preuves/resultats/requetes-*.jsonl`.

### 8.2 Série réelle complète

`task test:e2e:stack` **sans argument**, image web `0a0d1cd8d57d`, 24/11 09:16 → 10:02 (46,4 min) :

- **298 réussis, 4 échecs, 321 sautés** (réservés à l'interface seule), **8 non lancés** (`request-budget`, qui ne tourne qu'après une série verte).
- Contexte machine pendant la série : charge sur 1 minute jusqu'à 33, swap de 10,6 à 12,7 Go sur 13,3 ; aucune ligne « clock leap » dans core-api ; 3 réponses 504 du gateway (délai de 10 s dépassé) : `GET /portfolios/{id}/performance` 36,9 s et 10,4 s à 09:36, `GET /ai/market-signals/AIR` 10,3 s à 09:48.

| Échec | Message | Lecture |
|---|---|---|
| `structuring.spec.ts:104` (l'analyste lit un modèle en paramètres et anneau) | `getByLabel('Résumé du risque')` introuvable en 5 s | voir § 8.3 |
| `trading-floor.spec.ts:159` (aucun décalage pendant le défilement de la page publique) | décalage de mise en page 0,048 (section « Chapitre 04 — Le rôle du risque ») | voir § 8.3 |
| `trading.spec.ts:89` (achat depuis une fiche, journal de la conversion) | la console contient « Failed to load resource: … 504 » | 504 du gateway sur une route lente pendant le pic de charge (AUD-21) |
| `identity.spec.ts:94` (mot de passe oublié de bout en bout) | le dernier e-mail lu dans Mailpit est celui de la vérification d'adresse, pas celui de la réinitialisation | course de délai entre deux e-mails ; voir § 8.3 |

- **Effet de la série sur les données** (contrôle de la décision prudente n° 4, § 5) : exécutions 8 527 → 8 561 (+34, toutes avec une source réelle ou calculée), changements de mode 547 → 552, **aucune nouvelle exécution hors mode réel**. En revanche, la série écrit sur le compte **administrateur de démonstration** sans le nettoyer : analyses de sentiment 113 → 114, stress tests 104 → 106 (AUD-10).
- Après la série : `git checkout -- docs/rapport/captures/roles` ; `git status` ne montre que `docs/audit/`.

### 8.3 Nouveaux passages des fichiers en échec

Lancés tels quels après les mesures, comme la mémoire du projet le prescrit (fichiers en échec, puis `request-budget` seul) : `task test:e2e:stack -- e2e/structuring.spec.ts e2e/trading-floor.spec.ts e2e/trading.spec.ts e2e/identity.spec.ts`, 11:42 → 11:44 (charge 9 à 37, swap 13,1 à 13,3 Go sur 13,3).

| Test | Série | Nouveau passage | Conclusion |
|---|---|---|---|
| `structuring.spec.ts:104` | ✘ | ✓ | lenteur passagère (résumé du risque d'un modèle), pas de défaut |
| `trading-floor.spec.ts:159` | ✘ (décalage 0,048) | ✓ | décalage dû à la charge (polices et images tardives), pas reproduit |
| `trading.spec.ts:89` | ✘ (504 en console) | ✓ | 504 du gateway sur une route lente sous charge (AUD-21) |
| `identity.spec.ts:94` | ✘ | ✘ (même message) | **test fragile** : l'application envoie bien l'e-mail de réinitialisation 1 s après la demande (Mailpit), mais l'outil du test lit le message le plus récent avant son arrivée (AUD-37) |

Total du nouveau passage : 14 réussis, 1 échec (`identity.spec.ts:94`), 6 sautés. **Budget de requêtes** (`task test:e2e:stack -- e2e/request-budget.spec.ts`, seul, 11:44 → 11:46) : **8 réussis sur 8** (chaque rôle sous son budget au premier chargement et en navigation rapide, aucune 429).

### 8.4 Audit du site (`task audit:site`)

Lancé tel quel à 10:02 (1 h) : **1 réussi, 3 échecs**.

| Test | Résultat | Lecture |
|---|---|---|
| Mêmes chiffres partout (le total d'un portefeuille identique sur chaque écran, décomposé au centime) | ✓ 10,2 s | Conforme |
| Visiteur (exploration des pages publiques, quatre largeurs, axe) | ✘ 16 constats | 15 contrastes insuffisants **en thème sombre forcé** sur des pages publiques, dont le thème est fixe et clair depuis EXT-88 (état qu'aucun utilisateur ne voit) ; 1 débordement de 8 px à **320 px** sur `/markets/places` (AUD-27) ; **0 constat d'accessibilité dans le thème réel** |
| Client | ✘ délai de 30 min dépassé | arrêté dans la connexion : la tâche ne charge pas `.env`, le mot de passe est vide, le formulaire n'envoie rien et le test attend sans fin (AUD-26) ; rejoué au § 8.7 |
| Administrateur | ✘ délai de 30 min dépassé | même cause ; rejoué au § 8.7 |

Constats bruts : `preuves/resultats/audit-site-constats.json`. Le test « mêmes chiffres partout » a créé un compte « Parcours chiffres » ; la tâche n'a pas de nettoyage automatique (voir § 8.8).

### 8.5 Captures

Script `preuves/scripts/audit-captures.mjs`, 24/11 11:05 → 11:25 : **78 pages × rôles, 4 largeurs (1 440, 1 024, 768, 390 px), 312 captures pleine page, 0 erreur**, une connexion par rôle et par largeur, thème de chaque espace. Relevés : **0 débordement horizontal, 0 texte visible sous 12 px, 0 message de console, 0 réponse 429** ; 2 requêtes de cotations annulées par l'application sur Marchés (`net::ERR_ABORTED`). Résultats bruts : `preuves/resultats/captures-mesures.json`. Planches : `captures/<page>-<rôle>.webp` (4 largeurs côte à côte, haut de page) et `captures/premiers-ecrans-1440-1…8.webp` (premiers écrans à 1 440 px, 4 par image). Zone agrandie du ticket d'ordre : `preuves/resultats/zoom-ticket-1440.png`.

Note de lecture : à 390 px, la barre de navigation fixe du bas apparaît au milieu des captures pleine page (élément fixe déplacé par la capture) ; ce n'est pas un défaut de l'écran.

### 8.6 Lighthouse

17 pages de l'application (trader, analyste, administrateur) et l'accueil public, 11:27 → 11:41, médiane de 3, quatre catégories : tableau complet dans `05` § 5. Seuil de 90 tenu sauf l'accueil public (89) et `/admin/statistics` (88, pic de charge) ; accessibilité 100 sauf `/admin/statistics` (99) ; bonnes pratiques 96 à 100 ; SEO 91-92 (`robots.txt` absent). Scripts : `preuves/scripts/lighthouse-audit.mjs`, `lh-audit.sh`. Les rapports Lighthouse bruts restent hors du dépôt (taille) ; leurs chiffres sont recopiés dans `05`.

### 8.7 Audit du site rejoué avec le mot de passe (client et administrateur)

11:46 → 12:17 : client ✘ (9,5 min, 11 constats), administrateur ✘ (20,3 min, 9 constats). Dans le thème réel des pages : **1 seule violation axe** (`label-content-name-mismatch` sur `/portfolios`, AUD-38) ; tout le reste porte sur le thème forcé que personne ne voit (16 contrastes en sombre sur des pages publiques, 1 nom en clair) ; plus le débordement de 6 px à 320 px sur `/markets/places` (AUD-27). Détail : `05` § 7 bis ; brut : `preuves/resultats/audit-site-roles-constats.json`.

### 8.8 Nettoyage et nouvelles mesures Lighthouse

- 12:17 : nettoyage habituel par `infra/scripts/clean_test_data.sql` (code 0) ; comptes « Parcours … » actifs après : **0**. `git status` : seulement `docs/audit/`.
- 12:23 : `/admin/statistics` sur machine calme : 78, 95, 96 → **95** (accessibilité 99).
- 12:29 : accueil public : 80, 90, 84 → 84, mais la charge sur 1 minute atteignait **374** (processus du simulateur iOS d'un autre projet, lancés à 12:26, et une seconde session ouverte sur la machine) : mesure non valable, et la précédente (89 à 11:41) avait eu lieu sous une charge d'environ 16. **Performance de l'accueil non vérifiable pendant l'audit.** Aucun processus de l'utilisateur n'a été arrêté.
