# ADR-038 — Module d'actuariat

- **Statut :** accepté le 06/11/2026 (autonomie de phase, CLAUDE.md §14).
- **Exigences concernées :** ACT-00 à ACT-04, XAI-00.
- **Liens :** `docs/formules.md` F-ACT-*, `services/risk-lab/app/data/README.md`, ADR-001, ADR-002 D8.

## Contexte

Le sujet demande de modéliser des produits d'assurance, d'estimer les primes, les marges de prime, la survenance des sinistres et les provisions. Tout vit dans `risk-lab`, avec la permission `actuarial:use` (ANALYST et ADMIN).

## D1 — Six tranches verticales

| Tranche | Contenu | Exigences |
|---|---|---|
| 9a | produits d'assurance, contrats de référence | ACT-00 (produit) |
| 9b | tarification : choix des variables et de l'algorithme, comparaison, calculateur expliqué | ACT-01 |
| 9c | marges et ratio sinistres sur primes, simulation « et si » | ACT-02 |
| 9d | sinistralité : probabilité, calibration, explication | ACT-03 |
| 9e | provisionnement : triangles, Chain-Ladder, Mack, Bornhuetter-Ferguson | ACT-04 |
| 9f | Monte Carlo et ruine, Mes analyses, rituel | ACT-00 (simulation) |

## D2 — freMTPL2 : un échantillon versionné, et un traitement écrit

| Option | Pour | Contre |
|---|---|---|
| **100 000 contrats tirés au hasard, 0,9 Mo dans le dépôt (retenue)** | aucun téléchargement en CI ni en conteneur ; 2 secondes pour entraîner ; même approche que le panel de banques (ADR-037 D2) | moins précis que le jeu entier |
| Jeu entier, 7,5 Mo dans le dépôt | précision maximale | gros fichier dans git, interdit par CLAUDE.md §10 |
| Téléchargement au démarrage | dépôt léger | plateforme dépendante d'OpenML |

**Le jeu a des défauts connus,** relevés par ses contrôles de qualité. Le traitement suit celui de l'exemple de référence de scikit-learn, et chaque règle est affichée à l'écran :

| Défaut | Ampleur | Traitement | Pourquoi |
|---|---|---|---|
| Sinistres déclarés sans aucun montant | 9 116 contrats sur 34 060 | le contrat repasse à zéro sinistre | la loi du coût moyen exige un montant positif ; fréquence et coût restent cohérents |
| Exposition au-delà d'un an | 1 224 contrats | plafonnée à 1 an | le jeu décrit des contrats observés un an au plus |
| Jusqu'à 16 sinistres sur un contrat | quelques cas | plafonné à 4 | valeurs très éloignées, qui pèseraient sur toute la fréquence |
| Montants jusqu'à 4 millions d'euros | très rares | plafonné à 200 000 EUR par contrat | un seul sinistre dominerait un échantillon de 100 000 contrats |
| Sinistres sans contrat | 195 | écartés par la jointure | aucune variable à leur associer |

**Conséquence assumée :** la fréquence (7,6 %) et la prime pure (149 EUR) mesurent ce jeu traité, pas le risque automobile français en général. Plafonner les gros sinistres retire de la charge : le chargement doit le couvrir.

**Les triangles de la CAS restent sur le poste :** leurs conditions interdisent la reproduction et la diffusion.

## D3 — Un produit appartient à son auteur

Les conditions d'un produit sont des montants en `numeric`, et des chargements en parts du tarif. Un produit s'archive et ne se supprime pas : une analyse peut le citer.

**Tarif et devise :** les modèles apprennent sur des contrats automobiles en euros. Un tarif ne se calcule donc que pour un produit de la branche automobile en euros : convertir ou transposer ferait croire à une précision qui n'existe pas. Un produit d'une autre branche ou d'une autre devise reste utilisable pour la simulation de ruine, avec ses propres hypothèses.

## D4 — Tarifer : trois algorithmes, une référence, un modèle refait à la demande (tranche 9b)

**Trois choix pour l'utilisateur,** avec les variables qu'il retient : GLM (Poisson pour la fréquence, Gamma pour le coût), GLM Tweedie sur la prime pure, gradient boosting (fréquence et coût). Le GLM découpe les âges en tranches : leur effet n'est pas droit.

