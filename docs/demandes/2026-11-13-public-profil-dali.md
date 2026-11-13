# Demande de l'utilisateur du 13/11/2026 (soir) : pages publiques, barre, tableau de bord, profil, notifications, Dali

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Nouvelle série : pages publiques logiques, barre de navigation selon la connexion,
corrections du tableau de bord, Dali au meilleur niveau, notifications claires et profil
professionnel. Même cadre que d'habitude : ingénieur senior, sans t'arrêter jusqu'à la
dernière fusion, ADR et « Décisions prises à ta place », tests et commit séparés, 0 €,
rien d'inventé. Enregistre d'abord cette demande mot pour mot dans docs/demandes/ et
ajoute les exigences à docs/01 (à partir du prochain EXT libre, avec mon autorisation).

══ Contraintes ══
- Si la PR #55 n'est pas encore fusionnée, pars de sa branche et ne mets rien en ligne
  avant sa fusion. Ne touche pas aux conteneurs pendant la série de nuit d'une autre
  session.
- Avant toute construction : docker builder prune -f puis df -k /. Sous 15 Go libres, ne
  construis pas et préviens-moi. En journée : seulement lint, types, tests, parcours et
  les images à mettre en ligne. Mise en ligne conteneur par conteneur, image précédente
  étiquetée, retour en une commande. Série complète des parcours réels la nuit (1 h – 7 h).
- Règle n° 1 partout : peu de texte, aéré, jamais serré, l'objectif de la page en une ligne.

══ Lot 1 — Partie publique : chaque lien a une page logique et intéressante ══
1. Barre de l'accueil (Marchés, Découvrir, Apprendre, Sources, À propos) et colonnes du
   pied de page (Marchés, Comprendre, Simulateur, Floorlight) : fais l'inventaire de tous
   les liens, puis donne à chaque page un rôle unique, sans doublon :
   - Marchés : le catalogue public. Les liens du pied de page arrivent déjà filtrés
     (?classe=EQUITY, FOREX, COMMODITY, BOND, INDEX et ?place=BVMT) : le filtre est actif
     à l'arrivée, visible, et l'URL reste partageable ;
   - Découvrir Floorlight : ce qu'est le site et ce qu'on y fait, en visuels ;
   - Comment fonctionne une salle de marché : un récit illustré (front, middle et back
     office, les métiers, la vie d'un ordre, le rôle du risque), avec un schéma ;
   - Apprendre : l'entrée publique de l'Académie (parcours, leçon d'exemple, inscription) ;
   - Sources et méthodologie : les sources officielles et la nature des valeurs, en court ;
   - À propos : le projet, l'auteur, les encadrants, ESPRIT, les technologies ;
   - Design system : présentable, ou retiré du pied de page public si ce n'est pas utile
     au visiteur (décide et explique).
   Chaque page : contenu clair et intéressant, images, peu de texte, registre de l'accueil.
2. Liens « Simulateur » du pied de page (Tableau de bord, Trader, Portefeuilles,
   Stratégies, Mes analyses) : pour un visiteur, ils mènent à la connexion puis, une fois
   connecté, à la page demandée.
3. Boutons de la barre selon l'état :
   - visiteur : « Se connecter » (lien discret) et « Commencer gratuitement » (bouton
     principal) ; pas d'« Ouvrir le simulateur » ;
   - connecté : « Ouvrir le simulateur » (bouton principal) et l'avatar avec son menu
     (Profil, Se déconnecter) ; ni « Se connecter » ni « Commencer gratuitement ».
   Pendant que l'état de connexion se charge : place réservée, aucun clignotement, aucun
   bouton qui disparaît. Teste les deux états à toutes les largeurs.
4. Connexion : le « X » apparaît deux fois sur le bouton de X. Un seul logo et le libellé
   « Continuer avec X ». Vérifie les quatre boutons de la même façon.

══ Lot 2 — Tableau de bord ══
1. Places de cotation : quand le panneau est ouvert et qu'on fait défiler sa liste, toute
   la page défile avec. Corrige-le : liste avec hauteur maximale et son propre
   défilement, overscroll-behavior: contain, page bloquée pendant l'ouverture, Échap et
   clic extérieur pour fermer. Fais le même contrôle sur tous les panneaux, menus et
   fenêtres de l'application.
2. Notifications : chaque notification commence par le minimum utile, pour savoir tout de
   suite de quoi il s'agit : le module ou la page (avec son icône), qui (vous, ou
   l'utilisateur concerné pour un administrateur), ce qui s'est passé exactement, avec
   l'objet et le chiffre clé, puis l'heure. Exemple : « Trader · Vous · Achat de 10 KO
   exécuté à 61,20 USD · 14:05 ». Un clic mène à l'écran exact concerné. Regroupe les
   notifications répétitives.
3. Profil : une page professionnelle et forte.
   - Photo : téléversement d'une image (formats et taille vérifiés, recadrage carré,
     redimensionnement, métadonnées EXIF retirées, stockage sûr) ou choix d'un avatar
     dans une galerie d'illustrations sous licence libre, dans le style des icônes de
     l'application.
   - Identité et rôle ; en un coup d'œil : performance du portefeuille, progression dans
     l'Académie, score de la Salle des jeux, badges.
   - Sécurité : mot de passe, 2FA, sessions actives, comptes reliés (Google, Microsoft,
     Facebook, X).
   - Préférences : notifications par type, devise de référence. Données : export et
     suppression du compte.

══ Lot 3 — Dali : le meilleur assistant possible ══
Aujourd'hui Dali donne des réponses trop standards. Je veux qu'il comprenne n'importe
quelle question, même mal écrite, en français, en anglais ou en derja tunisienne écrite
en lettres latines, et qu'il réponde selon le besoin réel de la personne :
- il sait où elle est (page actuelle, instrument ou écran ouvert) et qui elle est (rôle,
  et ses propres données seulement : portefeuille, ordres, progression, analyses), avec
  les droits vérifiés côté serveur ;
- il garde le fil de la conversation et pose une question de précision quand c'est
  ambigu ;
- il répond dans la langue de la question, court d'abord, avec le détail sur demande ;
- il peut proposer d'ouvrir le bon écran, expliquer le graphique affiché ou un chiffre
  précis ;
- il s'appuie sur nos contenus (guide, glossaire, formules, ADR, objectifs des pages,
  sources) et sur les données du site, cite toujours sa source, dit « je ne sais pas »
  quand rien ne le justifie, refuse tout conseil en investissement, résiste aux
  instructions cachées dans les questions, et ne montre rien de l'administration à un
  client.
Moteur à 0 € : comprendre n'importe quelle question demande un modèle de langage.
Compare dans un ADR un modèle local gratuit (Ollama, petit modèle, en tenant compte de la
mémoire et du disque du Mac) et un service gratuit avec clé dans .env, avec les limites
et ce qui sort de la machine pour chacun. Choisis, garde le moteur actuel comme repli
qui marche toujours, et dis-moi si une clé est à créer (étapes dans un guide).
Qualité mesurée : un jeu d'au moins 80 questions variées (fautes, derja, anglais, questions
vagues, questions sur la page ouverte, pièges), avec la réponse attendue et la source.
Mesure le taux de bonnes réponses avant et après, et fais-en un test qui bloque toute
régression.

══ Vérification ══
Skills frontend-design, ui-ux-pro-max et taste-skill. Boucle de design à 1440, 768 et
390 px. Critique indépendante par sous-agent (3 au maximum) : pages publiques et barre,
profil et notifications, Dali. Captures avant et après. Tableau final « Ma demande → ce
qui est fait → preuve », puis mise en ligne et fusion selon les contraintes.
```
