# Rapport — Mission EXT-181 à EXT-210 : design « Terminal institutionnel » et stress testing 100 % réel

- **Demande :** [`docs/demandes/2026-11-20-terminal-institutionnel.md`](../demandes/2026-11-20-terminal-institutionnel.md), enregistrée mot pour mot.
- **Trois PR, fusionnées une par une :** PR 1, partie A (`feat/ext181-stress-reel`) ; PR 2, parties B et C (`feat/ext191-design-system`) ; PR 3, parties D et E (`feat/ext201-dashboards`).
- **Décisions :** [ADR-097](../decisions/ADR-097-banques-et-crises-reelles.md) (banques et crises réelles) ; ADR-096 (design system), avec la PR 2.
- **Traçabilité :** EXT-181 à EXT-210 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md).
- **Sous-agents :** aucun ; les trois de la session avaient servi à la mission précédente.

## 1. Partie A — Stress testing : tout est réel et nommé (PR 1)

### Ce qui a été inspecté

Le lancement proposait 2 groupes de la BCT, 11 banques cotées, 3 banques islamiques **fictives** et, à la demande, 56 banques de l'EBA ; 32 résultats de la Réserve fédérale et 64 de l'EBA étaient lisibles sans être stressables ; 11 crises étaient rejouées. « Dans le rouge, 3 sur 4 » comptait une banque qui résiste.

### Ce qui a changé

| Exigence | Avant | Après |
|---|---|---|
| EXT-181 | 3 banques islamiques fictives au lancement | aucune ; les 6 profils fictifs sont refusés par l'API (`422 BANK_RETIRED`) et relus dans l'historique avec « Profil pédagogique (ancien) » ; la banque C de l'histoire de démonstration porte « Banque fictive — démonstration » partout, PDF compris |
| EXT-181 | « Dans le rouge, X sur Y » | « Fragiles » et « À surveiller », calculés exactement comme le verdict |
| EXT-182 | des pastilles de noms, et un champ à part pour l'Europe | un panneau de recherche : nom, pays ou zone, type, source, taille ; pour chaque banque son pays, son type, son bilan, sa solvabilité publiée ou « Estimé », la date et le lien de la source ; BIAT et Wifak Bank par défaut pour l'analyste, les groupes de la BCT pour l'administrateur ; dernières banques en tête |
| EXT-183 | noms réels, sauf les profils fictifs | noms réels partout ; un profil fictif porte toujours son étiquette |
| EXT-184 | EBA et Réserve fédérale | + 7 banques de la Banque d'Angleterre (p. 146 de son rapport de décembre 2025) |
| EXT-185 | une seule vraie banque islamique (Wifak) | + Banque Zitouna, stressable ; carte de comparables islamiques (Wifak, Zitouna, Dubai Islamic Bank) |
| EXT-186 | fiche sans superviseur ni comparaison | superviseur ou exercice, date des chiffres, et pour une banque de l'EBA : baisse publiée, la nôtre, l'écart et sa raison |
| EXT-187 à 189 | 11 crises | 14 crises ; 3 ajoutées, 6 écartées avec leur raison ; « Rejouer sur une banque » sur chaque fiche |

### Banques ajoutées, avec leurs sources

| Banque | Source | Ce qui est pris |
|---|---|---|
| Barclays, HSBC, Lloyds Banking Group, Nationwide, NatWest Group, Santander UK, Standard Chartered | Banque d'Angleterre, *Financial Stability Report*, décembre 2025, annexe 2, tableau A2.1, p. 146 | CET1 de fin 2024 (hors transitoire IFRS 9), minimum après mesures de gestion, levier ; fin de scénario non publiée |
| Banque Zitouna | états financiers au 31/12/2024 (CMF, `banque_zitouna_efd311224.pdf`) et rapport annuel 2024 | 27 lignes : bilan (p. 2), résultat (p. 4), provisions (p. 18), créances douteuses (p. 20), dépôts (p. 28), engagements (rapport annuel, p. 34), solvabilité 12,12 % (rapport annuel, p. 42) |
| Dubai Islamic Bank | états financiers consolidés audités 2024, Dubai Financial Market | total des actifs, financements, dépôts, capitaux propres (p. 7), résultat (p. 8), ratio de solvabilité 18,3 % et CET1 13,2 % (p. 95) |

