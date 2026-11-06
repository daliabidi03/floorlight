# ADR-040 — Fonctionnalités originales

- **Statut :** accepté le 07/11/2026 (autonomie de phase, CLAUDE.md §14).
- **Exigences concernées :** EXT-01 à EXT-06, EXT-09, EXT-10, EXT-12 à EXT-16.
- **Liens :** `docs/01-cahier-des-charges.md` §12, `docs/formules.md` F-EXT-*.

## D1 — « Pourquoi ce prix bouge ? » : rapprocher, jamais conclure (EXT-10)

**Ce qui est inhabituel** ne change pas : ce sont les détecteurs d'IA-PRD-03, z-score et Isolation Forest, déjà marqués sur le graphique. Rien n'est désigné à la main.

**Fenêtre :** la veille, le jour même et le lendemain de la séance. Le lendemain compte, car un article suit souvent le mouvement ; la distance est affichée, et un article du lendemain ne peut pas se lire comme une annonce.

**Ce qui est cherché :** les actualités qui citent l'instrument ou sa zone monétaire, et les événements du calendrier de cette zone. Pour une action, la zone vient de sa devise : une décision de la Fed touche Coca-Cola.

**Rien n'est présenté comme une cause.** Une phrase le rappelle à chaque ouverture. S'il n'y a rien, l'écran le dit, et il distingue deux cas : rien dans une période couverte, ou une séance plus ancienne que les actualités gardées. Le silence d'une période non couverte ne veut pas dire qu'il ne s'est rien passé.

**Écarté :** un score de lien entre un article et un mouvement. Il donnerait l'apparence d'une preuve à une simple coïncidence.

## D2 — Le détecteur de surapprentissage compte les essais de chacun (EXT-14)

**Un essai** est un réglage distinct d'une stratégie de la bibliothèque, pour une personne, sur un instrument et une période. Un backtest compte autant qu'un réglage automatique. Rejouer le même réglage ne compte pas : essayer dix fois la même chose n'est pas en essayer dix. Les essais d'une autre personne ne comptent pas non plus : le hasard qu'on a exploité est le sien.

**Pour une stratégie construite sans code,** il n'y a pas de grille de réglage : le détecteur vise les stratégies de la bibliothèque, qui ont des paramètres bornés.

**Le test hors échantillon :** le réglage ne reçoit jamais les 20 % de séances gardées, car ces séances ne sont pas passées au moteur. Le meilleur réglage y est joué une seule fois.

**La grille :** autour de chaque valeur par défaut (50 %, 75 %, 100 %, 125 %, 150 %), dans les bornes du paramètre, 24 réglages au plus. Une combinaison impossible (moyenne courte plus longue que la longue) est écartée.

**Une limite, dite ici :** le choix de la meilleure stratégie entre plusieurs modèles de la bibliothèque n'est pas compté d'un modèle à l'autre. Le compte est par modèle.

**La règle d'avertissement (F-EXT-02) :** le Sharpe hors échantillon perd plus de la moitié, ou le Sharpe dégonflé reste sous 95 %. Deux seuils simples, écrits dans `overfit_warning` et vérifiés un par un par les tests.

## D3 — L'éventail des chemins : bootstrap par blocs de 20 séances (EXT-15)

| Option | Pour | Contre |
|---|---|---|
| **Blocs de 20 séances tirés avec remise (retenue)** | garde ce qui lie des séances proches, sans modèle à supposer ; simple à expliquer | la longueur de bloc reste un choix |
| Tirage séance par séance | le plus simple | casse les périodes agitées : la volatilité paraît trop régulière |
| Simulation par un modèle (GBM, Merton) | le moteur existe | ne montrerait plus l'histoire de cet actif, mais celle du modèle |

**20 séances** : à peu près un mois de bourse, l'ordre de grandeur de ce qui lie les séances entre elles sur des données journalières.

**Le rejeu passe par `run_strategy`,** donc par le même modèle d'exécution que le backtest et le trading manuel. Écart de nuit et mouvement de séance sont tirés ensemble, avec la même séance : le coût d'exécution de l'ouverture reste juste.

**Graine fixe :** deux lancements donnent le même éventail. La graine est enregistrée et affichée.

**Les chemins portent le badge « Synthétique » :** ils n'ont jamais eu lieu. Le « Backtest réel » reste à côté, et sa place dans la distribution est dite.
