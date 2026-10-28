# ADR-012 — Trading, portefeuilles et risque (Phase 4)

- **Statut :** accepté le 28/10/2026 (décisions D1 à D5 : utilisateur ; D6 à D10 : choix techniques en autonomie). Complété tranche par tranche.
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
