# Demande de l'utilisateur du 13/11/2026 : corrections de l'accueil et de la connexion

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Nouvelle série de corrections, sur l'accueil et sur la connexion. Même cadre que
d'habitude : ingénieur senior, sans t'arrêter jusqu'à la fusion, ADR et « Décisions
prises à ta place », tests et commit séparés, 0 €, rien d'inventé. Enregistre d'abord
cette demande mot pour mot dans docs/demandes/ et ajoute les exigences à docs/01
(à partir du prochain EXT libre, avec mon autorisation explicite).

══ Contraintes (la professeure consulte le site jusqu'à lundi) ══
- Avant toute construction : docker builder prune -f, puis df -k /. Sous 15 Go libres,
  ne construis pas et préviens-moi. En journée, jamais l'étape build complète de task
  check : seulement lint, types, tests, parcours et les images à mettre en ligne.
- Mise en ligne : étiquette d'abord l'image en service, bascule seulement le conteneur
  concerné (quelques secondes), avec un retour possible en une commande. Série complète
  des parcours réels : la nuit, entre 1 h et 7 h.

══ Réponses à tes 4 questions ══
1. « Continuer avec Fournisseur de test » : ne l'affiche jamais au public. Il n'existe
   que dans l'environnement de test.
2. Le scénario « test » publié pour tous : supprime-le (sauvegarde d'abord).
3. Les stress tests « Hausse des taux » de tes démos : supprime-les. Garde seulement les
   exemples créés par task seed.
4. Les anciennes captures du tableau de bord qui ne sont plus affichées : supprime-les.

══ 1. Accueil ══
1. « Ouvrir le simulateur » disparaît parfois de la barre de navigation. Trouve la cause
   (état de connexion pas encore chargé, largeur d'écran, défilement…), écris le test qui
   la reproduit, puis corrige. Le bouton doit être toujours visible, à toutes les
   largeurs, connecté ou non. Le parcours e2e le vérifie.
2. « Résumé des marchés » et « Économie » : les données tardent beaucoup, et parfois rien
   ne s'affiche. Trouve la cause racine et corrige-la :
   - les données doivent s'afficher en moins d'une seconde : cache côté serveur et
     instantané préparé à l'avance plutôt qu'un calcul à chaque visite ;
   - jamais de section vide : sans réponse fraîche, affiche les dernières valeurs connues
     avec leur date, et pendant le chargement des squelettes à la bonne taille ;
   - mesure le temps de réponse avant et après, et montre-moi le résultat avec une capture.
3. Les boutons « ? » : enlève-les partout sur le site. C'est le chiffre ou le mot lui-même
   qu'on clique pour ouvrir la petite fenêtre d'explication. Il se signale par un
   soulignement pointillé discret et un curseur main, il reste accessible au clavier
   (vrai bouton, Entrée et Échap) et il marche au toucher.
4. FAQ « Qui a construit Floorlight ? » : remplace la réponse par :
   « Floorlight est construit par Mouhamed Ali ABIDI, avec l'accompagnement de ses deux
   encadrants, Mme Shema Essaddi et M. Mustapha Trabelsi. C'est le projet intégré
   d'ESPRIT, option Fintech, 2026-2027. » suivie du lien « À propos ». Mets la page
   À propos en accord avec cette réponse.
5. La petite section « EN PLEINE LUMIÈRE » du pied de page : ajoute une vidéo ou une image
   en arrière-plan, sous licence libre, assombrie pour que le texte reste lisible
   (contraste AA), avec son crédit dans la page des sources.
6. Effets au défilement : c'est le plus important. Garde tous ceux qui existent et ajoute-
   en d'autres, élégants et fluides. Par exemple : apparition section par section,
   chiffres qui comptent jusqu'à leur valeur, léger parallaxe des images, bande du résumé
   des marchés qui défile, barre de progression de lecture. Toujours un seul gestionnaire
   de défilement limité par requestAnimationFrame, prefers-reduced-motion respecté, et
   Lighthouse téléphone de l'accueil à 90 au moins.

══ 2. Connexion et inscription ══
1. Page fixe : elle ne défile jamais, ni vers le haut ni vers le bas, à aucune taille
   d'écran. Teste à 1440×900, 1280×720, 768×1024 et 390×667 : aucune barre de défilement
   et rien de coupé.
2. La vidéo en plein écran en arrière-plan, et le formulaire de connexion ou
   d'inscription posé devant elle, dans un panneau lisible (contraste AA).
3. Retire ces deux phrases : « Prix réels de sources publiques ou simulés, toujours
   signalés · argent virtuel · aucun conseil en investissement » et « Vidéo d'ambiance :
   Tima Miroshnichenko, Pexels ». Le crédit de la vidéo reste dans la page des sources.
4. Boutons « Continuer avec Google », « Microsoft », « Facebook » et « X », toujours
   visibles :
   - ajoute Facebook et X au même mécanisme que Google et Microsoft (code + PKCE, test
     avec le faux fournisseur). Si un fournisseur ne donne pas d'adresse e-mail vérifiée,
     l'utilisateur confirme son adresse par un lien envoyé par e-mail ;
   - tant que les clés d'un fournisseur ne sont pas dans .env, son bouton reste visible
     mais affiche un message clair (« Ce fournisseur n'est pas encore activé ») au lieu
     d'une erreur ;
   - complète docs/guides/connexion-sociale.md avec les étapes gratuites pour Facebook et
     X ;
   - dis-moi clairement ce qui marche déjà de bout en bout et ce qui attend mes clés.
5. « Mot de passe oublié » visible sur la connexion, et qui marche de bout en bout :
   e-mail avec lien (Mailpit en local), lien à usage unique qui expire, nouveau mot de
   passe avec les mêmes règles qu'à l'inscription, déconnexion des autres sessions, et
   action auditée. Parcours e2e complet.

══ Vérification ══
Skills frontend-design, ui-ux-pro-max et taste-skill. Boucle de design à 1440, 768 et
390 px. Critique indépendante par sous-agent sur l'accueil et sur la connexion. Captures
avant et après. Lighthouse de l'accueil. Tableau final « Ma demande → ce qui est fait →
preuve », puis mise en ligne et fusion selon les contraintes ci-dessus.
```
