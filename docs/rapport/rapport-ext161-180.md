# Rapport — Mission EXT-161 à EXT-180 : un stress testing de niveau professionnel

- **Demande :** [`docs/demandes/2026-11-18-stress-testing-pro.md`](../demandes/2026-11-18-stress-testing-pro.md), enregistrée mot pour mot.
- **Période :** 18/11/2026 (code, tests, documents), 19/11/2026 en journée (cinq banques cotées de plus, recalage face à l'EBA, demande [`docs/demandes/2026-11-19-banques-cotees-et-validation-eba.md`](../demandes/2026-11-19-banques-cotees-et-validation-eba.md)), puis vérification et mise en ligne la nuit du 19 au 20/11.
- **Branche :** `feature/EXT-161-stress-testing-pro`, partie de `main` 9be5f0cc.
- **Décisions :** [ADR-095](../decisions/ADR-095-stress-testing-professionnel.md), D1 à D7, prises en autonomie, chacune avec ses options et sa raison.
- **Formules :** F-ST-25 à F-ST-32 dans [`docs/formules.md`](../formules.md), chacune avec un exemple calculé à la main et son test.
- **Données :** [`docs/evaluations/stress-testing-donnees.md`](../evaluations/stress-testing-donnees.md) ; validation face à l'EBA, avant et après recalage : [`docs/evaluations/stress-testing-validation-eba.md`](../evaluations/stress-testing-validation-eba.md).
- **Traçabilité :** EXT-161 à EXT-180 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md).

## 1. Ce que la demande voulait, et ce qui a été fait

| Partie de la demande | Exigences | Ce qui change |
|---|---|---|
| 1. Le principe | EXT-161, 162 | Schéma Banque + Scénario → Moteur → Résultat ; trois origines d'un scénario, chacune en une phrase |
| 2. Les crises | EXT-163, 164 | Onze crises rejouées sur les séries publiées du pays touché, une fiche chacune (récit, causes, effet sur les banques, chiffres sourcés, frise, 3 à 5 références officielles) |
| 3. Les scénarios | EXT-165 à 170 | Cinq scénarios hypothétiques en trois sévérités ; variables liées par des relations estimées (trois retenues sur sept) ; verrou ; graphe ; trajectoires ; part de Shapley en clair |
| 4. Les banques | EXT-171 à 174 | Onze banques cotées sur leurs états financiers (chaque chiffre avec sa page), dont Wifak Bank, islamique ; la BTE montrée non testée, avec sa raison ; 56 banques de l'EBA stressables, comparées à l'EBA, puis recalées sur leurs expositions et jugées hors échantillon ; fiche de chaque banque |
| 5. Le lancement | EXT-175, 176 | Préparation étape par étape, redirection vers l'espace de résultats, notification, reprise après avoir quitté la page |
| 6. Les explications | EXT-177 | Une bulle par terme technique, un repère d'importance par indicateur, moins de texte visible |
| 7. Le rapport | EXT-178 | Rapport PDF en douze parties, lexique compris |
| 8. Preuves | EXT-179, 180 | Tests, évaluation des données, captures, guide, matrice, journal, corpus de Dali, ce rapport |

## 2. Écran par écran

| Écran | Avant (main 9be5f0cc) | Après |
|---|---|---|
| Comprendre | le calcul en quatre étapes | le principe en un schéma, les trois origines d'un scénario |
| Lancer un test | scénarios en une liste, chocs en tableau | scénarios rangés par origine ; trajectoires sur trois ans ; banques cotées et européennes ; préparation en quatre étapes |
| Résultats | sous le formulaire | un espace à lui, `/stress-testing/results/:runId`, ouvert dès que le test est prêt, et depuis Mes analyses et la fiche d'une banque |
| Scénarios | curseurs indépendants | graphe des liens ; les variables déduites suivent les causes, « Déduite » se décoche pour les fixer |
| Crises | — | onglet nouveau : onze crises, fiche au clic |
| Banques | deux groupes de la BCT, six banques fictives, résultats de l'EBA en liste | deux groupes, onze banques cotées, trois islamiques fictives ; « Cotées, non testées » (BTE) ; fiche de chaque banque ; « Notre modèle face à l'EBA », avant et après recalage |
| Explications | « Le choc le plus lourd : … » | « Le choc X explique N % de la baisse de solvabilité » ; bulles des termes avec leur repère |
| Rapport PDF | neuf parties | douze : explications, sources des banques testées, validation face à l'EBA, lexique |

