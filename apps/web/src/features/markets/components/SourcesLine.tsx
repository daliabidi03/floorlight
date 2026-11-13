import type { DataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";

/** Sources citées sous un graphique ou un tableau (règle d'or 6) : nom, date de récupération, licence. */
export function SourcesLine({
  sources,
  timezone,
}: {
  sources: DataSourceResponse[];
  timezone: string;
}) {
  if (sources.length === 0) {
    return null;
  }
  return (
    <ul
      data-audit-content=""
      aria-label="Sources des données"
      className="mt-3 flex flex-col gap-1 text-xs text-text-muted"
    >
      {sources.map((source) => (
        <li key={source.code}>
          <span className="font-medium text-text">
            {source.url === null ? (
              source.name
            ) : (
              <a href={source.url} target="_blank" rel="noreferrer" className="underline">
                {source.name}
              </a>
            )}
          </span>
          {source.retrievedAt !== null &&
            ` — récupéré le ${formatDateTime(source.retrievedAt, timezone)}`}
          {` — ${source.licence}`}
        </li>
      ))}
    </ul>
  );
}
