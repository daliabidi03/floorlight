import { EconomicCalendarCard } from "@/features/markets/components/EconomicCalendarCard";
import { formatDateTime } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SectionTitle } from "@/shared/ui/SectionTitle";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useWorldInflation } from "../hooks/useEconomyOverview";
import { inflationTakeaway } from "../utils/inflation";
import { WorldInflationMap } from "./WorldInflationMap";

/**
 * « Économie » de la page d'accueil (refonte 2, ADR-022 D7) : la carte mondiale de l'inflation
 * (Banque mondiale, source officielle citée) et le calendrier économique officiel en direct.
 */
export function EconomySection() {
  const { inflation, isLoading, error, retry } = useWorldInflation();
  const countries = inflation?.countries ?? [];
  const takeaway = countries.length > 0 ? inflationTakeaway(countries) : null;
  return (
    <section aria-labelledby="economie" className="flex flex-col gap-5">
      <SectionTitle
        id="economie"
        title="Économie"
        to="/markets#economie"
        description="L'inflation de chaque pays et les prochaines publications officielles : ce qui fait bouger les taux et les devises."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section
          aria-labelledby="inflation-map-title"
          className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface-1 p-5"
        >
          <header className="flex items-start justify-between gap-3">
            <div>
              <h3 id="inflation-map-title" className="text-lg">
                L'inflation dans le monde
              </h3>
              <p className="mt-1 text-sm text-text-muted">
                Hausse des prix à la consommation sur un an, dernière année publiée par pays.
              </p>
            </div>
            <DataBadge kind="official" isCompact />
          </header>
          {error !== null && inflation === null ? (
            <ErrorState message="La carte de l'inflation n'a pas pu être lue." onRetry={retry} />
          ) : isLoading ? (
            <Skeleton className="aspect-[2/1] w-full" />
          ) : countries.length === 0 ? (
            <p className="text-sm text-text-muted">
              L'inflation des pays n'est pas encore relevée : elle l'est chaque jour auprès de la
              Banque mondiale.
            </p>
          ) : (
            <WorldInflationMap countries={countries} summary={takeaway ?? ""} />
          )}
          {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
          {inflation?.source !== null && inflation?.source !== undefined && (
            <p className="text-xs text-text-muted">
              Source : {inflation.source.name} ({inflation.source.licence})
              {inflation.retrievedAt === null
                ? ""
                : `, relevée le ${formatDateTime(inflation.retrievedAt)}`}
              . Contours : Natural Earth, domaine public.
            </p>
          )}
        </section>
        <EconomicCalendarCard isCompact />
      </div>
    </section>
  );
}
