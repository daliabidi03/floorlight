# ADR-110 — Financial Command Center, système visuel commun et toutes les pages à 8 sur 10

- **Statut :** accepté (29/11/2026) ; intégration locale documentée le 15/12/2026, mission encore en cours
- **Exigence :** EXT-243 ([`docs/demandes/2026-11-29-ext243.md`](../demandes/2026-11-29-ext243.md)). Cette mission peut ajouter des composants, une route de lecture agrégée et des calculs dérivés de données existantes. Elle n'ajoute aucune donnée inventée.
- **Rapport :** [`docs/rapport/rapport-ext243.md`](../rapport/rapport-ext243.md). Audit : [`docs/audit/ext243/`](../audit/ext243/).

## P1 — Les avertissements de nullité de l'éditeur (partie P)

**Constat.** VS Code montrait 487 avertissements Java le 29/11/2026, et aucune erreur : 473 dans core-api, 14 dans le gateway ; 398 dans `src/main`, 89 dans `src/test`. 471 sont du même type, « Null type safety … needs unchecked conversion to conform to '@NonNull …' ».

**Cause.** Le compilateur de l'éditeur (JDT, celui d'Eclipse) n'est pas celui de Maven. Spring 7 annote ses API avec JSpecify (`@NullMarked`, `@NonNull`, `@Nullable`). Le code du projet, lui, n'a aucune annotation de nullité. JDT signale chaque valeur non annotée (une référence de méthode, une lambda, une valeur rendue par le JDK) passée à une API annotée : il ne peut pas prouver qu'elle n'est pas nulle. Ce n'est pas un défaut du code.

**Côté Maven.** Le projet ne vérifie pas la nullité à la compilation : ni NullAway, ni Error Prone, ni Checker Framework, ni option `-Xlint`. Les gardes de nullité sont dans le code et les tests.

**Choix.** Une configuration du compilateur de l'éditeur, versionnée :
- `.vscode/settings.json` : le mode automatique de l'analyse de nullité est gardé, et `java.settings.url` mène à `.vscode/org.eclipse.jdt.core.prefs`.
- `.vscode/org.eclipse.jdt.core.prefs` : seule la catégorie « conversion non vérifiée » est ignorée (`nullUncheckedConversion=ignore`). Les accès possibles à null restent des avertissements.

**Pourquoi les annotations ne sont pas déclarées.** La demande les fait déclarer « si le projet utilise JSpecify ». Le code du projet n'en importe aucune. En mode automatique, l'extension prend la première annotation de sa liste présente dans les dépendances : celles de `jsr305` (`javax.annotation`), arrivées avec une dépendance. Je les ai d'abord forcées sur JSpecify. JDT a alors lu aussi les `@Nullable` de Spring 7, et l'éditeur est passé à 355 avertissements d'un autre genre (annotations héritées, types génériques peut-être nuls). Ce n'était pas la demande : j'ai rendu le choix au mode automatique.
- `.gitignore` laisse passer ces deux fichiers, et eux seuls, du dossier `.vscode/`.

**Mesure dans VS Code.** Avant : 487 avertissements, dont 471 « conversion non vérifiée » et les 16 de P2. Après : 0. Une sonde temporaire (un accès possible à null et un type brut) est toujours signalée, donc l'analyse reste active. Elle a été retirée ensuite. La même chose avec le compilateur de l'éditeur lancé seul sur les deux services, main et test : 702 conversions non vérifiées avec ses réglages par défaut, 0 avec ce fichier.

Refusés : désactiver toute l'analyse (`java.compile.nullAnalysis.mode: disabled`), récrire 471 références de méthode en lambdas, ajouter des `@SuppressWarnings` en masse.

## P2 — Les 16 autres avertissements sont corrigés dans le code

- `QuoteRelay` : le journal `LOGGER` n'était jamais utilisé ; il est retiré. Aucun événement du relais ne mérite une ligne de journal : les mesures `floorlight.quotes.delivery` et `floorlight.quotes.received` disent déjà le délai et le nombre de cotations, et une ligne par cotation serait du bruit.
- `OpenApiConfiguration` : Swagger rend une table de schémas sans type (`Map<String, Schema>`). La boucle parcourt les noms et lit chaque schéma comme `Schema<?>`, sans jamais écrire le type brut. `var` ne suffisait pas : javac voit encore le type brut qu'il déduit. Le contrat exporté ne change pas.
- Tests (8 accès possibles à null) : une boucle qui pouvait laisser `null`, suivie de `assertThat(x).isNotNull()`, devient une recherche qui échoue en nommant l'élément manquant (`findFirst().orElseThrow(...)`). JDT ne sait pas qu'AssertJ arrête le test. Aucune assertion n'est retirée ni affaiblie.
- Conteneurs de test (3 fuites signalées) :
  - core-api : Spring les arrête à la fermeture du contexte, c'est maintenant écrit (`@Bean(destroyMethod = "stop")`) ;
  - gateway : le conteneur Redis, partagé par tous les tests, est arrêté par Testcontainers (Ryuk) à la fin de la JVM, comme le dit son commentaire ;
  - dans les trois cas, l'objet créé est d'abord gardé dans une variable puis réglé. JDT ne le perd plus dans la chaîne d'appels, et aucun `@SuppressWarnings` n'est nécessaire.
