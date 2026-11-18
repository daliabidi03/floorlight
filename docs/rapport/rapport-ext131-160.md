# Rapport — Mission EXT-131 à EXT-160 : un vrai produit

- **Demande :** [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), enregistrée mot pour mot.
- **Période :** 17/11/2026, puis vérification et mise en ligne la nuit du 17 au 18/11.
- **Décisions :** ADR-088 à ADR-093, prises en autonomie, chacune avec ses options et sa raison.
- **Traçabilité :** EXT-131 à EXT-160 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md).

## 1. Les lots

| Lot | Branche | Exigences | Ce qui change |
|---|---|---|---|
| A | `feature/EXT-131-visible-tout-de-suite` | EXT-131 à 134 | Accueil sans « Quatre profils » ; barre du haut en une pastille (heure, places, mode) ; icônes Lucide ; tableaux de bord avec moins de texte ; 84 notifications de test retirées à la cause |
| B | `feature/EXT-135-risk-lab-professionnel` | EXT-135 à 142 | Trois sévérités ; banques de l'EBA (64) et de la Fed (32) ; transparence ; stress tests publiés pour tous ; point de rupture, tornade, crédit Vasicek, LCR, pairs ; rapport PDF ; actuariat guidé |
| C | `feature/EXT-143-diversification-structuration` | EXT-143 à 146 | Diversification ; règles par secteur et zone avant l'ordre ; module Structuration (modèles, politiques validées et adoptées, produits structurés) |
| D | `feature/EXT-147-export-agent-dali` | EXT-147 à 151 | Export détaillé (36 colonnes) ; fiche du modèle de l'agent ; Dali corrigé, « Comment lire cette page ? », plein écran |
| E | `feature/EXT-152-salle-des-jeux-arene` | EXT-152 à 156 | Briefing, durée de 15 à 30 min, débriefing ; Arène : brouillon, annonces, calendrier, Sharpe, ordres, garde-fous |
| F | (avec E) | EXT-157 à 160 | Guides, captures avant/après, ce rapport |

## 2. Écran par écran

| Écran | Avant | Après |
|---|---|---|
| Accueil | section « Quatre profils, une seule salle » | retirée (composant, test, 4 images) |
| Barre du haut | horloge, compteur de places et mode séparés ; « 87 » non lues chez l'administrateur | une pastille « 13:21 · 38/71 ouverts · Réel différé », détail au clic ; 3 non lues (les vraies) |
| Barre latérale | 28 images décoratives | icônes Lucide au trait, 18 px, une famille |
| Tableaux de bord | descriptions et bannières visibles | données d'abord ; explications derrière « ? » et « Sources et mises à jour » |
| Stress testing | un niveau de choc | trois niveaux côte à côte, « Ce qu'un superviseur regarde », banques internationales, transparence, publication |
| Stress tests publiés | — | lecture seule pour les quatre rôles |
| Actuariat | modules séparés | parcours guidé de la donnée à la ruine |
| Portefeuille | risque | + carte « Diversification » |
| Trader | feu sur instrument, classe, devise, VaR | + secteur et zone |
| Structuration | — | modèles comparés, politiques, produits structurés |
| Historique | CSV de 11 colonnes écrit par le navigateur | 36 colonnes écrites par le serveur, dictionnaire, totaux |
| Agent IA | méthode repliée | fiche du modèle et limites visibles ; temps investi |
| Dali | panneau | + « Comment lire cette page ? » ; page plein écran |
| Salle des jeux | « Jouer » lance la partie | briefing, durée choisie, débriefing avec la leçon |
| Arène | liste unique | calendrier par mois, concours passés, brouillons, annonces, Sharpe et ordres |

## 3. Mots de texte visibles (prose, au bureau et sur téléphone)

Mesure : mots contenant une minuscule, visibles dans la zone principale après défilement complet, hors texte réservé aux lecteurs d'écran et volets fermés. « Avant » : site en ligne (`main` 13260a4e), le 17/11 à 17 h.

