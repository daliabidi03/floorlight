# 00 — Résumé exécutif

Audit global EXT-238 de Floorlight · commit audité `732163e6` (`main`, après la PR #94) · plateforme réelle en service : web `0a0d1cd8d57d`, core-api `c6c96f7dc9b5`, gateway `9b81ae86b211`, market-engine `da41f44b708f`, ai-service `39cad0eb4e97`, risk-lab `a169b37aeb02` (liste complète : `09` § 1) · 24/11/2026, 08:35 → 12:30 environ · mission d'audit : **rien n'a été corrigé**.

## ⚠ Anomalie P0, en tête comme demandé

**AUD-01 — Des exécutions faites à des prix de rejeu ou de simulation sont comptées dans des portefeuilles présentés comme « Réel différé ».**

- **Ce qu'on voit.** Portefeuille d'exemple du trader de démonstration : vente stop de 15 AAPL à **221,49 USD** le 08/11 à 19:41:48 UTC, 83 minutes après un achat à 342,46 USD (AAPL vaut 349,08 le 24/11) ; achat à cours limité de 10 JPM à **208,75 USD** à 19:41:47 (316,66 le 24/11). La fiche affiche un P&L réalisé de **−1 839,55 USD** (dont −1 823,01 sur AAPL) et un gain latent de **+51,5 %** sur JPM sous l'étiquette « Réel différé » du bloc Performance (le titre porte « Simulé » et « Exemple », comme tout portefeuille d'argent virtuel) ; la vente AAPL est la **première ligne** de l'historique du trader.
- **Pourquoi.** Le journal d'audit montre, dans les mêmes secondes, un parcours de test administrateur qui bascule le moteur Réel différé → Rejeu historique (19:41:43,96) → Simulé (19:41:47,95) → Réel différé (19:41:52). Les ordres en attente des six portefeuilles d'exemple se sont exécutés aux prix du rejeu : les prix de référence enregistrés (221,55 et 208,69) sont exactement les clôtures d'AAPL et de JPM du **03/07/2024**. La source du prix d'exécution est **vide en base** et **absente de l'API** ; les transactions disent `exchangeRateSource: REAL_DELAYED`.
- **Ampleur.** 145 exécutions encore en base ont eu lieu hors du mode réel (12 sur les comptes de démonstration nommés, 115 sur les clients synthétiques, 18 sur des comptes de test supprimés). La série réelle du 24/11 n'en a pas ajouté, mais le mécanisme reste : **tout changement de mode exécute les ordres en attente de tous les comptes aux prix du nouveau mode, sans le dire.**
- **Pourquoi P0.** Le calcul est exact (recalculé au centime) ; ce sont ses entrées qui contredisent la provenance affichée, ce que la règle d'or 19 interdit, sur les comptes que le jury verra.
- **Preuves** : `03` § 1, `07` AUD-01, `preuves/resultats/mode-exec2.txt`. **Correction proposée** : lot 0 de `08`, sur autorisation distincte.

## État global

Floorlight est une plateforme **fonctionnellement complète et sérieuse** : les 50 écrans de l'application sont construits, les 10 workflows de la mission tournent de bout en bout sur la plateforme réelle (298 parcours verts sur 302 dans la série, les 4 rouges expliqués et 3 verts au nouveau passage), les calculs financiers recalculés à la main sont **exacts** (valorisation 42/42, VaR, ES, volatilité, Sharpe, Sortino, drawdown à 10⁻⁶, backtest, frais), les contrats d'API en service sont identiques à ceux du dépôt, le contrôle d'accès tient côté serveur (1 250 lectures, 424 écritures interdites, jetons falsifiés, IDOR : aucun accès obtenu à tort), l'IA dit honnêtement qu'elle ne bat pas sa référence, et l'interface est propre (0 débordement, 0 texte sous 12 px, 0 erreur de console sur 312 captures ; une seule violation axe dans le thème réel des pages ; accessibilité Lighthouse 100 sur 16 pages sur 17).

Ses faiblesses sont **aux frontières de sa promesse de données réelles et dans son exploitation** : des exécutions sans provenance (AUD-01, AUD-04), des volumes faux depuis le passage au réel différé (AUD-03), une obligation datée le dimanche (AUD-05), des statistiques d'usage qui comptent les tests comme des clients (AUD-28) ; une configuration pas prête pour une démonstration en réseau (AUD-02) ; une chaîne de vérification affaiblie depuis l'arrêt de la CI (typecheck rouge sur `main`, 20 PR sans CI) ; un assistant Dali au bord de son seuil ; et des comptes de démonstration qui montrent des pages vides ou des traces de test.

**Maturité.** Produit : prototype avancé, démontrable. Intégrité des données : bonne pour les calculs, à consolider pour la provenance des exécutions et les volumes. Qualité logicielle : élevée (tests nombreux, code propre), mais vérification de fin de PR incomplète depuis le 05/11. Exploitation : poste de développement, pas un déploiement.

## Chiffres clés

