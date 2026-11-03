import { EconomicCalendarCard } from "@/features/markets/components/EconomicCalendarCard";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatDateTime } from "@/shared/i18n/format";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SourceLink } from "@/shared/ui/SourceLink";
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
        description="L'inflation dans le monde et les prochaines publications officielles."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card
          title="L'inflation dans le monde"
          description="Hausse des prix à la consommation sur un an, dernière année publiée par pays."
          actions={<DataBadge kind="official" />}
          headingLevel={3}
          className="min-w-0"
        >
          <div className="flex flex-col gap-3">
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
            {takeaway !== null && (
              <TakeawayLine>
                {takeaway}{" "}
                <SourceLink
                  href={methodHref("inflation")}
                  sourceName={methodSourceName("inflation")}
                />
              </TakeawayLine>
            )}
            {inflation?.source !== null && inflation?.source !== undefined && (
              <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-text-muted">
                Banque mondiale, {inflation.source.licence}
                {inflation.retrievedAt === null
                  ? ""
                  : `, relevée le ${formatDateTime(inflation.retrievedAt)}`}
                .
                {inflation.source.url !== null && (
                  <SourceLink href={inflation.source.url} sourceName={inflation.source.name} />
                )}
              </p>
            )}
          </div>
        </Card>
        <EconomicCalendarCard isCompact headingLevel={3} />
      </div>
    </section>
  );
}
