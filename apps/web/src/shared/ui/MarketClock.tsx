import { useId, useState } from "react";

import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import {
  type ClockSegment,
  type MarketRegion,
  minuteOfDay,
  regionTimelines,
} from "@/shared/lib/market-clock";
import { trendOf } from "@/shared/lib/trend";
import { formatPercent, formatTimeZoneName } from "@/shared/i18n/format";

import { DataBadge } from "./DataBadge";
import { TrendIcon } from "./TrendIcon";

const DAY_MINUTES = 24 * 60;
const HOUR_MARKS = [0, 6, 12, 18, 24];
/** Une bande assez large pour y écrire ses villes (part de la journée). */
const LABELLED_SHARE = 0.18;

const SEGMENT_CLASSES: Record<ClockSegment["state"], string> = {
  open: "bg-gain text-accent-contrast",
  upcoming: "border border-dashed border-info text-info-text",
  closed: "border border-border bg-surface-2 text-text-muted",
};

const STATE_WORDS: Record<ClockSegment["state"], string> = {
  open: "ouverte",
  upcoming: "à venir",
  closed: "close",
};

/** La variation du jour d'une région, quand un indice la donne. */
export interface RegionChange {
  ratio: number;
  isSimulated: boolean;
}

function clockTime(minute: number): string {
  const hours = Math.floor(minute / 60) % 24;
  const minutes = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** « Europe/Paris » → « Paris », « America/New_York » → « New York ». */
function cityOf(timeZone: string): string {
  return (timeZone.split("/").at(-1) ?? timeZone).replaceAll("_", " ");
}

function percentOf(minute: number): string {
  return `${String((minute / DAY_MINUTES) * 100)}%`;
}

/**
 * L'Horloge des places (EXT-243, B.2, signature du Command Center) : les 24 heures du jour de
 * l'utilisateur, à son heure, et les séances réelles de quatre régions, tirées du calendrier des
 * places, en bandes de 14 px (EXT-243, jury : la frise prenait trop de hauteur). Une séance ouverte est pleine et émeraude, une séance à venir en pointillé bleu, une
 * séance close en gris ; chacune dit aussi son état en texte, pour un lecteur d'écran. Reprise sur
 * la page Marchés.
 */
export function MarketClock({
  markets,
  now,
  timeZone,
  changes = {},
  isCollapsible = false,
}: {
  markets: MarketResponse[];
  now: Date;
  timeZone: string;
  changes?: Partial<Record<MarketRegion, RegionChange>>;
  isCollapsible?: boolean;
}) {
  const captionId = useId();
  const timelines = regionTimelines(markets, now, timeZone);
  const nowMinute = minuteOfDay(now, timeZone);
  // Le même compte que la barre du haut (EXT-243, jury) : toutes les places, celles sans région
  // de fuseau comprises (marchés de matières premières, changes)
  const openPlaces = markets.filter((market) => market.sessionState === "OPEN").length;
  const totalPlaces = markets.length;
  // Aucune place ouverte (la nuit, le week-end) : la frise se replie sur une ligne qui dit la
  // prochaine ouverture (EXT-243, jury) ; elle reste dépliable, et dépliée dès qu'une place ouvre
  const isQuiet = openPlaces === 0;
  const [isExpanded, setIsExpanded] = useState(false);
  const canCollapse = isQuiet || isCollapsible;
  const isShown = !canCollapse || isExpanded;
  const next = timelines
    .flatMap((timeline) => timeline.segments)
    .filter((segment) => segment.state === "upcoming")
    .sort((first, second) => first.startMinute - second.startMinute)[0];
  return (
    <figure aria-labelledby={captionId} className="m-0 flex min-w-0 flex-col gap-1.5">
      <figcaption
        id={captionId}
        className="flex flex-wrap justify-between gap-2 text-xs text-text-muted"
      >
        <span title={formatTimeZoneName(timeZone, now)}>
          Horloge des places · heure de {cityOf(timeZone)}
        </span>
        <span className="flex items-center gap-3">
          {/* Repliable sur le tableau de bord, où la barre du haut donne déjà ce compte (ADR-115) */}
          {!isCollapsible && (
            <span>
              <span className="font-numeric text-text">{openPlaces}</span>{" "}
              {openPlaces > 1 ? "ouvertes" : "ouverte"} sur{" "}
              <span className="font-numeric">{totalPlaces}</span>
            </span>
          )}
          {canCollapse && (
            <button
              type="button"
              aria-expanded={isShown}
              onClick={() => {
                setIsExpanded(!isExpanded);
              }}
              className="-mx-1.5 min-h-6 rounded-field px-1.5 font-medium text-accent-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {isShown ? "Replier" : "Voir les séances"}
            </button>
          )}
        </span>
      </figcaption>
      {isQuiet && !isShown && (
        <p className="text-xs text-text-muted">
          Aucune place en séance
          {next === undefined
            ? " ; aucune ouverture avant demain."
            : ` · prochaine ouverture : ${next.places[0] ?? ""} à ${clockTime(next.startMinute)}`}
        </p>
      )}
      <ul className="sr-only">
        {timelines.map((timeline) => (
          <li key={timeline.region}>
            {timeline.label} :{" "}
            {timeline.segments.length === 0
              ? "aucune séance aujourd'hui"
              : timeline.segments
                  .map(
                    (segment) =>
                      `${STATE_WORDS[segment.state]} de ${clockTime(segment.startMinute)} à ${clockTime(segment.endMinute)} (${segment.places.join(", ")})`,
                  )
                  .join(", ")}
            .
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className={classNames("flex min-w-0 gap-3", !isShown && "hidden")}>
        <div className="flex w-28 shrink-0 flex-col gap-0.5 sm:w-40">
          {timelines.map((timeline) => (
            <RegionLabel
              key={timeline.region}
              label={timeline.label}
              change={changes[timeline.region]}
            />
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="flex flex-col gap-0.5">
            {timelines.map((timeline) => (
              <div key={timeline.region} className="relative h-3.5">
                {timeline.segments.map((segment) => {
                  const share = (segment.endMinute - segment.startMinute) / DAY_MINUTES;
                  return (
                    <span
                      key={`${String(segment.startMinute)}-${String(segment.endMinute)}`}
                      className={classNames(
                        "absolute inset-y-0 flex items-center overflow-hidden rounded-field px-1.5 text-xs leading-none whitespace-nowrap",
                        SEGMENT_CLASSES[segment.state],
                      )}
                      style={{
                        left: percentOf(segment.startMinute),
                        width: `${String(share * 100)}%`,
                      }}
                    >
                      {share >= LABELLED_SHARE ? segment.places.join(" · ") : null}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="relative mt-0.5 h-3.5 text-xs leading-none text-text-muted">
            {HOUR_MARKS.map((hour) => (
              <span
                key={hour}
                className={classNames(
                  "absolute top-0 font-numeric",
                  hour === 0 ? "" : hour === 24 ? "-translate-x-full" : "-translate-x-1/2",
                )}
                style={{ left: percentOf(hour * 60) }}
              >
                {String(hour).padStart(2, "0")}
              </span>
            ))}
          </div>
          {/* La ligne « maintenant », sur les séances seulement (pas sur les heures) */}
          <span
            className="pointer-events-none absolute top-0 bottom-4 w-px bg-text"
            style={{ left: percentOf(nowMinute) }}
          />
        </div>
      </div>
    </figure>
  );
}

/** Le nom d'une région et, quand un indice la donne, sa variation du jour (ou « Simulé »). */
function RegionLabel({ label, change }: { label: string; change: RegionChange | undefined }) {
  return (
    <div className="flex h-3.5 min-w-0 items-center justify-between gap-1 text-xs leading-none">
      <span className="truncate text-text">{label}</span>
      {change !== undefined &&
        (change.isSimulated ? (
          <DataBadge kind="simulated" isCompact />
        ) : (
          <span
            className={classNames(
              "inline-flex items-center gap-0.5 font-numeric",
              change.ratio > 0
                ? "text-gain-text"
                : change.ratio < 0
                  ? "text-loss-text"
                  : "text-text-muted",
            )}
          >
            <TrendIcon trend={trendOf(change.ratio)} size={10} />
            {formatPercent(change.ratio)}
          </span>
        ))}
    </div>
  );
}
