# ADR-014 — Données officielles : courbes de taux du jour et obligations calculées sur elles (étape 3)

- **Statut :** accepté le 29/10/2026 (demande de l'utilisateur, feuille de route vers la Phase 5, étape 3 ; choix des sources et des règles en autonomie). Complété tranche par tranche (3a : courbes de taux ; 3b : comptes des sociétés ; 3c : macroéconomie et matières premières ; 3d : calendrier économique ; 3e : liens officiels ; 3f : plan de remplacement de Yahoo, ADR-010 D2 bis).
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

### D4 — Comptes des sociétés : toutes celles qui publient des données structurées, et la raison pour les autres (3b)

| Sociétés | Source | Rapport |
|---|---|---|
| Coca-Cola, JPMorgan Chase, IBM, Apple, Amazon, Microsoft, Caterpillar, Johnson & Johnson, ExxonMobil | SEC EDGAR, `companyfacts` | 10-K |
| ASML, SAP, Alibaba, Infosys, Toyota, Sony, TSMC, Petrobras, Vale | SEC EDGAR, `companyfacts` | **20-F** (sociétés étrangères cotées aux États-Unis) |
| TotalEnergies, Sanofi, Airbus, LVMH | filings.xbrl.org | ESEF (LVMH : exercice 2024, le rapport 2025 n'est pas encore indexé) |
| Siemens, Nestlé, Tencent, Samsung Electronics, Reliance Industries | **aucune** | « Comptes annuels non disponibles », avec la raison vérifiée le 29/10/2026 |

Raisons affichées pour les cinq sociétés sans comptes :

- **Siemens** : filings.xbrl.org ne contient aucun dépôt allemand, et le registre allemand n'a pas d'accès gratuit par programme.
- **Nestlé** : la Suisse n'impose pas le format ESEF, et le site de Nestlé refuse les robots.
- **Tencent** : HKEXnews publie des documents, sans données structurées.
- **Samsung Electronics** : OpenDART exige une clé personnelle.
- **Reliance Industries** : la NSE et le registre indien refusent l'accès automatisé.

Règles :

- **Un indicateur n'est lu que s'il est balisé avec un concept standard.** Sinon il reste vide (« — ») plutôt qu'approché :
  - la dette de Caterpillar, dont la part à moins d'un an n'a pas de concept standard ;
  - la dette d'Alibaba et de Vale ;
  - le BPA de Vale ;
  - le dividende de Sony, dont les montants balisés mêlent ceux d'avant et d'après la division de ses actions par cinq ;
  - le dividende 2025 d'ASML, seulement trimestriel.
- **Exercice ancien signalé.** Un rapport annuel est déposé au plus 4 mois après la clôture (20-F et ESEF ; 10-K : 60 à 90 jours). Quand le dernier exercice lisible est clos depuis plus d'un an et 4 mois, la fiche le dit : « un rapport plus récent devrait déjà être déposé, mais la source n'en publie pas encore les chiffres structurés ». C'est le cas, le 29/10/2026, de TSMC, Petrobras (exercice 2024), Toyota, Sony et Infosys (clos le 31/03/2025), et de LVMH.
- **Rapport désigné par sa date de clôture**, pas par une année : Toyota clôt le 31 mars, Apple fin septembre, Microsoft fin juin.
- **Devise convertie au cours du moment** quand les comptes ne sont pas dans la devise du cours, comme avant (F-ANA-06 à 10) : Infosys publie en dollars et cote en roupies (USD/INR). Pour Alibaba (comptes en yuans, cours en dollars de Hong Kong), aucune paire CNY/HKD n'est au catalogue. Les ratios au cours restent donc « en attente », ce qui est dit à l'écran.
- **Adresse de contact pour la SEC.** La SEC demande, pour tout accès automatisé, un en-tête qui contient un nom et une adresse de contact (« Fair Access »). Floorlight ne fournit pas d'adresse et n'utilise jamais celle d'un utilisateur. La variable `SEC_CONTACT_EMAIL` (`.env`) reçoit celle de la personne qui installe la plateforme ; elle n'est envoyée qu'à `data.sec.gov` (test). Vide, `task data:download` ne demande rien à la SEC et l'explique. Les chiffres en place restent affichés avec leur date.
- **Instantané** (migration `0021`) :
  - chiffres lus par le même code que l'import, dans les données récupérées le 29/10/2026 à 09:27 UTC (SEC) et 09:31 UTC (LVMH) ;
  - ce relevé de recherche a été fait **sans adresse de contact** : la SEC l'a servi (une vingtaine de requêtes), mais sa règle en demande une ; les relevés suivants passent par `SEC_CONTACT_EMAIL` ;
  - un chiffre déjà importé n'est pas écrasé, et la date de récupération d'une source n'est jamais reculée.

### D5 — Macroéconomie et matières premières : ce qui est relevé chaque heure, et ce qui est écarté (3c)

| Besoin | Source retenue | Pourquoi | Écarté |
|---|---|---|---|
| Taux directeur américain | **Fed de New York** : EFFR et fourchette cible, chaque jour ouvré (API JSON, sans clé) | source primaire, quotidienne ; mention obligatoire de ses conditions affichée avec la source | **FRED** : refuse l'agent de Floorlight, API avec compte, conditions qui interdisent de rediffuser le contenu mis en cache |
| Zone Tunisie : taux directeur | **BCT**, page d'accueil (taux du jour) ; fins de mois 2025-2026 depuis son tableau statistique (instantané) | seule source officielle | — (même réserve de licence que ses cours de change, D2 d'ADR-010) |
| Zone Tunisie : inflation | **INS**, page de l'indice des prix (glissement annuel, ligne « Ensemble ») | producteur officiel, licence ouverte | IPC SDMX de la BCT : même donnée, mais sous les conditions restrictives du site de la BCT |
| Zone Tunisie : croissance du PIB, chômage | **Banque mondiale** (WDI ; chômage : estimation modélisée de l'OIT), annuels | CC BY 4.0, sans clé | INS trimestriel : pages sans format exploitable vérifié |
| Pétrole : stocks | **EIA**, Weekly Petroleum Status Report, table 1 (stocks commerciaux de brut des États-Unis) | domaine public, chaque semaine | **prix au comptant de l'EIA** : ils viennent de Refinitiv (LSEG), licence de rediffusion non vérifiée ; **Pink Sheet de la Banque mondiale** : sources tierces (Bloomberg, S&P…), licence propre non vérifiée |

Règles :

- **Un mois en cours n'est pas un mois clos.**
  - Le taux lu chaque jour (Fed, BCT) donne le chiffre du mois en cours, avec le jour de sa lecture : « oct. 2026, mois en cours, au 27/10/2026 ».
  - Pour la Fed, le chiffre est le milieu de la fourchette, comme la série de la BRI (F-MAC-01).
  - Un import de la BRI ne retire que ses propres chiffres. Le mois en cours relevé à la Fed reste donc affiché, et un mois clos publié par la BRI le remplace (erreur trouvée par les tests : l'import effaçait toute la série).
- **Date de mise à jour de la source.** La licence de l'INS demande de citer la date de dernière mise à jour. Elle est enregistrée avec chaque chiffre (`source_updated_on`) et affichée sous le tableau, comme celle de la Banque mondiale.
- **Rapport hebdomadaire.** Les stocks de l'EIA s'affichent sur les fiches du WTI et du Brent : valeur, variation sur la semaine, semaine close, jour et heure de publication (le mercredi à 10:30, heure de New York) et heure du relevé.
- **Collecte.** Le processus `official-data` lit ces sources chaque heure, une question par source (deux pour la Banque mondiale). Une page qui a changé ne donne aucun chiffre plutôt qu'un chiffre faux. Une source en panne laisse les autres et ses chiffres déjà connus.
- **Instantané** (migration `0022`, relevé le 29/10/2026) : la plateforme montre ces chiffres dès son installation.

### D6 — Calendrier économique officiel, avec compte à rebours (3d)

| Calendrier | Format | Retenu | Heure |
|---|---|---|---|
| BEA (États-Unis) | ICS | PIB ; revenus et dépenses des ménages (inflation PCE) | publiée |
| Eurostat (zone euro) | ICS | euro-indicateurs : PIB, inflation, chômage | jour seul |
| BNS (Suisse) | ICS (un fichier par année) | évaluations de politique monétaire (communiqué) | publiée |
| Fed (FOMC) | page HTML | réunions ; décision le second jour | jour seul |
| BCE | page HTML | réunions de politique monétaire, jour de la décision | jour seul |
| INS (Tunisie) | page HTML | comptes nationaux, chômage, prix à la consommation | jour seul |

Cités seulement, avec la raison :
- BLS : son site refuse les robots ;
- Banque d'Angleterre : ses conditions limitent la réutilisation à un usage personnel ou interne ;
- Banque du Japon : page web sans format lisible par programme vérifié ;
- BCT : ne publie pas à l'avance les dates de ses réunions.

Règles :

- **Aucune heure inventée.** Une source qui ne publie que le jour donne un événement « du jour ». Le compte à rebours y est en jours (« demain », « dans 6 jours ») ; ailleurs, il avance à la seconde (« dans 2 h 03 min 04 s »). Une publication passée reste visible un jour (« publié il y a 4 h »).
- **Date provisoire.** La Fed écrit : « Each meeting date is tentative until confirmed at the meeting immediately preceding it ». Seule la prochaine réunion du FOMC est donc confirmée ; les suivantes sont marquées « date provisoire selon la source ».
- **Titre d'origine.** Chaque événement garde le titre publié par la source, avec le lien vers son calendrier. L'écran le précède d'un libellé français (« PIB des États-Unis »).
- **Collecte.** Le processus `official-data` relit les calendriers une fois par jour (7 requêtes). Chaque relevé remplace tout le calendrier de sa source : une date déplacée ou une réunion annulée disparaît. Une source en panne garde son calendrier connu. Les événements gardés vont de la semaine écoulée aux 14 mois à venir.
- **Instantané** (migration `0023`) : les calendriers lus le 29/10/2026, jusqu'à fin 2027.

### D7 — Liens officiels de chaque instrument, vérifiés chaque semaine (3e)

- **Quels liens.** Les relations investisseurs de chaque action, l'agence de la dette de chaque obligation (TreasuryDirect, Finanzagentur, Agence France Trésor, MEF), les spécifications de chaque contrat à terme (CME Group, ICE), le fournisseur de chaque indice (S&P DJI, STOXX, Bourse de Tunis), les banques centrales des deux devises d'une paire, et le site de chaque place de cotation. Liste dans `official_links.py`, relevée le 29/10/2026.
- **Le BTA tunisien n'a aucun lien** : le site du ministère des Finances présente un certificat de sécurité invalide, et aucune page officielle des BTA n'a été trouvée. La fiche le dit. Un test vérifie que chaque instrument actif du catalogue a au moins un lien ou une raison.
- **Vérification.** Chaque adresse est demandée une fois par seconde, avec l'agent `Floorlight/0.1`, et classée :
  - atteinte (2xx) ;
  - le site refuse les robots (défi Cloudflare, refus Akamai) : le lien est donné, car c'est la page officielle, avec « non vérifié automatiquement » ;
  - morte (404, 410, ou nom de domaine disparu alors que le réseau répond) : le lien n'est plus affiché ;
  - injoignable (certificat, délai, erreur du serveur).
- **Deux erreurs de méthode trouvées, et corrigées, sur la vraie vérification :**
  - une coupure du réseau a fait passer 55 liens pour morts. Le contrôle interroge maintenant deux témoins (Fed, BCE) : si aucun ne répond, il s'arrête sur « réseau indisponible » (code 2) sans rien déclarer mort ;
  - une panne passagère de résolution a fait passer le lien de JPMorgan Chase pour mort, alors qu'il répondait. Un nom non résolu est maintenant redemandé après 5 secondes avant de conclure.
- **Relevé du 29/10/2026** : 73 liens, 55 atteints, 18 sites qui refusent les robots (CME Group, S&P DJI, NSE, RBA, AFT, ASML, SAP, Nestlé, Sony, Infosys), aucun mort.
- **Test des liens morts.** La commande `task links:check` sort en erreur s'il reste un lien mort. Le contrôle hebdomadaire de la CI (`.github/workflows/liens-officiels.yml`, le lundi à 06:00 UTC) l'exécute. Il est hors des contrôles de chaque commit : une page tierce indisponible ne doit pas bloquer une livraison. Le processus `official-data` refait aussi la vérification chaque semaine, d'après la date du plus ancien relevé (un redémarrage ne la relance pas), et la fiche affiche « vérifié le … ».
- **Actualités** : chaque titre renvoie déjà vers l'article d'origine, dans un nouvel onglet (tranche 5c de la Phase 3).
- **Révisé le 30/10/2026 (ADR-016 D12)** : chaque lien est revérifié une semaine après son propre relevé, et un lien jamais vérifié dès la collecte suivante. Chaque collecte en vérifie 120 au plus, pour ne jamais bloquer la collecte horaire.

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
- 3b :
  - migration `0021` ;
  - `fundamentals_sources.py` (formulaires 10-K et 20-F, 16 sociétés de plus, `ACCOUNTS_NOT_AVAILABLE`) ;
  - fiche : `accountsUnavailableReason` et `isNewerReportExpected` ;
  - tests : `test_fundamentals_sources.py` (20-F de Toyota, dette d'Apple calculée à la main, dividende d'ASML non deviné, LVMH), `test_history_download.py` (sans adresse, aucune requête à la SEC ; avec, l'adresse ne part que vers elle), `test_fundamentals_integration.py` (Infosys converti en roupies, Siemens et sa raison, import identique à l'instantané), `InstrumentFundamentalsCard.test.tsx`, parcours réel `e2e/markets.spec.ts` (Toyota, Siemens).
- 3c :
  - migration `0022` : zone `TN`, colonnes `observed_on` et `source_updated_on`, table `official_reports`, 5 sources ;
  - `official_macro_sources.py` et `official_indicator_collector.py`, branchés sur le processus `official-data` ;
  - API : chaque chiffre macroéconomique porte sa source et ses dates ; fiche des matières premières : `reports` ;
  - tests : `test_official_indicators.py` (lecture des 5 sources sur des extraits fidèles, page inattendue, collecte et panne d'une source), `test_macro_integration.py` (Tunisie, Fed du mois en cours, import qui garde le mois en cours), `test_fundamentals_integration.py` (USD/TND comparés aux deux zones, USD/INR non suivie, stocks de l'EIA sur le WTI), `MacroIndicatorsCard.test.tsx`, `InstrumentFundamentalsCard.test.tsx`, parcours réel `e2e/markets.spec.ts`.
- 3d :
  - migration `0023` (table `economic_events`, 6 sources) ;
  - `economic_calendar_sources.py`, `economic_calendar_collector.py`, `economic_calendar_service.py` ;
  - route `GET /api/v1/market/economic-calendar?days=` (1 à 425 jours) ;
  - carte « Calendrier économique » de l'écran Marchés ;
  - tests : `test_economic_calendar.py` (6 calendriers, heure de Zurich convertie, réunion du FOMC confirmée ou provisoire, page inattendue, collecte et panne), `test_economic_calendar_integration.py`, `calendar.test.ts` (comptes à rebours calculés à la main, fuseau de l'utilisateur), `EconomicCalendarCard.test.tsx`, parcours réel `e2e/markets.spec.ts` (le compte à rebours avance).
- 3e : migration `0024` (table `link_checks`, relevé du 29/10/2026) ; `official_links.py`, `link_checker.py`, `link_check_repository.py`, commande `check_links.py` ; fiche d'instrument : `officialLinks`, `noOfficialLinkReason` ; carte « Liens officiels » ; tests `test_official_links.py` (classement, témoins du réseau, seconde chance), `test_catalogue_api.py` (couverture de tout le catalogue, KO, CL, BTA), `OfficialLinksCard.test.tsx`, parcours réel `e2e/markets.spec.ts` (Airbus).
