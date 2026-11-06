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
