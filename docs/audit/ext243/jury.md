# EXT-243 — Notes du jury des captures

> Source : **ADR-110 C3** et journal de bord. Sous-agent n° 1 : il ne voit que les captures, à 1 366 × 768 et 1 280 × 720, avec la grille d'EXT-242 — **essentiel · proportions · hiérarchie · cohérence**. Seuil demandé : **8 sur chaque critère, sur chaque page**, en quatre itérations au plus.

## Ce qui est consigné

- Les 31 pages et les tableaux de bord de rôle ont été notés quatre fois.
- Résultat consigné dans ADR-110 C3 : **3 pages à 8 ou plus sur les quatre critères** (2 à la première notation) et **3 pages à un point du seuil**.
- La grille page par page et les captures finales ne sont pas archivées dans les artefacts de la reprise locale. Ce fichier reprend les faits consignés dans l'ADR ; il ne reconstitue aucune note.
- Le seuil « 8 sur chaque critère, sur chaque page » n'est donc pas démontré par les artefacts locaux. Une dernière itération et la grille complète restent à produire avant de déclarer EXT-243 close.

## Corrections communes retenues

- un seul bouton plein par écran (« Passer un ordre » de la barre du haut en contour) ;
- variations signées, fléchées et colorées partout ;
- barre latérale sans demi-ligne ;
- compteurs cohérents (places, largeur, services) ;
- bandeau commun de l'Intelligence Lab ;
- Horloge des places repliée quand aucune place n'est en séance.

## Remarques écartées par la règle D0

Une demande passée l'emporte sur une remarque du jury. Les remarques suivantes ont été renvoyées avec leur raison et acceptées par le jury :

- listes natives (design system) ;
- images d'archive des états vides et des niveaux (EXT-64) ;
- démos exclues par défaut (EXT-242) ;
- couleurs Acheter / Vendre (`docs/02-design-et-ux.md`) ;
- Aperçu par rôle hors du menu (EXT-127) ;
- Modèles IA ouvert sur « Entraîner » (ADR-110 A.2 n° 9) ;
- nombres des pastilles de Marchés (EXT-226).

## Relecture des captures du candidat du 18/12/2026

Relecture visuelle Codex sur la pile isolée. Les [captures à 1 366 × 768](captures/1366/) et [à 1 280 × 720](captures/1280/) couvrent 34 vues, dont les quatre tableaux de bord. Chaque note retient le constat le plus défavorable des deux tailles. L'ordre des critères est celui du jury initial. Une note de 8 signifie que le critère est satisfait sur les deux captures malgré des défauts mineurs. Une note de 7 signale un défaut visible qui gêne la lecture ou la tâche. Les remarques s'appliquent à l'état effectivement capturé.

