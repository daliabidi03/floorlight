import { ChevronRight, ExternalLink } from "lucide-react";
import { Link } from "react-router";

import type { DataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type { Provenance } from "@/shared/lib/provenance";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useEconomicCalendar } from "../hooks/useEconomicCalendar";
import { nextTimedPublicationOf } from "../utils/calendar";
import { ZONE_LABELS } from "../utils/macro";
import { EconomicEventRow } from "./EconomicEventRow";
import { NextTimedPublication } from "./NextTimedPublication";
import { SourcesLine } from "./SourcesLine";

/** Les prochaines publications et décisions : assez pour les deux semaines à venir. */
const EVENTS_SHOWN = 12;
/** Version courte de la page d'accueil : les toutes prochaines, la carte reste à la hauteur de sa
 * voisine (B2). */
const EVENTS_SHOWN_COMPACT = 3;
/** « AAAA-MM-JJ » : les jours de l'API se comparent comme du texte. */
const DAY_LENGTH = 10;

/** La fiche d'une publication : le calendrier officiel qui l'annonce, et son dernier relevé. */
function calendarProvenance(source: DataSourceResponse | undefined): Provenance {
  return {
    sources:
      source === undefined
        ? []
        : [
            {
              name: source.name,
              url: source.url,
              dataNote: null,
              retrievedAt: source.retrievedAt,
            },
          ],
  };
}

/**
 * Calendrier économique officiel (UI-06, étape 3d) : publications et décisions de banques
 * centrales à venir, chacune avec son compte à rebours, sa source et son lien. Une heure n'est
 * affichée que si la source la publie ; les calendriers non lisibles par programme sont cités.
 */
export function EconomicCalendarCard({
  title = "Calendrier économique",
  isCompact = false,
  headingLevel = 2,
}: {
  /** La question du widget, au tableau de bord (EXT-42). */
  title?: string;
  isCompact?: boolean;
  /** 3 quand la carte est rangée sous un titre de section (page d'accueil). */
  headingLevel?: 2 | 3;
}) {
  const calendar = useEconomicCalendar();
  const timezone = usePreferencesStore((state) => state.timezone);
  const today = new Date().toISOString().slice(0, DAY_LENGTH);
  // « Prochaines publications » : sur l'accueil, la veille que l'API donne aussi n'a pas sa place
  // Version courte : la publication mise en avant au-dessus n'est pas répétée dans la liste (EXT-231)
  const highlighted = isCompact ? nextTimedPublicationOf(calendar.events, new Date()) : undefined;
  const events = isCompact
    ? calendar.events
        .filter((event) => event.day >= today && event !== highlighted)
        .slice(0, EVENTS_SHOWN_COMPACT)
    : calendar.events.slice(0, EVENTS_SHOWN);
  const urlOf = Object.fromEntries(calendar.sources.map((source) => [source.code, source.url]));
  const sourceOf = new Map(calendar.sources.map((source) => [source.code, source]));
  return (
    <Card
      title={title}
      glossaryCode="economic-calendar"
      // Description derrière ⓘ : une seule bulle avec le glossaire, pas deux côte à côte (ADR-102 D8)
      hasSingleBubble
      headingLevel={headingLevel}
      description={
        isCompact
          ? "Les prochaines publications officielles, dans votre fuseau horaire."
          : "Prochaines publications officielles et décisions des banques centrales, dans votre fuseau horaire. Le compte à rebours suit l'heure publiée par chaque source."
      }
      actions={<DataBadge kind="official" />}
    >
      {calendar.isLoading && calendar.error === null && (
        <div aria-busy="true">
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {calendar.error !== null && (
        <ErrorState
          title="Calendrier économique indisponible"
          message={toProblem(calendar.error).detail}
          correlationId={toProblem(calendar.error).correlationId}
          onRetry={calendar.retry}
        />
      )}
      {!calendar.isLoading && calendar.error === null && events.length === 0 && (
        <EmptyState
          title="Aucune publication à venir"
          description="Le calendrier apparaîtra après le prochain relevé des sources officielles."
        />
      )}
      <NextTimedPublication events={calendar.events} timezone={timezone} />
      {events.length > 0 && (
        <ol
          aria-label="Prochaines publications"
          className="@container flex flex-col divide-y divide-border"
        >
          {events.map((event) => (
            <EconomicEventRow
              key={`${event.source}-${event.title}-${event.day}`}
              event={event}
              sourceUrl={urlOf[event.source] ?? null}
              timezone={timezone}
              {...(isCompact
                ? { provenance: calendarProvenance(sourceOf.get(event.source)), isCompact }
                : {})}
            />
          ))}
        </ol>
      )}
      {isCompact && events.length > 0 && (
        <Link
          to="/markets#economie"
          className="inline-flex w-fit items-center gap-1 text-sm font-medium text-accent-text underline-offset-4 hover:underline"
        >
          Tout le calendrier
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      )}
      {!isCompact && calendar.otherCalendars.length > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-text">
            Autres calendriers officiels, à consulter sur place
          </p>
          <ul className="flex flex-col gap-1 text-text-muted">
            {calendar.otherCalendars.map((other) => (
              <li key={other.url}>
                {ZONE_LABELS[other.zone]} :{" "}
                <a
                  href={other.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent-text underline"
                >
                  {other.name}
                  <ExternalLink size={14} aria-hidden="true" />
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>{" "}
                — {other.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!isCompact && calendar.sources.length > 0 && (
        <SourcesLine sources={calendar.sources} timezone={timezone} />
      )}
    </Card>
  );
}