Licences : chiffres cités avec leur page, documents non redistribués ; la réutilisation des publications de la Banque d'Angleterre et des états financiers reste **à confirmer** avant une diffusion publique (`services/risk-lab/app/data/README.md`).

### Banques écartées

| Banque | Raison |
|---|---|
| Al Rajhi Bank | son site renvoie une page de protection au lieu du PDF de ses états financiers (20/11/2026) |
| Les 7 banques de la Banque d'Angleterre, comme stressables | pas de bilan détaillé publié dans un format commun : résultats officiels seulement |
| Dubai Islamic Bank, comme stressable | bilan en dirhams, plan de comptes différent de celui que la chaîne demande : repère seulement |
| La BTE | règle inchangée : montrée, pas stressée (solvabilité publiée de −0,29 %) |

### Crises

| Crise | Pays et séries | Décision |
|---|---|---|
| Taper tantrum 2013 | Indonésie (Banque mondiale) ; témoignage de Ben Bernanke du 22/05/2013 | **ajoutée** |
| Franc suisse 2015 | Suisse (Banque mondiale) ; communiqué de la Banque nationale suisse du 15/01/2015 | **ajoutée** |
| Brexit 2016 | Royaume-Uni (Banque mondiale ; taux à 10 ans de la Banque d'Angleterre, OGL v3.0) ; rapports de juillet et août 2016 | **ajoutée** |
| Russie et LTCM 1998 | Russie | écartée : change +386 %, inflation +71 points, marchés −84 %, hors des bornes |
| Crise obligataire 1994 | États-Unis | écartée : actions +59 % en cumulé sur 1994-1996, hors des bornes |
| Crise des gilts 2022 | Royaume-Uni | écartée : croissance de 2022 mesurée face à 2020 (+5,2 points, hors des bornes et sans sens) |
| Krach de 1987 | — | déjà écarté (ADR-095 D2) |
| Dégradations de la note tunisienne | — | écartées : une note n'est pas une série de chocs ; leurs années se confondent avec la COVID-19 et 2022 |

Les séries des 12 pays déjà rejoués n'ont pas bougé d'un chiffre : la Russie et le Royaume-Uni sont téléchargés à part.

### Tests existants modifiés, et pourquoi

| Test | Changement | Raison |
|---|---|---|
| risk-lab `tests/test_banks_api.py::test_the_panel_has_the_bct_groups_eleven_listed_banks_and_three_synthetic_ones` | renommé `…_and_no_fictive_one`, `SYNTHETIC == 3` → `== 0` | EXT-181 : les trois banques islamiques fictives ne sont plus proposées ; l'assertion est plus stricte |
| risk-lab `tests/domain/test_bank_panel.py::test_only_islamic_synthetic_banks_remain…` | remplacé par `test_no_synthetic_bank_is_offered_and_each_stays_readable…` (aucune proposée, six retirées, toutes relisibles, toutes nommées « Banque … ») | EXT-181 |
| risk-lab `tests/integration/test_scenario_integration.py` (2 tests) | banque lancée `ISLAMIC-A` → `TN-WIFAK` | EXT-181 : un profil fictif ne se lance plus ; Wifak Bank est la vraie banque islamique cotée ; assertions inchangées |
| risk-lab `tests/integration/test_stress_test_integration.py::test_a_stress_test_is_refused…` | banque `ISLAMIC-A` → `TN-WIFAK` | idem ; on teste toujours le refus d'un scénario inconnu |
| risk-lab `tests/integration/test_stress_test_integration.py::test_the_explanations_add_up…` | taille du panel 16 → 13 | EXT-181 : trois banques fictives en moins |
| web `InternationalStress.test.tsx` « ne lit la liste des banques européennes qu'à la demande, puis en ajoute une » | le bouton « Ajouter une banque européenne » et sa liste déroulante sont remplacés par la recherche du panneau ; on vérifie toujours : aucune lecture au départ, une lecture au premier geste, la banque ajoutée | EXT-182 : libellés et contrôles visibles changés |
| web `StressTestingPage.test.tsx`, `stress-results.test.ts`, `verdict.test.ts`, `src/test/fake-stress-run.ts` | `profileNote: null` ajouté aux données factices d'un résultat | le contrat rend ce champ obligatoire ; aucune assertion touchée |
| e2e `stress-testing.spec.ts` « d'un scénario à la perte de solvabilité… » | tableaux attendus « BIAT » et « Wifak Bank » au lieu des deux groupes de la BCT ; seconde banque `TN-WIFAK` au lieu de `ISLAMIC-C` | EXT-181/182 : l'analyste part de deux vraies banques ; la banque islamique C n'est plus proposée. Mêmes vérifications (indicateurs islamiques, dépôts participatifs, facteurs de l'écart) |
| risk-lab `tests/integration/test_publication_integration.py` (2 tests) | superviseurs attendus `{EBA, FED}` → `{EBA, FED, BOE}` ; 96 → 103 résultats | EXT-184 : les sept banques de la Banque d'Angleterre s'ajoutent ; assertions aussi strictes |
| risk-lab `test_banks_api.py` (panel) et `test_stress_test_integration.py::test_the_explanations_add_up…` | 12 → 13 banques publiées ; panel 13 → 14 | EXT-185 : la Banque Zitouna s'ajoute |
| risk-lab `test_stress_test_integration.py::test_the_published_scenarios_and_the_replayed_crises_are_listed` | crises 11 → 14 | EXT-187 : trois crises ajoutées |
| risk-lab `test_scenario_integration.py::test_the_ranking_puts_what_matters_first…` | scénarios 24 → 27 | EXT-187 |

