# ADR-037 — Stress testing bancaire

- **Statut :** accepté le 06/11/2026, décisions d'application en autonomie.
- **Exigences concernées :** OBJ-08, OBJ-09, ST-00, ST-BNK-01 à 03, ST-MDL-01 à 07, ST-SCN-01 à 11, ST-RES-01 à 07, XAI-ST-01 à 06, ADM-05.
- **Liens :** ADR-003 (banques islamiques), ADR-020 (jeux de données), `docs/formules.md` (F-ST).

## D1 — Le panel vient de ce que la BCT publie

Le rapport de supervision 2024 donne, tableau par tableau, le bilan et les ratios des 22 banques résidentes, et un chapitre entier sur les 3 banques islamiques. `services/risk-lab/app/data/bct-secteur.csv` garde ces chiffres, chacun avec son tableau et sa page.

| Banque du panel | Origine | Badge |
|---|---|---|
| Banques islamiques tunisiennes (3) | publiée, quelques postes déduits | Comptes publiés |
| Banques conventionnelles tunisiennes (19) | calculée : le secteur moins les islamiques | Calculé |
| 3 banques conventionnelles, 3 islamiques (A, B, C) | fictives, calibrées sur leur type | Synthétique |

- **Pas de table `banks`.** La description vit dans le code et le fichier source, comme les jeux de « Données IA » (ADR-028 D14). Aucun utilisateur n'édite une banque, et un chiffre publié ne se corrige pas à l'écran.
- **Ce qui n'est pas publié est dit :** fonds propres déduits du résultat et du ROE, actifs pondérés déduits du ratio de solvabilité, actifs liquides des banques islamiques pris à la part du secteur. Chaque banque porte ces hypothèses, affichées.
- **Aucune banque réelle n'est nommée** : les profils réels sont des agrégats (ADR-003 §5).
- **Montants en `float` :** une projection n'est jamais comptabilisée (CLAUDE.md §9).

## D2 — Les sensibilités de crédit viennent de vraies données américaines

Les banques tunisiennes n'ont pas d'historique assez long : 3 banques islamiques sur une dizaine d'années, sans crise comparable. Les sensibilités viennent donc de la FDIC : 400 banques tirées par taille, 2001 à 2025, avec les banques disparues pendant la crise.

| Option | Pour | Contre |
|---|---|---|
| **Variation relative, par année, sur le ratio moyen (retenue)** | se transpose d'un système à l'autre : une banque à 15 % de créances ne bouge pas comme une banque à 1 % ; R² de 0,36 | 24 points |
| Variation en points, banque par banque | 6 805 lignes | R² de 0,02 ; ramène 2 points américains à un système dix fois plus chargé |

**Résultat du 06/11/2026 :** +7,5 % de créances classées par point de chômage, -0,9 % par point de croissance.

**Le taux est contraint à zéro.** Sur ces données, il sort avec le mauvais signe : les taux baissent pendant les crises. Sans contrainte, une hausse de taux réduirait les impayés, et un choc plus fort améliorerait la banque. L'effet du taux passe par la marge et les titres.

Le panel et les séries macro sont versionnés (86 Ko, données publiques) : les modèles tournent sans `data/`, en conteneur comme en CI.

## D3 — Un scénario est un écart à la trajectoire de base

Chaque variable donne son écart, année par année. Les huit scénarios de ST-SCN-03 à 10 sont choisis par l'équipe, pas calibrés sur une crise : leurs ordres de grandeur sont dits à l'écran, et l'analyste pourra les modifier (tranche 8c).

## D4 — Une chaîne pure, à bilan statique

Tout le calcul tient dans `domain/stress_chain.py`, sans base ni réseau. **Bilan statique, comme le test de l'EBA :** le résultat de base est distribué, et seul l'écart à ce résultat touche les fonds propres. Sans choc, chaque indicateur garde donc exactement sa valeur de 2024. C'est une propriété testée, pas une convention.

