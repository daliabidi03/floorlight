# ADR-099 — Moins de texte au Poste de commande du trader, sans retirer de donnée

- **Statut :** accepté le 20/11/2026 ; option 1 choisie par le porteur du projet le même soir (demande [`docs/demandes/2026-11-20-trader-texte-et-disque.md`](../demandes/2026-11-20-trader-texte-et-disque.md)).
- **Exigence :** EXT-211.
- **Prolonge :** EXT-87 (bulles ⓘ), ADR-094 (requêtes par page), ADR-098 (tableaux de bord par rôle).

## D1 — Un panneau « Activité » à trois onglets

**Contexte.** La demande regroupe la liste de suivi, les positions et les dernières transactions.

**Choix.** Une carte « Activité » et trois onglets : « Positions ouvertes » (ouvert d'office : c'est la question du trader), « Liste de suivi », « Derniers ordres ». Les onglets reprennent les titres des anciennes cases, pour que le trader les reconnaisse. Seul l'onglet ouvert est monté : la liste de suivi et le journal ne sont lus qu'à leur ouverture, ce qui retire des requêtes au premier affichage. Dans « Mes widgets », la liste de suivi et les positions restent des cartes, inchangées.

## D2 — Les phrases derrière ⓘ, au Poste de commande seulement

**Contexte.** « Toute phrase explicative dans une bulle ⓘ. » Les mêmes composants servent ailleurs (page du portefeuille, « Mes widgets »).

**Choix.** Un contexte React, `HintedExplanationsContext`, posé par le Poste de commande. Dans ce contexte : la ligne « À retenir » montre ces deux mots, la phrase entière est dans la bulle ; la note de la jauge de risque et « aux cours du moment » passent dans la bulle de la carte ; « Aide à la décision, pas un ordre » du signal IA aussi. Hors du Poste de commande, rien ne change.

**Gardé visible, exprès.** L'avertissement « Simulation éducative — pas un conseil en investissement » sous le signal IA (CLAUDE.md § 10 : il accompagne toujours une prédiction). La ligne d'objectif de la page (« Suivre son portefeuille… ») : EXT-62 la veut visible en haut de chaque page, et un inventaire des routes le vérifie.

## D3 — Le risque en chiffres

**Choix.** Au Poste de commande, les trois raisons du feu (des phrases) deviennent un tableau tiré des données structurées du serveur (`usages`) : limite, part du moment, seuil d'avertissement, seuil de blocage. Un dépassement est dit par la couleur, une icône et un texte lu à l'écran, jamais par la seule couleur. La VaR garde son niveau de confiance et son horizon (« VaR 95 % à 1 jour », § 9). La jauge et son score ne sont plus répétés dans la carte : ils sont déjà dans la case « Score de risque » des quatre chiffres, juste au-dessus.

## D4 — Pourquoi −28 % et non −50 %

**Mesure.** Mots visibles du tableau de bord du trader à 1 440 px, page entière parcourue (même script que la PR 3) : **412 → 298 mots (−28 %)**, **prose 254 → 160 (−37 %)**.

**Raison de l'écart.** Après ces changements, il ne reste presque que des données : le pouls du marché (42 mots, des symboles et des variations), « Où en suis-je ? » (32), les quatre chiffres (30), la valeur et ses périodes (22), la répartition (25), la barre commune des rôles et l'en-tête (43). Même en retirant les derniers doublons, le texte ne descend pas sous environ 265 mots sans cacher un chiffre.

**Options présentées.**
1. Garder −28 % / −37 % ; chaque chiffre reste visible.
2. Atteindre −50 % en mettant aussi le pouls du marché dans un onglet et en repliant « Où en suis-je ? » (le pouls visible demandé par EXT-202 disparaîtrait).
3. Un entre-deux : replier « Où en suis-je ? », passer la ligne d'objectif derrière ⓘ (exception à EXT-62), retirer les doublons, environ −42 %.

**Choix du porteur du projet : l'option 1.** La règle « sans retirer de donnée » l'emporte sur le pourcentage.
