# EXT-242 — Finir la stabilisation et rendre l'application lisible d'un coup d'œil

> Demande : [`docs/demandes/2026-11-26-ext242.md`](../demandes/2026-11-26-ext242.md) · Décisions : [ADR-109](../decisions/ADR-109-stabilisation-et-densite.md) · Registre : [`docs/audit/ext242/reste.md`](../audit/ext242/reste.md) · Mesures : [`mesure-avant.md`](../audit/ext242/mesure-avant.md), [`mesure-apres.md`](../audit/ext242/mesure-apres.md) · Démonstration : [`docs/soutenance/`](../soutenance/).
>
> Aucune fonctionnalité nouvelle. Partie A : ce qui restait faux ou incohérent est corrigé. Partie B : l'application connectée tient davantage dans un écran. Partie C : un jury qui ne voit que des captures a noté chaque page. Partie D : la preuve finale.

## Ce que je dois savoir

- **Ce qui est corrigé.** Les 31 points du registre sont corrigés (28) ou étaient déjà justes (3). Les plus visibles :
  - l'historique réel prolongé chaque jour ;
  - la source et la dernière séance sous chaque graphique ;
  - un seul nom par rôle ;
  - des statistiques sans faux clients ;
  - les jours clos rangés même après une nuit où le Mac dormait ;
  - le journal d'audit lisible sur téléphone.
- **Ce qui tient dans un écran.** À 1 366 × 768, l'objet principal de la page commence avant 360 px sur 10 pages sur 31 (4 avant). Il est dans le premier écran sur 27 (21 avant). L'habillage passe de 132 à 96 px, l'en-tête de page de 128 à 80 px, et on voit 52 lignes de tableau au premier écran au lieu de 21 (§ 2).
- **Le jury** (relecteur qui ne voit que les captures) : 4 pages à 8 ou plus sur les quatre critères, contre 1 à la première notation. Ce sont les statistiques, la supervision, les résultats et les annonces. Les autres sont entre 6 et 8 (§ 3).
- **La preuve.** Sur `main` : série réelle 315/315 d'une traite, garde 0, Lighthouse 94 à 99 sur les 17 pages, Dali au-dessus de tous ses seuils. Après la PR #118 : audit du site 4/4, et `task demo:check` dit « prêt » (§ 4).
- **Ce qu'il ne faut pas montrer**, et ce qui reste ouvert : liste de contrôle, « Ce qu'il ne faut pas montrer », et § 6.
- **À faire avant la soutenance**, vous seul :
  - changer le mot de passe de Redis dans `.env` ;
  - redémarrer le Mac la veille, pour libérer l'échange et retrouver 10 Go ;
  - vider les sessions des comptes de démonstration ;
  - garder le Mac sur secteur, couvercle ouvert ;
  - ne lancer aucun émulateur ;
  - ouvrir le tunnel de VS Code (Ports, 5443, public) ;
  - lancer `task demo:check`, qui doit dire « prêt ».

## 1. Partie A — Le registre corrigé

Le registre [`reste.md`](../audit/ext242/reste.md) compte 31 points, chacun vérifié d'abord sur `main` (dans la base, le code ou à l'écran) :

| Statut | Points |
|---|---|
| Corrigé, avec son commit et son test | R-01 à R-25 et R-29 à R-31 (28 points) |
| Conforme (déjà juste avant la mission) | R-26, R-27, R-28 |
| Ouvert | aucun |