| Mécanisme de l'ADR-003 | Conventionnelle | Islamique |
|---|---|---|
| M1, choc de taux | gap de refixation | la marge des Mourabaha ne bouge pas ; la banque reverse une part aux titulaires (risque commercial déplacé) |
| M2, pertes de crédit | nouveaux impayés × taux de perte | idem, plus Ijara (valeur résiduelle) et « autres financements » traités comme des actions |
| M3, partage des pertes | aucun | les titulaires absorbent leur part, sauf alpha |
| M5, titres | duration | idem pour les sukuk |
| M7, liquidité | retraits liés à la croissance | plus des retraits de dépôts participatifs si le taux monte |

**M4 (formule IFSB de solvabilité) n'est pas appliqué :** la BCT calcule le même ratio pour tous, et l'ADR-003 demande de recopier la formule depuis le texte de l'IFSB. Le ratio publié reste la référence. **M6 (concentration)** attend des données par secteur, que la BCT ne publie pas par groupe de banques.

**Hypothèses de modélisation :** duration de 3 ans, gap de 5 % du bilan, 50 % reversés aux titulaires, alpha de 0,35, et les taux de retraits ne sont pas publiés. Elles sont regroupées dans `StressParameters`, et citées à l'écran. Pertes jamais compensées par un impôt : c'est prudent, et dit.

**Une hausse n'annule pas une perte :** une perte sur titres ne se reprend pas si le taux redescend, et une hausse de marché ne rapporte rien.

## D5 — Zones, capital, résilience

- **Solvabilité :** rouge sous 10 %, le minimum de la BCT (rapport 2024, p. 8). Orange sous 12 %, deux points au-dessus, repère de l'équipe. Les autres seuils sont des repères de lecture, modifiables par l'administrateur (tranche 8g).
- **Besoin en capital :** ce qu'il faut pour revenir à 10 % au pire moment.
- **Score de résilience :** 100 si la solvabilité ne bouge pas, 0 au minimum ou en dessous, proportionnel entre les deux.

## D6 — Scénarios modifiables, rejoués, générés, classés (tranche 8c)

- **Un modèle ne se modifie pas : on en repart.** L'éditeur charge un modèle dans ses curseurs, et l'analyste enregistre le sien. Les modèles et les crises vivent dans le code, ses scénarios en base. Bornes vérifiées par le serveur.
- **Combiner :** jusqu'à 4 scénarios ; leurs chocs s'additionnent année par année.
- **Crises rejouées, avec les vrais chiffres américains :** 2008, COVID-19, hausse des taux de 2022 (Banque mondiale, Réserve fédérale). La croissance se mesure à la moyenne des trois années d'avant ; chômage et taux, à l'année d'avant ; les marchés cumulent les variations publiées. Ni le défaut ni les garanties ne sont repris : ils découlent de la chaîne.
- **Monte Carlo :** 2 000 années tirées avec la covariance historique, par Cholesky, graine fixée. Copule écartée : avec 25 années de données, la queue de distribution ne s'estime pas. Le scénario retenu est le tirage au quantile 95 % de la solvabilité au plus bas.
- **Test inversé :** le gradient de la solvabilité, multiplié par la covariance, donne le sens de choc le plus plausible (une perte donnée au plus court chemin en distance de Mahalanobis). Une dichotomie trouve l'ampleur qui atteint le seuil. Une banque déjà sous le seuil, ou qui résiste à 8 écarts types, reçoit une explication.
- **Plausibilité :** distance de Mahalanobis sur l'année la plus extrême, transformée en indice de 0 à 100. **Ce n'est pas une probabilité**, et l'écran le dit. Défaut, garanties et revenus n'ont pas d'historique public : ils comptent par un repère annuel posé par l'équipe.
- **Classement (ST-SCN-11) :** sévérité pondérée par la plausibilité. Un scénario très grave mais invraisemblable passe après un scénario moins grave et courant.

## D7 — Trois familles comparées sur une vraie crise (tranche 8d)

Régression linéaire, forêt aléatoire et réseau de neurones, face à la référence « rien ne change ». Apprentissage sur les banques américaines jusqu'en 2006, test sur 2007 à 2010. Variables de la banque : celles de l'année d'avant ; macroéconomie : celle de l'année prédite, ce qu'un scénario fournit.