- `GatewayRoutingTest` : la réponse de santé est lue comme `Map<String, Object>` (`ParameterizedTypeReference`), plus comme une table brute.

## P3 — Pour que ça ne revienne pas

Un profil Maven `avertissements`, dans core-api et le gateway, compile `main` et `test` avec `-Xlint:rawtypes,unchecked -Werror`. `task lint:java` le lance après Spotless, avec `clean` : sans lui, un fichier déjà compilé ne serait pas relu et son avertissement passerait.

## A1 — Le système visuel « Command Center » (application connectée seulement)

**Jetons** (`apps/web/src/styles/terminal.css`, une seule fois, sous `[data-shell="terminal"]`) :

| Rôle | Jeton | Valeur |
|---|---|---|
| Fond | `--bg` | `#080D16` |
| Surfaces (deux niveaux, la profondeur) | `--surface-1`, `--surface-2` | `#101927`, `#121C2B` |
| Menu | `--surface-sidebar` | `#0B111C` (la maquette) |
| Bordures, séparateurs de 1 px | `--border` | `#263244` |
| Texte, secondaire | `--text`, `--text-muted` | `#F5F7FA`, `#8493A7` |
| Émeraude : hausse, action principale, élément actif, focus | `--gain`, `--accent`, `--button-primary` | `#00C98B` |
| Négatif | `--loss` | `#F04458` |
| Bleu : information ; lien et texte d'accent sur fond sombre | `--info` ; `--accent-text`, `--info-text` | `#4C8DFF` ; `#7FB0FF` |
| Ambre : avertissement, démonstration | `--warning` | `#F5B94C` |
| Rayons | `--radius-field` ; `--radius-card`, `--radius-dialog` | 4 px ; 6 px |

Chaque paire est vérifiée en AA par `terminal-tokens.test.ts` : tout texte à 4,5:1 au moins sur les quatre fonds et sur leurs fonds teintés. Aucune teinte de la demande n'a dû changer. Le négatif `#F04458`, éclairci en EXT-191 parce qu'il faisait 4,42:1 sur l'ancienne surface élevée, fait 4,62:1 sur `#121C2B`. Le texte d'un bouton émeraude est `#04140E` (8,8:1).

**Choix.** L'émeraude remplace le bleu comme couleur de l'action et de l'élément actif (focus, bouton principal, entrée active du menu). Le bleu clair `#7FB0FF` porte les liens. Une hausse garde toujours sa flèche et son signe : la couleur seule ne dit jamais rien.

**Typographie.** Inter pour l'interface. JetBrains Mono à chiffres tabulaires pour tous les chiffres financiers : c'est déjà le cas, par l'utilitaire `font-numeric` (474 usages). Les libellés de section ont leur utilitaire `section-label` : capitales espacées, graisse 600, interlettrage 0,08 em, 12 px. La demande dit 11–12 px ; 12 px, parce qu'aucun texte utile ne descend sous 12 px.

**Forme.** Rayon de 4 à 6 px ; séparateurs de 1 px plutôt que des cartes empilées ; ni dégradé, ni verre dépoli, ni ombre lourde.

**Signature.** L'entrée active du menu porte un fin trait émeraude à gauche. L'« Horloge des places » et le « Radar » sont des composants communs (partie B), repris par `/markets` et par le centre des notifications (partie C).

## A2 — Les décisions qui remplacent des demandes passées

La demande EXT-243 remplace explicitement ces demandes. Partout ailleurs, la règle D0 reste : une demande passée l'emporte sur une critique.

