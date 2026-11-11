# ADR-057 — Un stress testing qui s'explique lui-même : vraies années, guide, sources, rapport

- **Statut :** accepté le 11/11/2026, décisions prises en autonomie (programme de la semaine, lot D).
- **Exigences :** EXT-69, EXT-70, EXT-71, EXT-72 ; renforce ST-SCN-01, ST-BNK-01 à 03, ST-MDL-01 à 07, ST-RES-01 à 07, ADM-05.
- **Liens :** [ADR-037](ADR-037-stress-testing-bancaire.md) (la chaîne et les modèles), [ADR-003](ADR-003-banques-non-conventionnelles.md), [ADR-056](ADR-056-references-de-design.md).

## Contexte

La demande : que le site réponde lui-même à chaque question sur le stress testing (pourquoi, quels indicateurs, quelles variables, les données, les banques, les modèles), avec des schémas et peu de texte ; les vraies années au lieu de « année 1 » ; l'écran des scénarios et des seuils dans la section Stress testing, avec la source de chaque valeur ; un rapport PDF très détaillé.

## D1 — Les vraies années viennent de l'API

| Option | Pour | Contre |
|---|---|---|
| **L'API dit l'année de départ et les années (`baseYear`, `years`, `breachYear`), retenue** | une seule source : `BASE_YEAR` du panel (les bilans de fin 2024, dernière année publiée par la BCT) ; le jour où la BCT publie 2025, tout suit | quelques champs de plus dans le contrat |
| L'interface ajoute 2024 au rang de l'année | rien à changer côté serveur | une donnée codée dans l'interface (règle d'or 15), fausse dès la prochaine année |

Un résultat enregistré avant le changement n'a pas d'année de départ : il part de 2024, ce qui était vrai. Les champs qui ont une valeur par défaut sont déclarés présents dans le contrat (`json_schema_serialization_defaults_required`) : le client généré ne les croit pas facultatifs.

## D2 — Le guide est écrit une fois, dans le risk-lab

Les réponses (pourquoi chaque indicateur, chaque variable et ce qu'elle touche, d'où viennent les valeurs de chaque scénario, l'origine de chaque seuil, le choix des banques, les modèles, les limites) vivent dans `domain/stress_guide.py`. L'onglet « Comprendre » (`GET /api/v1/risk-lab/stress-guide`), l'écran des scénarios et des seuils et le rapport PDF lisent les mêmes phrases : ils ne peuvent pas se contredire. Le guide ajoute ce qui est vivant : les seuils en vigueur, les scénarios en service, les valeurs de départ des deux groupes de banques et les coefficients appris.

**Exactitude :** une hausse des taux ne passe pas par les impayés. Sa sensibilité est fixée à zéro (son signe sort faux dans l'historique, ADR-037 D2) : le guide le dit, et la variable « Taux d'intérêt » ne touche que la marge, les titres et les retraits.

## D3 — Seuils : une règle ou un repère, dit tel quel

Seule la solvabilité suit une règle de la BCT (minimum de 10 %, circulaire 2018-06, vérifié dans le rapport de supervision de 2024). Les six autres seuils sont des repères de lecture, réglables par l'administrateur : l'écran le dit, plutôt que de les présenter comme des normes. Les valeurs de départ (secteur conventionnel calculé d'après la BCT, banques islamiques publiées par la BCT) sont affichées à côté, pour qu'on juge le repère.

## D4 — Les banques : des groupes publiés, des banques fictives, des sites officiels

Le panel reste celui d'ADR-037 : deux groupes publiés par la BCT, six banques fictives. Les trois banques islamiques que le rapport de la BCT réunit (Banque Zitouna, Al Baraka Bank Tunisia, Wifak International Bank) sont nommées avec leur site officiel ; leurs chiffres ne sont jamais montrés un par un, la BCT ne les publiant qu'ensemble.

## D5 — « Scénarios de stress et seuils » dans la section Stress testing

Nouvelle adresse `/stress-testing/scenarios-and-thresholds`, dans le groupe Risk Lab de la navigation ; l'ancienne (`/admin/stress-scenarios`) redirige. L'écran garde sa permission (`stress_scenario:manage`) : seul l'emplacement change. Un scénario publié par l'administration a désormais son propre groupe dans le formulaire (« Publiés pour tous »), plutôt que d'être mêlé aux modèles.

## D6 — Le rapport PDF

ReportLab, polices standard (vrai texte, sans police à embarquer), en trois fichiers courts : mise en page, dessins (chaîne de calcul, trajectoires de solvabilité avec le minimum), parties. Dix pages pour huit banques : synthèse, pourquoi et calcul, scénario en vraies années et ses sources, chaque banque avec ses zones colorées et nommées, indicateurs et seuils, données et sites officiels, modèles et hypothèses, limites. Les zones sont écrites en toutes lettres : la couleur ne fait que les souligner.

## D7 — Images des scénarios

Une image d'archive par scénario (EXT-64, reporté du lot C) : une scène de l'histoire des marchés proche de la crise (le parquet de Toronto en 1937 pour la récession, Wall Street en 1929 pour la chute des marchés…). Le choix de l'image est de la présentation : il reste dans l'interface.
