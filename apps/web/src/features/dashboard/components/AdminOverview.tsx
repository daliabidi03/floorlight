import { Link } from "react-router";

import { countOf, formatDateTime, formatNumber, formatTime } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useAdminOverview } from "../hooks/useAdminOverview";
import { ROLE_LABELS, type DashboardRole } from "../utils/dashboard-role";

const ROLES: DashboardRole[] = ["TRADER", "INSTRUCTOR", "ANALYST", "ADMIN"];

function ReadingError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const problem = toProblem(error);
  return (
    <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={onRetry} />
  );
}

/**
 * Ce que l'administration lit en plus du pilotage (EXT-127) : qui utilise la plateforme, ce qui
 * vient de se passer (journal d'audit), l'état de Dali, et l'aperçu des tableaux de bord des
 * autres rôles. Des nombres et des pseudonymes : aucune adresse, aucune clé.
 */
export function AdminOverview() {
  const overview = useAdminOverview();
  const { accounts, audit, dali } = overview;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6">
        <Card title="Utilisateurs actifs" description="Comptes actifs de chaque rôle.">
          {accounts !== null && (
            <>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                {ROLES.map((role) => (
                  <div key={role} className="flex flex-col gap-0.5">
                    <dt className="text-sm text-text-muted">{ROLE_LABELS[role]}</dt>
                    <dd className="font-numeric text-2xl text-text">
                      {formatNumber(accounts.activeByRole[role] ?? 0, 0)}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-text">
                <Link to="/admin/users" className="underline underline-offset-2">
                  {countOf(accounts.createdRecently, "nouveau compte", "nouveaux comptes")}
                </Link>
                {/* Sans la démonstration ni les comptes d'essai (EXT-242) */}
                {` en ${String(accounts.windowDays)} jours`}
              </p>
            </>
          )}
          {accounts === null && overview.accountsError !== null && (
            <ReadingError error={overview.accountsError} onRetry={overview.retryAccounts} />
          )}
          {accounts === null && overview.accountsError === null && (
            <Skeleton className="h-36 w-full" />
          )}
        </Card>
        <Card title="Dali">
          {dali !== null && (
            <>
              {!dali.isModelEnabled && <p className="text-sm text-text">Moteur interne.</p>}
              <ul className="flex flex-col divide-y divide-border">
                {dali.models.map((model) => (
                  <li
                    key={model.name}
                    className="flex flex-wrap items-baseline justify-between gap-2 py-2.5"
                  >
                    <span className="font-mono text-sm text-text">{model.name}</span>
                    <span
                      className={
                        model.restingUntil === null
                          ? "text-sm text-text"
                          : "text-sm text-warning-text"
                      }
                    >
                      {model.restingUntil === null
                        ? "Disponible"
                        : `Quota atteint, de retour à ${formatTime(new Date(model.restingUntil))}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-text-muted">
                {`${countOf(dali.exchangeCount, "échange", "échanges")}, ${countOf(dali.userCount, "compte", "comptes")}`}
              </p>
            </>
          )}
          {dali === null && overview.daliError !== null && (
            <ReadingError error={overview.daliError} onRetry={overview.retryDali} />
          )}
          {dali === null && overview.daliError === null && <Skeleton className="h-36 w-full" />}
        </Card>
      </div>
      <Card title="Événements">
        {audit !== null && (
          <>
            <ul className="flex flex-col divide-y divide-border">
              {audit.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-0.5 py-2.5">
                  <span className="text-sm text-text">{entry.actionLabel}</span>
                  <span className="text-xs text-text-muted">
                    {`${entry.actorDisplayName ?? "Système"} · ${formatDateTime(entry.occurredAt)}`}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              to="/admin/audit-log"
              className="mt-3 inline-block text-sm text-text underline underline-offset-2"
            >
              Journal
            </Link>
          </>
        )}
        {audit === null && overview.auditError !== null && (
          <ReadingError error={overview.auditError} onRetry={overview.retryAudit} />
        )}
        {audit === null && overview.auditError === null && <Skeleton className="h-36 w-full" />}
      </Card>
    </div>
  );
}