| Vue | Essentiel | Proportions | Hiérarchie | Cohérence | Constat |
|---|---:|---:|---:|---:|---|
| Tableau de bord apprenant | 8 | 7 | 8 | 8 | Pouls et capital ressortent. Le bas du Radar, des étapes et des cartes d'intelligence se lit en descendant à 1 280. |
| Marchés | 8 | 7 | 8 | 8 | La barre de filtres tient sur deux lignes et repousse les lignes du catalogue à 1 280. |
| Fiche AAPL | 8 | 7 | 8 | 8 | Cours et source visibles. Le bas du graphique et l'action d'alerte passent sous la ligne de flottaison. |
| Trader | 7 | 7 | 8 | 8 | Au départ sans instrument, le ticket et le portefeuille sont visibles. La quantité et la validation restent en bas. |
| Portefeuilles | 9 | 7 | 8 | 8 | Valeur et positions lisibles ensemble. La courbe de performance et les dernières colonnes sont partiellement visibles. |
| Historique | 8 | 7 | 8 | 8 | Registre identifiable. La largeur des filtres et des colonnes gêne la lecture à 1 280. |
| Stratégies | 7 | 7 | 7 | 8 | L'état vide guide le lecteur. Les réglages et le lancement du backtest descendent sous la ligne de flottaison. |
| Agent IA | 8 | 7 | 8 | 8 | Le verdict et l'explication sont présents. Le graphique de comparaison est partiellement visible. |
| Mes analyses | 8 | 7 | 8 | 8 | Le résultat sélectionné remplit le panneau de détail. Plusieurs libellés de filtres sont tronqués. |
| Structuration | 8 | 8 | 8 | 8 | Tableau, fiche et début du graphique de répartition visibles ensemble. |
| Académie | 8 | 7 | 8 | 8 | La reprise de leçon ressort. À 1 280, le premier parcours descend sous la bande d'aide. |
| Salle des jeux | 9 | 7 | 8 | 8 | Le premier niveau et l'action principale ressortent. La carte du niveau laisse un large espace vide dans sa colonne. |
| Arène | 9 | 8 | 9 | 8 | Rang, score, concours en cours et accès à la compétition ressortent dès le premier écran. |
| Tableau de bord analyste | 8 | 7 | 8 | 8 | Les raccourcis métier sont visibles. Le Radar est étroit et l'espace des stress tests reste replié par défaut. |
| Stress testing | 9 | 7 | 9 | 8 | Le verdict et la courbe dominent. Les indicateurs détaillés continuent après la ligne de flottaison. |
| Stress tests publiés | 8 | 7 | 8 | 8 | L'état vide se lit entièrement. Le cadre prend une part importante de l'écran. Le verdict avec publication reste à relire. |
| Actuariat | 8 | 7 | 8 | 8 | Tableau et création de produit visibles. Les actions de la dernière colonne sont partiellement masquées à 1 280. |
| Tableau de bord formateur | 8 | 7 | 8 | 8 | Les raccourcis pédagogiques ressortent. L'espace de classe exige une ouverture pour voir les données métier. |
| Suivi des apprenants | 8 | 7 | 8 | 8 | L'état vide et son filtre se comprennent. Le résumé n'occupe que la moitié de la largeur et la classe réelle est vide dans cette vue. |
| Tableau de bord administrateur | 8 | 7 | 8 | 8 | Utilisateurs et Aperçu par rôle sont accessibles. Le détail de supervision est replié. |
| Utilisateurs et rôles | 9 | 8 | 8 | 8 | L'invitation, la recherche, les filtres et le tableau sont repérables au premier écran. |
| Statistiques | 8 | 7 | 8 | 8 | Population et chiffres clés sont clairs. Les graphiques d'état vide et les indicateurs occupent plusieurs rangées. |
| Supervision | 9 | 7 | 8 | 8 | Les quatre états de santé sont lisibles. Le tableau de latence commence sous les cartes à 1 280. |
| Journal d'audit | 9 | 8 | 9 | 8 | Action d'intégrité, recherche et journal se lisent ensemble. |
| Modèles IA | 8 | 8 | 8 | 8 | L'onglet Entraîner affiche directement le formulaire. Les autres familles restent accessibles dans la même barre. |
| Données IA | 8 | 7 | 8 | 8 | Les deux jeux et leurs états sont côte à côte. Les descriptions réservent beaucoup de hauteur à la première rangée. |
| Données de marché | 9 | 8 | 8 | 8 | Catalogue et filtres tiennent dans le premier écran. |
| Paramètres de simulation | 7 | 7 | 8 | 8 | Le mode actif et les trois choix se lisent. Le bouton Appliquer sort du premier écran à 1 280. |
| Scénarios de marché | 9 | 8 | 9 | 8 | Création, recherche, état et actions sont distincts et visibles. |
| Résultats des simulations | 9 | 9 | 8 | 8 | Recherche, filtres par module et plusieurs résultats restent visibles aux deux tailles. |
| Suivi des joueurs | 8 | 7 | 8 | 8 | Recherche et tableau visibles. La colonne d'activité à droite demande un défilement horizontal. |
| Annonces de la plateforme | 9 | 8 | 9 | 8 | Formulaire, action et historique vide sont visibles ensemble. |
| Contenus pédagogiques | 8 | 7 | 8 | 8 | Création et premiers résultats visibles. Les trois cartes de parcours laissent peu de hauteur au tableau à 1 280. |
| Aperçu par rôle | 8 | 7 | 7 | 8 | Menu, tableau de bord et droits sont identifiables. Les trois listes longues ont le même poids visuel. |

**Résultat.** Neuf vues sur 34 atteignent 8 sur les quatre critères. La grille rend compte des écarts de la version capturée. Le seuil global reste ouvert.

