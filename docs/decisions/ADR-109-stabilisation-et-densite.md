# ADR-109 — Finir la stabilisation et rendre l'application lisible d'un coup d'œil

- **Statut :** accepté (26/11/2026)
- **Exigence :** EXT-242 ([`docs/demandes/2026-11-26-ext242.md`](../demandes/2026-11-26-ext242.md)). Aucune fonctionnalité nouvelle.
- **Registre :** [`docs/audit/ext242/reste.md`](../audit/ext242/reste.md). Rapport : [`docs/rapport/rapport-ext242.md`](../rapport/rapport-ext242.md).

## D1 — L'historique réel est prolongé chaque jour (R-01)

**Contexte.** L'historique réel s'importe à la main (`task data:download`, puis `task data:import`). Rien ne le prolongeait : le backtest, les stratégies et les données des modèles d'IA s'arrêtaient au 03/11/2026, jour de l'import. Les graphiques continuaient grâce aux bougies du fil des prix, d'où l'impression qu'« un import ne tournait plus ».

**Choix.** Le service `official-data` ajoute chaque jour (UTC), dès son démarrage, les séances terminées depuis la dernière journée connue :
- actions, matières premières, devises : le graphique journalier de Yahoo Finance, lu avec les règles de l'import ;
- obligations : leur prix calculé sur les courbes officielles, déjà relevées chaque jour.

Une journée connue n'est jamais réécrite. Une source en échec garde son historique, et le passage suivant réessaie. Aucune donnée n'est inventée. L'import complet reste à la main : il remplace 4,7 millions de lignes et serait trop lourd chaque jour.

**Signalement.** Un historique est en retard quand sa dernière séance date de plus de 2 jours ouvrés avant la dernière journée de semaine terminée. Deux jours de marge, pour qu'un jour férié ne déclenche pas d'alerte. L'état est publié dans Redis : la supervision le lit sans lire le schéma de market-engine (chaque service garde son schéma). `task demo:check` le vérifie directement en base.

## D2 — Les sources sous le graphique d'une fiche (R-02, V-46)

Les bougies du fil portent la source du mode entier. Chaque source citée devient celle de l'instrument : Yahoo Finance, avec la page de son symbole ; la BCT pour une paire en dinar ; la courbe officielle pour une obligation. Elle est citée une seule fois, avec la date de sa dernière séance dans le graphique, à la place de la date du téléchargement.

## D3 — Un indice se compte en points (R-03, V-34)

Une seule règle à l'écran (`priceUnitOf`) : « pts » pour un indice, la devise de cotation sinon. Elle s'applique à chaque cours montré. L'API garde la devise de la place : c'est une donnée vraie, et seule l'unité du cours affiché change.

## D4 — Un client actif, une seule définition (R-04)

**Définition.** Un client actif est un client réel qui a fait lui-même, dans la fenêtre, une action gardée au journal (connexion comprise) ou une activité de formation (leçon lue, quiz rendu, exercice vérifié). Elle est écrite une seule fois (`core.client_last_activity`, V102) et lue par les statistiques et par le suivi des apprenants. La fenêtre est de 7 jours pour « actif ».

**Population.** Un client réel n'est ni un client synthétique de démonstration (`is_demo`), ni un compte d'essai (`is_test_account`). Deux décisions :
- Les comptes de l'histoire de démonstration (`task seed`, « Trader (démo) »…) sont des comptes d'essai. C'est la règle de l'inscription : une adresse `.test` fait un compte d'essai. Ils étaient créés par une autre voie, sans cette marque.
- Les comptes de parcours anonymisés depuis V100 sans marque la reçoivent aussi.

Partout, ces comptes sont exclus par défaut, et l'écran le dit :
- le tableau de bord écrit « clients réels seulement » ;
- les statistiques ont déjà leur filtre de population ;
- le suivi des apprenants a une pastille « Démos et essais » (les comptes de démonstration et d’essai), gardée dans l’adresse. Trois mots au plus : la règle de densité du texte (ADR-108 D15).

**Conséquence pour la démonstration.** Le suivi des apprenants s'ouvre sur les clients réels. Pour montrer la classe de démonstration, le formateur active la pastille (`?comptes=tous`). La liste de contrôle de la soutenance le dit.

## D5 — Ce que les parcours laissent dans la base de démonstration (R-05, R-08)

