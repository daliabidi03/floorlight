# Rapport — Mission EXT-161 à EXT-180 : un stress testing de niveau professionnel

- **Demande :** [`docs/demandes/2026-11-18-stress-testing-pro.md`](../demandes/2026-11-18-stress-testing-pro.md), enregistrée mot pour mot.
- **Période :** 18/11/2026 (code, tests, documents), puis vérification et mise en ligne la nuit du 19 au 20/11.
- **Branche :** `feature/EXT-161-stress-testing-pro`, partie de `main` 9be5f0cc.
- **Décisions :** [ADR-095](../decisions/ADR-095-stress-testing-professionnel.md), D1 à D5, prises en autonomie, chacune avec ses options et sa raison.
- **Formules :** F-ST-25 à F-ST-31 dans [`docs/formules.md`](../formules.md), chacune avec un exemple calculé à la main et son test.
- **Données :** [`docs/evaluations/stress-testing-donnees.md`](../evaluations/stress-testing-donnees.md).
- **Traçabilité :** EXT-161 à EXT-180 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md).

## 1. Ce que la demande voulait, et ce qui a été fait

| Partie de la demande | Exigences | Ce qui change |
|---|---|---|
| 1. Le principe | EXT-161, 162 | Schéma Banque + Scénario → Moteur → Résultat ; trois origines d'un scénario, chacune en une phrase |
| 2. Les crises | EXT-163, 164 | Onze crises rejouées sur les séries publiées du pays touché, une fiche chacune (récit, causes, effet sur les banques, chiffres sourcés, frise, 3 à 5 références officielles) |
| 3. Les scénarios | EXT-165 à 170 | Cinq scénarios hypothétiques en trois sévérités ; variables liées par des relations estimées (trois retenues sur sept) ; verrou ; graphe ; trajectoires ; part de Shapley en clair |
| 4. Les banques | EXT-171 à 174 | Sept banques cotées sur leurs états financiers (chaque chiffre avec sa page) ; 56 banques de l'EBA stressables et comparées à l'EBA ; fiche de chaque banque |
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
| Banques | deux groupes de la BCT, six banques fictives, résultats de l'EBA en liste | deux groupes, sept banques cotées, trois islamiques fictives ; fiche de chaque banque ; « Notre modèle face à l'EBA » |
| Explications | « Le choc le plus lourd : … » | « Le choc X explique N % de la baisse de solvabilité » ; bulles des termes avec leur repère |
| Rapport PDF | neuf parties | douze : explications, sources des banques testées, validation face à l'EBA, lexique |

Captures « avant » : [`captures/stress-testing-pro/avant/`](captures/stress-testing-pro/avant/) ; mots visibles sur `/stress-testing` (analyste) : 1 306 au bureau, 1 443 sur téléphone, dont 951 et 998 de phrases.

## 3. Données ajoutées, avec leur source

| Données | Source | Date | Conditions |
|---|---|---|---|
| États financiers 2024 de BIAT, BNA, STB, BT, UIB, ATB, UBCI (172 chiffres) et rapports annuels 2024 de quatre d'entre elles (ratio de solvabilité) | CMF, avis des sociétés et rapports annuels | 18/11/2026 | aucune condition affichée ; chiffres avec leur page, PDF non redistribués ; à confirmer avec l'encadrant |
| Séries de 12 pays, 1990 à 2025 | Banque mondiale (WDI), Eurostat, EIA | 18/11/2026 | CC BY 4.0 ; domaine public |
| Bilans de fin 2024 de 63 banques européennes | EBA, transparence 2025 | 31/10/2026 | reproduction avec la source |
| Scénario adverse 2025, pays par pays | ESRB | 18/11/2026 | usage libre, ESRB cité, transformation signalée |

## 4. La validation face à l'EBA, dite telle quelle

Sur 56 banques du stress test européen 2025, stressées par notre chaîne sous le scénario de l'ESRB de leur pays : 11 à un point près de la baisse de CET1 publiée par l'EBA, 24 à deux points ; baisse médiane 4,4 points contre 2,6 ; corrélation des rangs −0,06. **Le bon ordre de grandeur en moyenne, pas le même classement.** Les raisons : une sensibilité du crédit estimée sur les banques américaines, des titres réévalués sans couvertures, pas de risque opérationnel. Une première version, qui comptait les actifs de transaction, désignés et au coût amorti comme titres réévalués, donnait 9,4 points : l'erreur a été trouvée par la comparaison elle-même, et corrigée.

## 5. Tests (18/11, 22 h 40)

- risk-lab : 349 tests unitaires et 92 d'intégration ; ruff, mypy stricts.
- Web : 1 708 tests Vitest ; ESLint, Prettier, tsc.
- core-api : tests de Dali, dont le rejeu de la mesure réelle, verts après la régénération du corpus.
- Contrôles d'infrastructure (matrice, corpus) : 54 verts.
- Exemples à la main : moindres carrés, déduction et verrou (F-ST-28), parts de Shapley (F-ST-29), profil d'une banque cotée et produit net bancaire refait pour chaque banque (F-ST-30), écart cumulé à la base et corrélation des rangs avec ex aequo (F-ST-31).

## 6. Décisions prises seul (ADR-095)

| | Décision |
|---|---|
| D1 | Le principe d'abord, en un schéma ; trois origines d'un scénario |
| D2 | Seulement les crises que les chiffres publics montrent ; 1987 écarté ; 2023 rejouée comme une crise de liquidité |
| D3 | Des relations estimées, retenues si significatives et du signe attendu ; les autres montrées avec leur raison |
| D4 | Sept banques cotées, chaque chiffre lu, calculé ou estimé ; les banques conventionnelles fictives retirées du panel, lisibles pour les tests passés |
| D5 | Les banques de l'EBA sous le scénario de l'EBA, comparées à l'EBA ; hors du panel tunisien |

Erreurs trouvées en chemin et corrigées à leur cause : un test Vitest rouge sur `main` (titre de l'écran Dali) ; les unités des chocs figées côté web ; les montants en euros écrits en dinars ; la corrélation des rangs sans ex aequo ; une fiche de formule qui détournait une réponse de Dali (rejeu C31.1).

## 7. Vérification et mise en ligne (nuit du 19 au 20/11)

Cette partie s'écrit après la nuit du 19 au 20/11 : construction des images (risk-lab, risk-jobs, core-api pour le corpus de Dali, web), mise en ligne conteneur par conteneur avec étiquette de retour, `task test:e2e:stack` complet, Lighthouse sur téléphone des écrans du stress testing (cible 90, accessibilité 100), captures « après » et mots visibles, fusion seulement si tout est vert.

## 8. Ce qui reste, avec la raison

- **Ratio de solvabilité de la BT et de l'ATB** : le rapport annuel de la BT n'est pas au CMF, celui de l'ATB ne le donne pas ; les cinq autres sont publiés.
- **Quatre banques cotées absentes** (Attijari, Amen, BH, Wifack) : leurs états 2024 ne sont pas au CMF sous le même nom de fichier.
- **Licence des états financiers du CMF** : à confirmer avant toute diffusion publique.
- **Deux limites du modèle vues sur une vraie banque** : les créances classées croissent en proportion de leur niveau de départ (la BNA, à 22,5 %, perd presque tout son capital sous une récession sévère) ; le ROE n'a plus de sens quand les fonds propres approchent de zéro.
- **L'histoire de démonstration** reste sur la banque fictive C, par choix (ADR-095 D4) : aucune vraie banque n'est montrée « fragile » sur un chiffre estimé.
