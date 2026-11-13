# ADR-072 — Notifications claires : une ligne, l'écran exact, les répétitions regroupées

- **Statut :** accepté le 13/11/2026, décisions prises en autonomie (demande du 13/11/2026 au soir, [`docs/demandes/2026-11-13-public-profil-dali.md`](../demandes/2026-11-13-public-profil-dali.md), lot 2.2).
- **Exigences :** **EXT-101** ; EXT-53 et EXT-54 (centre de notifications, préférences par type), EXT-89 (images de la barre latérale).
- **Liens :** notifications ([ADR-052](ADR-052-notifications.md)).

## D1 — Une ligne : module, qui, quoi, quand

Chaque notification se lit d'abord en une ligne, dans cet ordre :

| Partie | D'où elle vient | Exemple |
|---|---|---|
| Module | le type de la notification, avec l'image de son entrée dans la barre latérale | Trader |
| Qui | « Vous », ou le nom d'une autre personne quand elle est l'objet (colonne `subject_name`) | Vous |
| Quoi | un résumé écrit par core-api avec l'objet et le chiffre clé (colonne `summary`, 160 caractères au plus) | Achat de 10 KO exécuté à 61,20 USD |
| Quand | l'heure, ou la date si ce n'est pas aujourd'hui, dans le fuseau de l'utilisateur | 14:05 |

Le titre et le texte complets restent sous la ligne. Le résumé est écrit côté serveur, pas recomposé dans l'interface : l'e-mail, la cloche, la page et la notification poussée en direct disent la même chose. Les participes s'accordent (« Vente de 5 KO exécutée »).

## D2 — Toute la ligne mène à l'écran exact

| Notification | Destination |
|---|---|
| Ordre exécuté, rejeté, stop déclenché | le portefeuille concerné |
| Alerte de prix | la fiche de l'instrument |
| Calcul terminé ou échoué | « Mes analyses », filtré sur la famille (backtest, stress test, actuariat) |
| Nouvelle connexion, 2FA activée ou coupée | `/profile#securite` (EXT-102 : la section sécurité, ouverte à son ancre) |
| Niveau réussi, résultat de concours | la salle de jeu ; le concours dans l'Arène |
| Annonce | la page des notifications ; qui = « Administration » |

## D3 — Les répétitions regroupées

Chaque notification porte une clé de regroupement (colonne `group_key`) : le type et son objet, par exemple `PRICE_ALERT:KO` ou `JOB_FINISHED:BACKTEST:OK`. Dans la liste, les notifications **qui se suivent** et ont la même clé tiennent sur une ligne, « et 2 autres », dépliable (« Voir les 3 », « Replier »). Une notification d'une autre clé, entre deux, coupe le groupe : l'ordre du temps reste lisible.

## Décisions prises à ta place

- **« L'utilisateur concerné pour un admin ».** Aujourd'hui, aucune notification ne parle d'une autre personne : chacun reçoit ce qui concerne son propre compte, et un administrateur ne reçoit pas les actions des clients (elles sont dans le journal d'audit). La colonne `subject_name` est en place pour le jour où il y en aura une ; d'ici là, « qui » vaut « Vous », et « Administration » pour une annonce. En inventer une juste pour remplir la colonne aurait été ajouter du bruit.
- **Les anciennes notifications.** La migration V85 leur donne leur titre pour résumé et leur type pour clé : rien n'est perdu, rien n'est réécrit.

## Conséquences

- Trois colonnes de plus dans `core.notifications` (V85), avec des contraintes de longueur.
- Le message poussé en direct (STOMP) porte le résumé et le nom : la notification qui surgit dit la même chose que la cloche.
- Tests : les résumés et leurs accords écrits à la main (`NotificationTextsTest`), le regroupement et la ligne côté interface (`Notifications.test.tsx`).
