# ADR-029 — Site public : se laisser découvrir sans compte

- **Statut :** accepté le 03/11/2026 (demande de l'utilisateur, passe de design 3).
- **Exigences concernées :** UI-01, UI-07, EXT-08, EXT-11, FOR-01 (aperçu), CTX-02, NFR-03, SEC-06 ; règle d'or 6 (honnêteté des données), règle d'or 15 (tout passe par le gateway).
- **Liens :**
  - [ADR-005](ADR-005-securite-identite-audit.md) §6 (routes publiques déclarées une à une, quota par adresse IP au gateway) ;
  - [ADR-010](ADR-010-sources-temps-reel.md) D2 et D2 bis (conditions de Yahoo Finance et de la Banque centrale de Tunisie, réserve avant toute mise en ligne) ;
  - [ADR-015](ADR-015-page-accueil-signature.md) D2 et [ADR-022](ADR-022-refonte-visuelle-2.md) D1 (aucun cours de fournisseur tiers pour un visiteur, règle `is_publicly_displayable`).

## Contexte

Presque chaque bouton du site public menait à la connexion. Le site doit d'abord se laisser découvrir : les marchés, leurs fiches, la façon dont une salle de marché fonctionne, l'Académie, et l'origine de chaque donnée. Seules les actions qui engagent un compte (ordre, portefeuille, stratégies, Arène, Risk Lab) demandent de se connecter.

## D1 — Navigation publique

- En-tête des pages publiques : **Marchés** (aperçu en direct des instruments, fiches publiques), **Découvrir** (comment fonctionne une salle de marché), **Apprendre** (aperçu de l'Académie et glossaire), **Sources** (d'où viennent les données), **À propos**. Chaque lien porte une courte description, montrée au survol et au focus clavier, et lue par les lecteurs d'écran.
- À droite : le thème, « Se connecter » et un seul bouton coloré, « Commencer gratuitement ».
- **Une même adresse, deux vues** : `/markets` et `/markets/{symbole}` montrent la vue publique à un visiteur, dans le cadre public, et l'écran complet à un utilisateur connecté, dans le cadre de l'application. Un lien partagé marche pour tous.
- **Connexion expliquée** : un écran réservé ouvre la connexion avec une phrase qui dit pourquoi (« Passer un ordre demande un compte : votre portefeuille virtuel et vos ordres vous appartiennent. »), puis revient à l'écran demandé (`?redirection=`, déjà en place, adresse interne seulement).

## D2 — Lectures publiques, en lecture seule, au strict nécessaire

Toutes passent par le gateway, sous les préfixes publics déjà déclarés (`/api/v1/market/public/**`, `/api/v1/public/**`, `/api/v1/glossary`) : aucune nouvelle règle du gateway.

| Lecture | Route | Ce qu'elle ne donne jamais |
|---|---|---|
| Catalogue (recherche, classe, place, tri, pages de 50) | `GET /api/v1/market/public/instruments/page` | un cours de fournisseur tiers (D3) |
| Fiche d'un instrument (identité, caractéristiques, place et horaires, liens officiels) | `GET /api/v1/market/public/instruments/{symbol}` | un cours de fournisseur tiers |
| Bougies d'un instrument affichable | `GET /api/v1/market/public/instruments/{symbol}/candles` | les bougies d'un instrument réservé (403 `QUOTE_RESERVED`) |
| Titres d'actualité d'un instrument | `GET /api/v1/market/public/news?symbol=` (route existante, filtre ajouté) | le texte des articles (CLAUDE.md §10) |
| Sources et leur méthode (ce que chaque source fournit, fréquence et retard, licence, lien) | `GET /api/v1/market/public/sources` (route existante, toutes les sources) | — |
| Aperçu de l'Académie (parcours, titres, résumés, durées) | `GET /api/v1/public/academy` | le contenu des leçons, les quiz, la progression de qui que ce soit |
| Glossaire | `GET /api/v1/glossary` (existante) | — |

- **Aucune donnée de personne** : aucune de ces réponses ne contient d'identifiant, de portefeuille, d'ordre ou de score.
- **Cache** : chaque lecture publique porte `Cache-Control: public, max-age=…` : 15 s pour ce qui suit les prix (cotations, résumé et classements, places, pouls), 5 minutes pour le reste (sources, fiches de référence, calendrier, inflation, vitrine des stratégies, Académie, glossaire). market-engine garde déjà le catalogue en mémoire (ADR-016 D11). Un test vérifie que chaque route `GET /public/…` de market-engine déclare son cache (`test_public_cache.py`). Côté serveur, market-engine garde aussi chaque réponse publique pour la même durée, partagée par tous les visiteurs (`PublicResponseCache`, une réponse par route et paramètres, calculée une seule fois même si plusieurs requêtes arrivent ensemble, jamais une erreur) : sans lui, sous la charge, chaque page d'accueil refaisait le résumé, les classements et les places, et une simple lecture attendait plus de 5 secondes (constaté le 04/11/2026) ; ouvrir l'accueil à un public ne doit pas coûter un calcul par visiteur.
- **Quota** : les requêtes sans jeton sont limitées par adresse IP au gateway, comme aujourd'hui (seau `api`, ADR-005 §6) ; aucune lecture publique ne lance de calcul long.
- **Droits** : tout le reste exige un jeton et ses permissions, vérifiées par chaque service (SEC-06) ; rien ne change pour les routes existantes.
- **Écarté** : une lecture publique des données coûteuses (backtests, prédictions, stress tests) ou personnelles ; elles restent réservées aux comptes connectés.

## D3 — Cotations de fournisseurs tiers : la règle d'ADR-022 D1 est gardée

Un visiteur voit les cours **simulés** et ceux **calculés sur les courbes officielles** (obligations). Un instrument coté par Yahoo Finance ou par la Banque centrale de Tunisie est nommé, décrit et ouvert à la lecture de sa fiche, sans aucun chiffre de cours : « Réservé aux inscrits », avec la raison et un lien vers la page « Sources ».

- **Pourquoi** : les conditions de ces deux sources n'autorisent pas l'affichage à des tiers (ADR-010 D2). La réserve d'ADR-010 vaut pour toute mise en ligne ; l'appliquer dès maintenant évite qu'une page publique soit la seule à l'enfreindre le jour de la mise en ligne (raison déjà retenue par ADR-022 D1).
- **Écarté** : montrer tous les cours aux visiteurs en local et compter sur la coupure de Yahoo avant la mise en ligne (ADR-010 D2 bis). À revoir avec l'utilisateur si une autorisation des sources est obtenue.

## D4 — Page « Sources et méthodologie »

- Ouverte par « Sources » dans la navigation et dans le pied de page ; la liste des sources quitte le pied de page.
- Chaque source : nom, ce qu'elle fournit, fréquence et retard, licence, lien officiel ; regroupées par nature (fournisseurs de cours, données officielles, jeux de données, flux d'actualités, modèles de Floorlight). Les deux nouveaux champs (`provides`, `cadence`) sont écrits dans la base de market-engine, par migration, à partir de ce que fait la plateforme (cadence des processus, retards publiés relevés dans ADR-010 et ADR-014).
- Ce qui est **réel, différé, calculé ou simulé**, et pourquoi ; les badges de l'interface.
- La **méthode de chaque chiffre calculé par Floorlight** montré au public, avec une ancre (`/sources#methode-…`) : c'est la destination des liens « source » quand l'origine est un calcul de la plateforme.

## D5 — Transparence sur la page d'accueil

- Chaque chiffre, fait ou affirmation porte un petit lien « source » : le site d'origine dans un nouvel onglet (`rel="noopener noreferrer"`, libellé accessible « Source : Banque mondiale »), ou la méthode sur la page « Sources » pour un calcul de Floorlight. Jamais une adresse complète affichée.
- Un test parcourt la page d'accueil : chaque lien « source » mène à une adresse officielle connue (la liste des sources de l'API) ou à une ancre existante de la page « Sources » ; chaque lien de la navigation et du pied de page mène à la bonne page, connecté et non connecté.

## Conséquences

- Nouvelles routes publiques dans market-engine et core-api, testées (aucune donnée de personne, cours réservés absents, en-têtes de cache) ; contrats OpenAPI et client TypeScript régénérés.
- Nouvelles pages : « Sources et méthodologie » (`/sources`), « Apprendre » (`/learn`), vues publiques de `/markets` et `/markets/{symbole}`.
- `docs/02` §4.13 (page d'accueil) et §5 (carte des écrans) mis à jour ; la section « Apprendre en pratiquant » de l'accueil est retirée.
