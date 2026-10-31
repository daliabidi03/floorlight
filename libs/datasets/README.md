# floorlight-datasets

Jeux de données réels de l'IA (Phase 7), du stress testing (Phase 8) et de l'actuariat (Phase 9) : téléchargement tracé, préparation et contrôles de qualité (étape 4, [ADR-020](../../docs/decisions/ADR-020-jeux-de-donnees-de-l-ia.md)).

Lancé sur le poste, sans Docker : `task data:ml` télécharge puis prépare tout ; `task data:ml:prepare` relance seulement la préparation et les contrôles, sans réseau. `ONLY="fdic eba"` limite à quelques jeux.

- Fichiers bruts : `data/raw/<dossier du jeu>/`, avec `manifest.json` (source, licence, adresse, taille, empreinte SHA-256, date de récupération).
- Tables préparées : `data/processed/<dossier du jeu>/<table>.parquet`, avec `quality-report.json`.
- Rien de tout cela n'est versionné ; seul le `README.md` de chaque dossier l'est (source, licence, colonnes, transformations, résultats des contrôles).

| Module | Rôle |
|---|---|
| `download.py` | télécharge un fichier : en-tête `User-Agent` du projet (sans adresse personnelle), nouvel essai sur 429 et 5xx, empreinte SHA-256 vérifiée quand elle est connue, écriture sans fichier tronqué. Inscrit chaque fichier au manifeste. |
| `quality.py` | contrôles d'un tableau : valeurs manquantes, doublons, dates (lisibles, bornées, croissantes, aucune date future), unités, plages de valeurs, étiquettes permises, nombre de lignes, règles propres au jeu. Chaque contrôle bloque ou est seulement signalé. |
| `dataset.py` | ce qu'est un jeu pour la commande : son dossier, son téléchargement, sa préparation |
| `sources/` | un module par jeu : source, licence, adresses, préparation et contrôles |
| `catalog.py` | les jeux retenus, dans l'ordre du téléchargement |
| `__main__.py` | la commande `download` / `prepare` ; code 1 si un contrôle bloquant échoue |

```bash
uv sync
uv run pytest
uv run ruff check . && uv run mypy src tests
```