**Résultat du 06/11/2026, créances classées :** RMSE de 2,29 points pour la référence, 2,31 pour la régression, 2,36 pour la forêt, 2,68 pour le réseau. **Aucun modèle ne bat la référence.** Appris sur des années calmes, aucun n'a vu de crise. **ROA :** la forêt fait le mieux (1,51 contre 1,58). L'écran le dit tel quel.

**Pourquoi la chaîne garde la régression, et pas le meilleur modèle :**

| Critère | Régression | Forêt, réseau |
|---|---|---|
| Un choc plus fort ne peut pas améliorer la banque | oui, avec les signes contraints | non garanti |
| Se transpose à des ratios tunisiens dix fois plus élevés | oui : variation relative | non : hors de leur zone d'apprentissage |
| Se vérifie à la main | oui | non |

Le gain de RMSE ne justifierait pas de perdre la monotonie, propriété exigée par le plan de la Phase 8. Les modèles ML servent à comparer et à montrer ce qui pèse, pas à piloter la chaîne.

**scikit-learn plutôt que PyTorch et XGBoost :** le critère demande un réseau et une forêt, et risk-lab n'a pas besoin de plus. Son image reste plus légère que celle d'ai-service. Les trois familles et la référence sont enregistrées dans MLflow.

## D8 — Les résultats : ce que l'écran compare, et comment (tranche 8e)

- **Trajectoires :** une courbe par banque pour l'indicateur choisi, de fin 2024 à la fin du scénario. Six courbes au plus (`docs/02` §3) : au-delà, celles des banques qui bougent le plus, et le sous-titre le dit. Toutes les banques restent dans le tableau de données.
- **Carte de chaleur :** calculée à la demande (`GET /scenarios/heatmaps/{bankCode}`) pour une banque et tous les scénarios, comme le classement. Chaque case donne l'indicateur **au plus mal sur tout le scénario**, pas sa valeur finale : une banque qui passe sous le minimum en année 1 puis remonte a bien franchi le seuil. L'écart à 2024 et la zone sont écrits : la couleur ne fait que souligner. Tableau HTML plutôt que graphique : les valeurs se lisent directement et au lecteur d'écran.
- **Comparaison par type :** moyennes simples des banques de chaque type présentes dans le test, sans pondérer par la taille. La comparaison disparaît si le test ne compte qu'un type.
- **Rapport PDF :** ReportLab, comme pour les backtests (ADR-021 D10). Il reprend le résultat enregistré : un rapport rouvert plus tard donne les mêmes chiffres qu'à l'écran. Réservé à l'auteur du test, comme le résultat lui-même.

**Écarté : ECharts.** Le projet n'a aucun graphique ECharts à ce jour, malgré `CLAUDE.md` §4. Une carte de chaleur en tableau n'en a pas besoin, et ajouter 300 Ko pour cet écran ne se justifie pas.

## D9 — Expliquer par la valeur de Shapley exacte, pas par SHAP sur un modèle (tranche 8f)

| Option | Pour | Contre |
|---|---|---|
| **Shapley exact sur la chaîne de calcul (retenue)** | répond sur le vrai résultat ; aucune approximation ; la somme des barres redonne l'écart ; 128 projections au plus, 2 ms | ne dit rien des modèles comparés en D7 |
| SHAP ou LIME sur un modèle appris | outils du cahier, déjà utilisés en Phase 7 | expliquerait un modèle qui n'alimente pas la chaîne (D7) ; approximation d'un calcul déjà exact |
| Retirer un choc à la fois | une ligne de code | les parts ne s'additionnent pas : chômage et croissance se recouvrent |

**Ce que les joueurs représentent :**

