# ADR-007 — Marchés et données (Phase 3)

- **Statut :** accepté le 27/10/2026, complété à chaque tranche de la Phase 3. Les décisions ont été prises en autonomie (CLAUDE.md §14).
- **Exigences :**
  - de la phase : OBJ-03, UI-06, UI-07, ANA-01, ANA-02, ANA-03, ADM-02, ADM-06 ;
  - touchées : TRD-01 (catalogue), SEC-06 (WebSocket), NFR-01 (latence), NFR-03 (320 px).
- **Documents liés :**
  - [ADR-002](ADR-002-architecture.md) : D4 WebSocket, D5 prix temps réel, D7 exécution, D9 données ;
  - [ADR-005](ADR-005-securite-identite-audit.md) : permissions ;
  - [`docs/formules.md`](../formules.md), [`docs/modele-de-donnees.md`](../modele-de-donnees.md) §3.

La phase est construite en **7 tranches verticales** (règle d'or 14). Chaque tranche va de la base de données à l'écran ; chacune ajoute ici ses décisions.

| Tranche | Contenu | Statut |
|---|---|---|
| 1 | Instruments, places de cotation, horaires, écran Marchés, recherche Ctrl+K | ✅ |
| 2 | Prix en temps réel : modèles, Redis, core-api, WebSocket authentifié | ✅ |
| 3 | Bougies, historique, Rejeu, Fiche actif avec graphique, mode des données audité | ✅ |
| 4 | Analyse technique | ✅ |
| 5 | Fondamentaux, actualités, macroéconomie | ✅ (5a macroéconomie, 5b fiche fondamentale, 5c actualités) |
| 6 | Mode Réel différé | ✅ |
| 7 | Administration (ADM-02, ADM-06) | ✅ (7a paramètres des modèles, 7b flux d'actualités, 7c instruments et sources) |

---

## D1 — Catalogue : 21 instruments sur 6 places de cotation (tranche 1)

**Classes d'actifs** (TRD-01 : au moins 5 instruments par classe, sur au moins 3 places) :

| Classe | Instruments | Place |
|---|---|---|
| Actions (6) | Coca-Cola, JPMorgan Chase, IBM | NYSE |
| | TotalEnergies, Sanofi, Airbus | Euronext Paris |
| Obligations (5) | Trésor US 2028, 2035, 2055 | Bons du Trésor US (de gré à gré) |
| | OAT France 2036, Bund Allemagne 2035 | Emprunts d'État de la zone euro (de gré à gré) |
| Matières premières (5) | Pétrole WTI, gaz naturel, or, argent, cuivre | CME Globex |
| Devises (5) | EUR/USD, GBP/USD, USD/JPY, USD/CHF, EUR/GBP | Forex |

**Pourquoi ces instruments ?**

- Ils sont connus des étudiants.
- Ils couvrent les deux places européenne et américaine.
- Ils ont un historique gratuit (tranche 3).

**Obligations : des émissions types.**

- Leurs caractéristiques (coupon, échéance) sont choisies pour l'apprentissage, et l'écran l'indique.
- Leur prix suivra la courbe des taux réelle de leur devise : Trésor américain, BCE.

**Symboles internes.** Ils sont courts et stables : `KO`, `UST-2035`, `EURUSD`.

- Ils servent dans les URL, les canaux Redis et les destinations WebSocket.
- Format imposé : majuscules, chiffres et tirets, au plus 20 caractères. Il est vérifié par la base (`CHECK`), le domaine et l'API.
- Le symbole chez le fournisseur d'historique (`TTE.PA`, `CL=F`) est rangé à part, dans `history_symbol`.

**Prix de référence.**

- Ce sont les derniers cours relevés le 27/10/2026 (Yahoo Finance, graphique journalier).
- Ils servent uniquement à démarrer la simulation quand aucun historique n'est importé.
- Le prix de référence d'une obligation est calculé à partir des courbes du 26/10/2026 : Trésor américain, et courbe AAA de la BCE.

**Données de référence versionnées.** Le catalogue est écrit dans une migration Alembic (`0002`) : une base neuve est complète dès `task up`.

## D2 — Horaires de séance (tranche 1)

**Description.**

- Chaque place est décrite dans **son heure locale**, avec un fuseau IANA : `America/New_York`, `Europe/Paris`, `America/Chicago`.
- Chaque séance a une ouverture, une clôture et, au besoin, une pré-ouverture :
  - NYSE : 06:30 → 09:30 ;
  - Euronext Paris : 07:15 → 09:00 ;
  - CME Globex : une heure le dimanche.
- Une séance peut se terminer un autre jour. Exemples :
  - CME : du dimanche 17:00 au lundi 16:00 ;
  - Forex : du dimanche 17:00 au vendredi 17:00.

**Changements d'heure.**

- Ils sont calculés par `zoneinfo`, jamais à la main.
- Ils sont vérifiés par des tests calculés à la main sur l'automne 2026 : Europe le 25/10, États-Unis le 01/11.

**États** (docs/02 §4) :

- `PRE_OPEN` (pré-ouverture) ;
- `OPEN` (séance) ;
- `CLOSED` (clôture).

Le serveur calcule l'état et le prochain changement ; l'interface les affiche dans le fuseau de l'utilisateur.

**Limite assumée : les jours fériés ne sont pas modélisés.** Le fil des prix s'arrêterait un 25 décembre réel ; ici, il continue. L'écran le signale.

**Temps de séance par an**, pour annualiser une volatilité (tranche 2) : 252 jours, multipliés par la durée moyenne d'une séance de la place.

- NYSE : 6,5 h × 252 = 5 896 800 s.
- Forex : 24 h × 252 jours.

## D3 — Erreurs et contrat du moteur de marché (tranche 1)

**Erreurs au format Problem Details, comme core-api.**

- Paramètre invalide : 400 `VALIDATION_FAILED`, avec `errors[{field, message}]` en français.
- Instrument inconnu : 404 `INSTRUMENT_NOT_FOUND`.

**Contrat OpenAPI exact.**

- La réponse 422 que FastAPI ajoute d'office est retirée.
- Toutes les erreurs sont déclarées en `application/problem+json`.
- Un test le vérifie route par route.

**Montants et pas de cotation** : `Decimal` côté Python, texte en JSON (`"0.01"`), jamais un nombre à virgule flottante (CLAUDE.md §9).

**Permission.** Lire le catalogue exige `market:read`. Tous les rôles l'ont ; un jeton sans elle reçoit 403.

## D4 — Recherche et barre du haut (tranche 1)

**Recherche.**

- Le catalogue est petit (21 instruments). Il est lu une fois, gardé 5 minutes, puis filtré dans le navigateur, sans accents ni majuscules.
- Le serveur sait aussi filtrer (`assetClass`, `query`), pour les autres clients de l'API.

**`Ctrl+K` (ou `Cmd+K`)** ouvre une palette de commandes accessible au clavier :

- motif « combobox » de l'ARIA Authoring Practices ;
- flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.

**Barre du haut.**

- Elle montre l'heure dans le fuseau de l'utilisateur et le nombre de places en séance. Un menu détaille chaque place et son prochain changement.
- Elle tient dès 320 px : la correction du problème ouvert n° 7 est vérifiée sur tous les écrans par `e2e/responsive.spec.ts`.

## D5 — Le mode Simulé : modèles et fil des prix (tranche 2)

**Un seul fil des prix, dans son propre conteneur.**

- `market-feed` utilise la même image que market-engine, avec une autre commande.
- Il génère tous les prix à chaque tick (1 seconde par défaut, de 250 ms à 10 s, ADM-06).
- L'API reste disponible pendant les calculs, et un seul fil publie, même si l'API est démarrée plusieurs fois.

**Modèles** (fiches F-MKT-01 à F-MKT-06) :

| Classe | Modèle | Pourquoi |
|---|---|---|
| Actions | Merton (GBM et sauts) : dérive 6 %/an, volatilité réalisée sur 1 an, 0,5 saut par an de −4 % ± 6 % | des krachs possibles, comme sur un vrai marché |
| Devises | GBM sans dérive | aucune tendance attendue d'une devise contre l'autre |
| Matières premières | Ornstein-Uhlenbeck sur le log du prix (Schwartz à un facteur) | le prix revient vers un niveau de long terme (coûts de production) |
| Obligations | courbe de Nelson-Siegel de leur devise, dont les 3 facteurs suivent un Vasicek ; écart de crédit par émetteur | un seul mouvement de taux fait bouger toutes les obligations de la devise de façon cohérente |

**Chocs.**

- Ils sont corrélés par Cholesky sur 22 facteurs : 16 instruments et 3 facteurs par courbe.
- Corrélations par défaut :
  - ordres de grandeur pédagogiques, réunis dans `correlation_defaults.py` ;
  - rétrécies vers l'indépendance si elles sont incohérentes ;
  - remplacées par une estimation sur l'historique en tranche 3.

**Temps de séance.** Une volatilité annuelle s'étale sur 252 jours de séance (F-MKT-07). Un instrument dont la place est fermée ne bouge pas.

**Calcul et arrondi.**

- Le calcul se fait en `float`, ce qui est permis pour un modèle statistique (CLAUDE.md §9).
- La cotation publiée est un `Decimal` arrondi au pas, HALF_EVEN (F-MKT-09).

**Reprise.**

- Au démarrage, le fil reprend le dernier prix publié s'il existe. Sinon, il part du prix de référence du catalogue (D1).
- Il publie une cotation initiale pour chaque instrument : une place fermée a donc un dernier prix connu dès le premier affichage.

**Reproductibilité.** La graine (`SIMULATION_SEED`) est facultative. Fixée, deux lancements donnent les mêmes prix.

**Horaires de séance imposés par la configuration.**

- `MARKET_SESSION_HOURS=ignored` ouvre le marché 24 h/24. Cette variable prime sur le réglage de l'administrateur (tranche 7).
- La CI l'utilise pour mesurer la latence quel que soit le jour.
- L'interface le signale.

## D6 — Messages Redis et relais de core-api (tranche 2)

**Messages publiés par le fil** (ADR-002 D5) :

- canal `market.ticks.<SYMBOLE>` et clé `quote:latest:<SYMBOLE>` : JSON versionné (`schemaVersion: 1`), montants en texte, horodatage UTC ;
- canal `market.status` et clé `market:status` : mode, horaires, cadence et battement de cœur toutes les 5 s.
- Sans battement de cœur depuis 30 s, le fil est déclaré arrêté. L'interface affiche alors « Prix figés ».

**core-api.**

- Il s'abonne aux deux canaux. Chaque message devient un événement interne du domaine (`QuoteReceived`), traité par la couche application : les règles de couches interdisent à l'infrastructure d'appeler l'application.
- Il garde la dernière cotation de chaque instrument (cache en mémoire). Au démarrage, il relit `quote:latest:*` par `SCAN`.
- Il pousse vers `/topic/quotes/<SYMBOLE>` au plus 4 fois par seconde et par symbole. Une cotation arrivée trop tôt est différée, et seule la plus récente part.

**Ordre des cotations.**

- Une cotation est plus récente si elle a été générée plus tard, ou au même instant avec un numéro plus grand.
- L'heure prime : si le fil redémarre sans ses dernières cotations (Redis vidé), ses numéros repartent de zéro, mais ses heures avancent.
- La règle est la même dans core-api et dans le navigateur.

**Même forme partout.**

- Les messages WebSocket ont la même forme que `GET /api/v1/quotes`, vérifiée par un test.
- L'interface n'a qu'un type, généré depuis OpenAPI.

**Mesure de la latence (NFR-01).**

- Côté serveur : `floorlight.quotes.delivery` (Prometheus), délai entre la génération et l'envoi au navigateur.
- Bout à bout : `e2e/realtime.spec.ts` mesure dans le navigateur le délai jusqu'à l'affichage. Relevé le 27/10/2026 sur la plateforme locale : **14 à 28 ms**, pour un objectif de moins de 1 000 ms.

## D7 — WebSocket sécurisé (SEC-06, tranche 2)

Précise ADR-002 D4.

**Poignée de main.**

- `/ws` passe par Nginx, puis par le gateway (rate limiting), puis par core-api.
- Elle est publique au niveau HTTP : le navigateur ne peut pas ajouter d'en-tête `Authorization` à la poignée de main, et un jeton dans l'URL finirait dans les logs.
- L'origine est limitée aux origines de l'interface (`CORS_ALLOWED_ORIGINS`).

**CONNECT.** Le jeton d'accès arrive dans l'en-tête de la trame. Il est vérifié par le même décodeur que l'API REST : ES256, émetteur, audience, dates.

**SUBSCRIBE.** Liste fermée de destinations (`StompDestinationPolicy`) :

- `/topic/quotes/<SYMBOLE>` et `/topic/market-status` exigent `market:read` ;
- `/user/queue/<nom>` est ouvert à tout utilisateur connecté, qui ne reçoit que ses propres messages ;
- toute autre destination est refusée.

**SEND.** Refusé : l'interface ne fait que recevoir.

**Refus.**

- Connexion fermée tout de suite avec le code 1008 (*policy violation*) et la raison en français dans la trame de fermeture.
- Pourquoi pas une trame STOMP ERROR : quand un autre envoi est en cours sur la connexion, Spring met la trame en attente, puis la connexion se ferme et la trame se perd (constaté en CI). La trame de fermeture, elle, arrive toujours.
- Aucune trame ERROR n'est envoyée en plus : Spring referme la connexion (code 1002) après une trame ERROR, et les deux fermetures croisées coupaient parfois la connexion brutalement (code 1006, constaté en CI).
- Tomcat a 5 s, au lieu de 50 ms par défaut, pour envoyer cette trame de fermeture (`ABNORMAL_SESSION_CLOSE_SEND_TIMEOUT`). Au-delà, il coupe la connexion sans trame : le navigateur recevrait 1006, sans la raison (constaté en CI, sur une machine chargée).
- Le refus est journalisé, sans donnée personnelle.

**Expiration.**

- Une connexion dont le jeton a expiré est fermée (vérification toutes les 15 s).
- L'interface se reconnecte 30 s avant l'expiration, avec un jeton renouvelé : il n'y a aucune coupure visible.

**Limites.** Messages de 16 Kio au plus, battement de cœur STOMP toutes les 10 s.

**Preuves.** `QuoteWebSocketIntegrationTest` (9 cas, vrai client STOMP sur un vrai port) :

- sans jeton, jeton falsifié ou expiré : refus ;
- permission absente, destination inconnue ou SEND : refus ;
- connexion fermée à l'expiration ;
- origine étrangère : refus ;
- chaque refus est vérifié par son code (1008) et sa raison exacte ;
- cas nominal : la cotation est reçue.

`StompDestinationPolicyTest` couvre aussi les chemins piégés.

---

## D8 — Bougies : quatre unités enregistrées, deux calculées (tranche 3)

**Contexte.** UI-07 demande des graphiques de 1 minute à 1 mois, avec volumes. Les bougies doivent survivre à un redémarrage du fil et rester légères en base (ADR-006 : hébergement gratuit, 500 Mo).

**Choix.**

- **Table `candles`** : M1, M5, H1 et D1, clé (symbole, unité, série, début). W1 et MN1 sont calculées à la demande à partir de D1 (F-MKT-11).
- **Trois séries** : `LIVE` (prix du moteur), `HISTORICAL` (historique importé ou synthétique), `REPLAY` (rejeu en cours, D10). Le graphique journalier assemble l'historique puis les journées du moteur ; le même jour présent dans les deux, la bougie du moteur l'emporte.
- **Agrégation dans le fil** (`CandleAggregator`) : bougies tenues en mémoire à chaque cotation, enregistrées toutes les 5 s avec le **volume ajouté depuis le dernier envoi**. L'enregistrement est un `INSERT … ON CONFLICT` qui additionne le volume et garde le plus haut et le plus bas : un redémarrage en pleine bougie ne perd ni ne double rien.
- **Journée de bourse** dans le fuseau de la place ; sur le Forex et le CME, elle commence à 17:00 (colonne `tradingDayStartsAt` des horaires).
- **Conservation** de la série `LIVE` : M1 7 jours, M5 60 jours, H1 2 ans, D1 sans limite (purge toutes les heures par le fil).
- **Source citée** : chaque bougie porte le code de sa source (table `data_sources` : nom, adresse, licence, date de récupération) ; la réponse de `GET /api/v1/market/instruments/{symbol}/candles` liste les sources des bougies rendues (règle d'or 6).

**Option écartée.** Une base de séries temporelles (TimescaleDB) : un service de plus à héberger, pour quelques centaines de milliers de lignes que PostgreSQL indexe très bien.

## D9 — Historique : synthétique d'abord, réel importé ensuite (tranche 3)

**Contexte.** ANA-03 : « au moins 5 ans d'historique journalier, réel si disponible, sinon simulé et étiqueté ». CLAUDE.md §10 : pas de gros fichiers dans git, un script de téléchargement, un README par jeu de données.

**Choix.**

- **Au démarrage du fil**, tout instrument sans historique reçoit **5 ans synthétiques** (1 260 jours ouvrés, F-MKT-12), construits à rebours depuis son prix de référence : la plateforme fonctionne sans aucun téléchargement, et le graphique se raccorde au prix du jour. Source « Synthétique ».
- **`task data:download`** télécharge dans `data/raw/market-history` (ignoré par git), depuis le 01/01/2007 (5 ans exigés ; 2008 pour la future machine à remonter le temps, EXT-01) :
  - Yahoo Finance (graphique journalier JSON) pour les actions, matières premières et devises ;
  - Trésor américain (taux au pair, un CSV par an, domaine public) ;
  - BCE (taux zéro de la courbe AAA, réutilisation avec mention de la source).

  Un `manifest.json` garde l'adresse, la date et l'empreinte SHA-256 de chaque fichier. La commande tourne dans l'image du moteur (seul Docker est requis), en root pour écrire dans le dossier monté, puis rend les fichiers au propriétaire du dossier.
- **`task data:import`** remplace l'historique synthétique, instrument par instrument :
  - bougies Yahoo telles quelles, arrondies au pas ; la journée du téléchargement est écartée ;
  - devises : trois corrections d'erreurs manifestes (F-MKT-14), **chacune listée** dans le rapport ;
  - courbes : Nelson-Siegel ajusté chaque jour avec **une échelle τ commune** à tout l'historique de la devise (F-MKT-04) ;
  - obligations : prix de l'émission sur la courbe réelle du jour (F-MKT-06), source « Prix calculé sur la courbe des taux réelle » ;
  - corrélations estimées sur 2 ans (F-MKT-13), utilisées par le mode Simulé à son redémarrage (la commande relance le fil).
- **Licences.** Yahoo n'autorise qu'un usage personnel : les fichiers restent sur le poste qui les a téléchargés, ne sont ni versionnés ni redistribués, et la licence est affichée à côté du graphique. Le Trésor et la BCE autorisent la réutilisation avec mention de la source.

**Constats sur les données réelles (27/10/2026)**, qui ont guidé ces choix :

- erreurs manifestes sur les devises : EUR/USD et USD/JPY décalés le 08/12/2008, mèches à 0,0066 (EUR/GBP), clôture égale à l'ouverture sur des centaines de jours de 2022 à 2025 ;
- un τ ajusté sur un seul jour (10 ans pour l'euro, au bord de la grille) rendait le niveau de la courbe euro bruité et sa corrélation avec le niveau américain négative (−0,10), contre +0,46 pour les taux à 10 ans observés. Avec le τ commun (2,05 ans) : +0,48 ;
- les valeurs extrêmes réelles sont gardées : pétrole à −37,63 USD le 20/04/2020, franc suisse le 15/01/2015, argent −32 % le 30/01/2026.

**Options écartées.**

- Versionner les fichiers : interdit par CLAUDE.md §10 et par les conditions de Yahoo.
- Une API payante ou à clé (Alpha Vantage, Polygon) : quota gratuit trop bas pour 20 ans × 21 instruments, et une clé à gérer ; ce choix revient en tranche 6 pour le mode Réel différé.
- Corriger toutes les classes d'actifs avec les mêmes seuils : les actions et matières premières ont de vrais mouvements de 25 à 40 % en une séance (IBM −25 % le 14/07/2026, cuivre −20 % le 31/07/2025).

## D10 — Graphique de la fiche actif (PriceChart, tranche 3)

**Contexte.** UI-07 : chandeliers et ligne, de 1 minute à 1 mois, zoom, volumes ; docs/02 §6 : titre, unité, période, source, badge et ligne « À retenir » sur chaque graphique.

**Choix.**

- **TradingView Lightweight Charts 5.2.1** (ADR-001), mention et lien de la licence sur la page « Sources », sans logo sur le graphique (ADR-001, mise à jour du 26/12/2026).
- **Volumes dans un second panneau**, masqué quand l'instrument n'en a pas (devises, obligations).
- **Formats fr-FR portés par chaque série** : prix au pas de cotation, volumes en format court (« 1,1 M »). Un format global de la bibliothèque s'imposerait aussi aux volumes.
- **Dates** : heures dans le fuseau de l'utilisateur pour 1 min à 1 h ; jour seul, en UTC, à partir de 1 j (une bougie journalière reste ce jour-là, même à New York).
- **Direct** :
  - de 1 min à 1 h, la bougie en cours est prolongée à chaque cotation reçue par WebSocket, avec le même découpage que le moteur (périodes alignées sur l'heure UTC, F-MKT-11) ; seule la dernière bougie est redessinée ;
  - à partir de 1 j, les bougies sont relues chaque minute.
- **Lisible par tous** :
  - la période et la phrase « À retenir » portent sur les **bougies visibles** (zoom et défilement compris) ;
  - un badge par nature de données (Historique réel, Synthétique, Simulé, Calculé, Rejeu) ;
  - chaque source est citée avec sa licence et sa date de récupération.
- **Accessibilité** :
  - le canvas est dans une `figure` avec une légende pour les lecteurs d'écran ;
  - unités de temps et type de graphique : groupes de boutons radio (flèches du clavier) ;
  - zoom avant, zoom arrière et « Ajuster » au clavier ;
  - couleurs relues dans les tokens à chaque changement de thème ou de palette.
- **Tests** : jsdom n'a pas de canvas. Un faux graphique (`src/test/fake-chart.ts`) enregistre les appels ; le vrai rendu est vérifié sur la plateforme réelle (`e2e/markets.spec.ts`, axe-core compris).

**Option écartée.** Apache ECharts pour les prix : moins adapté aux longues séries financières (défilement, échelle des prix) ; il reste prévu pour l'analytique (ADR-001).

## D11 — Mode Rejeu historique (tranche 3)

**Contexte.** CLAUDE.md §5 : « rejoue des données réelles à vitesse réglable (×1 à ×1000) ». L'historique est journalier (D9) ; un rejeu doit pourtant bouger seconde après seconde, sans jamais montrer l'avenir.

**Choix.**

- **Horloge virtuelle** (F-MKT-16) :
  - elle part du début de la première journée de bourse de la date choisie (le Forex commence la sienne la veille à 17:00 à New York) ;
  - elle avance de `vitesse` secondes par seconde réelle ;
  - quand toutes les places sont fermées, elle saute à la prochaine ouverture (un week-end ne dure pas deux jours à ×1) ;
  - elle s'arrête à la fin de l'historique.

  Le fil publie l'instant rejoué dans son état (`replay.simulatedAt`). Core-api le relaie et l'interface le prolonge à la vitesse du rejeu entre deux battements de cœur. L'horloge de la barre du haut affiche ainsi la date et l'heure rejouées, et l'état des places suit l'heure virtuelle.
- **Prix dans la journée** (F-MKT-15) : un chemin passe par l'ouverture, le plus haut, le plus bas et la clôture réels (pont brownien, graine par instrument et par jour). L'avancement dans la journée est la part du temps de séance écoulé ; marché ouvert 24 h/24, la part de la journée.
- **Aucune anticipation** :
  - avant la séance, le dernier prix est la clôture de la veille (jamais l'ouverture à venir) ;
  - une séance finie entre deux pas publie sa clôture réelle ;
  - les journées d'avant le départ restent de l'historique ;
  - le départ est au plus tôt le lendemain du premier jour d'historique réel commun : chaque instrument a alors une clôture de veille, donc un prix dès le départ ; aucun prix d'un autre mode ne reste affiché (corrigé au rituel de fin de phase) ;
  - le graphique journalier montre l'historique jusqu'à la date de départ, puis les journées déjà rejouées (série `REPLAY`), jamais les journées réelles qui suivent.
- **Reprise** : après un redémarrage du fil, un rejeu aux mêmes réglages reprend à l'instant publié ; un nouveau rejeu repart d'une série `REPLAY` vide.
- **Retour au mode Simulé** : il repart de ses propres derniers prix (dernières cotations simulées, sinon dernières bougies `LIVE`), jamais d'un prix du passé rejoué.

**Option écartée.** Télécharger des données intrajournalières réelles : gratuites sur quelques semaines seulement, et sous licence restrictive. Le chemin reconstruit est signalé « Rejeu » et documenté (F-MKT-15).

## D12 — Réglages du moteur et journal d'audit des services Python (tranche 3)

**Contexte.** ADM-06 et SEC-07 : chaque action d'administration est inscrite au journal d'audit chaîné, qui vit dans core-api (ADR-005 §5). Le changement de mode se fait dans market-engine, qui possède ses réglages (une base par service, ADR-002).

**Choix.**

- **`GET` et `PUT /api/v1/market/engine-settings`**, permission `simulation_settings:manage` :
  - mode, vitesse (1 à 1000) et date de départ, que l'historique de tous les instruments doit couvrir ;
  - contrôle de version : un changement sur des réglages périmés répond 409 ;
  - erreurs métier en 422 (mode Réel différé pas encore disponible, date hors de l'historique).

  Le fil relit la version chaque seconde et bascule de mode dans la seconde.
- **Boîte d'envoi (outbox)** : l'action d'audit est écrite dans `market.audit_outbox`, dans la **même transaction** que le changement. Le worker `market-feed` la livre toutes les 2 s à `POST /internal/v1/audit-events` de core-api. Livraison au moins une fois : core-api retient l'identifiant de chaque événement (`core.audit_external_events`) et n'inscrit jamais deux fois la même action.
- **Sécurité de la route interne** :
  - jamais routée par le gateway (ADR-002 D2) ;
  - l'appelant présente le jeton de service `INTERNAL_API_TOKEN` (ADR-002 D10), généré par `task env`, comparé en temps constant ;
  - liste fermée des actions qu'un autre service peut inscrire (aujourd'hui `SIMULATION_SETTINGS_CHANGED`) : un service ne peut pas écrire, par exemple, un changement de rôles.
- **Ligne du journal** : acteur et rôles (lus dans le jeton de l'administrateur), cible `ENGINE_SETTINGS`, détails « avant → après », service d'origine, instant de l'action, correlation-id de la requête d'origine (NFR-05).

**Options écartées.**

- Appel synchrone à core-api pendant le changement : une panne de core-api bloquerait l'administration du moteur, ou laisserait un changement sans trace.
- Un journal d'audit par service : il y aurait plusieurs chaînes à vérifier, alors que SEC-07 demande un journal unique, consultable et vérifiable.

## D13 — Indicateurs techniques calculés par le serveur (tranche 4)

**Contexte.** ANA-01 : SMA, EMA, RSI, MACD, Bollinger, ATR et volumes, superposables au graphique, chacun avec une bulle d'explication. CLAUDE.md §5 confie les indicateurs au moteur de marché, et la règle d'or 15 interdit tout calcul de donnée affichée côté interface.

**Choix.**

- **`GET /api/v1/market/instruments/{symbol}/indicators`** avec `specs` répété (`SMA:20`, `BOLLINGER:20:2`, `RSI:14`, `MACD:12:26:9`, `ATR:14`) :
  - écriture vérifiée et expliquée en français (période de 2 à 400, rapide < lente pour la MACD, largeur des bandes de 0,5 à 4) ;
  - 4 indicateurs au plus.
- **Mêmes bougies que le graphique** (historique, direct ou rejeu, D8 à D11). Des **bougies de chauffe** sont chargées en plus, puis écartées : $n - 1$ pour une moyenne simple, $3n$ pour un lissage exponentiel, $3 \times$ lente $+$ signal pour la MACD. La première valeur affichée est déjà juste.
- **Courbes seulement là où l'indicateur est défini** : jamais de valeur inventée avant d'avoir assez de bougies.
- **Interface** :
  - moyennes et Bollinger sur les prix ;
  - RSI (seuils 30 et 70), MACD (signal, histogramme) et ATR chacun dans son panneau ;
  - couleurs de la palette Okabe-Ito, lisible par les daltoniens ;
  - légende avec la dernière valeur (et la lecture du RSI : surachat, survente, zone neutre), une bulle « C'est quoi ? » avec définition et exemple chiffré, et un bouton « retirer ».
- **Mise à jour** : courbes relues toutes les 10 s de 1 min à 1 h, chaque minute à partir de 1 j.

**Options écartées.**

- Calcul dans le navigateur, directement sur les bougies affichées : formules écrites deux fois (Python pour le backtesting en Phase 5, TypeScript ici), au risque qu'elles divergent.
- Bibliothèque d'analyse technique (TA-Lib) : dépendance native difficile à installer, alors que six formules courtes, testées à la main, suffisent.

**Limite.** La bulle n'a pas encore de lien vers une leçon : l'Académie arrive en Phase 6. Le lien sera ajouté avec les leçons.

## D14 — Indicateurs macroéconomiques : trois sources officielles, sans clé (tranche 5a)

**Contexte.** UI-06 demande les taux directeurs, l'inflation, le chômage et le PIB, avec date de mise à jour et source. ANA-02 en aura besoin pour les devises (taux directeurs et inflation des deux pays). Les zones utiles sont celles des devises cotées : États-Unis, zone euro, Royaume-Uni, Japon, Suisse. Contrainte du projet : coût nul, aucun compte à créer.

**Choix.**

- **Trois fournisseurs publics, sans clé ni compte**, interrogés en SDMX (format CSV) :

  | Indicateur | Zones | Source | Série |
  |---|---|---|---|
  | Taux directeur (fin de mois) | les 5 | BRI | `WS_CBPOL` |
  | Inflation sur un an | les 5 | BRI | `WS_LONG_CPI`, unité 771 |
  | Chômage (corrigé des variations saisonnières) | US, GB, JP, CH | OCDE | `DF_IALFS_UNE_M` |
  | Croissance du PIB en volume sur un an | US, GB, JP, CH | OCDE | `DF_QNA_EXPENDITURE_GROWTH_OECD`, mesure `GY` |
  | Chômage, croissance du PIB | zone euro | BCE | `LFSI`, `MNA` |

- **La fréquence la plus fine** de chaque pays est gardée (mensuelle, sinon trimestrielle, sinon annuelle) : la Suisse ne publie pas de chômage mensuel à l'OCDE, son chiffre est trimestriel.
- **Taux décimaux** dans le code, la base et l'API (0.03875), comme tous les taux (`docs/formules.md`, conventions) ; pourcentages et points à l'écran seulement. L'écart avec le chiffre précédent est un écart de taux (F-MAC-01), affiché en points.
- **Instantané dans la migration 0006** : les deux derniers chiffres de chaque indicateur, récupérés le 28/10/2026 à 01:00 UTC. L'écran fonctionne dès `task up`, sans réseau. `task data:download` puis `task data:import` les remplacent par l'historique complet depuis 2007 (3 724 chiffres au 28/10/2026) et mettent à jour la date de récupération citée.
- **Observation manquante** (« NaN » dans le fichier, ex. : inflation américaine d'octobre 2025, non publiée) : ignorée à la lecture, et refusée par la table (`CHECK`).
- **`GET /api/v1/market/macro-indicators`** (permission `market:read`) : pour chaque zone et indicateur, le dernier chiffre, le précédent, l'écart et la source ; puis les sources avec licence et date de récupération.
- **Interface** : carte « Indicateurs macroéconomiques » sous la liste des instruments (page Marchés) :
  - tableau zones × indicateurs : valeur, écart avec flèche et signe (jamais la couleur seule, et ni vert ni rouge : une hausse n'est ni bonne ni mauvaise en soi), période publiée ;
  - bulle « C'est quoi ? » par indicateur, badge « Statistique officielle », sources citées ;
  - ligne « À retenir » : les banques centrales qui ont changé leur taux le dernier mois publié.

**Options écartées.**

- **FRED** (Réserve fédérale de Saint-Louis) : clé d'API obligatoire (donc un compte), et le service ne répond pas depuis le poste de développement.
- **Banque mondiale** : chiffres annuels seulement, trop lents pour une salle de marché.
- **Saisie manuelle** des chiffres : pas de source vérifiable, ni d'historique pour les phases suivantes (analyses, stress tests).

**Limite.** Les chiffres macroéconomiques sont publiés une fois par mois ou par trimestre : « en temps réel » signifie ici le dernier chiffre publié, daté et sourcé ; l'écran le dit. L'actualisation est manuelle (`task data:download`, `task data:import`) ; l'écran d'administration des données (ADM-02, tranche 7) la proposera.

## D15 — Fiche fondamentale des 4 classes d'actifs : comptes officiels lus en XBRL, ratios au cours du moment, notations, facteurs (tranche 5b)

**Contexte.** ANA-02 demande une fiche par instrument : pour une action, chiffre d'affaires, bénéfice, BPA, PER, dividende et endettement ; pour une paire de devises, taux directeurs et inflation des deux pays ; la source et la date. Contrainte du projet : coût nul, aucun compte à créer.

**Choix (étape 5b-1 : actions et devises).**

- **Comptes lus dans les rapports officiels, au format XBRL**, sans clé :
  - sociétés américaines (Coca-Cola, JPMorgan Chase, IBM) : SEC EDGAR, API `companyfacts` (rapports 10-K) ;
  - sociétés européennes (TotalEnergies, Sanofi, Airbus) : filings.xbrl.org, rapports annuels ESEF au format xBRL-JSON (déposés à l'AMF et à l'AFM).
- **Une table de correspondance par société** (`fundamentals_sources.py`) : chaque société balise ses comptes à sa façon. Pour chaque indicateur, la table dit quels concepts XBRL lire, et les additionne pour la dette. Exemples :
  - TotalEnergies : chiffre d'affaires hors droits d'accises ;
  - Sanofi : ventes nettes ;
  - Airbus : dette sous ses propres concepts.

  Chaque chiffre garde ses concepts et le lien du rapport d'origine.
- **Exercice publié et précédent** (les comparatifs du même rapport) : croissance sur un an (F-ANA-10). Seuls les faits annuels et sans axe sont lus (ni trimestres, ni ventilations).
- **Dividende par action tel que publié**, avec sa nature (proposé au titre de l'exercice, versé ou déclaré pendant l'exercice) : les sociétés ne balisent pas la même chose, l'écran le dit.
- **Ratios au dernier cours** du fil des prix (Redis) : PER, rendement du dividende (F-ANA-06, F-ANA-07). Si les comptes sont dans une autre devise que le cours (TotalEnergies : USD contre EUR), conversion au cours du moment de la paire, renvoyée avec la fiche.
- **Endettement** (dette nette / capitaux propres, F-ANA-08) ; pour une banque, **levier** (actif / capitaux propres, F-ANA-09).
- **Pas de ratio au cours pendant un rejeu** : un cours de 2008 rapporté aux comptes de 2025 mélangerait deux époques ; l'écran l'explique.
- **Paire de devises** : taux directeur et inflation des deux zones (D14), et leurs écarts (F-MAC-02), avec la ligne « À retenir » sur le portage.
- **Instantané dans la migration 0007** (comptes 2025 et 2024, rapports récupérés le 28/10/2026 à 01:51 UTC) ; `task data:download` puis `task data:import` le remplacent par les derniers rapports (environ 50 Mo de plus à télécharger).
- **`GET /api/v1/market/instruments/{symbol}/fundamentals`** (permission `market:read`) ; carte « Analyse fondamentale » de la fiche actif (badge « Comptes publiés » ou « Statistique officielle »).

**Choix (étape 5b-2 : obligations et matières premières).**

- **Obligation** : coupon et échéance du catalogue, **rendement actuariel** au dernier prix (F-ANA-11), calculé à la date du marché (rejouée pendant un rejeu). Contrairement au PER, il garde son sens pendant un rejeu : prix et échéance restante sont de la même époque.
- **Notations** de l'État émetteur (S&P Global Ratings, Moody's, Fitch) : note, perspective, date de la dernière décision et source, dans `issuer_ratings` (migration 0008). Aucune agence ne publie ses notes en données ouvertes ; elles ont été relevées le 28/10/2026 :
  - France et Allemagne : sur les pages officielles des agences de la dette (Agence France Trésor, Finanzagentur) ;
  - États-Unis : auprès de Moody's et de la presse financière (Reuters, Bloomberg).

  Elles seront modifiables par l'administrateur (ADM-02, tranche 7).
- **Matière première** : 4 facteurs d'offre, de demande, de stocks ou financiers par contrat, chacun avec son effet sur le prix et la publication à suivre (EIA, AIE, NOAA, World Gold Council, Silver Institute, ICSG). Table `commodity_factors`, badge « Contenu pédagogique » : c'est un texte rédigé, pas une donnée de marché. Chaque adresse citée a été vérifiée ; celle de l'OPEP refuse les accès automatiques, on cite donc le rapport de l'AIE, qui couvre l'offre de l'OPEP+.

**Options écartées.**

- **Fournisseurs de données financières gratuits** (Alpha Vantage, Financial Modeling Prep…) : clé et compte obligatoires, quotas, conditions de réutilisation restrictives.
- **Chiffres recopiés à la main** depuis les rapports PDF : pas de mise à jour automatique, risque d'erreur de recopie, provenance moins vérifiable qu'un concept XBRL.
- **Retraitements d'analyste** (BPA courant, dette locative, placements déduits) : chaque société a les siens. On garde une définition simple, la même pour tous, écrite dans les fiches de formules.

**Limites.**

- Le BPA publié comprend les opérations abandonnées (Sanofi 2025 : cession d'Opella), ce qui gonfle le bénéfice et abaisse le PER.
- L'endettement calculé peut différer du « gearing » publié par la société (définitions différentes).
- La table de correspondance est à revoir si une société change ses concepts XBRL : l'import signale alors un indicateur manquant.
- Les notations sont un relevé daté, pas un flux : une décision d'agence postérieure au 28/10/2026 n'apparaît qu'après sa saisie (ADM-02).
- Le rendement actuariel est calculé sur le prix du moteur (simulé, rejoué ou calculé sur la courbe réelle) : c'est le rendement à ce prix, pas une cotation du marché.

## D16 — Fil d'actualités : flux RSS, titres et liens seulement (tranche 5c)

**Contexte.** UI-06 et OBJ-03 demandent un fil d'actualités financières en temps réel. CLAUDE.md §10 : stocker titre, source, date et lien, **jamais le texte intégral**. ADM-02 demande des flux configurables. Contrainte du projet : coût nul, aucun compte.

**Choix.**

- **Flux RSS gratuits, sans clé**, configurés dans `news_feeds` (migration 0009) :
  - communiqués des 5 banques centrales des devises cotées (BCE, Fed, Banque d'Angleterre, Banque du Japon, BNS), étiquetés par zone ;
  - titres de Yahoo Finance pour chaque instrument qui a un symbole Yahoo (16 flux), étiquetés par instrument.
- **Processus à part, `news-feed`** (même image que le moteur, autre commande, comme `market-feed`) : lecture de tous les flux actifs **toutes les 15 minutes**, une demi-seconde de pause entre deux flux. Un flux en panne (réseau, format) est noté (`last_error`, pour l'administrateur) sans arrêter les autres. Un battement de cœur Redis toutes les 15 s sert à la vérification de santé de Docker.
- **Lecture XML sûre** : `defusedxml` refuse les bombes d'entités (« billion laughs ») et les entités externes ; seul le RSS 2.0 est accepté. Date : `pubDate`, sinon `dc:date`, sinon la date d'événement RSS-CB des banques centrales (BNS) ; une date sans fuseau est refusée plutôt que devinée.
- **Rien d'autre que le titre, le lien et la date** : le résumé et le contenu ne sont jamais lus. **Seuls les liens http(s)** sont gardés : un lien `javascript:` glissé dans un flux s'exécuterait au clic.
- **Un article n'est gardé qu'une fois** (lien unique) : repris par plusieurs flux Yahoo, il réunit leurs étiquettes. Conservation : 90 jours.
- **`GET /api/v1/market/news`** (permission `market:read`), avec un `symbol` facultatif :
  - action, matière première : titres de son flux ;
  - paire de devises : aussi les communiqués des banques centrales de ses deux devises ;
  - obligation : ceux de la banque centrale de sa devise.
- **Interface** : carte « Actualités financières » de la page Marchés et carte « Actualités » de chaque fiche actif :
  - titre-lien vers l'article d'origine (nouvel onglet, `noopener noreferrer`), éditeur et date ;
  - langue du titre déclarée (`lang="en"`, WCAG 3.1.2) ;
  - mention « titres et liens seulement », heure de la dernière lecture, sources citées.

**Options écartées.**

- **API d'actualités** (NewsAPI, Finnhub, Alpha Vantage News) : clé et compte obligatoires, quotas, et souvent le texte des articles, que l'on ne veut pas.
- **Lecture des flux par l'API à chaque affichage** : lent, et chaque visiteur solliciterait les éditeurs.
- **Collecte dans le processus `market-feed`** : un flux lent retarderait les prix.

**Limites.**

- La pertinence des titres Yahoo par instrument est celle de Yahoo : certains parlent du marché en général.
- Les titres sont en anglais, comme leurs sources (traduction hors périmètre).
- Les conditions d'utilisation des flux de la Banque d'Angleterre, de la Banque du Japon et de la BNS ne sont pas vérifiées en détail. Seuls des titres, dates et liens vers leur site sont repris, sans aucun texte.
- Pour Yahoo, aucune condition propre à ses flux n'a été trouvée : on applique l'ancienne licence de Yahoo News (usage non commercial, attribution).

---

## D17 — Mode Réel différé : Yahoo Finance minute par minute, repli automatique sur le Simulé (tranche 6)

> Complété par [ADR-010](ADR-010-sources-temps-reel.md) (étape B2) : deux fournisseurs (Yahoo Finance, Banque centrale de Tunisie), santé et repli par fournisseur, délai publié par place, Réel différé par défaut.

**Contexte.** CLAUDE.md §5, troisième mode du moteur : un adaptateur vers un fournisseur gratuit, derrière une interface `MarketDataProvider`, avec cache et **repli automatique sur le mode Simulé** si le quota est atteint ou la source indisponible. Le mode actif est toujours affiché. Exigences : UI-06 et OBJ-03 (informations en temps réel), ADM-06 (choix du mode). Contraintes du projet : coût nul, aucun compte, aucune clé.

**Choix.**

- **Fournisseur : Yahoo Finance**, graphique journalier v8 (`/v8/finance/chart/{symbole}?interval=1d&range=1d`), sans clé.
  - Sa partie `meta` donne le dernier cours et son heure, la clôture de la veille, le plus haut, le plus bas et le volume de la séance ; l'ouverture vient de la dernière barre (sur le CME, celle de la séance du soir).
  - C'est déjà la source de l'historique réel (D9) : les instruments ont déjà leur symbole Yahoo (`history_symbol`).
  - Le moteur ne connaît que l'interface `MarketDataProvider` (`latest_quote(symbole)`), avec deux erreurs : **quota** (HTTP 429) et **indisponible** (réseau, autre statut, réponse illisible). Un autre fournisseur gratuit pourrait remplacer Yahoo sans toucher au fil des prix.
- **Rythme et cache.**
  - Chaque instrument est demandé **une fois par minute**, à tour de rôle, avec **au moins 2 s** entre deux questions : 16 symboles, une question toutes les 3,75 s.
  - Le dernier cours reçu sert de cache : il n'est publié que s'il a changé (heure ou prix) ; il est repris au redémarrage, comme toute cotation (Redis).
- **Ce qui reste simulé.**
  - Les **5 obligations**, sans cotation gratuite en séance, gardent leur prix simulé et leur badge « Simulé » : sur leur ligne de l'écran Marchés, dans le bandeau, sur leur fiche.
  - Une ligne ne montre un badge que si son prix diffère du mode affiché en tête (`QuoteSourceMark`).
- **Repli automatique (`ProviderHealth`).**
  - **3 échecs de suite** : repli « indisponible », nouvel essai **5 minutes** plus tard.
  - **Quota atteint** (429) : repli immédiat, nouvel essai **15 minutes** plus tard.
  - Pendant le repli, les instruments repassent au simulé **sans saut**, car le simulateur repart du dernier cours réel reçu. L'état publié (`market.status`) donne la raison, le début du repli et l'heure du prochain essai.
  - Le badge de la plateforme devient **« Simulé (repli) »** ; sa bulle et la page Paramètres de simulation expliquent la raison et le prochain essai.
  - La première réponse réussie met fin au repli.
- **Deux heures par cotation** (`Quote`, message Redis, `QuoteResponse`, WebSocket) :
  - `generatedAt` : l'heure de publication, qui ordonne les cotations chez core-api et dans le navigateur ;
  - `quotedAt` : l'instant du prix sur sa place. C'est l'heure du cours chez le fournisseur en Réel différé, l'instant rejoué en Rejeu, et `generatedAt` en Simulé.
  - La fiche actif affiche « cours de 21:00:02 sur sa place, différé par le fournisseur » ; la fiche fondamentale date ses ratios de cet instant.
- **Bougies : série `REAL`** (migration 0010), à part.
  - Instruments servis par le fournisseur : bougies de **ses seuls cours**, datées de `quotedAt`. Volume : l'écart du volume cumulé de la séance (F-MKT-11), nul à la première cotation reçue d'une séance.
  - Obligations : leurs bougies simulées, enregistrées avec la source « Simulé ».
  - **Un graphique ne mêle jamais deux sources.** Le navigateur ne prolonge la dernière bougie qu'avec une cotation de même source : un prix de repli ne s'ajoute pas à des bougies réelles.
- **Audit** : entrer en Réel différé et en sortir s'inscrit au journal, comme tout changement de mode (D12).

**Options écartées.**

- **Fournisseurs à clé** (Alpha Vantage, Finnhub, Twelve Data, Polygon) : compte et clé obligatoires, alors que le projet n'en crée aucun ; quotas gratuits à surveiller.
- **Yahoo `v7/finance/quote`** (plusieurs symboles par requête) : exige désormais un jeton de session (« crumb ») et un cookie. C'est fragile.
- **Repli au premier échec** : une seule erreur réseau ferait clignoter le mode de toute la plateforme.
- **Bougies réelles et simulées dans une même série** : le graphique d'un instrument mêlerait des prix de natures différentes.

**Défaut corrigé au passage (tranche 3).** En Rejeu, la bougie en cours du navigateur était datée de l'heure réelle de publication : le graphique d'un passé rejoué recevait des bougies datées d'aujourd'hui. Elle est désormais datée de `quotedAt`, l'instant rejoué (`chart-data.test.ts`, écrit avant la correction).

**Limites.**

- Yahoo n'a pas d'API officielle : son format peut changer sans préavis. Le repli protège la plateforme ; les tests, sur des réponses réelles enregistrées, montrent un changement de format.
- Le délai dépend de la place, et c'est Yahoo et les bourses qui le fixent : l'heure du cours est donc toujours affichée.
- La bougie journalière du jour commence au premier cours reçu, pas à l'ouverture de la séance ; la carte « Cotation » donne l'ouverture exacte.
- À l'entrée en Réel différé, les premiers cours réels arrivent en une minute ; jusque-là, chaque ligne garde son badge « Simulé ».
- Les obligations repartent d'une série vide : pas de graphique intrajournalier avant leur prochaine séance.
- Un symbole que Yahoo ne connaîtrait plus échouerait seul, entre des réponses réussies : il ne déclencherait pas le repli. Il resterait simulé, et étiqueté comme tel.
- Après un retour au mode Simulé, une place fermée garde son dernier cours réel, étiqueté « Réel différé » sur sa ligne, jusqu'à sa prochaine séance : le prix affiché est bien ce cours réel.

---

## D18 — Paramètres des modèles de prix réglés par l'administrateur (tranche 7a)

**Contexte.** ADM-06 et PROMPTS.md (Phase 3) : l'administrateur règle les paramètres des simulations, dont « volatilités, dérives, sauts » et la vitesse du rejeu. Le mode et le rejeu sont faits (D11, D12, D17). Restaient les paramètres des modèles (F-MKT-01 à 08), en base depuis la tranche 2 (`simulation_parameters`, `curve_parameters`), mais modifiables seulement par migration.

**Choix.**

- **Le modèle d'un instrument est fixe ; ses paramètres se règlent.**

  | Modèle | Instruments | Paramètres réglables |
  |---|---|---|
  | Merton (avec sauts) | actions | dérive, volatilité, fréquence, taille moyenne et dispersion des sauts |
  | Brownien géométrique | devises | dérive, volatilité |
  | Retour à la moyenne | matières premières | vitesse de retour, prix d'équilibre, volatilité |
  | Courbe des taux | obligations | aucun : elles suivent la courbe de leur devise |

  Courbes des taux (une par devise) : vitesse de retour de Vasicek et volatilités du niveau, de la pente et de la courbure de Nelson-Siegel. Le volume quotidien moyen, mesuré sur les données réelles, n'est pas réglable.
- **Bornes larges mais jamais absurdes**, écrites une fois dans le domaine (`model_parameters.py`) :
  - dérive de −50 % à +50 % par an ; volatilité de 1 % à 200 % ;
  - 0 à 50 sauts par an, de taille moyenne −50 % à +50 %, dispersion jusqu'à 100 % ;
  - vitesse de retour de 0,01 à 50 par an ; volatilités des facteurs de courbe jusqu'à 5 points par an.

  L'API les envoie avec les paramètres (`limits`) : le formulaire et le serveur appliquent les mêmes bornes. Une valeur hors bornes, ou un paramètre qui n'est pas celui du modèle (des sauts sur une devise), est refusée (422) ; des paramètres modifiés entre-temps aussi (409).
- **Saisie dans l'unité de l'administrateur.** Il saisit des pourcentages (19 %), des points de taux (0,80) ou des fréquences par an ; le moteur reçoit des décimales (0.19), comme partout dans le code. Une bulle « C'est quoi ? » définit chaque paramètre avec un exemple chiffré.
- **Suivi dans la seconde, sans casser un rejeu.**
  - Une nouvelle version des paramètres (`engine_settings.parameters_version`) est écrite dans la même transaction que le changement.
  - Le fil des prix la relit chaque seconde. Hors rejeu, il se reconstruit avec les nouveaux paramètres, en repartant des derniers prix publiés : aucun saut de prix.
  - Le rejeu n'utilise pas ces paramètres, et sa position est liée à la version des réglages (inchangée) : il continue sans repartir de zéro.
- **Audit** : action `SIMULATION_PARAMETERS_CHANGED` (« Paramètres des modèles modifiés »), avec chaque valeur « avant → après », par la boîte d'envoi (D12). Rien n'est inscrit si rien ne change.
- **Écran** : page Paramètres de simulation.
  - Un onglet par classe d'actifs, une colonne par paramètre, et un bouton « Régler » qui ouvre le formulaire.
  - Les courbes des taux ont leur propre tableau.

**Options écartées.**

- **Augmenter la version des réglages à chaque paramètre modifié** : simple, mais un rejeu en cours repartirait de sa date de départ.
- **Choisir le modèle de chaque instrument** : changer le modèle d'une action en retour à la moyenne n'a pas de sens pédagogique ici, et chaque modèle a ses propres paramètres.
- **Bornes écrites aussi dans l'interface** : deux sources de vérité qui finiraient par différer.

**Limites.**

- Un changement de paramètres ne recalcule pas l'historique synthétique (F-MKT-12) : il ne touche que les prix à venir.
- Les corrélations (F-MKT-13) ne se règlent pas : elles sont estimées sur l'historique réel.

---

## D19 — Flux d'actualités gérés par l'administrateur, sans falsification de requête (tranche 7b)

**Contexte.** ADM-02 : l'administrateur gère « les données du marché et les actualités ». Le critère d'acceptation d'ADM demande un écran par élément : liste, recherche, création, modification, archivage, et chaque action auditée. Les flux RSS (D16) n'étaient modifiables que par migration. Or une adresse saisie, lue ensuite par le serveur à l'intérieur du réseau Docker, est le cas typique de la **falsification de requête côté serveur** (SSRF) : elle pourrait faire lire core-api, PostgreSQL ou les métadonnées de l'hébergeur.

**Choix.**

- **Routes** `GET`, `POST /api/v1/market/news-feeds`, `PUT …/{code}` et `PUT …/{code}/status`, permission `market_data:manage`. Chaque flux a une version : une modification croisée donne un 409.
- **Règles d'un flux**, vérifiées par le serveur (422) :
  - il cite une source de flux RSS de la table des sources ;
  - ses instruments existent et sont actifs ;
  - son code est unique (409), et son adresse n'est pas déjà lue par un autre flux (409).
- **Adresse publique, à deux moments :**
  - **À la saisie** (`feed_address.py`) :
    - HTTPS seulement ;
    - pas d'adresse IP, pas de port, pas d'identifiants ;
    - pas de nom interne à un seul mot (`core-api`), ni `localhost`, ni suffixe privé (`.internal`, `.local`…).
  - **À la lecture**, dans le processus `news-feed` : avant chaque requête, redirections comprises, le nom est résolu, et toutes ses adresses doivent être publiques. Sont refusées les adresses privées, de bouclage, de lien local (169.254.x.x, métadonnées) et réservées. La règle tient même si un nom public mène à une adresse privée (DNS piégé), ou si une redirection mène ailleurs.
  - Une requête refusée n'est jamais envoyée. L'erreur est notée sur le flux, comme une panne.
- **Archiver plutôt que supprimer** :
  - un flux archivé n'est plus lu, et ses titres quittent le fil ;
  - réactivé, il les rend.

  Aucune suppression depuis l'interface (règle d'or 10) : les titres gardés le restent, puis la conservation de 90 jours les retire.
- **Audit** : actions `NEWS_FEED_CREATED`, `NEWS_FEED_UPDATED` (champs « avant → après ») et `NEWS_FEED_STATUS_CHANGED`, par la boîte d'envoi (D12).
- **Écran** « Données de marché et actualités » :
  - recherche sans accents (éditeur, code, adresse, symbole) et filtre Actifs, Archivés, Tous ;
  - pour chaque flux, la dernière lecture, l'erreur éventuelle et les titres gardés ;
  - formulaire d'ajout et de modification, et bouton Archiver ou Réactiver.

**Options écartées.**

- **Liste blanche de domaines** (BCE, Fed, Yahoo…) : sûre, mais elle empêcherait l'administrateur d'ajouter un éditeur, ce qu'ADM-02 demande.
- **Contrôle à la saisie seulement** : un nom public peut ensuite mener à une adresse privée, ou rediriger vers un service interne.
- **Suppression d'un flux** : irréversible, et sans intérêt pédagogique face à l'archivage.

**Limites.**

- Entre la résolution du nom et la connexion, le DNS pourrait changer (fenêtre de quelques millisecondes) : un défaut connu de ce type de contrôle. Le réseau `news-feed` n'a pas d'autre protection (pare-feu sortant) dans cette version locale.
- Un flux ajouté n'est lu qu'à la collecte suivante (15 minutes au plus).

---

## D20 — Instruments et sources de données gérés par l'administrateur (tranche 7c)

**Contexte.** ADM-02 demande de gérer « les données du marché » : pour chaque élément, liste, recherche, création, modification et archivage, chaque action auditée. Le catalogue (21 instruments, D1) et les sources citées (règle d'or 6) n'étaient modifiables que par migration. Un instrument est relié à beaucoup de choses : modèle de prix, historique, corrélations, cotations, fiche fondamentale.

**Choix.**

- **Routes** :
  - `GET` et `POST /api/v1/market/admin/instruments`, `PUT …/{symbol}`, `PUT …/{symbol}/status` ;
  - `GET /api/v1/market/data-sources`, `PUT …/{code}` ;
  - permission `market_data:manage` ; versions (409) ; actions d'audit `INSTRUMENT_CREATED`, `INSTRUMENT_UPDATED`, `INSTRUMENT_STATUS_CHANGED`, `DATA_SOURCE_UPDATED`.
- **Ajout d'un instrument, des 4 classes** (`instrument_definition.py`) :
  - **chaque classe a ses places** (actions : New York ou Paris ; obligations : Trésor américain ou zone euro ; matières premières : CME ; devises : Forex), et **la place donne la devise** : l'administrateur ne peut pas saisir une devise incohérente ;
  - une paire a pour symbole ses deux devises accolées, prises parmi les 5 zones suivies ; une obligation a un émetteur, un coupon de 0 à 20 %, une échéance dans les 50 ans, 1, 2 ou 4 coupons par an ;
  - **son modèle de prix de départ** est celui de sa classe : actions Merton, devises GBM, matières premières retour à la moyenne (équilibre au prix de départ), obligations la courbe de leur devise. Ses paramètres se règlent ensuite (D18) ;
  - **le prix d'une obligation se calcule** sur la courbe des taux de sa devise (F-MKT-07) : il n'est pas saisi ;
  - **5 ans d'historique synthétique** (F-MKT-12) sont créés aussitôt ; le fil des prix se reconstruit (version des paramètres, D18) et le cote dans la seconde.
- **Corrélations** : l'instrument ajouté n'a pas d'historique réel, donc l'estimation (F-MKT-13) ne le couvre pas. Elle est **complétée** par les valeurs par défaut, atténuées s'il le faut, au lieu d'être abandonnée pour tout le marché (F-MKT-17).
- **Rejeu** : les dates de départ possibles sont celles de l'historique **réel** commun. Un instrument au seul historique synthétique ne raccourcit pas le rejeu ; il n'a simplement pas de prix les jours d'avant son historique.
- **Modification** : seulement les informations descriptives (nom, description, secteur, unité, émetteur et pays, symbole chez Yahoo). La place, la devise, le pas de cotation, le coupon et l'échéance ne changent plus : l'historique et les cotations en dépendent.
- **Archivage** :
  - l'instrument quitte le catalogue (écran Marchés, bandeau, recherche, fiche en 404) et le fil des prix ;
  - rien n'est supprimé, et réactivé, il revient.
- **Sources** : leur nom, leur lien (http ou https seulement, comme les liens d'actualités) et leur licence se corrigent. La date de récupération vient des imports et des collectes, jamais d'une saisie.
- **Écran** : onglets « Instruments », « Flux d'actualités », « Sources de données » ; formulaire d'ajout dont les champs suivent la classe choisie.

**Options écartées.**

- **Créer une seule classe d'actifs** (actions) : plus simple, mais ADM-02 ne fait pas d'exception.
- **Permettre de modifier les caractéristiques financières** : un coupon modifié rendrait faux l'historique et les cotations passées.
- **Corrélations par défaut pour tout le marché dès qu'un instrument manque à l'estimation** : c'était le comportement d'avant ; il effaçait les corrélations réelles pour un seul ajout.
- **Supprimer un instrument** : irréversible ; l'archivage suffit (règle d'or 10).

**Limites.**

- Un instrument ajouté n'a pas de fiche fondamentale (comptes, notations, facteurs). Ces données, éditoriales ou importées, s'ajoutent par import.
- Son historique réel n'existe qu'après un import (`task data:download`, puis migration ou import), s'il a un symbole Yahoo ; jusque-là, il est étiqueté « Synthétique ».
- Les parcours réels n'ajoutent pas d'instrument : il resterait, archivé, dans la base locale. L'ajout est vérifié sur une vraie base par les tests d'intégration, et le refus d'un symbole déjà pris sur la plateforme réelle.

---

## Conséquences

- Le moteur de marché lit désormais sa base. Ses tests d'intégration utilisent un vrai PostgreSQL (Testcontainers), avec le même rôle et les mêmes migrations qu'en production.
- Un instrument n'est jamais créé à la main en base : on l'ajoute par une migration, puis par l'administration en tranche 7.
- Le broker STOMP reste en mémoire dans core-api (ADR-002 D12). Démarrer plusieurs core-api demanderait un relais (RabbitMQ), hors périmètre.
- Le mode Simulé ne connaît pas les jours fériés (D2) : le fil continue un 25 décembre. Le Rejeu, lui, suit l'historique réel : un jour sans cotation ne bouge pas.
- Les autres services Python (ai-service, risk-lab) inscriront leurs actions d'administration par la même boîte d'envoi (D12) ; la logique de livraison sera alors partagée dans une bibliothèque commune.