Le nettoyage existant (`infra/scripts/clean_test_data.sql`, lancé après chaque série) est étendu. Aucun autre outil n'est écrit.
- **Stress tests** : sur un compte de démonstration, seuls restent celui de l'histoire (le premier « Hausse des taux ») et les stress tests publiés. L'ancienne règle gardait tout « Hausse des taux », et la démo guidée des parcours en avait laissé 149 sur l'administrateur.
- **Sessions** : celles qu'une série ouvre sur ces comptes sont fermées comme une déconnexion, jamais supprimées.
- **Seuil de stress** : un réglage fait pendant une série est retiré. Sans ligne, le seuil est celui de la règle BCT (rouge 10 %, orange 12 %).

**Nettoyage ponctuel.** Il est lancé une fois, après un `pg_dump` complet hors du dépôt, et relu par le sous-agent n° 2. Il applique les mêmes règles à tout l'historique, mais seulement aux lignes prouvées créées par un parcours.

**Gardé.** Le journal d'audit est en ajout seul (SEC-07) : ses lignes de séries (connexions toutes les 2 minutes, scénarios « Partagé 1795… ») restent. On ne réécrit pas un journal chaîné.

## D6 — Le score des actifs ne se réentraîne plus à l'identique (R-06)

- Mêmes instruments, même période, même graine, mêmes mesures et mêmes explications : l'entraînement rend la version existante. Il ne crée ni nouvelle version, ni nouvel enregistrement dans le registre des modèles.
- L'active et les 3 versions les plus récentes restent listées ; les autres sont archivées (`archived_at`, migration 0013 d'ai-service), jamais supprimées.

## D7 — Les clients synthétiques « Actif » (R-07)

Le profil « Actif » des 200 clients synthétiques s'appelle « Dynamique » (« Démo Dynamique 003 »). La demande proposait « Démo Élève 003 » en exemple. « Dynamique » garde le sens du nom, qui est un profil de trading comme ses voisins Prudent, Débutant, Spéculatif et Diversifié, sans se lire comme le statut « Actif » d'un apprenant.

## D8 — Un concours le jour de la soutenance (R-09)

Aucune date de soutenance n'est écrite dans `docs/`. Il faut donc un concours qui court au moins 30 jours :
- `seed_story.py` en ouvre un, « Concours de la promotion — décembre 2026 », sur des heures rondes ;
- il y inscrit les concurrents, le débutant et le trader de démonstration ;
- `task demo:check` vérifie qu'un concours est en cours avec au moins 2 inscrits.

## D9 — Un seul nom par rôle (R-12, V-42)

L'interface disait « Trader », « Apprenant » et « Client » pour le même rôle, « Analyste » et « Analyste de risque » pour un autre. Un seul nom partout, écrit une seule fois (`ROLE_LABELS`, que le tableau de bord reprend) et en base (`roles.label`, V103) :

| Rôle | Nom |
|---|---|
| `TRADER` | Apprenant |
| `INSTRUCTOR` | Formateur |
| `ANALYST` | Analyste |
| `ADMIN` | Administrateur |

« Apprenant » : c'est le nom du tableau de bord (ADR-087) et de la demande du 16/11/2026 (« Apprenant, Formateur, Analyste, Administrateur »). Deux mots gardent leur sens, sans être des rôles : « Trader » est le nom de la page des ordres, « Client » le type de compte. Les comptes de démonstration portent le nom de leur rôle : « Analyste (démo) » et « Formateur (démo) » (V103, `DemoAccountsService`, `demo_check.py`). « Trader (démo) » garde son nom : c'est le compte de l'histoire de trading, cité par vingt fichiers (parcours, démonstration, soutenance). Il se lit « Trader (démo) · Apprenant ».

## D10 — Le titre reprend le mot du menu (R-13)

Le titre commence par le mot du menu : « Statistiques d'usage », « Supervision des services », « Actuariat de l'assurance », « Données IA », « Modèles IA ». La règle n° 1 de `docs/02` (EXT-87, vérifiée par `text-density-app.spec.ts`) veut un titre de 2 à 4 mots : un mot seul ne la tient pas, d'où le complément (cas D0, D15). L'ancienne phrase reste dans la ligne « à quoi sert cette page » (« Voir l'usage de la plateforme… », « Vérifier que chaque service et chaque source répondent »). Le menu écrit « Utilisateurs et rôles » (plus d'esperluette). « Trader » garde son titre « Terminal de trading » : la demande ne le cite pas, et ADR-102 a fixé la rangée de la fiche autour de ce mot. Le corpus de Dali est reconstruit et son évaluation relancée, sans toucher aux seuils.