**Résultat du 06/11/2026, 20 000 contrats mis de côté :**

| Tarif | Déviance de la prime | Déviance de la fréquence | Déviance du coût | Gini |
|---|---|---|---|---|
| Prime unique (référence) | 34,09 | 0,472 | 1,397 | 0 |
| GLM | 33,62 | 0,454 | **1,504** | 0,313 |
| GLM Tweedie | 33,53 | non mesurée | non mesurée | 0,324 |
| Gradient boosting | 33,38 | 0,455 | 1,379 | 0,374 |

**Ce que ce tableau dit honnêtement :** tous les tarifs battent la prime unique. Mais sur le coût moyen seul, le GLM fait **moins bien** que la référence : 3 200 sinistres pour plus de 70 paramètres. L'écran le dit. Le coût moyen de ce jeu se prédit mal, ce que la littérature constate aussi : presque tout le gain vient de la fréquence.

**Le modèle n'est pas gardé.** Le fichier de contrats est versionné, le calcul a une graine, et un test vérifie que deux entraînements donnent le même tarif. Le calculateur refait donc le modèle à la demande et le garde en mémoire.

| Option | Pour | Contre |
|---|---|---|
| **Refaire à la demande (retenue)** | aucun fichier de modèle, aucune désérialisation à sécuriser ; une version = fichier + algorithme + variables + graine | premier calcul de 1 à 4 secondes |
| Enregistrer le modèle dans MLflow | premier calcul immédiat | fichiers `pickle` à recharger, pour un gain d'une seconde |

MLflow garde les mesures (`floorlight-actuarial-models`), comme pour les modèles du stress testing.

**Explication.** Pour un contrat, chaque combinaison de variables est rejouée sur 48 contrats de fond : c'est la définition de SHAP, calculée exactement, en euros de prime, quel que soit l'algorithme (F-ACT-07). 512 combinaisons au plus, 0,3 seconde. LIME sert de contrôle sur la variable principale.

**Écarté : SHAP sur les arbres (`TreeExplainer`).** Il travaille sur le logarithme de chaque modèle, fréquence et coût à part, et ne couvre pas les GLM : l'utilisateur lirait des unités différentes selon l'algorithme.

**Incertitude.** Le tarif est réappris 6 fois sur un tirage avec remise, et le demi-écart entre les quantiles 10 et 90 donne une marge relative (F-ACT-06). Cette marge mesure le modèle, pas le hasard des sinistres.

**Écart avec le plan :** XGBoost n'est pas utilisé. `HistGradientBoostingRegressor` de scikit-learn gère déjà les pertes de Poisson et Gamma, et garde l'image plus légère (ADR-037 D7).

## D5 — La marge se mesure sur des contrats que le tarif n'a jamais vus (tranche 9c)

La marge et le ratio sinistres sur primes se calculent sur les 20 000 contrats mis de côté. Le tarif prévoit toujours le même ratio (1 − chargements), par construction : le comparer aux **sinistres observés** sur ces contrats est ce qui apprend quelque chose. L'écran montre les deux.

**Simulation « et si » :** une variation du tarif change les primes, une franchise change les sinistres. Le portefeuille reste le même : aucun client perdu ou gagné. Mesurer l'élasticité demanderait des données de résiliation, que ce jeu n'a pas. L'écran le dit.

**Limite :** le jeu ne donne que le coût moyen d'un contrat, pas chaque sinistre. Un contrat à deux sinistres compte deux sinistres de ce coût moyen pour la franchise.

## D6 — La sinistralité : l'exposition entre dans le modèle (tranche 9d)

**Pourquoi l'exposition compte.** Un contrat suivi trois mois a moins de chances d'être sinistré qu'un contrat suivi un an. Classer sans en tenir compte confondrait les deux. L'exposition, au logarithme, entre donc comme une variable. Le modèle est jugé sur l'exposition réelle de chaque contrat, et l'écran donne la probabilité pour **une année entière**.

