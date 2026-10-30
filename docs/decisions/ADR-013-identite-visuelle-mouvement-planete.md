# ADR-013 — Identité visuelle, mouvement et « La planète des marchés » (étape 2)

- **Statut :** accepté le 29/10/2026 (demande de l'utilisateur, feuille de route vers la Phase 5, étape 2 ; choix techniques en autonomie). Complété tranche par tranche.
- **Exigences :** UI-01, UI-02, NFR-01, NFR-02, EXT-11, RSK-01 (feu du portefeuille), UI-06 ; docs/02 §4, §5, §8 bis.
- **Documents liés :** [ADR-001](ADR-001-stack.md) (dépendances), [ADR-005](ADR-005-securite-identite-audit.md) §6 (routes publiques), [ADR-004](ADR-004-socle-technique.md) §4 ter.

## Contexte

L'utilisateur demande une interface « au niveau d'un produit financier haut de gamme, homogène, fluide et unique », avec un seul système de mouvement, une pièce maîtresse animée (une carte du monde des places de cotation) et un tableau de bord vitrine. En cas de conflit, la lisibilité gagne.

## D1 — Un seul système de mouvement

- Tokens nommés (3 durées, 4 courbes, cascade, fondu réduit), dans `tokens.css` et dans `motion-tokens.ts`, identiques (test).
- **Motion pour React** (demandé), en version légère (`LazyMotion` + `domAnimation`, composants `m`) : environ 12 Ko compressés. Composants partagés dans `shared/ui/motion` ; aucun écran n'écrit sa propre animation.
- **Préférence réduite** : `MotionConfig reducedMotion="user"` retire les déplacements ; nos composants raccourcissent les fondus ; les animations CSS (reflets, lueurs, flux, défilement) ont `motion-reduce:animate-none`.
- **Compteur** : la valeur défile par une valeur animée (Motion) rendue directement dans le DOM, sans rendu React à chaque image ; la dernière image est la valeur exacte de l'API, et les lecteurs d'écran ne lisent qu'elle.
- Écarté : animer avec des classes CSS seules (pas de compteur ni de cascade faciles) ; une bibliothèque par usage (incohérence).

## D2 — Transitions de page : le composant `<ViewTransition>` de React

- React 19.3 fournit `<ViewTransition>` ; React Router 8 change de page dans une transition React et a déprécié son option `viewTransition`. Un seul composant (`PageTransition`) entoure le contenu des deux cadres (application, pages publiques).
- **Repéré par son chemin** (`key={pathname}`, `default="none"`) : seul un vrai changement de page s'anime. Une mise à jour de la même page (filtres de l'adresse, données, clic sur l'écran déjà ouvert) ne déclenche aucune transition. Sinon, le navigateur retarde la mise à jour d'une image, et une saisie faite pendant ce délai se mêlait à la navigation (trouvé par le parcours réel de l'historique).
- **Élément partagé** : le nom d'un instrument (écran Marchés) et le titre de sa fiche portent le même nom de transition.
- Repli : un navigateur sans View Transitions change de page sans transition.

## D3 — Accessibilité et performance vérifiées dans un vrai navigateur

- Contraste jugé sur l'état stable : le contrôle axe-core partagé (`e2e/accessibility.ts`) attend la fin des animations finies.
- Parcours `e2e/motion.spec.ts` et `e2e/planet.spec.ts` : `document.startViewTransition` appelé à la navigation ; rien ne bouge avec `reducedMotion: reduce` ; aucune tâche longue de plus de 50 ms ni aucun décalage de mise en page pendant les animations, mesurés par `PerformanceObserver` (types `longtask` et `layout-shift`).

## D4 — « La planète des marchés » : données

- **Coordonnées** : la ville de chaque place, prise dans Natural Earth « Populated Places » 1:10m v5.1.2 (domaine public), relevée le 29/10/2026 et citée (`data_sources.NATURAL_EARTH`) ; migration `0018`. Les marchés de gré à gré n'ont pas de lieu unique : pas de coordonnées, montrés sous la carte.
- **Instrument repère** de chaque place : son indice s'il est au catalogue, sinon son principal instrument (`reference_symbol`).
- **Route publique** `GET /api/v1/market/public/places` (gateway, market-engine) : la page d'accueil est ouverte à tous. Elle ne donne **que des faits publics** — ville, coordonnées, fuseau, état de la séance calculé sur les horaires publiés, instrument repère (symbole et nom) — et **aucun prix** : les cotations restent réservées aux utilisateurs connectés (sécurité, et conditions des fournisseurs, ADR-010). Test : seule cette route est ouverte au gateway, les chemins voisins demandent un jeton.
- **Temps réel** : la carte est relue au prochain changement d'état annoncé par le serveur (sinon chaque minute), comme l'horloge de séance ; la variation du jour vient des cotations poussées par WebSocket. Une seule connexion temps réel pour toute la session, ouverte dans les fournisseurs de l'application : passer d'une page publique à l'application ne la coupe plus.

## D5 — « La planète des marchés » : dessin et interaction

- **SVG** plutôt que Canvas : 13 villes et quelques arcs ; le SVG est net à toute taille, se colore par les tokens du thème, s'imprime ; pas de boucle de dessin.
- **Projection Equal Earth** (d3-geo) : surfaces justes, forme familière. Terres de Natural Earth 1:110m (world-atlas, 55 Ko, chargées avec la carte seulement). Graticule de 10° : la « grille de terminal ».
- **Nuit** : disque de 90° autour du point opposé au soleil (formules de la NOAA, testées sur les solstices, les équinoxes et l'équation du temps). Ce n'est pas un chiffre affiché.
- **Villes** : les places sont regroupées par ville (New York : NYSE, Nasdaq, ICE…) ; une ville s'allume dès qu'une de ses places ouvre. Lueur **ambrée** (l'accent « signal », la lumière de *Floorlight*), distincte du vert sémantique « en séance » des badges, qui reste utilisé dans le détail. La forme dit l'état : pleine avec sa lueur, anneau pointillé, creuse.
- **Interaction** : en Europe et en Asie, les villes sont à quelques pixels l'une de l'autre ; des cibles cliquables sur la carte se chevaucheraient (WCAG 2.5.8). Le pointeur désigne donc **la ville la plus proche** sur le dessin, et le clavier passe par **la liste des villes** (boutons) ; les deux mettent à jour le même détail. Le dessin est résumé pour les lecteurs d'écran (`role="img"`), et le **tableau des places** donne tout sans lui.
- **Aucun saut** : le squelette a la forme de la planète (carte 2:1, détail, liste, lignes du bas) ; sur grand écran, le détail prend la hauteur de la carte et défile.
- Écarté : un globe en 3D (interdit par docs/02 §6, et une moitié du monde cachée) ; Canvas (net seulement après réglage de la densité de pixels, couleurs à relire à chaque thème) ; des étiquettes sur chaque ville (illisibles en Europe).

## D6 — Tableau de bord vitrine (UI-02)

- **En-tête** (pas un widget : il est toujours là pour qui gère un portefeuille) : valeur totale qui défile jusqu'au chiffre exact de l'API à chaque cours ; variation du jour ; mini-courbe des 30 derniers jours ouvrés ; heure, places ouvertes et mode des données. Sans portefeuille à gérer (analyste, formateur), l'en-tête ne montre que la séance.
- **Variation du jour** : la période « 1 jour » de la performance, calculée par le serveur (F-PRF-02), avec son montant (`valueChange`, ajouté au contrat) en plus du pourcentage. Écarté : la somme, sur les positions, de quantité × (cours − clôture de la veille) — juste pour une position détenue depuis la veille, fausse pour un achat du jour (il montrerait un gain que l'utilisateur n'a jamais eu). La courbe valorise l'état de fin de journée : un achat du jour ne bouge pas la valeur, ses frais si. Elle est relue chaque minute ; la valeur totale, elle, suit chaque cours.
- **Widgets** : cinq nouveaux codes côté serveur (planète, répartition, risque, positions en direct, actualités des positions) ; la planète en tête de la disposition par défaut de chaque rôle. Pour un trader, « Marchés en direct » (code `NEWS`, « Que se passe-t-il sur les marchés ? » : places, plus fortes variations, derniers titres) vient juste après : c'est la carte qui lui sert le plus (demande de l'utilisateur, 30/10/2026). Le titre de chaque widget est la question à laquelle il répond (docs/02 §5) ; le nom court du serveur reste celui de la liste « Widget à ajouter ».
- **Grille** : deux colonnes sur grand écran ; un widget prend toute la ligne (cartes, courbes, tableaux) ou une demie (listes courtes). L'ordre affiché est celui de l'utilisateur : pas de remplissage automatique des trous (`grid-auto-flow: dense`), qui ferait différer l'ordre visuel de l'ordre de lecture et de tabulation (NFR-02).
- **Attente honnête** : tant que la liste des portefeuilles n'est pas arrivée, l'en-tête et les widgets du portefeuille gardent leur place (squelettes) ; « aucun portefeuille » n'est dit qu'une fois la liste reçue (erreur trouvée par les tests de l'écran, corrigée).

## D7 — Feu de risque du portefeuille tel qu'il est (RSK-01)

- `GET /api/v1/portfolios/{portfolioId}/risk-light` : les limites du feu d'un ordre, mesurées sur la composition du moment (chaque instrument, chaque classe, chaque devise étrangère, la VaR si market-engine la mesure) ; même score (F-RSK-11), mêmes couleurs, trois raisons en langage simple. Rien n'est enregistré.
- Sans réponse de market-engine, le feu juge les parts seules et le dit (`isVarMeasured`) : pas d'erreur pour un widget qui peut encore être utile.
- Relu chaque minute et après chaque ordre, réinitialisation ou changement de limites.
- Écarté : le déduire des alertes ouvertes (elles ne disent rien d'une limite qui approche) ; l'enregistrer à chaque cours (la veille des alertes, RSK-04, le fait déjà pour ce qui dépasse).

## D8 — Actualités des positions

- La route des actualités accepte plusieurs instruments (`symbol=KO&symbol=AIR`, 50 au plus) : les titres qui concernent l'un d'eux, en une requête. Chaque titre porte déjà les instruments qu'il concerne ; l'écran montre ceux que l'utilisateur détient.

## D9 — Un chargement qui ne fait rien bouger (étape 2d)

Mesuré d'abord sur chaque écran (`e2e/screens.spec.ts`, décalages relevés dès le premier rendu, comme le CLS des Core Web Vitals), puis corrigé à la cause :

- **Polices préchargées** (`index.html`, `<link rel="preload">`) : les fichiers du premier écran partent avec le code ; le texte ne change plus de police sous les yeux. Vite donne au préchargement et à la feuille de style le même fichier.
  - **Révisé le 30/10/2026** (marge Lighthouse mobile sous charge, demande de l'utilisateur) : les polices sont déclarées dans `src/styles/fonts.css`, sur les fichiers de Fontsource (qui impose `swap` partout), jeux « latin » et « latin étendu » seulement.
  - **Préchargées, en `font-display: swap`** : les quatre faces du premier écran des pages publiques, relevées sur mobile et sur ordinateur. Ce sont Bricolage Grotesque (variable), IBM Plex Sans 400 et 500, IBM Plex Mono 400. `e2e/fonts.spec.ts` vérifie que la liste est exacte : rien qui manque, rien en trop.
  - **Les autres, en `font-display: optional`** : IBM Plex Sans 600, IBM Plex Mono 500 et le latin étendu. Chargées à leur premier usage, elles servent si elles arrivent dans les 100 ms ; sinon le texte garde la police de secours jusqu'au chargement suivant (elles sont alors en cache), sans jamais en changer.
  - **Prix accepté** : sur une première visite très lente, ces deux graisses peuvent rester dans la police de secours pendant cette visite. L'ancien refus de `optional` portait sur toutes les polices, celles du premier écran comprises ; il reste vrai pour elles.
  - **Mesuré** (Lighthouse 13.5.0, mobile ; ancienne et nouvelle version servies côte à côte et mesurées en alternance, sous la même forte charge de la machine, charge moyenne de 57 à 90) : avant 86 à 93 (médiane 92), après **93 à 94 (médiane 94)** ; FCP 2,2 → 2,1 s, LCP 2,9–3,0 → 2,8 s ; décalage 0.
  - Essayé : précharger moins (une ou zéro face) : un décalage réapparaît (0,003 à 0,004) et le premier affichage recule.
  - Deux titres d'étiquette (« Sommaire », colonnes de « Marchés en direct ») héritaient de la graisse 600 des titres, en police mono, quand toutes les autres étiquettes de ce style sont en 400 : ramenés à 400. C'était la seule raison de charger Plex Mono 500 au premier écran.
  - Toujours écarté : des polices de secours aux mesures ajustées (à recalculer à chaque version des polices, et un léger décalage reste).
- **Le cadre attend la première réponse du profil** (`AppShell`) : sans lui, les permissions sont inconnues, et navigation, bandeau des cotations et horloge apparaissaient après coup en poussant toute la page (0,05 à 0,17 de décalage). Seulement la *première* réponse : une relecture du profil le remet en attente, et démonter le cadre à chaque relecture relançait la lecture sans fin (boucle trouvée par le test « profil impossible à lire », corrigée avant d'être livrée).
- **Squelettes à la taille de ce qu'ils remplacent** (bandeau des cotations, en-tête du tableau de bord, version de la plateforme), et **jamais plus larges que leur conteneur** (`Skeleton` : `max-w-full`) : un squelette de 256 px débordait d'un écran de 320 px pendant le chargement (la CI de la tranche 2c l'a vu à 390 px, sur le tableau de bord).
- **Tableaux** : la zone qui défile est atteignable au clavier (`tabIndex=0`, groupe nommé par la légende du tableau) ; sans lien ni bouton, un tableau long ne pouvait pas défiler au clavier (WCAG 2.1.1, journal d'audit).
- **Contrôles** : sur les 18 écrans, en sombre et en clair : WCAG 2.2 AA ; pendant 1,5 s d'animations en direct, aucune tâche longue de plus de 50 ms et aucun décalage ; au chargement, décalage cumulé au plus 0,1 (seuil « bon » des Core Web Vitals ; relevé : 0,036 au plus, sur l'écran Trader) et nul sur les pages publiques. L'affichage mobile est observé à chaque image pendant le chargement, plus seulement à la fin.

## D10 — Les cotations se dessinent sans bloquer le navigateur (rendu concurrent)

- **Constat** (CI de `4ec2116`, contrôle de tous les écrans) : une tâche de 55 ms pendant les animations en direct, sur la machine de la CI ; passé à la relance. Reproduit en local, processeur ralenti 6 fois et places ouvertes (comme en CI), avec l'API *Long Animation Frames*, qui nomme le script en cause : 3 à 7 images bloquées par écran, jusqu'à 117 ms, toutes dans le traitement d'un lot de cotations. Cause : Zustand (comme tout magasin lu par `useSyncExternalStore`) redessine ses abonnés **d'un seul tenant** ; le bandeau (124 éléments), le tableau des Marchés (62 lignes) et la planète (géométrie recalculée) étaient redessinés à chaque lot, dans la même tâche.
- **Correction** : ces composants s'abonnent une fois à leurs cotations et passent la valeur **différée** (`useDeferredValue`) à leurs enfants coûteux, mémorisés (`memo`) : le rendu urgent est presque vide, et React redessine les enfants en arrière-plan, en tranches de quelques millisecondes qu'il interrompt pour laisser passer chaque image. Le magasin ne copie plus sa table qu'une fois par lot (au lieu d'une fois par cotation). Résultat, dans les mêmes conditions : **aucune image bloquée**.
- Écarté : relever le seuil de 50 ms ou mesurer moins longtemps (règle d'or 12) ; espacer les cotations (le direct est l'objet de l'écran) ; découper les lots en paquets (les composants abonnés à tout le catalogue se seraient redessinés plusieurs fois par seconde).

## D11 — Une tâche longue, c'est du travail de la page : mesurée en temps de processeur (étape 3)

- **Constat.** Après D10, le contrôle de tous les écrans passe en local, même avec le processeur ralenti 8 fois. En CI, il échoue encore de temps en temps, puis passe à la relance : 55 ms sur les Marchés, CI de `242bb1c`.
- **Hypothèse.** La machine de la CI a 2 processeurs pour une quinzaine de conteneurs. Le système y interrompt le navigateur : la durée réelle d'une tâche s'allonge sans que la page travaille plus. Avant de toucher au critère, il fallait la preuve.
- **Preuve.** Le contrôle relève, pour chaque tâche du fil principal, sa durée réelle (`dur`) et son temps de processeur (`tdur`), par la trace de Chromium (`rendering.ts`). Une tâche occupée de 80 ms donne bien 80 et 80. CI de `3823719` :
  - 1er essai, écran Marchés (sombre) : une tâche de **52 ms réelles pour 16 ms de processeur**. La page a travaillé 16 ms ; le navigateur a attendu son tour pendant 36 ms ;
  - relance : l'API Long Tasks signale une tâche longue, mais la trace ne montre aucune tâche de plus de 50 ms, ni en durée réelle ni en processeur.
- **Décision.** Une tâche longue est une tâche de **plus de 50 ms de processeur** de la page, sur son fil principal. C'est ce que vérifient les contrôles d'animation (`motion.spec.ts`, `planet.spec.ts`, `screens.spec.ts`). Le seuil (50 ms, RAIL) et la durée observée restent les mêmes. Les durées réelles (API Long Tasks et trace) accompagnent chaque échec.
- **Pourquoi ce n'est pas affaiblir le contrôle** (règle d'or 12) : il mesure maintenant exactement ce qu'il vise, le travail de notre code. Un vrai défaut, comme les 117 ms de D10, consomme du processeur : il échouerait toujours.
- Écarté : relever le seuil ; garder la durée réelle et compter sur la relance (un contrôle qui échoue au hasard n'apprend rien) ; désactiver le contrôle en CI.

## D12 — Le menu latéral passe au-dessus du contenu (WCAG 2.5.8)

- **Constat.** Le parcours réel du risque a échoué une fois au contrôle d'accessibilité : le lien « Tableau de bord » du menu latéral jugé « partiellement masqué (plus petit espace : 223 px sur 3 px) » par un lien du bandeau des cotations.
- **Cause, reproduite à coup sûr.** Le bandeau rogne ses liens à son bord gauche, mais la boîte d'un lien presque sorti s'étend sous le menu. Le bandeau, animé et placé après le menu dans la page, est peint au-dessus de lui. Pour quelques images par cotation, un lien invisible recouvrait donc le lien du menu. Parcours `e2e/realtime.spec.ts` : la piste est figée là où le lien le plus large n'a plus que 6 px visibles. Il échoue sans la correction et passe avec.
- **Décision, en deux parties :**
  - le menu latéral prend une couche au-dessus du contenu (`z-20`), comme le bouton Pause du bandeau (`z-10`). Les fenêtres et bulles, rendues en dehors (portails, `z-40` et plus), restent au-dessus de tout ;
  - sur ce seul changement, le même parcours a montré l'envers : le lien presque sorti, recouvert par le menu et le bouton Pause, devenait lui-même une cible de 6 px. Un lien de bandeau à moitié visible est une mauvaise cible dans tous les cas. Seuls les liens **entièrement visibles** dans le bandeau restent donc cliquables et focalisables ; les autres reçoivent `inert` le temps d'entrer ou de sortir (`useOnlyFullyVisibleLinks`, `IntersectionObserver` sur la zone du bandeau). Cela vaut aussi pour le défilement à la main (pause, moins d'animations).
- **Test** : le parcours vérifie que le lien presque sorti est `inert` et que axe ne relève rien.
- Écarté : figer les animations infinies pendant le contrôle (il ne verrait plus ce que voit l'utilisateur) ; rendre tous les liens du bandeau non cliquables (on clique une cotation pour ouvrir sa fiche).

## D13 — Le bandeau ne saute pas quand l'origine d'un prix change

- **Constat.** Le contrôle de tous les écrans a relevé un petit décalage (0,00001) pendant les animations de l'écran Portefeuille. La mesure nomme maintenant chaque élément qui bouge, avec ses positions avant et après : la cotation CAT du bandeau est passée de 162,6 à 206,4 px de large. Son badge d'origine (« Simulé » en repli, ou en attendant la première cotation réelle) était apparu, et la suite du bandeau avait sauté de 44 px.
- **Décision.** Dans le bandeau, la marque d'origine occupe une place de taille fixe, présente même sans marque. Elle est compacte : l'icône seule, le libellé lu par les lecteurs d'écran et affiché au survol. Le tableau des Marchés et les fiches gardent le badge complet. Test : `QuoteSourceMark.test.tsx`.
