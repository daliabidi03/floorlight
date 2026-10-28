# ADR-011 — Actualités : 12 éditeurs aux conditions vérifiées, thèmes, filtres et liens avec les instruments (étape B3)

- **Statut :** accepté le 28/10/2026 (demande de l'utilisateur ; choix des sources en autonomie)
- **Exigences :** UI-06, OBJ-03, ADM-02 ; CLAUDE.md §10 (titre, source, date, lien et scores ; jamais le texte)
- **Documents liés :** [ADR-007](ADR-007-marches-et-donnees.md) D16, D19 ; migration `services/market-engine/alembic/versions/0016_actualites_elargies.py`

## Contexte

Le fil de la Phase 3 lisait les communiqués de 5 banques centrales et les titres Yahoo Finance de 16 instruments, en anglais. L'utilisateur demande :

- au moins 12 sources RSS publiques, en français et en anglais, dont des sources tunisiennes ou africaines **si leur RSS est public et que leurs conditions le permettent** (vérifier et citer chaque licence) ;
- toujours titre, source, date, lien et thème ; jamais le texte intégral ;
- des filtres par source, langue, classe d'actifs et instrument ;
- chaque actualité reliée aux instruments qu'elle cite ;
- un rafraîchissement régulier, avec l'heure de dernière mise à jour affichée.

## Vérification des sources (28/10/2026)

Plus de 50 flux répondent. Pour chacun, les conditions d'utilisation ont été lues ; seule une **autorisation explicite** de reprendre le titre et le lien est retenue. « Tous droits réservés » sans clause sur le RSS ne suffit pas.

| Éditeur | Flux retenus | Langue | Conditions (citées) |
|---|---|---|---|
| BBC News | Business, Economy, BBC Afrique | en, fr | « We encourage the use of BBC News feeds as part of a website… The attribution text should read "BBC News" » ; sans logo |
| Financial Times | Markets, Commodities, Currencies, Global Economy | en | titre et lien sur un site non payant, mention « © The Financial Times Limited » ; « do not archive the feed » ; aucun usage pour l'IA (conditions, art. 3.5) |
| Banque des règlements internationaux | communiqués, discours de banquiers centraux | en | « Users may download, display… or redistribute any BIS Material for non-commercial purposes » |
| AllAfrica | Business (en), Économie (fr), Tunisie (fr), Tunisia (en) | en, fr | titres sur un site avec attribution et « a link to AllAfrica home page » |
| African Manager | fr, en | fr, en | « partager un titre, un lien et un court extrait, sous réserve de mentionner clairement African Manager comme source » |
| Banque du Canada | communiqués | en | réutilisation libre en citant la Banque du Canada (conditions, § 1.1) |
| BCE, Fed, Banque d'Angleterre, Banque du Japon, BNS | communiqués (Phase 3) | en | conditions de chaque banque centrale (ADR-007 D16) |
| Yahoo Finance | un flux par instrument (53) | en | usage non commercial, avec attribution (ADR-007 D16) |

**12 éditeurs, 21 flux généraux et 53 flux d'instruments.**

Écartés : Le Figaro, BFM, La Tribune, Challenges, franceinfo, Capital, Investing.com, CNBC, MarketWatch, WSJ, Guardian, Nasdaq, Seeking Alpha, Oilprice, FXStreet, ABC Bourse, Business News, Jeune Afrique, Business Day (conditions qui l'interdisent sans accord écrit) ; La Presse, Kapitalis, ilboursa, Tustex, Leaders, Managers, Webdo, Financial Afrik (« tous droits réservés », aucune clause sur le RSS) ; l'OMC (exige d'être informée par e-mail : à faire par l'utilisateur s'il le souhaite) ; la Reserve Bank of Australia (403 aux clients automatiques, non contourné) ; Les Echos, Boursorama, Zonebourse, FMI, OCDE, Banque mondiale, Tunisie Numérique, Webmanagercenter, TAP (flux absents ou refusés).

## Décisions

### D1 — Les conditions de chaque éditeur, dans les données

`data_sources` porte, pour chaque éditeur :

- `attribution` : la mention affichée avec **chaque** titre (« BBC News », « © The Financial Times Limited 2026 »…) ; la source citée sous la liste garde son lien (la page d'accueil d'AllAfrica, exigée) ;
- `is_archiving_allowed` : faux pour le FT ; après chaque lecture de ses flux, les titres qui en sont sortis sont **retirés** de Floorlight ;
- `is_ai_use_allowed` : faux pour le FT ; l'analyse de sentiment de la Phase 5 devra l'exclure.

### D2 — Un thème par flux

Huit thèmes : marchés, économie, entreprises, matières premières, devises, banques centrales, Afrique, Tunisie. Un flux Yahoo d'instrument prend le thème de sa classe. L'administrateur choisit le thème d'un flux qu'il ajoute.

### D3 — Relier un titre aux instruments qu'il cite

Table `news_keywords` : des mots en anglais et en français par instrument (« Airbus », « Brent », « l'or », « dinar », « Tunindex », « Bourse de Tunis »…). Règles :

- mot entier seulement : « Goldman » n'est pas de l'or ;
- sensible à la casse quand le mot courant a un autre sens (« Apple », « Vale », « Brent », « OAT ») ;
- pas de mot ambigu : ni « or » ni « argent » seuls ; « Korean won » plutôt que « won ».

Un titre est relié à l'instrument de son flux Yahoo **et** à ceux qu'il cite. Limite connue : quelques faux positifs (« Euro-Cycles » relié à l'euro), acceptés pour un usage pédagogique.

Zones : la Tunisie (TN) et le Canada (CA) rejoignent les zones des banques centrales. Les flux tunisiens sont étiquetés TN : la fiche du TUNINDEX, d'USD/TND, d'EUR/TND et du BTA tunisien affichent l'actualité tunisienne.

### D4 — Filtres

`GET /news` accepte `source`, `language`, `theme`, `assetClass`, `symbol`. Une classe d'actifs retient les titres qui citent un de ses instruments **et** ceux des thèmes qui en parlent (matières premières pour les matières premières, devises pour les devises, banques centrales pour les obligations…). `GET /news/filters` donne les sources et les langues des flux actifs. L'écran Marchés propose 4 listes déroulantes ; un filtre sans résultat est expliqué.

### D5 — Rafraîchissement

Inchangé (ADR-007 D16) : lecture de tous les flux toutes les 15 minutes par le processus `news-feed`, avec une pause entre deux flux et l'agent « Floorlight/0.1 » ; l'interface relit toutes les 5 minutes et affiche l'heure de la dernière lecture.

## Conséquences

- 74 flux lus toutes les 15 minutes (environ 1 minute de lecture) ; 1 491 titres à la première collecte réelle, aucun flux en échec.
- Formats lus : RSS 2.0 et RSS 1.0 (RDF : BRI, Banque du Canada).
- Les tests ne gardent aucun extrait réel du FT (archivage interdit) : leurs flux de test sont inventés et signalés comme tels.
- Phase 5 : le score de sentiment ne sera calculé que sur les sources où `is_ai_use_allowed` est vrai.