Sur la capture apprenant, le Pouls, le capital, le Radar et la prochaine étape se repèrent dès le premier regard. L'exploration apparaît dans les cartes d'intelligence. À 1 280 × 720, les premières cartes se voient, mais la rangée du bas reste partiellement sous la ligne de flottaison.

[Capture du Command Center à 1 920 × 1 080](../../rapport/captures/20-command-center-1920x1080.jpg).

## Relecture ciblée du 19/12

Les [34 vues à 1 280 × 720](captures-2026-12-19/1280/) et les [34 vues à 1 366 × 768](captures-2026-12-19/1366/) réutilisent les captures valides des vues préservées et les remplacent par les prises de l’image finale pour les routes modifiées. Le [Command Center à 1 920 × 1 080](captures-2026-12-19/command-center-1920x1080.jpg) reste disponible.

Les premières lignes de Marchés et les colonnes Valeur, P&L et Poids de Portefeuilles sont lisibles sur projecteur. La carte de performance des Portefeuilles continue sous la ligne de flottaison. En Supervision, les quatre états de santé et le début du tableau de latence sont visibles. En Statistiques, les chiffres clés et les ordres ressortent avant les graphiques complémentaires.

La fiche AAPL et l’Agent IA conservent leur graphique et la provenance, avec une partie de la courbe sous la ligne de flottaison à 1 280. L’Académie remonte le premier parcours sous la leçon à reprendre. Le verdict du stress test et le début de sa courbe sont côte à côte. Ces constats complètent la grille précédente. Le seuil de 8 sur les quatre critères pour chaque vue reste ouvert.

## Relecture des pages raccourcies

Codex a revu les captures à [1 280 × 720](captures-2026-12-19-densite/1280/) et à [1 366 × 768](captures-2026-12-19-densite/1366/). Les notes conservent le constat le plus défavorable des deux tailles. Le seuil de deux écrans mesure la hauteur totale. La grille tient aussi compte de la tâche que le lecteur peut accomplir au premier écran.

| Vue | Essentiel | Proportions | Hiérarchie | Cohérence | Constat |
|---|---:|---:|---:|---:|---|
| Fiche AAPL | 8 | 7 | 8 | 8 | Cours, provenance et action de trading visibles. À 1 280, la moitié basse du graphique et la validation de l’alerte restent sous la ligne de flottaison. |
| Agent IA | 8 | 7 | 8 | 8 | Le verdict et les références de comparaison restent visibles au-dessus du graphique. À 1 280, le début de la courbe est bas et la colonne de droite est presque vide sous les deux volets. |
| Académie | 8 | 7 | 8 | 8 | La reprise de leçon et la progression ressortent. À 1 280, le premier parcours reste sous la ligne de flottaison. La fiche de reprise laisse de la place dans sa colonne d’informations. |
| Stress testing | 9 | 7 | 9 | 8 | Le verdict, la banque, le seuil et la trajectoire de solvabilité ressortent. À 1 280, l’axe des années et les valeurs finales du graphique sont sous la ligne de flottaison. La configuration et les détails s’ouvrent après le verdict. |
| Supervision | 9 | 7 | 8 | 8 | Les quatre états et la latence globale sont visibles. À 1 280, les descriptions des services repoussent encore les premières lignes de mesures. |

## Relecture sur l’image du 20/12

Le dernier ajustement remonte les axes du stress test, affiche les onglets de l’Académie avant le comparatif, libère la largeur des descriptions de services et rapproche les chapitres de la Salle des jeux. Codex a revu les [captures à 1 280 × 720](captures-2026-12-20-densite/1280/) et les [captures à 1 366 × 768](captures-2026-12-20-densite/1366/). Les captures d’AAPL et de l’Agent IA proviennent de l’itération précédente, dont les deux vues conservent la composition.