Captures « avant » : [`captures/stress-testing-pro/avant/`](captures/stress-testing-pro/avant/) ; mots visibles sur `/stress-testing` (analyste) : 1 306 au bureau, 1 443 sur téléphone, dont 951 et 998 de phrases.

## 3. Données ajoutées, avec leur source

| Données | Source | Date | Conditions |
|---|---|---|---|
| États financiers 2024 de douze banques cotées (BIAT, BNA, STB, BT, UIB, ATB, UBCI, Attijari, Amen, BH, Wifak, BTE : 284 chiffres) et rapports annuels 2024 (ratio de solvabilité de six d'entre elles) | CMF, avis des sociétés et rapports annuels | 18 et 19/11/2026 | aucune condition affichée ; chiffres avec leur page, PDF non redistribués ; à confirmer avec l'encadrant |
| Séries de 12 pays, 1990 à 2025 | Banque mondiale (WDI), Eurostat, EIA | 18/11/2026 | CC BY 4.0 ; domaine public |
| Bilans de fin 2024 de 63 banques européennes | EBA, transparence 2025 | 31/10/2026 | reproduction avec la source |
| Scénario adverse 2025, pays par pays | ESRB | 18/11/2026 | usage libre, ESRB cité, transformation signalée |
| Expositions de fin 2024 : crédit par catégorie, dette souveraine par pays émetteur | EBA, transparence 2025 (`tr_cre.csv`, `tr_sov.csv`) | 19/11/2026 | reproduction avec la source |

## 4. La validation face à l'EBA, dite telle quelle

Sur 56 banques du stress test européen 2025, stressées par notre chaîne sous le scénario de l'ESRB de leur pays : 11 à un point près de la baisse de CET1 publiée par l'EBA, 24 à deux points ; baisse médiane 4,4 points contre 2,6 ; corrélation des rangs −0,06. **Le bon ordre de grandeur en moyenne, pas le même classement.** Les raisons : une sensibilité du crédit estimée sur les banques américaines, des titres réévalués sans couvertures, pas de risque opérationnel. Une première version, qui comptait les actifs de transaction, désignés et au coût amorti comme titres réévalués, donnait 9,4 points : l'erreur a été trouvée par la comparaison elle-même, et corrigée.

**Le recalage du 19/11/2026** (F-ST-32, ADR-095 D7). Neuf canaux tirés des expositions publiées de fin 2024 (crédit par catégorie, souverains par émetteur, risques de marché et opérationnel, résultat avant provisions, notre propre baisse), des poids positifs ou nuls, une liste fixée avant tout calcul, et chaque banque jugée par un modèle ajusté sans elle :

| Validation | Corrélation des rangs | Écart moyen | À un point près |
|---|---|---|---|
| Cinq blocs (écran) | −0,06 → **0,69** | 2,6 → **0,95** | 11 → **31** sur 56 |
| Une banque à la fois | −0,06 → **0,73** | 2,6 → **0,90** | 11 → **36** |
| Un pays à la fois | −0,06 → **0,70** | 2,6 → **0,96** | 11 → **35** |
| Une moitié (28 banques) | −0,11 → **0,72** | 2,3 → **0,91** | 4 → **16** sur 28 |

**Le gain vient surtout du résultat avant provisions** : les expositions seules donnent 0,15. Dit tel quel à l'écran, dans le rapport PDF et dans l'évaluation, avec les variantes essayées et écartées et les cinq banques les plus mal prédites. Le recalage ne s'applique qu'aux banques européennes.

## 5. Tests (19/11, 16 h)

- risk-lab : 375 tests unitaires et 92 d'intégration ; ruff, mypy stricts (18/11 : 350 et 92).
- Web : 1 725 tests Vitest ; ESLint, Prettier, tsc (18/11 : 1 708, puis 1 721 après le rebase sur `main`).
- Bibliothèque de données : 33 tests.
- core-api : tests de Dali, dont le rejeu de la mesure réelle, verts après la régénération du corpus.
- Contrôles d'infrastructure (matrice, corpus) : 54 verts.
- Exemples à la main : moindres carrés, déduction et verrou (F-ST-28), parts de Shapley (F-ST-29), profil d'une banque cotée et produit net bancaire refait pour chaque banque (F-ST-30), écart cumulé à la base et corrélation des rangs avec ex aequo (F-ST-31), canaux d'exposition et recalage exact sur des banques fictives (F-ST-32).
- Contre la triche : changer la baisse publiée d'une banque ne change pas sa propre prédiction (cinq blocs, une banque, un pays).

## 6. Décisions prises seul (ADR-095)

| | Décision |
|---|---|
| D1 | Le principe d'abord, en un schéma ; trois origines d'un scénario |
| D2 | Seulement les crises que les chiffres publics montrent ; 1987 écarté ; 2023 rejouée comme une crise de liquidité |
| D3 | Des relations estimées, retenues si significatives et du signe attendu ; les autres montrées avec leur raison |
| D4 | Sept banques cotées, chaque chiffre lu, calculé ou estimé ; les banques conventionnelles fictives retirées du panel, lisibles pour les tests passés |
| D5 | Les banques de l'EBA sous le scénario de l'EBA, comparées à l'EBA ; hors du panel tunisien |
| D6 | Cinq banques cotées de plus ; la BTE, au ratio publié négatif, montrée sans être stressée ; Wifak Bank avec ses dépôts participatifs |
| D7 | Recalage à poids positifs sur les expositions publiées, jugé hors échantillon sous quatre découpages ; ablation publiée |

Erreurs trouvées en chemin et corrigées à leur cause : un test Vitest rouge sur `main` (titre de l'écran Dali) ; les unités des chocs figées côté web ; les montants en euros écrits en dinars ; la corrélation des rangs sans ex aequo ; une fiche de formule qui détournait une réponse de Dali (rejeu C31.1). Le 19/11 : les « quatre banques absentes du CMF » du 18/11 y étaient sous un autre nom de fichier ; la phrase du recalage citait d'abord la mauvaise ablation (corrigé avant tout commit, chaque ablation porte maintenant un nom) ; deux classes de couleur inexistantes dans un nouveau composant, remplacées par celles du design system.

## 7. Vérification et mise en ligne (nuit du 19 au 20/11)

Prévu : construction des images (risk-lab, risk-jobs, core-api pour le corpus de Dali, web), mise en ligne conteneur par conteneur avec étiquette de retour, `task test:e2e:stack` complet, Lighthouse sur téléphone des écrans du stress testing (cible 90, accessibilité 100), captures « après » et mots visibles, fusion seulement si tout est vert.

**État au 19/11, 19 h 40 : non exécuté, faute d'espace disque.** Après le nettoyage autorisé (artefacts régénérables ignorés du dépôt, cache de construction de plus de 48 h, images orphelines), le Mac avait 8,35 Go libres (7,90 avant) et le disque de Docker 6,5 Go ; la règle demande 15 Go avant chaque famille d'images. Les étiquettes de retour `retour-ext161` sont posées sur les images exactes en service (risk-lab, risk-jobs, core-api, web). Rien n'a été construit ni mis en ligne : la plateforme en service est celle d'avant, et la PR #69 n'est pas fusionnée. Le code de la branche reste vérifié par ses tests (partie 5), pas encore sur la plateforme réelle.

## 8. Ce qui reste, avec la raison

- **Ratio de solvabilité de la BT, de l'ATB et d'Amen Bank** : le rapport annuel de la BT n'est pas au CMF, ceux de l'ATB et d'Amen Bank ne le donnent pas ; les huit autres sont publiés.
- **Le recalage face à l'EBA** classe mieux les banques surtout grâce au résultat avant provisions ; des canaux plus fins (immobilier commercial, couvertures de taux, assurance) demanderaient des données que l'EBA ne publie pas banque par banque.
- **Licence des états financiers du CMF** : à confirmer avant toute diffusion publique.
- **Deux limites du modèle vues sur une vraie banque** : les créances classées croissent en proportion de leur niveau de départ (la BNA, à 22,5 %, perd presque tout son capital sous une récession sévère) ; le ROE n'a plus de sens quand les fonds propres approchent de zéro.
- **L'histoire de démonstration** reste sur la banque fictive C, par choix (ADR-095 D4) : aucune vraie banque n'est montrée « fragile » sur un chiffre estimé.
