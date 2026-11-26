import type { DataSourceResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatDateTime } from "@/shared/i18n/format";
import { CardHint } from "@/shared/ui/CardHint";

/** Sources citées sous un graphique ou un tableau (règle d'or 6) : nom, date de récupération, licence. */
export function SourcesLine({
  sources,
  timezone,
  isCompact = false,
}: {
  sources: DataSourceResponse[];
  timezone: string;
  /**
   * La licence de chaque source derrière ⓘ (EXT-231) : le nom, son lien et la date de récupération
   * restent écrits ; les conditions d'utilisation, longues, s'ouvrent à la demande.
   */
  isCompact?: boolean;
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
          {/* Sous un graphique : la dernière séance de ces données plutôt que la date d'un
              téléchargement (EXT-242 : « récupéré le 04/11 » sous des bougies du 25/11) */}
          {source.lastSession === undefined || source.lastSession === null
            ? source.retrievedAt !== null &&
              ` — récupéré le ${formatDateTime(source.retrievedAt, timezone)}`
            : ` — dernière séance le ${formatDate(source.lastSession)}`}
          {isCompact ? (
            <CardHint title={`Licence : ${source.name}`} text={source.licence} />
          ) : (
            ` — ${source.licence}`
          )}
        </li>
      ))}
    </ul>
  );
}
