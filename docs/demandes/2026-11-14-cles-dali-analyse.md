# Demande de l'utilisateur du 14/11/2026 : clés Google et Groq, Dali, corrections, analyse du site, critique de design

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Lis CLAUDE.md, le journal de bord et docs/demandes/. Nouvelle série, sans t'arrêter
jusqu'à la fusion. Même cadre que d'habitude : ingénieur senior, ADR et « Décisions
prises à ta place », tests et commit séparés, 0 €, rien d'inventé. Enregistre d'abord
cette demande mot pour mot dans docs/demandes/.

══ Contraintes ══
- Les clés sont dans .env : Google (OIDC_GOOGLE_…) et Groq (DALI_MODEL_…). Ne les affiche
  jamais, ni dans un terminal, ni dans un fichier, ni dans un commit.
- La professeure consulte le site jusqu'à lundi : en journée, task dev:web et tests
  ciblés ; mise en ligne conteneur par conteneur, image précédente étiquetée, retour
  possible en une commande, coupure de quelques secondes. Série complète des parcours
  réels la nuit (1 h – 7 h).
- Avant toute construction : docker builder prune -f puis df -k / ; sous 15 Go libres,
  ne construis pas et préviens-moi.

══ 1. Activer et vérifier les clés ══
Recrée core-api seul (docker compose up -d --no-deps --wait core-api), puis vérifie sur
la vraie plateforme :
- Google : la connexion de bout en bout (bouton, retour sur le site, compte créé ou
  relié, e-mail dans Mailpit si une confirmation est nécessaire). Essaie aussi depuis
  l'adresse du tunnel https://3c3cp945-5443.eun1.devtunnels.ms : si Google la refuse,
  dis-moi exactement quelle origine et quelle adresse de retour ajouter dans la console
  Google, et fais en sorte que le site les accepte.
- Dali avec le modèle Groq : une question en anglais, une en derja et une en français
  reçoivent une réponse reformulée dans leur langue, avec la source et la mention
  « Reformulé par un modèle de langue, à partir de la source citée ». Si Groq refuse ou
  dépasse son quota, Dali répond avec son seul moteur.

══ 2. Dali doit vraiment comprendre et bien répondre ══
Maintenant que le modèle est actif, je veux que Dali comprenne toute question, même mal
écrite, et réponde à chaque utilisateur selon son besoin réel : sa page, son rôle, ses
propres données, la suite de la conversation, sans réponse standard identique pour tous.
- Relance la mesure sur le jeu jamais vu, sans et avec le modèle, et donne-moi les deux
  taux. Ajoute 30 nouvelles questions inédites (derja, fautes, anglais, questions vagues,
  « cette page », suivi de conversation) et mesure-les une seule fois.
- Corrige les limites connues : les équations des fiches de formules mal reprises, et
  les questions anglaises mal comprises (par exemple « what is the yield curve »).
- Les règles restent : source toujours citée, « je ne sais pas » sans source, aucun
  conseil en investissement, aucune donnée personnelle envoyée au fournisseur, droits
  vérifiés côté serveur. Un test bloque toute baisse de qualité.

══ 3. Corrections demandées ══
1. Connexion et inscription : les boutons Google, Microsoft, Facebook et X deviennent
   des icônes seules, sans texte, chacune avec le logo officiel en couleur du
   fournisseur. Côte à côte, de la même taille (44 px au moins), avec un nom accessible
   (« Continuer avec Google »…) et une infobulle au survol et au clavier.
2. Tableau de bord : retire la phrase « Ma liste — Suivez un instrument depuis sa
   fiche. ». Quand la liste de suivi est vide, aucune phrase : décide de la meilleure
   solution (bloc masqué ou petite action discrète vers Marchés) et explique-la.

══ 4. Analyse complète du site ══
Fais une analyse sérieuse de tout le site, écran par écran, connecté et visiteur, à 1440,
768 et 390 px : erreurs, textes trop longs ou serrés, éléments qui se chevauchent ou
bougent, liens morts, données vides ou incohérentes, console, accessibilité, lenteurs.
- Corrige tout ce qui est clairement une erreur.
- Pour le reste, donne-moi une liste d'améliorations proposées, classées par impact
  (fort, moyen, faible) et par effort, avec ta recommandation, pour que je choisisse.
  Ne les fais pas sans mon accord.

══ 5. Critique de design indépendante ══
Par un sous-agent qui n'a pas vu la construction : pages publiques, connexion, profil,
notifications, Dali et tableau de bord, captures à 1440, 768 et 390 px, grille de docs/02
§11. Corrige les remarques justifiées.

══ Fin ══
Mise en ligne et fusion selon les contraintes. Tableau « Ma demande → ce qui est fait →
preuve », puis la liste des améliorations proposées.
```
