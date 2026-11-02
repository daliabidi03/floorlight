# ADR-012 — Trading, portefeuilles et risque (Phase 4)

- **Statut :** accepté le 28/10/2026 (décisions D1 à D5 et D21 : utilisateur ; D6 à D20 : choix techniques en autonomie). Complété tranche par tranche ; D21 ajoutée le 29/10/2026.
- **Exigences :** OBJ-02, OBJ-04, OBJ-06, TRD-01 à TRD-05, RSK-01 à RSK-04, UI-02 à UI-05, UI-08, NFR-01, SEC-04
- **Documents liés :** [ADR-002](ADR-002-architecture.md) D6, D7 ; [ADR-009](ADR-009-catalogue-elargi-et-calendriers.md) ; [ADR-010](ADR-010-sources-temps-reel.md) ; `docs/formules.md`

## Décisions de l'utilisateur

### D1 — Pas de vente à découvert ni d'effet de levier en Phase 4, mais un domaine prêt à les accueillir

- Un ordre de vente ne peut pas dépasser la quantité détenue ; aucun achat ne peut dépasser les liquidités. Refus expliqué : « La vente à découvert n'est pas ouverte dans cette version ».
- Le domaine est pourtant écrit pour des **quantités signées** (positive = acheteuse, négative = vendeuse) : prix moyen, P&L réalisé et latent, exposition (valeur absolue), retournement d'une position qui passe par zéro, et une exigence de marge qui vaut 0 tant que la vente à découvert est fermée. Les tests couvrent les deux sens. La Phase 6 (trading de paires, FOR-04) n'aura qu'à lever le refus et fixer la marge, sans refonte.

### D2 — Devises de référence : USD, EUR, GBP, JPY, CHF, TND

- Chaque portefeuille a une devise de référence parmi ces six ; ses liquidités sont tenues dans cette devise.
- Acheter un instrument coté dans une autre devise convertit au taux du moment, et chaque conversion est **tracée** (taux, sens, montants, paire et source du taux).
- Les taux viennent des cotations des paires du catalogue (EUR/USD, USD/TND…), directement, à l'inverse ou par le dollar ; leur source est affichée : réel différé (Yahoo), cours officiel BCT, ou **simulé** (en mode Simulé, les paires suivent un modèle calibré sur leur historique : le taux est alors étiqueté « Simulé »).

### D3 — Indices de référence

S&P 500 pour un portefeuille en USD, Euro Stoxx 50 en EUR, TUNINDEX en TND. Pour une autre devise (GBP, JPY, CHF), l'indice le plus proche est utilisé et l'écran le dit : Euro Stoxx 50 pour GBP et CHF, S&P 500 pour JPY.

### D4 — Ordre passé quand la place est fermée ; durée de validité

- Place fermée : l'ordre reste **en attente** jusqu'à l'ouverture, puis il est évalué comme les autres.
- Un ordre « jour » expire à la **clôture de sa place** (séance en cours, ou prochaine séance si la place est fermée), selon les horaires et jours fériés de cette place ; sur le Forex, la séance va du dimanche 17:00 au vendredi 17:00 (New York).

### D5 — Écrans guidés

Chaque écran de la Phase 4 suit l'étape A : vocabulaire simple, bulle « C'est quoi ? » sur chaque terme financier (glossaire central), « À retenir » sous chaque graphique, états vides et erreurs qui expliquent, une seule palette, bouton de thème.

## Décisions techniques

### D6 — Le catalogue et les taux dans core-api