- **XAI-ST-02 :** les chocs du scénario (7 au plus). Un choc absent est retiré sur toutes les années.
- **XAI-ST-03, 05, 06 :** cinq groupes de postes du bilan, plus le modèle de banque quand les deux types diffèrent. La seconde banque est d'abord ramenée à la taille de la première : prendre les fonds propres d'une grande banque et les financements d'une petite n'aurait aucun sens, alors que les ratios ne changent pas avec la taille (test).
- **XAI-ST-04 :** pas de Shapley : les pertes de chaque canal se lisent directement dans la chaîne, et les quatre canaux redonnent la baisse des fonds propres.

**La grandeur expliquée** est l'écart entre la solvabilité de 2024 et son point le plus bas, comme dans la carte de chaleur.

**Rejeu :** l'explication repart des chocs et des sensibilités enregistrés avec le test, pas du scénario courant. Un scénario retiré depuis reste explicable, et un test ancien aussi : rien n'a été ajouté aux résultats gardés. Le calcul est assez rapide pour ne pas être un job.

**Limite dite à l'écran :** ces parts expliquent la chaîne de calcul, donc ses hypothèses (D4). Elles ne disent pas ce qui se passerait dans une vraie banque.

**Écart constaté :** sur « Chocs simultanés », le modèle de banque ne pèse que 0,1 point entre conventionnelles et islamiques. L'écart de 3,6 points vient surtout du bilan (financements, titres). Le partage des pertes avec les déposants et le risque commercial déplacé se compensent presque. Ce résultat dépend des hypothèses alpha et risque commercial déplacé de D4.

## D10 — L'administrateur publie, archive et règle ; il ne réécrit pas l'histoire (tranche 8g)

**Scénarios (ADM-05).** Trois sortes de scénarios cohabitent, et chacune a ses droits :

| Scénario | Publier | Modifier | Archiver | Pourquoi |
|---|---|---|---|---|
| Modèle prédéfini (ST-SCN-03 à 10) | non, il vit dans le code | **non : on en repart** | oui | le plan et les tests s'appuient sur lui ; le réécrire changerait tous les résultats futurs sans trace dans le code |
| Crise rejouée (2008, COVID-19, 2022) | non | **non : on en repart** | oui | ce sont des faits : des chiffres officiels, pas un réglage (règle 19) |
| Scénario partagé | oui | oui | oui | publié par l'administrateur, visible de tous les analystes |
| Scénario d'un analyste | non | non | non | son travail personnel, que l'administration ne voit pas |

**Écarté :** copier les modèles en base pour les rendre modifiables. Une seconde source de vérité, et un modèle qui ne dirait plus ce que son nom annonce.

**Rien n'est supprimé.** Archiver écrit un état (`stress_scenario_states`) : réactiver le change. Un scénario archivé quitte les prochains tests, et les résultats déjà calculés le gardent, car ils portent leurs chocs (D9).

**Seuils (ST-MDL-04).** `stress_thresholds` ne garde que ce que l'administrateur a réglé : une ligne absente laisse le seuil par défaut du code. Le sens (`is_low_bad`) reste dans le code : ce n'est pas un réglage, c'est ce que l'indicateur veut dire. Le serveur refuse un orange atteint après le rouge, comme l'écran.

Le seuil rouge de solvabilité sert aussi de minimum au besoin en capital et au score de résilience (F-ST-10, F-ST-11) : le régler change ces deux résultats, et l'écran le dit.

**Les résultats enregistrés ne bougent pas.** Un test garde les zones calculées avec les seuils de son jour. Une carte de chaleur et un classement, recalculés à chaque lecture, suivent les seuils du moment.

**Alertes :** une banque qui atteint la zone rouge déclenche une alerte en tête du résultat. Pas de notification : un test est lancé par quelqu'un qui regarde son résultat.

**Audit :** cinq actions (`STRESS_SCENARIO_CREATED`, `_UPDATED`, `_ARCHIVED`, `_RESTORED`, `STRESS_THRESHOLD_CHANGED`) écrites dans la même transaction que le changement, livrées par `risk-jobs` à `core-api` (ADR-007 D12), et rangées dans le module Risque du journal.

**ADM-07 :** l'écran des modèles d'IA montre la comparaison du stress testing et permet de la relancer. Rien à activer : la chaîne garde la régression (D7), et l'écran le dit.

