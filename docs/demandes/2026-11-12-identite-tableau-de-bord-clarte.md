# Demande de l'utilisateur du 12/11/2026 : identité unique, tableau de bord professionnel, clarté maximale

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.
> La « capture de référence jointe » du lot 2 n'est pas arrivée avec le message : le lot 2 suit les principes écrits ci-dessous.

```text
Nouvelle série : identité unique du site, tableau de bord de niveau professionnel, et
clarté maximale. Lis d'abord CLAUDE.md, le journal, docs/02 et l'ADR-063. Tu es
l'ingénieur senior : décide, construis, vérifie et avance sans t'arrêter jusqu'à la
dernière fusion. Mêmes règles que d'habitude : ADR, « Décisions prises à ta place »,
tests et commit séparés, 0 €, rien d'inventé, une seule série lourde à la fois.
Enregistre d'abord cette demande mot pour mot dans docs/demandes/ et ajoute les nouvelles
exigences à docs/01 (à partir du prochain EXT libre, avec mon autorisation explicite).

══ Contrainte : la professeure consulte le site jusqu'à lundi ══
En journée : task dev:web et tests ciblés. Mise en ligne de chaque lot comme pour l'accueil :
étiquette d'abord les images en service, construis pendant que les conteneurs tournent,
bascule seulement les conteneurs concernés (coupure de quelques secondes) et garde un
retour possible en une commande. Série complète des parcours réels : la nuit, entre 1 h
et 7 h.

══ Règle n° 1 : peu de texte, jamais serré ══
C'est le défaut principal du site aujourd'hui : trop de texte, serré, parfois chevauché.
- En-tête identique sur chaque page : un titre de 2 à 4 mots, une seule ligne « à quoi
  sert cette page » (12 mots au plus), et 3 actions principales au plus.
- Aucun paragraphe visible dans l'application. Libellés de 3 mots au plus, phrases de
  15 mots au plus, et 120 mots visibles au plus au premier écran (hors données des
  tableaux). Le reste va derrière ⓘ, « Comment c'est calculé » ou un volet repliable.
- Le chiffre ou le graphique qui répond à la question de la page vient en premier.
- De l'air : 16 px au moins entre deux blocs de texte, interligne de 1,4 au moins, aucune
  donnée sous 12 px.
- Tests automatiques sur toutes les routes, à 1440, 768 et 390 px, ajoutés à task check
  et bloquants : aucun chevauchement entre deux textes visibles (boîtes englobantes),
  aucun texte coupé (débordement caché, points de suspension sur un libellé clé), budget
  de mots du premier écran respecté, en-tête complet.

══ Lot 1 — Une seule identité, un seul thème par espace ══
1. Partie publique = registre de la nouvelle page d'accueil (Didone, fond plâtre, encre
   presque noire, accent doré, filets fins, aucun arrondi). Toutes les pages ouvertes
   depuis la barre de l'accueil passent dans ce registre : Découvrir, Marchés publics,
   Places, Académie publique, Sources, À propos, et aussi la connexion et l'inscription
   (page fixe, sans pied de page, formulaire et petite vidéo). En passant de l'accueil à
   une de ces pages, on doit sentir le même site.
2. Application (après connexion) = registre du tableau de bord du lot 2. Elle partage avec
   la partie publique le logo, l'accent doré et la police des titres, pour que tout le
   site reste une seule famille.
3. Retire les boutons de mode sombre et de mode clair partout. Chaque espace a un thème
   fixe : clair pour la partie publique, sombre pour l'application. Retire aussi la
   synchronisation du thème et ses tests devenus inutiles, puis mets à jour docs/02 et
   CLAUDE.md §12 (protection levée puis remise). Vérifie d'abord le sujet officiel (PDF) :
   s'il exige le choix du thème, dis-le-moi dans le résumé et ne garde ce choix que dans
   le profil.
4. Dali et la cloche des notifications n'apparaissent que dans l'application, jamais sur
   l'accueil ni sur les autres pages publiques.

══ Lot 2 — Le tableau de bord (capture de référence jointe) ══
Reprends les PRINCIPES de la capture, jamais son nom, ses textes, ses données, son avatar
ni ses éléments crypto :
- Fond presque noir, cartes à peine plus claires, bordures fines (1 px), grands rayons
  (16 à 20 px), aucune ombre lourde. Un seul accent doré ; vert et rouge seulement pour
  les gains et les pertes. Grands chiffres avec décimales atténuées.
- Barre latérale : logo et devise courte, recherche en pilule, entrées en petites
  majuscules, l'entrée active dans une pilule claire, des groupes titrés. En bas, une
  liste de suivi compacte (logo, symbole, prix, variation) avec de vraies données.
  Repliable.
- Icônes de la barre latérale : remplace-les par de petites images en couleur, comme
  dans la capture. Un seul jeu cohérent, même taille (20 à 24 px), sous licence libre
  (par exemple Fluent Emoji 3D, licence MIT) ou des pictogrammes dorés dessinés en SVG.
  Choisis-le avec la critique indépendante, avec un nom accessible pour chacune et le
  crédit dans les sources.
- Barre du haut : puces en pilules (état du marché, mode des données, alertes), un seul
  bouton principal blanc en pilule, puis Dali, la cloche et le compte.
- Ligne de contexte : le portefeuille choisi avec ses badges (Exemple, Simulé…), puis des
  onglets soulignés.
- Rangée héros : une carte « Gain / perte » en fines barres verticales (or pour les
  gains, gris pour les pertes), le feu de risque en pilule lumineuse et 4 valeurs clés.
  À côté : la valeur du portefeuille en très grand, sa variation, une courbe fine sur une
  grille pointillée avec réticule, et les périodes 1J, 1S, 1M, 3M, YTD, 1A, 5A, Tout.
- Bande de 6 à 8 indicateurs séparés par des filets : libellé court avec ⓘ, grand
  chiffre, petite variation, mini-graphique en barres.
- Tableau d'historique : recherche, chiffres alignés à droite en police mono, Achat et
  Vente en petites pilules vertes et rouges, résultat coloré.
- Sur téléphone : un dock flottant en bas (5 icônes et la recherche).
- Applique ensuite ce cadre (barre latérale, barre du haut, en-tête, cartes,
  indicateurs, tableaux) au tableau de bord d'administration puis à chaque page de
  l'application. Fais l'inventaire des routes avant, et coche-les toutes après. Rien de
  ce qui existe ne disparaît : ce qui sort du premier écran va dans un onglet ou un volet.

══ Lot 3 — Accueil : résumé des marchés et économie, et nouvelle image ══
1. Nouvelle section « Résumé des marchés », dans le registre de l'accueil, sur le principe
   d'une page de synthèse des marchés (sans rien copier) : grands indices en cartes (nom,
   valeur, variation, mini-courbe), plus fortes hausses et baisses, matières premières,
   devises et taux à 10 ans. Chaque valeur porte sa nature et son heure ou sa date.
   Respecte l'ADR-010 : ce qu'un visiteur n'a pas le droit de voir affiche « visible
   après connexion », jamais un prix inventé.
2. Nouvelle section « Économie » : inflation, taux directeur, chômage et croissance des
   grandes économies (États-Unis, zone euro, Tunisie…) et le calendrier macroéconomique.
   Sources officielles seulement (FRED, BCE, BCT, Banque mondiale…), avec la date et le
   lien de chaque valeur.
3. L'image à côté de « Quatre marchés, une seule salle » ne va pas : remplace-la par une
   image plus belle et plus professionnelle. Prépare 3 candidates (une capture soignée du
   nouveau tableau de bord, des photos sous licence libre), garde la meilleure avec la
   critique indépendante, et montre-moi l'avant et l'après en capture.

══ Lot 4 — Stress testing : qu'on comprenne enfin ce qu'il fait ══
C'est la partie la plus importante et elle n'est toujours pas comprise. En entrant, on
doit savoir en 5 secondes :
- ce que c'est, en une phrase : « On simule une crise sur une banque pour voir si elle
  reste solide » ;
- comment ça marche, en un schéma en 4 étapes : Banque → Crise (choc) → Effets sur ses
  indicateurs → Verdict ;
- le verdict d'abord : « Résiste » ou « Fragile », en grand, avec le chiffre clé avant et
  après (solvabilité, liquidité) et le seuil réglementaire bien visible ;
- un mode « Démo guidée » : un bouton lance un scénario prêt (par exemple une hausse des
  taux sur une banque du panel) et montre les 4 étapes une par une, avec une phrase
  courte à chaque étape ;
- le détail (variables, formules, sources, modèles) reste disponible derrière ⓘ et les
  volets, jamais au premier écran.
Fais tester cette page par la critique indépendante avec une seule question : « Après
10 secondes, peux-tu dire ce que fait cette page ? »

══ Vérification ══
Skills frontend-design, ui-ux-pro-max et taste-skill. Boucle de design à 1440, 768 et
390 px. Critique indépendante par sous-agent (3 au maximum) : le tableau de bord, le
stress testing, et l'ensemble accueil, pages publiques et connexion. Captures avant et
après. Lighthouse de l'accueil et du tableau de bord. Un ADR par lot. À la fin de chaque
lot : tableau « Ma demande → ce qui est fait → preuve », mise en ligne selon la contrainte
ci-dessus, puis lot suivant sans attendre.
```