| Vue | Essentiel | Proportions | Hiérarchie | Cohérence | Constat |
|---|---:|---:|---:|---:|---|
| Stress testing | 9 | 8 | 9 | 8 | Le verdict, le seuil et la courbe avec son axe des années sont lisibles ensemble à 1 280. La légende garde le lien entre les deux indicateurs et leur couleur. |
| Supervision | 9 | 8 | 8 | 8 | Les quatre états, la latence d’ensemble et au moins une ligne complète du tableau sont visibles à 1 280. Les descriptions occupent toute la largeur des cartes. |
| Académie | 8 | 7 | 8 | 8 | Le bouton de reprise et les onglets sont visibles à 1 280. Les premières leçons du parcours ne se lisent ensemble qu’à 1 366. |
| Salle des jeux | 9 | 7 | 8 | 8 | Le prochain niveau, son bouton et le classement sont repérables. Des espaces inutilisés restent dans la colonne des chapitres à 1 280. |

La relecture confirme 8 sur les quatre critères pour Stress testing et Supervision. La fiche AAPL, l’Agent IA, l’Académie et la Salle des jeux gardent un écart de proportions sur projecteur. Le seuil global du jury reste ouvert.

[Capture du Command Center de cette version à 1 920 × 1 080](captures-2026-12-20-densite/command-center-1920x1080.jpg)

## Proportions à 1 280 × 720 le 21/12

La relecture cible les quatre vues encore sous le seuil dans la dernière mise à jour, ainsi que deux vues administrateur. Les mesures utilisent le bas de l’élément dans l’écran avant défilement. Les coordonnées sont en pixels, avec 720 comme limite.

| Vue | Élément observé | Avant | Après | Proportions à 1 280 |
|---|---|---:|---:|---:|
| Fiche AAPL | Bas du graphique et bouton de création d’alerte | 847 et 819 | 708 et 543 | 8 |
| Agent IA | Bas de la courbe de comparaison | 841 | 715 | 8 |
| Académie | Bas de la première ligne du parcours | 830 | 715 | 8 |
| Salle des jeux | Bas du bouton du premier niveau | 724 | 608 | 8 |
| Paramètres de simulation | Trois modes et bouton Appliquer | Bouton au bord inférieur | 682 | 8 |
| Contenus pédagogiques | Bas de la troisième ligne de leçon | Sous le premier écran | 693 | 8 |

Le graphique, ses repères et le libellé du seuil sont lisibles dans la fiche AAPL. L’Agent IA affecte davantage de largeur à la comparaison. L’Académie rapproche ses leçons de la reprise. La Salle des jeux utilise toute la rangée pour le seul niveau jouable. Les paramètres de simulation alignent leurs options. Les résumés des parcours restent accessibles dans une bulle et le tableau de leçons remonte.

Ces notes portent sur le format 1 280 × 720. À 1 366 × 768, les graphiques AAPL et Agent IA dépassent toujours le premier écran. Les autres écarts de la grille historique et le seuil global restent ouverts.

[Avant à 1 280](proportions-2026-12-21/avant-1280/) · [Après à 1 280](proportions-2026-12-21/apres-1280/) · [Après à 1 366](proportions-2026-12-21/apres-1366/) · [Mesures et contrôles axe](proportions-2026-12-21/mesures-apres.jsonl)

## Relecture administrateur à 1 280 × 720 le 21/12

Les notes ci-dessous portent sur les proportions des sept vues corrigées à ce format.

| Vue | Proportions à 1 280 | Constat |
|---|---:|---|
| Tableau de bord administrateur | 8 | La supervision et ses indicateurs précèdent le pouls. |
| Données IA | 8 | Les cartes remontent les données et leur source. Les détails de provenance se déplient à la demande. |
| Aperçu par rôle | 8 | La prévisualisation occupe la largeur principale. Les listes du menu et des droits se déplient séparément. |
| Suivi des joueurs | 8 | Le tableau courant tient en largeur. Le premier bouton Gérer se termine à 454 px et les colonnes secondaires s’affichent à la demande. |
| Statistiques | 8 | Les ordres et les clients actifs partagent la première rangée. |
| Suivi des apprenants | 8 | Les deux indicateurs sont alignés sur la largeur de la liste. |
| Scénarios et seuils | 8 | La table des seuils tient en largeur et l’action de publication reste visible. |

Les sept vues passent Axe à cette taille. Le seuil global du jury reste à établir sur les autres vues et les autres critères. [Rapport, captures et mesures](admin-2026-12-21/README.md)

## Relecture de Marchés et Mes analyses à 1 280 × 720 le 22/12

