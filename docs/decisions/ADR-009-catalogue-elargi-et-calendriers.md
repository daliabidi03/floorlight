# ADR-009 — Catalogue élargi, indices de référence et calendriers des places (étape B1)

- **Statut :** accepté le 28/10/2026 (demande de l'utilisateur ; choix techniques en autonomie)
- **Exigences :** TRD-01, OBJ-02, UI-06, UI-07, ANA-02, ANA-03, UI-05 (indices de référence, Phase 4)
- **Documents liés :** [ADR-007](ADR-007-marches-et-donnees.md) D1, D2, D5, D9, D15, D20 ; [`docs/formules.md`](../formules.md) F-MKT-05 ; migration `services/market-engine/alembic/versions/0014_catalogue_elargi.py`

## Contexte

Le catalogue de la Phase 3 comptait 21 instruments sur 6 places, sans jours fériés. L'utilisateur demande, avant la Phase 4 :

- au moins 25 actions (États-Unis, Europe, Asie, quelques marchés émergents, par secteur) ;
- au moins 12 paires de devises, dont USD/TND et EUR/TND ;
- au moins 10 matières premières (or, argent, cuivre, Brent, WTI, gaz naturel, blé, maïs, café, sucre) ;
- au moins 8 obligations (États-Unis à 2, 5, 10 et 30 ans, Allemagne, France, Italie, Tunisie simulée et étiquetée) ;
- les indices non négociables S&P 500, Euro Stoxx 50 et TUNINDEX, références de la Phase 4 ;
- pour chaque instrument : sa fiche, ses horaires de séance, sa devise, sa source ;
- les horaires calculés sur l'heure réelle de chaque place, avec les jours fériés quand la source les donne.

## Décisions

### D1 — 62 instruments sur 21 places

| Classe | Nombre | Détail |
|---|---|---|
| Actions | 27 | États-Unis 9 (NYSE, Nasdaq), Europe 8 (Paris, Amsterdam, Francfort, Zurich), Asie 8 (Tokyo, Hong Kong, Taïwan, Corée, Inde), Brésil 2 ; 12 secteurs |
| Obligations | 8 | Trésor US 2028, 2031, 2035, 2055 ; Bund 2035, OAT 2036, BTP 2036 ; BTA Tunisie 2033 (simulé) |
| Matières premières | 10 | WTI, Brent, gaz naturel, or, argent, cuivre, blé, maïs, café, sucre |
| Devises | 14 | les 5 de la Phase 3, AUD/USD, USD/CAD, et une paire face au dollar pour chaque devise d'action (HKD, TWD, KRW, INR, BRL), USD/TND, EUR/TND |
| Indices | 3 | S&P 500, Euro Stoxx 50, TUNINDEX |

Chaque devise d'une action a sa paire face au dollar : en Phase 4, un portefeuille en USD, EUR ou TND pourra convertir toute position au taux du moment (TRD-04).

Les symboles internes suivent la règle de la Phase 3 (majuscules, chiffres, tirets) : les codes des places d'Asie sont gardés tels quels (`7203` pour Toyota, `0700` pour Tencent), comme sur un vrai terminal.

Pas d'action tunisienne : aucune source libre de cotations de la Bourse de Tunis (vérifié en étape B). Le TUNINDEX est donc simulé (D3).

### D2 — Une classe INDEX, suivie mais non négociable

| Option | Avantage | Inconvénient |
|---|---|---|
| A. Ranger les indices parmi les actions | aucun changement de schéma | un indice paraîtrait achetable ; le moteur d'ordres devrait le repérer autrement |
| B. **Une 5e valeur `INDEX` et `isTradable = false`** (retenue) | onglet « Indices », badge « Non négociable », refus des ordres facile en Phase 4 (`isTradable`) | `AssetClass` compte 5 valeurs : CLAUDE.md §8 en liste 4 (les classes négociables du sujet) |

Un indice se simule comme une action diversifiée : modèle de Merton, volatilité plus faible (13 % pour le S&P 500, 15 % pour l'Euro Stoxx 50), sauts plus rares (0,3 par an). Il n'a pas d'analyse fondamentale : sa fiche l'explique.

### D3 — Données de départ : relevées, datées, citées

- Prix de départ, volatilité réalisée sur un an, volume quotidien moyen (60 dernières séances) : Yahoo Finance, graphique journalier relevé le 28/10/2026.
- Chaque instrument garde **la source de son prix de départ** (`reference_price_source`), affichée sur sa fiche : « Yahoo Finance, dernier cours du 27/10/2026 », « Calculé sur la courbe des taux… », « Saisi par l'administrateur le … ».
- USD/TND : la série de Yahoo contient des sauts isolés (20 % de volatilité calculée, sans rapport avec un dinar géré par la BCT) ; la volatilité retenue est 6 %, l'ordre de grandeur d'EUR/USD et d'EUR/TND. Choix signalé dans la migration.
- TUNINDEX : 18 703,05 points à la clôture du 02/10/2026 (Tunisie Valeurs, cité par AllAfrica le 03/10/2026) ; volatilité 10 %, un ordre de grandeur sans historique libre pour la mesurer. Badge « Simulé » et historique « Synthétique » à l'écran.
- Courbe du dinar : **synthétique**, aucune courbe des BTA n'étant publiée sous licence libre. Taux court 7 % (taux directeur de la BCT, maintenu le 29/07/2026), taux long 9,5 % (ordre de grandeur). La source de la courbe le dit en toutes lettres.
- Écart de crédit du BTP : taux à 10 ans de l'Italie moins celui de l'Allemagne en septembre 2026, statistiques de convergence de la BCE (4,362 % − 3,473 % = 89 points de base).
- Notes de l'Italie (S&P BBB+ perspective positive, Moody's Baa2, Fitch BBB+) et de la Tunisie (Moody's Caa1, Fitch B-) : agence, date de décision et source citées, comme en Phase 3 (ADR-007 D15). S&P ne note pas la Tunisie.
- Facteurs d'offre et de demande des 5 nouvelles matières premières, chacun avec sa publication de référence (USDA WASDE, Organisation internationale du café, Organisation internationale du sucre, AIE, EIA).

### D4 — Prix cotés en cents : un facteur par instrument

Yahoo cote le blé, le maïs, le café et le sucre en cents américains (« USX »), qui n'est pas une devise ISO. Floorlight les affiche en dollars : `provider_price_scale = 0,01` multiplie les prix du fournisseur, à l'import de l'historique comme en mode Réel différé, **avant** l'arrondi au pas de cotation (un quart de cent pour les céréales). Testé avec un exemple calculé à la main (`test_history_sources.py`, `test_real_delayed_feed.py`).

### D5 — Corrélations par défaut par région

Avec 62 instruments, des paires écrites une à une ne suffisent plus. Règles (F-MKT-05) : paires connues d'abord (WTI et Brent 0,90, blé et maïs 0,60, EUR/USD et USD/TND −0,60…) ; puis, pour deux actions ou indices : 0,45 sur la même place, 0,40 dans la même région, 0,30 entre régions, 0,70 entre un indice et une action de sa région, 0,10 avec la Bourse de Tunis (peu ouverte aux capitaux étrangers). Une matrice incohérente est rétrécie vers l'indépendance, comme avant. L'estimation sur l'historique réel les remplace dès son import.

### D6 — Horaires : pauses de midi et simplifications signalées

- Tokyo (09:00-11:30, 12:30-15:30) et Hong Kong (09:30-12:00, 13:00-16:00) ont **deux séances par jour** ; entre les deux, le marché est fermé et l'écran l'explique (« Pause de midi »).
- Céréales du CBOT : séance de nuit (19:00-07:45) puis de jour (08:30-13:20), heure de Chicago ; café et sucre d'ICE Futures U.S. : chacun sa place, avec ses heures.
- Deux simplifications, **affichées sur la fiche de la place** (`schedule.note`) : B3 suit l'heure d'été américaine (séance prolongée jusqu'à 18:00 de novembre à mars, non simulée) ; la Bourse de Tunis a des horaires d'été et de ramadan (09:00-12:00, non simulés).

### D7 — Jours fériés : un instantané daté, avec sa source

| Option | Avantage | Inconvénient |
|---|---|---|
| A. Dépendance `exchange_calendars` dans market-engine | calendriers toujours calculés | dépendance lourde (pandas, numpy déjà là, mais aussi `korean_lunar_calendar`, `pyluach`…) pour 2 ans de dates ; certaines places s'arrêtent à la fin de l'année (Inde) |
| B. **Instantané 2026-2027 en données de migration** (retenu) | aucune dépendance à l'exécution ; dates relisibles, citées, testées | à rafraîchir chaque année |

- Source : `exchange_calendars` 4.13.2 (licence Apache-2.0), utilisé une fois le 28/10/2026 pour extraire les jours ouvrés fermés et les clôtures anticipées de 2026 et 2027 ; fichier `alembic/data/calendriers_des_places_2026_2027.json` (voir son README).
- Bourse de Tunis : aucun calendrier dans la bibliothèque ; liste officielle 2026 publiée sur tunis-stockexchange.com (fêtes civiles et religieuses), relevée le 28/10/2026. Le calendrier 2027 n'est pas encore publié : l'écran dit jusqu'à quand le calendrier est connu.
- Inde : la source s'arrête au 31/12/2026 ; CME et ICE : calendriers des contrats actions (CMES) et d'ICE Futures U.S. (IEPA), appliqués aux matières premières (approximation signalée dans la source affichée).
- Forex : pas de jours fériés (marché de gré à gré, ouvert du dimanche soir au vendredi soir).
- Règle de calcul (`WeeklySchedule`) : une séance appartient au jour où elle se termine ; un jour férié la supprime ; une clôture anticipée l'écourte, et supprime la séance de l'après-midi si elle tombe avant son ouverture (Hong Kong, veille de Noël).
- L'écran affiche les jours fériés et séances écourtées des 60 prochains jours, dans l'heure de la place et dans celle de l'utilisateur, avec la source et la date de fin du calendrier.

## Conséquences

- `GET /markets` renvoie `upcomingCalendarDays`, `calendarSource`, `calendarUntil`, `scheduleNote` ; `GET /instruments` renvoie `isTradable` ; la fiche renvoie `referencePrice` (valeur, date, source).
- La Phase 4 refusera tout ordre sur un instrument `isTradable = false` et utilisera les indices comme références (UI-05).
- L'instantané des calendriers est à renouveler chaque année : nouvelle migration avec le fichier de l'année suivante.
- Les comptes annuels ne sont importés que pour les 6 sociétés de la Phase 3 ; les fiches des autres le disent (sources SEC et ESEF).
- Le glossaire central gagne 5 termes (indice boursier, jour férié de bourse, séance écourtée, pause de midi, prix de départ ; migration core-api V10).
