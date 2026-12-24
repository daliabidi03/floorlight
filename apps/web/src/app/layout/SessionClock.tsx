import { ChevronDown, Clock } from "lucide-react";
import { Popover } from "radix-ui";
import { type ReactNode, useEffect, useState } from "react";

import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { MarketsStatusPanel } from "@/features/markets/components/MarketsStatusPanel";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { useSessionSummary } from "@/features/markets/hooks/useSessionSummary";
import { sessionLines } from "@/features/dashboard/utils/dashboard-text";
import { type DataModeSummary, dataModeSummary } from "@/features/markets/utils/data-mode";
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

import { DATA_KIND_LABELS } from "@/shared/ui/data-kinds";

import { pricesDescription } from "./disclaimer";

const ONE_SECOND_MS = 1000;

/** Les classes d'une case de la barre du haut : 40 px (36 sur un téléphone), coins de 8 px, fond de surface (image 5). */
const TOPBAR_CELL =
  "inline-flex h-(--control-sm) shrink-0 items-center rounded-field border border-border bg-surface-1 text-text sm:h-(--control-md)";

/**
 * Horloge de séance (docs/02 §4, EXT-132, refaite par EXT-236-R2, image 5) : une commande, la
 * pastille de séance, qui montre les places en séance (« 14/71 » sur « marchés ouverts ») et
 * l'heure dans le fuseau de l'utilisateur ; à côté, le badge de provenance des données (Simulé,
 * Rejeu, Réel différé : le statut renvoyé par le moteur, jamais « temps réel » s'il ne l'est pas,
 * CLAUDE.md §5). Un clic sur la pastille ouvre le détail : l'heure et le jour, la séance, le mode
 * des données expliqué, chaque place avec son état. En Rejeu historique, la date et l'heure rejouées.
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
    <div
      role="group"
      aria-label="Horloge de séance"
      className="flex min-w-0 items-center gap-1.5 sm:gap-2"
    >
      {canReadMarkets ? (
        <SessionPill now={now} timezone={timezone} />
      ) : (
        <span className={classNames(TOPBAR_CELL, "gap-2 px-3 text-sm")}>
          <Clock size={14} aria-hidden="true" className="text-text-muted" />
          <time dateTime={now.toISOString()} className="font-numeric text-text">
            {formatTime(now, timezone)}
          </time>
        </span>
      )}
    </div>
  );
}

/** Une case à deux lignes : la valeur en chiffres à chasse fixe, son libellé en petit dessous. */
function StackedValue({
  value,
  label,
  labelClassName,
}: {
  value: ReactNode;
  label: ReactNode;
  labelClassName?: string;
}) {
  return (
    <span className="flex min-w-0 flex-col items-start text-left leading-4">
      <span className="font-numeric text-[0.8125rem] font-medium text-text">{value}</span>{" "}
      <span className={classNames("text-xs text-text-muted", labelClassName)}>{label}</span>
    </span>
  );
}

