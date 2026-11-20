# Rapport — Mission EXT-181 à EXT-210 : design « Terminal institutionnel » et stress testing 100 % réel

- **Demande :** [`docs/demandes/2026-11-20-terminal-institutionnel.md`](../demandes/2026-11-20-terminal-institutionnel.md), enregistrée mot pour mot.
- **Trois PR, fusionnées une par une :** PR 1, partie A (`feat/ext181-stress-reel`) ; PR 2, parties B et C (`feat/ext191-design-system`) ; PR 3, parties D et E (`feat/ext201-dashboards`).
- **Décisions :** [ADR-097](../decisions/ADR-097-banques-et-crises-reelles.md) (banques et crises réelles) ; [ADR-096](../decisions/ADR-096-design-system-terminal-institutionnel.md) (design system, PR 2) ; [ADR-098](../decisions/ADR-098-tableaux-de-bord-par-role.md) (tableaux de bord par rôle, PR 3).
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

## 2. Parties B et C — Design system « Terminal institutionnel » et coque (PR 2)

Décisions : [ADR-096](../decisions/ADR-096-design-system-terminal-institutionnel.md).

### Ce qui a été inspecté et conservé

La coque avait déjà une barre latérale repliable, mémorisée et filtrée par permission, des groupes de liens, une palette ⌘K pour les actifs, une horloge de séance calculée sur les places réelles, et des composants pour presque toute la grammaire demandée (`KpiCard`, `Card`, `DataTable`, `ChartCard`, `ChangeValue`, `EmptyState`, `ErrorState`, `Skeleton`, `InfoBubble`). Tout est gardé ; seuls les tokens, les polices et les libellés changent, et trois composants s'ajoutent.

### Ce qui a changé

| Exigence | Après |
|---|---|
| EXT-191 | tokens sous `[data-shell="terminal"]`, posé par la coque sur elle-même et sur `<body>` ; jamais sur `:root` ; contraste ≥ 4,5:1 vérifié sur les quatre fonds et sur les fonds teintés |
| EXT-192 | Inter et JetBrains Mono (Fontsource 5.2.8, OFL), chiffres tabulaires, préchargées sur les pages de l'application seulement ; formatage commun `shared/i18n/format.ts` (fuseau abrégé ajouté) |
| EXT-193 | `StatusPill`, `RiskBadge`, `SourceTag` ; le panneau des banques utilise `SourceTag` |
| EXT-194 | `docs/captures/design/terminal-captures.mjs` : captures et mots visibles, page parcourue jusqu'en bas |
| EXT-195 | sections : Salle de marché, Mon capital, Intelligence Lab, Formation, Risk & Quant Lab, Administration |
| EXT-196 | recherche ⌘K dans l'en-tête (actifs, places, pages permises, banques et crises lues à l'ouverture), fuseau de l'heure, rôle en badge à côté du compte |
| EXT-197 | en-tête de page inchangé (titre, une ligne, retour, actions) ; états communs |
| EXT-198 | `e2e/public-pixels.spec.ts` : accueil et connexion, 1 440 et 390 px, identiques aux références prises sur `main` avant tout changement |

**Valeurs finales des couleurs** : celles de départ, sauf texte atténué `#7B899E`, négatif `#F14B5E`, IA `#9574E9` ; et pour le texte coloré, perte `#F57A88`, info et liens `#75A7FF`, IA `#B097EF` (ADR-096 D2).

### Ce que la vérification a trouvé

