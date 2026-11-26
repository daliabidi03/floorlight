# ADR-108 — Stabiliser Floorlight avant la soutenance (EXT-241)

- **Statut :** accepté le 25/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-25-ext241.md`](../demandes/2026-11-25-ext241.md) : « si un choix est ambigu, prends la décision la plus prudente, note-la dans l'ADR et continue »).
- **Exigence :** EXT-241 (visite complète, corrections, performance sous charge, composants communs, preuve finale, démonstration). Aucune fonctionnalité nouvelle.
- **Prolonge :** ADR-034 (valeurs de marché, règle d'or 19), ADR-043 (registre des places), ADR-032 (vérification locale), ADR-107 (corrections de l'audit EXT-238).
- **Numéro :** ADR-108 est le premier numéro libre (ADR-107 est le dernier).

## Contexte

La visite de la partie A ([`docs/audit/ext241/visite.md`](../audit/ext241/visite.md)) relève ce qu'un jury verrait comme faux, incohérent ou technique. Plusieurs écarts viennent de ce que deux pages ne comptent pas la même chose sous le même mot, ou reprennent tels quels des noms de sources anglaises.

## D1 — « Places » : un seul nombre ; la planète compte des « marchés » (V-01)

Constat : l'accueil et « Découvrir » disaient « 71 places », la page des places « 62 places ». Les deux sont justes, mais ne comptent pas la même chose :
- 62 = les places boursières du registre ISO 10383 qui ont des données (page « Places boursières du monde ») ;
- 71 = les marchés du catalogue : ces bourses (Bombay en a deux, réunies en un seul marché), plus 10 marchés hors bourse ou de contrats à terme (changes, emprunts d'État de gré à gré, bons du Trésor tunisiens, pupitres de l'ICE et du CBOT).

Options : (1) un seul nombre partout ; (2) garder les deux nombres sous deux mots, avec une phrase qui explique ; (3) changer le registre pour y faire entrer les marchés hors bourse.

**Choix : (1) pour le mot « places », (2) pour la planète.** Le mot « places » désigne partout les places boursières du registre : l'accueil, « Découvrir » et les « Sources » lisent le même nombre que la page des places (`/public/figures` compte désormais le registre public). La planète et l'horloge de séance, qui comptent aussi les changes, les emprunts d'État et les contrats à terme, disent « marchés » (l'horloge le disait déjà : « 14/71 marchés ouverts »). La page des places dit en une phrase ce que la planète ajoute. (3) est écarté : un marché de gré à gré n'a pas de code MIC et n'est pas une place.

Les places ouvertes suivent le même partage : « marchés ouverts » sur la planète, « places ouvertes » sur la page des places.

## D2 — Un seul nom par place, des villes en français (V-02, V-04)

Le registre reprenait les noms de la liste ISO 10383 : villes en anglais, ancien nom d'Astana (« Nur-Sultan »), nom du groupe à la place de celui de la bourse (« Intercontinental Exchange, Inc. » pour le NYSE, « Japan Exchange Group, Inc. » pour Tokyo), casse de la liste (« Bolsa DE Madrid », « nuam exchange »).

**Choix : une migration de données (market-engine, 0055)**, la plus prudente :
- chaque ville prend son nom français d'usage (Lisbonne, Varsovie, Copenhague, Astana…), dans le registre et dans les places du catalogue venues du registre ;
- chaque place prend un seul nom : celui du catalogue quand elle y est (le nom que montrent déjà Marchés, la fiche et le Trader), sinon son nom officiel écrit proprement ; les trois places de nuam deviennent « Bourse de Bogota (nuam) », « Bourse de Lima (nuam) », « Bourse de Santiago (nuam) » ;
- une valeur changée entre-temps par un administrateur n'est pas touchée (seul l'ancien texte exact est remplacé) ; la migration se défait ;
- le nom ISO reste dans `iso_name` et la source le cite toujours.

Le fichier `alembic/data/places_du_monde.json` n'est pas réécrit : il garde la liste telle que publiée, et 0055 s'applique après 0046 et 0049 sur une base neuve.

## D3 — Un fuseau se lit en clair (V-03)

« America/Argentina/Buenos_Aires » est un identifiant technique. Partout où un fuseau est montré (tableau et fiche des places, horaires de séance), il devient « UTC−3, heure normale d’Argentine » : le décalage du jour (heure d'été comprise) et le nom que le navigateur donne en français (`formatTimeZoneName`). L'export CSV suit le même texte, et l'état d'une place y est écrit en français.

## D4 — « Ouverts maintenant » (V-06) : expliqué, gardé par la démonstration

Le 1 056 observé est exactement le nombre d'instruments négociables du catalogue : c'est ce que le serveur compte quand les horaires de séance sont ignorés, ce que fait une série réelle (mode de test des parcours, ADR-032). Hors série, la valeur est stable (569 à 1 s et à 6 s le 25/11, visite). Pas de correction de l'écran ; `task demo:check` vérifie que les horaires sont appliqués avant une démonstration, et la liste de contrôle interdit une série pendant la soutenance.

## D5 — Un classement d'obligations le dit, même vide (V-10)

Le calcul était juste : un visiteur ne voit bouger que les obligations calculées sur les courbes officielles (29 le 25/11), toutes en hausse ce jour-là. Mais « Plus fortes baisses : aucune baisse mesurée aujourd'hui » laissait croire au marché entier. Le titre et la phrase vide se fondent désormais sur les deux listes ensemble : « Plus fortes baisses des obligations · Aucune obligation mesurée en baisse aujourd'hui. »

## D6 — « Exécution simulée », jamais « Simulé », sur un portefeuille (V-12)

Les portefeuilles, leur page, l'historique et l'Arène portaient le badge « Simulé », dont le terme du glossaire est « prix simulé ». Or leurs valeurs viennent des cours du moment, réels différés pour la plupart. Ce qui est toujours simulé, c'est l'argent et l'exécution : ces quatre écrans prennent le badge « Exécution simulée » déjà utilisé par le Trader et les Stratégies. Le carnet d'ordres, lui, reste « Simulé » (ses prix le sont).

## D7 — Un chiffre ne se montre qu'une fois juste (V-08, V-11)

- Un compteur de l'accueil garde sa valeur exacte jusqu'à l'apparition de son bloc ; il ne part de 0 qu'à ce moment, et seulement sans « moins d'animations ». Avant, la page lue sans défilement (capture, lecteur, robot) disait « 0 instruments ».
- « Mes analyses » ne montre le nombre d'analyses qu'une fois toutes les listes permises lues (ou en échec) : « Lecture de toutes vos analyses… » d'ici là. Avant, il passait de 3 à 5 sous les yeux.

## D8 — Le nom lu d'un lien commence par son texte visible (V-13, V-14)

Le lien d'une notification se lisait « Trader · Vous · Achat de 5 AAPL… · 14:05 » alors qu'il montre « Achat de 5 AAPL… » (axe : `label-content-name-mismatch`, WCAG 2.5.3). Il se lit désormais « Achat de 5 AAPL… · Trader · Vous · 14:05 ». Les tableaux qui défilent dans une partie de scénario (téléphone) deviennent des régions nommées, atteignables au clavier.

## D9 — Les erreurs se disent en français simple, la référence se copie (V-17, V-18)

Sans explication du serveur, l'écran disait « La requête a échoué (code 504). Réessayez. » et montrait l'identifiant de corrélation (un UUID). Désormais : la cause en mots (« Le service a mis trop de temps à répondre », « momentanément indisponible », « trop de demandes à la fois »), jamais de code HTTP, et un bouton « Copier la référence pour le support » qui garde l'usage de l'identifiant (retrouver les journaux) sans l'afficher. La page de supervision de l'administrateur garde ses références : c'est un outil d'exploitation.

## D10 — Un 504 sur le renouvellement ne déconnecte plus (V-16)

Toute réponse non réussie de `/auth/refresh` fermait la session et effaçait son indice. Seuls 400, 401 et 403 disent que la session n'existe plus. Une réponse passagère (5xx, 429) est réessayée deux fois (0,3 s, 0,9 s) ; sans succès, la session est suspendue, son indice gardé : un rechargement la reprend. Une absence totale de réponse (réseau coupé, page rechargée) n'est pas réessayée ici, pour garder la coordination entre onglets telle qu'elle est testée.

## D11 — Sous charge : des logos en cache partagé, un seul calcul à la fois (AUD-11, AUD-21)

- **Logos** : servis à `/logos/{symbole}` par Nginx depuis un cache partagé (1 jour, verrou de cache), qui relaie au gateway la route publique au premier passage seulement. Ils ne passent plus par le quota par adresse IP du gateway (une classe derrière un même NAT) et ne comptent plus parmi les requêtes `/api`. La route publique `/api/v1/market/public/logos/{s}` reste (c'est elle que Nginx relaie). Option écartée : retirer la route du limiteur du gateway, qui l'aurait laissée sans protection.
- **Signaux de l'IA** : le cache de 10 minutes existait, mais trente demandes simultanées sur un même instrument relançaient chacune le calcul (Isolation Forest et LIME) : un verrou par instrument fait attendre les suivantes, deux instruments se calculent en parallèle.
- **Courbe de performance** : core-api garde une minute la courbe d'une requête identique (mêmes états de fin de journée, même devise, même capital de départ) et n'appelle market-engine qu'une fois à la fois pour elle. Un nouvel ordre change la requête, donc la courbe. Option écartée : un cache « par jour », qui aurait figé la dernière clôture de la journée.
- **Tableau de bord** (AUD-13) : la seconde rangée (valeur du portefeuille, répartition, carte des variations) se lit à l'approche, comme les autres sections différées de l'application ; le premier écran n'envoie plus que ses propres requêtes. Les parcours qui lisent cette rangée la font d'abord défiler. Option écartée : regrouper les lectures dans un point d'API « tableau de bord », nouvelle API hors du périmètre d'une stabilisation.
- **Renouvellement de session** : voir D10 ; il fait partie de la tenue sous charge (un 504 passager ne déconnecte plus).

## D12 — Composants communs (partie D)

- **Bouton désactivé** : contour pointillé et texte atténué, sans fond plein ; il ne se lit plus « actif assombri ».
- **Champs et listes déroulantes** : 16 px sur téléphone seulement (Safari ne zoome pas), 14 px dès 640 px.
- **Graphique des bougies** : ses couleurs et sa police sont lues sur `<body>`, où l'application pose ses jetons ; lues sur `<html>`, elles étaient celles de la partie publique (fond gris, police de repli).
- **Explication d'une décision** : barres neutres en deux teintes de la palette des séries (plus de gris « désactivé »), axe zéro marqué, contributions toujours signées.
- **Tableaux** : un tri initial marqué sur sa colonne (Suivi des apprenants : le plus récemment actif en tête) ; titres de colonnes de texte sur une ligne.
- **Deux bulles d'aide côte à côte** : 16 px entre elles, leurs zones de 40 px ne se chevauchent plus (axe `target-size`).
- **Ligne choisie d'un tableau** : le filet vert est posé par le tableau au bord de sa première cellule, et le fond couvre aussi la colonne figée ; posé par l'écran dans la cellule, il flottait à 8 px du bord (Mes analyses).
- **Dictionnaire des colonnes** (Mes analyses) : le volet replié commun et sa flèche, plus le triangle du navigateur.
- **Nombres de la fiche du modèle** : « 40 000 pas d'entraînement », milliers séparés (Agent IA, duel des scénarios) ; la graine reste un code.
- **Lecture de la demande** : « journal » et « filtres » ne sont nommés ni dans le rapport EXT-239 § 7 ni dans le rapport EXT-236-R2 § 11. Choix le plus prudent : « journal » désigne les tableaux de type journal (tri initial, titres sur une ligne, ligne choisie), « filtres » la barre de filtres et le dictionnaire de Mes analyses. Rien d'autre n'est changé dans ces composants.
- **Critique n° 3** (captures seules, deux itérations) : colonne de phrases de 16 rem au moins dans un tableau ; fondu au bord des onglets cachés ; graduations des graphiques en 12 px ; filet et fondus de la barre latérale ; barre du haut où la recherche cède la place à l'emplacement (V-15) ; résultat d'une prédiction en tête de son aperçu ; action principale de l'Arène sur toute la largeur sous 1 024 px. Gardés, avec raison : la configuration de l'Agent IA en tête sur une colonne (décalage de 0,338 mesuré quand elle bougeait), le lien d'en-tête « Salle des jeux » (emplacement commun), les cadres du résumé de Mes analyses.
- **Gardés, hors application** : le schéma de « À propos » (texte en 11 px dans un dessin mis à l'échelle, page publique gardée identique) ; la pastille du nombre de notifications (10 px, masquée aux lecteurs d'écran, le nombre est dans le nom de la cloche).
- **Gardé** : l'échelle de la courbe de l'Agent IA (80 à 140 pour des valeurs de 96 à 140) suit les nombres ronds du graphique commun, utilisé par toutes les courbes ; la changer pour une page déplacerait toutes les autres.

## D13 — Ce que le regard neuf a fait changer, et ce qu'il n'a pas fait changer

Le sous-agent « membre du jury » (captures et textes seuls) a relevé 48 points ; chacun a été vérifié avant d'être corrigé ou classé (registre, V-25 à V-48). Choix faits :

- **Corrigés** : les statistiques s'ouvrent sur les clients réels (V-26, « Tous les clients » comptait les comptes des parcours) ; une ligne « À retenir » ne montre jamais une annonce sans sa réponse (V-28) ; la place de New York nomme l'indice qu'elle suit (V-29) ; la formule de la VaR montre le quantile exact, 1,64485 (V-32) ; « Cours : Or » (V-33) ; plus de référence interne à l'écran (V-35) ; libellés justes (V-36, V-38, V-40, V-41, V-43, V-45) ; « À venir » sans publication déjà sortie (V-44).
- **Vérifiés justes** (V-25, V-27, V-31) : le rang (lu à 9 minutes d'écart, deux participants à égalité), la VaR d'une ligne au-dessus de celle du portefeuille (quantités d'aujourd'hui aux prix passés), le bêta négatif de Coca-Cola (recalculé à la main : −0,216).
- **Gardés, règle D0** (V-37, V-48) : la mention « Hypothèse à valider par l'encadrant » (EXT-17) et la ligne « À quoi sert cette page » (EXT-62) sont des exigences de demandes précédentes ; seule leur forme pourrait changer.
- **Laissés ouverts, avec raison** : un indice en points plutôt qu'en devise (V-34, touche toutes les listes de cours), la provenance par instrument sous le graphique (V-46), les sessions accumulées des comptes de démonstration (V-30, à fermer depuis le profil la veille), le vocabulaire Trader / Apprenant / client (V-42, à expliquer à l'oral).

## D14 — Vérifier une PR sur une machine chargée

`task check` construit toutes les images à la fin : avec 12 Go libres, les images d'IA (2,6 Go chacune) ne tiennent pas en même temps. Chaque PR passe donc lint, types, tests unitaires et d'intégration et parcours d'interface (`task lint`, `typecheck`, `test`, `test:e2e`), puis ses seules familles d'images sont construites une à une, au-dessus de 10 Go libres, avec `docker builder prune -f` entre deux (règle de la journée du 12/11/2026, appliquée la nuit pour la même raison de disque). La série réelle complète, la garde de provenance et Lighthouse suivent sur la plateforme mise à jour, comme le demande ADR-032.

## D15 — La règle n° 1 de nouveau tenue sur la Formation (régression d'EXT-239)

Les vérifications de la première PR ont trouvé 13 audits de densité en échec, reproduits tels quels sur `main` (PR n° 104) : Académie, Arène (concours, défis, classement d'un concours) et Salle des jeux dépassaient 120 mots au premier écran ou des phrases de 15 mots, et deux textes se chevauchaient dans la Salle des jeux à 768 et 390 px (un résumé coupé à deux lignes dont la troisième ligne, cachée, passait sur « Perte maximale autorisée »). Corrigé à la cause, sans retirer ce qu'EXT-239 a demandé (règle D0) :

- **Volets repliés**, forme déjà employée pour « Comment apprendre ici » (EXT-113) : « Réussir un niveau » (Salle des jeux) et « Calcul du score » (Arène). Leur contenu est entier, ouvert d'un clic ou au clavier.
- **Résumé d'un niveau verrouillé** affiché en entier, plus jamais coupé.
- **Phrases raccourcies** ou coupées en deux ; la règle des badges derrière ⓘ.
- **Résumés écrits par le serveur** (leçons, parcours, fiches) marqués comme contenu, comme le prévoit ADR-065 D4.

Option écartée : relever le budget de 120 mots ou exclure ces pages de l'audit, ce qui aurait affaibli un contrôle.

Le corpus de Dali de `main` n'avait pas non plus l'ADR-106 (`test_dali_corpus` en échec sur `main`) : régénéré, l'évaluation de Dali reste au-dessus de ses seuils.

## D16 — Une transaction ne tient jamais une connexion pendant un appel à un autre service (AUD-21)

La mesure « avant » (30 sessions, 5 minutes) a montré le pool de PostgreSQL de core-api plein (10 actives, 30 à 35 en attente) et 76 réponses 500 sur des pages sans rapport : la performance d'un portefeuille lisait la base puis appelait market-engine **dans la même transaction**. La base est désormais lue dans une transaction courte, et market-engine est appelé après. Option écartée : agrandir le pool, qui aurait seulement déplacé l'attente vers PostgreSQL.

La lecture courte est **répétable** (`REPEATABLE_READ`) : le journal, les positions et le réalisé décrivent le même état même si un ordre passe entre deux requêtes. En lecture seule, PostgreSQL ne refuse jamais une telle transaction (relecture n° 2).

**Limite connue, gardée** : le rapport hebdomadaire est produit dans une transaction d'écriture du module `reporting`, qui englobe la lecture de la courbe ; la connexion y reste tenue pendant l'appel à market-engine. Ce chemin est rare (une production par portefeuille et par semaine, puis le rapport est rangé) et hors du parcours sous charge. Le restructurer toucherait un autre module juste avant la soutenance : noté au rapport comme point ouvert.

## D17 — Le catalogue complet attend le premier affichage, sauf pour écrire un prix (AUD-12)

Sur Marchés, l'élément le plus grand (le texte d'en-tête) est peint en 0,4 s, mais Lighthouse le comptait à 3,9 s sur téléphone : la liste de suivi de la barre latérale et les logos lisaient le catalogue complet (plus de 1 000 instruments, 390 Ko, jamais en cache) avant ce premier affichage, et le réseau simulé de Lighthouse l'ajoutait au temps du plus grand affichage. Le catalogue est désormais lu une image après le premier affichage (`useHasPainted`, le schéma d'EXT-233).

Deux exceptions, pour que rien ne change sous les yeux : le pas de cotation et le fournisseur d'un cours (positions, journal, ordres) sont lus sans attendre, et une liste de suivi ne montre un cours qu'une fois son pas connu (un squelette en attendant : « 1,08 » ne devient pas « 1,0832 »). Option écartée : un catalogue réduit, qui aurait demandé un nouveau contrat d'API (aucune fonctionnalité nouvelle).

Sur le tableau de bord, l'attente du premier écran avant d'observer les blocs différés est bornée à 2 s, et un bloc en attente montre un squelette : sous charge, une lecture lente ne laisse plus une zone vide (relecture n° 2).

Deux défauts du report du tableau de bord, trouvés par la mesure à 390 px et corrigés : au premier rendu, aucune lecture n'est encore partie, et « plus aucune lecture » était vrai d'emblée (le compte n'est cru qu'une fois l'écran peint) ; la période par défaut n'étant jamais vide, le bloc de la courbe se croyait toujours demandé par le lien (seul « ?periode= » le demande). Le premier écran d'un téléphone passe de 14 à 13 requêtes ; la cible de 10 n'est pas atteinte, car les 13 lectures restantes servent toutes un élément visible tout en haut (décision : ne rien retirer, règle D0 ; pas de nouvelle route d'agrégation).


## D18 — La preuve finale, sur machine calme, et ce qu'elle a trouvé

- **Ordre** : une série complète d'un seul tenant, puis Lighthouse page par page, les requêtes par rôle, l'audit du site et l'évaluation de Dali, chacun lancé sous une charge de 4 sur 1 minute. Résultat brut noté avant tout rejeu.
- **Machine partagée** : un autre projet a lancé un simulateur iOS pendant les mesures (charge 235). Les mesures ont été arrêtées, puis reprises au calme. Le tableau de bord et Mes analyses, mesurés sous une charge montante, ont été remesurés. Les deux valeurs sont écrites dans le rapport.
- **Défaut trouvé** : le décalage de mise en page de l'Arène (0,102). Le bandeau « Ma participation » arrivait après le squelette de la liste et la poussait. Sa place est désormais réservée pendant la lecture, à sa hauteur selon la largeur : 0,001 mesuré ensuite. Corrigé dans une dernière PR, avec sa propre mise en ligne, sa série et Lighthouse, comme les autres.
- **Défaut trouvé** : `task demo:check` écrivait « ignorés » à côté d'un « ok » pour les horaires de séance ; le texte suit désormais le résultat.