/** La pastille de séance et son détail, puis le badge de provenance des données à côté. */
function SessionPill({ now, timezone }: { now: Date; timezone: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { status } = useMarketFeedStatus();
  const { markets, error } = useMarketStatuses();
  const replayed = status === null ? null : replayMoment(status, now);
  const mode = status === null ? null : dataModeSummary(status, timezone);
  const openCount = markets.filter((market) => market.sessionState === "OPEN").length;
  const isReady = error === null && markets.length > 0;
  const shown = replayed ?? now;
  const marketsValue = isReady
    ? `${formatPlainNumber(openCount)}/${formatPlainNumber(markets.length)}`
    : null;
  return (
    <>
      {/* Une liste de toutes les places : la page est bloquée pendant l'ouverture, la liste défile
          seule (EXT-100) ; Échap et un clic à l'extérieur ferment */}
      <Popover.Root modal open={isOpen} onOpenChange={setIsOpen}>
        {/* Le nom vient du texte de la commande, dans son ordre (WCAG 2.5.3, axe) : « 14/71 marchés
            ouverts, 20:49:16 UTC+1 » ; les espaces entre les parties sont des nœuds de texte */}
        <Popover.Trigger
          className={classNames(
            TOPBAR_CELL,
            "group min-w-0 gap-2 px-2.5 hover:bg-surface-2 sm:gap-2.5 sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          )}
        >
          {/* Le point dit s'il y a une séance en cours ; le texte le dit aussi (couleur jamais seule) */}
          <span
            aria-hidden="true"
            className={classNames(
              "size-2 shrink-0 rounded-full",
              mode?.isDegraded === true
                ? "bg-warning"
                : openCount > 0
                  ? "bg-gain shadow-[0_0_0_3px_color-mix(in_srgb,var(--gain)_22%,transparent)]"
                  : "bg-text-muted",
            )}
          />
          {error !== null && <span className="sr-only">marchés : état indisponible,</span>}
          {error === null && !isReady && <span className="sr-only">marchés : chargement,</span>}
          {marketsValue !== null && (
            // Barre étroite (téléphone, tablette) : la pastille compacte, l'heure seule ; les places
            // restent lues par les lecteurs d'écran et dans le détail (critique du 23/11/2026)
            <span className="sr-only @min-[52rem]:not-sr-only">
              <StackedValue value={marketsValue} label="marchés ouverts" />
              <span className="sr-only">,</span>
            </span>
          )}{" "}
          {/* Un filet fin entre les places et l'heure : deux informations, une seule commande */}
          <span
            aria-hidden="true"
            className="hidden h-6 w-px shrink-0 bg-border @min-[52rem]:block"
          />{" "}
          {replayed === null ? (
            <time dateTime={now.toISOString()} className="block">
              <StackedValue
                value={
                  <>
                    {/* Sur un téléphone, l'heure sans les secondes : la barre tient dès 320 px */}
                    <span className="max-sm:hidden">{formatTime(now, timezone)}</span>
                    <span className="sm:hidden">{formatClock(now, timezone)}</span>
                  </>
                }
                label={formatZone(now, timezone)}
                labelClassName="@max-[52rem]:hidden"
              />
            </time>
          ) : (
            <StackedValue
              value={
                <time
                  dateTime={replayed.toISOString()}
                  aria-label={`Heure rejouée : ${formatDateTimeSeconds(replayed, timezone)}`}
                  className="truncate"
                >
                  {formatDateTimeSeconds(replayed, timezone)}
                </time>
              }
              label={
                <span title="Vitesse du rejeu">
                  {" "}
                  {formatReplaySpeed(status?.replay?.speed ?? 1)}
                </span>
              }
            />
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
      {/* Quand tout va bien, le bandeau dit déjà d'où viennent les prix : le badge n'avertit que d'un
          fil interrompu ou d'un autre mode que le réel différé */}
      {mode !== null &&
        (mode.isDegraded || mode.label !== DATA_KIND_LABELS["real-delayed"].label) && (
          <ProvenanceBadge mode={mode} />
        )}
    </>
  );
}

/**
 * Le badge de provenance (image 5) : d'où viennent les prix de l'écran, tel que le moteur le dit.
 * Discret quand tout va bien (sans cadre, gris), orange quand le fil est interrompu ou figé ; la
 * raison au survol, et dans le détail de la pastille de séance. Toujours en toutes lettres : une
 * icône seule se lisait comme une seconde horloge (critique du 23/11/2026).
 */
function ProvenanceBadge({ mode }: { mode: DataModeSummary }) {
  const shortLabel = mode.label === DATA_KIND_LABELS["real-delayed"].label ? "Différé" : mode.label;
  return (
    <span
      title={mode.reason ?? undefined}
      className={classNames(
        "inline-flex h-(--control-sm) shrink-0 items-center gap-1.5 text-xs font-medium whitespace-nowrap sm:h-(--control-md) sm:px-1",
        mode.isDegraded ? "text-warning-text" : "text-text-muted",
      )}
    >
      <mode.Icon size={14} aria-hidden="true" className="shrink-0" />
      {/* Sous 360 px, « Différé » : toujours écrit, jamais l'icône seule (critique du 23/11/2026) */}
      <span className={classNames(shortLabel !== mode.label && "max-[359px]:sr-only")}>
        {mode.label}
      </span>
      {shortLabel !== mode.label && (
        <span aria-hidden="true" className="min-[360px]:hidden">
          {shortLabel}
        </span>
      )}
    </span>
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