| Vue | Proportions à 1 280 | Constat |
|---|---:|---|
| Marchés | 8 | Les six classes tiennent sur une rangée. La recherche, le dialogue Filtres et les quatre premières lignes du catalogue sont visibles. La veille conserve la source et la devise. |
| Mes analyses | 8 | Les trois filtres sont lisibles, la première analyse tient à l’écran et son résultat se compare à ses deux références. |

La relecture porte sur ces deux vues dans ce format. [Captures, mesures et parcours](metiers-2026-12-22/README.md)

## Relecture des tableaux de bord et listes métiers à 1 280 × 720

| Vue | Proportions à 1 280 | Constat |
|---|---:|---|
| Tableau de bord analyste | 8 | Les stress tests s’ouvrent depuis le haut de l’écran. Le Radar dispose d’une colonne de plus. |
| Tableau de bord formateur | 8 | Le volet de classe précède le Pouls. Les indices affichent leur valeur entière. |
| Tableau de bord apprenant | 8 | Le Radar et la prochaine étape remontent. La frise des places s’ouvre depuis sa ligne de synthèse. |
| Portefeuilles | 8 | Les positions principales et la courbe de valeur entière se lisent ensemble. Les détails restent accessibles. |
| Historique | 8 | Les filtres sont lisibles et l’action de détail reste accessible. Le registre complet garde un défilement horizontal interne. |
| Actuariat | 8 | Les actions du tableau des produits sont visibles sans défilement horizontal. |
| Stratégies | 8 | Le bouton de lancement est entier à 683 px et le résultat garde la place principale. |

Ces notes couvrent les proportions du format mesuré. [Mesures, captures et interactions](finalisation-metiers-2026-12-22/README.md)

## Relecture ciblée aux deux tailles le 23/12

| Vue | Essentiel | Proportions | Hiérarchie | Cohérence | Constat |
|---|---:|---:|---:|---:|---|
| Trader | 8 | 8 | 8 | 8 | Le sens, la quantité et le bouton du ticket sont visibles avec le portefeuille. |
| Aperçu par rôle | 8 | 8 | 8 | 8 | Le tableau de bord occupe la colonne principale. Le menu et les droits ont deux accès distincts. |
| Paramètres de simulation | 8 | 8 | 8 | 8 | Les trois modes, le mode actif et l’action Appliquer sont visibles. |
| Stress tests publiés | 8 | 7 | 8 | 8 | L’état vide est explicite. Sa hauteur repousse le parcours de transparence. Le rendu avec des publications reste à évaluer. |

[Captures à 1 280 et à 1 366](finalisation-metiers-2026-12-22/jury-reprise/)

## Relecture des 31 vues à 1 366 × 768 le 23/12

Claude a relu les 34 captures (pages et tableaux de bord de rôle) sur la plateforme locale. Deux écarts restaient :

| Vue | Constat avant correction | Proportions après |
|---|---|---:|
| Stress tests publiés | Le cadre de l’état vide repoussait le parcours de transparence. Il tient désormais sur une ligne. | 8 |
| Fiche AAPL et Agent IA | Les graphiques dépassaient le premier écran : la mise en page basse s’arrêtait à 740 px de haut. Le seuil passe à 800 px. | 8 |

Après le changement de seuil, l’Académie et la Salle des jeux montrent aussi plus de contenu à 1 366. Cette relecture porte sur les proportions, faite par un seul relecteur sur captures : elle ne remplace pas une notation complète des quatre critères par le jury. Le rendu de « Stress tests publiés » avec des publications reste à évaluer. [Captures](jury-2026-12-23/)

Après les retouches de textes, l'application reconstruite a été relue à 1 280 × 720 (34 captures). Un écart trouvé et corrigé : sur les tableaux de bord, le nom « S&P 500 » était coupé quand l'état « pré-ouverture » s'affichait. L'audit du site (`task audit:site`) réussit 5 parcours sur 5. Reste la notation des quatre critères par un jury indépendant.

« Stress tests publiés » avec une publication : rendu vérifié à 1 280, 1 366 et 390 px sans débordement ni erreur, la publication étant simulée à la lecture (aucune donnée écrite) à partir d'un vrai calcul de l'analyste. Le verdict et la courbe se lisent au premier écran à 1 280. [Capture](jury-2026-12-23/stress-publie-avec-publication-1280.jpg)
