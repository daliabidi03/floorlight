import { LogOut, MonitorSmartphone } from "lucide-react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { formatDate, formatRelativeTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useMySessions } from "../hooks/useMySessions";

/**
 * Sessions actives (EXT-102) : chaque appareil connecté, depuis quand, sa dernière activité ;
 * fermer celle d'un autre appareil (téléphone perdu, ordinateur partagé).
 */
export function SessionsCard() {
  const { sessions, isLoading, error, retry, close, closingId, problem } = useMySessions();
  return (
    <Card title="Sessions actives" description="Les appareils connectés à votre compte.">
      {isLoading && <Skeleton className="h-16 w-full" />}
      {error !== null && (
        <ErrorState message="Vos sessions n'ont pas pu être chargées." onRetry={retry} />
      )}
      {sessions !== null && (
        <ul className="flex flex-col divide-y divide-border">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 items-start gap-3">
                <MonitorSmartphone
                  size={18}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-text-muted"
                />
                <div className="min-w-0">
                  <p className="font-medium">
                    {session.deviceLabel ?? "Appareil inconnu"}
                    {session.isCurrent && (
                      <span className="ml-2 text-sm font-normal text-gain-text">Cet appareil</span>
                    )}
                  </p>
                  <p className="text-sm text-text-muted">
                    Connecté le {formatDate(session.startedAt)} · dernière activité{" "}
                    {formatRelativeTime(session.lastActiveAt)}
                  </p>
                </div>
              </div>
              {!session.isCurrent && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<LogOut size={16} aria-hidden="true" />}
                  disabled={closingId !== null}
                  aria-label={`Fermer la session ${session.deviceLabel ?? "de l'appareil inconnu"}`}
                  onClick={() => {
                    close(session.id);
                  }}
                >
                  {closingId === session.id ? "Fermeture…" : "Fermer"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {problem !== null && (
        <div className="mt-4">
          <ProblemNotice problem={problem} />
        </div>
      )}
    </Card>
  );
}
