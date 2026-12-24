# ADR-117 — Le même tableau de bord pour chaque rôle

- **Statut :** accepté (24/12/2026)
- **Exigence :** EXT-248, demande du 24/12/2026 : les tableaux de bord de tous les utilisateurs au niveau de celui de l'apprenant.

## D1 — Une carte vedette, puis trois étapes

L'administrateur, l'analyste et le formateur ouvrent sur la même composition que l'apprenant (ADR-114) : une carte verte avec un seul résultat dominant, puis « À faire », puis les marchés et le Radar.

| Rôle | Résultat dominant | Jauge | Chiffres |
|---|---|---|---|
| Administrateur | État des services | Services qui répondent | Sources, clients, ordres, erreurs |
| Analyste | Zone du dernier stress test | Solvabilité la plus basse face au seuil | Banques sous le seuil, analyses du mois |
| Formateur | Apprenants actifs | Leçons validées en moyenne | À accompagner, parcours à reprendre, concours |

Un chiffre n'est annoncé qu'une fois lu ; une lecture en échec le dit et propose de réessayer. Remplace la bande de chiffres de l'EXT-244.

## D2 — L'espace du rôle dans la vue détaillée seulement

Le volet replié de la vue simple répétait les chiffres de la bande. Son contenu est à un clic, dans « Vue détaillée ». Les boutons d'action de l'en-tête deviennent les étapes « À faire ». Remplace l'ADR-110 B8 sur ce point ; le budget de 8 requêtes est de nouveau tenu (l'analyste et l'administrateur en lisaient 9 : les cours des quatre indices étaient lus deux fois).

## D3 — Vue détaillée sans vide ni réglage sans effet

- Cartes recomposées selon leur contenu : plus de carte étirée et vide à côté d'une carte longue.
- La période n'est proposée que là où elle change un bloc (apprenant, analyste).
- Les repères de la courbe de valeur sont dans la marge : le trait ne les barre plus.
