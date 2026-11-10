# ADR-016 — Catalogue d'au moins 500 instruments (étape D)

- **Statut :** accepté le 30/10/2026 (demande de l'utilisateur, nouvelle feuille de route, étape D ; choix des sources et des règles en autonomie).
- **Exigences :** TRD-01, UI-06, ANA-02, ANA-03, NFR-01, NFR-10.
- **Documents liés :**
  - [ADR-009](ADR-009-catalogue-elargi-et-calendriers.md) : premier catalogue élargi, calendriers ;
  - [ADR-010](ADR-010-sources-temps-reel.md) : fournisseurs, politesse, délais affichés ;
  - [ADR-014](ADR-014-donnees-officielles.md) : courbes officielles, émissions types, liens officiels ;
  - fiches F-RSK-01 et F-MKT-18 de `docs/formules.md`.

> **Complété le 07/11/2026 (ADR-043) :** 62 places de cotation connues par leurs horaires, 115 places au registre, 23 indices principaux de plus.

## Contexte

L'utilisateur demande au moins 500 instruments :
- les constituants du S&P 500, de l'Euro Stoxx 50, du CAC 40, du DAX 40, du FTSE 100, du SMI ;
- les grandes valeurs du Nikkei, des marchés émergents et la Bourse de Tunis (réels ou simulés, étiquetés) ;
- au moins 40 paires de devises (dont le dinar), 25 matières premières, 30 obligations sur courbes officielles, 25 indices non négociables.

Chaque instrument doit avoir sa fiche : secteur, place, horaires, devise, source, liens officiels, fondamentaux. Le rafraîchissement se fait par paliers, dans les quotas des sources, avec le délai réel toujours affiché. Les listes sont virtualisées, la recherche Ctrl+K instantanée, les filtres portent sur la classe, la place, le secteur et la devise, la pagination est faite par le serveur, et le p95 reste sous 300 ms.

Règles de l'utilisateur : budget 0 € ; aucune collecte contraire aux conditions d'utilisation ; un instrument qu'aucune source ne couvre est « simulé et étiqueté, ou retiré ».

## D1 — Les listes de constituants viennent de Wikipédia, citées

| Liste | Page | Licence |
|---|---|---|
| S&P 500 (503 lignes, CIK de la SEC compris) | en.wikipedia.org, « List of S&P 500 companies » | CC BY-SA 4.0 |
| Euro Stoxx 50, CAC 40, DAX, FTSE 100, SMI | pages des indices, tableau `constituents` | CC BY-SA 4.0 |
| TOPIX Core30 (« les grands du Nikkei ») | ja.wikipedia.org, « TOPIX Core30 », composition au 30/10/2026 d'après la JPX | CC BY-SA 4.0 |
| NIFTY 50 (Inde), Hang Seng (Chine et Hong Kong) : marchés émergents | pages des indices | CC BY-SA 4.0 |
| TUNINDEX | fr.wikipedia.org, « Tunindex » | CC BY-SA 4.0 |

- Les fournisseurs d'indices (S&P, STOXX, FTSE Russell, Nikkei) vendent leurs listes officielles sous licence ; Wikipédia les reprend, avec ses sources, sous une licence libre.
- **« Les grands du Nikkei » = TOPIX Core30** : les 30 plus grandes capitalisations, les plus liquides, choisies par la Bourse de Tokyo. La page anglaise du Nikkei 225 ne donne pas ses constituants.
- **Marchés émergents = NIFTY 50 et Hang Seng**, sur des places déjà au catalogue, plus les grandes valeurs d'origine (TSMC, Samsung, Petrobras, Vale).
  - Écarté : le FTSE/JSE Top 40. Sa liste n'a pas de symboles et date de juin 2025.
  - Écarté aussi : l'Ibovespa, dont la page n'a pas de constituants.
- Une société de plusieurs listes est un seul instrument, membre de chaque indice (LVMH : CAC 40 et Euro Stoxx 50). Tables `index_lists` et `index_members`.

## D2 — Identifiants et cours de départ

- **Wikidata (CC0)** : ISIN, LEI, site officiel, CIK de la SEC et nom anglais (pour les sociétés japonaises).
  - L'élément Wikidata se trouve par l'article de la liste (redirections suivies).
  - **Site officiel** : rang « préféré » d'abord, puis sans langue ou en anglais, puis l'adresse la plus courte. Une société a souvent un site par pays.
- **Yahoo Finance** : un an de cours journaliers par instrument, la même source et la même réserve que le fil Réel différé (ADR-010 D2). Ils donnent :
  - le prix de référence (dernière clôture) ;
  - la volatilité (F-RSK-01) ;
  - le volume quotidien moyen sur 60 séances (impact de marché, F-TRD-05).
- **Cotations en centièmes** (Londres en pence, `GBp` ; certaines matières premières en cents, `USX`) : le facteur de prix (ADR-009 D4) les ramène en livres ou en dollars.
- **Pas de cotation** (F-MKT-18) : celui de la place, affiné en puissance de 10 si le prix est bas (le pas ne dépasse pas 0,05 % du prix).
- **Wikimédia refuse un agent sans moyen de contact.** Les questions du constructeur à Wikimédia portent l'adresse du projet, jamais celle d'une personne. Les autres sources gardent l'agent d'ADR-010.

## D3 — Une seule classification sectorielle : les 11 secteurs GICS, en français

- Chaque liste a son vocabulaire : GICS, Morningstar (CAC 40), Prime Standard (DAX), ICB (FTSE 100), SIX, NSE Indices, sous-indices du Hang Seng, secteurs de la Bourse de Tunis.
- Une table de correspondance par vocabulaire (`domain/sector_taxonomy.py`). Une étiquette inconnue arrête la construction ; elle n'est jamais devinée.
- La source ne donne pas de secteur assez fin pour deux groupes :
  - Hang Seng, « Commerce & Industry » (59 sociétés) ;
  - TOPIX Core30 (aucun secteur).

  **Floorlight les classe d'après leur activité principale**, et la fiche le dit (`sectorSource`).
- Colonne `instruments.sector` (filtre du serveur, index). L'activité détaillée des instruments d'origine (« Luxe », « Banque ») reste dans `attributes.sector`.

## D4 — Devises, matières premières, indices, obligations : choisis par Floorlight

- **Devises (44)** :
  - 32 paires chez Yahoo ;
  - 12 paires du dinar au cours officiel de la Banque centrale de Tunisie, parmi les 20 devises qu'elle publie.
- **Matières premières (25)** :
  - les 10 d'origine ;
  - platine, palladium, fioul, essence, aluminium, acier (NYMEX, COMEX) ;
  - soja, huile et tourteau de soja, avoine, riz, blé du Kansas (CBOT) ;
  - cacao, coton, jus d'orange (ICE Futures U.S.).
- **Indices (26)** : grands indices américains, européens, asiatiques et le VIX, plus les 3 d'origine. Tous suivis, aucun négociable (ADR-009 D2).
- **Obligations (31)** : émissions types (ADR-014 D1), placées sur les trois courbes officielles.
  - Trésor américain : 8 échéances, de 1 à 30 ans.
  - Bundesbank : 6 échéances, de 2 à 30 ans.
  - Courbe AAA de la BCE, plus un écart estimé (16 émissions) : France, Italie, Espagne, Pays-Bas, Belgique, Autriche, Portugal, Irlande, Finlande, Grèce.
  - L'écart, fixe, est le taux à 10 ans du pays moins celui de l'Allemagne, BCE, statistiques de convergence, dernier mois publié. Il est cité sur la fiche.
  - Deux BTA tunisiens, simulés : il n'existe aucune courbe libre du dinar.

## D5 — Neuf nouvelles places

| Place | Horaires (heure locale) | Délai publié par Yahoo |
|---|---|---|
| London Stock Exchange | 08:00–16:30 | 20 min |
| Euronext Milan (Borsa Italiana) | 09:00–17:30 | 20 min |
| Bolsa de Madrid (BME) | 09:00–17:30 | 15 min |
| Euronext Bruxelles | 09:00–17:30 | 15 min |
| Nasdaq Helsinki | 10:00–18:30 | temps réel |
| Cboe BZX (une action du S&P 500 : Cboe Global Markets) | 09:30–16:00 | non publié |
| ICE Futures U.S. : cacao, coton, jus d'orange | 04:45–13:30 · 21:00–14:20 · 08:00–14:00 (New York) | 30 min |

- **Horaires et jours fermés** : bibliothèque `exchange_calendars` 4.13.2 (Apache-2.0), la méthode d'ADR-009 D7. Le script est dans `data/seeds/calendriers/` et reproduit le fichier à l'identique. Pour les contrats d'ICE : leurs pages sur ice.com, lues le 30/10/2026.
- **Délais** : page « Exchanges and data providers on Yahoo Finance », lue le 30/10/2026. Une place absente de la page reste « délai non publié », jamais devinée (ADR-010 D4).
- **Villes** : Natural Earth (domaine public), comme la migration 0018.
- **Écartés : le bétail du CME.** Sa page d'horaires n'a pas répondu, et un horaire non vérifié n'est pas écrit.

## D6 — Bourse de Tunis : simulée, à partir d'une base synthétique affichée

Aucune source libre ne publie les cours de la Bourse de Tunis (ADR-010 : usage « personnel, privé et non commercial »). Les 71 valeurs du TUNINDEX sont donc au catalogue :
- avec leur secteur et leur appartenance à l'indice ;
- simulées depuis une **base synthétique de 10 TND**, étiquetée comme telle ;
- jamais avec un cours relevé sans autorisation.

## D7 — Ce que la construction retire, et pourquoi

Une société sans cours d'un an chez Yahoo, ou cotée dans une autre devise que sa place, est **retirée**, avec sa raison, dans le fichier (`dropped`). Elle n'est pas simulée : un prix de départ inventé pour une vraie société cotée tromperait.

## D8 — Reproductible

- `task data:catalogue` reconstruit `alembic/data/catalogue_elargi.json` (environ 35 minutes la première fois).
- Chaque réponse est gardée dans `data/raw/catalogue-build`, jamais versionné ; une construction interrompue reprend sans redemander.
- La migration 0026 relit le fichier ; les instruments d'origine gardent leur symbole, leur prix et leurs paramètres.

## D9 — L'écran Marchés : pages du serveur, filtres comptés, liste virtuelle

- **Pagination par le serveur.** `GET /api/v1/market/instruments/page` (permission `market:read`) :
  - filtres combinés : classe d'actif, place, secteur, devise, texte (symbole ou nom, sans accents ni majuscules) ;
  - pages de 1 à 200 instruments (100 pour l'écran) ;
  - le nombre total d'instruments qui passent les filtres ;
  - les options de chaque filtre avec leur nombre d'instruments, comptées sur tout le catalogue actif.
- **Filtres dans l'adresse** (`?classe=`, `?place=`, `?secteur=`, `?devise=`, `?q=`). Un lien les partage ; la planète des marchés envoie à `?place=` (EXT-11). Un filtre remplace l'adresse sans allonger l'historique. Le texte part au serveur 250 ms après la dernière touche. La valeur choisie garde son option même avant l'arrivée des comptes.
- **Pendant le chargement d'un nouveau filtre**, la liste précédente reste affichée (`aria-busy`) : pas de saut.
- **Liste virtuelle, sans dépendance** (`shared/lib/use-fixed-row-window.ts`) :
  - lignes de hauteur fixe (76 px) ; seules celles à l'écran existent, plus 8 d'avance de chaque côté ;
  - la page suivante est demandée quand il reste moins de 20 lignes chargées ;
  - seules les lignes dessinées suivent leurs cotations (150 ms après la fin du défilement) ;
  - structure de tableau pour les lecteurs d'écran (`aria-rowcount`, `aria-rowindex`) ; bulle du glossaire sur chaque en-tête (EXT-08).
  - TanStack Virtual a été essayé puis retiré : React Compiler le signale (`react-hooks/incompatible-library`) et le lint n'admet aucun avertissement. ADR-001 est inchangé.
- **Ordre de la liste.** Celui du catalogue : les 62 instruments d'origine d'abord, puis par classe, place et nom. Le tri par variation est remplacé par la carte « Plus fortes variations » ; aucune exigence ne demande de trier cet écran.
- **Catalogue vide sans filtre** : l'écran dit qu'un administrateur active les instruments dans Administration › Données de marché. Ce n'est plus « Aucun instrument ne correspond ».
- **Ctrl+K classé et limité** (`rankInstruments`), sur le catalogue entier gardé par le navigateur, donc instantané :
  - classement : symbole exact, début du symbole, début d'un mot du nom, symbole puis nom contenant le texte ;
  - à rang égal : les instruments d'origine, puis le nom le plus court ;
  - 20 résultats au plus ; sans texte, les instruments d'origine.
- **Bandeau des cotations** : les 62 instruments d'origine (`isFeatured`), jamais les 1 082.
- **Plus fortes variations.**
  - `GET /api/v1/quotes/movers?count=` (core-api, 1 à 50) donne les plus fortes variations du jour, en valeur absolue, parmi toutes les cotations connues.
  - Le tableau de bord en demande deux fois plus qu'il n'en montre et les relit toutes les 30 s. Le WebSocket tient leurs cotations à jour entre-temps.
  - La photo des cotations ne demande que les symboles utiles : `GET /api/v1/quotes?symbol=…`, 200 au plus.

## D10 — Rafraîchissement par paliers, dans le quota de Yahoo

> **Corrigé par [ADR-053](ADR-053-prix-reels.md) D3 et D4 (10/11/2026).** Les instruments suivis vont aussi dans les paquets, au rythme des autres (avec 680 suivis, chacun n'était relu que toutes les 45 minutes) ; un symbole omis par un paquet reçoit une question détaillée s'il n'a aucun vrai cours, ou un vrai cours de plus de 4 jours.

- **Avant l'étape D**, Yahoo était interrogé pour un instrument par minute, à tour de rôle. À 1 082 instruments, un tour aurait duré 18 heures.
- **Deux questions, en alternance, une toutes les 2 s** (l'espacement d'ADR-010) :
  - **détaillée** (graphique de la séance, volume compris) pour l'instrument *suivi* le plus en retard ;
  - **groupée** (`spark`, dernier cours de 5 minutes, 20 symboles au plus) pour les 20 autres les plus en retard.
- **Paliers.**

  | Instrument | Relu toutes les |
  |---|---|
  | suivi | 60 s |
  | place ouverte | 3 min |
  | place fermée | 1 h |

  Jamais relu : en premier. Ensuite, du plus en retard au moins en retard (`domain/refresh_planner.py`).
- **« Suivi »** : ouvert à l'écran (abonnement STOMP), en position ouverte ou visé par un ordre en attente.
  - core-api le publie toutes les 30 s dans l'ensemble trié Redis `market:watched-symbols`, pour 2 minutes.
  - Chaque module y contribue par l'interface `WatchedSymbolSource` : `market` pour les abonnements, `portfolio` pour les positions, `trading` pour les ordres.
  - Un core-api arrêté ne fige rien : l'ensemble expire.
- **Débit.**
  - Le nombre de questions ne change pas : une toutes les 2 s, 30 par minute.
  - Les lots relisent 300 instruments par minute quand un instrument suivi attend son tour, et 600 sinon. Les quelque 900 instruments d'une journée où l'Europe et les États-Unis sont ouverts sont donc relus en 3 minutes au plus : le palier des places ouvertes.
  - Chaque cotation garde son délai publié et son heure sur sa place (ADR-010 D4).

## D11 — Performance du fil et des routes du catalogue (NFR-01)

Mesures du 30/10/2026, sur le poste de développement, la plateforme démarrée.

- **Fil des prix.** À 1 082 instruments, `market-feed` occupait 85 à 100 % d'un processeur, avec un tick de 0,4 s.
  - **Caches valables le temps d'un tick** : l'état de chaque place et sa clé de séance, demandés auparavant pour chaque instrument. La durée moyenne d'une séance est, elle, gardée sans limite.
  - **`OPENBLAS_NUM_THREADS=1`** : les threads d'OpenBLAS attendaient en boucle active entre deux petits produits matriciels. py-spy mesurait 7,2 s de processeur par seconde, contre 0,01 s avec un seul thread.
  - **Après** : 3 à 6 % d'un processeur, tick de 0,05 à 0,1 s.
- **Routes du catalogue.** Relire 1 082 lignes et refaire leurs objets à chaque appel prenait l'essentiel du temps des routes, et le ramasse-miettes marquait le 95e centile.
  - market-engine garde en mémoire, par processus, trois choses (`services/catalogue_cache.py`) : le catalogue actif, les comptes des filtres et la réponse JSON entière.
  - Il les reconstruit quand la version du catalogue change. La version est le nombre d'instruments et la somme de leurs `version` : toute écriture de l'application l'incrémente, même avec l'horloge figée des tests. Elle est lue en une requête d'une ligne.

  | Lecture, à travers Nginx et le gateway | 95e centile avant | après |
  |---|---|---|
  | `GET /api/v1/market/instruments` (catalogue entier, 304 Ko) | 70 ms | 21 ms |
  | `GET /api/v1/market/instruments/page?size=100` | 85 ms | 20 ms |

  Un test vérifie que la réponse gardée est identique, instrument par instrument, à la relecture de chaque classe. Le budget de régression d'ADR-004 §4 ter (+30 %) s'applique toujours au catalogue entier.
- **Premier démarrage sur une base neuve** (la CI), constaté le 30/10/2026 : `market-feed` crée d'abord l'historique synthétique de 5 ans de chaque instrument qui n'en a pas. Cela fait 1 082 × 1 260 séances, soit 1,36 million de bougies.
  - Il les écrivait ligne à ligne, et ne signalait qu'il était vivant qu'après. Sur la CI, la vérification de santé l'a déclaré mort avant la fin, et la plateforme n'a pas démarré.
  - Les historiques sont maintenant écrits en un seul `COPY`, calculés au fil de l'écriture. Mesuré sur la préparation du test des bougies (base neuve, démarrage compris) : 53,8 s avant, 28,3 s après.
  - Le fil signale aussi qu'il est vivant après chaque historique.
- **Lectures du catalogue entier à chaque requête**, vues par la CI le 30/10/2026 : médiane du rapport de risque et de la performance de 110 à 170 ms, 95e centile au-delà de 300 ms.
  - Cause : avant de lire leurs clôtures, ces routes vérifiaient que leurs quelques symboles étaient actifs en relisant les 1 082 instruments, deux fois par requête.
  - Correction : une lecture ciblée (`active_symbols`). Le résumé de séance du tableau de bord lit, lui, le catalogue gardé en mémoire.
- **Rejeu historique par fenêtres.** Le passage en Rejeu chargeait tout l'historique journalier depuis la date de départ. Pour le 02/03/2020, cela faisait 1 389 522 bougies, 6,5 s et 1,3 Go en local, et plus de 10 s sur la CI.
  - Le rejeu lit maintenant 14 jours avant l'instant rejoué et 30 jours après. Il lit la fenêtre suivante 7 jours avant la fin de celle en mémoire, et oublie les journées rejouées depuis plus de 14 jours.
  - La fin du rejeu vient de la dernière journée de chaque instrument, lue en base.
  - Mesuré : 0,18 s et 1 883 bougies en mémoire au départ.
- **Compression exclue.** Les réponses de l'API ne sont pas compressées par Nginx, à cause de l'attaque BREACH (ADR-005). C'est donc la taille servie qui compte, et le cache qui la rend rapide.
- **Liste virtuelle sans `useDeferredValue`.** React lance une transition de vue pour les `<ViewTransition>` des lignes (nom qui glisse jusqu'à la fiche) à chaque mise à jour différée. Pendant un défilement, la liste restait figée 4 s, puis Chrome interrompait la transition (« DOM update timed out », vu par le parcours réel). Les cotations sont donc appliquées directement aux 16 lignes dessinées, chacune mémoïsée.

## D12 — Administration et liens officiels du catalogue élargi

- **Secteur des actions.** L'administrateur choisit un des 11 secteurs communs (colonne `sector`). Le journal d'audit écrit le changement en codes (« CONSUMER_STAPLES → CONSUMER_DISCRETIONARY »). L'activité détaillée, quand elle existe, reste descriptive.
- **Liens officiels des sociétés ajoutées** :
  - le site officiel trouvé dans Wikidata ;
  - pour les obligations, l'agence de la dette de l'État émetteur ;
  - pour les nouveaux indices et matières premières, la page du fournisseur ou du contrat.

  Aucun site n'est deviné : une société sans site dans Wikidata n'en a pas.
- **Vérification.**
  - `task links:check` vérifie aussi ces sites (lus dans `catalogue_elargi.json`).
  - Les liens morts ou devenus inaccessibles trouvés le 30/10/2026 ont été remplacés par la page actuelle de l'éditeur : SMI chez SIX, FTSE MIB chez LSEG, DAX chez STOXX, banque centrale de Chine.
  - Le processus `official-data` vérifiait tous les liens à la suite quand le plus ancien relevé avait une semaine. Deux défauts à plus de 1 000 liens :
    - un lien jamais vérifié attendait jusqu'à 7 jours, et sa fiche disait « pas encore vérifié » ;
    - la vérification complète durait une demi-heure et bloquait la collecte horaire des courbes et des indicateurs. Le processus ne signalait plus qu'il était vivant : Docker le déclarait en mauvaise santé, constaté le 30/10/2026.
  - **Règle maintenant** (`domain/link_check_schedule.py`) : un lien est dû s'il n'a jamais été vérifié, ou si son propre relevé a une semaine.
    - Chaque collecte horaire en vérifie **120 au plus** (4 à 5 minutes) : les jamais vérifiés d'abord, puis les plus anciens.
    - Le processus signale qu'il est vivant après chaque lien.
    - Les quelque 950 liens du catalogue élargi sont donc vérifiés en 8 collectes environ.
