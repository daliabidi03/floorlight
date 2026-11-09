# Demande de l'utilisateur du 09/11/2026 : guide de compréhension, corrections, connexion sociale, notifications

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Nouvelle série. Travaille sans t'arrêter jusqu'au bout, avec les mêmes règles que la
série précédente : décisions d'ingénieur senior avec ADR, liste « Décisions prises à ta
place », disque géré par toi (prune autorisés, jamais les volumes), tests et commit dans
deux commandes séparées, coupure → reprise à la dernière action non terminée.
Enregistre d'abord cette demande mot pour mot dans docs/demandes/2026-11-09-guide-et-
corrections.md, et ajoute les nouvelles exigences à docs/01 (à partir du prochain EXT
libre), avec mon autorisation explicite.

══ 1. EN PREMIER : mon guide de compréhension pour la soutenance ══
Fichier docs/rapport/guide-comprehension.md, exporté aussi en PDF.
But : quand une professeure me pose une question sur n'importe quelle partie, je dois
comprendre et savoir répondre. Il raconte tout ce qu'on a fait, du début à la fin, sans
rien oublier.
Style : français facile, phrases courtes, des tableaux plutôt que des paragraphes, une
ligne par idée. Court et résumé : 20 pages au maximum. Chaque fait vient du code, de la
base ou des documents du dépôt, jamais de ta mémoire. Une colonne « D'où ça vient » (lien
officiel, fichier du dépôt ou ADR) pour tout ce qui n'est pas évident.

Contenu :
1. Le projet en une page : ce que c'est, pour qui, les chiffres clés.
2. Comment c'est construit : schéma de l'architecture, chaque service en une ligne, chaque
   technologie avec la raison du choix en une ligne.
3. D'où viennent les données : source → ce qu'elle donne → nature (officielle, différée,
   calculée, simulée, fictive) → lien.
4. Chaque écran, rôle par rôle (visiteur, TRADER, INSTRUCTOR, ANALYST, ADMIN) : tableau
   « Écran | Ce qu'on y voit | Ce que ça veut dire | Ce qu'on peut y faire ». Quelques
   captures pour les écrans principaux seulement (10 au maximum).
5. L'IA, modèle par modèle : à quoi il sert, les données (source, période, taille), la
   préparation, la méthode en mots simples, comment on a évité la triche (walk-forward,
   pas de données du futur), la référence simple comparée, le résultat honnête,
   l'explication XAI, et où le voir (MLflow, écran).
6. Les formules clés : une ligne chacune, avec un petit exemple chiffré.
7. La sécurité en une page, les tests et la qualité en une page (chiffres réels).
8. La chronologie : chaque phase et chaque lot en une ligne.
9. Les limites honnêtes du projet.
10. Les 25 questions les plus probables du jury, avec une réponse courte à chacune.
11. Un glossaire de tous les mots techniques, en une phrase chacun.

══ 2. Corrections ══
- Thème : quand je choisis le thème sombre et que je change de page, il redevient clair.
  Trouve la cause, écris le test qui la reproduit, et corrige-la : le choix est mémorisé
  (compte connecté et visiteur), appliqué avant l'affichage (aucun flash), et vérifié
  sur toutes les routes, publiques, client et administration.
- Salle des jeux, côté administration :
  · pour l'administrateur, tous les chapitres et tous les niveaux sont ouverts. Il peut
    jouer pour tester, sans entrer au classement ;
  · nouvel écran « Suivi des joueurs » : pour chaque utilisateur, les leçons de
    l'Académie lues, les niveaux joués, la tentative, le score, le niveau atteint, le
    temps passé et la dernière activité, avec recherche, filtres et export CSV ;
  · contrôle total : ouvrir ou fermer un niveau pour un utilisateur, remettre sa
    progression à zéro, activer ou désactiver un niveau, et modifier le capital, la durée
    et la contrainte de risque d'un niveau. Tout est vérifié côté serveur et audité.

══ 3. Connexion avec Google, Microsoft et Apple ══
- Google et Microsoft : connexion OpenID Connect avec le flux code + PKCE. Le compte est
  créé au rôle TRADER par défaut, et un compte existant peut être relié depuis le profil.
- Sécurité : aucune liaison automatique sur une adresse e-mail non vérifiée par le
  fournisseur. Dans ce cas, l'utilisateur confirme par un lien envoyé par e-mail.
- Apple : « Sign in with Apple » exige le programme développeur payant (99 USD par an) et
  un vrai domaine, donc on ne peut pas l'activer à 0 €. Prépare le code derrière une
  configuration. Le bouton n'apparaît que si les clés sont présentes, et un ADR
  l'explique.
- Clés uniquement dans .env, jamais dans le dépôt ni dans la conversation. Écris
  docs/guides/connexion-sociale.md : les étapes, avec captures, pour que je crée moi-même
  les clés Google et Microsoft gratuites. Les tests utilisent un faux fournisseur OIDC
  dans Docker.
- E-mails de vérification : confirmation de l'adresse à l'inscription, confirmation d'un
  changement d'adresse, confirmation de la liaison d'un compte, alerte de nouvelle
  connexion et de changement de 2FA. En local, ils arrivent dans Mailpit. Envoi réel
  optionnel par SMTP Gmail avec un mot de passe d'application lu dans .env, documenté dans
  le même guide.

══ 4. Notifications ══
Une cloche en haut à droite pour chaque utilisateur, avec le nombre de non lues.
- Les notifications de chaque utilisateur, en temps réel par WebSocket et enregistrées en
  base : ordre exécuté ou rejeté, stop déclenché, alerte de prix, job terminé (backtest,
  stress test, entraînement), niveau réussi ou débloqué, résultat de concours, sécurité
  (nouvelle connexion, 2FA), annonce de l'administration.
- Panneau : marquer comme lu, tout marquer comme lu, filtrer par type, lien vers l'écran
  concerné. Une page « Toutes les notifications ». Préférences par type (dans
  l'application, par e-mail ou désactivé).
- Administration : envoyer une annonce à tous ou à un rôle, et voir ce qui a été envoyé.
  Tout est audité.

══ 5. Améliorations libres ══
Si tu vois quelque chose qui rendrait le site plus beau, plus clair ou plus solide, fais-le,
et liste-le dans le résumé avec sa raison.

══ Fin ══
Tableau « Ma demande → ce qui est fait → preuve » à la fin de chaque partie. À la toute fin :
mets à jour le rapport, la présentation et le guide de compréhension avec ces nouveautés,
puis donne le bilan complet.
```