## D11 — La vraie version de chaque service (R-22)

Chaque image reçoit, à sa construction, la version du projet et le commit construit (`0.1.0+f0221a8`, « .modifie » si l'arbre de travail avait des changements non commités). La supervision l'écrit « 0.1.0 · commit f0221a8 ». La version vient de l'image, pas de l'environnement du conteneur : un conteneur recréé sans reconstruction garde la version de son image, et la supervision ne ment pas. Le SQL des requêtes lentes est replié derrière « Voir la requête » ; la ligne dit son verbe et sa première table (« SELECT · orders »).

## D12 — Une seule formulation pour le délai de Yahoo (R-15)

La même source s'écrivait « sans délai chez Yahoo » (Nasdaq) et « délai non publié » (New York). Les deux sont vrais : la page d'aide de Yahoo Finance (lue le 30/10/2026, `curated.py`) donne le délai du Nasdaq et ne cite pas la bourse de New York. Une seule formulation, trois valeurs : « délai Yahoo : 15 min », « délai Yahoo : aucun », « délai Yahoo : non publié ». Jamais « temps réel ». Un nom d'un seul mot sans logo garde deux lettres, comme les autres (« Datadog » → « DA »).

## D13 — La provenance d'un prix calculé (R-25, V-39)

La bande « Données et provenance » d'une obligation disait « Source réelle, délai non publié ». Elle dit maintenant la nature exacte de sa source : « Prix calculé sur la courbe officielle des taux, une fois par jour ouvré ». La BCT et Yahoo Finance sont nommés.

## D14 — Un portefeuille modèle diversifié (R-24)

« Démonstration — Valeurs défensives », créé à la main le 24/11/2026 avec deux lignes (KO, JPM), perd sa publication. `task seed` publie un modèle du même nom à six lignes réelles du catalogue, dans des secteurs dits défensifs : KO 20 %, PG 20 %, JNJ 15 %, WMT 15 %, DUK 15 %, VZ 15 %. Rien n'est supprimé ; une seconde exécution ne change rien.

## D15 — Cas D0 : une demande passée l'emporte

| Élément | Demande ou décision passée | Ce qui est fait |
|---|---|---|
| Fil d'Ariane de « Stress tests publiés » | ADR-107 AUD-32 : il mène à la page parente | gardé ; l'en-tête commun de B.3 règle le reste de R-14 |
| Couleur de la pastille « Résilience » | ADR-100 D1 : couleur neutre, le score mesure une marge | gardée neutre ; une phrase relie le verdict et le score (R-19) |
| Titre « Terminal de trading » | ADR-102 | gardé (D10) |
| Titre d'un seul mot (« Statistiques ») | `docs/02` règle n° 1 (EXT-87) : 2 à 4 mots | le mot du menu en tête, complété (D10) |

## D16 — Une échelle de densité, en jetons (B.2)

L'échelle de l'application est définie une seule fois, dans `styles/terminal.css`, sous `[data-shell="terminal"]` : Tailwind lit chaque taille par sa variable (`var(--text-base)`) sur l'élément lui-même, et redéfinir la variable suffit pour toute l'application. Texte 14 px, H1 24, H2 18, H3 15 (`text-h3`), chiffres clés 24 (28 pour un chiffre vedette), cours 32 (`text-quote`), libellés 12 au moins. Hauteurs et marges des composants communs en variables (`--control-sm`, `--control-md`, `--field-height`, `--card-padding`, `--panel-padding`) : leur valeur par défaut (`global.css`) est celle d'avant, la partie publique ne change donc pas d'un pixel (`public-pixels.spec.ts`).

**Cas D0.** `docs/02` §8 voulait des zones cliquables de 40 × 40 px. La demande du 26/11 fixe 32 px pour un bouton et 24 × 24 px pour une cible (WCAG 2.5.8) : elle s'applique à l'application ; la partie publique garde 40 px.

Le champ garde 16 px de texte sur téléphone (`text-input`) : sous 16 px, Safari zoome sur le champ.

## D17 — L'habillage et l'en-tête de page (B.3)

- **Habillage fixe : 96 px au plus.** Bandeau NFR-10 sur sa propre ligne de 24 px, toujours visible ; barre du haut de 44 px, contrôles de 36 px ; bande des cours de 28 px.
- **En-tête : un seul composant**, `AppPageHeader`, choisi par `PageHeader` dans l'application, 80 px au plus. En haut, le lien de retour, ou le fil d'Ariane s'il mène à une page parente (gardé, ADR-107 AUD-32), sinon la rubrique (fournie par le cadre, pour toutes les pages : `/actuarial` l'a désormais, R-14). La rubrique reste même si la barre du haut l'affiche : à 1 280 px, la barre la cache. Puis une ligne : icône de 20 px sans pastille, titre de 24 px, ⓘ, pastilles, actions à droite avec Dali. Dessous, « à quoi sert cette page » en 14 px.
- **Images.** EXT-108 (demande du 14/11) veut une image par page ou par section : protégée (D0), elle passe à 64 px de haut, à droite de l'en-tête sur un grand écran (`HeaderImage`), au lieu de 128 à 240 px.

