# ADR-089 — Un Risk Lab de niveau professionnel : sévérités, banques réelles, transparence, publication

- **Statut :** accepté le 17/11/2026, décisions prises en autonomie (mission [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), lot B).
- **Exigences :** EXT-135 à EXT-142.
- **Prolonge :** ADR-037 (la chaîne de calcul), ADR-057 (le guide), ADR-067 (le verdict), ADR-086 (les rôles).
- **Formules :** F-ST-19 à F-ST-24 (`docs/formules.md`).

## Les données vérifiées avant de coder (17/11/2026)

Une recherche sur les pages officielles, chaque fait noté avec son adresse, a précédé le code :

| Source | Réutilisation | Ce qui en est pris |
|---|---|---|
| EBA, stress test européen 2025 (`TRA_OTH.csv`, 64 banques) | « Reproduction of all EBA material on this site is authorised, provided the source is acknowledged » | CET1 fully loaded au départ retraité et en scénario adverse 2025-2027, banque par banque |
| Réserve fédérale, stress test 2026 (`public_results_DFAST_2026.csv`, 32 banques) | domaine public, la Réserve fédérale citée | CET1 réel, de fin et **minimum publié**, sévèrement adverse |
| BCT, rapport sur la supervision bancaire 2025, p. 57 | usage personnel ; « donnée citée exactement » | deux chiffres cités : LCR du secteur 252,8 %, ratio crédits / dépôts 94,7 % ; cible de 120 % (circulaire n° 2018-10) |
| Scénarios EBA et ESRB 2025, Réserve fédérale 2026 | libres avec citation | trois ordres de grandeur pour calibrer « Sévère » (chômage, croissance) |

## D1 — Trois niveaux par scénario : un facteur, calibré et dit (EXT-135)

| Option | Pour | Contre |
|---|---|---|
| **Les mêmes chocs multipliés : ×0,5, ×1, ×2 (retenue)** | se vérifie à la main ; un niveau plus dur ne peut jamais rendre une banque plus solide (test) ; s'applique à tout scénario, crises rejouées et scénarios des analystes compris | la forme du choc ne change pas d'un niveau à l'autre |
| Trois jeux de chocs écrits à la main par scénario | chaque niveau aurait sa propre histoire | 24 jeux de chiffres sans base publiée de plus ; rien pour les scénarios des analystes |

**Calibrage de « Sévère ».** La récession doublée atteint +6 points de chômage et −12 points de croissance en trois ans :

- l'adverse de l'EBA 2025 (zone UE) : +6,1 points de chômage en 2027 et −10,9 points de croissance cumulée par rapport à sa référence ;
- le sévèrement adverse de la Réserve fédérale 2026 : chômage à 10 %.

« Modéré » est le scénario tel qu'écrit, environ la moitié de l'écart adverse de l'EBA ; « Faible » en est la moitié.

Le résultat d'un test donne les trois niveaux côte à côte, calculés en même temps, pour chaque banque.

## D2 — Les banques internationales : les chiffres des superviseurs, jamais recalculés (EXT-136)

- **Toutes** les banques des deux derniers exercices, sans en choisir une : 64 de l'EBA, 32 de la Réserve fédérale. Choisir à la main aurait été un biais.
- Un extrait de 11 Ko, versionné (`app/data/supervisory-results.csv`), écrit par une commande qui relit les fichiers officiels (`build_supervisory_results`).
- **Notre chaîne ne les recalcule pas.** Il lui faudrait le bilan complet de chaque banque, que ces fichiers ne donnent pas. Les recalculer aurait fabriqué des chiffres.
- **Le minimum de l'EBA est calculé** (le plus bas des trois années adverses) : le fichier ne le donne pas. L'écran écrit « calculé » à côté, « publié » pour la Réserve fédérale (règle 19).
- **Mesure de l'EBA :** CET1 *fully loaded* depuis le départ retraité, comme dans son communiqué.

## D3 — Ce qu'un superviseur regarde, calculé et enregistré avec le test (EXT-139 à EXT-141)

Calculé au moment du test et gardé avec lui : un rapport rouvert plus tard redonne les mêmes chiffres.

| Analyse | Méthode | Pourquoi ce choix |
|---|---|---|
| Point de rupture (F-ST-20) | le multiple du scénario joué qui fait passer sous 10 %, par dichotomie | complète le stress test inversé existant (F-ST-14), qui cherche le choc le plus plausible ; celui-ci garde la forme du scénario choisi |
| Tornade (F-ST-21) | un choc type par variable, défavorable puis inverse, ajouté au scénario | les chocs types sont des unités de lecture, écrites à l'écran ; plus lisible qu'une sensibilité en dérivée |
| Crédit (F-ST-22) | Vasicek, corrélation des entreprises de Bâle II | le modèle de Bâle ; PD de départ tirée du bilan publié (coût du risque ÷ taux de perte), aucune PD inventée |
| Liquidité (F-ST-24) | LCR sous stress depuis le LCR publié par la BCT ; ratio crédits / dépôts | seul départ publié : le secteur. Aucun LCR inventé pour les banques islamiques ou fictives : « non publié » |
| Pairs (F-ST-23) | position de la baisse parmi celles de l'EBA et de la Fed | deux limites dites : ratio de la BCT contre CET1, scénarios différents |

