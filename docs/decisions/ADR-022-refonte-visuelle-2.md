# ADR-022 — Refonte visuelle 2 : portail de marché, tableau de bord « verre », Marchés, administration

- **Statut :** accepté le 31/10/2026 (demande de l'utilisateur ; choix techniques en autonomie, chacun noté ici).
- **Exigences :** UI-01, UI-02, UI-06, UI-07, OBJ-03, ADM-01, ADM-02, ADM-06, SEC-07, EXT-11, NFR-01, NFR-02, NFR-03, NFR-10, NFR-13 ; docs/02 §3, §4, §6, §7, §8 bis, §10.
- **Documents liés :**
  - [ADR-010](ADR-010-sources-temps-reel.md) D2 et D2 bis : conditions de Yahoo Finance et de la BCT ;
  - [ADR-011](ADR-011-actualites-sources-et-filtres.md) : flux d'actualités retenus et leurs conditions ;
  - [ADR-013](ADR-013-identite-visuelle-mouvement-planete.md) : mouvement, planète des marchés ;
  - [ADR-015](ADR-015-page-accueil-signature.md) : page d'accueil signature (devenue la page « Découvrir ») ;
  - fiches F-MKT-19 à F-MKT-22 de [formules.md](../formules.md).

## Contexte

L'utilisateur demande une refonte visuelle avant la Phase 6 : tout organisé, homogène et lisible, le moins de défilement possible, les mêmes composants, tokens et animations partout. Il fournit des captures d'un portail de marché connu comme références de **principes** (`docs/tradingview/`, ignoré par git, jamais copié : ni nom, ni logo, ni couleurs, ni icônes, ni textes, ni mise en page au pixel près). Floorlight garde son identité : accent ambre « signal », Bricolage Grotesque, IBM Plex Sans et Mono.

Principes retenus des références : grand graphique d'un indice et liste des indices majeurs ; rangée de cartes d'indicateurs ; cartes horizontales défilantes avec flèche « suivant » ; onglets en pilule par marché ; actualités en grille de trois colonnes ; titres de section suivis d'un chevron « › » ; pied de page riche en colonnes.

## D1 — Un portail public qui respecte les conditions des sources

La page d'accueil devient un portail de marché vivant. Mais un visiteur non connecté ne voit **aucun cours d'un fournisseur tiers** : c'est la décision de l'ADR-015 D2, gardée.

- **Règle unique** (`is_publicly_displayable`, domaine de market-engine) : un instrument est affichable à un visiteur si ses cotations sont **simulées** (aucun fournisseur) ou **calculées sur les courbes officielles** (obligations). Yahoo Finance et la Banque centrale de Tunisie n'autorisent pas l'affichage à des tiers (ADR-010 D2).
- **Deux portes, une seule logique** : `/api/v1/market/overview/**` (connecté, `market:read`, tous les instruments) et `/api/v1/market/public/overview/**` (visiteur). Le service est le même ; seul le filtre change.
- **Un instrument réservé est nommé, sans aucun chiffre** : « Réservé aux inscrits : les conditions de Yahoo Finance ne permettent pas d'afficher ce cours à un visiteur », avec l'inscription. Jamais un chiffre simulé à sa place (règle d'or 6).
- **Les classements d'un visiteur** ne portent que sur les instruments affichables ; le nombre des autres est dit (« 885 autres instruments… réservés aux inscrits »). Un marché entièrement réservé (devises, matières premières) le dit et propose l'inscription.
- **Les taux à 10 ans** viennent des courbes officielles (Trésor américain, Bundesbank) : affichables à tous.
- **Les titres d'actualité** sont affichables à un visiteur : chaque flux retenu autorise l'affichage du titre et du lien sur un site, avec attribution (ADR-011 ; BBC, FT, AllAfrica, banques centrales, Yahoo RSS non commercial).
- **Écarté** : montrer tous les cours aux visiteurs en comptant sur le plan de l'ADR-010 D2 bis (Yahoo coupé avant toute mise en ligne). Plus simple, mais la page publique serait la seule à enfreindre la décision de l'ADR-015 D2, et le jour de la mise en ligne on ne pourrait pas l'oublier.

## D2 — Résumé des marchés : mesures relevées tous les quarts d'heure, variation en direct

- **Mesures de période** (`period_statistics`, migration 0030) : pour chaque instrument et chaque période (1 jour, 1 semaine, 1 mois, 1 an, tout l'historique), la séance et le cours de départ, la volatilité, l'activité relative et la courbe miniature (60 points au plus). Sur les mêmes séances que les graphiques (historique, puis journées du moteur dans son mode).
- **Relevées tous les quarts d'heure par le processus `official-data`**, jamais dans une requête : relire tout l'historique du catalogue (plus d'un million de séances) prend une trentaine de secondes. Dans le fil des prix, ce calcul aurait concurrencé les cotations (NFR-01 : un prix à l'écran en moins d'une seconde). Tant qu'aucun historique n'existe (base neuve), un nouvel essai chaque minute.
- **La variation suit le direct** : à chaque appel, la dernière clôture du moment (journée du moteur comprise) est rapportée au cours de départ relevé. Sur un jour, une séance commencée après le relevé compare à la veille.
- **Formules** (docs/formules.md) :
  - F-MKT-19, variation : dernier cours ÷ cours de départ − 1 ; le départ est la clôture de la séance qui précède la période (5, 21, 252 séances ; tout l'historique) ;
  - F-MKT-20, amplitude du jour : (plus haut − plus bas) ÷ clôture de la veille ;
  - F-MKT-21, volatilité annualisée : écart-type (n − 1) des rendements simples de la période × √252 (la même que F-RSK-01) ;
  - F-MKT-22, activité relative : volume moyen de la période ÷ volume moyen des 60 séances d'avant. Plus parlant qu'un volume brut, qui mêle des devises et des tailles de titres différentes ; aucune pour un instrument sans volume publié (devises, obligations calculées).
- **Classements** : une hausse est strictement positive, une baisse strictement négative ; à égalité, l'ordre des symboles décide.
- **Indices majeurs** (constante du service, choix éditorial dit ici) : S&P 500, Nasdaq-100, Dow Jones, Euro Stoxx 50, CAC 40, DAX, FTSE 100, Nikkei 225, Hang Seng, TUNINDEX. **Cartes** : USD/TND, EUR/USD, or, Brent, taux à 10 ans des États-Unis et de l'Allemagne.
- **Tests** : `test_market_overview.py` (chaque mesure calculée à la main, classements, règle d'affichage public) ; `test_market_overview_integration.py` (historique choisi : variations à la main, ce qu'un visiteur voit et ne voit pas, variation qui suit une nouvelle clôture sans nouveau relevé, taux lu sur une courbe plate, courbe du grand graphique).

## D3 — Page d'accueil

- **Ouverture courte** : une phrase, les vrais chiffres (instruments, places, sources officielles, comptés par `GET /api/v1/market/public/figures`), « Commencer gratuitement · 0 €, sans carte bancaire », et la planète des marchés en **fond vivant** (décorative, sans interaction).
- **Résumé des marchés ›** : grand graphique de l'indice choisi (courbe remplie, ligne pointillée du départ, période 1J à Tout), liste des indices majeurs (pastille, nom, symbole, valeur, variation), rangée de cartes ; une carte ou une ligne choisie passe dans le grand graphique.
- **Marchés ›** en onglets pilule : Actions, Devises, Matières premières, Obligations, Bourse de Tunis ; dans chacun, plus fortes hausses, plus fortes baisses, plus actifs, plus volatils, en cartes qui défilent ; sélecteur de période ; « Voir tout ».
- **Actualités ›** : grille de trois colonnes, « il y a N minutes · source », titre, instruments cités ; filtrable par classe d'actifs.
- **Apprendre en pratiquant ›** : le feu de risque à manipuler, « Sous le capot » avec les mesures de Prometheus, et l'Académie, l'IA expliquée et le Risk Lab annoncés « à venir » tant qu'ils ne sont pas construits.
- **Le récit « Comment fonctionne une salle de marché »** (ADR-015) devient la page **« Découvrir »** (`/discover`), reliée depuis l'ouverture et le menu ; la planète interactive y reste (EXT-11).
- **En-tête** : logo, recherche Ctrl+K, menu (Marchés, Stratégies, Découvrir, À propos), thème, un seul bouton coloré (« Commencer », ou « Ouvrir le simulateur »). **Pied de page** en colonnes : produit, marchés, apprendre, sources officielles citées (lues dans l'API), avertissement NFR-10.
- **Le portail sous l'ouverture est un fichier JavaScript à part**, chargé juste après elle (comme le récit de l'ADR-015 D8) : le premier écran ne l'attend pas.
- **Défilement doux** (Lenis) gardé sur « Découvrir » seulement : le portail a des rangées qui défilent horizontalement, que la molette ne doit pas détourner.

## D4 — Composants partagés

- `ChangeValue` : ▲ ou ▼, signe, couleur du texte sémantique, chasse fixe ; lu « en hausse de 2,40 % ». `TrendIcon` passe des flèches obliques aux triangles ▲ ▼ (— pour stable), partout : une seule flèche de variation, comme le voulait déjà docs/02 §7.
- `Monogram` : pastille générée à partir du symbole, teinte fixe de la palette ; jamais le logo d'une marque.
- `Sparkline` : courbe miniature décorative ; `LineChart` gagne une courbe remplie à une série (`area`), avec la ligne de départ.
- `SectionTitle` (titre et chevron « › »), `PillTabs` (onglets en pilule, seul l'onglet ouvert interroge l'API), `HorizontalScroller` (rangée qui défile, flèches précédent et suivant, défilement doux sauf mouvement réduit).

## D5 — Recherche intelligente

- **Une seule recherche, côté serveur** (`instrument_search.py`) : symbole, nom, ISIN (828 instruments en ont un) ou secteur ; sans casse ni accents (décomposition Unicode) ; une faute de frappe tolérée dans un mot de 4 lettres et plus, deux à partir de 8 (distance de Damerau-Levenshtein restreinte : lettre en trop, en moins, remplacée, deux lettres inversées) ; première lettre juste ou inversée avec la deuxième, pour ne pas comparer chaque mot du catalogue ; résultats classés (symbole exact, ISIN exact, début de symbole, début d'un mot du nom, nom, secteur, faute de frappe), l'ordre du catalogue à égalité. Environ 5 ms sur 1 100 instruments.
- **Route publique** `GET /api/v1/market/public/instruments/search` (faits publics, sans cours), utilisée par la palette Ctrl+K des pages publiques et du simulateur ; la liste du catalogue (`/instruments?query=`) classe ses résultats de la même façon.

## D6 — Vitrine des stratégies : un backtest réel par jour, jamais dans une requête

- **Les cinq stratégies de la bibliothèque** (Phase 5), réglées par défaut, testées sur les cinq dernières années d'un instrument, avec 100 000 de départ et le **modèle d'exécution unique** : le calcul est celui de l'écran Stratégies (`BacktestService.compute`, extrait du job sans le dupliquer).
- **Un visiteur** voit le backtest de l'obligation du Trésor américain à échéance 2035, dont le prix est calculé sur les courbes officielles depuis 2007 (affichable à tous, D1) ; **un inscrit**, celui de Coca-Cola (historique de Yahoo Finance, ADR-020 D6).
- **Calculé chaque jour par `official-data`** (table `strategy_showcases`, migration 0031), relu par `GET /overview/strategies` et `GET /public/overview/strategies` : environ une seconde de calcul par public, qui n'a pas sa place dans une requête de la page d'accueil (NFR-01). Avant le premier calcul, la route répond 404 `SHOWCASE_NOT_READY`, et l'écran dit que la vitrine se prépare.
- **Chaque carte** : nom, description, rendement total (▲ ▼), courbe en base 100 (F-STR-04) avec la ligne du départ, Sharpe, baisse maximale, transactions ; « À retenir » rappelle qu'un bon rendement passé ne promet rien.

## D7 — Économie : carte mondiale de l'inflation et calendrier officiel

- **Inflation de chaque pays** : la Banque mondiale (World Development Indicators, FP.CPI.TOTL.ZG, licence CC BY 4.0), dernière année publiée par pays, agrégats (régions, groupes de revenus) écartés ; relevée chaque jour par `official-data` (table `country_indicators`, migration 0030) ; rien n'est remplacé si la Banque mondiale ne répond pas.
- **Correspondance avec la carte** : les contours (Natural Earth 1:110m, paquet world-atlas) portent le code ISO 3166-1 numérique ; la Banque mondiale donne le code alpha-3. La table de la norme vient de **pycountry** 26.2.16 (LGPL-2.1, utilisée sans modification, ADR-001) ; un code hors norme (Kosovo) n'a pas de contour.
- **Échelle séquentielle** (skill dataviz) : sept classes (0 % ou moins, 0–2, 2–4, 4–6, 6–10, 10–20, plus de 20 %), une seule teinte, validée au script (`--ordinal`) : luminosité monotone, écarts ≥ 0,06, première classe à ≥ 2:1 du fond, dans les deux thèmes (`--seq-1` à `--seq-7`, docs/02 §3) ; « pas de donnée » dans la couleur des terres. Survol : le pays, son chiffre, son année ; le **tableau des pays** dit tout sans le dessin.
- **Calendrier économique** : la carte existante de l'écran Marchés, sur la route publique `GET /public/economic-calendar` (deux semaines au plus) pour un visiteur.
- **Onglet « Économie »** des marchés : les chiffres officiels des grandes économies, sur `GET /public/macro-indicators` pour un visiteur, **sans les chiffres de la BCT** (ses conditions réservent l'usage à la personne qui consulte son site, ADR-010 D2).

## D8 — EXT-11 : la planète, fond vivant de l'accueil et interactive sur « Découvrir »

À la demande de l'utilisateur, la planète devient le fond vivant de l'ouverture (décorative). Sa version interactive complète (survol, clavier, détail des places, tableau) est sur la page « Découvrir », et sa version compacte reste en tête du tableau de bord. Le critère d'acceptation d'EXT-11 (ajout de l'équipe) est mis à jour en conséquence dans docs/01.

## D9 — Tableau de bord « verre » et grille régulière

docs/02 §10 interdisait l'effet verre partout ; l'utilisateur l'autorise sur le tableau de bord, avec des règles de lisibilité.

- **Options :** (a) `backdrop-filter` sur chaque carte, couleurs en dur dans les composants ; (b) des tokens de verre (`--glass-*`, `--backdrop-glow-*`) et une classe `surface-glass` dans `global.css`, que la carte partagée (`Card`) adopte quand elle est posée dans une `GlassSurface` ; (c) une image de fond floutée.
- **Choix : (b).** Un seul endroit décide de l'apparence. Les widgets n'ont rien à savoir : `Card`, l'en-tête et la carte des marchés lisent le contexte de surface (`useSurfaceClasses`). Ailleurs, les cartes restent opaques. L'option (c) pèse une image, et son contraste ne peut pas se vérifier par un test.
- **Fond** : trois halos doux aux couleurs de Floorlight (signal ambre, info, gain), jamais violets, sous la grille de terminal.
- **Carte** :
  - surface 1 translucide, 76 % en sombre, 70 % en clair ;
  - flou de 16 px, fine bordure lumineuse, liseré haut, ombre légère.
- **Lisibilité vérifiée par un test** (`tokens.test.ts`) : pour chaque thème, le texte (≥ 4,5:1) et les éléments d'interface (≥ 3:1) sont mesurés sur la carte composée au pire endroit, au-dessus du halo le plus fort. Si la lisibilité souffre, le verre devient plus opaque, jamais l'inverse.
- **Repli opaque** :
  - sans `backdrop-filter` (`@supports not`) ;
  - quand l'utilisateur préfère moins de transparence (`prefers-reduced-transparency: reduce`).
- **Grille régulière** (`rowWidths`) : deux demi-widgets consécutifs partagent une rangée et la même hauteur. Un demi-widget seul sur sa rangée prend toute la largeur, pour ne laisser ni carte écrasée ni case vide. L'ordre reste celui de l'utilisateur.

## D10 — Écran Marchés : barre de filtres collante, recherche classée, actualités filtrées

- **Barre de filtres** :
  - collante sur un écran large ; sur un téléphone, elle défile avec la page, pour ne pas cacher la liste ;
  - recherche, classes d'actifs en pilules, place, secteur, devise, « Ouvert maintenant », sens de la variation du jour ;
  - chaque option dit son nombre d'instruments ;
  - les filtres se combinent, s'affichent en pastilles qui se retirent une à une (ou « Tout effacer »), et vivent dans l'adresse (`?classe=`, `?place=`, `?secteur=`, `?devise=`, `?ouvert=1`, `?variation=hausse|baisse`, `?q=`).
- **Comptes « à facettes »** :
  - Options : (a) comptés sur tout le catalogue (avant) ; (b) comptés avec tous les filtres ; (c) comptés avec les autres filtres choisis.
  - **Choix : (c).** Avec (a), une option peut promettre des instruments que les autres filtres excluent. Avec (b), les autres options d'un même filtre tomberaient à zéro et il faudrait tout effacer pour changer de place.
  - Calcul en un seul passage (`filter_catalogue`) : un instrument écarté par un seul filtre compte pour les options de ce filtre-là.
- **« Ouvert maintenant »** = négociable maintenant, la règle de l'exécution des ordres et du compte « instruments négociables maintenant » du tableau de bord (`tradable_now`). Quand les horaires de séance sont ignorés (démonstration), tout instrument négociable l'est. Un indice ne l'est jamais.
- **Sens du jour** :
  - Options : (a) les clôtures journalières en base ; (b) la dernière cotation publiée par le fil des prix (Redis).
  - **Choix : (b).** La requête (a) sur les 1 082 instruments prend environ 300 ms, hors du budget de NFR-01 (p95 < 300 ms). La lecture (b), un `MGET` dont on ne relit que le prix et la clôture de la veille, prend quelques millisecondes. C'est aussi la variation que montre déjà la liste.
  - Un cours inchangé, ou sans cotation publiée, n'est ni en hausse ni en baisse.
- **Recherche intelligente** dans la liste : celle de Ctrl+K (D5), classée, les mieux trouvés d'abord. L'ancienne recherche par sous-chaîne (`matches_query`) est retirée.
- **Actualités** :
  - recherche dans les titres, sans casse ni accents. Sans extension PostgreSQL : la même table de lettres accentuées sert au texte cherché (Python) et aux titres (`translate`). Les caractères `%` et `_` sont cherchés tels quels ;
  - périodes glissantes (24 heures, 7 jours, 30 jours), indépendantes du fuseau ;
  - titres groupés par jour dans le fuseau du lecteur (« Aujourd'hui », « Hier », « jeudi 29/10/2026 ») ;
  - chaque titre mène aux fiches des instruments qu'il cite ;
  - « Voir plus de titres » par douze, jusqu'à 100.
- **Ancres** : `/markets#actualites` et `/markets#economie`, liens de la page d'accueil, mènent à leur section.

## D11 — Écrans d'administration : tableaux par le serveur, panneaux latéraux, paramètres de simulation

Écrans « Utilisateurs et rôles », « Journal d'audit », « Données de marché et actualités » et « Paramètres de simulation » (ADM-01, ADM-02, ADM-06, SEC-07).

- **Tri, filtres et pagination par le serveur** :
  - Options : (a) tout charger et trier dans le navigateur ; (b) le serveur trie, filtre et pagine.
  - **Choix : (b).** Le journal grossit sans fin et le catalogue compte 1 082 instruments : (a) ne tient pas, et trierait seulement la page reçue. Tri sur des colonnes connues (une liste fermée par écran, jamais un nom de colonne venu de la requête), valeurs vides en dernier ; 100 comptes, 200 lignes du journal par page au plus.
  - Recherche globale en direct (250 ms après la dernière touche). Les e-mails étant chiffrés (AES-GCM), un compte se cherche par une partie de son pseudonyme ou par son adresse **complète** ; le journal se cherche par action, pseudonyme de l'acteur, détails, cible ou corrélation.
- **Filtres avancés repliables** (`FilterPanel`) : fermés, ils ne prennent qu'un bouton qui dit combien sont choisis ; les filtres actifs restent en pastilles retirables, avec « Tout effacer ».
- **Colonnes choisies** (`ColumnPicker`) : les colonnes qui disent de quelle ligne il s'agit restent toujours affichées.
- **Détail dans un panneau latéral** (`SidePanel`) plutôt qu'une nouvelle page : la liste reste en place et garde ses filtres. Un compte, une ligne du journal (avec ses deux empreintes), un instrument (avec ses actions).
- **Vues enregistrées** :
  - Options : (a) dans le navigateur (`localStorage`) ; (b) en base, par compte (core-api).
  - **Choix : (b).** Une vue suit l'administrateur d'un poste à l'autre. Table `saved_views` (migration V38) : 20 vues par écran et par compte, un nom de 60 caractères, un état JSON de 4 000 octets au plus, jamais une donnée de la plateforme. Ce sont des données personnelles : effacées avec le compte et citées dans l'export de ses données (SEC-05). Une vue qui ne correspond plus à l'écran est refusée en entier, jamais appliquée à moitié.
- **Export CSV** :
  - Options : (a) la page affichée, mise en CSV par le navigateur ; (b) toute la liste filtrée, rédigée par le serveur.
  - **Choix : (b)**, dans l'ordre de l'écran, 10 000 lignes au plus (l'interface prévient quand la limite est atteinte). Format pour Excel en français : marque d'ordre des octets UTF-8, séparateur « ; », fins de ligne CRLF.
  - Une cellule qui commence par `=`, `+`, `-`, `@`, une tabulation ou un retour chariot reçoit une apostrophe (injection de formule, CWE-1236), sauf un nombre négatif ; la même règle sert aux exports faits dans le navigateur (`shared/lib/csv.ts`).
  - Exporter la liste des comptes ou le journal est inscrit au journal d'audit (`USERS_EXPORTED`, `AUDIT_LOG_EXPORTED`).
- **Paramètres de simulation** :
  - **Onglets par thème** : « Mode et rejeu », « Modèles de prix », « Courbes des taux », « Exécution », « Historique ». L'onglet ouvert vit dans l'adresse (`?onglet=modeles`) ; le mode actif et la santé des fournisseurs restent au-dessus, visibles depuis chaque onglet.
  - **Chaque réglage** dit ce qu'il change en une phrase, ses bornes et sa valeur par défaut ; un « Effet » se recalcule à chaque frappe (F-ADM-02 à F-ADM-04 : variation typique d'une séance, demi-vie, séances entre deux sauts, coût d'un ordre type, durée d'une séance rejouée). Un instrument ou une courbe écarté de ses valeurs par défaut est signalé « réglé ».
  - **Valeur par défaut** :
    - Options : (a) l'écrire dans l'interface ; (b) la recalculer depuis les fichiers du catalogue ; (c) l'enregistrer en base à la création de l'instrument ou de la courbe.
    - **Choix : (c)** pour les modèles de prix et les courbes (migration 0032, `default_parameters`, recopiée des valeurs en base : sur une base neuve, exactement celles du catalogue ; un instrument ajouté par l'administrateur reçoit ses valeurs de départ). (a) serait une donnée codée en dur côté interface (règle d'or 15) ; (b) dépendrait de fichiers que seules les migrations lisent. Pour le mode, la vitesse du rejeu et les coûts d'exécution, la valeur par défaut est déjà dans le code (`DEFAULT_MODE`, `DEFAULT_REPLAY_SPEED`, `DEFAULT_PARAMETERS` du modèle d'exécution) ; l'API la renvoie avec les bornes de la vitesse.
  - **« Réinitialiser »** remet les valeurs par défaut dans le formulaire, sans rien enregistrer : la remise à zéro passe, comme toute modification, par la confirmation et le journal d'audit. Aucune route de plus.
  - **Confirmation avant enregistrement** : « Appliquer » montre chaque réglage modifié, sa valeur en vigueur et la nouvelle ; seul « Confirmer » envoie. Sans changement, rien n'est envoyé et l'écran le dit.
  - **Historique des modifications** : les dernières lignes du journal d'audit chaîné pour les trois actions des paramètres (`SIMULATION_SETTINGS_CHANGED`, `SIMULATION_PARAMETERS_CHANGED`, `EXECUTION_PARAMETERS_CHANGED`), rendues dans l'unité de l'écran (« Volatilité annuelle : 19,00 % → 25,00 % »). Pas de seconde table d'historique : le journal fait foi.

## D12 — Vérifications de fin de refonte (étape 2f)

- **Lighthouse de l'accueil sur téléphone** : Performance ≥ 90, Accessibilité ≥ 95, aucun décalage. Mesuré par `task lighthouse` (Lighthouse 13.5.0), **passage médian sur trois** : la note varie de quelques points d'un passage à l'autre (documentation de Lighthouse, « variability »). Premier passage : 79, puis :
  - la bibliothèque STOMP n'est chargée qu'à l'ouverture d'une session ;
  - la planète de l'accueil, un fond hors du flux, arrive après le texte ;
  - la recherche d'actif quitte l'en-tête des pages publiques (demandé aussi par B2).
  Résultat : 91 (89, 91, 91), accessibilité 100, décalage 0 ; paquet principal 198 → 158 Ko compressés.
  Écarté : charger le cadre de l'application à la demande. Le paquet principal ne perdait que 4 Ko de plus, mais le découpage passait à 138 petits fichiers partagés ; le récit de « Découvrir » en attendait une vingtaine en cascade et dépassait parfois 5 s (test du lien vers un chapitre en échec une fois sur deux). Le script de thème reste un fichier externe : la politique de sécurité interdit les scripts en ligne, et ne pas l'affaiblir prime sur 150 ms.
- **Barre du haut sur téléphone** : elle tient sans chevauchement de 320 à 1 280 px. Sous 640 px, l'heure sans les secondes, les places en icône, le thème dans le menu du compte ; sous 380 px, le mode des données en icône (son nom reste lu par les lecteurs d'écran et affiché au survol) ; sous 1 280 px, la recherche en icône (`Ctrl+K` reste actif). Un test mesure l'écart entre les deux groupes à chaque palier, avec le cas le plus large (Réel différé, 30 places).
- **Accessibilité dans les deux thèmes** : `e2e/screens.spec.ts` passe axe et mesure les décalages sur chaque écran, onglets des paramètres de simulation compris, en sombre et en clair.
- **Captures « après »** et deux GIF (accueil, tableau de bord) dans `docs/captures/design/refonte-2/apres/`, assemblés par Pillow (pas d'outil de plus).

## D13 — Pages publiques finales (B2)

- **« Découvrir » est une page de contenu**, pas une seconde page d'accueil : on la prenait pour l'ancienne page d'accueil (grand titre d'ouverture, tableau « La salle, en ce moment », bouton « Ouvrir le simulateur » en tête). L'ouverture devient un en-tête de page (sur-titre, titre, chapeau, sommaire) ; le tableau en direct passe à côté de la planète ; l'inscription (ou « Ouvrir le simulateur » pour un client connecté) vient à la fin du récit.
- **« À propos »** dit ce qu'est Floorlight et pour qui, pourquoi ce nom, sa mission, ses quatre valeurs (apprendre, transparence, données réelles et sourcées, ancrage tunisien), qui l'a construit, et les sources officielles avec leurs conditions d'utilisation. La technique la quitte : les licences des bibliothèques (dont la notice de TradingView, ADR-001) vont au chapitre « Sous le capot ». Rien n'y est inventé : ni partenaire, ni client, ni témoignage, ni chiffre ; l'encadrant et les partenaires seront ajoutés quand ils seront communiqués.
- **Recherche d'actif** retirée de l'en-tête des pages publiques (elle reste dans l'application, `Ctrl+K`).
- **Liens** : chaque lien de l'en-tête, de l'accueil et du pied de page mène à sa page ; un écran réservé renvoie à la connexion, qui garde l'adresse demandée et y ramène après la connexion. Un parcours réel (`e2e/public-links.spec.ts`) suit tous les liens internes des pages publiques, sans session puis avec une session.
- **Accueil** : le calendrier économique y est court (les 4 prochaines publications et « Tout le calendrier ») pour rester à la hauteur de la carte de l'inflation ; ses publications passent à la ligne selon la largeur de la carte (requête de conteneur), plus selon celle de l'écran.

## D14 — Filtres en fenêtre, formulaire de backtest compact (B3)

- **Fenêtre « Filtres »** (`FiltersDialog`) sur l'écran Marchés, le fil d'actualités et les tableaux « Données de marché et actualités » :
  - Options : (a) tous les filtres dans la barre (D10) ; (b) des filtres avancés repliables sous la barre (`FilterPanel`, D11) ; (c) une fenêtre ouverte par un bouton.
  - **Choix : (c).** La barre de D10 prenait trois lignes avant la liste sur un écran large, six sur un téléphone ; (b) pousse la liste vers le bas à l'ouverture. La barre garde la recherche et le choix le plus fréquent (classes d'actifs, période, état) ; le reste est à un clic.
  - Le bouton dit combien de filtres sont choisis (« Filtres (2) ») ; chaque option garde son nombre de résultats (D10) ; la liste se met à jour derrière à chaque choix ; le bouton du bas dit combien de résultats on va voir (« Voir 12 instruments », « Aucun résultat : fermer »).
  - Les filtres actifs restent en pastilles au-dessus de la liste (`ActiveFilterChips`, partagé par Marchés, actualités, comptes, journal et données de marché).
  - Comptes et journal d'audit gardent les filtres repliables de D11 : hors du périmètre de B3.
- **Instruments du fil d'actualités : choix multiple** avec saisie semi-automatique (`MultiCombobox`, motif « combobox » de WAI-ARIA : flèches, Entrée, Échap, Retour arrière). Le paramètre `symbol` de `GET /api/v1/market/news`, déjà répétable, reçoit tous les symboles choisis : aucune route de plus.
- **Données de marché et actualités** (ADM-02) : la recherche, l'état et « Filtres » sur une barre, les outils du tableau à droite.
  - Instruments : classe d'actifs et place dans la fenêtre, toujours filtrées par le serveur (D11).
  - Flux : langue, sujet (fil général, instruments précis, ou une zone) et « Dernière lecture : en erreur » ; la recherche trouve aussi une zone ou une langue écrite en clair (« tunisie », « anglais ») ; « 12 flux affichés sur 74 ».
  - Sources : nature en pilules avec leur nombre ; la licence a une largeur minimale, pour ne plus tenir sur quatre lignes.
  - Les actions d'une ligne tiennent sur une ligne.
- **Formulaire de backtest** :
  - quatre sections numérotées et repliables (`CollapsibleSection`) : stratégies, instrument et période, capital et frais, protections. Repliée, chacune résume son contenu (« 4 sur 6 : Achat-conservation, … ») ;
  - deux colonnes sur un grand écran ;
  - une erreur rouvre la section qui la contient ;
  - trois préréglages qui remplissent tout le formulaire : « Les classiques » (5 ans), « Suivre la tendance » (2 ans), « Jouer les retournements » (1 an, stop-loss 5 % et take-profit 10 %) ;
  - la barre « Lancer le backtest » reste visible en bas de l'écran, avec le résumé de ce qui sera lancé.
- **Protections communes** d'un backtest : ADR-021 D11.

## Conséquences

- Nouvelles routes publiques de market-engine : `/public/overview/summary`, `/public/overview/movers`, `/public/overview/series/{symbol}`, `/public/overview/strategies`, `/public/figures`, `/public/instruments/search`, `/public/news`, `/public/world-inflation`, `/public/economic-calendar`, `/public/macro-indicators` ; listées dans `test_route_protection.py`, ouvertes au gateway par `/api/v1/market/public/**`, limitées en débit par adresse IP comme toute requête sans jeton.
- Le processus `official-data` porte trois calculs de plus : les mesures de période (tous les quarts d'heure), l'inflation des pays et la vitrine des stratégies (chaque jour).
- Les tests de la page d'accueil signature deviennent ceux de la page « Découvrir » ; la page d'accueil a les siens.
