# ADR-044 — Gestion complète des utilisateurs

- **Statut :** accepté le 07/11/2026 (lot 4, décisions prises en autonomie, à relire par l'utilisateur).
- **Exigences :** EXT-27 (renforce ADM-01, ADM-09, SEC-06, SEC-07).
- **Documents liés :** [ADR-041](ADR-041-serie-du-7-novembre.md) (ajout seul jamais percé), SEC-05 (effacement des données personnelles).

## D1 — Supprimer, c'est anonymiser

Un compte supprimé par un administrateur suit le même chemin que la suppression demandée par son titulaire (SEC-05) : e-mail, pseudonyme, mot de passe et 2FA effacés, sessions et liens fermés, préférences et vues retirées, statut `DELETED`. La ligne du compte reste, sans rien qui permette de retrouver la personne : ses ordres, ses mouvements de liquidités et le journal d'audit sont en ajout seul et ne sont jamais percés.

L'administrateur confirme en recopiant l'adresse e-mail du compte (ou son pseudonyme si l'e-mail est déjà effacé). Le serveur vérifie la recopie : un appel direct à l'API ne peut pas supprimer sans elle.

**Écarté :** effacer la ligne du compte (impossible sans percer l'ajout seul) ; une suppression « douce » qui garderait l'e-mail (contraire à SEC-05).

## D2 — Modifier, c'est renommer

L'administrateur modifie le pseudonyme, les rôles et le statut. L'adresse e-mail ne se modifie pas : c'est l'identité de connexion, chiffrée et retrouvée par empreinte ; la changer sans vérification par la personne ouvrirait une prise de contrôle du compte. Pour une nouvelle adresse : nouvelle invitation, puis suppression de l'ancien compte.

## D3 — Ce que l'administrateur ne fait jamais sur lui-même

Sur son propre compte, l'administrateur ne peut ni se désactiver, ni se retirer le rôle Administrateur, ni se supprimer depuis cet écran (il passe par Profil, qui demande son mot de passe), ni fermer toutes ses sessions depuis cet écran. Indépendamment, le serveur refuse toute action qui laisserait la plateforme sans administrateur actif (`LAST_ADMIN`).

## D4 — Actions groupées

Désactiver, réactiver, déverrouiller et fermer les sessions s'appliquent à 100 comptes au plus d'un coup. Chaque compte est traité dans sa propre transaction et audité un par un ; la réponse dit, compte par compte, ce qui est fait et ce qui est refusé, avec la raison. La suppression n'est pas groupée : elle est irréversible et se confirme compte par compte.

## D5 — Réinitialisation du mot de passe

L'administrateur ne voit ni ne choisit jamais de mot de passe : il envoie un lien de réinitialisation à l'adresse du compte (Mailpit en local), le même que « Mot de passe oublié », valable 30 minutes. L'envoi est audité au nom de l'administrateur.

## D6 — Les comptes de test gardés sont anonymisés

`task db:clean-test` ne pouvait que désactiver les comptes de parcours qui ont une ligne en ajout seul (ADR-041 D1) : 946 comptes « Parcours … » encombraient la liste des comptes. Ils sont désormais anonymisés par le même effacement que l'écran (D1) : leurs lignes en ajout seul restent intactes, ils sortent des listes. Un compte supprimé par un parcours réel reste lui aussi en ligne anonyme (statut `DELETED`), comme toute suppression réelle.

## Conséquences

- `AccountErasure` sert aux deux suppressions (Profil et administration) : une seule liste d'effacements à tenir à jour.
- Les actions sur soi-même passent par Profil ; l'écran ne les propose pas et le serveur les refuse.
- Le journal d'audit n'enregistre aucun pseudonyme (`USER_RENAMED` sans détail) : le nom affiché est relu au moment de l'affichage et disparaît avec la suppression.
