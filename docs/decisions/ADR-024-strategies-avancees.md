# ADR-024 — Stratégies avancées de l'Académie (Phase 6, tranche 6d)

- **Statut :** accepté le 03/11/2026 (options et couverture ; le trading de paires le complète).
- **Exigences concernées :**
  - FOR-04 (stratégies sur options : call couvert, straddle, spreads, avec diagramme de gain et de perte et prix Black-Scholes ; couverture ; trading de paires) ;
  - EXT-08 et CTX-03 (chaque mot de l'écran au glossaire central, relié à sa leçon) ;
  - règle d'or 6 (origine de chaque donnée affichée), règle d'or 15 (chaque chiffre vient de l'API).
- **Liens :**
  - [ADR-021](ADR-021-strategies-et-backtesting.md) : moteur de backtesting, jobs ;
  - [ADR-023](ADR-023-academie-et-arene.md) : Académie, leçons « Les options », « Stratégies d'options », « Couverture et trading de paires » ;
  - formules F-OPT-01 à F-OPT-04, F-STR-05 et F-STR-06 dans [formules.md](../formules.md).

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

## Écartés

- **Volatilité implicite** : il n'y a pas de marché d'options dans le simulateur, donc pas de prix d'option dont la tirer.
- **Modèle binomial (options américaines)** : plus long à expliquer pour le même enseignement ; une option européenne suffit à montrer prime, sensibilités et stratégies.
- **Négocier des options dans le simulateur** : il faudrait un carnet, des marges, des appels de marge et des exercices ; hors du sujet de FOR-04 (« simulateurs de stratégies »). L'écran dit que rien n'est engagé.
- **Calcul dans le navigateur** : règle d'or 15 ; le prix serait aussi écrit deux fois.

## Conséquences

- Nouveau paquet de domaine `app/domain/options/` (29 tests unitaires, dont la parité call-put et le delta comparé à la pente du prix sur des marchés tirés au hasard) et un service sans état, testé sur une vraie base et un vrai Redis.
- `InstrumentChoice` (écran « Stratégies ») accepte une liste de classes d'actifs, un libellé et un titre de recherche : le laboratoire des options n'y propose que les actions, celui de la couverture s'en sert deux fois.
- La page a des onglets gardés dans l'adresse (`?onglet=couverture`) ; « Revoir la leçon » mène à la leçon de l'onglet ouvert.
- Fixtures `src/test/fixtures/option-lab.json` et `hedge-lab.json` : réponses réelles exportées du moteur, pour les tests de l'écran et l'interface seule des parcours.
