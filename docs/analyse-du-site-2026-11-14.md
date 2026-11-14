# Analyse complète du site — 14/11/2026

> Demande du 14/11/2026 ([`docs/demandes/2026-11-14-cles-dali-analyse.md`](demandes/2026-11-14-cles-dali-analyse.md)), parties 4 et 5. Plateforme réelle (`https://localhost:5443`), visiteur, trader et administrateur, à 1 440, 768 et 390 px.

## 1. Méthode

| Passe | Ce qui est mesuré | Outil |
|---|---|---|
| Analyse automatique | erreurs et avertissements de la console, requêtes en échec, débordement horizontal, texte coupé, texte sous 12 px, valeurs suspectes (`NaN`, `undefined`…), chevauchements, liens internes morts, temps de chargement, accessibilité (axe, à 1 440 px) | Playwright sur la plateforme réelle, 65 couples rôle et écran de `e2e/audited-screens.ts` (visiteur, trader, administrateur) à trois largeurs |
| Décalages au chargement | chaque décalage de mise en page (*layout shift*) ≥ 0,01, avec l'élément qui bouge et de combien | `PerformanceObserver` (`layout-shift`), mêmes écrans, mêmes largeurs |
| Critique de design | grille de `docs/02` §11 : accueil, connexion, inscription, profil, notifications, Dali, tableau de bord | captures à 1 440, 768 et 390 px, regardées une à une ; avant / après dans [`captures/design/cles-dali-2026-11-14/`](captures/design/cles-dali-2026-11-14/) |

La critique par un sous-agent indépendant, demandée en partie 5, n'a pas pu être faite dans cette session : la limite de trois sous-agents par session (règle d'or 8) était déjà atteinte. La critique a été faite à la main, avec la même grille, et peut être refaite par un sous-agent dans une nouvelle session.

## 2. Ce qui est sain

Sur ces 65 écrans et les trois largeurs : **aucune erreur ni avertissement dans la console, aucune requête en échec, aucune violation d'accessibilité (axe), aucun lien interne mort, aucun débordement horizontal, aucune valeur suspecte, aucun écran lent** (réseau au repos en moins de 4 s partout).

Faux positifs écartés après vérification : les « textes coupés » (« Réel différé », « 0/71 ») sont des libellés que la barre du haut remplace par une icône aux petites largeurs ; les « chevauchements » de l'accueil et des pages publiques sont des volets fermés (FAQ, schémas) et des textes passés sous une barre fixe au défilement. Une seconde passe, qui ne compte deux textes superposés que si rien d'opaque ne les sépare, n'en trouve **aucun**. Les trois « pages introuvables » sont les adresses volontairement fausses de l'analyse.

## 3. Erreurs trouvées et corrigées

