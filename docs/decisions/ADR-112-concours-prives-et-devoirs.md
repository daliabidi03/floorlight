# ADR-112 — Concours privés et devoirs corrigés seuls

- **Statut :** accepté (23/12/2026)
- **Exigence :** EXT-244. Investopedia ouvre un jeu entre amis, StockTrak corrige les devoirs : Floorlight n'avait ni l'un ni l'autre.

## D1 — Un concours privé s'ouvre par un joueur et se rejoint avec un code

- Un code de 8 caractères, sans lettre ni chiffre qui se confondent. L'espace, le tiret et les minuscules sont acceptés à la saisie.
- Il commence tout de suite, dure 7, 14 ou 30 jours, et celui qui l'ouvre y est inscrit. Trois concours privés ouverts au plus par personne.
- Règles, portefeuille isolé et classement : ceux d'un concours public. Rien n'est calculé autrement.
- Visible de ses seuls participants ; pour les autres il n'existe pas (404, et non 403, qui dirait qu'il existe). Un gestionnaire des concours le voit, sans son code : il modère, il n'entre pas.

## D2 — Un devoir est une liste de leçons et une date

- Le formateur choisit de 1 à 10 leçons et une date de rendu. Le quiz de chaque leçon est la correction : la note sur 20 suit la formule F-EXT-19.
- La note n'est pas enregistrée : elle est relue à chaque affichage depuis les essais de quiz, donc jamais périmée.
- Un devoir va à tous les apprenants : Floorlight n'a pas de classes. En créer serait une exigence à part.
- Sans aucun quiz rendu, l'écran dit « non rendu », pas « 0 ».

## Conséquence

Deux tables (`V105`, `V106`), deux écrans existants complétés (Arène, Académie et Suivi des apprenants), aucune nouvelle permission.
