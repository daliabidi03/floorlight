# ADR-098 — Tableaux de bord par rôle, au design « Terminal institutionnel »

- **Statut :** accepté le 20/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-20-terminal-institutionnel.md`](../demandes/2026-11-20-terminal-institutionnel.md), partie D).
- **Exigences :** EXT-201 à EXT-205.
- **Prolonge :** ADR-094 (requêtes par page), ADR-096 (design system), ADR-097 (banques réelles).

## D1 — Pas de lecture `/me/dashboard` qui traverserait les modules

**Contexte.** La demande propose d'étendre `/me/startup` ou de créer `/me/dashboard` pour tenir sous 15 requêtes.

**Options.** (a) Une lecture qui irait chercher portefeuille, risque, formation et marchés ensemble ; (b) les lectures groupées par module d'ADR-094, plus le chargement à l'approche des rangées basses.

**Choix : (b).** ADR-094 D1 interdit qu'une lecture groupée soit « à cheval » sur deux modules de core-api : elle créerait des dépendances entre modules que Spring Modulith refuse, et le Poste de commande lit aussi deux autres services (risk-lab n'y est pas, mais market-engine et ai-service oui). Le budget est tenu autrement : les deux dernières rangées du Poste de commande sont lues à l'approche, les widgets de marché des rôles sans portefeuille et le portefeuille d'exemple de l'administrateur sont repliés et lus à l'ouverture. Le test `e2e/request-budget.spec.ts` le vérifie sur la plateforme réelle pour les quatre rôles.

## D2 — La période commune

`Aujourd'hui, 1 S, 1 M, 3 M, 6 M, 1 A`, dans l'adresse (`?periode=`), un mois par défaut. Elle choisit les stress tests comptés et montrés par l'analyste, et la période de la courbe du trader. **La rentabilité d'une période est calculée par le serveur (F-PRF-02, rendement pondéré) et il ne calcule pas 6 mois** : la recalculer dans le navigateur, avec une autre méthode, donnerait un chiffre différent de celui du portefeuille. Pour 6 mois, la carte de performance garde donc sa propre période et ses boutons. « Mis à jour à » est l'heure de la plus récente réponse affichée ; « Actualiser » relit toutes les cases de la page.

## D3 — Ce qui a changé de place, sans disparaître

| Avant, sur le tableau de bord | Après |
|---|---|
| Carte gain / perte (barres des séances, feu) | P&L total avec sa courbe, et score de risque avec son feu, dans les quatre chiffres |
| Bande des indicateurs de risque | « Risque du portefeuille » (VaR avec confiance et horizon, feu et raisons) |
| « Ce qui compte maintenant » | sous le Poste de commande, replié |
| Widgets de marché des rôles sans portefeuille | « Mes widgets », replié ; aussi sur Marchés |
| Portefeuille d'exemple de l'administrateur | replié ; ouvert d'office si l'adresse nomme un onglet ou un portefeuille |
| Dernier calcul actuariel de l'analyste | sur l'Actuariat et dans Mes analyses |
| Liste des banques du dernier test de l'analyste | la carte banques × scénarios, qui la contient |

## D4 — Ce qui n'est pas affiché faute de donnée

- **Indice de confiance du signal IA** : le service de régimes de marché n'en calcule pas ; la case n'en invente pas.
- **Indice de référence de la performance** : la courbe montre l'indice seulement quand la série existe (carte « Performance », déjà en place sur la page du portefeuille).
- **Graphique des résultats de quiz du formateur** : l'API de la classe ne donne pas de série de résultats ; la progression moyenne et la liste « Qui a besoin d'aide ? » viennent de ce qu'elle donne.
