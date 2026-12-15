# floorlight-jobs

Calculs longs des services Python (backtest, entraînement, stress test, provisionnement) : [ADR-002 D8](../../docs/decisions/ADR-002-architecture.md), [ADR-021](../../docs/decisions/ADR-021-strategies-et-backtesting.md).

1. L'API crée le job (`JobRepository.enqueue`) et répond `202 Accepted` avec son identifiant.
2. Le worker du service (même image, autre commande) le prend avec `SELECT … FOR UPDATE SKIP LOCKED` : deux workers ne prennent jamais le même job.
3. Le calcul dit où il en est (`ProgressReporter.report`) : la base garde l'avancement et le battement de cœur, Redis `jobs.events` le publie, core-api le relaie au propriétaire sur `/user/queue/jobs`.
4. Le job finit `SUCCEEDED` (avec l'identifiant de son résultat), `FAILED` (avec une explication) ou `CANCELLED` (annulation demandée par l'utilisateur, prise en compte au point d'avancement suivant).
5. Un job `RUNNING` sans battement de cœur depuis 2 minutes passe `FAILED` (« interrompu ») : il peut être relancé.
6. Base indisponible : le worker ne s'arrête pas. Il réessaie après 1, 2, 4, 8, 16 puis 30 s au plus, et ne donne plus signe de vie (`beat`) tant que la base ne répond pas : la vérification de santé du conteneur le voit. Quand la base revient, il reprend les jobs en attente ; un job coupé en plein calcul finit `FAILED` (« base de données indisponible ») au premier tour réussi, sans être relancé de lui-même (EXT-243, D.1).

| Module | Rôle |
|---|---|
| `model.py` | `Job`, `JobStatus` |
| `repository.py` | la table `jobs` du schéma du service |
| `worker.py` | `JobWorker` (boucle), `ProgressReporter`, `JobCancelledError`, `JobFailedError` |
| `events.py` | message publié sur `jobs.events` (sans paramètres ni résultats) |

## Table `jobs` (à créer par la migration de chaque service)

```sql
CREATE TABLE jobs (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    kind text NOT NULL,
    status text NOT NULL
        CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
    progress smallint NOT NULL CHECK (progress BETWEEN 0 AND 100),
    message text NOT NULL,
    parameters jsonb NOT NULL,
    result_id uuid,
    error text,
    is_cancel_requested boolean NOT NULL,
    created_at timestamptz NOT NULL,
    started_at timestamptz,
    heartbeat_at timestamptz,
    finished_at timestamptz
);
CREATE INDEX jobs_waiting ON jobs (created_at) WHERE status = 'QUEUED';
CREATE INDEX jobs_running ON jobs (heartbeat_at) WHERE status = 'RUNNING';
CREATE INDEX jobs_by_owner ON jobs (owner_id, created_at DESC);
```

```bash
uv sync
uv run pytest          # PostgreSQL réel (Testcontainers) : Docker requis
uv run ruff check . && uv run mypy src tests
```
