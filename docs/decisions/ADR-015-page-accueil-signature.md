# ADR-015 — Page d'accueil signature : « Comment fonctionne une salle de marché » (étape B)

- **Statut :** accepté le 29/10/2026 (demande de l'utilisateur, nouvelle feuille de route, étape B ; choix techniques en autonomie).
- **Exigences :** UI-01, EXT-11, RSK-01, RSK-02, TRD-02, NFR-01, NFR-02, NFR-03, NFR-10 ; docs/02 §4, §8 bis.
- **Documents liés :**
  - [ADR-013](ADR-013-identite-visuelle-mouvement-planete.md) : mouvement, planète ;
  - [ADR-010](ADR-010-sources-temps-reel.md) : conditions des fournisseurs ;
  - [ADR-005](ADR-005-securite-identite-audit.md) §6 : routes publiques ;
  - [ADR-001](ADR-001-stack.md) : dépendances ;
  - fiches F-MKT-01, F-TRD-03 à 06, F-TRD-09, F-TRD-11 et F-RSK-13 de `docs/formules.md`.

## Contexte

L'utilisateur veut un effet « wow » au premier regard : une page organisée, pleine de sens, avec une touche d'ingénieur. Elle doit montrer que Floorlight est une vraie salle de marché, construite par un ingénieur.

Inspiration : des principes seulement, sans copier ni code, ni texte, ni visuel, ni mise en page. Ces principes sont :
- un récit éditorial en chapitres numérotés ;
- une grande typographie ;
- des révélations par masque, des cascades, des fondus maîtrisés ;
- des transformations et du morphing, de la parallaxe, des zooms ;
- un défilement doux.

Chaque chapitre porte une démonstration vivante, alimentée par l'API réelle.

## D1 — Un récit en huit chapitres, sur une seule page

00 Ouverture · 01 Le prix · 02 L'ordre · 03 Le risque · 04 L'apprentissage · 05 L'IA et l'explicabilité · 06 Les banques sous stress et l'assurance · 07 Sous le capot · pied de page.

Chaque chapitre a :
- un numéro (décoratif, masqué aux lecteurs d'écran) et un titre en grande typographie ;
- une phrase qui dit ce qu'il faut retenir ;
- une démonstration, avec son **alternative textuelle** : ce que montre la démonstration, en mots et avec ses vrais chiffres.

Un sommaire (liens vers chaque chapitre) ouvre la page. Sur grand écran, une colonne fixe montre le chapitre en cours.

Les modules pas encore construits (05 : Phase 7 ; 06 : Phases 8 et 9) sont annoncés **« à venir »** avec ce qu'ils feront. Aucun résultat n'est montré pour eux.

## D2 — Données publiques seulement, aucun cours de fournisseur

Un visiteur non connecté ne voit **aucun cours de fournisseur tiers**. Les conditions de Yahoo et de la BCT l'interdisent (ADR-010), et la carte publique est déjà sans prix (ADR-013 D4).

- **Chapitre 01** : une trajectoire du **même modèle GBM que le mode Simulé**, avec la dérive et la volatilité du modèle de Coca-Cola dans le moteur. Elle est en base 100, étiquetée « Simulé », et ses points arrivent un à un comme des cotations.
  - Un utilisateur connecté voit en plus le vrai cours de Coca-Cola en direct (WebSocket), avec sa source et son délai.
- **Routes publiques**, déclarées une à une, sans état, sans donnée de personne, aux entrées bornées :
  - market-engine : `GET /api/v1/market/public/demo/price-path`, `POST /api/v1/market/public/demo/execution`, `GET /api/v1/market/public/pulse`, `GET /api/v1/market/public/sources` ;
  - core-api : `POST /api/v1/public/risk-preview` (préfixe `/api/v1/public/**`, ouvert au gateway et dans core-api).
- Le gateway limite leur débit par adresse IP, comme toute requête sans jeton.

## D3 — Les mêmes modèles que la plateforme

Aucune formule n'est réécrite pour la page.

- **Trajectoire** : `price_models.gbm_step` (F-MKT-01). La même graine donne toujours la même trajectoire.
- **Ordre** : le modèle d'exécution unique (`libs/execution-model`), avec les paramètres des actions réglés par l'administrateur et le volume moyen de Coca-Cola. Il donne la fourchette, l'impact et les frais (F-TRD-04 à 06).
  - La démonstration ignore les horaires de séance : l'ordre s'exécute toujours, même la nuit. C'est la seule différence avec un vrai ordre, et la page le dit.
- **Feu de risque** : `CurrentRiskLight` et les limites de la plateforme de core-api (F-RSK-11). La VaR paramétrique d'une position (F-RSK-13) remplace la VaR historique.

## D4 — Le portefeuille de démonstration est tenu par le serveur

L'ordre du chapitre 02 est un **achat** dans un portefeuille de démonstration sans position.
- Son capital (100 000 USD) vient de core-api, dans la réponse de l'aperçu du risque.
- Le bilan après l'achat est calculé par market-engine avec les règles d'un vrai portefeuille, au centime : liquidités après l'ordre, base de coût, valeur au dernier prix, P&L latent (F-TRD-03, F-TRD-09, F-TRD-11).

L'interface n'additionne ni ne soustrait aucun montant : elle affiche ceux de l'API (`shared/i18n/format.ts` : « la conversion en nombre ne sert qu'à l'affichage, jamais à un calcul »).

## D5 — Pouls de la plateforme : des mesures, jamais des chiffres inventés

Le chapitre 07 montre le schéma de l'architecture avec quatre mesures réelles, lues dans Prometheus par market-engine :
- **cotations reçues par seconde**, sur la dernière minute (nouveau compteur `floorlight.quotes.received` de core-api) ;
- **délai de livraison d'une cotation au navigateur**, 95e centile sur 5 minutes ;
- **temps de réponse de l'API au gateway**, 95e centile sur 5 minutes (règle `floorlight:api_latency_seconds:p95_5m`) ;
- **services en ligne**.

La réponse est gardée 5 secondes : les visiteurs ne sollicitent pas Prometheus à chaque requête. Une mesure absente (Prometheus injoignable, aucune requête sur la période) s'affiche « pas encore mesuré », jamais zéro.

La page dit aussi comment chaque commit est vérifié (linters, typage, tests, parcours réels sur la vraie plateforme), sans compter ce qui n'est pas mesuré.

## D6 — Sources officielles du pied de page

La colonne `market.data_sources.is_official` (migration 0025) marque les institutions publiques citées :
- banques centrales, offices statistiques, administrations, organisations internationales ;
- le dépôt réglementaire des rapports financiers.

Elle exclut les fournisseurs privés, la presse, les modèles de Floorlight et les fonds de carte. Le pied de page les lit par `GET /api/v1/market/public/sources` : nom, lien, licence. Rien n'est écrit en dur dans l'interface.

## D7 — Bibliothèques

| Bibliothèque | Version | Licence | Usage |
|---|---|---|---|
| Motion | 14.2.0 (déjà en place) | MIT | révélations par masque, cascades, parallaxe, zoom au défilement, morphing des courbes |
| Lenis | **1.3.27** (15/10/2026) | MIT | défilement doux des pages publiques ; coupé quand l'utilisateur demande moins d'animations |
| KaTeX | **0.19.0** (01/10/2026) | MIT | formules du GBM et de la VaR, chargées avec leur chapitre ; sortie HTML et MathML (lue par les lecteurs d'écran) ; polices en `font-display: swap` |

KaTeX 0.19.1 (23/10/2026) a moins de deux semaines : elle n'est pas retenue, selon la règle des versions (ADR-001).

Écartés :
- **Three.js** : la planète en SVG dit déjà tout. Une scène 3D coûterait près de 150 ko compressés sans ajouter de sens.
- **GSAP** : Motion fait tout ce qu'il faut (masques, défilement, morphing de chemins SVG). Un seul système de mouvement est gardé (docs/02 §8 bis).

## D8 — Performance et accessibilité

- **Chargement** :
  - l'ouverture (00) est dans le premier écran ;
  - les démonstrations des chapitres suivants, et leurs requêtes, ne démarrent qu'à l'approche de leur chapitre ;
  - leur place est réservée d'avance : aucun décalage de mise en page ;
  - KaTeX est chargé avec le chapitre 01 ;
  - les animations en continu (arrivée des points, pouls) s'arrêtent quand leur chapitre sort de l'écran.
- **Mesures** :
  - aucune tâche de plus de 50 ms de processeur (ADR-013 D11) et aucun décalage pendant le défilement complet de la page, vérifiés dans un vrai navigateur ;
  - Lighthouse : Performance ≥ 90, Accessibilité ≥ 95.
- **Ce que les mesures ont imposé** (Lighthouse 13.5.0, profil mobile : 4G lent et processeur ×4 simulés) :
  - premier relevé à **64** : le serveur web n'envoyait aucun fichier compressé (522 Ko pour le seul fichier principal). Les fichiers texte sont maintenant compressés d'avance au build (`gzip -9`) et servis par Nginx (`gzip_static`) : 162 Ko. Les réponses de l'API restent non compressées (attaque BREACH : une réponse chiffrée et compressée qui reprend une saisie à côté d'un secret) ;
  - puis **87 à 89** : une tâche de 210 ms rendait tous les chapitres d'un coup. Les chapitres 01 à 07 et le pied de page sont un fichier JavaScript à part (`HomeStory`), chargé juste après l'ouverture : **88 à 92** sur une machine très chargée ;
  - KaTeX chargé seulement à l'approche d'une formule (étape C) ; relevé final, machine au calme : **92 à 93 sur 5 essais (médiane 93)**, bureau **100**, accessibilité et bonnes pratiques **100**, décalage **0** (rapports dans `docs/captures/design/apres-etape-bc/`) ;
  - essayé puis retiré : charger à la demande le cadre de l'application connectée. Le fichier principal n'a pas diminué (le découpage a remonté des modules partagés) et les tests des écrans connectés devenaient plus lents ;
  - la politique de sécurité du contenu (`font-src 'self'`) a bloqué une police de KaTeX que Vite avait écrite en `data:` (fichier de moins de 4 Ko). Vite n'écrit plus aucune police en `data:` (`assetsInlineLimit`) : la politique reste stricte ;
  - les cinq polices préchargées (ADR-013 D9) restent : elles coûtent un peu au premier affichage, mais rien ne change de police sous les yeux ;
  - **révisé le 30/10/2026** : quatre polices préchargées seulement, celles du premier écran, et les autres en `font-display: optional` (ADR-013 D9). Les deux versions ont été mesurées en alternance, sous la même forte charge : avant 86 à 93, après **93 à 94** (rapports dans `docs/captures/design/apres-polices/`). Sous une charge extrême (deux suites de tests en même temps, charge moyenne de 125), la page descend encore à 84–90. Ce n'est pas dû aux polices : ce sont les tâches de rendu des chapitres, allongées par le processeur saturé (TBT de 170 à 310 ms).
- **Accessibilité** :
  - navigation au clavier complète (sommaire, curseurs, boutons) ;
  - contrastes vérifiés par axe dans les deux thèmes ;
  - chaque démonstration a son alternative textuelle ;
  - les titres animés sont lus en entier, une seule fois, par les lecteurs d'écran.
- **Moins d'animations** : ni défilement doux, ni parallaxe, ni zoom, ni morphing, ni arrivée des points un à un (la trajectoire est entière) ; des fondus de 120 ms seulement.
- **Mobile** : les chapitres passent sur une colonne ; les démonstrations gardent leur sens à 360 px de large.

## D9 — Typographie éditoriale

L'échelle de docs/02 (12 à 44 px) reste celle des écrans de l'application. La page d'accueil y ajoute deux tailles d'affichage, fluides (`clamp`), documentées dans docs/02 §3 :
- titres de chapitre jusqu'à 72 px ;
- numéros de chapitre jusqu'à 160 px.

Polices : les mêmes (Bricolage Grotesque, IBM Plex Sans, IBM Plex Mono), sans nouvelle police.

## Conséquences

- **Plus de surface publique** : cinq routes publiques de plus, sans état et limitées au gateway ; elles sont couvertes par les tests de protection des routes des deux services.
- **Prometheus devient une dépendance de lecture de market-engine.** Sa panne vide le chapitre 07 sans casser la page.
- **Une règle de plus pour la suite** : la même structure de chapitre sert aux annonces « à venir ». Chaque phase qui livre un module (7, 8, 9) remplace son chapitre par une démonstration réelle.