**Écart avec la chaîne.** Le LCR et le crédit sont *lus* sur la trajectoire de la chaîne, ils ne la changent pas : le verdict reste celui d'ADR-067 (solvabilité et liquidité).

## D4 — La transparence sur la page même (EXT-137)

Écrite une fois dans le risk-lab (`stress_transparency.py`, `stress_guide.py`), lue par l'onglet « Comprendre », la page des tests publiés et le rapport PDF :

- un **parcours guidé** en six étapes, de la donnée brute au verdict. Chaque étape est calculée par la chaîne sur les banques conventionnelles tunisiennes et la récession « Modéré » : si un chiffre de départ change, l'exemple suit ;
- **d'où viennent les données** : pour chaque source, son lien, sa date de récupération, sa licence, ce qu'on en prend et ce qu'on en calcule ;
- **pourquoi ces banques, ces seuils, ces chocs** : chaque réponse cite ses sources (BCT, Bâle III, EBA, Réserve fédérale).

## D5 — Les stress tests publiés : une permission de lecture (EXT-138)

| Option | Pour | Contre |
|---|---|---|
| **Permission `stress_results:read` pour les quatre rôles (V91, retenue)** | lecture seule, séparée du lancement (`stress_test:run`) ; le formateur s'en sert en classe | une permission de plus |
| Rendre les résultats publics | rien à ajouter | exposerait des résultats sans compte ; aucune raison |
| Donner `stress_test:run` à l'apprenant | rien à ajouter | il pourrait lancer des calculs et lire les réglages : contraire à la demande |

**Ce que la publication garantit :**

- seul l'auteur publie ou retire. Un test d'un autre compte répond 404, jamais 403 : aucune fuite d'existence (IDOR) ;
- le résultat n'est pas copié : la publication pointe le test figé ;
- chaque geste est audité dans la même transaction (`STRESS_TEST_PUBLISHED`, `STRESS_TEST_UNPUBLISHED`, rangés dans le module Risque du journal chaîné) ;
- le lecteur voit le résultat, le rapport PDF et la même transparence (le guide passe en lecture partagée), jamais les explications propres à l'auteur ni le formulaire.

## D6 — L'actuariat guidé (EXT-142)

Six étapes calculées par le risk-lab sur les vraies données du module, chacune avec sa formule, son chiffre, son « pourquoi » et sa source :

1. le portefeuille freMTPL2 ;
2. la prime pure (148,93 EUR) ;
3. la prime commerciale ;
4. la marge ;
5. la provision Chain-Ladder du triangle RAA (52 135, le chiffre publié par T. Mack) ;
6. une ruine simulée à graine fixe.

Les chargements (20 % et 5 %) et le capital de l'exemple sont des hypothèses, dites comme telles.

## Reste à faire, avec la raison

| Point demandé | Pourquoi il n'est pas fait honnêtement aujourd'hui |
|---|---|
| Scénario climatique NGFS | La licence permet un petit extrait avec une attribution complète, mais sans seuil chiffré pour « une partie substantielle ». La présence de la Tunisie parmi les 50 pays du modèle macroéconomique NiGEM n'est pas vérifiée. L'article Kotz et al. (2024) a été **retiré** : il faut écarter ses variables et les sorties « physical » et « combined ». Un scénario climatique sans pays pertinent ni variables sûres serait une donnée de façade. Prochaine étape : lister les variables NiGEM de la Phase V pour l'Afrique du Nord, puis un ADR avant tout code. |
| NSFR | La Tunisie ne l'applique pas et la BCT ne le publie pas ; le ratio crédits / dépôts, suivi par la BCT, est montré à sa place. |
| LCR des banques islamiques et des banques fictives | Aucun LCR publié : « non publié » à l'écran plutôt qu'un chiffre inventé. |
| Panel de banques en fin 2025 | Le rapport 2025 de la BCT est paru en octobre 2026 ; le panel reste aux bilans de fin 2024 (ADR-037). Le mettre à jour est une tranche à part, relevé à la main tableau par tableau. |
| Conditions d'utilisation de la BCT | Elles réservent les données à un usage personnel et à la citation exacte. Le panel (`bct-secteur.csv`, ADR-037) en reprend un relevé : **demander l'accord de la BCT** (bct@bct.gov.tn) avant une mise en ligne publique durable, comme le disait déjà le README des données. |