## D18 — La salle de marché dans le premier écran (B.4, PR `fix/ext242-salle`)

- **Marchés.** Les 8 chiffres forment une bande de 56 px : libellé et valeur, la phrase de contexte derrière ⓘ. Pour « Valeurs réelles », la bulle dit déjà les trois sortes de valeurs réelles. La provenance reste visible ailleurs : le mode dans l'en-tête, la source et le délai dans chaque ligne. Le catalogue prend 9 colonnes, la veille 3. Une ligne d'instrument tient sur un étage de 36 px dès que la liste a la place ; la source et son délai ont leur colonne ; l'unité suit toujours le cours, la colonne « Devise » disparaît ; le secteur s'affiche sur un grand conteneur, et reste dans les filtres et la fiche. La place s'écrit en entier en 12 px, sur deux lignes au plus, car un nom coupé est refusé par la règle n° 1. Son état de séance n'apparaît que sur un grand conteneur : il vaut pour toutes les valeurs de la place, et la barre du haut, la fiche de la place et celle de l'instrument le disent. Les pastilles de classes restent toutes visibles sur leur ligne : une rangée défilante en cachait la moitié (EXT-226, cas D0).
- **Fiche.** L'en-tête tient sur deux lignes et l'objectif ; le cours, en 32 px, n'apparaît qu'une fois au premier écran. La carte « Cotation » garde l'heure et la provenance. **Cas D0** : la rangée collée reste visible avec « Suivi » et « Trader », à portée pendant tout le défilement (EXT-230, ADR-102 : jamais deux liens « Trader KO »). Seul son cours attend que l'en-tête sorte de l'écran.
- **Trader.** Sans instrument, la zone du graphique tient sur une ligne. Dans le tableau des ordres : des boutons-icônes nommés, le statut toujours écrit, son explication et l'échéance derrière ⓘ, comme la demande le dit ; des lignes de 36 px.
- **Portefeuilles.** L'anneau passe de 216 à 180 px.
- **Historique.** Cellules serrées ; un nom de portefeuille long tient sur une ligne, en entier dans sa bulle de titre.

## D19 — Les tableaux d'administration et le jury (B.4 et partie C)

- **Tableaux d'administration.** Recherche, vues, colonnes et export tiennent sur une ligne (comptes, journal d'audit). L'aide de la recherche passe derrière ⓘ et une indication courte reste dans le champ. Les Annonces prennent toute la largeur.
- **Jury (sous-agent n° 3, captures seules, 1 280 × 720 et 1 366 × 768).** Première notation : seule la Supervision atteint 8 sur les quatre critères. Prises en compte :
  - le titre de la case Banque coupé en plein mot ;
  - « Ctrl K » collé à « Rechercher » ;
  - les Annonces trop étroites ;
  - « Trader (démo) (vous) », devenu « Trader (démo), vous » ;
  - la date du journal d'audit sur deux lignes ;
  - le suivi des apprenants, qui ne disait pas qu'il compte hors démos et essais.
- **Cas D0, renvoyés au jury avec leur raison :**

