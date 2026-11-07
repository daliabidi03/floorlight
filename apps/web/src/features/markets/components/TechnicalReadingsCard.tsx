import { formatNumber } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useTechnicalReadings } from "../hooks/useTechnicalReadings";

const VALUE_DECIMALS = 2;

/**
 * Lecture des indicateurs (EXT-23) : leur dernière valeur, calculée par le serveur sur les bougies
 * journalières, et ce qu'elle dit. Ni prévision ni conseil : le graphique les trace dans le temps.
 */
export function TechnicalReadingsCard({ symbol }: { symbol: string }) {
  const { readings, error, retry } = useTechnicalReadings(symbol);
  return (
    <Card
      title="Lecture des indicateurs"
      description="La dernière valeur de chaque indicateur, sur les séances de cet instrument."
      actions={<DataBadge kind="computed" />}
    >
      {readings === null && error === null && <Skeleton className="h-64 w-full" />}
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {readings?.length === 0 && (
        <EmptyState
          title="Pas assez de séances"
          description="Un indicateur a besoin d'un historique : il apparaîtra avec les prochaines séances."
        />
      )}
      {readings !== null && readings.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
          {readings.map((item) => (
            <div key={item.spec} className="flex flex-col gap-1 border-t border-border pt-3">
              <dt className="flex items-center gap-1 font-medium">
                {item.label}
                <InfoBubble code={item.code} label={item.label} />
              </dt>
              <dd className="flex flex-col gap-1">
                <span className="flex flex-wrap gap-x-5">
                  {item.values.map(({ label, value }) => (
                    <span key={label} className="text-sm text-text-muted">
                      {label}{" "}
                      <span className="font-numeric text-base text-text">
                        {formatNumber(value, VALUE_DECIMALS)}
                      </span>
                    </span>
                  ))}
                </span>
                {item.reading !== null && (
                  <span className="text-sm text-text-muted">{item.reading}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
