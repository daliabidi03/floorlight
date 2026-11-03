# floorlight-audit

Journal d'audit des services Python (ai-service, risk-lab) : [ADR-007 D12](../../docs/decisions/ADR-007-marches-et-donnees.md), [ADR-028](../../docs/decisions/ADR-028-ia-des-marches.md), SEC-07.

1. Une action d'administration s'inscrit dans la table `audit_outbox` du service, **dans la transaction du changement** (`record_action`) : elle n'existe que si le changement existe.
2. Une boucle du worker livre les actions en attente au journal chaîné de core-api, `POST /internal/v1/audit-events`, avec le jeton de service (`deliver_audit_events_forever`). Livraison au moins une fois : core-api ignore une action déjà reçue (même identifiant).
3. Une action refusée ou non livrée reste en attente, avec son nombre d'essais et sa dernière erreur.

Le service qui livre donne son nom (`service`) : il est inscrit dans chaque ligne du journal.

| Module | Rôle |
|---|---|
| `outbox.py` | `AuditEvent`, `Author`, `record_action`, `AuditOutbox` (lecture et suivi des envois) |
| `delivery.py` | `deliver_pending`, `deliver_audit_events_forever` |

market-engine garde pour l'instant sa propre copie de ce code (`app/services/audit_outbox.py`, `audit_delivery.py`), écrite avant cette bibliothèque.

## Table `audit_outbox` (à créer par la migration de chaque service)

```sql
CREATE TABLE audit_outbox (
    id             uuid PRIMARY KEY,
    occurred_at    timestamptz NOT NULL,
    actor_id       uuid NOT NULL,
    actor_roles    text[] NOT NULL,
    action         text NOT NULL CHECK (action ~ '^[A-Z][A-Z_]{2,59}$'),
    target_type    text NOT NULL,
    target_id      text NOT NULL,
    details        jsonb NOT NULL,
    correlation_id text,
    attempts       integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    last_error     text,
    delivered_at   timestamptz
);
CREATE INDEX audit_outbox_pending ON audit_outbox (occurred_at) WHERE delivered_at IS NULL;
```
