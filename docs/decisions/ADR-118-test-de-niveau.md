# ADR-118 — Un test de niveau pour commencer la Salle des jeux au bon endroit

- **Statut :** accepté (24/12/2026)
- **Exigence :** EXT-249. Un joueur qui connaît déjà la Bourse ne doit pas repartir du premier niveau.

## D1 — Le test place dans la Salle des jeux

La Salle des jeux est le seul endroit où des niveaux se débloquent un par un. Les parcours de l'Académie sont déjà tous ouverts : ils n'ont pas besoin de test.

## D2 — Quatre blocs dans l'ordre, 3 bonnes réponses sur 4

Un bloc par chapitre, du 1 au 4. Le joueur commence au chapitre qui suit son dernier bloc validé sans interruption (F-GAM-09) : réussir une question difficile ne compense pas une base manquante. « Je ne sais pas » évite de deviner.

## D3 — Il ouvre, il ne ferme et ne note rien

- Tous les niveaux jusqu'au départ sont ouverts. Ils ne sont pas marqués réussis et ne donnent aucun point : le classement reste celui des parties jouées.
- Un joueur déjà plus loin garde tout. Un choix de l'administrateur pour un joueur (EXT-49) l'emporte toujours.
- Le meilleur essai compte. La remise à zéro d'un joueur efface aussi son départ, sans supprimer ses essais.

## D4 — Facultatif, repassable après 24 heures

Il est proposé avant la première partie ; « Commencer le niveau 1 » reste à côté. La correction explique chaque réponse ; le tirage change à l'essai suivant (4 questions sur 6 par bloc).

## D5 — Les questions sont dans le code

Vingt-quatre questions relues, avec leurs tests. Le serveur tire, corrige, et n'envoie les bonnes réponses qu'avec la correction. Les modifier depuis l'administration serait une exigence à part.
