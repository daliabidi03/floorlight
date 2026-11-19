# Demande de l'utilisateur du 18/11/2026 : requêtes par page (NFR-01, SEC-06)

> Enregistrée mot pour mot. Suite donnée : branche `feature/NFR-01-requetes-par-page`, ADR-094, journal du 18/11, [`docs/evaluations/requetes-par-page-2026-11-18.md`](../evaluations/requetes-par-page-2026-11-18.md).

```text
Problème ouvert du journal du 18/11 : une page fait 33 à 40 requêtes authentifiées, et trois pages enchaînées rapidement donnent « Trop de requêtes ». Corrige-le à la cause, sans relever le quota en silence :
1. Mesure, écran par écran (les 4 rôles), le nombre de requêtes au premier chargement et en navigation.
2. Réduis-les : requêtes en double fusionnées (même clé TanStack Query), catalogue, glossaire, marchés et préférences gardés en cache entre les pages (staleTime adapté), widgets sous la ligne de flottaison chargés seulement quand ils deviennent visibles, et un point d'entrée qui regroupe les lectures du tableau de bord si c'est utile. Objectif : 15 requêtes au plus par page, et une navigation rapide sur 5 pages en 3 secondes sans aucune erreur 429.
3. Seulement si l'objectif n'est pas tenu après ça : un ADR qui revoit la rafale, avec les chiffres mesurés.
4. Un parcours réel qui le prouve (5 pages en 3 secondes, pour chaque rôle), puis tests complets, mise en ligne conteneur par conteneur avec étiquette de retour, et le journal.
Mêmes règles que d'habitude, sans t'arrêter.
```
