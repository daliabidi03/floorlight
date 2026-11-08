# Inventaire des pages vides par rôle (EXT-29)

Relevé le 08/11/2026 sur la plateforme démarrée, après `task seed`, par un parcours de chaque page de la navigation pour chaque compte de démonstration. Une page est « vide » quand elle n'affiche que son état vide (cadre en pointillés). « Accès réservé » n'est pas une page vide : le rôle n'y a pas droit, et la navigation ne la propose pas.

| Page | Rôles où elle était vide | Ce qui la remplit désormais (`task seed`) | Étiquette |
|---|---|---|---|
| Trader, Portefeuilles, Historique | administrateur | portefeuille d'exemple : positions ouvertes et fermées, ordres en attente, historique (EXT-28) | badge « Exemple » du portefeuille |
| Stratégies : backtests | administrateur, analyste, trader, débutant | backtest « Exemple — quatre stratégies sur KO », deux ans | nom « Exemple — … » |
| Stratégies : stratégie en direct | administrateur, trader, débutant | le croisement de moyennes du backtest d'exemple, branché sur le portefeuille d'exemple | nom du backtest |
| Agent IA | administrateur, analyste, trader, débutant | un entraînement PPO sur KO, face à l'achat conservé | compte « Exemple » |
| Mes analyses | tous les rôles qui calculent | les calculs ci-dessus, sur la liste « Toutes » (EXT-30) | nom ou compte |
| Académie › Ma progression | administrateur, analyste, formateur, trader | deux leçons du parcours Débutant lues et validées (le débutant a déjà les siennes) | compte « Exemple » |
| Académie › Scénarios | tous | une partie de scénario : un achat, cinq séances jouées | compte « Exemple » |
| Actuariat | administrateur | le produit « Exemple — Auto avec chargements » (l'analyste a déjà le sien) | nom « Exemple — … » |

**Restent vides, à dessein :** « Aucune alerte » du tableau de bord du trader et du débutant (aucune limite de risque franchie : c'est une bonne nouvelle, pas un manque) ; « Choisissez un instrument » sur Trader (une invite, pas un vide).

**États vides gardés :** un compte neuf voit toujours les états vides, chacun avec son explication et son action (`MyAnalysesPage.test.tsx` « un compte neuf apprend où ses calculs apparaîtront », `PortfoliosPage.test.tsx`, `AcademyPage.test.tsx`).

**Étiquette :** ce qui a un nom porte « Exemple — … » ; ce qui n'en a pas (partie, entraînement, progression) appartient à un compte de `task seed`, dont le menu du compte affiche le badge « Exemple » et dit qu'il arrive avec des exemples créés par la plateforme (`isExampleAccount`, ADR-045 D4).
