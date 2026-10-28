import type { IssuerRatingResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDate } from "@/shared/i18n/format";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { AGENCY_LABELS, OUTLOOK_LABELS } from "../utils/fundamentals";

const HEADER = "border-b border-border bg-surface-2 px-4 py-2 font-medium text-text-muted";
const CELL = "px-4 py-2 text-text";

/** Notes de l'État émetteur par les trois grandes agences (ANA-02), chacune avec sa source. */
export function IssuerRatingsTable({
  ratings,
  country,
}: {
  ratings: IssuerRatingResponse[];
  country: string;
}) {
  const caption = `Notation de l'État émetteur : ${country}`;
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="relative overflow-x-auto rounded-card border border-border"
    >
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${HEADER} text-left`}>
              Agence
            </th>
            <th scope="col" className={`${HEADER} text-left`}>
              <span className="inline-flex items-center gap-1">
                Note
                <InfoBubble code="credit-rating" label="Note" />
              </span>
            </th>
            <th scope="col" className={`${HEADER} text-left`}>
              <span className="inline-flex items-center gap-1">
                Perspective
                <InfoBubble code="rating-outlook" label="Perspective" />
              </span>
            </th>
            <th scope="col" className={`${HEADER} text-left`}>
              Dernière décision
            </th>
            <th scope="col" className={`${HEADER} text-left`}>
              Source
            </th>
          </tr>
        </thead>
        <tbody>
          {ratings.map((rating) => (
            <tr key={rating.agency} className="border-b border-border last:border-b-0">
              <th scope="row" className={`${CELL} text-left font-normal`}>
                {AGENCY_LABELS[rating.agency]}
              </th>
              <td className={`${CELL} font-numeric font-semibold`}>{rating.rating}</td>
              <td className={CELL}>{OUTLOOK_LABELS[rating.outlook]}</td>
              <td className={`${CELL} font-numeric`}>{formatDate(rating.decidedOn)}</td>
              <td className={CELL}>
                <a href={rating.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                  {rating.sourceName}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