Aucun test n'a été supprimé ni marqué « skip » ; aucune assertion métier n'a été affaiblie. Un composant a été retiré : `EuropeanBankPicker.tsx`, remplacé par le panneau de recherche (récupérable dans l'historique git).

### Vérification de la PR 1 (20/11/2026, en journée)

| Contrôle | Résultat |
|---|---|
| risk-lab | ruff, mypy ; 390 tests unitaires et 93 d'intégration (Postgres en conteneur) |
| web | lint, typecheck ; Vitest 1 747 tests (322 fichiers) |
| core-api | 119 tests de Dali (corpus régénéré avec l'ADR-097) |
| infrastructure | 54 tests (matrice, histoire de démonstration, corpus) |
| Mise en ligne | images `retour-ext181` posées sur les quatre images en service ; risk-lab, risk-jobs, core-api, web construits famille par famille (cache purgé entre deux, Mac 29,1 Go et Docker 15,2 Go libres avant), mis en ligne un par un, chacun sain avant le suivant ; étiquettes `en-ligne-ext181` |
| Contrôle à travers le gateway | 14 banques, aucune fictive ; 3 comparables islamiques ; 103 résultats officiels (EBA, Fed, Banque d'Angleterre) ; 14 crises ; un profil retiré refusé (422) |
| Série réelle complète | **304 réussis, 0 échec**, 319 sautés (interface seule), aucune nouvelle tentative, `exit=0` (11 h 03 → 11 h 43) |
| Lighthouse téléphone, médiane de 3 | `/stress-testing` 93 ; résultats d'un test 93 ; stress tests publiés 97 ; accessibilité 100 et décalage ≤ 0,066 partout |
| Captures | panneau, recherche, comparables, Banque d'Angleterre, fiche du Brexit, résultats d'un ancien test ; 1 440, 768 et 390 px ; console sans erreur ni avertissement (`docs/rapport/captures/stress-testing-reel/`) |

**Critique des captures, et ce qui a été corrigé.** À 390 px, le panneau des banques débordait de la page (866 px) : un `fieldset` garde par défaut la largeur minimale de son contenu, ici le tableau. Corrigé (`min-w-0`), les quatre filtres passent sur deux colonnes, et la colonne du ratio dit « Publié », « Calculé » ou « Estimé » au lieu de « Comptes publiés ». Image web reconstruite et remise en ligne seule ; parcours du stress testing, de l'histoire de démonstration, des écrans et du budget de requêtes rejoués sur la plateforme réelle après ce correctif : **22 réussis, 0 échec** (10,7 min).

**Écran avant.** L'état avant la mission est celui des captures « après » de la mission précédente (`docs/rapport/captures/stress-testing-pro/apres/`, `0d8edbcb`).
