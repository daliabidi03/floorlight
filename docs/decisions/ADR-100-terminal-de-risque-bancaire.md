# ADR-100 — La page Stress testing en « terminal de risque bancaire »

- **Statut :** accepté le 21/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-20-stress-terminal.md`](../demandes/2026-11-20-stress-terminal.md)).
- **Exigences :** EXT-212 à EXT-225.
- **Prolonge :** ADR-094 (requêtes par page), ADR-096 (design system), ADR-097 (banques réelles), ADR-099 (texte derrière ⓘ).

## D1 — Le score de résilience : celui qui existe, sans couleur de jugement

**Contexte.** La maquette montre « Résiste » à côté de « Résilience 15/100 ». La demande interdit d'inventer un score et demande d'afficher celui qui existe déjà, sinon un indicateur réel.

**Constat.** Le projet a une règle : F-ST-11 (`stress_outcome.resilience_score`, testée), `100 × (solvabilité au plus bas − minimum) / (départ − minimum)`, bornée entre 0 et 100.

**Choix.** Le score F-ST-11 est affiché, **à côté de la marge au seuil** (solvabilité au plus bas moins le minimum, en points), dans une pastille neutre (bleu information, jamais vert ou rouge). Sa bulle ⓘ dit ce qu'il mesure : la part de la marge gardée, pas le verdict.

**Pourquoi ce n'est pas une contradiction.** Le verdict suit la règle de la BCT ; le score mesure une marge. Une banque peut résister (au-dessus du minimum) en ayant consommé 85 % de sa marge : « Résiste, résilience 15 / 100, marge +0,6 point » se lit sans contradiction, car les trois chiffres disent la même chose. Un test le vérifie : une banque « Fragile » par la solvabilité a un score de 0 et une marge négative ; une banque qui « Résiste » garde une marge positive et un score supérieur à 0.

## D2 — Le verdict : deux états, la conformité dite à part

Pas de troisième état : aucune règle existante ne le définit. Sous le mot du verdict, une ligne dit la **conformité réglementaire** (« Conforme au minimum réglementaire de solvabilité » ou « Sous le minimum… », avec une icône) ; la bande orange « À surveiller » dit la **résilience globale** (un autre indicateur, par exemple le ROA, en zone rouge). Une banque peut donc résister et avoir un point à surveiller.

## D3 — Les canaux de pertes : 100 %, et réconciliés

**Contexte.** La maquette montre « Marché 100 % + Marge 21 % ».

**Constat.** Dans le moteur (F-ST-18), les quatre canaux redonnent la baisse des fonds propres, et la marge peut **rapporter** (montant négatif) ; les parts sont calculées sur les seuls canaux en perte.

**Choix.** L'anneau ne montre que les canaux en perte : leurs parts font 100 %, leurs montants redonnent le total au centre. Un canal qui rapporte est écrit sous l'anneau (« Marge : gain »), puis la perte nette, qui est la baisse des fonds propres, le même chiffre que « Pertes cumulées » du verdict. Les montants sont lus dans le résultat du test (crédit, marché, autres revenus, effet sur les fonds propres) : la marge est ce qui reste, exactement comme dans le moteur. Ainsi, la case marche aussi en lecture seule, où les explications de l'auteur ne sont pas servies. Tests : la somme des parts, la réconciliation (web) ; l'efficacité de Shapley et les parts à 100 % sur une vraie banque (risk-lab).

## D4 — Un donut, malgré la règle de la skill dataviz

La skill dataviz déconseille le donut pour comparer des parts. La demande le veut explicitement ; il est gardé, avec ses garde-fous : quatre parts au plus, 2 px d'espace entre elles, une couleur par canal (jamais par rang) et une légende qui donne le nom, le montant et la part de chacune. Le chiffre n'est jamais porté par l'anneau seul.

## D5 — Ce qui a changé de place, sans disparaître

| Avant | Après |
|---|---|
| Onglet « Comprendre » et démonstration guidée | Panneau « Guide & Documentation », ouvert depuis l'en-tête ; `?onglet=understand` l'ouvre d'office |
| Formulaire « Lancer un stress test » | Quatre cases ; la recherche des banques et les scénarios dans deux tiroirs ; les chocs année par année dans une bulle |
| Bouton « Rapport PDF » sous le scénario joué | « Exporter le rapport », dans l'en-tête, éteint tant qu'aucun test n'existe |
| Verdict de chaque banque, l'un sous l'autre | Une banque lue à la fois, choisie dans le verdict ; chaque option dit son verdict |
| Scénario joué, publication, banques avant / après, méthode | Onglet « Résultats complets » des données détaillées |
| Trajectoires, analyses du superviseur, comparaison par type | Onglets « Valeurs annuelles » (ouvert d'office), « Analyses du superviseur », « Par type de banque », plus « Paramètres et chocs » |
| Onglets « Scénarios », « Crises », « Modèles », « Banques » | La même rangée d'onglets, dans une bibliothèque repliée sous le terminal ; `?onglet=banks` l'ouvre sur son onglet |
| Panneau « Questions » | Espace « Explainable AI & vulnérabilité », sous la ligne de flottaison, lu à l'approche |

## D6 — Choix de forme

- **Titre** : « Stress testing bancaire », en casse française, comme dans `navigation.ts` (la maquette met des majuscules à chaque mot).
- **Titres des cases** : quatre mots au plus. « Analyse par canal de pertes » devient « Pertes par canal ».
- **Violet** : le jeton `--ai` du design system (ADR-096), pour l'IA (questions clés, espace XAI) et l'icône du scénario, comme la maquette.
- **Tuiles** : le `Card` partagé reçoit une pastille d'icône facultative ; les boutons « Changer » et « Paramètres » sont au pied de la case, comme la maquette, pour laisser au titre toute la largeur.
- **Téléphone** : une colonne, « Lancer le test » juste après la banque (ordre visuel ; l'ordre du DOM reste celui du bureau).
- **Trader** : la route `/stress-testing` exige `stress_test:run` ; le trader lit `/stress-testing/published`, dans la même grammaire en lecture seule (sans questions clés : les explications sont propres à l'auteur). Son fil d'Ariane ne lie pas le terminal qu'il ne peut pas ouvrir.

## D7 — Le texte : −50 % de prose, et une mesure corrigée

La mesure de la demande (1 789 mots, 1 241 de prose) compte aussi le contenu des volets `<details>` fermés : Chrome les met en page même fermés. Les deux chiffres sont donnés : la mesure d'origine, pour comparer avant et après à l'identique, et une mesure corrigée qui ne compte pas un volet fermé. Le texte retiré de la vue passe dans les tiroirs, les onglets ou ⓘ ; aucune donnée n'est retirée.
