import { LogOut, MonitorSmartphone } from "lucide-react";

import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import type { SessionResponse } from "@/shared/lib/api/generated/core-api";
import { formatDate, formatNumber, formatRelativeTime } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useMySessions } from "../hooks/useMySessions";

/** Les autres sessions montrées une à une ; au-delà, leur nombre et « Fermer les autres sessions ». */
const VISIBLE_OTHERS = 4;

function plural(count: number, one: string, many: string): string {
  return `${formatNumber(count, 0)} ${count > 1 ? many : one}`;
}

/**
 * Sessions actives (EXT-102) : cet appareil, puis les quatre autres les plus récentes, depuis
 * quand, leur dernière activité ; fermer celle d'un autre appareil (téléphone perdu, ordinateur
 * partagé), ou toutes les autres d'un coup.
 */
export function SessionsCard() {
  const {
    sessions,
    isLoading,
    error,
    retry,
    close,
    closingId,
    closeOthers,
    isClosingOthers,
    closedOthers,
    problem,
  } = useMySessions();
  const current = sessions?.filter((session) => session.isCurrent) ?? [];
  const others = sessions?.filter((session) => !session.isCurrent) ?? [];
  const hiddenCount = Math.max(others.length - VISIBLE_OTHERS, 0);
  const isBusy = closingId !== null || isClosingOthers;
  return (
    <Card title="Sessions actives" description="Les appareils connectés à votre compte.">
      {isLoading && <Skeleton className="h-16 w-full" />}
      {error !== null && (
        <ErrorState message="Vos sessions n'ont pas pu être chargées." onRetry={retry} />
      )}
      {sessions !== null && (
        <ul className="flex flex-col divide-y divide-border">
          {[...current, ...others.slice(0, VISIBLE_OTHERS)].map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              isBusy={isBusy}
              isClosing={closingId === session.id}
              onClose={() => {
                close(session.id);
              }}
            />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm text-text-muted">
            {hiddenCount > 0
              ? `et ${plural(hiddenCount, "autre session", "autres sessions")}`
              : plural(others.length, "autre session ouverte", "autres sessions ouvertes")}
          </p>
          <Button
            variant="secondary"
            size="sm"
            icon={<LogOut size={16} aria-hidden="true" />}
            disabled={isBusy}
            onClick={closeOthers}
          >
            {isClosingOthers ? "Fermeture…" : "Fermer les autres sessions"}
          </Button>
        </div>
      )}
      <p role="status" className="mt-2 text-sm text-gain-text empty:hidden">
        {closedOthers === null
          ? ""
          : `${plural(closedOthers, "session fermée", "sessions fermées")}.`}
      </p>
      {problem !== null && (
        <div className="mt-4">
          <ProblemNotice problem={problem} />
        </div>
      )}
    </Card>
  );
}

interface SessionRowProps {
  session: SessionResponse;
  isBusy: boolean;
  isClosing: boolean;
  onClose: () => void;
}

function SessionRow({ session, isBusy, isClosing, onClose }: SessionRowProps) {
  const device = session.deviceLabel ?? "Appareil inconnu";
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-3">
        <MonitorSmartphone
          size={18}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-text-muted"
        />
        <div className="min-w-0">
          <p className="font-medium">
            {device}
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
          disabled={isBusy}
          aria-label={`Fermer la session ${session.deviceLabel ?? "de l'appareil inconnu"}`}
          onClick={onClose}
        >
          {isClosing ? "Fermeture…" : "Fermer"}
        </Button>
      )}
    </li>
  );
}