| Remarque du jury | Demande ou décision passée | Ce qui est fait |
|---|---|---|
| Photos d'archive à droite des en-têtes | EXT-108 (14/11) : une image réelle par page | gardées, à 64 px de haut |
| Fil d'Ariane des tests publiés | ADR-107 AUD-32 | gardé |
| « Risk & Quant Lab », « Guide & Documentation » en anglais | noms des rubriques (demandes du 20 et du 23/11) | gardés |
| « 0 apprenant » chez le formateur | D4 : démos et essais exclus par défaut | gardé ; la phrase dit « hors démos et essais » |
| Rangée collée de la fiche | EXT-230, ADR-102 | gardée |
| PPO, SHAP, VaR, freMTPL2 | vocabulaire du métier, expliqué derrière ⓘ | gardés |

## D20 — Les comptes du parcours de sécurité d'avant V100 (jury, deuxième notation)

**Constat.** Le jury lit « 34 clients réels actifs sur 7 jours, 79 sur 30 jours » et « 0 ordre réel sur 30 jours » dans les statistiques, puis « 0 apprenant » chez le formateur. Dans la base, ces 79 comptes sont tous des « Compte supprimé » inscrits du 15 au 24/11/2026, avec la même trace : inscription, connexion, rejeu d'un jeton de rafraîchissement (`REFRESH_TOKEN_REUSED`), puis suppression par « Admin (démo) ». C'est le parcours de sécurité, d'avant V100. V100 et V102 gardaient comptés les comptes supprimés par un administrateur, par prudence.

**Options.**
1. Attendre : ils sortent de la fenêtre de 30 jours le 24/12/2026. Le chiffre reste faux d'ici là.
2. Marquer tout client supprimé par un compte de démonstration : trop large, un vrai client supprimé pendant une démonstration serait retiré.
3. **Retenue.** Marquer comme comptes d'essai les clients supprimés qui portent les deux traces du parcours ensemble : un rejeu de jeton fait par eux-mêmes et une suppression par un compte de démonstration ou d'essai.

**Choix.** Option 3, en une fois (V104, fonction `core.mark_security_journey_accounts`), puis les jours clos des statistiques sont recalculés comme dans V102. Depuis V100, le domaine `.test` marque ces comptes dès l'inscription : la règle ne sert plus pour les nouveaux comptes. Test : `SecurityJourneyAccountsIntegrationTest` (un compte de parcours marqué ; un client supprimé par un vrai administrateur, ou sans rejeu, reste compté).

**Conséquence.** Les statistiques disent « 0 client réel actif » et « 0 ordre » : c'est la vérité de la base, qui n'a aucun client réel. Un graphique entièrement à zéro est remplacé par une ligne (« Aucun ordre sur la période »).

## D21 — Troisième itération du jury

La deuxième notation (même jury, mêmes captures à 1 280 × 720 et 1 366 × 768) montre les corrections de D19 ; 25 pages sur 31 n'ont pas changé. Pris en compte dans la troisième itération, sans fonctionnalité nouvelle :
- les statistiques (D20) et leurs graphiques plats ;
- les quatre chiffres de l'historique en une bande de 56 px, chacun avec sa portée écrite ;
- la version active du score des actifs en tête, « Activer » en bouton secondaire ;
- la version d'une leçon sous sa date (une colonne à part écrasait le titre des leçons à 1 280 px, vu à la troisième notation) ;
- « Chaque apprenant inscrit apparaît ici », en une ligne ;
- une liste de barres vide (usage des modules, instruments, alertes) remplacée par une ligne, comme un graphique plat ; sur une période vide, plus d'« À retenir » qui répétait cette ligne : le message est dit une fois.

Le 27/11, deux lignes laissées par un parcours de l'actuariat pendant la panne de disque du 26/11, vues par le jury dans « Résultats », ont été retirées une à une après un `pg_dump` du schéma `risklab`.

**Cas D0 et remarques laissées, avec leur raison :**

