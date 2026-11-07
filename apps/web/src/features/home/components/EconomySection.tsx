import { EconomicCalendarCard } from "@/features/markets/components/EconomicCalendarCard";
import { formatDateTime } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceHint } from "@/shared/ui/SourceHint";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { useWorldInflation } from "../hooks/useEconomyOverview";
import { inflationTakeaway } from "../utils/inflation";
import { inflationProvenance } from "../utils/provenance";
import { RESERVED_HEIGHTS } from "../utils/reserved-heights";
import { HomeSectionTitle } from "./HomeSectionTitle";
import { WorldInflationMap } from "./WorldInflationMap";

/**
 * Économie (ADR-033 D1) : la carte mondiale de l'inflation prend la largeur (Banque mondiale, source
 * officielle), le calendrier économique officiel la longe.
 */
export function EconomySection() {
  const { inflation, isLoading, error, retry } = useWorldInflation();
  const countries = inflation?.countries ?? [];
  const takeaway = countries.length > 0 ? inflationTakeaway(countries) : null;
  return (
    <section
      aria-labelledby="economie"
      className={classNames("home-band-petrol", RESERVED_HEIGHTS.economy)}
    >
      <div className="mx-auto flex max-w-[1500px] flex-col gap-10 px-4 py-20 md:px-8 md:py-28">
        <HomeSectionTitle id="economie" title="Ce que regardent les banques centrales." />
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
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
            {takeaway !== null && inflation !== null && (
              <TakeawayLine>
                <SourceHint provenance={inflationProvenance(inflation)}>{takeaway}</SourceHint>
              </TakeawayLine>
            )}
            {inflation?.source !== null && inflation?.source !== undefined && (
              <p className="text-xs text-text-muted">
                Banque mondiale, {inflation.source.licence}
                {inflation.retrievedAt === null
                  ? ""
                  : `, relevée le ${formatDateTime(inflation.retrievedAt)}`}
                .
              </p>
            )}
          </div>
          <div className="self-start">
            <EconomicCalendarCard isCompact headingLevel={3} />
          </div>
        </div>
      </div>
    </section>
  );
}
