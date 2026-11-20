import { ChevronDown, Clock } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useState } from "react";

import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { MarketsStatusPanel } from "@/features/markets/components/MarketsStatusPanel";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { useSessionSummary } from "@/features/markets/hooks/useSessionSummary";
import { sessionLines } from "@/features/dashboard/utils/dashboard-text";
import { dataModeSummary } from "@/features/markets/utils/data-mode";
import { formatReplaySpeed, replayMoment } from "@/features/markets/utils/replay-clock";
import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";
import {
  formatClock,
  formatDateTimeSeconds,
  formatDayWithWeekday,
  formatPlainNumber,
  formatTime,
  formatZone,
  isoDayIn,
} from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { pricesDescription } from "./disclaimer";

const ONE_SECOND_MS = 1000;

/** Le séparateur fin entre les trois informations de la pastille. */
function Divider() {
  return <span aria-hidden="true" className="h-4 w-px shrink-0 bg-border max-sm:hidden" />;
}

/**
 * Horloge de séance (docs/02 §4, EXT-132) : l'heure dans le fuseau de l'utilisateur, les places en
 * séance et le mode des données (Simulé, Rejeu, Réel différé), réunis dans une seule pastille,
 * toujours visible (CLAUDE.md §5). Un clic ouvre le détail : l'heure et le jour, le mode des données
 * expliqué, chaque place avec son état. En Rejeu historique, la date et l'heure du passé rejoué.
 */
export function SessionClock({ canReadMarkets }: { canReadMarkets: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const timezone = usePreferencesStore((state) => state.timezone);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, ONE_SECOND_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div role="group" aria-label="Horloge de séance" className="flex min-w-0 items-center">
      {canReadMarkets ? (
        <SessionPill now={now} timezone={timezone} />
      ) : (
        <span className="topbar-chip">
          <Clock size={14} aria-hidden="true" className="text-text-muted" />
          <time dateTime={now.toISOString()} className="font-numeric text-text">
            {formatTime(now, timezone)}
          </time>
        </span>
      )}
    </div>
  );
}