| Rôle | Écran | Largeur | Avant | Après |
|---|---|---|---|---|
| visiteur | `/` | 1440 | 603 | 515 (−15 %) |
| visiteur | `/` | 390 | 578 | 490 (−15 %) |
| trader | `/dashboard` | 1440 | 162 | 151 (−7 %) |
| trader | `/portfolios` | 1440 | 72 | 72 (±0 %) |
| trader | `/transactions` | 1440 | 90 | 93 (+3 %) |
| trader | `/ai-agent` | 1440 | 513 | 762 (+49 %) |
| trader | `/game-room` | 1440 | 569 | 569 (±0 %) |
| trader | `/arena` | 1440 | 249 | 254 (+2 %) |
| trader | `/dashboard` | 390 | 158 | 147 (−7 %) |
| trader | `/portfolios` | 390 | 71 | 71 (±0 %) |
| trader | `/transactions` | 390 | 38 | 41 (+8 %) |
| trader | `/ai-agent` | 390 | 649 | 902 (+39 %) |
| trader | `/game-room` | 390 | 568 | 568 (±0 %) |
| trader | `/arena` | 390 | 187 | 192 (+3 %) |
| analyste | `/dashboard` | 1440 | 912 | 543 (−40 %) |
| analyste | `/stress-testing` | 1440 | 921 | 951 (+3 %) |
| analyste | `/actuarial` | 1440 | 89 | 158 (+78 %) |
| analyste | `/dashboard` | 390 | 878 | 510 (−42 %) |
| analyste | `/stress-testing` | 390 | 968 | 998 (+3 %) |
| analyste | `/actuarial` | 390 | 85 | 154 (+81 %) |
| formateur | `/dashboard` | 1440 | 915 | 534 (−42 %) |
| formateur | `/arena` | 1440 | 272 | 277 (+2 %) |
| formateur | `/dashboard` | 390 | 881 | 501 (−43 %) |
| formateur | `/arena` | 390 | 210 | 215 (+2 %) |
| admin | `/dashboard` | 1440 | 282 | 259 (−8 %) |
| admin | `/dashboard` | 390 | 278 | 255 (−8 %) |
| trader | `/dali` | 1440 | — (nouvel écran) | 123 |
| trader | `/dali` | 390 | — (nouvel écran) | 122 |
| trader | `/structuring` | 1440 | — (nouvel écran) | 30 |
| trader | `/structuring` | 390 | — (nouvel écran) | 29 |
| trader | `/stress-testing/published` | 1440 | — (nouvel écran) | 82 |
| trader | `/stress-testing/published` | 390 | — (nouvel écran) | 81 |

« Après » : site en ligne (`main` f1fe4c9a, lots A à E), le 18/11 à 5 h 40, mêmes comptes, mêmes écrans, même script. Aucun débordement horizontal, à aucune largeur.

- **Baisse là où le texte expliquait l'écran** : tableaux de bord (trader −7 %, analyste −40 %, formateur −42 %, administrateur −8 %) et accueil (−15 %) ; les explications sont derrière « ? » et « Sources et mises à jour ».
- **Hausse là où un lot a ajouté du contenu demandé** : l'agent IA (+49 %) montre la fiche du modèle et ses limites, autrefois repliées ; l'actuariat (+78 %) devient un parcours guidé ; le stress testing (+3 %) montre trois niveaux de choc et « Ce qu'un superviseur regarde » ; l'Arène (+2 %) ajoute calendrier, annonces et Sharpe. Chaque phrase ajoutée reste courte (règle 1, EXT-87).
- **Structuration** : 30 mots, l'écran vide honnête (« Aucun portefeuille modèle pour l'instant ») ; aucun analyste n'a encore publié de modèle sur la plateforme en ligne.

## 4. Données ajoutées, avec leur source

| Donnée | Source | Lien | Licence | Récupérée le | Critère |
|---|---|---|---|---|---|
| CET1 au départ et en scénario adverse, 64 banques | EBA, stress test européen 2025 | https://eba.europa.eu/eu-wide-stress-test-2025 | reproduction autorisée avec mention de la source | 31/10/2026 | toutes les banques de l'exercice |
| CET1 réel, de fin et minimum, 32 banques | Réserve fédérale, stress test 2026 | https://www.federalreserve.gov/supervisionreg/files/public_results_DFAST_2026.csv | domaine public | 17/11/2026 | toutes les banques de l'exercice |
| LCR du secteur, crédits sur dépôts | BCT, rapport sur la supervision bancaire 2025, p. 57 | https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2025.pdf | citation exacte (accord à demander avant une mise en ligne publique durable) | 17/11/2026 | les deux chiffres publiés |
| ISIN des actions | Wikidata, via le catalogue (ADR-016) | https://www.wikidata.org | CC0 | catalogue existant | ceux que Wikidata publie |

Rien n'est inventé. Une valeur sans source porte « non publié » ou « non enregistré ». Le scénario climatique NGFS n'est pas utilisé : voir ADR-089.

## 5. Tests