| Indicateur | Valeur |
|---|---|
| Routes inventoriées et auditées | **73** (52 écrans de `navigation.ts`, dont 2 d'authentification, + 21 routes publiques, liens reçus par e-mail, redirection, page introuvable) |
| Fiches de page (périmètre de la mission et pages de détail) | **52** : **30 conformes**, 6 avec seulement des réserves mineures (P3) ou une capture impossible, **16 touchées par une anomalie P0 à P2** |
| Anomalies (dédupliquées) | **38** : **P0 1 · P1 2 · P2 10 · P3 25** (35 confirmées, 3 suspectées) |
| Workflows | **10** : 8 validés, 1 validé avec réserve (trading, AUD-01), 1 partiellement non vérifiable (clôture d'un concours), **0 échoué** ; 71 étapes : 69 prouvées par un parcours vert, 1 par Mailpit, 1 non vérifiable |
| Familles de données financières | **24** : **19 traçables et justes**, 2 traçables mais fausses (volumes), 1 traçable avec une date décalée (obligation), 1 traçable partiellement (coûts d'exécution), **1 non traçable** (prix d'une exécution) |
| Recalculs indépendants | portefeuille 42/42, risque 13/13, backtest 4 stratégies conformes (une convention non écrite), jeu actuariel 3/3 |
| Tests existants | lint vert ; **typecheck rouge** (mypy risk-lab) ; Vitest 1 866 ; pytest 2 380 ; Java 1 229 ; interface 464 ; série réelle 298 + 3 au nouveau passage |
| Sécurité | 0 accès obtenu à tort ; **8 secrets à leur valeur d'exemple publique** ; web publié sur toutes les interfaces |
| Performance | Lighthouse téléphone de **91 à 99** sur les 17 pages de l'application (objectif 95 manqué par le tableau de bord 91, Marchés, Stratégies, Agent IA 94) ; accueil public non mesurable sur machine calme pendant l'audit (89 puis 84 sous forte charge) ; accessibilité 100 sauf une page (99) ; 0 réponse 429 ; tableau de bord 14 requêtes au premier écran pour 15 |

## Les 10 problèmes les plus urgents

1. **AUD-01 (P0)** — exécutions au prix d'un rejeu comptées comme réelles ; tout changement de mode exécute les ordres en attente sans le dire.
2. **AUD-02 (P1)** — 8 secrets à leur valeur d'exemple publiée (dont le compte administrateur de démonstration) et interface joignable depuis le réseau local.
3. **AUD-03 (P1)** — volumes des bougies réelles gonflés (×2 à ×9) et volume relatif faux sur Marchés ; deux volumes contradictoires sur la fiche d'un titre.
4. **AUD-04 (P2)** — la provenance du prix d'une exécution n'est ni exposée ni, avant le 18/11, enregistrée.
5. **AUD-06 et AUD-07 (P2)** — `task typecheck` rouge sur `main` depuis le 20/11, et 20 PR fusionnées sans CI avec une vérification locale incomplète.
6. **AUD-21 (P2)** — la performance d'un portefeuille et les signaux de l'IA dépassent 10 s sous charge (504).
7. **AUD-28 (P2)** — les statistiques comptent les comptes de test comme des « clients réels ».
8. **AUD-10 (P2)** — pages vides ou traces de test sur les comptes de démonstration (portefeuilles modèles, stress tests publiés, Salle des jeux, historique Dali, compte administrateur).
9. **AUD-05 (P2)** — bougies de l'obligation datées le dimanche ; fenêtre de risque en retard de deux séances.
10. **AUD-08 et AUD-09 (P2)** — Dali exactement à son seuil d'évaluation ; 129 fiches du glossaire incomplètes, dont SHAP et LIME.

## Feuille de route recommandée (détail : `08`)

- **Lot 0, avant toute démonstration** : secrets et liaison réseau (AUD-02) ; provenance et mode de chaque exécution exposés (AUD-04) ; décision écrite sur les ordres en attente pendant un rejeu (AUD-01) ; parcours de changement de mode isolés ; portefeuilles d'exemple recréés (autorisation).
- **Lot 1, données de marché** : volumes (AUD-03), dates des obligations (AUD-05), décimaux et libellés de provenance.
- **Lot 2, qualité** : typecheck, vérification locale complète, marge de Dali, glossaire, 403 avant validation, outils de test (`audit:site`, Mailpit).
- **Lot 3, performance** : logos statiques, blocs différés, caches des routes lentes.
- **Lot 4, démonstration** : préparer les données par l'interface (`10`, « Pour la soutenance »).

## Verdict

**Floorlight fonctionne et calcule juste, mais il ne peut pas encore garantir, sur les comptes de démonstration, que chaque chiffre « Réel différé » vient bien d'un cours réel.** Aucune nouvelle fonctionnalité (EXT-239 et suivantes) avant le lot 0 et les conditions de `10`.

## Limites de cet audit

- **Pas d'auditeurs indépendants** : les trois sous-agents de la session avaient déjà servi (règle d'or 8). L'audit a été mené par l'auteur du code, avec des méthodes mécaniques (recalculs indépendants, sondes directes de l'API, mesures automatiques avant les notes de design). Les briefs des trois auditeurs sont prêts (`09` § 7).
- **Machine saturée** pendant la série réelle (charge jusqu'à 37, swap plein) : certains échecs et mesures Lighthouse en dépendent ; tout échec a été rejoué et classé.
- **Non mesuré** : charge réelle de dizaines d'utilisateurs, fuites mémoire sur une longue session, requêtes N+1 en base, dépendances obsolètes (`06` § 6) ; clôture d'un concours à sa date.
