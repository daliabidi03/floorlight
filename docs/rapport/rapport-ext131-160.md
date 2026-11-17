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
| visiteur | `/` | 1440 | 603 | *après le déploiement* |
| visiteur | `/` | 390 | 578 | *après le déploiement* |
| trader | `/dashboard` | 1440 | 162 | *après le déploiement* |
| trader | `/portfolios` | 1440 | 72 | *après le déploiement* |
| trader | `/transactions` | 1440 | 90 | *après le déploiement* |
| trader | `/ai-agent` | 1440 | 513 | *après le déploiement* |
| trader | `/game-room` | 1440 | 569 | *après le déploiement* |
| trader | `/arena` | 1440 | 249 | *après le déploiement* |
| trader | `/dashboard` | 390 | 158 | *après le déploiement* |
| trader | `/portfolios` | 390 | 71 | *après le déploiement* |
| trader | `/transactions` | 390 | 38 | *après le déploiement* |
| trader | `/ai-agent` | 390 | 649 | *après le déploiement* |
| trader | `/game-room` | 390 | 568 | *après le déploiement* |
| trader | `/arena` | 390 | 187 | *après le déploiement* |
| analyste | `/dashboard` | 1440 | 912 | *après le déploiement* |
| analyste | `/stress-testing` | 1440 | 921 | *après le déploiement* |
| analyste | `/actuarial` | 1440 | 89 | *après le déploiement* |
| analyste | `/dashboard` | 390 | 878 | *après le déploiement* |
| analyste | `/stress-testing` | 390 | 968 | *après le déploiement* |
| analyste | `/actuarial` | 390 | 85 | *après le déploiement* |
| formateur | `/dashboard` | 1440 | 915 | *après le déploiement* |
| formateur | `/arena` | 1440 | 272 | *après le déploiement* |
| formateur | `/dashboard` | 390 | 881 | *après le déploiement* |
| formateur | `/arena` | 390 | 210 | *après le déploiement* |
| admin | `/dashboard` | 1440 | 282 | *après le déploiement* |
| admin | `/dashboard` | 390 | 278 | *après le déploiement* |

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

*Rempli après la série de nuit : sortie résumée de `task check` et de `task test:e2e:stack` par lot, commits fusionnés, étiquettes de retour, santé de chaque conteneur, Lighthouse, mesure réelle de Dali.*

## 8. Reste à faire, avec la raison

| Point | Raison |
|---|---|
| Scénario climatique NGFS | licence et pertinence pour la Tunisie non établies (ADR-089) |
| NSFR ; LCR des banques islamiques | non publiés par la BCT |
| 14 tours de Dali « autre source » | à juger par la mesure réelle, sans toucher aux prompts avant (ADR-092) |
| Détection statistique de triche | sans données de concours pour la calibrer, elle ferait de faux coupables (ADR-093) |
| Notification des annonces de concours | la page du concours suffit pour l'instant (ADR-093) |
| Plus d'événements dans une partie longue | une partie longue a plus de séances et de décisions ; ses événements restent ceux des phases du scénario |