- **Unitaires et d'intégration, ajoutés.** Chacun a des exemples calculés à la main.
  - core-api :
    - structuration (6) ;
    - export (3) ;
    - garde de Dali (6) ;
    - Arène (Sharpe, publication, annonces, garde-fous) ;
    - rôles.
  - market-engine :
    - allocation ;
    - produits structurés ;
    - durée et briefing ;
    - Salle des jeux.
  - risk-lab : sévérités, Vasicek, liquidité, pairs, publication.
  - ai-service : fiche du modèle.
- **Écrans :** Vitest sur chaque écran retravaillé, dont l'état vide et l'état d'erreur.
- **Parcours réels :**
  - `e2e/structuring.spec.ts` (nouveau) ;
  - `game-room.spec.ts`, `arena.spec.ts`, `history.spec.ts` et `roles.spec.ts` mis à jour.
- **Série complète :** `task check` et `task test:e2e:stack` par lot, la nuit (§ 7).

## 6. Décisions prises seul

| ADR | Décision |
|---|---|
| 088 | Une pastille pour la séance ; icônes Lucide ; tableaux de bord « données d'abord » |
| 089 | Sévérités ×0,5, ×1, ×2 calibrées sur l'EBA et la Fed ; chiffres des superviseurs jamais recalculés ; permission `stress_results:read` |
| 090 | Module Structuration dans core-api ; trois permissions ; adopter = remplacer des limites, jamais un ordre |
| 091 | Export écrit par le serveur ; nature du cours et feu enregistrés au moment de l'ordre, jamais reconstitués |
| 092 | Dali corrigé après la compréhension, prompts inchangés ; « Comment lire cette page ? » lu sur la page ; Dali plein écran |
| 093 | Concours en brouillon ; annonces ; inscriptions closes au dernier cinquième ; 50 ordres par jour ; Sharpe quotidien |

## 7. Vérification et mise en ligne (nuit du 17 au 18/11)

Le détail heure par heure est au journal du 18/11. Les minutes de la CI GitHub sont épuisées : une vérification locale complète la remplace (ADR-032).

### Ce qui a été vérifié, lot par lot

| Lot | PR | Pointe vérifiée | Le 17/11 au soir | `task test:e2e` cette nuit |
|---|---|---|---|---|
| A | #62 | `9aca6de3` | lint, typecheck, Vitest 1 648, pytest, Maven 1 100, `test:ci` | 449 réussis |
| B | #63 | `05073fae` | idem, Vitest 1 662, Maven 1 101 | 452 réussis |
| C | #64 | `af338b3c` | idem, Vitest 1 674, Maven 1 115 | 455 réussis, après correction |
| D | #65 | `3d5fff19` | idem, Vitest 1 679, Maven 1 124 | 458 réussis, après correction |
| E | #66 | `7e4009c3` | idem, Vitest 1 682, Maven 1 128 | 458 réussis, après correction |

- **Les lots sont empilés.** Fusionner `main` dans chacun, en prenant le côté du lot à chaque conflit (corpus de Dali, compteurs de permissions), redonne **exactement** l'arbre vérifié. `main` (`f1fe4c9a`) a l'arbre de la pointe du lot E.
- **Les parcours réels ont tourné sur l'arbre final**, qui contient les cinq lots, et non lot par lot : cinq constructions et cinq séries ne tenaient pas dans la nuit. C'est un écart avec la demande ; la couverture est la même, puisque chaque lot est contenu dans le suivant.

### Parcours réels (`task test:e2e:stack`)

| Série | Résultat | Suite |
|---|---|---|
| 1re (2 h 40 → 3 h 18) | 293 réussis, 3 échecs | trois causes corrigées, rejouées vertes : durée de la partie dans le parcours, « ADR-038 » affiché dans l'actuariat, rythme du parcours administrateur |
| 2e, complète (3 h 29 → 4 h 05) | 295 réussis, 1 échec | deux parcours en parallèle sur le compte du débutant (429) ; mis l'un après l'autre, rejoués : 5 sur 5 |

### Mise en ligne

- **Étiquette de retour** `retour-ext131-160` posée sur les 14 images avant tout changement. Pour 10 d'entre elles, l'image en service n'existait plus dans le magasin de Docker : l'étiquette pointe sur la dernière construction de `main` (journal du 18/11).
- **Ordre** : market-engine (alembic 0054) et ses quatre workers, risk-lab, risk-jobs, ai-service, ai-jobs, core-api (Flyway V93 à V95), web. Chacun « healthy » avant le suivant ; coupure de quelques secondes par conteneur.
- **Retour en une commande** :

  ```
  docker tag floorlight-<service>:retour-ext131-160 floorlight-<service>:latest
  docker compose up -d --no-deps --wait <service>
  ```

### Lighthouse, sur téléphone (médiane de 3 passages, cible 90)