| Erreur | Où | Cause | Correction | Preuve |
|---|---|---|---|---|
| Chiffres à 11 px (règle : 12 px au moins) | `/trade`, carnet d'ordres et graphique des échanges | `text-[11px]` | 12 px | commit `b996ef32` ; seconde analyse : 0 |
| Tout l'écran descend de 18 px après le chargement | **les 56 écrans connectés**, à 768 px | le bandeau d'avertissement prend son texte complet à l'arrivée de l'état du marché, qui passe sur deux lignes jusqu'à 1 279 px (mesuré : une ligne à partir de 1 280 px) | texte court jusqu'à 1 280 px, complet au-delà | `e2e/navigation.spec.ts` (une seule hauteur à 1 024, 768 et 390 px) ; seconde analyse : 0 |
| La page saute de 150 à 400 px au chargement (score jusqu'à 0,89) | Arène (trois onglets), page d'un concours | la carte du guide passe d'un squelette de 128 px à son contenu, et le « vous êtes ici » de chaque onglet apparaît après coup | le guide et les onglets arrivent ensemble ; la page d'un concours lit le guide en même temps que le classement | `ArenaPage.test.tsx` (onglets absents tant que le guide n'est pas lu) |
| **Lecture sans fin du guide de l'Arène après une panne** (trouvée par le test ci-dessus) | Arène | chaque bloc s'abonnait au guide ; à son montage, un abonné relance une lecture en échec, la page repasse en chargement, démonte les blocs, et recommence | la page lit le guide une fois et le passe aux blocs | `ArenaPage.test.tsx` (« ouvre les onglets même si le guide ne répond pas ») |
| Décalage de 0,16 à 0,32 au chargement | contenus pédagogiques, éditeur de leçon, modèles d'IA, laboratoire des options | même cause : un bloc du haut grandit après son squelette (cartes des parcours, titre et badges de la leçon, guide des modèles, formulaire des options) | chaque page montre un seul squelette jusqu'à l'arrivée de son bloc du haut, puis tout ensemble ; le laboratoire des options n'attend pas le résultat, pour ne jamais retirer le formulaire pendant la saisie | tests existants verts (contenus, éditeur, modèles d'IA, options) ; seconde analyse |
| Le logo Google est 3 px plus haut que les trois autres | connexion, inscription, toutes largeurs | boutons `inline-flex` alignés sur la ligne de base de leur contenu : celle d'une image est son bord bas, pas celle d'un dessin | boutons `flex` | `e2e/auth-page.spec.ts` (les quatre boutons au même bord haut, 8 tailles : rouge avant, vert après) ; [avant](captures/design/cles-dali-2026-11-14/connexion-1440-avant.webp) / [après](captures/design/cles-dali-2026-11-14/connexion-1440-apres.webp) |
| « Aucun portefeuille ouvert » alors que le compte en a deux | profil, tuile Portefeuille | la tuile ne compte que les portefeuilles personnels ; l'exemple et le concours n'y entrent pas | « Aucun portefeuille personnel » | `ProfileOverview.test.tsx` ; [avant](captures/design/cles-dali-2026-11-14/profil-1440-avant.webp) / [après](captures/design/cles-dali-2026-11-14/profil-1440-apres.webp) |

**Décalages, avant et après** (plateforme réelle, même script) :

| | Avant | Après |
|---|---|---|
| Écrans (à une largeur donnée) avec au moins un décalage | 82 | 22 |
| Dont décalage « à améliorer » selon Google (> 0,1) | 12 | **0** |
| Plus grand décalage | 0,894 (Arène, 768 px) | 0,064 (Académie, 768 px) |
| Écrans où tout descend de 18 px à 768 px | 56 | 0 |

Le squelette unique de ces pages s'écarte de la grille §11 (« squelette à la taille du contenu ») : la taille du contenu dépend du texte et de la largeur, et un squelette approché aurait laissé un décalage. Montrer l'ensemble d'un coup supprime le décalage ; le prix est une requête attendue de plus avant le contenu des onglets (quelques dizaines de millisecondes en local).

## 4. Critique de design (grille §11)

| Écran | Remarque | Suite |
|---|---|---|
| Connexion, inscription | Alignement : logo Google décalé | corrigé (ci-dessus) |
| Profil | Transparence : « aucun portefeuille ouvert » faux | corrigé (ci-dessus) |
| Inscription, 768 px | Alignement : « Confirmation du mot de passe » tient sur deux lignes, « Mot de passe » sur une ; les deux étiquettes ne commencent pas à la même hauteur (les champs, eux, sont alignés) | proposé (§5, n° 9) |
| Dali | Cohérence : la réponse et le bouton d'action sont en anglais pour une question en anglais, mais « Lire le passage », « Source », « Voir aussi » et la mention « Reformulé par un modèle de langue… » restent en français, comme le reste de l'interface | proposé (§5, n° 8) |
| Tableau de bord | « Ma liste » vide : rien n'apparaît (ADR-077 D2) ; bandeau sur une ligne à 768 px | conforme |
| Accueil, notifications | rien à corriger : hiérarchie, état vide expliqué avec son action, thème de l'espace respecté | — |

## 5. Améliorations proposées (non faites, en attente de ton accord)

Classées par impact, puis par effort. **Recommandation** : 1, 2 et 3 d'abord, dans cet ordre.

| N° | Amélioration | Impact | Effort | Pourquoi | Recommandation |
|---|---|---|---|---|---|
| 1 | **Jeu de questions pour Dali écrit par d'autres personnes** (camarades, encadrants), mesuré une seule fois | fort | faible (une heure de leur temps, le script de mesure existe) | les trois jeux inédits sont écrits par l'auteur du moteur, qui partage son vocabulaire : le vrai taux est sans doute plus bas que 65 % (ADR-076 D5) | **oui, en premier** : c'est le chiffre honnête à montrer au jury |
| 2 | **Recherche par le sens pour Dali** (embeddings multilingues, petit modèle local dans `ai-service`, 0 €) à côté de la recherche par mots | fort | élevé (modèle à servir, index du corpus, mesure avant / après, ADR) | sur des questions vraiment nouvelles, le moteur à lexique trouve la bonne source deux fois sur trois ; chaque série de corrections monte peu le jeu suivant | oui, après le n° 1, qui en mesurera le gain |
| 3 | **Liens des e-mails construits sur l'adresse de la page** (comme ADR-075 pour Google) | fort pour la professeure si elle s'inscrit par e-mail depuis le tunnel | faible à moyen | aujourd'hui, le lien de confirmation mène à `localhost`, inaccessible pour elle (ADR-075, conséquences) | oui, avant lundi si la démonstration passe par l'inscription par e-mail |
| 4 | Faire relire la derja de Dali par un locuteur | moyen | faible | ses propres phrases en derja (refus, aide, précisions) n'ont été relues par personne | oui |
| 5 | Décalages restants (tous sous 0,1) : Académie (0,064 à 768 px), évaluations et actuariat à 390 px, supervision, résultats, scénarios, formulaire d'ordre (0,03 à 0,04) | moyen | moyen (un écran à la fois, même méthode) | « bons » selon Google, mais visibles à l'œil sur un téléphone | oui, par lot |
| 6 | Lancer la lecture des onglets de l'Arène et des cartes des modèles d'IA en même temps que leur guide | faible | faible | supprime la requête attendue de plus introduite par la correction des décalages | facultatif |
| 7 | Mesure Lighthouse du tableau de bord (reste ouvert d'EXT-89 dans la matrice) | moyen | faible | seule mesure de performance manquante sur un écran majeur | oui |
| 8 | Petits libellés de Dali dans la langue de la réponse (« Read the passage », « Source », « See also ») | faible | faible | cohérence d'une réponse en anglais ou en derja | facultatif ; la mention « Reformulé par un modèle de langue… » reste en français, comme tu l'as demandée |
| 9 | Inscription à 768 px : étiquette « Confirmez-le » au lieu de « Confirmation du mot de passe », ou les deux champs l'un sous l'autre jusqu'à 1 024 px | faible | faible (le libellé change aussi dans les parcours) | alignement des étiquettes | facultatif |
| 10 | Critique de design par un sous-agent indépendant (partie 5 de la demande) | moyen | faible | n'a pas pu être faite dans cette session (règle d'or 8) | oui, au début de la prochaine session |