Les corrections qui changent le plus la démonstration :
- **Les données** (PR #111) :
  - l'historique réel est prolongé chaque jour ; un retard se voit dans la supervision et dans `task demo:check` (R-01) ;
  - sous un graphique, la source de l'instrument et sa dernière séance (R-02, V-46) ;
  - un indice se compte en points (R-03, V-34) ;
  - un client actif a une seule définition, démonstration et essais exclus par défaut (R-04) ;
  - les séries ne laissent plus de stress tests ni de sessions (R-05, R-08) ;
  - un concours d'un mois avec des inscrits (R-09).
- **Les textes** (PR #112) :
  - un seul nom par rôle : Apprenant, Analyste, Formateur, Administrateur (R-12, V-42) ;
  - le titre reprend le mot du menu (R-13) ;
  - la vraie version de chaque service ; le SQL replié dans la supervision (R-22) ;
  - la provenance exacte d'un prix calculé (R-25, V-39).
- **Les statistiques** (PR #117, trouvé par le jury) : 79 comptes du parcours de sécurité d'avant V100 passaient pour des clients réels (« 34 actifs sur 7 jours » pour « 0 ordre »). V104 les marque, après une répétition annulée sur la base en ligne et un `pg_dump` (R-29, ADR-109 D20).
- **Le rangement des jours clos** (PR #117, trouvé par la preuve) : la nuit où le Mac dormait, le rendez-vous de 00:10 UTC n'a pas eu lieu, et les jours clos sont restés en retard d'un jour. Une vérification toutes les cinq minutes les range dès qu'un jour manque (R-30, ADR-109 D22).
- **Le journal d'audit sur téléphone** (PR #118, trouvé par l'audit du site de la preuve finale) : la page défilait de côté de 103 px à 390 px. Un texte pour lecteurs d'écran du bouton « Copier » sortait de la zone qui défile du tableau (R-31).

Le nettoyage ponctuel de la base (après un `pg_dump`, relu par le sous-agent n° 2) a retiré 148 stress tests laissés par les parcours, fermé 2 509 sessions et remis le seuil d'alerte à sa valeur (ADR-109 D5). Le 27/11, deux lignes laissées par un parcours de l'actuariat pendant la panne de disque du 26/11 (« Sinistres 1795716078637 », « Tarif 1795716016267 », vues par le jury dans « Résultats ») ont été retirées une à une, après un `pg_dump` du schéma `risklab`.

## 2. Partie B — La densité, avant et après en chiffres

### 2.1 Ce qui a changé partout (PR #113)

- **Une échelle de densité**, définie une seule fois dans `terminal.css` et réservée à l'application (la partie publique est inchangée au pixel près) :
  - texte 14 px, titres 24 / 18 / 15 px ;
  - boutons 32 px, champs 36 px, marges des cartes 16 px (ADR-109 D16).
- **L'habillage** (bandeau, barre du haut, bande des cours) passe de 132 à 96 px.
- **Un seul en-tête** de 80 px pour toutes les pages (`AppPageHeader`) : rubrique, titre, pastilles, actions et Dali sur une ligne, objectif en dessous (D17).
- **Le texte long** passe derrière ⓘ au-delà de 12 mots (`BriefText`). Une provenance ou un avertissement reste toujours écrit.

### 2.2 Les médianes

Mesure sur 31 pages, chacune avec le rôle qui la voit (`e2e/density.spec.ts`), avant la mission et sur `main` après la fusion de la PR #117, le 28/11/2026 (détail : [`mesure-apres.md`](../audit/ext242/mesure-apres.md)).

| À 1 366 × 768 | Avant (`224b1140`) | Après (`main` `06fcc959`) |
|---|---|---|
| Habillage | 132 px | 96 px |
| En-tête de page | 128 px | 80 px |
| Haut de l'objet principal | 554 px | 426 px |
| Objet principal avant 360 px | 4 pages | 10 pages |
| Objet principal dans le premier écran | 21 pages | 27 pages |
| Lignes de tableau visibles au premier écran (total) | 21 | 52 |

| À 1 280 × 720 (le projecteur) | Avant | Après |
|---|---|---|
| Haut de l'objet principal | 587 px | 428 px |
| Objet principal dans le premier écran | 20 pages | 25 pages |
| Lignes de tableau visibles (total) | 14 | 34 |

### 2.3 Les pages qui ont le plus changé (1 366 × 768)

| Page | Haut de l'objet principal | Lignes visibles | Hauteur |
|---|---|---|---|
| Marchés `/markets` | 854 → 558 px | 0 → 3 (lignes de 68 → 36 px) | 3,1 → 2,7 écrans |
| Mes analyses | 797 → 462 px | 0 → 3 | 2 → 1,5 |
| Fiche AAPL (graphique) | 834 → 557 px | — | 3,9 → 3,2 |
| Utilisateurs et rôles | 587 → 418 px | 3 → 7 | 1,6 → 1,3 |
| Statistiques d'usage | 945 → 645 px | 0 → 2 | 3,4 → 2,5 |
| Journal d'audit | 670 → 498 px | 0 → 4 | 1,7 → 3,9 (plus d'entrées sur la période) |
| Résultats | 484 → 367 px | 5 → 9 | 1,4 → 1,2 |
| Historique | 832 → 590 px | 0 → 1 (lignes de 110 → 41 px) | 2 → 1,6 |
| Trader | 393 → 305 px | lignes d'ordre de 56 → 36 px | 2,1 → 1,9 |

### 2.4 Ce qui tient maintenant dans un écran

À 1 366 × 768, l'objet principal commence avant 360 px sur 10 pages :
- tableau de bord, Trader, stratégies, structuration ;
- Académie, Salle des jeux, Arène ;
- stress testing ;
- scénarios de marché, annonces.

Dix-sept autres l'ont dans le premier écran (avant 768 px) :
- Marchés, fiche, historique, Agent IA, Mes analyses ;
- stress tests publiés, Actuariat (à 767 px, au bord) ;
- utilisateurs, journal d'audit, modèles IA, données de marché, contenus pédagogiques ;
- paramètres de simulation, supervision, statistiques, résultats, suivi des joueurs.

Les autres sont au § 6.

## 3. Partie C — Le jury

Le sous-agent n° 3 ne voit que les captures, à 1 280 × 720 et 1 366 × 768. Il note chaque page sur quatre critères : l'essentiel, les proportions, la hiérarchie et la cohérence. Le seuil est 8.

Les remarques qu'une demande passée contredit lui sont renvoyées avec leur raison (règle D0, ADR-109 D19 et D21). Exemples :
- l'image de chaque page (EXT-108) ;
- le fil d'Ariane des tests publiés ;
- les noms des rubriques ;
- l'ordre du tableau de bord de l'apprenant (ADR-087) ;
- le parcours guidé de l'Actuariat.

Trois notations, la dernière sur les captures de la PR #117. Chaque case donne les quatre notes dans l'ordre : essentiel · proportions · hiérarchie · cohérence. C'est la plus basse des deux tailles, presque toujours celle du 1 280 × 720. En gras : 8 ou plus sur les quatre critères.

| Page | 1re notation | 2e notation | 3e notation |
|---|---|---|---|
| Tableau de bord (apprenant) | 7 · 7 · 6 · 8 | 7 · 7 · 6 · 8 | 7 · 7 · 7 · 8 |
| Marchés | 8 · 7 · 8 · 8 | 8 · 7 · 8 · 8 | 8 · 7 · 8 · 8 |
| Fiche AAPL | 7 · 7 · 8 · 8 | 7 · 7 · 8 · 8 | 7 · 7 · 8 · 8 |
| Trader | 5 · 6 · 6 · 8 | 5 · 6 · 6 · 8 | 6 · 6 · 7 · 8 |
| Portefeuilles | 7 · 6 · 7 · 6 | 7 · 6 · 7 · 6 | 7 · 6 · 7 · 6 |
| Historique | 5 · 7 · 7 · 7 | 5 · 7 · 7 · 7 | 6 · 8 · 7 · 7 |
| Stratégies | 7 · 7 · 7 · 8 | 7 · 7 · 7 · 8 | 7 · 7 · 7 · 8 |
| Agent IA | 7 · 7 · 7 · 7 | 7 · 7 · 7 · 7 | 7 · 7 · 7 · 7 |
| Mes analyses | 7 · 6 · 7 · 7 | 7 · 6 · 7 · 7 | 7 · 6 · 7 · 7 |
| Structuration | 9 · 8 · 8 · 7 | 9 · 8 · 8 · 7 | 9 · 8 · 8 · 7 |
| Académie | 8 · 6 · 8 · 7 | 8 · 6 · 8 · 7 | 8 · 6 · 8 · 7 |
| Salle des jeux | 8 · 7 · 8 · 8 | 8 · 7 · 8 · 8 | 8 · 7 · 8 · 8 |
| Arène | 6 · 7 · 6 · 8 | 6 · 7 · 6 · 8 | 7 · 7 · 7 · 8 |
| Stress testing | 5 · 5 · 6 · 6 | 6 · 6 · 6 · 6 | 6 · 6 · 7 · 6 |
| Stress tests publiés | 7 · 6 · 8 · 6 | 7 · 6 · 8 · 7 | 7 · 6 · 8 · 7 |
| Actuariat | 5 · 6 · 6 · 6 | 5 · 6 · 6 · 6 | 7 · 7 · 7 · 6 |
| Suivi des apprenants | 6 · 6 · 7 · 8 | 7 · 6 · 7 · 8 | 8 · 7 · 8 · 8 |
| Utilisateurs et rôles | 7 · 7 · 7 · 7 | 7 · 7 · 7 · 7 | 7 · 7 · 7 · 7 |
| **Statistiques d'usage** | 6 · 5 · 7 · 7 | 6 · 5 · 7 · 7 | **8 · 8 · 8 · 8** |
| **Supervision** | **8 · 8 · 8 · 8** | **8 · 8 · 8 · 8** | **8 · 8 · 8 · 8** |
| Journal d'audit | 7 · 7 · 8 · 8 | 7 · 7 · 8 · 8 | 7 · 8 · 8 · 8 |
| Modèles IA | 6 · 6 · 6 · 7 | 6 · 6 · 6 · 7 | 8 · 7 · 8 · 7 |
| Données IA | 7 · 7 · 7 · 7 | 7 · 7 · 7 · 7 | 7 · 7 · 7 · 7 |
| Données de marché | 7 · 7 · 7 · 8 | 7 · 7 · 7 · 8 | 7 · 7 · 7 · 8 |
| Paramètres de simulation | 8 · 7 · 8 · 7 | 8 · 7 · 8 · 7 | 8 · 7 · 8 · 7 |
| Scénarios de marché | 8 · 7 · 8 · 7 | 8 · 7 · 8 · 7 | 8 · 7 · 8 · 7 |
| **Résultats** | 8 · 8 · 7 · 8 | 8 · 8 · 7 · 8 | **8 · 8 · 8 · 8** |
| Suivi des joueurs | 8 · 7 · 7 · 8 | 8 · 7 · 7 · 8 | 8 · 7 · 7 · 8 |
| **Annonces** | 8 · 6 · 8 · 6 | **9 · 8 · 8 · 8** | **9 · 8 · 8 · 8** |
| Contenus pédagogiques | 8 · 7 · 7 · 7 | 8 · 7 · 7 · 7 | 8 · 6 · 7 · 7 (colonne Leçon écrasée à 1 280 : corrigé après, version sous la date) |
| Aperçu par rôle | 8 · 6 · 7 · 6 | 8 · 6 · 7 · 6 | 8 · 6 · 7 · 6 |

| | 1re | 2e | 3e |
|---|---|---|---|
| Pages à 8 ou plus sur les quatre critères | 1 | 2 | 4 |
| Pages qui progressent depuis la notation précédente | — | 6 | 8 |

Ce que le jury a fait corriger :
- **1re notation (PR #116)** : le titre de la case Banque coupé en plein mot, « Ctrl K » collé à « Rechercher », les Annonces trop étroites, « Trader (démo) (vous) », la date du journal d'audit sur deux lignes, « hors démos et essais » dans le suivi des apprenants.
- **2e notation (PR #117)** :
  - la contradiction des statistiques (79 faux clients réels, ADR-109 D20) ;
  - les chiffres de l'historique en une bande ;
  - la version active des modèles en tête ;
  - la version d'une leçon ;
  - le mot « apprenant ».
- **3e notation** : la colonne Version écrasait le titre des leçons à 1 280 px. La version est passée sous la date, comme le jury le proposait (PR #117, avant fusion).

Ce qu'il dit encore, et qui reste au § 6 : à 1 280 × 720, l'essentiel de cinq écrans de l'apprenant et de l'analyste touche le bas de l'écran (tableau de bord, fiche, Trader, stress testing, historique) ; des troncatures dans les filtres et en bout de tableau ; des détails d'en-tête (pas de ⓘ sur trois pages, la recherche du haut qui change de forme selon la largeur).

## 4. Partie D — La preuve finale

Sur `main` `06fcc959` (PR #117 fusionnée), le 28/11/2026 de 15 h 33 à 17 h 03. Mac sur secteur, éveillé depuis dix minutes, charge sous 4 avant chaque étape, une opération lourde à la fois. Sorties brutes au journal.

| Vérification | Résultat |
|---|---|
| Série réelle complète, d'une traite (`task test:e2e:stack`) | **315/315** au premier passage, sans rejeu (41,6 min) |
| Garde de provenance | 0 exécution à un prix d'un autre mode |
| Densité aux quatre tailles (`density.spec.ts`) | verte ; une seule page bouge depuis la mesure du 27/11 : les statistiques (691 → 645 px) ; [`mesure-apres.md`](../audit/ext242/mesure-apres.md) mis à jour |
| Lighthouse téléphone, médiane de 3, 17 pages | performance 94 à 99, accessibilité 100 partout, CLS 0 à 0,083 (tableau ci-dessous) |
| Lighthouse de l'accueil | 90 · 100 · CLS 0 |
| `public-pixels.spec.ts` | 2/2 |
| `task audit:site` | 3/4 : `/admin/audit-log` trop large de 103 px à 390 px. **Corrigé** par la PR #118 (R-31), puis audit relancé : **4/4** sur `151d2d77`, en 12,5 min ; budget des requêtes 8/8, garde de provenance 0 |
| Évaluation de Dali | 6/6, marges ci-dessous |
| `task demo:check` | « pas prêt » pour le seul disque (8,3 Go, échange du Mac 13 Go) ; relancé après la PR #118, une fois 10 Go libres (49 min d'attente, l'échange du Mac redescendu à 11 Go) : **« prêt »**, à surveiller : les sessions des comptes de démonstration |

**Lighthouse, page par page** (performance · CLS ; accessibilité 100 sur toutes) :

| Apprenant | | Apprenant | | Analyste et administrateur | |
|---|---|---|---|---|---|
| Tableau de bord | 94 · 0,035 | Mes analyses | 98 · 0,005 | Stress testing | 99 · 0,020 |
| Marchés | 94 · 0 | Structuration | 99 · 0 | Actuariat | 95 · 0,083 |
| Trader | 98 · 0,006 | Académie | 97 · 0,001 | Utilisateurs | 99 · 0 |
| Portefeuilles | 96 · 0,008 | Salle des jeux | 97 · 0 | Journal d'audit | 99 · 0,013 |
| Historique | 99 · 0 | Arène | 98 · 0,008 | Statistiques | 97 · 0 |
| Stratégies | 97 · 0,008 | Agent IA | 94 · 0 | Accueil (public) | 90 · 0 |

**Dali**, réussite complète (nature, source, langue) et marge au-dessus du seuil :

| Jeu | Questions | Réussite | Seuil | Marge |
|---|---|---|---|---|
| principal | 101 | 100 % | 97 % | 3 questions |
| contrôle | 30 | 100 % | 93 % | 2 |
| inédit | 15 | 100 % | 93 % | 1 |
| inédit n° 2 | 30 | 86,7 % | 80 % | 2 |
| inédit n° 3 | 20 | 90 % | 75 % | 3 |
| rôles | 12 | 100 % | 100 % | aucune, par construction (aucun écran fermé n'est cité) |

**`task demo:check`**, le reste : 20 services démarrés et en bonne santé, HTTPS, gateway, les cinq connexions de démonstration, mode Réel différé, horaires appliqués, historique à jour (998 instruments, séance du 27/11), concours de décembre en cours (5 inscrits, jusqu'au 27/12/2026 à 18:00 UTC), données de chaque compte, vidéo et présentation de secours. Avertissement : les listes de sessions sont longues (95 pour le trader) ; à vider la veille (liste de contrôle, point 8).

## 5. Tests modifiés (aucun supprimé, affaibli ni sauté)

| PR | Test | Raison |
|---|---|---|
| #111 | `test_real_delayed_integration.py` | la source citée est celle de l'instrument (Yahoo Finance, page KO, dernière séance), plus celle du mode entier (V-46) |
| #111 | `test_history_extension_integration.py` | le module retire les courbes qu'il ajoute ; sinon le test d'import lisait des courbes de 2023 |
| #112 | attentes de rôle, titres, délai de Yahoo, monogramme, prix de départ, accords | les textes ont changé (R-12 à R-23), chaque commit les liste |
| #113 | `field-size` | `text-input` reste à 16 px partout ; dans l'application, `text-base` vaut 14 px |
| #114 | `MarketsLive`, `RealDelayedMode`, `realtime.spec` | le cours d'une fiche se lit dans son en-tête, seul cours du premier écran |
| #114 | `MarketsPage`, `markets.spec` | colonne « Source », lignes de 36 px ; au plus 45 lignes dessinées sur 100 (liste virtuelle) |
| #114 | `TradePage`, `trading.spec` | l'explication du statut s'ouvre dans sa bulle |
| #115 | `StressTestingPage` | la couleur de l'action principale se lit sur le bouton, la case teintée n'existe plus |
| #116 | classements (`GameRoomLeaderboardSection`, `CompetitionPage`, trois parcours) | « , vous » au lieu de « (vous) » |
| #116 | `LearnersPage` | « hors démos et essais » est écrit |
| #117 | `SecurityJourneyAccountsIntegrationTest` (nouveau, corrigé avant fusion) | la base de test est partagée : le test vérifie ses propres comptes, pas le total marqué |
| #117 | `DailyStatisticsRefreshTest` | le rangement prend l'horloge, et deux cas sont ajoutés : une nuit manquée est rattrapée ; rien n'est fait quand la limite est le jour courant (D22) |
| #117 | `statistics-text.test.ts`, `StatisticsPage.test.tsx` | une période vide n'a plus d'« À retenir », qui répétait la ligne vide ; chaque message est vérifié une seule fois |
| #117 | `statistics.spec.ts` | le graphique ou sa ligne vide ; la population de démonstration pour le tableau des clients (la base n'a aucun client réel, D20) ; commentaire du rangement (D22) |
| #117 | `MarketsLive`, `RealDelayedMode` | le cours d'une fiche se lit dans son en-tête (`findHeaderQuote`) : le bandeau des cotations montre aussi l'instrument, et sous charge une recherche sur tout l'écran trouvait trois cours (4 échecs sur 12 exécutions parallèles avant, 16 sur 16 après) ; les attentes ne changent pas |

## 6. Ce qui reste ouvert, et pourquoi

| Point | Pourquoi il reste | Que faire le jour J |
|---|---|---|
| La règle de flottaison n'est pas tenue partout : à 1 366 × 768, l'objet principal commence avant 360 px sur 10 pages sur 31, et dans le premier écran sur 27 | les pages restantes portent d'abord un contenu demandé (D0) : la carte « Performance » en haut du portefeuille (ADR-012), le parcours guidé de l'Actuariat (demande du 17/11) ; les déplacer serait une décision à prendre avec vous | montrer ces pages en faisant défiler, ou à 1 440 px |
| Plus de deux écrans sur 14 pages à 1 366 × 768 (Modèles IA 15,9 ; Agent IA 5,7 ; Salle des jeux 4,4 ; portefeuilles 4,4…) | ces pages listent tout ce qu'elles ont (versions, décisions expliquées, niveaux) ; les couper retirerait de l'information, ce que la mission interdit | rien |
| À 1 280 × 720, l'essentiel touche le bas de l'écran sur le tableau de bord, la fiche, le Trader, le stress testing et l'historique (jury) | le projecteur est la plus petite taille mesurée ; le gain restant demanderait de replier des cartes demandées | projeter à 1 366 × 768 ou plus si possible ; sinon faire défiler d'un cran |
| Remarques du jury qui seraient des fonctionnalités nouvelles : contenu à droite du Trader sans instrument, rang et score en tête de l'Arène | hors de la mission (aucune fonctionnalité nouvelle) | rien |
| Lighthouse de « Modèles IA » à 73 (LCP 6,5 s) | déjà à 73 sur `main` avant la PR #117 (mesuré le 27/11) ; la page lit le catalogue de 372 Ko ; elle n'est pas dans les 17 pages de la demande | rien |
| Un worker de calculs longs s'arrête quand la base est indisponible, au lieu de réessayer | vu pendant la panne de disque du 26/11 ; le corriger touche `libs/jobs`, hors de la mission | si un calcul reste « en attente », `docker compose restart risk-jobs` (ou `ai-jobs`) |
| Le mot de passe de Redis a été affiché dans une sortie le 26/11 | à changer par vous : il est dans `.env` | liste de contrôle, point 9 |
| L'état vide de `/strategies` cité par la demande | son texte ne se retrouve pas dans le code ni à l'écran | rien |
| « dd/mm/yyyy » dans les champs de date des captures | c'est la langue du navigateur des captures ; un navigateur en français écrit « jj/mm/aaaa » | utiliser le navigateur du Mac, en français |
| `text-density-app.spec.ts` (tableau de bord de l'administrateur, interface seule) échoue de temps en temps : 137 mots pour 120 | vu le 27/11 sous charge et le 28/11 au calme (1 fois sur 466) ; seul, 540/540. Cause probable, non prouvée : la session simulée ne répond pas à trois lectures du tableau de bord, et si la mesure tombe après les nouvelles tentatives, elle compte leurs messages d'erreur. Le corriger touche les réponses simulées, hors de la mission | rien (aucun effet sur la plateforme réelle) ; relancer le fichier seul s'il échoue |
| CI en ligne suspendue faute de minutes (ADR-032) | vérification locale complète à chaque fusion, notée au journal | relancer la CI sur `main` dès le retour des minutes |

## 7. Questions probables du jury

1. **« Pourquoi ce chiffre de clients actifs est-il à zéro ? »** La base de démonstration n'a aucun client réel : les comptes de démonstration et d'essai sont exclus par défaut, et l'écran le dit. Le formateur les ajoute avec la pastille « Démos et essais ». Avant la correction, 79 comptes laissés par un test automatique passaient pour des clients (ADR-109 D20).
2. **« Comment avez-vous mesuré la densité ? »** Un parcours automatique ouvre 31 pages avec le rôle qui les voit, à quatre tailles d'écran. Il mesure l'habillage, l'en-tête, le haut de l'objet principal, les lignes visibles et la hauteur en écrans. Même mesure avant et après (§ 2).
3. **« Pourquoi pas tout dans un seul écran ? »** Certaines pages portent un élément demandé avant tout le reste : le parcours guidé de l'Actuariat, l'ordre du tableau de bord. La règle D0 l'emporte sur la densité (§ 6).
4. **« Avez-vous perdu de l'information en densifiant ? »** Non. Le texte long passe derrière ⓘ, mais une provenance ou un avertissement reste toujours écrit. La règle de densité du texte (ADR-108 D15) est vérifiée à chaque série.
5. **« Qui a noté vos écrans ? »** Un relecteur qui ne voit que les captures, sans le code ni la documentation. Il a noté chaque page, deux fois puis trois. Ses remarques ont été corrigées, sauf celles qu'une demande passée contredit ; celles-là lui ont été renvoyées avec leur raison (§ 3).
6. **« Comment savez-vous que rien n'a régressé ? »** Avant chaque fusion : lint, types, 1 985 tests unitaires, 465 parcours d'interface et une série réelle complète de 315 parcours sur la plateforme (pour la PR #118, une seule classe CSS : l'audit du site et le budget des requêtes, après la série complète de la veille). Puis la garde de provenance et Lighthouse (journal, ADR-032).
7. **« Pourquoi la base a-t-elle été modifiée directement ? »** Par une migration versionnée (V104), relue, avec un test d'intégration. Elle a d'abord été répétée sur la base en ligne dans une transaction annulée, après un `pg_dump`. Le journal d'audit, en ajout seul, n'a pas été touché.
8. **« Que se passe-t-il si le disque se remplit ? »** C'est arrivé le 26/11 pendant une construction d'image. Postgres s'est remis seul, sans perte. Depuis, l'espace libre dans Docker est vérifié avant chaque construction et surveillé pendant (journal).