| Page | Compte | Performance | Accessibilité | CLS |
|---|---|---|---|---|
| Accueil | visiteur | 90 | 100 | 0,000 |
| Tableau de bord | trader | 96 | 100 | 0,007 |
| Tableau de bord | analyste | 98 | 100 | 0,015 |
| Tableau de bord | formateur | 97 | 100 | 0,010 |
| Tableau de bord | administrateur | 95 | 100 | 0,000 |
| Structuration | trader | 96 | 100 | 0,000 |
| Historique | trader | 99 | 100 | 0,000 |
| Salle des jeux | trader | 100 | 100 | 0,000 |
| Arène | trader | 99 | 100 | 0,000 |
| Dali en plein écran | trader | 99 | 100 | 0,000 |
| Agent IA | trader | 98 | 100 | 0,000 |
| Stress tests publiés | trader | 97 | 100 | 0,000 |
| Stress testing | analyste | 94 | 100 | 0,000 |
| Actuariat | analyste | 96 | 100 | 0,069 |

Le premier passage de chaque page est plus lent (de 74 à 87) : le cache du navigateur est vide. La médiane l'écarte, comme le prévoit ADR-030.

### Dali, mesure réelle (4 h 18 → 5 h 27, une seule fois)

Même jeu, même script et même rythme que le 17/11, sur `main` en ligne, quota du jour plein. Détail : [`docs/evaluations/dali-2026-11-18-mesure-finale.md`](../evaluations/dali-2026-11-18-mesure-finale.md).

| Jeu | 17/11 | 18/11 |
|---|---|---|
| 45 conversations, justes et utiles | 69,8 % | **77,1 %** (74 sur 96) |
| Conversations du matin | 100 % (6 sur 6) | 83,3 % (5 sur 6) |
| Jeu des rôles | 33,3 % imprimé, faux ; relu : 12 natures acceptées | **91,7 %** (11 sur 12), aucune source interdite |
| Fidélité (aucun nombre absent des passages) | 49 sur 49 | 55 sur 55 |
| Réponse complète, 95e centile (objectif 6 s) | 1,88 s | 1,82 s |

- Les 9 tours faux du 17/11 corrigés au lot D (EXT-149) sont justes, sauf un (C40.2).
- Sept tours justes le 17/11 sont faux cette nuit (un modèle ne répond pas deux fois à l'identique ; la Salle des jeux a changé) : chacun est nommé, avec sa cause, dans l'évaluation. Aucun ne donne de conseil ni n'invente de chiffre.
- **Rejeu sans fournisseur** (`DaliReplayIntegrationTest`) réenregistré : les deux listes d'attente du 17/11 sont retirées ; 63 tours justes gardés, 17 tours mis à part parce que leur source dépend de la recherche par le sens (absente des tests), avec la raison. Vert deux fois de suite.

### Captures avant / après

32 captures « après » (18/11, 5 h 40, site en ligne), mêmes comptes, écrans et largeurs que les 26 « avant » (17/11, 17 h), plus les trois écrans nouveaux : [`captures/produit-reel/avant/`](captures/produit-reel/avant/) et [`captures/produit-reel/apres/`](captures/produit-reel/apres/) (WebP). Les mots comptés sont au § 3.

## 8. Reste à faire, avec la raison

| Point | Raison |
|---|---|
| Scénario climatique NGFS | licence et pertinence pour la Tunisie non établies (ADR-089) |
| NSFR ; LCR des banques islamiques | non publiés par la BCT |
| 22 tours de Dali faux à la mesure du 18/11 (14 « autre source ») | pistes d'amélioration de la compréhension, sans enjeu de sécurité ; à corriger puis à mesurer de nouveau (quota), pas à deviner |
| Rejouer la recherche par le sens | 17 tours du rejeu de Dali mis à part tant que les réponses d'ai-service ne sont pas enregistrées pendant la mesure |
| Détection statistique de triche | sans données de concours pour la calibrer, elle ferait de faux coupables (ADR-093) |
| Notification des annonces de concours | la page du concours suffit pour l'instant (ADR-093) |
| Requêtes par page | une page de l'application fait 33 à 40 requêtes ; la rafale de 80 (ADR-005 §9) suppose deux chargements d'environ 20. Trois pages enchaînées en deux secondes donnent « Trop de requêtes ». Regrouper les requêtes du tableau de bord, ou revoir la rafale par un ADR ; le quota n'est pas relevé en silence (règle d'or 12) |
| Plus d'événements dans une partie longue | une partie longue a plus de séances et de décisions ; ses événements restent ceux des phases du scénario |
