# Stress testing : notre modèle face à l'EBA, avant et après recalage (EXT-173)

19/11/2026 · branche `feature/EXT-161-stress-testing-pro` · demande : [`docs/demandes/2026-11-19-banques-cotees-et-validation-eba.md`](../demandes/2026-11-19-banques-cotees-et-validation-eba.md) · décision : [ADR-095 D7](../decisions/ADR-095-stress-testing-professionnel.md) · formules : F-ST-31, F-ST-32 ([formules.md](../formules.md)) · code : `services/risk-lab/app/domain/eba_channels.py`, `services/risk-lab/app/ml/eba_recalibration.py`

## 1. La question

Sur les 56 banques du stress test européen 2025 que notre chaîne peut stresser, la baisse médiane du CET1 est du bon ordre de grandeur (4,4 points pour nous, 2,6 pour l'EBA), mais le **classement** ne l'est pas : corrélation des rangs **−0,06** (la demande citait 0,04 ; la valeur mesurée sur la branche, au centième, est −0,06). Notre chaîne voit chaque banque à travers les mêmes sensibilités, estimées sur les banques américaines : elle ne sait pas ce qui distingue une banque d'une autre.

Peut-on mieux différencier les banques avec ce qu'elles publient de leurs expositions, **sans tricher**, c'est-à-dire sans juger une banque avec un modèle qui a vu sa réponse ?

## 2. Ce qui entre, et ce qui n'entre pas

**Entre** : les expositions de fin 2024 publiées dans l'exercice de transparence 2025 de l'EBA, et le scénario adverse de l'ESRB, publié le 20/01/2025, avant les résultats.

| Donnée | Fichier de l'EBA | Lignes |
|---|---|---|
| Crédit par catégorie (entreprises, immobilier résidentiel, autre détail ; méthodes standard et IRB) | `tr_cre.csv` | 2520501, 2520502, 2520505 |
| Titres souverains à la juste valeur hors transaction, par pays émetteur et tranche d'échéance | `tr_sov.csv` | 2520813, 2520814 |
| Actifs pondérés des risques de marché et opérationnel | `tr_oth.csv` | 2520210, 2520215 |
| Résultat avant provisions 2024, actifs pondérés, CET1 | `tr_oth.csv` (déjà dans `eba-banks.csv`) | F-ST-31 |

Source : <https://www.eba.europa.eu/assets/TE2025/Full_database/883401/> (récupéré le 19/11/2026 pour `tr_cre.csv` et `tr_sov.csv`, empreintes dans le manifeste local) ; reproduction autorisée avec mention de la source. Extrait versionné : `services/risk-lab/app/data/eba-exposures.csv` (923 lignes, 62 banques du stress test), écrit par `app.commands.build_eba_panel`.

**N'entre pas** : rien de la base des résultats du stress test (`TRA_OTH.csv`) en dehors de la baisse publiée elle-même, qui est la cible. Ni pertes de crédit projetées, ni revenus projetés, ni actifs pondérés projetés : ce serait lire la réponse avant de la prédire.

## 3. La méthode, fixée avant tout calcul

Neuf **canaux** par banque (F-ST-32) : notre baisse ; crédit aux entreprises × recul du PIB ; immobilier résidentiel × baisse des prix du logement ; autre détail × hausse du chômage ; titres souverains × durée × hausse des taux longs de l'émetteur ; risque de marché × baisse des actions ; part du risque opérationnel ; résultat avant provisions sur trois ans, en déduction ; part des modèles internes.

**Recalage** : baisse EBA ≈ a + Σ wₖ × canalₖ, moindres carrés à poids **positifs ou nuls** (une exposition ne protège pas d'un choc ; le résultat avant provisions entre déjà en négatif).

**Validation**, toujours sur des banques que le modèle ajusté n'a pas vues :

| Découpage | Calibré sur | Jugé sur |
|---|---|---|
| Cinq blocs (principal, celui de l'écran) | quatre blocs de banques rangées par LEI | le cinquième |
| Une banque à la fois | 55 banques | la 56ᵉ |
| Un pays à la fois | toutes les banques des 16 autres pays | les banques du pays |
| Une moitié | les banques de rang pair | celles de rang impair (28) |

Le test `test_a_bank_is_never_judged_by_a_model_that_saw_its_answer` le prouve : changer la baisse publiée d'une banque ne change pas sa propre prédiction.

## 4. Le résultat, avant et après

| Validation | Corrélation des rangs | Écart moyen (points) | À un point près | À deux points près | Baisse médiane |
|---|---|---|---|---|---|
| Cinq blocs | −0,06 → **0,69** | 2,61 → **0,95** | 11 → **31** sur 56 | 24 → **51** | 4,39 → 3,01 (EBA 2,64) |
| Une banque à la fois | −0,06 → **0,73** | 2,61 → **0,90** | 11 → **36** | 24 → **52** | 4,39 → 2,85 |
| Un pays à la fois | −0,06 → **0,70** | 2,61 → **0,96** | 11 → **35** | 24 → **49** | 4,39 → 2,81 |
| Une moitié (28 banques) | −0,11 → **0,72** | 2,33 → **0,91** | 4 → **16** sur 28 | 14 → **26** | 4,34 → 3,41 |

« Avant » : notre chaîne seule, sans recalage. « Après » : le recalage, jugé hors échantillon. Le gain tient sous les quatre découpages, y compris quand un pays entier est mis de côté.

## 5. D'où vient le gain : l'ablation, dite telle quelle

Le même recalage, sur une partie des canaux (cinq blocs) :

| Canaux | Corrélation des rangs | Écart moyen |
|---|---|---|
| Notre chaîne seule, recalée | −0,20 | 1,42 |
| Les expositions, **sans** le résultat avant provisions | **0,15** | 1,31 |
| Le résultat avant provisions et notre chaîne | 0,73 | 0,96 |
| Tous les canaux (retenu) | 0,69 | 0,95 |

**Le classement vient surtout du résultat avant provisions**, c'est-à-dire de ce que la banque gagne pendant trois ans pour absorber ses pertes. Les expositions seules ne classent presque pas les banques (0,15). Ajoutées au résultat, elles réduisent un peu l'écart en validation banque par banque (0,90 contre 0,97 pour le résultat et la chaîne seuls, mesuré pendant l'exploration, § 6) sans améliorer la corrélation des rangs. C'est le résultat honnête : les canaux d'exposition, tels que nous savons les construire à partir des tableaux publiés, différencient moins les banques que leur rentabilité.

**Poids ajustés sur les 56 banques** (constante 4,11 points) :

| Canal | Poids | Lecture |
|---|---|---|
| Résultat avant provisions | 0,276 | un point de résultat sur trois ans réduit la baisse de 0,28 point |
| Risque de marché | 0,387 | par point de (part des actifs pondérés de marché × baisse des actions) |
| Autre détail | 0,296 | par point de (part du crédit × hausse du chômage) |
| Souverains | 0,268 | 27 % de la perte de réévaluation sans couverture se retrouve dans la baisse de l'EBA |
| Notre chaîne | 0,081 | notre propre baisse ne pèse presque plus |
| Entreprises | 0,015 | presque rien |
| Immobilier résidentiel, opérationnel, modèles internes | 0 | à leur borne : la donnée aurait voulu un signe contraire à la théorie |

## 6. Ce qui a été essayé avant le choix, publié aussi

Une exploration a précédé le code (script hors dépôt, mêmes données, mêmes découpages) :

| Variante | Cinq blocs | Une banque | Pourquoi écartée |
|---|---|---|---|
| A : tous les canaux, moindres carrés libres | 0,65 ; 1,07 | 0,72 ; 0,94 | des poids de signe contraire à la théorie (immobilier −0,011, opérationnel −0,035) |
| B : cinq canaux, libres | 0,68 ; 1,14 | 0,73 ; 1,03 | autres signes contraires (détail −0,255, souverains −0,092) : surajusté |
| C : notre chaîne seule, recalée | −0,22 ; 1,42 | −0,96 ; 1,46 | ne classe pas |
| **Retenu : tous les canaux, poids positifs ou nuls** | **0,69 ; 0,95** | **0,73 ; 0,90** | les signes de la théorie, le meilleur écart |

(Corrélation des rangs ; écart moyen en points.) Aucune variante n'a été choisie sur la seule meilleure corrélation : le choix final est celui fixé par la théorie (poids positifs), et ses chiffres sont publiés même s'ils ne sont pas les plus hauts de l'ablation.

## 7. Les banques les plus mal prédites (cinq blocs)

| Banque | Pays | EBA | Notre chaîne | Recalée | Une raison plausible |
|---|---|---|---|---|---|
| Volkswagen Financial Services AG | DE | 2,8 | 1,4 | 5,8 | banque captive d'un constructeur : peu de résultat rapporté aux actifs pondérés, crédit auto hors de nos catégories |
| Länsförsäkringar Bank AB | SE | 1,3 | 5,7 | 4,2 | banque hypothécaire de détail : notre chaîne et le recalage surestiment le crédit |
| Landesbank Baden-Württemberg | DE | 7,1 | 4,9 | 4,4 | risque de marché et immobilier commercial plus lourds que ce que nos canaux voient |
| OP Osuuskunta | FI | 5,0 | 2,4 | 2,6 | groupe coopératif bancassureur : l'assurance n'est pas dans nos canaux |
| HSBC Continental Europe | FR | 6,6 | 4,6 | 4,5 | activité de marché, filiale d'un groupe : sous-estimée |

## 8. Limites

- **56 banques, 9 canaux** : peu de données pour beaucoup de poids. Les poids à zéro sont un signe de cette limite ; la validation hors échantillon est là pour ne pas s'en raconter.
- **Durées approchées** : milieu de chaque tranche d'échéance, sans coupon ni couverture ; un plafond, que le poids de 0,27 réduit.
- **Pas d'immobilier commercial, pas d'assurance, pas de crédit auto** : les catégories publiées ne les isolent pas.
- **Le recalage s'applique aux banques européennes seulement.** Ses poids viennent des résultats de l'EBA : les appliquer aux banques tunisiennes serait prêter aux banques tunisiennes les méthodes de l'EBA. Leurs stress tests restent ceux de notre chaîne, et l'écran le dit.

## 9. Où le voir

- Écran : `/stress-testing`, onglet **Banques**, carte « Notre modèle face à l'EBA » : bouton **Avant : notre chaîne** / **Après : recalée** (chiffres clés et nuage de points), tableau de validation, ablation et poids sous « D'où vient le gain, et sa limite », colonne « Recalée » dans les données.
- API : `GET /api/v1/risk-lab/supervisory-comparisons`, champ `recalibration`, et `recalibratedDepletion` par banque.
- Rapport PDF d'un stress test : partie 9, « Recalée sur les expositions publiées ».
- Tests : `test_eba_channels.py` (canaux à la main), `test_eba_recalibration.py` (poids positifs, absence de fuite, chiffres de ce document au centième).