| Remarque du jury | Raison | Ce qui est fait |
|---|---|---|
| Les cartes « Où en suis-je ? » avant le capital, sur le tableau de bord | ADR-087 : l'ordre du tableau de bord de l'apprenant | gardé |
| Le parcours guidé de l'Actuariat occupe le premier écran | demande du 17/11 (EXT-135 à EXT-142) : un parcours guidé visible | gardé |
| La barre d'étapes du stress test | demande du 20/11 | gardée |
| Contenu utile à droite du Trader sans instrument ; rang et score en tête de l'Arène ; résultats renommés | ce serait une fonctionnalité nouvelle, hors de la demande | ouvert, au rapport |
| « dd/mm/yyyy » dans les champs de date | le navigateur des captures écrit le format de sa propre langue ; un navigateur en français écrit « jj/mm/aaaa » | expliqué, rien à changer dans l'application |
| « KO » comme valeur de la dernière exécution | le registre nomme chaque instrument par son symbole ; la réponse de l'API n'a pas le nom | gardé |

## D22 — Les jours clos rangés même après une nuit manquée (preuve de la PR #117)

**Constat.** Le 28/11 au matin, `statistics.spec.ts` échoue : la limite des jours clos est le 27/11, au lieu du 28/11. Le rangement de la nuit (`@Scheduled(cron = "0 10 0 * * *")`) n'a jamais eu lieu. Le Mac dormait à 00:10 UTC, et l'ordonnanceur compte son attente en temps machine éveillée : après une nuit de veille, 00:10 n'était « pas encore atteint ». Les chiffres restaient justes (la partie non rangée est calculée à la demande), mais en retard d'un jour, jusqu'à la nuit suivante ou au prochain redémarrage. La veille de la soutenance, le même cas est possible.

**Options.**
1. Redémarrer core-api avant chaque démonstration : la cause reste.
2. Rafraîchir toutes les heures, sans condition : cinq vues recalculées 24 fois par jour pour un seul changement utile.
3. **Retenue.** Vérifier toutes les cinq minutes, en temps éveillé, si la limite est avant le début du jour UTC courant, et ne rafraîchir que dans ce cas.

**Choix.** Option 3 (`DailyStatisticsRefresh.refreshIfADayHasClosed`). La vérification coûte une lecture d'une ligne, et le rafraîchissement au démarrage est gardé. Une erreur de lecture ou de rafraîchissement est écrite dans le journal, sans arrêter core-api. Tests : `DailyStatisticsRefreshTest` (une nuit manquée est rattrapée à la vérification suivante ; rien n'est fait quand la limite est déjà le jour courant ; un refus de la base n'arrête rien) et `StatisticsApiIntegrationTest` (la limite lue est celle du dernier rafraîchissement).

**Conséquence.** Les jours clos sont rangés au plus tard cinq minutes après minuit, ou cinq minutes après le réveil de la machine. Les tâches de nuit des partitions et de la rétention gardent leur heure fixe : une nuit manquée y est sans effet visible, car les partitions sont créées à l'avance et la rétention reprend la nuit suivante.

**Mesures de la preuve de la PR #117.** Lighthouse de l'accueil à 89 : c'est aussi 89 sur l'image web la plus ancienne gardée (`retour-ext242d`, médiane de 3, au calme), donc ce n'est pas une régression. « Modèles IA » à 73-74 : déjà 73 sur `main` avant la PR. Un échec intermittent de `MarketsLive` (27/11 et 28/11) venait du test : le bandeau des cotations montre aussi l'instrument, et le cours se lit maintenant dans l'en-tête de la fiche.

## D23 — Une zone qui défile est positionnée (R-31, preuve finale)

**Constat.** L'audit du site de la preuve finale (`main` `06fcc959`, 28/11) relève un défilement horizontal sur `/admin/audit-log` : 103 px à 390 px, 173 px à 320 px. Dans une ligne dont la cible est un identifiant long, le bouton « Copier » (`ShortIdentifier`, ajouté par cette mission) annonce « Identifiant copié » dans un texte pour lecteurs d'écran, en position absolue. La zone qui défile d'`AdminTable` n'était pas positionnée : ce texte se plaçait par rapport à la page entière et l'élargissait. Le test d'affichage de l'interface seule ne l'avait pas vu, son journal simulé étant vide.

**Choix.** La zone qui défile d'`AdminTable` devient `relative`, comme celle de `DataTable` (règle déjà écrite pour le bandeau des cotations le 03/11). Le test `responsive.spec.ts` mesure désormais un journal simulé avec une cible en UUID, à 390 et 320 px : 83 px avant le correctif, 0 après. Les autres tableaux d'administration, mesurés sur la plateforme aux mêmes largeurs, ne débordent pas.