- core-api garde en cache les instruments du catalogue, relus auprès de market-engine (`GET /internal/v1/instruments`, jeton de service `INTERNAL_API_TOKEN`, absent de l'OpenAPI public) chaque minute. Si market-engine ne répond pas, le dernier catalogue lu reste servi ; avant la première lecture, il est vide et un ordre est refusé avec une explication.
- Client HTTP : `RestClient` sur le client du JDK, délai de connexion 2 s, de réponse 5 s (`floorlight.market-engine.*`).
- Les taux de change viennent du cache des cotations de core-api (`QuoteCache`), sans appel réseau.
- Le module `market` de core-api expose deux interfaces publiques, seules visibles des autres modules : `InstrumentCatalogue` et `ExchangeRates`.

### D7 — Liquidités et journal

- Les liquidités d'un portefeuille sont un solde en devise de référence ; **chaque** mouvement (capital initial, achat, vente, frais, réinitialisation) est une ligne du journal `portfolio_transactions`, en **ajout seul** (déclencheur PostgreSQL, comme le journal d'audit) : aucune transaction passée ne peut être modifiée (SEC-04).
- Réinitialiser un portefeuille annule ses ordres en attente, ferme ses positions sans les vendre (le cours n'est pas réalisé) et remet le capital initial ; le journal garde tout et note la réinitialisation.
- Limites : 10 portefeuilles par utilisateur (un par stratégie ou par concours suffit ; au-delà, réinitialiser) ; capital initial de 100 à 1 000 000 000 unités de la devise ; nom de 1 à 60 caractères, unique par utilisateur **sans tenir compte des majuscules** (index unique sur `lower(name)`).
- Un portefeuille d'un autre utilisateur répond **404**, comme s'il n'existait pas : on ne révèle pas son existence.
- L'export des données personnelles (SEC-05) contient une section « portefeuilles » : chaque portefeuille et son journal.

### D8 — Chaque montant aux décimales de sa devise

- Les montants sont arrondis aux décimales **officielles** de leur devise (ISO 4217) : 2 pour USD, EUR, GBP, CHF ; **0 pour le yen** ; **3 pour le dinar** (le millime). Arrondi au plus proche pair (`HALF_EVEN`, CLAUDE.md §9). La base garde 8 décimales ; le domaine relit chaque montant aux décimales de sa devise (`ReferenceCurrency.round`, docs/formules.md F-TRD-03).
- Écarté : 2 décimales pour toutes les devises. Plus simple, mais faux pour le yen (des « centimes » qui n'existent pas) et pour le dinar (le millime perdu sur chaque opération).
- Chaque ligne du journal porte sa devise (`currency`) : le journal se lit seul, sans la fiche du portefeuille (export, audit).
- L'interface applique les mêmes décimales (`shared/i18n/currencies.ts`) : saisie refusée au-delà (« sans décimale » pour le yen), affichage « 150 000 JPY », « 50 000,500 TND ».

### D9 — Exécuter un ordre : calculer, puis tout écrire en une transaction

- **Calcul** (hors transaction) : core-api envoie l'ordre, ou ce qu'il en reste, et le dernier prix de son cache à market-engine (`POST /internal/v1/executions/simulate`, jeton de service). market-engine y ajoute ce qu'il est seul à savoir — pas, quotité, volatilité et volume quotidien de l'instrument, séance ouverte, coûts de sa classe — et applique le modèle unique `libs/execution-model` (ADR-002 D7). Calcul pur : le refaire est sans risque.
- **Écriture** (une transaction, portefeuille verrouillé `SELECT … FOR UPDATE`, ADR-002 D6) : liquidités vérifiées, ligne de l'exécution, position, journal (achat ou vente, puis frais) avec la conversion tracée, ordre. Deux ordres simultanés passent l'un après l'autre ; le second voit les liquidités laissées par le premier et est **refusé** s'il n'en reste pas assez (statut `REJECTED`, raison `INSUFFICIENT_CASH`) : aucune double dépense (SEC-04).
- **Idempotence** : en-tête `Idempotency-Key` (UUID) obligatoire, unique par utilisateur ; le même envoi rend le même ordre ; la même clé pour un autre ordre est refusée (422). L'interface garde la clé tant que l'envoi du même ordre est répété (réseau coupé) et en tire une nouvelle dès que l'ordre change.
- **Ordres en attente** : place fermée, limite ou seuil pas atteint, reste d'une exécution partielle. À chaque prix reçu (`PriceChanged`, module `market`), les ordres actifs de l'instrument sont réévalués sur un fil à part, un instrument à la fois ; un verrou optimiste (`version`) empêche une annulation et une exécution simultanées de s'écraser. Toutes les 30 s, les ordres « jour » dont la séance est finie expirent (`DAY_ENDED`).
- **Validité « jour »** : market-engine renvoie, avec chaque calcul, la clôture de la journée de bourse en cours ou de la prochaine (une pause de midi ne la termine pas), selon les horaires et jours fériés de la place, à l'heure réelle.
- **Temps réel** : après la transaction, le propriétaire reçoit `/user/queue/orders` ; l'interface relit l'ordre, le portefeuille, ses positions et son journal.
- **Pas de réservation des liquidités** pour un ordre en attente : elles sont vérifiées au moment de l'exécution, et un ordre qui n'est plus finançable est refusé avec son explication. Plus simple à expliquer ; le feu de risque (tranche C6) tiendra compte des ordres en attente.
- **Réinitialisation** (D7) : l'événement `PortfolioReset` est traité dans la même transaction ; les ordres actifs sont annulés (`PORTFOLIO_RESET`), les positions retirées sans vente (`RESET`).
- **Appel réseau protégé** (CLAUDE.md §5) : délais de 2 s et 5 s, une nouvelle tentative après 200 ms sur une erreur réseau, disjoncteur Resilience4j (50 % d'échecs sur 10 appels → 10 s sans appel). Sans market-engine, refus clair : « Service d'exécution indisponible, réessayez dans un instant » (503, ADR-002 D7). Le client parle HTTP/1.1 : en HTTP/2 « h2c », uvicorn recevait un corps de requête vide (constaté le 28/10/2026).
- **Audit** : ordre passé, exécuté, refusé, modifié, annulé, expiré (SEC-07).
- Écarté : simuler sous le verrou du portefeuille (un appel réseau dans une transaction ouverte) ; réserver les liquidités des ordres en attente (règles de libération à chaque modification, peu utile en Phase 4).

### D10 — Coûts d'exécution par classe d'actif, réglables et tracés

- Table `execution_parameters` de market-engine (une ligne par classe : actions, obligations, matières premières, devises) : fourchette, frais, coefficient d'impact, part du volume quotidien par passage, volatilité et volume pris quand l'instrument n'a pas les siens. Valeurs de départ : `DEFAULT_PARAMETERS` du modèle 1.0.0, recopiées dans la migration 0017.
- Réglables par l'administrateur (`PUT /api/v1/market/execution-parameters/{classe}`, permission `simulation_settings:manage`, écran « Paramètres de simulation »), versionnés (conflit 409), audités (`EXECUTION_PARAMETERS_CHANGED`).
- Chaque exécution garde la **version du modèle** et la **version des paramètres** qui l'ont calculée, ainsi que le dernier prix donné au modèle (TRD-02 : exécution enregistrée avec prix, quantité, frais et horodatage).
- Les types d'ordres et leurs règles (limite jamais dépassée, déclenchement d'un stop, exécution partielle) sont dans le même paquet : le backtesting (Phase 5) et l'agent (Phase 7) les appliqueront tels quels.

### D11 — Valeur en temps réel calculée par le serveur ; exposition de change d'une paire

- Le serveur calcule toute la valeur (cours × taux, F-TRD-02, F-TRD-10, F-TRD-11) ; l'écran ne fait aucun calcul financier (règle d'or 15). Pour le temps réel (UI-03), l'écran d'un portefeuille s'abonne aux cotations des instruments détenus et, à chaque cours reçu, relit le portefeuille, ses positions et sa répartition, au plus une fois toutes les 2 secondes.
- Écarté : recalculer la valeur dans le navigateur à chaque cours (plus réactif, mais la conversion et les arrondis seraient écrits deux fois) ; pousser la valeur depuis le serveur à chaque cours (un calcul par portefeuille et par cotation, inutile quand personne ne regarde).
- Répartition par devise : une position expose à sa devise de cotation, sauf une paire de devises, qui expose à sa **devise de base** (EUR/USD : on détient des euros). Constaté sur la capture de la tranche C3, corrigé et couvert par un test calculé à la main.
- Positions fermées gardées (une ligne par position, de l'ouverture au retour à zéro) : l'onglet « Fermées » montre dates, prix d'entrée et de sortie, P&L réalisé et durée de détention (UI-04).

### D12 — Protections : stop-loss, take-profit et stop suiveur

- **Une entité `Protection`** dans le module `trading` (table `protections`), distincte des ordres : elle porte jusqu'à trois seuils (stop-loss, take-profit, stop suiveur en pourcentage) et le plus haut cours vu. **Une seule protection vivante par instrument et par portefeuille** (index unique partiel) : la position est protégée comme un tout, pas lot par lot.
- **Deux façons de la poser** : sur une position ouverte (onglet « Ouvertes » du portefeuille, active tout de suite), ou avec un ordre d'achat (ticket d'ordre) ; elle attend alors l'exécution (`WAITING_FOR_POSITION`), s'active au prix obtenu, et s'annule si l'ordre se termine sans aucune exécution (annulé, refusé, expiré).
- **Évaluation à chaque cours** (`PriceChanged`), sur le même fil que les ordres en attente, après eux : le plus haut monte, les seuils sont comparés au dernier cours (F-TRD-12). Les stops passent avant l'objectif.
- **Déclenchement** : un ordre de **vente au marché** « jusqu'à annulation » de toute la quantité détenue, par le chemin normal (modèle d'exécution unique, transaction verrouillée, D9), avec pour clé d'idempotence l'identifiant de la protection : deux cours rapprochés ne vendent jamais deux fois. L'ordre indique sa source (`STOP_LOSS`, `TAKE_PROFIT`, `TRAILING_STOP`), visible dans la liste des ordres.
- **Fin de vie** : la protection se termine quand elle a vendu (`TRIGGERED`, avec l'ordre et le cours), quand la position est vendue à la main, quand l'utilisateur la retire, ou à la réinitialisation du portefeuille (`CANCELLED`, avec la raison).
- **Positions acheteuses seulement** tant que la vente à découvert est fermée (D1) ; seuils vérifiés contre le dernier cours à la pose (stop sous le cours, objectif au-dessus, stop suiveur de 0,1 % à 50 %).
- **Audit** : protection posée ou modifiée, retirée, déclenchée (SEC-07).
- **Preuves** : le déclenchement est prouvé par des tests d'intégration qui publient des cours choisis (`ProtectionsIntegrationTest`) ; le parcours réel pose des seuils lointains (prix réels non pilotables) et vérifie pose, affichage, modification et retrait.
- Écarté : un ordre stop en attente par seuil (ordres liés « OCO » à annuler entre eux, plus difficile à expliquer et à garder cohérent quand la position change) ; vendre au prix du seuil (irréaliste : un écart de cours passe sous le seuil).

- **Amendement du 28/10/2026 (trouvé par la CI)** : la vente lancée par une protection et le passage de la protection à « déclenchée » sont écrits dans **la même transaction** (celle qui enregistre l'ordre de vente). Avant, deux transactions se suivaient : pendant quelques millisecondes, la vente apparaissait exécutée alors que la protection semblait encore active. L'appel au modèle d'exécution reste hors de toute transaction.

### D13 — Indicateurs de risque : calculés par market-engine, demandés par core-api

- **Où** : les formules (F-RSK-01 à F-RSK-10) sont en Python dans market-engine (`domain/risk_metrics.py`, `value_at_risk.py`, `portfolio_history.py`, duration dans `bond_pricing.py`), à côté de l'historique des cours, des taux de change, des indices, des taux directeurs et de la courbe des obligations ; NumPy pour les matrices et le tirage Monte Carlo. Le backtesting (Phase 5, même service) réutilisera Sharpe, Sortino et drawdown tels quels.
- **Calcul pur, sans état** : `POST /internal/v1/risk/report` (jeton de service, absent de l'OpenAPI public) reçoit une composition — devise, liquidités, et pour chaque position sa quantité et sa **valeur du moment calculée par core-api** (D11) — et rend le rapport. La même route servira à la vue « avant / après » d'un ordre (RSK-01, RSK-04, tranche C6) avec une composition hypothétique.
- **core-api, module `risk`** : `GET /api/v1/portfolios/{id}/risk` (permission `portfolio:manage`) lit la composition par une API publique du module `portfolio` (`PortfolioHoldings`), appelle market-engine (délais, nouvelle tentative, disjoncteur, comme D9) et arrondit les montants aux décimales de la devise (au plus proche pair) ; sans market-engine : 503 « Le calcul du risque est indisponible pour le moment ».
- **Méthode** : simulation historique de la composition d'aujourd'hui sur les 252 derniers rendements communs (au moins 60, sinon « historique trop court » et aucun chiffre inventé) ; VaR et ES à 95 % et 1 jour par trois méthodes ; Monte Carlo de 10 000 tirages à graine fixe (même résultat à chaque calcul) ; indice de référence de D3 ; taux sans risque = taux directeur de la devise (aucun pour le dinar : 0 %, dit à l'écran).
- **Honnêteté des données** : sources de l'historique et du taux citées avec leur licence ; badge « Synthétique » dès qu'une série l'est, badge du mode du moteur.
- **Contrat à plat** : pas d'objet imbriqué facultatif (le client généré reste simple) ; corrélations en paires, chaque coefficient facultatif (série sans variation).
- **Temps de réponse** mesuré sur la plateforme réelle : 78 à 102 ms par la passerelle (NFR-01 : < 300 ms).
- Écarté : calcul en Java dans core-api (l'historique est chez market-engine ; Cholesky et quantiles réécrits à la main) ; job asynchrone (calcul de moins de 100 ms) ; recalcul à chaque cotation (relu après chaque ordre et à l'ouverture de l'écran).

### D14 — Limites de risque et feu de risque avant l'ordre

- **Limites** (table `risk_limits`, module `risk`) : réglées par le propriétaire de chaque portefeuille, par type — part d'un instrument, d'une classe d'actifs, d'une devise étrangère, VaR 95 % à 1 jour — en règle générale ou pour une cible précise, bloquantes ou d'alerte. Sans règle générale pour un type, la limite de la plateforme s'applique : **40 % par instrument (bloquante)**, 80 % par classe, 60 % par devise étrangère, VaR de 3 % de la valeur (alertes). La concentration bloque par défaut : c'est la leçon de diversification du simulateur ; chacun peut la relever. Changements audités.
- **Feu de risque** (`POST /api/v1/pre-trade-checks`, F-RSK-11) : la composition du moment et la même après l'ordre (prix de l'ordre, ou dernier cours), sans rien enregistrer ; score = la limite la plus sollicitée après l'ordre ; VaR avant et après en un seul appel à market-engine (`/internal/v1/risk/compare`, historiques lus une fois) ; trois raisons écrites par le serveur.
- **Blocage** : une limite bloquante dépassée **et aggravée** par l'ordre, ou des liquidités insuffisantes. Une vente qui allège une position trop lourde passe toujours.
- **Revérifié au passage de l'ordre** (et à sa modification) : le module `trading` appelle l'API publique `PreTradeRisk` du module `risk` ; un ordre bloqué n'est pas créé (422 `RISK_LIMIT_EXCEEDED`) et la tentative est auditée (`ORDER_BLOCKED_BY_RISK`). La VaR n'est demandée à market-engine que si une limite de VaR bloque : sinon les parts, calculées sur place, suffisent. Les ventes automatiques (protections) ne sont pas contrôlées : elles réduisent le risque.
- **Dépendances** : `risk` lit `portfolio` (composition, `PortfolioHoldings`) et `market` (cours, taux, catalogue) ; `trading` dépend de `risk` ; `risk` ne dépend jamais de `trading` (pas de cycle, vérifié par Spring Modulith).
- Écarté : réserver les liquidités des ordres en attente (D9) ; enregistrer chaque feu calculé pendant la saisie (un calcul par frappe : seule la tentative bloquée est tracée) ; un score pondéré de plusieurs indicateurs (poids arbitraires, difficiles à défendre) au profit de l'utilisation des limites que le client a lui-même fixées.

### D15 — Score de diversification, alertes et suggestions

- **Score sur 100** (F-RSK-12) en trois parts lisibles : nombre de positions de même taille équivalent (50), classes d'actifs détenues (25), faible corrélation entre positions (25). Chaque part s'explique en une phrase et se défend sans paramètre arbitraire autre que ses plafonds (10 positions, 4 classes).
- **Calculé par market-engine** avec le rapport de risque (les corrélations y sont) ; les **alertes et suggestions** sont écrites par core-api, en langage simple, comme les raisons du feu de risque. Seuils : 25 % de la valeur investie sur une position, une seule classe, corrélation moyenne au-delà de 0,6, moins de 3 positions de même taille équivalentes.
- **Affiché** sur la page du portefeuille (carte « Risque et performance ») et, avant / après, dans le feu de risque de chaque ordre.
- Écarté : un score par optimisation (frontière efficiente de Markowitz : Phase 7, recommandations) ; une corrélation pondérée par la valeur (moins facile à expliquer pour un gain faible).

### D16 — Effet de chaque exécution sur le risque, mesuré juste après

- **Quand** : après la validation (COMMIT) de chaque exécution — ordre à la main, ordre en attente, protection —, le module `portfolio` publie l'événement `TradeRecorded` (liquidités et quantité avant et après, valeur d'une unité). Le module `risk` l'écoute **après le commit** et mesure sur **un fil à part** (`risque-apres-ordre-`, un seul fil, file de 10 000) : l'exécution n'attend jamais market-engine et n'échoue jamais à cause de lui.
- **Quoi** : le portefeuille juste avant et juste après. Liquidités et quantité de l'instrument viennent de l'exécution elle-même ; les autres positions et tous les cours sont ceux du moment de la mesure : l'écart ne tient qu'à l'ordre, même si un autre ordre est passé entre-temps. Valeur totale, part sur les marchés et poids de l'instrument sont calculés sur place (toujours présents) ; VaR historique 95 % à 1 jour, volatilité annualisée et score de diversification viennent de market-engine en un seul appel (`/internal/v1/risk/compare`), vides si l'historique est trop court ou si market-engine ne répond pas.
- **Enregistré** (`risk_snapshots`, ajout seul, une ligne par exécution, `execution_id` unique) : la vue « après » reste celle du moment de l'ordre, même quand les cours bougent ensuite. C'est la trace « après la transaction » d'OBJ-06.
- **Affiché** : carte « Effet de vos derniers ordres » de la page du portefeuille (les 10 dernières exécutions depuis la réinitialisation, `GET /api/v1/portfolios/{id}/risk-snapshots`) ; mise à jour en direct quand le serveur annonce la mesure sur `/user/queue/risk` ; phrase « À retenir » sur le dernier ordre (risque augmenté, réduit ou inchangé).
- **Tests** : l'exécuteur du fil est remplacé par un exécuteur que le test déroule lui-même (`ManualTaskExecutor`) : la mesure d'un test ne peut pas tomber au milieu d'un autre, et le test prouve qu'elle a lieu après la réponse, hors de la transaction de l'ordre.
- Écarté : mesurer dans la transaction de l'exécution (l'appel à market-engine la retarderait, et la ferait échouer s'il tombe) ; recalculer à l'affichage (la vue « après » changerait avec les cours) ; valoriser les autres positions aux cours de l'instant de l'exécution (non conservés pour chaque instant ; un même cours avant et après suffit à isoler l'effet de l'ordre).
- Suite (tranche C6c-2) : alertes quand une limite est dépassée après l'ordre ou par le seul mouvement des cours.

### D17 — Alertes de risque : une limite dépassée après un ordre ou par l'évolution des cours

- **Quoi** : chaque limite du portefeuille (celles de la plateforme comprises) est contrôlée pour chaque instrument détenu, chaque classe d'actifs, chaque devise étrangère, et pour la VaR historique 95 % à 1 jour ; pour chaque cible, la règle de la cible si elle existe, sinon la règle générale. Une limite est dépassée quand la part mesurée est **strictement au-delà** du seuil, comme pour le feu de risque.
- **Quand** : après chaque exécution mesurée (D16 : même fil, même VaR), après un changement de limites, après une réinitialisation, et par une **veille du marché chaque minute** (`floorlight.risk.alert-sweep-interval`, 1 min par défaut) sur les portefeuilles qui ont une position ouverte ou une alerte encore ouverte. Tous ces contrôles passent par le fil unique des mesures de risque : deux contrôles d'un même portefeuille ne se croisent jamais, et une seule veille attend dans la file.
- **Cycle de vie** (`risk_alerts`) : ouverte au premier contrôle qui trouve la limite dépassée, avec sa cause (après un ordre, par l'évolution des cours, après un changement de limites) ; suivie à chaque contrôle (dernière mesure, règle du moment) ; refermée quand la mesure repasse sous le seuil. Une seule ouverte par limite et par cible (index unique partiel). Une alerte de VaR ne se referme que si la VaR a été mesurée : market-engine absent, on ne conclut rien.
- **Prévenir** : avis `/user/queue/risk` (`ALERT`, nombre de nouvelles alertes) → notification « Nouvelle alerte de risque » sur n'importe quel écran, et carte « Alertes de risque » du portefeuille relue. Le texte est écrit par le serveur : la mesure face à la limite, puis ce que le client peut faire (une limite bloquante dépassée refuse tout achat qui l'aggrave ; une vente reste possible).
- **Lue** : « Marquer comme lue » n'efface rien, l'alerte reste ouverte tant que la limite est dépassée. L'accusé est une mise à jour ciblée qui change aussi la version de la ligne : un contrôle en cours ne peut pas l'effacer (il échoue et recommence au passage suivant).
- **Coût** : la veille demande une VaR à market-engine par portefeuille et par minute ; c'est acceptable pour une plateforme de formation (quelques dizaines de portefeuilles actifs). Au-delà, espacer la veille (variable de configuration) ou ne recalculer la VaR qu'une fois par séance.
- **Veille par lots** (30/10/2026, étape E, trouvé par le parcours réel des limites de risque) :
  - avec les 200 clients de démonstration (ADR-017), la veille couvrait 855 portefeuilles, soit environ une minute de calcul sur le fil unique ;
  - un changement de limites attendait la fin de toute la veille, et l'alerte arrivait trop tard.
  - Correctif : la veille avance par lots de 10 portefeuilles (`floorlight.risk.alert-sweep-batch-size`). Après chaque lot, le suivant est remis en fin de file, derrière les contrôles demandés entre-temps, qui attendent ainsi au plus un lot.
  - Le fil reste unique : deux contrôles d'un même portefeuille ne se croisent toujours pas.
  - Test : `RiskAlertIntegrationTest.aLimitChangeWaitsForOneBatchOfTheMarketSweepAtMost`.
- **Un seul calcul par lot** (31/10/2026, décision de l'utilisateur, option A ; cause du temps de réponse instable en CI, journal de fin de Phase 5) :
  - constat : la veille demandait une VaR à market-engine **par portefeuille** (environ 14 appels par seconde avec les 855 portefeuilles des clients de démonstration). Chaque appel relisait les clôtures, l'indice, le taux sans risque et les sources : market-engine, un seul processus, restait occupé, et le 95e centile de `GET /portfolios/{id}/risk` dépassait son budget de 220 ms au premier essai de deux CI ;
  - correctif : un lot de la veille (10 portefeuilles) fait **un seul appel**, `POST /internal/v1/risk/reports` ; market-engine lit les clôtures de tous les portefeuilles du lot **en une requête**, et ne lit qu'une fois par appel l'indice, le taux sans risque, ses sources et le mode du moteur ; puis il calcule chaque rapport exactement comme `/risk/report` ;
  - chaque rapport ne cite que les sources de **ses** séries (instruments, indice, paires de change) : un portefeuille synthétique n'hérite pas d'une source réelle de son voisin de lot ;
  - la veille reste **chaque minute**, le fil reste unique, un contrôle demandé attend toujours au plus un lot ; un portefeuille dont un contrôle est en file est écarté avant le calcul et revérifié juste avant d'écrire ;
  - le **budget de latence n'a pas changé** (règle d'or 12) ;
  - preuves : `test_risk_integration.py::TestBatch` (chaque rapport du lot est identique au rapport du portefeuille seul ; dix portefeuilles : 1 lecture des clôtures au lieu de 10, et au moins 4 fois moins de requêtes SQL ; sources propres à chaque portefeuille ; jour rejoué commun ; lot vide ou de plus de 50 refusé) ; `RiskAlertSweepTest` (cinq portefeuilles en lots de deux : trois appels, aucun portefeuille par portefeuille ; un lot sans portefeuille investi n'appelle pas market-engine ; un portefeuille dont le contrôle est en file est écarté) et `RiskAlertIntegrationTest.theSweepOnlyAsksMarketEngineByBatches` (sur la vraie base) ; `MarketEngineRiskCalculatorTest` (corps du lot, ordre des réponses, réponse incomplète = calcul indisponible).
- **Cause juste** : un ordre est jugé avec les limites **en vigueur à son exécution** (lues dès l'événement, avant la file des mesures) ; une limite abaissée avant que la mesure de l'ordre ait lieu relève du contrôle qui suit son changement (cause « après un changement de limites »), pas de l'ordre.
- **Pas de veille entre un événement et son contrôle** : après une exécution ou un changement de limites, le portefeuille est marqué « contrôle en attente » avant même la validation de la transaction ; la veille du marché le laisse à ce contrôle, qui ouvre l'alerte avec la bonne cause (trouvé par le parcours réel : la veille passait entre le changement de limites et son contrôle, et l'attribuait à l'évolution des cours).
- **Tests** : la veille est lancée par le test (`RiskAlertService.sweep()` en une fois, ou `scheduleSweep()` par lots de deux), jamais par l'horloge (intervalle d'une heure dans les tests) ; les autres contrôles passent par l'exécuteur que le test déroule (D16).
- Écarté : contrôler à chaque cotation (des centaines de calculs par seconde pour une part qui bouge peu) ; une marge de retour sous le seuil (hystérésis : un nombre arbitraire à défendre ; une veille par minute limite déjà les allers-retours) ; un e-mail par alerte (trop de messages pour un exercice de formation ; la notification et la carte suffisent).
- Erreur corrigée au passage (tranche C6a) : les raisons du feu de risque écrivaient un seuil fractionnaire arrondi à l'unité, au plus proche pair (2,5 % → « 2 % ») ; un seuil s'écrit désormais avec ses seules décimales utiles (`NumberText.compactPercent`), test `PreTradeEvaluationTest#aFractionalLimitIsWrittenWithItsDecimals`.
- **Veille tournante bornée** (02/11/2026, B3, trouvé en vérifiant les parcours réels) :
  - constat : sur le poste, les clients créés par les parcours ont fini par donner **1 085 portefeuilles** avec une position ouverte, bien au-delà des « quelques dizaines » prévues. La veille faisait 109 appels par minute, presque sans pause ; market-engine, un seul processus, y passait près de la moitié de son temps, et toutes ses autres réponses ralentissaient (statut médian 200 ms, page des instruments jusqu'à 6 s) ;
  - options : (a) espacer la veille (variable de configuration) : tous les portefeuilles, moins souvent, même aux petites échelles ; (b) recalculer la VaR une fois par séance : plus d'alerte en cours de séance ; (c) **veille tournante bornée** : au plus `floorlight.risk.alert-sweep-budget` portefeuilles par passage (200 par défaut), en reprenant là où le passage précédent s'est arrêté ;
  - **choix : (c)**. Sous 200 portefeuilles, rien ne change : tous, chaque minute. Au-delà, chacun est revu tous les quelques passages (1 085 portefeuilles : toutes les 6 minutes), et la charge de market-engine ne dépend plus du nombre de portefeuilles. Les contrôles après un ordre, un changement de limites ou une réinitialisation restent immédiats ;
  - les portefeuilles sont rangés par identifiant, pour que la veille reprenne toujours au bon endroit ;
  - mesuré après, sur le même poste : 40 appels de la veille en 2 minutes au lieu d'environ 220, market-engine presque au repos entre deux passages ;
  - tests : `SweepRotationTest` (exemples calculés à la main), `RiskAlertSweepTest.overItsBudgetTheScheduledSweepTurnsThroughThePortfoliosPassAfterPass`.

### D18 — Historique des transactions : les exécutions, filtrées et triées par le serveur

- **Quoi** (TRD-05) : l'historique liste les **exécutions** de l'utilisateur, tous portefeuilles confondus ou un seul : date, portefeuille, instrument, sens, type d'ordre, origine (à la main ou par une protection), quantité, prix, montant et frais dans la devise de cotation. « Sens » et « type » du critère d'acceptation sont ceux de l'ordre (TRD-01). Les mouvements de liquidités (capital initial, réinitialisation, conversions) restent dans le journal de chaque portefeuille (TRD-03).
- **Où** : module `trading` (`GET /api/v1/executions`), qui possède ordres et exécutions ; requête SQL dont les filtres sont toujours des paramètres et dont la colonne de tri vient d'une liste fermée. Index `orders (owner_id)` (`V23`).
- **Filtres, tri et page côté serveur** : l'historique d'un exercice peut compter des milliers de lignes ; l'écran n'en charge que 25 à la fois. La vue (filtres, tri, page) vit dans l'adresse : elle survit au rechargement et se partage (docs/02 §6, règle 9). Les dates « du … au … » sont des journées entières dans le fuseau de l'appareil, celui de l'affichage.
- **Export CSV** : l'écran demande tous les résultats des filtres (5 000 au plus, la limite du serveur, signalée si elle est atteinte) et les écrit avec l'export commun (`;`, BOM UTF-8) : un seul format de CSV dans l'application. Les nombres y portent une **virgule décimale**, sans espace ni devise (la devise a sa colonne), pour qu'Excel en français les lise comme des nombres ; dates en UTC au format ISO.
- Écarté : un CSV produit par le serveur (le client HTTP n'accepte que du JSON, et il faudrait un second format) ; trier ou paginer dans le navigateur (tout l'historique à chaque visite) ; mêler exécutions et mouvements de liquidités (deux natures de lignes dans un même tableau).
- Erreur corrigée au passage (tranches C1 à C5) : les exports CSV existants écrivaient les nombres avec un point décimal, lus comme du texte par Excel en français, alors que le format du fichier vise justement Excel en français ; ils passent par `csvDecimal`.

### D19 — Performance : courbe reconstruite à partir du journal, sans table de valorisations

- **Quoi** (UI-05) : courbe de valeur chaque jour ouvré, rendements sur 1 jour, 1 semaine, 1 mois, 3 mois, 1 an et depuis le début (F-PRF-02), P&L réalisé et latent, comparaison à l'indice de référence ramené au même départ (F-PRF-03).
- **Comment** : core-api rejoue le journal du portefeuille (il porte, pour chaque achat et vente, l'instrument, la quantité et les liquidités après) en états de fin de journée ; market-engine les valorise aux clôtures historiques converties au taux du même jour (F-PRF-01), avec les historiques déjà chargés pour le risque, en un appel (`POST /internal/v1/performance`, délais, nouvelle tentative, disjoncteur). Le P&L réalisé et latent vient des positions, comme sur la page du portefeuille.
- **Pourquoi** : la table `portfolio_valuations` prévue (une valeur par jour, écrite par une tâche planifiée) est **écartée** : la courbe se reconstruit exactement à partir du journal, qui fait foi ; elle ne dépend pas d'une tâche qui aurait pu manquer un jour, et elle couvre aussi un portefeuille ouvert avant la mise en service de la tâche.
- **Limites** : jours ouvrés seulement ; environ 400 séances chargées par instrument (au-delà, les jours sans clôture sont écartés) ; l'indice sans effet de change quand il n'est pas dans la devise du portefeuille (signalé) ; historique synthétique signalé par son badge.
- **Écran** : carte « Performance » en haut de la page du portefeuille (sous les indicateurs clés, docs/02 §6, règle 2) : P&L réalisé et latent, courbe (portefeuille en trait plein, indice en tirets : la couleur n'est pas le seul signal), tableau des rendements par période, phrase « À retenir » qui donne l'écart en points.
- Écarté : la table de valorisations quotidiennes (ci-dessus) ; un rendement pondéré par le temps (aucun apport après l'ouverture : le rendement simple est exact ici) ; ECharts pour cette courbe (Lightweight Charts, déjà chargé pour les prix, suffit à deux séries dans le temps).

### D20 — Tableau de bord : widgets choisis par l'utilisateur, défaut selon le rôle, droits vérifiés par le serveur

- **Quoi** (UI-02) : sept widgets, chacun réservé à une permission : « Mon portefeuille », « Performance », « Alertes de risque », « Dernières transactions » (`portfolio:manage`), « Actualités », « Indicateurs macroéconomiques » (`market:read`), « État des services » (`supervision:read`). Les phases suivantes en ajouteront (académie, concours, stress tests).
- **Défaut selon le rôle**, calculé par le serveur : trader (portefeuille, performance, alertes, transactions, actualités), analyste (indicateurs macroéconomiques, actualités), formateur (actualités, indicateurs), administrateur (état des services, actualités, indicateurs). Plusieurs rôles : celui du rôle le plus large.
- **Enregistré par utilisateur** (`dashboard_layouts`, migration `V24`) : la liste ordonnée des widgets, à chaque changement ; sans ligne, la disposition du rôle. `GET`, `PUT`, `DELETE /api/v1/me/dashboard` ; rôles et permissions lus dans le jeton d'accès signé ; un widget hors des droits est refusé (403 `WIDGET_NOT_ALLOWED`), un doublon aussi (422), et un widget enregistré que l'utilisateur ne peut plus voir (rôle retiré) n'est plus rendu.
- **Glisser-déposer** natif du navigateur, par une poignée ; les mêmes gestes au clavier (« Monter », « Descendre », « Retirer », « Ajouter »), pour l'accessibilité (NFR-02) ; l'écran change tout de suite et revient en arrière si l'enregistrement échoue. Le portefeuille affiché se choisit en haut à droite et se garde dans l'adresse (docs/02 §6, règle 9).
- Écarté : une bibliothèque de glisser-déposer (une dépendance de plus pour une liste verticale ; le clavier est couvert par les boutons) ; une grille libre redimensionnable (plus difficile à rendre accessible et à lire en mobile) ; garder la disposition dans le navigateur seul (elle doit suivre l'utilisateur d'un appareil à l'autre).

### D21 — Limites à deux seuils : avertissement et blocage (décision de l'utilisateur du 29/10/2026)

- **Contexte** (problème ouvert n° 9 de la Phase 4) : la concentration bloquait dès 40 %, sans étape intermédiaire ; un exercice peut vouloir une position plus lourde, et le client ne voyait pas venir le blocage.
- **Décision de l'utilisateur** : par portefeuille, une limite a deux seuils. Au-delà du **seuil d'avertissement**, le feu passe à l'orange et l'ordre reste possible ; au-delà du **seuil de blocage**, l'ordre qui alourdit la part est refusé. Par défaut, la concentration prévient **au-delà de 40 %** et bloque **au-delà de 60 %**. Les seuils sont réglables par le client et, plus tard, imposés par un exercice ou un concours (Phase 6). Le feu de risque explique les deux seuils en langage simple.
- **Modèle** : une limite garde sa forme (type, cible, seuil, nature `WARN` ou `BLOCK`) ; pour un même type et une même cible, il peut y avoir un seuil de chaque nature (index unique `risk_limits_rule_idx` étendu à la nature, migration `V25`), l'avertissement strictement plus bas que le blocage (`LIMIT_LEVELS_INVERTED` sinon). Les seuils d'une cible remplacent les deux seuils généraux ; une règle générale du portefeuille remplace ceux de la plateforme pour son type. `LimitLevels` réunit les seuils qui s'appliquent à une cible. Le contrat des limites ne change pas ; celui du feu donne, pour chaque limite, `warningThreshold`, `blockingThreshold`, `score` et `level` (`BELOW`, `WARNING`, `BLOCKING`).
- **Score** (F-RSK-11) : une ligne brisée qui vaut 60 au seuil d'avertissement et 100 au seuil de blocage. Les couleurs du feu coïncident ainsi avec les seuils du client : orange dès l'avertissement, rouge au blocage. Un avertissement seul est plafonné à 99 : il ne rend jamais le feu rouge (avant, une limite « d'alerte » dépassée donnait un feu rouge sans bloquer, ce qui brouillait le sens du rouge).
- **Alertes** (D17) : la limite dépassée est le seuil le plus haut franchi ; une alerte ouverte au seuil d'avertissement qui franchit ensuite le seuil de blocage est **aggravée** (même alerte, nature et seuil mis à jour) et annoncée comme une nouvelle alerte.
- **Écrans** : la carte « Limites de risque » montre une ligne par limite avec ses deux seuils ; la fenêtre de réglage a deux champs par limite (un champ vide = pas de seuil) ; le feu de risque dessine un repère à 60 sur la jauge, écrit les seuils de la part de l'instrument (« avertissement au-delà de 40 % · blocage au-delà de 60 % ») et des raisons comme « Avertissement : KO : 30,0 % → 45,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % : l'ordre passe, il serait bloqué au-delà de 60 %. ».
- **Écarté** : une limite à deux colonnes de seuil dans la table (contrat et migration plus lourds pour la même information) ; deux limites indépendantes sans lien entre elles (rien n'empêcherait un avertissement au-dessus du blocage) ; garder 40 % bloquant avec une alerte à 30 % (contraire à la décision).
- **Phase 6** : un exercice ou un concours imposera ses seuils au portefeuille dédié ; le client ne pourra alors plus les relever sur ce portefeuille.
