# ADR-014 — Données officielles : courbes de taux du jour et obligations calculées sur elles (étape 3)

- **Statut :** accepté le 29/10/2026 (demande de l'utilisateur, feuille de route vers la Phase 5, étape 3 ; choix des sources et des règles en autonomie). Complété tranche par tranche (3a : courbes de taux).
- **Exigences :** UI-06, ANA-02, OBJ-03, NFR-10 ; règle d'or 6 (honnêteté des données) ; CLAUDE.md §5 (`MarketDataProvider`, repli), §9 (exactitude).
- **Documents liés :** [ADR-007](ADR-007-marches-et-donnees.md) D9 (courbes Nelson-Siegel, τ commun), D15 (import de l'historique) ; [ADR-010](ADR-010-sources-temps-reel.md) (fournisseurs, affichage de chaque cotation) ; migration `services/market-engine/alembic/versions/0019_courbes_officielles.py` ; fiches F-MKT-04 et F-MKT-06 de `docs/formules.md`.

## Contexte

L'utilisateur demande des prix réels issus de **sources officielles et publiques, à 0 €, sans collecte contraire aux conditions d'utilisation**, chaque chiffre avec sa source, son heure, son délai exact et un lien officiel, sinon « non disponible ». Pour les obligations, il demande les courbes de taux quotidiennes officielles (Trésor américain, BCE, Bundesbank), les prix et rendements calculés sur elles, le BTA tunisien restant simulé.

Jusqu'ici, les 8 obligations étaient simulées dans tous les modes (ADR-010 D1) : aucune cotation de marché gratuite et licite en séance.

## Sources vérifiées (le 29/10/2026, par des appels réels avec l'agent `Floorlight/0.1`)

| Source | Contenu | Publication | Clé | Réutilisation |
|---|---|---|---|---|
| **Trésor américain** — *Daily Treasury Par Yield Curve Rates* (CSV par année) | taux au pair de 1 mois à 30 ans | chaque jour ouvré, « vers 18:00 heure de New York » (page méthodologie) | aucune | œuvre du gouvernement fédéral : domaine public aux États-Unis (17 U.S.C. § 105) ; source citée |
| **BCE** — courbe AAA de la zone euro (jeu YC, API SDMX) | taux zéro de 3 mois à 30 ans | chaque jour ouvré TARGET « à midi (12:00 CET) », pour la veille | aucune | « free use […] the ECB must be cited as the source » ; une information modifiée par l'utilisateur (calcul) doit être signalée comme telle |
| **Deutsche Bundesbank** — structure par terme des titres fédéraux, méthode de Svensson (jeu BBSIS) | taux zéro de 1 à 30 ans | jour ouvré, publiée le jour même ou le lendemain matin (observé le 29/10/2026 : courbe du 28/10 le matin, du 29/10 dans l'après-midi) | aucune | « free to save, forward or reproduce […] must not be altered […] “Source: Deutsche Bundesbank” » |
| OAT et BTP à 10 ans | — | quotidien : Banque de France Webstat **avec compte** ; Agence France Trésor refuse les robots (403) ; MEF italien : rendements d'adjudication seulement, usage lucratif soumis à autorisation | — | **aucune source quotidienne, gratuite et sans compte** ; mensuel seulement (BCE IRS, Eurostat, environ 1 mois de décalage) |
| BTA tunisien | — | aucune courbe officielle quotidienne publiée en données ouvertes | — | reste **simulé** |

## Décisions

### D1 — Une courbe officielle par obligation

| Obligation | Courbe | Écart de crédit |
|---|---|---|
| UST-2028, UST-2031, UST-2035, UST-2055 | Trésor américain | 0 : la courbe est celle de l'émetteur |
| BUND-2035 | Bundesbank (titres fédéraux) | 0 : la courbe est celle de l'émetteur |
| OAT-2036 | BCE, courbe AAA | 75 pb, **fixe et estimé** |
| BTP-2036 | BCE, courbe AAA | 89 pb, **fixe et estimé** |
| TN-2033 | aucune | simulé, badge « Simulé » |

- L'écart fixe de l'OAT et du BTP est celui de leur calibrage au catalogue (migrations 0002 et 0014). Il n'est pas présenté comme une donnée : l'écran dit « écart de crédit estimé de 75 points de base (fixe : aucune source officielle quotidienne et gratuite ne publie les taux de cet émetteur) ».
- Écarté : la courbe « tous émetteurs » de la BCE (`G_N_C`) pour l'OAT et le BTP. C'est une moyenne de toute la zone euro, ni française ni italienne, et elle ferait passer une moyenne pour le taux d'un émetteur. Écarté aussi : recaler l'écart chaque mois sur la BCE IRS, avec un mois de retard et un mélange de fréquences difficile à expliquer. C'est une piste pour plus tard (journal).
- Écarté : Webstat avec un compte. La gratuité n'est pas vérifiée sur une page de la Banque de France, et chaque installation devrait créer son compte.

### D2 — Le prix est calculé, et l'écran le dit

- Chaque relevé est ajusté comme l'historique : Nelson-Siegel (F-MKT-04), avec **l'échelle τ déjà enregistrée pour la source**, pour des facteurs comparables d'un jour à l'autre. Il donne le prix coté de l'obligation (F-MKT-06), plus son écart.
- Nouvelle source de cotation **`COMPUTED_FROM_CURVE`**, badge « Calculé », distincte de `REAL_DELAYED` (une cotation de marché) et de `SIMULATED`. Ligne du tableau : « courbe du 28/10/2026 ». Fiche : « Prix calculé sur la courbe de taux officielle du 28/10/2026, plus l'écart de crédit de l'émetteur : ce n'est pas une cotation de marché. »
- La fiche fondamentale de l'obligation cite la courbe : nom, **lien officiel**, journée de la courbe, heure du relevé, écart et s'il est estimé, licence de la source.
- Une courbe vaut pour sa journée. La cotation est datée de cette journée (00:00 UTC), sans volume. La clôture de la veille est le prix sur la courbe précédente ; avec une seule courbe connue, elle vaut le prix du jour.
- Fiabilité pour les conversions de devises (`CurrencyCrossing`) : simulé 0 < rejeu 1 < calculé 2 < réel différé 3.
- Conditions des sources : ECB et Bundesbank demandent de citer la source et de ne pas modifier l'information. Les taux publiés ne sont ni modifiés ni rediffusés. Floorlight affiche un **calcul fait à partir d'eux**, signalé comme tel, avec la source citée.

### D3 — Un processus `official-data`, poli avec les sources

- Même image que le moteur, conteneur à part, comme `news-feed`. Il relève les trois sources **toutes les heures**, avec une question par source et par relevé (Trésor : l'année en cours, ou la précédente en tout début d'année ; BCE et Bundesbank : les 8 dernières observations). Il écrit `market.official_curves` (courbe, journée, facteurs, heure de récupération).
- Une source qui ne répond pas laisse les autres et ses courbes déjà connues. Le rapport du relevé est journalisé. Un battement de cœur dans un fichier est lu par la vérification de santé de Docker (180 s).
- Le fil des prix (`market-feed`) a un fournisseur `OFFICIAL_CURVE` (« Courbes de taux officielles ») derrière `MarketDataProvider`. Il est interrogé toutes les 5 minutes et lit la dernière courbe en base, sans appel réseau. Sans courbe, il est indisponible et l'obligation se replie sur le Simulé, avec les règles de santé d'ADR-010 D3.
- L'historique importé (`task data:import`) utilise la même courbe par obligation, depuis le 02/01/2007, et enregistre ces courbes dans `official_curves` : environ 5 000 journées par source.

## Conséquences

- Migration `0019` :
  - table `official_curves` ;
  - source `BUNDESBANK_YIELD_CURVE` ;
  - attribut `officialCurve` des 7 obligations concernées ;
  - fournisseur `OFFICIAL_CURVE` (délai non publié, puisque la courbe est datée de sa journée).
- Contrats régénérés :
  - `DataSource` gagne `COMPUTED_FROM_CURVE` ;
  - la fiche obligataire gagne `officialCurve`.

  core-api relaie la nouvelle source sans la confondre avec une cotation réelle (`QuoteMessageParserTest`).
- Tests :
  - relevé des trois sources, échelle τ conservée, panne d'une source, une question par source (`test_official_curves.py`) ;
  - prix sur la dernière courbe et clôture sur la précédente ;
  - lecture du CSV de la Bundesbank (`test_history_sources.py`) ;
  - import du Bund sur la Bundesbank et de l'OAT sur la BCE plus 75 pb (`test_history_import_integration.py`) ;
  - fiche avec la courbe (`test_fundamentals_integration.py`) ;
  - libellés et fraîcheur à l'écran (`quote-freshness.test.ts`, `OfficialCurveLine.test.tsx`).
- Le parcours de latence d'affichage (`e2e/realtime.spec.ts`, NFR-01) se fait sur le BTA tunisien, seul titre à revenu fixe encore simulé dans tous les modes. Trouvé par le parcours réel : une obligation « Calculé » ne bouge plus à chaque seconde.
- Limite assumée : le prix d'une obligation ne bouge qu'une fois par jour ouvré, au rythme des publications officielles. Entre deux publications, il est stable : c'est honnête, ce n'est pas du temps réel, et l'écran le dit.