/** La pastille et son détail : une seule commande, au lieu de trois puces voisines. */
function SessionPill({ now, timezone }: { now: Date; timezone: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { status } = useMarketFeedStatus();
  const { markets, error } = useMarketStatuses();
  const replayed = status === null ? null : replayMoment(status, now);
  const mode = status === null ? null : dataModeSummary(status, timezone);
  const openCount = markets.filter((market) => market.sessionState === "OPEN").length;
  const isReady = error === null && markets.length > 0;
  const shown = replayed ?? now;
  return (
    // Une liste de toutes les places : la page est bloquée pendant l'ouverture, la liste défile
    // seule (EXT-100) ; Échap et un clic à l'extérieur ferment
    <Popover.Root modal open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger className="topbar-chip group min-w-0 gap-2 pr-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {/* Le point dit s'il y a une séance en cours ; le texte le dit aussi (couleur jamais seule) */}
        <span
          aria-hidden="true"
          className={classNames(
            "size-2 shrink-0 rounded-full",
            mode?.isDegraded === true
              ? "bg-warning"
              : openCount > 0
                ? "bg-accent"
                : "bg-text-muted",
          )}
        />
        {replayed === null ? (
          <time dateTime={now.toISOString()} className="font-numeric text-sm text-text">
            {/* Sur un téléphone, l'heure sans les secondes : la barre tient dès 320 px */}
            <span className="max-sm:hidden">{formatTime(now, timezone)}</span>
            <span className="sm:hidden">{formatClock(now, timezone)}</span>
            {/* Le fuseau de l'heure affichée, sur les écrans larges (EXT-196) */}
            <span className="ml-1 text-xs text-text-faint max-lg:hidden">
              {formatZone(now, timezone)}
            </span>
          </time>
        ) : (
          <span className="flex min-w-0 items-center gap-1 text-sm">
            <time
              dateTime={replayed.toISOString()}
              aria-label={`Heure rejouée : ${formatDateTimeSeconds(replayed, timezone)}`}
              className="truncate font-numeric text-text"
            >
              {formatDateTimeSeconds(replayed, timezone)}
            </time>
            <span className="font-numeric text-text-muted" title="Vitesse du rejeu">
              {formatReplaySpeed(status?.replay?.speed ?? 1)}
            </span>
          </span>
        )}
        <Divider />
        {/* Le nom lu reprend le texte visible (WCAG 2.5.3) : « marchés : 38/71 ouverts » */}
        <span className="text-sm text-text-muted">
          <span className="sr-only">, marchés :</span>{" "}
          {error !== null && <span className="sr-only">état indisponible</span>}
          {error === null && !isReady && <span className="sr-only">chargement</span>}
          {isReady && (
            <>
              <span className="font-numeric max-sm:sr-only">
                {formatPlainNumber(openCount)}/{formatPlainNumber(markets.length)}
              </span>{" "}
              <span className="sr-only xl:not-sr-only">ouverts</span>
            </>
          )}
        </span>
        {mode !== null && (
          <>
            <Divider />
            <span
              title={mode.reason ?? undefined}
              className={classNames(
                "inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap",
                mode.isDegraded ? "text-warning-text" : "text-text-muted",
              )}
            >
              <span className="sr-only">,</span>{" "}
              <mode.Icon size={13} aria-hidden="true" className="shrink-0" />
              <span className="max-lg:sr-only">{mode.label}</span>
            </span>
          </>
        )}
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="shrink-0 text-text-muted transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none max-sm:hidden"
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          collisionPadding={16}
          aria-label="Séance et marchés"
          className="z-50 flex w-[22rem] max-w-[calc(100vw-2rem)] max-h-[min(34rem,var(--radix-popover-content-available-height))] flex-col gap-4 overflow-y-auto rounded-card border border-border bg-surface-1 p-4 text-sm text-text"
        >
          <SessionMoment shown={shown} isReplay={replayed !== null} timezone={timezone} />
          <SessionCounts />
          {status !== null && <DataModeDetail status={status} />}
          <MarketsStatusPanel
            markets={markets}
            hasError={error !== null}
            timezone={timezone}
            onNavigate={() => {
              setIsOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** L'heure en grand, le jour en toutes lettres, et le fuseau. */
function SessionMoment({
  shown,
  isReplay,
  timezone,
}: {
  shown: Date;
  isReplay: boolean;
  timezone: string;
}) {
  return (
    <div className="flex items-end justify-between gap-3 border-b border-border pb-4">
      <div>
        <p className="text-xs text-text-muted">{isReplay ? "Heure rejouée" : "Votre heure"}</p>
        <p className="font-numeric text-2xl text-text">{formatTime(shown, timezone)}</p>
      </div>
      <p className="text-right text-xs text-text-muted">
        {formatDayWithWeekday(isoDayIn(shown, timezone))}
        <br />
        {timezone}
      </p>
    </div>
  );
}

/** La séance en deux nombres du moteur : bourses ouvertes, instruments négociables maintenant. */
function SessionCounts() {
  const { summary } = useSessionSummary();
  if (summary === null) {
    return null;
  }
  return (
    <section
      aria-labelledby="session-counts"
      className="flex flex-col gap-1 border-b border-border pb-4"
    >
      <h3 id="session-counts" className="flex items-center gap-1 font-medium">
        Séance
        <InfoBubble code="tradable-now" label="Bourse ouverte, instrument négociable" />
      </h3>
      {sessionLines(summary).map((line, index) => (
        <p key={line} className={index === 2 ? "text-xs text-text-muted" : "text-text"}>
          {line}
        </p>
      ))}
    </section>
  );
}

/** Le mode des données, son badge et sa phrase : d'où viennent les prix affichés. */
function DataModeDetail({ status }: { status: MarketStatusResponse }) {
  return (
    <section
      aria-labelledby="session-data"
      className="flex flex-col gap-2 border-b border-border pb-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id="session-data" className="font-medium">
          Données
        </h3>
        <DataModeBadge status={status} />
      </div>
      <p className="text-text-muted">{pricesDescription(status)}.</p>
    </section>
  );
}
