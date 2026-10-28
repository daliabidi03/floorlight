# floorlight-execution-model

Le **modèle d'exécution unique** de Floorlight ([ADR-002 D7](../../docs/decisions/ADR-002-architecture.md), TRD-02) : écrit une seule fois, il sert au trading manuel (via `market-engine`, `POST /internal/v1/executions/simulate`), au backtesting (Phase 5) et à l'agent de trading (Phase 7). Fonctions pures, en `Decimal`, sans dépendance.

| Module | Rôle |
|---|---|
| `orders.py` | l'ordre à exécuter : sens, type (au marché, limite, stop, stop-limite), quantité restante |
| `market.py` | l'état du marché : dernier prix, pas, quotité, volatilité, volume quotidien moyen, séance ouverte |
| `parameters.py` | coûts par classe d'actif (fourchette, frais, impact, participation) et version du modèle |
| `costs.py` | formules : prix acheteur / vendeur, impact en racine carrée, arrondi au pas, frais, quantité exécutable |
| `execution.py` | `simulate_execution` : place fermée, stop, limite, quantité, prix, frais ; ou raison de l'attente |

Formules et exemples calculés à la main : [`docs/formules.md`](../../docs/formules.md), F-TRD-04 à F-TRD-07.

```bash
uv sync
uv run pytest
uv run ruff check . && uv run mypy src tests
```
