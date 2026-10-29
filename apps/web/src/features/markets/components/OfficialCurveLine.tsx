import type {
  DataSource,
  OfficialCurveUsedResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatDateTime } from "@/shared/i18n/format";

/** « , plus un écart de crédit estimé de 75 points de base (…) » ; rien pour l'émetteur de la courbe. */
function spreadText(curve: OfficialCurveUsedResponse): string {
  if (!curve.isSpreadEstimated) {
    return "";
  }
  return `, plus un écart de crédit estimé de ${String(curve.creditSpreadBps)} points de base (fixe : aucune source officielle quotidienne et gratuite ne publie les taux de cet émetteur)`;
}

/**
 * La courbe de taux officielle d'une obligation (étape 3) : sa source, avec lien, la journée de la
 * courbe et l'heure du relevé. Le prix n'en est « calculé » que s'il vient vraiment d'elle (mode
 * Réel différé) ; sinon la ligne dit à quoi elle sert.
 */
export function OfficialCurveLine({
  curve,
  priceSource,
  timezone,
}: {
  curve: OfficialCurveUsedResponse;
  priceSource: DataSource | null;
  timezone: string;
}) {
  const source = (
    <>
      la courbe officielle «{" "}
      {curve.url === null ? (
        curve.name
      ) : (
        <a
          href={curve.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text underline"
        >
          {curve.name}
          <span className="sr-only"> (nouvel onglet)</span>
        </a>
      )}{" "}
      »
    </>
  );
  const dates = `du ${formatDate(curve.day)}, relevée le ${formatDateTime(curve.retrievedAt, timezone)}`;
  return (
    <p className="text-sm text-text-muted">
      {priceSource === "COMPUTED_FROM_CURVE"
        ? "Prix calculé sur "
        : "En mode Réel différé, prix calculé sur "}
      {source} {dates}
      {spreadText(curve)}. {curve.licence}.
    </p>
  );
}
