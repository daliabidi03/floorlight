# Captures de la Phase 4

Preuves visuelles, prises sur la plateforme démarrée (`task up`, `task seed`), en HTTPS (https://localhost:5443), 1 440 px de large.

## Étape A — interface simplifiée et toujours guidée (28/10/2026)

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-a-marches-clair.png` | écran Marchés en thème clair : bouton de thème (lune) dans la barre du haut, plus de panneau de préférences ; bulle « C'est quoi ? » sur chaque en-tête du tableau et sur le mode des données ; gains et pertes avec flèche et signe (NFR-04, EXT-08) |
| `etape-a-marches-sombre.png` | le même écran en thème sombre (bouton soleil) |
| `etape-a-bulle-glossaire.png` | bulle « Dernier cours » ouverte : définition et exemple chiffré lus dans le glossaire central de core-api (`GET /api/v1/glossary`) |
| `etape-a-fiche-obligation.png` | fiche d'une obligation : classe d'actifs, place, état de séance, cotation, caractéristiques, horaires et analyse fondamentale, chaque terme avec sa bulle ; bulle « Coupon » ouverte |
| `etape-a-profil.png` | page Profil : il ne reste que la devise de référence (avec sa bulle) et le fuseau horaire ; ni thème, ni mode, ni palette |
| `etape-a-parametres-simulation.png` | Paramètres de simulation (administrateur) : bulle « Mode des données » ouverte |

La console du navigateur est restée vide pendant ces captures (aucune erreur, aucun avertissement).

## Étape B1 — catalogue élargi, indices et calendriers des places (28/10/2026)

Prises par le parcours réel `e2e/markets.spec.ts` (« un trader suit les indices, les places d'Asie et les calendriers des places »), à 12:44 UTC, en mode Simulé.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-b1-indices.png` | écran Marchés, onglet « Indices (3) » : S&P 500, Euro Stoxx 50 et TUNINDEX, chacun avec sa place et son état (New York en pré-ouverture, Francfort et Tunis en séance) ; onglets Tous (62), Actions (27), Obligations (8), Matières premières (10), Devises (14) |
| `etape-b1-fiche-tunindex.png` | fiche du TUNINDEX : badge « Non négociable » avec sa bulle, cotation « Simulé », historique « Synthétique », prix de départ cité (clôture du 02/10/2026, Tunisie Valeurs via AllAfrica), horaires d'hiver signalés, jour férié du 17/12/2026 avec la source (Bourse de Tunis) |
| `etape-b1-fiche-tokyo.png` | fiche de Toyota Motor : deux séances par jour à Tokyo (09:00-11:30, 12:30-15:30) et la bulle « Pause de midi » |
| `etape-b1-fiche-usdtnd.png` | fiche USD/TND : la zone du dinar n'est pas suivie, l'écran le dit et n'affiche aucun écart de taux inventé |

La console du navigateur est restée vide pendant ce parcours.

## Étape B2 — Réel différé par défaut, deux fournisseurs, délai de chaque cotation (28/10/2026)

Prises sur la plateforme démarrée en mode Réel différé, à 13:22 UTC (14:22 à Tunis, fuseau du compte).

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-b2-marches-reel-differe.png` | écran Marchés : sous chaque dernier cours, le délai publié par la source (« délai non publié » pour le NYSE, que Yahoo ne précise pas) ; une ligne encore simulée porte le badge « Simulé » |
| `etape-b2-fiche-airbus.png` | fiche d'Airbus : « Différé de 15 min par Yahoo Finance : cours du 28/10/2026 14:06:10 », badge « Réel différé » |
| `etape-b2-fiche-usdtnd-bct.png` | fiche USD/TND : cours officiel de la Banque centrale de Tunisie, daté de sa journée |
| `etape-b2-fournisseurs.png` | Paramètres de simulation : les deux fournisseurs et leur dernière réponse |

La console du navigateur est restée vide pendant ces captures.

## Étape B3 — actualités de 12 éditeurs, filtres et liens avec les instruments (28/10/2026)

Prises par le parcours réel « Marchés → fiche actif → actualités » (`e2e/markets.spec.ts`), à 13:40 UTC, après une collecte réelle (1 491 titres, aucun flux en échec).

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-b3-actualites.png` | fil de l'écran Marchés : titres de plusieurs éditeurs, chacun avec la mention exigée, sa date, son thème et sa langue ; dernière lecture et sources citées |
| `etape-b3-actualites-filtres.png` | filtres : en français, matières premières → deux titres d'AllAfrica (Brent, or), avec le lien vers AllAfrica que ses conditions exigent |
| `etape-b3-fiche-usdtnd-actualites.png` | fiche USD/TND : titres de la paire, communiqués des banques centrales et actualité tunisienne |

La console du navigateur est restée vide pendant ce parcours.

## Étape C, tranche C1 — portefeuilles (28/10/2026)

Prises par le parcours réel `e2e/portfolios.spec.ts` (un client neuf, inscrit et confirmé par Mailpit), à 14:23 UTC, en thème clair.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c1-portefeuilles-vide.png` | aucun portefeuille : l'écran explique ce qu'est un portefeuille et propose d'en ouvrir un |
| `etape-c1-portefeuille.png` | « Actions européennes », 25 000 EUR : 4 indicateurs avec leur bulle « C'est quoi ? », phrase « À retenir », journal des mouvements exportable en CSV |
| `etape-c1-portefeuilles.png` | deux portefeuilles, chacun dans sa devise : 25 000,00 EUR et 50 000,500 TND (le millime), le second réinitialisé |
| `etape-c1-portefeuille-nom-pris.png` | cas d'erreur : un nom déjà pris, majuscules comprises, est refusé et expliqué |

La console du navigateur n'a montré que la réponse 422 attendue du cas d'erreur.

## Étape C, tranche C2 — ordres et exécution (28/10/2026)

Prises par le parcours réel `e2e/trading.spec.ts` (un client neuf), à 15:20 UTC, Euronext Paris en séance, en thème clair.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c2-ticket.png` | ticket d'ordre ouvert depuis la fiche d'Airbus : dernier prix en direct, place « En séance », coût estimé par le modèle d'exécution (prix, fourchette, glissement, frais), total converti en dollars avec le taux EUR/USD et sa source |
| `etape-c2-journal-conversion.png` | journal du portefeuille en dollars après l'achat : ligne d'achat et ligne de frais, chacune avec « 10 AIR à 191,78 EUR » et « 1 EUR = 1,1137 USD (EURUSD) », source « Réel différé » |
| `etape-c2-ordres.png` | liste des ordres : achat au marché exécuté ; ordre à cours limité posé à 1,00 EUR, modifié à 6 titres, puis annulé |
| `etape-c2-vente-a-decouvert.png` | cas d'erreur : vendre 1 000 AIR quand on en détient 10 est refusé et expliqué (vente à découvert fermée, ADR-012 D1) |

La console du navigateur n'a montré que la réponse 422 attendue du cas d'erreur.

## Étape C, tranche C3 — positions et répartition (28/10/2026)

Prises par le parcours réel `e2e/positions.spec.ts` (un client neuf), à 15:40 UTC, en thème clair.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c3-positions-ouvertes.png` | portefeuille en dollars : position EUR/USD au dernier cours (heure), valeur et P&L latent en montant et en % ; répartition par classe (liquidités en gris, devises) et par devise (dollar, euro : la paire expose à sa devise de base) |
| `etape-c3-positions-fermees.png` | onglet « Fermées » : Coca-Cola achetée puis revendue, dates, prix d'entrée et de sortie, P&L réalisé (les coûts de fourchette et de frais), durée de détention |

La console du navigateur est restée vide pendant ce parcours.

## Étape C, tranche C4 — stop-loss, take-profit et stop suiveur (28/10/2026)

Prises par le parcours réel `e2e/protections.spec.ts` (un client neuf), à 16:16 UTC, en thème clair.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c4-protection.png` | position protégée : colonne « Protection » avec l'objectif (take-profit) et le stop suiveur à 5 %, son seuil du moment écrit en clair (« seuil 87,29 », 5 % sous le plus haut), message « Position protégée » ; phrases « À retenir » à une décimale (99,7 % en liquidités) |
| `etape-c4-protection-refusee.png` | fenêtre « Protéger » : un stop-loss au-dessus du dernier cours est refusé, avec la raison et le cours à respecter, écrit à la française (« 91,88 ») |

Le déclenchement automatique n'est pas montré par une capture : les cours réels ne se pilotent pas. Il est prouvé par les tests d'intégration qui publient des cours choisis (`ProtectionsIntegrationTest`). La console du navigateur est restée vide pendant ce parcours, sauf la réponse 422 attendue du refus.

## Étape C, tranche C5 — indicateurs de risque et de performance (28/10/2026)

Prises par le parcours réel `e2e/risk.spec.ts` (un client neuf : 1 000 EUR/USD et 5 Coca-Cola dans un portefeuille de 100 000 USD), à 18:38 UTC, en thème clair.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c5-risque.png` | carte « Risque et performance » : VaR 95 % à 1 jour (historique), volatilité, drawdown maximal, exposition ; rendement, Sharpe et Sortino avec le taux sans risque à côté, bêta face au S&P 500, Expected Shortfall, concentration ; VaR par les trois méthodes ; « À retenir » ; méthode, indice, taux directeur et sources citées avec leur licence ; badges « Synthétique » et « Réel différé » |
| `etape-c5-risque-positions.png` | carte « Risque de chaque position » : part, volatilité, VaR, bêta (duration et choc de taux vides : aucune obligation) ; carte de chaleur des corrélations, chiffre écrit dans chaque case ; « À retenir » : positions presque sans lien (−0,04) |

Les ratios très négatifs viennent du portefeuille presque tout en liquidités, non rémunérées dans le simulateur, face au taux directeur américain : l'écran l'explique. La console du navigateur est restée vide pendant ce parcours.

## Étape C, tranche C6a — limites de risque et feu de risque (28/10/2026)

Prises par le parcours réel `e2e/risk-limits.spec.ts` (un client neuf, 100 000 USD, 700 Coca-Cola envisagées), à 19:39 UTC, en thème clair.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c6a-feu-rouge.png` | feu rouge, score 100 : Coca-Cola passerait de 0 % à 64 % du portefeuille, au-delà de la limite de 40 % (bloquante) ; VaR et exposition avant → après ; trois raisons ; « Ordre bloqué par une limite de risque » ; bouton « Pourquoi ? » ; l'envoi est désactivé |
| `etape-c6a-limites.png` | carte « Limites de risque » après réglage : règle générale par instrument (40 %), exception pour KO (80 %), classes, devises, VaR ; origine de chaque limite |
| `etape-c6a-feu-orange.png` | même ordre après avoir relevé la limite de Coca-Cola à 80 % : feu orange (64 / 80 = 0,80, score 80), l'ordre est permis |

La console du navigateur est restée vide pendant ce parcours.

## Étape C, tranche C6b — score de diversification (28/10/2026)

Prises par le parcours réel `e2e/risk.spec.ts` (1 000 EUR/USD et 5 Coca-Cola dans 100 000 USD), à 20:05 UTC, en thème clair, places ouvertes comme en CI (`MARKET_SESSION_HOURS=ignored`).

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c6b-diversification.png` | bloc « Diversification » : 42 sur 100, moyenne ; positions 8,5 sur 50 (≈ 1,7 de même taille), classes 8,3 sur 25 (2 sur 4), corrélations 25 sur 25 (moyenne −0,04) ; deux suggestions ; position la plus lourde |
| `etape-c6b-risque.png` | carte « Risque et performance » complète, le bloc de diversification entre la VaR par méthode et la note de méthode |

La console du navigateur est restée vide pendant ce parcours.

## Étape C, tranche C6c-1 — effet de chaque ordre sur le risque (28/10/2026)

Prise par le parcours réel `e2e/risk.spec.ts` (5 Coca-Cola dans 100 000 USD), à 20:54 UTC, en thème clair, places ouvertes comme en CI (`MARKET_SESSION_HOURS=ignored`). L'ordre est passé depuis un second onglet : la carte de l'onglet du portefeuille s'est remplie seule, par WebSocket, sans rechargement.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c6c1-effet-ordres.png` | carte « Effet de vos derniers ordres » : achat de 5 KO ; part sur les marchés et poids de l'instrument 0,0 % → 0,5 % ; VaR 95 % à 1 jour aucune → 6,41 USD ; volatilité aucune → 0,1 % ; diversification aucune → 5 ; « À retenir » : l'ordre augmente le risque, VaR de 0,00 USD à 6,41 USD |

La console du navigateur est restée vide dans les deux onglets.

## Étape C, tranche C6c-2 — alertes de risque (28/10/2026)

Prise par le parcours réel `e2e/risk-limits.spec.ts` (5 Coca-Cola dans 100 000 USD, puis une limite pour KO abaissée à 0,2 %), à 21:17 UTC, en thème clair, places ouvertes comme en CI (`MARKET_SESSION_HOURS=ignored`). Les notifications sont fermées avant la capture.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c6c2-alerte.png` | carte « Alertes de risque » : limite bloquante dépassée, « KO : 0,5 % du portefeuille, au-delà de la limite de 0,2 % (bloquante) » ; ce que le client peut faire ; ouverte après un changement de limites, contrôlée, lue ; « À retenir » : un achat qui aggraverait la limite sera refusé |

Pendant le parcours, la notification « Nouvelle alerte de risque » s'est affichée ; une minute plus tard, la veille du marché a recontrôlé l'alerte sur la plateforme réelle (`checked_at` 21:17:05 pour une ouverture à 21:16:16). La console du navigateur est restée vide.

## Étape C, tranche C7a — historique des transactions (28/10/2026)

Prise par le parcours réel `e2e/history.spec.ts` (5 Coca-Cola et 1 000 EUR/USD dans 100 000 USD), à 21:40 UTC, en thème clair, places ouvertes comme en CI (`MARKET_SESSION_HOURS=ignored`).

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c7a-historique.png` | historique trié par montant (flèche sur « Montant ») : date, portefeuille, instrument, sens, type d'ordre, quantité, prix, montant et frais dans la devise de cotation ; « Exporter en CSV » ; pagination |

Pendant le parcours : historique vide au départ, filtre « KO » gardé après rechargement de la page, fichier CSV téléchargé et relu. La console du navigateur est restée vide.

## Étape C, tranche C7b — performance du portefeuille (28/10/2026)

Prise par le parcours réel `e2e/risk.spec.ts` (1 000 EUR/USD et 5 Coca-Cola dans 100 000 USD), à 22:50 UTC, en thème clair, places ouvertes comme en CI.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c7b-performance.png` | carte « Performance » d'un portefeuille ouvert le jour même : badges des données (synthétique, réel différé), P&L réalisé et latent (frais et fourchette de l'achat), « une seule journée pour l'instant », rendements de 1 jour à depuis le début face au S&P 500 (« dès l'ouverture », expliqué une fois), phrase « À retenir », sources citées |

La courbe à deux séries (portefeuille en trait plein, indice en tirets) apparaît dès le deuxième jour ouvré ; elle est vérifiée par les tests d'écran (`PerformanceCard.test.tsx`) et par le test d'accessibilité de l'interface seule (`portfolios.spec.ts`, données de deux jours). La console du navigateur est restée vide.

## Étape C, tranche C7c — tableau de bord personnalisé (29/10/2026)

Prise par le parcours réel `e2e/dashboard.spec.ts` (nouveau client, portefeuille de 100 000 USD), en thème clair, écran haut de 2 000 px pour le glisser-déposer.

| Fichier | Ce qu'elle montre |
|---|---|
| `etape-c7c-tableau-de-bord.png` | tableau de bord en mode « Personnaliser » : ajout d'un widget, retour à la disposition par défaut ; chaque widget avec sa poignée de glisser, « Monter », « Descendre », « Retirer » ; ordre choisi au clavier (Actualités retirées, Alertes montées) puis à la souris (Alertes glissées en tête) ; données réelles du portefeuille |

Le parcours vérifie aussi que l'ordre est gardé après rechargement, le retour au défaut, et que l'administrateur commence par « État des services ». La console du navigateur est restée vide.

## Fin de la Phase 4 — les quatre classes d'actifs (29/10/2026)

Prise par le parcours réel `e2e/asset-classes.spec.ts` (preuve d'OBJ-02), en thème clair, places ouvertes comme en CI.

| Fichier | Ce qu'elle montre |
|---|---|
| `fin-de-phase-quatre-classes.png` | répartition d'un portefeuille de 100 000 USD après quatre achats : 5 Coca-Cola (actions), 10 obligations du Trésor américain 2031, 1 once d'or (matières premières), 1 000 EUR/USD (devises), par classe et par devise |


### Limites à deux seuils (feuille de route vers la Phase 5, étape 1, 29/10/2026, ADR-012 D21)

Parcours réel `e2e/risk-limits.spec.ts`, thème clair, Coca-Cola autour de 92 USD dans un portefeuille de 100 000 USD.

| Fichier | Ce qu'elle montre |
|---|---|
| `limites-deux-seuils-feu-orange.png` | 500 Coca-Cola (45,9 %) : feu orange, score 72 (60 + 40 × 0,059 / 0,20), repère à 60 sur la jauge, seuils de la part (« avertissement au-delà de 40 % · blocage au-delà de 60 % »), raison en langage simple ; l'ordre passe |
| `limites-deux-seuils-feu-rouge.png` | 700 Coca-Cola (environ 64 %) : feu rouge, envoi bloqué, « au-delà du seuil de blocage de 60 % » |
| `limites-deux-seuils-carte.png` | carte « Limites de risque » : une ligne par limite, colonnes « Avertissement au-delà de » et « Blocage au-delà de » ; exception KO, blocage seul à 80 % |
| `limites-deux-seuils-alerte.png` | alerte « Seuil de blocage dépassé » ouverte après avoir abaissé le blocage de KO à 0,2 %, marquée comme lue |