**Résultat :** une AUC de 0,68 à 0,69 sur les contrats mis de côté. C'est modeste, et c'est le niveau attendu : le sinistre automobile tient largement du hasard. L'AUC dit que le modèle classe, la courbe de calibration dit que ses probabilités sont justes : l'écran montre les deux.

**Référence :** la même probabilité pour tous. **Explication et incertitude :** les mêmes qu'en D4, en points de probabilité.

## D7 — Provisionner : des triangles publiés, et un rétro-test (tranche 9e)

**Triangles.** Trois triangles de référence, publiés et livrés avec le paquet `chainladder` (licence MPL-2.0) : RAA, GenIns et UK Motor, plus un triangle synthétique étiqueté. Les triangles de la CAS restent sur le poste (D2).

**Les formules sont écrites deux fois sans le paquet :** Chain-Ladder et Bornhuetter-Ferguson vivent dans `domain/reserving.py`, testés à la main sur un triangle de 3 × 3, et redonnent les valeurs publiées par T. Mack (1993) : 52 135 pour RAA, 18 680 856 pour GenIns. Seule l'erreur de Mack vient de `chainladder`.

**Écart connu :** l'erreur de Mack vaut 26 881 sur RAA, quand Mack publie 26 909. La différence vient de l'extrapolation du dernier sigma, qui varie selon les outils.

**Rétro-test.** La dernière diagonale est cachée, puis chaque méthode la prévoit. C'est la seule façon de comparer des méthodes sur si peu de lignes.

| Triangle | Réel | Chain-Ladder | Bornhuetter-Ferguson | Apprentissage |
|---|---|---|---|---|
| RAA | 15 059 | 22 360 | 20 897 | 27 253 |
| GenIns | 5 581 583 | 4 841 124 | 4 633 443 | 5 084 912 |
| UK Motor | 10 055 | 9 906 | 9 274 | 9 728 |
| Synthétique | 6 184 | 6 012 | 5 544 | 6 029 |

**Aucune méthode ne gagne partout, et l'écran le montre.** Sur RAA, très volatil, les trois se trompent de 39 à 81 %.

**Approche par apprentissage (optionnelle dans ACT-04) :** le gradient boosting apprend le rapport suivant à partir de l'âge et du montant. Avec 45 lignes, il extrapole mal : 105 345 sur RAA contre 52 135 pour Chain-Ladder. Il reste à l'écran, comparé, jamais présenté comme meilleur.

**A priori de Bornhuetter-Ferguson :** donné par l'utilisateur, sinon la moyenne des charges finales de Chain-Ladder. L'écran dit lequel des deux a servi.

**Écart avec le plan des calculs longs :** le calcul prend moins d'une seconde, mais suit tout de même la règle des jobs (CLAUDE.md §5) : le résultat doit être gardé et rouvert dans Mes analyses.

## D8 — La ruine : Poisson, lognormale, et une vérification par la formule (tranche 9f)

**Modèle.** Chaque année, le nombre de sinistres suit une loi de Poisson et chaque coût une loi lognormale, avec la franchise et le plafond du produit appliqués sinistre par sinistre. Le capital reçoit les primes nettes de frais et paie les sinistres. La ruine se constate en fin d'année.

**Hypothèses visibles :** la fréquence, le coût moyen et sa dispersion partent des contrats de référence et se modifient à l'écran. Un produit d'une autre branche ou d'une autre devise s'y simule avec ses propres hypothèses (D3).

**Garde-fou.** La moyenne simulée se compare à la formule fermée de la lognormale tronquée (F-ACT-13) : un test vérifie qu'elles s'accordent à 1 % près, et l'écran affiche les deux.

**Intervalle.** Wilson plutôt que l'intervalle normal : pour une ruine rare, ce dernier peut descendre sous zéro, ou donner une largeur nulle quand aucune ruine n'est simulée.

**Limites dites à l'écran ou ici :** pas de réassurance, pas de revenus financiers, ruine constatée en fin d'année seulement, et sinistres indépendants d'une année à l'autre. Une crise qui touche tout le monde en même temps n'est pas représentée.

**Bornes :** 20 000 contrats, 5 ans, 5 000 simulations, pour rester sous quelques secondes et 100 Mo de mémoire.

