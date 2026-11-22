# Demande du 22/11/2026 — Intelligence Lab : Stratégies, Agent IA, Mes analyses, Structuration

Identifiants : EXT-232 (Stratégies), EXT-233 (Agent IA), EXT-234 (Mes analyses), EXT-235 (Structuration). Décisions : ADR-103. Rapport : `docs/rapport/rapport-ext232-235.md`.

Résumé fidèle de la demande (texte complet reçu dans la conversation ; les règles qui contraignent le travail sont reprises). Travail sans arrêt ni question ; un choix ambigu reçoit la décision la plus prudente, notée dans l'ADR-103.

## Références visuelles (composition, pas contenu)

| Image | Page | À retenir |
|---|---|---|
| 1 | `/strategies` | Réglages à gauche (~20 %) : stratégie, instrument, unité de temps, période, paramètres, « Lancer le backtest », export. Centre : 6 grands chiffres, 8 secondaires, courbe de capital avec référence à cocher, P&L mensuel et drawdown côte à côte. Droite (~22 %) : anneau gains/pertes, tableau par scénario, journal des trades qui défile. Bas : barre d'état fine (barres, temps de calcul, source, moteur). |
| 2 | `/ai-agent` | Trois zones : navigation à gauche (modèles, entraînements, épisodes) ; au centre, bougies avec volume et décisions de l'agent, puis barres ; à droite, petits graphiques de suivi et tableau de chiffres. |
| 3 | `/my-analyses` | En-tête d'objet, onglets, trois colonnes (groupes titrés, graphique, groupes titrés), bande de description. |
| 4 | `/structuring` | Onglets segmentés, paramètres à gauche (~40 %) avec enregistrer / charger / envoyer, résultats à droite : bandeau de validation, pastilles de profil, anneau d'allocation, barre empilée, légende en %, PDF. |

Identité Floorlight : tokens de l'ADR-096 (l'ambre reste l'alerte), Inter et JetBrains Mono, titres français, aucun nom, logo ou chiffre des images.

## Règles absolues

1. Inventaire d'abord : tableau « composant existant → nouvel emplacement » par page dans l'ADR-103 ; rien supprimé, tout réorganisé.
2. Aucune donnée inventée : un chiffre, graphique ou tableau des images n'est repris que si le moteur ou l'API le calcule déjà ; sinon pas de bloc, pas d'API modifiée, ligne « Demandé mais sans donnée ». Origine des données de backtest dite à l'écran.
3. Aucun conseil d'investissement : pas de « BUY » / « Acheter » sur une analyse ; l'agent reste une aide à la décision, limites et référence visibles ; s'il ne bat pas la référence, l'écran le dit.
4. RBAC ni plus ni moins ; le serveur reste juge.
5. Invariants : ≤ 15 requêtes au premier affichage, 0 réponse 429 (onglet fermé ou sous la ligne de flottaison lu à l'ouverture) ; Lighthouse téléphone objectif 95, seuil 90, accessibilité 100 ; pages publiques identiques au pixel près ; aucun débordement à 390 px ; 3 sous-agents au plus ; disque mesuré avant chaque build, `docker builder prune -f` entre familles, jamais de prune des volumes ; mise en ligne conteneur par conteneur (`retour-ext23x`, `en-ligne-ext23x`) ; une seule série lourde ; clés jamais affichées ; vérification locale (ADR-032).
6. Texte : titres de 4 mots au plus ; descriptions et « À retenir » derrière ⓘ ; prose ≤ avant sur chaque page, mesurée ; chiffres en JetBrains Mono, alignés à droite dans les tableaux.
7. Tests : ne changent que pour un libellé changé ou un contenu déplacé ; aucun supprimé, affaibli ou sauté ; recherche dans `apps/web/e2e` (aides comprises) ; `npm run typecheck` ; chaque test modifié listé avec sa raison.
8. Leçons du 21/11 : chauffer core-api avant une série ; `request-budget.spec.ts` seul après un échec rejoué ; `ENOTFOUND` = DNS local (`dig`, rejouer).

## EXT-232 — Stratégies

Gauche (~3 colonnes) : réglages collants (champs existants), « Lancer le backtest » et « Exporter CSV » s'il existe. Centre (~6) : chiffres clés existants, chiffres secondaires, courbe de capital (référence à cocher si elle existe), P&L par période et drawdown si calculés. Droite (~3) : anneau gains/pertes, résultats par scénario ou paramètre s'ils existent, journal des trades qui défile. Bas : barre d'état avec les vraies valeurs. Catalogue, comparaison et historique accessibles (onglets ou tiroir).

## EXT-233 — Agent IA

Gauche : navigation (modèles, entraînements, épisodes, décisions existants). Centre : graphique avec volume et décisions marquées si l'API les fournit, puis résultats. Droite : petits graphiques de suivi existants et fiche du modèle (version, données, date, graine, limites). Explications dans un panneau ou onglet. « Aide à la décision, pas un ordre » visible. Suivi de job conservé.

## EXT-234 — Mes analyses

Historique à gauche (en haut sur téléphone) avec recherche, filtres, date, défilant dans sa zone ; analyse choisie à droite : en-tête d'objet, onglets, trois colonnes si les données le permettent, sinon présentation simple. Rapport, lien vers la fiche instrument, date de calcul visibles. Badge IA / manuelle. Pas de cible d'analyste. L'historique reste la fonction principale (filtres, recherche, pagination, exports) ; la page ne devient pas une fiche instrument.

## EXT-235 — Structuration

Onglets segmentés selon ce qui existe (« Comparer » seulement si la comparaison existe). Gauche (~5) : paramètres existants, bulles ⓘ, actions existantes. Droite (~7) : bandeau de validation (vrai résultat), pastilles du profil, anneau d'allocation avec barre empilée et légende en % (somme 100 %, testée), produit structuré (prix, grecques, profil de gain s'ils sont calculés), PDF s'il existe. Méthode dans son onglet ou derrière ⓘ, renvoi vers `docs/formules.md`.

## Préservation des parcours métier

Chaque parcours existant (de l'entrée à l'action finale) est listé dans l'ADR-103, reste faisable (test e2e existant ou ajouté) et figure dans le rapport (« parcours → test »).

## Vérification par PR

Lint, `npm run typecheck`, Vitest, tests des services concernés, Dali (corpus régénéré avec l'ADR-103), infrastructure, suite d'interface avec comparaison au pixel près, série réelle complète ; parcours de bout en bout ; requêtes ; Lighthouse sur machine calme ; captures avant/après à 1 440, 1 024, 768 et 390 px, critique face à l'image de référence ; mots et prose avant/après.

## Livraison

Quatre PR fusionnées une par une : `feat/ext232-strategies`, `feat/ext233-agent-ia`, `feat/ext234-mes-analyses`, `feat/ext235-structuration`, chacune depuis `main` à jour. Une page qui ne peut pas être verte n'est pas fusionnée (retour arrière si déployée, blocage expliqué). Rapport `docs/rapport/rapport-ext232-235.md` ; ADR-103, journal, matrice.
