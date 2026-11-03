# ADR-024 — Stratégies avancées de l'Académie (Phase 6, tranche 6d)

- **Statut :** accepté le 03/11/2026 (tranche 6d : options, couverture, trading de paires).
- **Exigences concernées :**
  - FOR-04 (stratégies sur options : call couvert, straddle, spreads, avec diagramme de gain et de perte et prix Black-Scholes ; couverture ; trading de paires) ;
  - EXT-08 et CTX-03 (chaque mot de l'écran au glossaire central, relié à sa leçon) ;
  - règle d'or 6 (origine de chaque donnée affichée), règle d'or 15 (chaque chiffre vient de l'API).
- **Liens :**
  - [ADR-021](ADR-021-strategies-et-backtesting.md) : moteur de backtesting, jobs ;
  - [ADR-023](ADR-023-academie-et-arene.md) : Académie, leçons « Les options », « Stratégies d'options », « Couverture et trading de paires » ;
  - formules F-OPT-01 à F-OPT-04, F-STR-05 à F-STR-08 dans [formules.md](../formules.md).

## Contexte

Les leçons de l'Académie dessinent déjà le gain d'une stratégie d'options à l'échéance (F-EDU-19 à 21), avec des primes inventées pour l'exemple. FOR-04 demande davantage : des simulateurs où l'on compose la stratégie, avec un prix de Black-Scholes calculé sur un vrai sous-jacent.

## D1 — Un laboratoire dans l'Académie, servi par market-engine

- Options :
  - (a) une page de l'écran « Stratégies » (backtesting) ;
  - (b) une page de l'Académie, `/academy/advanced-strategies` ;
  - (c) des schémas plus riches dans les leçons.
- **Choix : (b).** FOR-04 est une exigence de formation ; le module `learning` et la permission `academy:learn` (tous les rôles qui apprennent) en sont le cadre. (c) calculerait les prix dans le navigateur, avec des données inventées (règle d'or 15) : ADR-023 l'avait écarté. L'Académie y mène par un bouton, la page renvoie à la leçon.
- **Calculs dans market-engine** : il tient l'historique, les dernières cotations et les taux directeurs, et le modèle d'exécution unique pour le trading de paires. Domaine pur dans `app/domain/options/`, sans base ni réseau.

## D2 — Options : Black-Scholes sur une vraie action, avec les données du moment

- **Sous-jacent** : une action du catalogue seulement (422 sinon). Les options sur devises (Garman-Kohlhagen) ou sur matières premières (Black-76) suivent d'autres modèles ; l'écran le dit.
- **Modèle** : Black-Scholes, option européenne, sans dividende (F-OPT-01) ; sensibilités analytiques (F-OPT-02). Hypothèses écrites sous le résultat.
- **Données, chacune citée** (F-OPT-03) :
  - cours : la dernière cotation du fil des prix, avec son badge (Simulé, Rejeu, Réel différé) ; sans cotation, la dernière clôture ;
  - volatilité : historique, sur les 252 dernières séances (au moins 60), badge « Synthétique » si une séance l'est ;
  - taux : le taux directeur publié de la devise de l'action (six zones), changé en taux continu.
  - L'élève peut remplacer la volatilité et le taux, pour en voir l'effet ; la valeur publiée reste affichée à côté.
- **Stratégies** (F-OPT-04) : achat d'un call, achat d'un put, call couvert, put de protection, straddle, spread haussier en calls, spread baissier en puts. Prix d'exercice en part du cours (de 50 % à 150 %), arrondis au pas de cotation ; échéance de 1 à 730 jours ; de 1 à 100 000 actions.
- **Résultat** : prime et sensibilités de chaque jambe (signées : une vente les inverse), coût de mise en place, gain et perte extrêmes, seuils de rentabilité (racines exactes), sensibilités de la position et couverture en delta, courbes à l'échéance et « si le cours bougeait aujourd'hui » sur 121 cours.
- **Synchrone** : `POST /api/v1/market/option-strategies/evaluate` répond en quelques millisecondes (95 ms mesurés en test d'intégration, base comprise) et n'enregistre rien : un job (ADR-002 D8) serait une attente inutile. `GET /api/v1/market/option-strategies` donne les stratégies et leurs prix d'exercice par défaut.
- **Écran** : réglages, puis chiffres clés, diagramme de gain et de perte (composant `LineChart` des backtests, axe horizontal en cours de l'action, tableau des points exporté en CSV), jambes et sensibilités, données du modèle et sources. Chaque réglage relance le calcul 300 ms après le dernier geste ; le résultat précédent reste affiché, **sans atténuation** (une opacité réduite faisait tomber le contraste de 20 textes sous 4,5:1, relevé par l'analyse WCAG du parcours), avec une mention « Calcul en cours… ».
- **Glossaire** (V45) : grecques d'une option, seuil de rentabilité, couverture en delta, reliés à leur leçon.

## D3 — Couverture : ratio de variance minimale, vérifié sur une période que l'estimation n'a pas vue

- **Couverture croisée** : une position A (de valeur V) couverte en vendant un autre instrument B. Le ratio de variance minimale (F-STR-05) est celui des manuels et se lit comme une pente : « quand B bouge de 1 %, A bouge en moyenne de h* % ».
- Options pour juger la couverture :
  - (a) sur la période qui a servi à l'estimer ;
  - (b) sur une période ultérieure, jamais vue par l'estimation.
- **Choix : (b)**, F-STR-06. Sur ses propres données, une couverture retire toujours ρ² de la variance : (a) la ferait paraître meilleure qu'elle ne l'est. La dernière année de séances communes est coupée en deux moitiés ; le ratio de la première est appliqué à la seconde, sans réajustement. ρ² reste affiché, « pendant l'estimation », pour comparer.
- **Même devise** pour A et B (422 sinon) : une conversion ajouterait un second risque, celui du change, qui brouillerait la leçon. Indices refusés (ils ne se vendent pas, ADR-009), même instrument refusé (le vendre, c'est fermer la position), au moins 60 rendements par moitié.
- **Historique synthétique** : il est tiré pour chaque instrument indépendamment des autres, donc sans corrélation (Coca-Cola et PepsiCo, synthétique pour PepsiCo, donnent ρ = 0,005). L'écran le dit en tête du résultat et propose des paires à l'historique réel. Par défaut : pétrole WTI couvert par du Brent (ρ = 0,90, 83 % de la variance retirée hors échantillon le 03/11/2026). Mesuré au passage : SAP couvert par Siemens ajoute du risque (−4,7 %), un contre-exemple utile.
- **Synchrone** comme les options : `POST /api/v1/market/hedges/evaluate` (`academy:learn`), quelques millisecondes, rien d'enregistré.
- **Glossaire** (V46) : ratio de couverture, vérification hors échantillon. La base impose un chiffre dans chaque exemple (`CHECK (example ~ '[0-9]')`) : mon premier exemple n'en avait pas, la migration a échoué et a été annulée, l'exemple a été corrigé.

## D4 — Trading de paires : un backtest en calcul long, sur deux jambes, avec sa référence

- Options :
  - (a) étendre le moteur de backtest d'un instrument (ADR-021) ;
  - (b) un moteur de paires à part, qui réutilise le modèle d'exécution, les jobs et les mesures ;
  - (c) un simple graphique de l'écart, sans exécution.
- **Choix : (b).** Le moteur d'ADR-021 est d'un seul instrument et en position longue seulement ; le tordre pour deux jambes et la vente à découvert le rendrait illisible. (c) ne dirait rien des frais ni du résultat. Le moteur des paires (`app/domain/pairs/`) reprend les fonctions publiques du premier (`market_fill`, `market_at`, `whole_lots`) et ses mesures (`measure_curve`, extraite de `compute_metrics` sans en changer le résultat : les 58 tests du backtest passent tels quels).
- **Modèle** (F-STR-07) : bêta, moyenne et écart-type de l'écart estimés sur une période de formation (60 à 250 séances, 120 par défaut), avant la période de trading (1 à 5 ans) ; jamais réestimés. Pas de test de cointégration : c'est dit à l'écran.
- **Règles** (F-STR-08) : entrée au-delà de ±seuil d'entrée (1 à 3 écarts-types, 2), sortie en deçà de ±seuil de sortie (0 à 1, 0,5), arrêt au-delà de ±seuil d'arrêt (2,5 à 6, 4) ; sortie sous l'entrée, arrêt au-dessus (422 sinon). Décision à la clôture, exécution à l'ouverture suivante, comme ADR-021 D2 ; le contrôle « une décision ignore les cours qui la suivent » est repris avec hypothesis.
- **Défaut trouvé sur données réelles, corrigé avant le commit** : après un arrêt, la paire rentrait dès le lendemain tant que l'écart restait au-delà du seuil d'entrée (or contre argent, deux ans : 98 entrées, 97 arrêts). Règle ajoutée : après un arrêt, aucune entrée tant que l'écart n'est pas revenu près de sa moyenne. Un second défaut, dans la référence (taille réduite d'un lot à la fois, qui n'entrait jamais dans le budget avec un fort impact, et une seule jambe achetée), a été corrigé par la règle du moteur d'ADR-021 (réduction en proportion du dépassement). Chacun a son test, qui échoue sans la correction.
- **Référence** : la moitié du capital sur chaque instrument, gardée (CLAUDE.md §10, « Référence d'abord »).
- **Calcul long** (ADR-002 D8) : `POST /api/v1/market/pairs-backtests` (202, `Location`), job `pairs_backtest` pris par `market-jobs`, résultat dans `market.pairs_backtests` (migration 0033), relu par son seul propriétaire ; permission `strategy:run`, comme tout backtest. Un rôle sans elle (formateur) lit l'onglet sans formulaire.
- **« Mes analyses »** : carte « Mes backtests de paires » (liste exportable en CSV, chacun rouvrable dans l'onglet, `?onglet=paires&resultat=`).
- **Par défaut** : or contre argent, deux historiques réels. Le résultat du 03/11/2026 est honnête et instructif : le lien s'est rompu pendant le trading, la paire entre une fois puis s'arrête (−3,7 %), quand l'achat-conservation des deux gagne 40,7 %.
- **Glossaire** (V47) : écart réduit, période de formation.

## Écartés

- **Volatilité implicite** : il n'y a pas de marché d'options dans le simulateur, donc pas de prix d'option dont la tirer.
- **Modèle binomial (options américaines)** : plus long à expliquer pour le même enseignement ; une option européenne suffit à montrer prime, sensibilités et stratégies.
- **Négocier des options dans le simulateur** : il faudrait un carnet, des marges, des appels de marge et des exercices ; hors du sujet de FOR-04 (« simulateurs de stratégies »). L'écran dit que rien n'est engagé.
- **Calcul dans le navigateur** : règle d'or 15 ; le prix serait aussi écrit deux fois.

## Conséquences

- Nouveau paquet de domaine `app/domain/options/` (29 tests unitaires, dont la parité call-put et le delta comparé à la pente du prix sur des marchés tirés au hasard) et un service sans état, testé sur une vraie base et un vrai Redis.
- `InstrumentChoice` (écran « Stratégies ») accepte une liste de classes d'actifs, un libellé et un titre de recherche : le laboratoire des options n'y propose que les actions, celui de la couverture s'en sert deux fois.
- La page a des onglets gardés dans l'adresse (`?onglet=couverture`) ; « Revoir la leçon » mène à la leçon de l'onglet ouvert.
- Fixtures `src/test/fixtures/option-lab.json`, `hedge-lab.json` et `pairs-backtest.json` : réponses réelles exportées du moteur, pour les tests de l'écran et l'interface seule des parcours.
- Nouvelle table `market.pairs_backtests` (migration 0033) ; le worker `market-jobs` sait calculer deux sortes de jobs.