| N° | Décision | Demande remplacée | Réalisée dans |
|---|---|---|---|
| 1 | Le tableau de bord de l'apprenant devient le Command Center ; « Où en suis-je ? » n'est plus le premier bloc, la leçon en cours devient la première ligne de « Votre prochaine étape » | ADR-087 (ordre du tableau de bord de l'apprenant) | PR du Command Center |
| 2 | Portefeuilles : positions juste sous la bande de chiffres clés, carte « Performance » à côté en compact, tableau complet des rendements dans un volet | ADR-012 (carte « Performance » en tête) | PR des pages de la salle |
| 3 | Actuariat : parcours guidé en barre d'étapes de 48 px au plus, repliable ; tableau des produits et résultat de l'étape en cours dans le premier écran | demande du 17/11/2026 (parcours guidé de l'Actuariat) | PR des pages des labs |
| 4 | Plus d'image décorative d'en-tête sur une page de travail ; la partie publique garde les siennes | EXT-108 (une image par page) ; ADR-109 D17 (bande de 64 px) | cette PR |
| 5 | Trader sans instrument : positions et ordres en attente du portefeuille actif, et la liste de suivi | état vide de Trader | PR des pages de la salle |
| 6 | Arène : rang, score, rendement et plus forte baisse de l'apprenant dans son concours en cours, en bande de tête | mise en page de l'Arène | PR des pages de la salle |
| 7 | Agent IA en trois onglets (« Configuration », « Entraînements », « Décisions expliquées »), 2 écrans au plus | page longue de l'Agent IA | PR des pages des labs |
| 8 | Salle des jeux : chapitres repliables, seul le chapitre en cours ouvert, 2 écrans au plus | page longue de la Salle des jeux | PR des pages de la salle |
| 9 | Modèles IA : versions paginées (10 par page, version active en tête), catalogue complet plus lu au premier affichage ; Lighthouse 90 et 2 écrans au plus | catalogue complet au premier affichage | PR des pages de l'administration |
| 10 | Champs de date au format « jj/mm/aaaa », quelle que soit la langue du navigateur, avec un composant commun | champs de date du navigateur | cette PR |

### A2.4 — Les images d'en-tête

Les deux en-têtes de page (`AppPageHeader`, et l'ancien `PageHeader` dans l'application), la leçon de l'Académie et la vignette de la ligne d'objectif ne montrent plus d'image sur une page de travail. La vignette reste sur la partie publique : `RoutePurpose` ne la retire que dans l'espace de l'application. Trois fichiers sont devenus du code mort et ont été supprimés : `HeaderImage.tsx`, `PageBanner.tsx` et son test. Le test remplacé vérifiait l'ancienne règle (EXT-108) ; `PageHeaderImage.test.tsx` vérifie la nouvelle. Il échoue sur l'ancien code et passe sur le nouveau. Les images d'archive des parcours de l'Académie et des états vides ne sont pas des images d'en-tête : elles restent.

### A2.10 — Le champ de date commun

Un champ de date du navigateur prend le format de la langue du navigateur, pas celle de la page : le jury voyait « dd/mm/yyyy ». `DateField` est un champ texte :
- on tape les chiffres et les barres se posent seules (« 26/11/2026 », ou « 26/11/2026 14:30 » avec l'heure) ;
- une date incomplète ou inexistante (31/02) n'est jamais envoyée, et le champ le dit quand on le quitte ;
- une date hors des bornes est signalée.

La valeur rendue reste celle d'un champ de date du navigateur (« aaaa-mm-jj », ou « aaaa-mm-jjThh:mm »). Les formulaires, leurs règles et les requêtes ne changent pas. Neuf champs l'utilisent : backtest (début, fin), historique (du, au), journal d'audit (du, au), date de départ du rejeu, concours (début, fin). Le format est aussi annoncé aux lecteurs d'écran.

Tests modifiés, parce que le champ s'écrit et s'affiche désormais en jj/mm/aaaa (aucune vérification retirée) :
- `StrategiesPage.test.tsx`, `TransactionsPage.test.tsx`, `SimulationSettingsPage.test.tsx` : la saisie et la valeur lue. Dans le dernier, les bornes ne sont plus des attributs `min` et `max` du navigateur : le test tape une date hors bornes et vérifie le message, une preuve plus forte.
- `e2e/strategies.spec.ts` : le nom attendu du backtest se lit directement dans les champs, déjà en jj/mm/aaaa ; l'aide `frenchDay` est retirée.
- `e2e/arena.spec.ts` : la saisie du début et de la fin du concours.

## B1 — Le Financial Command Center remplace le tableau de bord par défaut

La page `/dashboard` s'ouvre sur le Command Center, pour tous les rôles. La vue d'avant (période, onglets Positions, Marchés, Mes widgets) reste derrière le bouton « Vue détaillée » (`?vue=detail`) : rien de ce qu'un rôle voyait n'est perdu. Elle ne lit ses portefeuilles qu'ouverte.

Mise en page asymétrique sur 12 colonnes, d'après la maquette (`docs/design/ext243/maquette-command-center.dc.html`) :
- apprenant : le Pouls des marchés (8 colonnes) et sa position (4), puis le Radar (5), la prochaine étape (3) et l'espace d'intelligence (4, en 2 × 2) ;
- analyste, formateur, administrateur : le Pouls (8) et le Radar (4) en tête, puis leur tableau de bord propre, tel qu'il était (stress tests et seuils ; classe et apprenants ; santé, sources, usage, journal).

## B2 — Le pouls des marchés est calculé par market-engine

`GET /api/v1/market/command-center/pulse` (`market:read`) : la même réponse pour tous les connectés, gardée 15 s comme une réponse publique. Tout vient des mesures déjà relevées chaque quart d'heure (`period_statistics`) et de la dernière clôture du moment : aucune lecture nouvelle des bougies.
- Largeur (F-MKT-23) : les instruments classables du jour, les mêmes que les classements ; en Réel différé, sans cours simulé mêlé aux cours réels (règle d'or 19).
- Volatilité réalisée du S&P 500 sur 20 séances (F-MKT-24) et tendance des grands indices sur 20 séances (F-MKT-25), sur les clôtures du relevé d'un mois.
- Régime (F-MKT-26) : la largeur et la tendance votent ; la volatilité qualifie. Le TUNINDEX simulé ne vote jamais.
- Quatre indices (S&P 500, Euro Stoxx 50, CAC 40, TUNINDEX « Simulé ») et leurs 21 dernières clôtures ; la plus forte hausse et la plus forte baisse du jour avec leur activité relative (F-MKT-22) ; les trois prochaines publications officielles et leurs calendriers.

La phrase d'une ligne du régime est écrite par l'écran, par règles, à partir des trois mesures (`regime-text.ts`), sans IA générative.

## B3 — Une seule lecture agrégée dans core-api

`GET /api/v1/dashboard/command-center?portfolioId=` (module `commandcenter`, tout compte connecté).

**Ni plus ni moins (RBAC).** Chaque zone n'est lue que si le rôle la lit déjà ailleurs :
- position, VaR et risques du portefeuille avec `portfolio:manage` ; leçon avec `academy:learn` ; concours avec `arena:compete` ; modèle publié avec `structuring:read` ou `structuring:manage` ;
- market-engine, ai-service et risk-lab sont lus par leurs routes publiques, sur le réseau Docker interne, avec le jeton de l'utilisateur : chaque service applique ses propres droits. Un refus (401, 403) ou une absence (404) donne une zone vide, jamais une erreur.
- Le stress test de l'aperçu : le sien pour qui en lance (analyste), sinon le dernier publié, que l'apprenant lit déjà.

**Lecture des autres modules.** Par leurs API publiques, la règle de `ModularityTests` : cinq petites interfaces nouvelles à la racine de leur module (`PortfolioOverviews`, `PortfolioValueAtRisk`, `LearnerNextLessons`, `MyCompetitions`, `PublishedModelPortfolios`), chacune écrite sur les lectures de sa page. La règle de la leçon à reprendre est celle de l'Académie (`NextLessonRule`, la règle de `next-step.ts` écrite une seconde fois, testée).

**Aucune connexion gardée pendant un appel (ADR-108 D16).** Le service n'ouvre aucune transaction ; chaque module ouvre et ferme les siennes. La performance et la VaR lisent la base puis appellent market-engine, comme leurs pages.

**En parallèle, et résistant.** Les lectures partent en même temps sur des fils virtuels (Java 21). Une zone en panne reste vide et l'écran le dit ; les autres s'affichent. Délais : 2 s pour se connecter, 4 s pour lire ; un disjoncteur par service (50 % d'échecs sur 10 appels → 10 s sans appel), où un refus ne compte pas comme une panne.

**Cache court.** 15 s par utilisateur et par portefeuille affiché ; l'écran relit chaque minute. Les cours des quatre indices arrivent en direct par WebSocket, après une seule photo.

**Contrat.** Des réponses `…Response` aux champs toujours présents ; une zone vide vaut `null`. Trois noms déjà pris par d'autres réponses sont changés (`PositionZoneResponse`, `CurvePointResponse`, `ModelWeightResponse`) : springdoc nomme un schéma d'après le nom court de sa classe.

**Requêtes au premier affichage.** Le cadre de l'application en fait 5 (compte, notifications, ouverture des places, deux photos de cotations). Le Command Center en ajoute 2 : la lecture agrégée et la photo des quatre indices. 7 au total, pour 8 au plus.

## B4 — Le Radar (F-DSH-01, F-DSH-02)

Cinq événements au plus, triés par importance, deux d'un même type au plus tant que d'autres types attendent. Sources : la plus forte hausse et la plus forte baisse du jour avec leur activité relative ; une séance inhabituelle (z-score, Isolation Forest) d'une des deux plus grandes positions, de 5 jours au plus ; un ordre à cours limité en attente ou une protection (stop-loss, prise de bénéfice) à 3 % ou moins de son seuil ; les alertes de risque ouvertes ; la dernière actualité d'une des deux plus grandes positions et son ton, de 3 jours au plus ; la prochaine publication officielle. Chaque événement a son icône et son nom de type, jamais la couleur seule. « Tout le fil » mène au centre des notifications.

Le stop d'un ordre stop n'est pas lu : l'API publique du module des ordres ne donne que le prix limite. Le stop suiveur non plus : son seuil bouge avec le cours.

## B5 — La prochaine étape (F-DSH-03)

L'ordre vient du serveur : la leçon à reprendre, puis le concours en cours, puis analyser un instrument (la plus grande position, sinon le S&P 500), comparer des stratégies, lancer un stress test (ou lire le dernier publié), explorer la répartition, relire une analyse IA. L'écran garde les cinq premières qu'il peut ouvrir (`canOpen`, la règle du menu). Chaque ligne de contexte vient de vraies données ; aucune n'est une recommandation d'achat ou de vente.

## B6 — L'espace d'intelligence

Quatre entrées, chacune avec un aperçu de ses données : les courbes du dernier backtest en base 100 (l'achat-conservation en pointillé), la dernière prédiction et son intervalle en éventail (avec la date, la version du modèle et « Simulation éducative — pas un conseil en investissement »), les solvabilités les plus basses du dernier stress test face au minimum de 10 % de la BCT (circulaire n° 2018-06), et le dernier modèle publié en mosaïque. Sans donnée, un exemple marqué « Exemple ». Seulement les entrées que le rôle peut ouvrir.

## B7 — Corrections de la relecture n° 2 (sous-agent données et back-end)

| Constat | Correction |
|---|---|
| Une source lente (connexion acceptée, aucune réponse) faisait attendre la réponse plus que les 10 s du gateway : tout l'écran en 504 | une échéance commune de 7 s pour toutes les lectures ; une lecture en retard laisse sa zone vide ; la VaR est lue en même temps que le portefeuille |
| La VaR perdait la nature de ses cours (simulés, synthétiques) | le mode et l'historique synthétique de la VaR suivent jusqu'à l'écran, qui met le badge |
| Le pouls ne disait pas qu'il était simulé en mode Simulé, et la légende citait Yahoo Finance | market-engine donne le mode du moteur ; hors du réel différé, l'écran met « Simulé » (ou « Rejeu ») et ne cite aucun fournisseur ; la volatilité dit si ses clôtures sont synthétiques |
| La réponse nommait toujours trois indices pour la tendance | elle nomme ceux qui ont vraiment voté |
| Bornes des seuils comparées en flottants | arrondi à 10⁻⁹ avant la comparaison ; bornes exactes testées (F-MKT-26) |
| Une réponse dont une zone avait manqué restait 15 s en cache | seule une réponse complète est gardée ; une panne d'un service lève une exception au lieu d'une lecture vide, pour que le service le sache |
| Les alertes et les seuils du Radar étaient lus hors du filet « zone vide » ; les alertes de tous les utilisateurs étaient chargées | lus à part, dans leur propre lecture ; seulement les alertes ouvertes du portefeuille affiché ; ordres et protections lus avec le droit de passer des ordres, comme leurs routes |
| Les lectures parallèles perdaient l'identifiant de corrélation | le contexte de journal suit chaque lecture, et l'en-tête de corrélation part vers les services Python |
| Un refus propre à un symbole (400, 422) comptait comme une panne du service | il n'ouvre plus le disjoncteur |

**Ce qui reste, et pourquoi.** La VaR, la variation du jour, la courbe et les cours arrivent en nombres à virgule flottante : c'est le type de leurs sources (calcul du risque et des performances dans market-engine, types `RiskReport` et `PerformanceCurve` de core-api), antérieur à la mission ; les changer touche tous leurs écrans. Les montants du portefeuille (valeur, liquidités, capital, parts, seuils) partent en texte depuis des `BigDecimal`.

## B8 — Ce que les parcours d'interface ont trouvé avant la fusion (30/11/2026)

La preuve de la PR #122 a fait échouer 9 parcours d'interface. Chaque défaut est corrigé à sa cause ; les tests qui l'ont montré restent tels quels, sauf trois parcours qui visaient l'ancienne vue.

| Constat | Décision |
|---|---|
| Radar : la phrase « HP Inc. +11,49 %, plus forte hausse du jour » coupée (…) et recouverte par « HPQ » à 1 440 et 390 px | l'actif suit le « pourquoi » sur la seconde ligne : il ne recouvre plus rien, et ce qui s'est passé a toute la largeur. Une ligne par fait reste la règle : un titre long est raccourci avec l'exception prévue par la règle 1 (`data-truncatable`) : son texte entier est dans l'infobulle et dans le nom du lien |
| Pouls : « 7 297,49 pts » rogné à 768 px (quatre tuiles sur une ligne) | la valeur n'est jamais coupée ; sa taille passe de 20 à 18 px entre 640 et 1 279 px |
| Tableau de bord de l'administrateur : 138 mots au premier écran (budget 120) | B.8 : « ce qui sort du premier écran passe en lien ». Les cinq liens d'« En un coup d'œil » deviennent une flèche à côté du relevé, avec le même nom pour le lecteur d'écran (« Superviser », « Voir les sources »…) et une infobulle ; « Mesures indisponibles pour le moment. » devient « Mesures indisponibles. » |
| Dali en plein écran : 129 à 143 mots selon l'instant de la mesure. Le test mesurait parfois avant l'arrivée des questions proposées et de la phrase du fournisseur | défaut antérieur à la mission (même famille que D.2). Le test reçoit les réponses de la plateforme (les trois questions par défaut de core-api, un fournisseur externe nommé) et mesure après leur arrivée : 143 mots, échec constaté avant correction. Correction : en plein écran, la phrase d'accueil de la conversation n'est plus répétée (l'objectif de la page et « Ce qu'il ne fait jamais » la disent) ; « Ce qu'il fait » est replié ; « Ce qu'il ne fait jamais » reste toujours visible |
| Les questions proposées par Dali comptaient comme des libellés de plus de 3 mots | ce sont des contenus écrits et vérifiés dans core-api, comme les réponses d'un quiz : marqués `data-audit-content`, comme `LessonQuiz` |
| Le parcours des rôles cherchait « Où en suis-je ? » sur le Command Center de l'apprenant | ce bloc est dans la vue détaillée (B1) : le parcours y va le chercher. Sur le Command Center, le bloc propre à l'apprenant est « Votre prochaine étape », et le formateur ne doit pas le voir |
| Série réelle (30/11 et 01/12/2026) : le Radar de l'apprenant finit à 981 px pour un écran de 1 440 × 900, avec ou sans titres passés à la ligne | la mesure des hauteurs naturelles en donne la cause : chaque zone s'étire à la hauteur de sa rangée. Le compte de démonstration a quatre portefeuilles : le choix du portefeuille, sur sa propre ligne, porte « Votre position » à 466 px (le Pouls en demande 382) ; la seconde rangée suit l'espace d'intelligence (309 px, des cartes sur trois lignes de texte). Le choix du portefeuille rejoint la ligne « Exécution simulée », son libellé lu par les lecteurs d'écran seulement (comme sur Mes portefeuilles, C2) ; le détail d'une carte d'intelligence tient sur une ligne, entier dans l'infobulle ; les étapes perdent 4 px chacune (44 px de haut, au-dessus des 24 px de la cible minimale). Mesure suivante : 901 px, le nom imposé « Ingénierie de portefeuille » (B.6) passant sur deux lignes ; il est gardé, et la zone « Votre position » se resserre (espacement de 12 à 10 px, courbe de 48 à 40 px) comme l'aperçu des cartes (24 à 20 px). Le test reste tel quel |
| Série réelle du 01/12/2026 : le budget de requêtes (B.7, 8 au plus) n'avait jamais tourné (il dépend des parcours « chromium », qui avaient un échec). Le tableau de bord en lit 9 pour le formateur, 11 pour l'analyste, 12 pour l'administrateur : sous le Pouls et le Radar, le contenu propre au rôle (classe, stress tests, supervision) lance ses propres lectures | B.8 : « ce qui sort du premier écran passe en lien ». Décision prudente, sans nouvelle route : ce contenu est replié sous un libellé de trois mots au plus, règle des libellés du contrôle de densité (« Votre classe », « Vos stress tests », « Supervision et usage ») et ne se lit qu'à l'ouverture, comme le portefeuille d'exemple de l'administrateur (EXT-205). Rien n'est perdu : un clic l'ouvre sur place, et la vue détaillée le montre ouvert. L'agréger dans la lecture du Command Center reste possible plus tard. Nouveau test de composant (échec constaté avant correction) ; le parcours des rôles ouvre l'espace avant de chercher le bloc du rôle, avec les mêmes contrôles (bloc présent, bloc d'un autre rôle absent, aucun défilement horizontal à 390 px, espace ouvert) |
| Lighthouse du 01/12/2026 sur la série verte : le tableau de bord sur téléphone tombe à 82 (passages 65, 83, 82 ; 92 à 94 avant B). Profil du processeur ralenti quatre fois, compte apprenant : l'Horloge des places construit 326 formateurs de dates par affichage (quatre par séance, sur trois jours et chaque place), 216 ms de temps propre, et les nombres du premier écran un formateur chacun (près de 50 ms) | Cause corrigée, rien d'affaibli : un formateur par fuseau dans l'Horloge, un formateur par locale et options dans `format.ts`, construits une fois et resservis. Le texte écrit ne change pas (tests de format existants inchangés et verts). Deux nouveaux tests comptent les constructions (326 puis 200 avant correction, 0 après) |
| Trois parcours (`responsive.spec.ts` ×2, `site-audit.spec.ts`) attendaient la courbe et la valeur du portefeuille sur `/dashboard` | elles sont dans la vue détaillée (B1) : ces parcours ouvrent `/dashboard?vue=detail`. Le Command Center est mesuré à part, une fois le Pouls et le Radar arrivés, et la vue détaillée entre dans la liste des pages contrôlées sans défilement horizontal |

## C1 — Les pages à 8 sur 10 : l'objet principal marqué

Chaque page de travail marque son objet principal (`data-primary`) : la mesure de densité le trouve sans deviner, et la page dit ce qui compte. Règle de mise en page tenue partout : l'objet principal vient juste sous l'en-tête et sa bande de chiffres ; le reste (guides, méthodes, tableaux complets) passe dans un onglet, un volet ou plus bas.

## C2 — Les décisions page par page

| Page | Décision | Pourquoi le choix prudent |
|---|---|---|
| Modèles IA | une famille de modèles par onglet ; versions dans un tableau paginé (10 par page, actives en tête, filtrable par instrument) | la pagination reste côté écran : l'API d'ai-service ne change pas ; la liste (490 Ko) n'est lue qu'à l'ouverture de son onglet |
| Portefeuilles | positions sous les chiffres clés ; carte « Performance » compacte à côté (courbe, rendement de la période choisie, P&L réalisé et latent) ; tableau des rendements, méthode et sources dans un volet ; synthèse des portefeuilles en bas | la courbe garde toute la période reçue : la recouper par période demanderait de ramener l'indice à un nouveau départ, un calcul dérivé non demandé |
| Stress testing | après un calcul, verdict et évolution en tête, bande de configuration juste dessous ; sans test, configuration d'abord | relancer reste à un défilement court ; la démonstration et le guide ne bougent pas |
| Stress tests publiés | une publication sur deux lignes (titre et date, scénario, sévérité et résilience) | même composant de résultat que le stress testing (lecture seule) |
| Historique | filtres dans la carte du registre, au-dessus du tableau | aucun filtre retiré ; sur téléphone, toujours derrière un bouton |
| Mes analyses | sans choix, le détail ouvre la première analyse de la liste filtrée | le détail ne montre jamais une analyse que la liste cache |
| Utilisateurs, Journal d'audit | le bouton des filtres avancés rejoint la barre d'outils (recherche, vues, colonnes, export) | `FilterPanel` reçoit la barre en option ; sans elle, rien ne change ailleurs |
| Données IA | deux jeux de front sur grand écran | chaque jeu garde tous ses faits et ses actions |
| Aperçu par rôle | le tableau de bord décrit zone par zone le Command Center, ouverte ou fermée selon les droits du rôle, puis les blocs de sa vue détaillée | l'aperçu décrivait encore les anciens blocs, plus affichés par défaut depuis B1 |
| Supervision | l'état des services marqué comme objet principal | la page n'a pas changé d'ordre |

## C3 — Le jury : quatre notations, et ce qui l'emporte sur ses remarques

Le sous-agent n° 1 a noté les 31 pages et les tableaux de bord de rôle à 1 366 × 768 et 1 280 × 720, quatre fois. Corrections communes : un seul bouton plein par écran (« Passer un ordre » de la barre du haut en contour), variations signées, fléchées et colorées partout, barre latérale sans demi-ligne, compteurs cohérents (places, largeur, services), bandeau commun de l'Intelligence Lab, Horloge des places repliée quand aucune place n'est en séance. Résultat : 3 pages à 8 sur les quatre critères (2 à la première notation), 3 à un point ; le détail est dans `docs/audit/ext243/jury.md`.

Remarques écartées par la règle D0 (une demande passée l'emporte), dites au jury qui les a acceptées : listes natives (design system), images d'archive des états vides et des niveaux (EXT-64), démos exclues par défaut (EXT-242), couleurs Acheter / Vendre (docs/02), Aperçu par rôle hors du menu (EXT-127), Modèles IA ouvert sur « Entraîner » (A.2 n° 9), nombres des pastilles de Marchés (EXT-226).

## D1 — Le worker des calculs longs survit à une panne de base

**Constat.** Le worker battait au début de chaque tour, avant de lire la base : base coupée, il pouvait encore paraître vivant ; et une erreur de connexion sortait de sa boucle, qui s'arrêtait.

**Choix.** `JobWorker.run_forever` attrape les erreurs de connexion (`OperationalError`, `InterfaceError` de SQLAlchemy), attend 1, 2, 4, 8, 16 puis 30 s au plus, et réessaie sans fin. Le signe de vie n'est donné qu'après un tour réussi (et à chaque étape d'un calcul) : pendant la panne, le fichier n'est plus touché et la vérification de santé du conteneur passe « unhealthy » ; quand la base revient, le worker reprend les jobs en attente et redevient « healthy ». Un job coupé en plein calcul n'est pas compté comme une erreur du calcul : il finit `FAILED` (« base de données indisponible ») au premier tour réussi, sans être relancé de lui-même (relecture n° 2). Une erreur de requête (programme faux) n'est pas attrapée : elle reste visible. Redis indisponible n'entre pas dans cette règle : le worker s'arrête et Docker le redémarre (`restart: unless-stopped`), comme avant.

**Test d'intégration.** PostgreSQL réel (Testcontainers) : la base testée refuse toute connexion (`ALLOW_CONNECTIONS false`, connexions ouvertes coupées), le worker fait plusieurs essais sans battre, puis la base rouvre et le job en attente finit `SUCCEEDED`.

## D2 — Le contrôle de densité du tableau de bord de l'administrateur

Les quatre lectures du tableau de bord de l'administrateur ont leur réponse simulée (`mockAdminDashboard`). Le test qui reproduit l'échec retarde ces réponses de 1,5 s et mesure après leur arrivée : sans les réponses simulées, il attend des lectures qui échouent, et la mesure prise après les nouvelles tentatives comptait les messages d'erreur.

## D3 — Les sessions des comptes de démonstration

**Constat (demo:check du 29/11).** Les sessions restées ouvertes sont nées les 26 à 29/11, hors des séries, que le nettoyage de fin de série ferme déjà (EXT-242) : captures, mesures Lighthouse, relevés de requêtes, audit du site.

**Choix.** La fermeture des sessions nées depuis le début d'une tâche passe dans son propre script (`close_demo_sessions.sql`) et une tâche interne (`db:close-demo-sessions:run`), lancée à la fin de la série (comme avant), de `lighthouse:session`, `requests:measure`, `load:sessions` et `audit:site`, même après un échec. Les scripts de captures de la mission se déconnectent eux-mêmes.

**Ce qui n'est pas fait, et pourquoi.** Les sessions déjà ouvertes avant ce changement ne sont pas fermées d'office : certaines peuvent être celles d'une personne, et un navigateur qui présente le jeton d'une session fermée fait écrire une « réutilisation de jeton » au journal d'audit (comportement existant de core-api, aussi après « Fermer les autres sessions »). Elles expirent seules en 7 jours ; avant la soutenance, « Fermer les autres sessions » dans le profil de chaque compte les ferme.

## E1 — Intégration locale et limite de la preuve (15/12/2026)

- **Branche.** Intégration locale sur `integration/ext243-reprise`, dernier commit de code `50b62429`. Les parties P et A étaient déjà sur `main` (PR #120 et #121) ; les branches B (`feat/ext243-command-center`), C (`fix/ext243-pages-salle`, `-labs`, `-admin`) et D (`fix/ext243-ouverts`) ont été fusionnées dans la branche d'intégration. `main` reste à `fc6d4cd3`.
- **Corrections de l'intégration.** Le parcours de densité du tableau de bord administrateur ouvre « Supervision et usage » avant de capturer les réponses lentes (`text-density-app.spec.ts`) ; le test conserve la lecture lente et les 120 mots. La Salle des jeux ramène sa copie visible du premier écran à 120 mots et garde le nom accessible complet du bouton (`GameRoomProgress.tsx`). Commit `50b62429`.
- **Vérifications locales.** Suite Playwright d'interface : 475 réussis, 181 sautés. Vitest web : 383 fichiers, 2 032 tests. Typecheck, lint et format web verts. `core-api` : `./mvnw -B -q verify` vert (1 215 tests Surefire, 0 échec) et `spotless:check` vert. `libs/jobs` : 20 tests, Ruff et mypy verts. `market-engine` : 1 526 tests, couverture du domaine 98,34 %, Ruff et mypy verts.
- **Limite de la preuve.** La pile Docker locale utilise encore des images antérieures à l'intégration. `task test:e2e:stack`, Lighthouse, `public-pixels`, `task audit:site`, l'évaluation Dali, la mesure finale de densité et la preuve de démonstration n'ont pas été rejoués sur la pile finale. `task seed` relancé le 15/12 sur la pile locale a recréé les exemples manquants (analyse de l'agent du Trader, partie de scénario du Formateur) et `task demo:check` y est **prêt** ; il reste à le reconfirmer sur la pile finale reconstruite.
- **Jury.** Le résultat consigné en C3 reste 3 pages à 8 sur les quatre critères et 3 pages à un point ; la grille page par page n'est pas archivée. Le seuil « 8 sur chaque critère, sur chaque page » n'est pas démontré par les artefacts locaux.
- **Décision.** EXT-243 reste **en cours**. Ne pas déclarer la mission terminée avant la fusion revue, la reconstruction et la mise en ligne de la pile finale, la série réelle complète, les mesures finales, `task demo:check` « prêt » sur la pile finale, la grille du jury et les captures de soutenance. Le rapport [`docs/rapport/rapport-ext243.md`](../rapport/rapport-ext243.md) détaille ce qui reste.