1. **Tests d'interface (15 échecs)** : le bouton du compte, avec le badge du rôle dedans, n'avait plus son texte visible dans son nom (WCAG 2.5.3) ; avec Inter, plus large, le bouton « Commencer la première leçon » débordait de 7 px à 320 px et un secteur passait sur deux lignes trop serrées ; « Titre de la publication » dépassait la règle des trois mots (antérieur). Corrigés ; suite d'interface 464 réussis.
2. **Série réelle, premier essai** : le même bouton chez les comptes « Exemple » (une pastille lue par les lecteurs d'écran). Série arrêtée, étapes de sortie refaites à la main, **retour aux images `retour-ext191`** ; le badge du rôle sort du bouton.
3. **Série réelle, deuxième essai** : texte rouge à 4,27:1 sur une case teintée de rouge. Série arrêtée, **retour aux images `retour-ext191`** ; teintes de texte dédiées, testées sur les fonds teintés.

### Vérification de la PR 2

| Contrôle | Résultat |
|---|---|
| web | lint, typecheck, Vitest (dossiers touchés 827, suite entière 1 764 avant les dernières corrections ciblées) ; suite d'interface Playwright 464 réussis, comparaison au pixel près comprise |
| core-api | 119 tests de Dali (corpus avec l'ADR-096) ; infrastructure 54 |
| Série réelle complète (troisième essai) | **304 réussis, 0 échec**, 321 sautés (interface seule), `exit=0` (13 h 29 → 14 h 09) |
| Lighthouse téléphone, juste après la série | accueil 91 (avant : 91) ; tableaux de bord 82 à 84 ; stress testing 92 à 95 ; accessibilité 100 partout |
| Lighthouse téléphone, machine calme (charge < 4) | tableaux de bord : trader 97, analyste 98, formateur 98, administrateur 95 ; accessibilité 100 |
| Captures « après » | `docs/rapport/captures/terminal/apres-design/`, 4 rôles × 4 largeurs, console sans erreur ni avertissement, aucun débordement |

Les tableaux de bord gardent leurs mots à cette étape (le design ne retire pas de texte) : la mesure « après » qui compte est celle de la PR 3.

### Tests existants modifiés (PR 2)

| Test | Changement | Raison |
|---|---|---|
| web `InstrumentSearch.test.tsx` → `src/app/layout/GlobalSearch.test.tsx` (6 tests) | fichier déplacé avec le composant ; bouton « Rechercher un actif » → « Rechercher dans Floorlight », palette « Rechercher » ; message « Aucun instrument ne correspond » → « Rien ne correspond » | EXT-196 : la recherche de l'en-tête couvre aussi pages, banques et crises ; mêmes vérifications, deux tests ajoutés |
| web `BottomNavigation.test.tsx`, e2e `markets.spec.ts`, `places.spec.ts` | nom du bouton et de la palette de recherche | EXT-196 (même raison) |
| web `RoleDashboards.test.tsx` « montre le menu exact d'un rôle… » | « Menu : Apprendre » → « Menu : Formation », « Menu : Risk Lab » → « Menu : Risk & Quant Lab » | EXT-195 : sections renommées comme demandé |

## 3. Parties D et E — Tableaux de bord par rôle et modules (PR 3)

Décisions : [ADR-098](../decisions/ADR-098-tableaux-de-bord-par-role.md).

### Ce qui a été inspecté et conservé

Chaque rôle avait déjà son tableau de bord en cases (`GlanceTile`). Les rôles sans portefeuille recevaient en plus, en bas de page, toute la grille des widgets de marché : c'est elle qui portait l'essentiel de leurs 1 400 mots. L'« Aperçu par rôle » de l'administrateur, la personnalisation des widgets, les onglets Positions et Marchés du trader sont gardés.

### Ce qui a changé

| Exigence | Après |
|---|---|
| EXT-201 | barre commune : période (Aujourd'hui, 1 S, 1 M, 3 M, 6 M, 1 A) dans l'adresse, « Mis à jour à », « Actualiser » ; widgets de marché des rôles sans portefeuille repliés dans « Mes widgets » ; pas de lecture `/me/dashboard` à cheval sur les modules (ADR-098 D1) |
| EXT-202 | trader : « Poste de commande » sur 12 colonnes — capital virtuel, P&L total avec sa courbe, positions ouvertes, score de risque et son feu ; performance (suit la période quand le serveur la calcule), répartition, pouls du marché (les trois plus fortes variations de chaque classe, côte à côte ; tout le reste sur Marchés) ; liste de suivi, positions, signal IA (régime de marché, sans indice de confiance, « Aide à la décision, pas un ordre ») ; risque du portefeuille, derniers ordres ; « Ce qui compte maintenant » replié |
| EXT-203 | formateur : quatre chiffres (apprenants actifs, progression moyenne pondérée, en difficulté, sessions à venir) |
| EXT-204 | analyste : quatre chiffres (stress tests lancés sur la période, sous le seuil, scénarios publiés, dernier résultat), carte banques × scénarios aux vrais noms, dernières simulations, face au superviseur (baisse médiane EBA et Floorlight) |
| EXT-205 | administrateur : coup d'œil, utilisateurs par rôle, activité et aperçu par rôle gardés ; portefeuille d'exemple replié |
| EXT-206 à EXT-208 | les modules prennent tous le design system de la PR 2 (tokens, polices, chiffres tabulaires, rayon de 8 px) ; leur logique ne change pas |

### Ce que la vérification a trouvé

- Tests d'interface : l'aide des parcours attendait la section différée du portefeuille d'exemple (repliée désormais) ; à 1 280 px, la pastille du signal IA débordait d'un pixel et la liste de suivi, trop serrée, rendait une cible tactile trop petite. Corrigés : les proportions de la demande s'appliquent dès 1 536 px, les cases s'élargissent en dessous.
- Série réelle, premier essai : `dashboard.spec.ts` cherchait encore les cartes « Gain / perte » et « Indicateurs de risque », remplacées par les quatre chiffres du Poste de commande. Série arrêtée, étapes de sortie refaites à la main (market-feed relancé, données de test nettoyées), **retour aux images `retour-ext201`** ; parcours mis à jour (libellés visibles changés seulement), puis remise en ligne.
- Série réelle, deuxième essai (295 réussis, 1 échec) : « données indisponibles : chaque écran le dit » trouvait un tableau de bord **muet** quand les portefeuilles ne se chargent pas, car la seule explication était restée dans le repli « Mes widgets ». **Retour à l'image web `retour-ext201`**, test unitaire qui reproduit le cas (il échoue sans le correctif), alerte et « Réessayer » visibles d'emblée ; parcours ciblés sur la plateforme réelle : 18 réussis.
- Lighthouse au calme : accessibilité 96 sur le tableau de bord de l'analyste, un lien posé directement dans une liste de définitions (« Face au superviseur »). Le test de l'analyste vérifie maintenant les paires terme-valeur (il échouait avant le correctif) ; après correctif, 97 et accessibilité 100.
- Captures : à 390 px, le tableau de bord de l'analyste débordait de **108 px**. Les textes pour lecteurs d'écran de la carte banques × scénarios, en position absolue, sortaient de la zone qui défile. Le parcours réel des rôles mesure désormais chaque tableau de bord à 390 px (il échouait avec 108 px avant le correctif, 0 après).
- Critique des captures (relecture faite seul : les trois sous-agents de la session avaient servi à la mission précédente) : le pouls du marché montrait les ~60 instruments vedettes. À 1 440 px, la carte occupait presque un écran entier et portait une bonne part des mots du trader ; à 1 536 px, dans sa case de trois colonnes, elle aurait été plus haute encore. Il garde désormais les trois plus fortes variations de chaque classe, rangées côte à côte quand la case est large ; un test vérifie le tri, un autre la place de chaque instrument.
- Série réelle, quatrième essai (295 réussis, 1 échec) : le parcours du stress testing attendait que la liste des tests soit relue après un calcul. **Erreur existante** (EXT-175, EXT-176, mission précédente) : quand le message en direct annonçait la fin avant la relecture du job, l'écran partait vers le résultat sans relire la liste ; le test venait de passer trois fois, le calcul a simplement été plus rapide que la relecture. Un test unitaire la reproduit (`useFollowedRiskJob.test.tsx`) ; la fin se lit désormais sur le job suivi, message en direct compris. Pas de retour d'image : l'erreur était déjà dans les images `retour-ext201`. Pendant cette série, deux lancements de Vitest ont été faits en parallèle, contre la règle « une seule série lourde à la fois » (charge montée à 18) : la série complète a été rejouée ensuite, seule.

### Avant / après (mesuré sur la plateforme réelle, 20/11/2026)

Mots visibles dans le contenu principal à 1 440 px, cartes lues à l'approche comprises (script `docs/captures/design/terminal-captures.mjs`). « Mots » compte tout, nombres et symboles compris ; « prose » ne compte que les mots d'au moins deux minuscules.

| Tableau de bord | Mots avant | Mots après | Écart | Prose avant | Prose après | Écart |
|---|---|---|---|---|---|---|
| Formateur | 1 415 | 182 | **−87 %** | 880 | 136 | **−85 %** |
| Analyste | 1 435 | 137 | **−90 %** | 913 | 102 | **−89 %** |
| Administrateur | 409 | 187 | **−54 %** | 246 | 141 | −43 % |
| Trader | 223 | 412 | +85 % | 142 | 254 | +79 % |

L'objectif de −50 % est atteint pour le formateur et l'analyste, pour les mots de l'administrateur, pas pour sa prose (−43 %) ni pour le trader. Le Poste de commande demandé ajoute à l'ancienne vue d'ensemble les positions, la liste de suivi, le signal IA, le pouls du marché et le risque : ce sont surtout des chiffres et des symboles. Le resserrement du pouls a déjà retiré 94 mots ; aller plus loin voudrait dire retirer un bloc demandé, ce que nous n'avons pas fait sans votre accord.

Requêtes authentifiées au premier affichage, après la PR 3 (`task requests:measure`, budget de 15 de l'ADR-094 ; le budget était déjà tenu au départ, `e2e/request-budget.spec.ts` passait sur `main`) :

| Tableau de bord | Requêtes | 429 |
|---|---|---|
| Trader | 14 | 0 |
| Formateur | 7 | 0 |
| Analyste | 9 | 0 |
| Administrateur | 11 | 0 |

À la connexion, le trader en compte 17, ceux de la session comprise (« startup », notifications, ouverture des marchés) ; le budget de 15 se compte écran par écran, comme le vérifie `e2e/request-budget.spec.ts`.

Lighthouse téléphone, médiane de trois passages, machine calme (charge sur 1 minute < 4) :

| Page | Performance | Accessibilité | Décalage |
|---|---|---|---|
| Accueil (visiteur) | 91 (avant : 91) | 100 | 0,000 |
| Trader `/dashboard` | 93 | 100 | 0,002 |
| Formateur `/dashboard` | 94 | 100 | 0,003 |
| Analyste `/dashboard` | 97 | 100 | 0,000 |
| Administrateur `/dashboard` | 96 | 100 | 0,000 |
| Analyste `/stress-testing` | 94 | 100 | 0,000 |

Modules (partie E), mots à 1 440 px avant → après : Marchés 349 → 358, Trader 185 → 185, Portefeuilles 109 → 109, Historique 268 → 268, Stratégies 721 → 721, Agent IA 979 → 979, Mes analyses 422 → 422, Académie 846 → 846, Salle des jeux 632 → 632, Arène 552 → 552, Apprenants 224 → 224, Stress testing 1 791 → 1 789, publiés 883 → 883, Actuariat 194 → 194, Utilisateurs 254 → 254, Supervision 471 → 471, Journal d'audit 618 → 674 (nouvelles lignes du journal pendant la journée). Les modules ont pris le design system ; leurs textes n'ont pas été réécrits (voir § 5).

Captures : `docs/rapport/captures/terminal/avant/` et `docs/rapport/captures/terminal/apres-pr3/` (tableaux de bord à 1 440, 1 024, 768 et 390 px ; modules à 1 440 et 390 px ; `mesures.json`), console sans erreur ni avertissement, aucun débordement.

### Vérification de la PR 3 (commit `e9702df4`)

| Contrôle | Résultat |
|---|---|
| web | lint, typecheck ; Vitest **1 781 réussis** (328 fichiers) ; suite d'interface Playwright **464 réussis**, comparaison au pixel près de l'accueil et de la connexion comprise |
| infrastructure | 54 tests (matrice de traçabilité ; corpus de Dali régénéré avec l'ADR-098 et à jour) |
| Mise en ligne | images `retour-ext201` posées avant ; core-api et web construits un par un (cache purgé entre deux, Mac ≥ 15,9 Go et Docker ≥ 5,3 Go libres avant chaque construction), mis en ligne un par un ; étiquettes `en-ligne-ext201` sur les images en service |
| Série réelle complète, cinquième essai | **304 réussis, 0 échec**, 321 sautés (interface seule), aucune nouvelle tentative, `exit=0` (18 h 22 → 19 h 00) |
| Requêtes au premier affichage | 14 (trader), 7 (formateur), 9 (analyste), 11 (administrateur) ; aucune réponse 429 |
| Lighthouse téléphone, au calme | tableaux de bord 93 à 97, stress testing 94, accessibilité 100 partout ; accueil 91 (inchangé) |
| Responsive | tableaux de bord à 1 440, 1 024, 768 et 390 px, modules à 1 440 et 390 px : aucun débordement ; 390 px mesurés aussi par le parcours réel des rôles |
| Console | aucune erreur ni aucun avertissement sur les 52 captures |

### Tests existants modifiés (PR 3)

Aucun test retiré, affaibli ni sauté. Tests ajoutés : `DashboardPage.test.tsx` (panne des portefeuilles dite hors du repli ; pouls trié par force de la variation), `heatmap.test.ts` (plus fortes variations), `useFollowedRiskJob.test.tsx` (fin annoncée en direct), `DashboardToolbar.test.tsx`, `bank-scenario-heatmap.test.ts`.

| Test | Changement | Raison |
|---|---|---|
| web `MarketWidgets.test.tsx` (4 tests, fonction commune) | ouvre « Mes widgets » avant de lire les widgets | EXT-201 : sans portefeuille, les widgets de marché sont repliés ; mêmes vérifications |
| web `DashboardPage.test.tsx` « ouvre sur la vue d'ensemble… » | onglet « Poste de commande » ; P&L avec sa courbe, score 70 / 100 et « Feu orange » dans les quatre chiffres ; « Risque du portefeuille » au lieu d'« Indicateurs de risque » ; valeur, période et derniers ordres inchangés | EXT-202 : la vue d'ensemble devient le Poste de commande |
| web `DashboardPage.test.tsx` (3 tests : planète, ce qui compte maintenant, invitation) | ouvre le repli (« Mes widgets » ou « Ce qui compte maintenant ») avant les mêmes vérifications | EXT-201, EXT-202 |
| web `RoleDashboards.test.tsx` (2 tests de l'analyste) | quatre chiffres et carte banques × scénarios au lieu de la liste du dernier test et du dernier calcul actuariel (parti sur l'Actuariat et Mes analyses) | EXT-204 |
| e2e `roles.spec.ts` (analyste) | bloc attendu « Banques × scénarios » | EXT-204 : titres de cases en 4 mots au plus |
| e2e `roles.spec.ts` (formateur et absences) | bloc « Où en est la classe ? » → « Progression par parcours » | EXT-203 : titres de cases en 4 mots au plus |
| e2e `session.ts`, aide `revealDeferredSections` | ouvre d'abord le repli « Portefeuille d'exemple » de l'administrateur | EXT-205 : le portefeuille d'exemple est replié au lieu d'être lu à l'approche |
| e2e `portfolios.spec.ts` « la liste et un portefeuille respectent WCAG… » | score « 100 / 100 » et « Feu rouge » lus dans les quatre chiffres au lieu de la carte « Gain / perte » | EXT-202 |
| e2e `dashboard.spec.ts` (2 parcours) | quatre chiffres et « Risque du portefeuille » au lieu de « Gain / perte » et « Indicateurs de risque » ; onglet « Poste de commande » | EXT-202 |
| web `RoleDashboards.test.tsx` « l'analyste : quatre chiffres… » | lecture de la comparaison au superviseur ajoutée aux données factices ; vérifie en plus les paires terme-valeur de « Face au superviseur » et son lien | EXT-204 : test renforcé après l'audit Lighthouse (lien dans un `<dl>`) |
| e2e `roles.spec.ts` (chaque rôle, plateforme réelle) | mesure en plus le défilement de côté du tableau de bord à 390 px | EXT-209 : test renforcé après le débordement de 108 px de l'analyste |

## 4. Intégrations API qui fonctionnent

Vérifiées sur la plateforme réelle, à travers le gateway, par la série complète et à la main :

- risk-lab : `GET /banks` (14 vraies banques, aucune fictive), `POST /stress-tests` (422 `BANK_RETIRED` pour un ancien profil), `GET /islamic-comparables`, `GET /supervisory-results` (EBA, Réserve fédérale, Banque d'Angleterre : 103 banques), `GET /crises` (14 crises), `GET /supervisory-comparisons`, étiquette `profileNote` dans chaque résultat et dans le rapport PDF.
- core-api : portefeuilles, positions, feu de risque, performance, historique, classe du formateur, supervision ; corpus de Dali avec ADR-096, ADR-097 et ADR-098.
- market-engine : carte de chaleur, liste de suivi, places, recherche d'instruments.
- ai-service : régime de marché d'un instrument (signal IA du trader).

## 5. Ce qui reste à faire, et les problèmes connus

- **Règle du texte sur les modules (partie E)** : les modules ont pris le design system (couleurs, polices, chiffres, rayons), mais leurs textes n'ont pas été réécrits page par page ; les mesures « avant » et « après » sont publiées pour chacun, et la réécriture reste à faire, écran par écran, avec ses tests.
- **Mots des tableaux de bord** : voir le § 3 ; l'objectif de −50 % n'est pas atteint pour le trader (+85 %), dont le Poste de commande montre plus de données qu'avant (positions, liste de suivi, signal IA, pouls du marché), ni pour la prose de l'administrateur (−43 %). Pour l'atteindre, il faudrait retirer un bloc demandé : à décider avec vous.
- **Licences** : publications de la Banque d'Angleterre, états financiers de la Banque Zitouna et de Dubai Islamic Bank : chiffres cités avec leur page, réutilisation à confirmer avant une diffusion publique.
- **Banques du Golfe** : seule Dubai Islamic Bank ; Al Rajhi Bank refusait le téléchargement ; les autres n'ont pas été cherchées.
- **Crises écartées** (Russie 1998, 1994, gilts 2022) : il faudrait des chocs trimestriels ou des bornes plus larges pour les rejouer honnêtement.
- **Graphique des résultats de quiz** du formateur : pas de série dans l'API.
- **Disque de Docker** : environ 5 Go libres sur 40 après la mise en ligne de la PR 3 (les images intermédiaires de la journée ont été retirées une à une) ; les images `retour-ext161` de la mission précédente et les images sans étiquette plus anciennes peuvent être retirées avec votre accord.
- **CI GitHub** : toujours bloquée par la facturation ; les trois PR sont à rejouer en CI quand les minutes reviennent (ADR-032).

## 6. Questions probables du jury

**Pourquoi avoir retiré les banques fictives, alors qu'elles étaient pratiques ?** Parce qu'un simulateur pédagogique doit montrer des banques qui existent, avec des chiffres qu'on peut vérifier page par page. Les anciens tests restent lisibles, étiquetés ; seule la banque C de la démonstration reste fictive, pour ne jamais montrer une vraie banque « fragile » sur un chiffre estimé.

**Comment savez-vous qu'un chiffre est vrai ?** Chaque ligne d'une banque cotée dit si elle est lue, calculée ou estimée, avec sa page et le lien du document ; le panneau de lancement dit « Publié », « Calculé » ou « Estimé » pour le ratio de solvabilité. Un test refait le produit net bancaire de chaque banque à partir des lignes relevées.

**Pourquoi la Russie de 1998 n'est-elle pas rejouée ?** Ses chocs annuels (rouble +386 %, inflation +71 points, marchés −84 %) sortent des bornes des curseurs. Les rogner reviendrait à inventer une crise plus douce que la vraie : nous l'avons écartée et dit pourquoi.

**Pourquoi la Banque d'Angleterre n'est-elle pas stressable ?** Elle publie le CET1 de départ, le minimum et le levier de chaque banque, pas un bilan détaillé dans un format commun. Nous montrons ses résultats officiels, comme ceux de la Réserve fédérale ; les banques de l'EBA, elles, sont stressées et comparées à l'EBA.

**Le nouveau design change-t-il la page d'accueil ?** Non, et c'est prouvé : un test compare l'accueil et la connexion, à 1 440 et 390 px, à des captures prises avant le changement ; les nouveaux tokens ne vivent que sous l'attribut `data-shell="terminal"` de l'application connectée.

**Pourquoi des couleurs différentes de celles demandées ?** Trois teintes de départ n'atteignaient pas 4,5:1 sur la surface élevée, et le rouge descendait à 4,27:1 sur une case teintée de rouge. Nous avons gardé chaque teinte en éclaircissant seulement sa luminosité, et un test vérifie ces contrastes sur les fonds unis et teintés.

**Comment tenez-vous 15 requêtes par page avec autant de cases ?** Les cases sous la ligne de flottaison sont lues à l'approche, et ce qui est replié n'est lu qu'à l'ouverture ; un test de bout en bout compte les requêtes de chaque tableau de bord sur la vraie plateforme.

**Pourquoi pas de « 6 mois » sur la courbe du trader ?** La rentabilité d'une période est calculée par le serveur avec la méthode du portefeuille ; il ne calcule pas 6 mois. La recalculer dans le navigateur donnerait un autre chiffre que celui du portefeuille : la courbe garde alors sa propre période.

**Que se passe-t-il quand un contrôle échoue après une mise en ligne ?** On remet aussitôt les images étiquetées « retour », on corrige avec un test qui reproduit le défaut, puis on remet en ligne. C'est arrivé deux fois pendant la PR 2 (nom du bouton du compte, contraste du rouge), comme le racontent le rapport et le journal.

**Pourquoi le trader a-t-il plus de mots qu'avant, alors que la demande en voulait moitié moins ?** Parce que le Poste de commande demandé réunit sur un écran ce qui était ailleurs : positions, liste de suivi, signal IA, pouls du marché, risque. Ce sont surtout des chiffres et des symboles ; la prose explicative est passée derrière les ⓘ. Les tableaux de bord du formateur et de l'analyste, eux, ont perdu près de 90 % de leurs mots.

**Pourquoi le pouls du marché ne montre-t-il que trois instruments par classe ?** Un pouls dit où ça bouge : les trois plus fortes variations du jour de chaque classe, dans un sens ou dans l'autre, suffisent. La carte entière reste sur Marchés, à un clic (« Tous les marchés »).
