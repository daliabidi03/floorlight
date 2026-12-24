import { SourcesLine } from "@/features/markets/components/SourcesLine";
import { formatPeriodLong } from "@/features/markets/utils/macro";
import { DATA_KIND_OF_SOURCE } from "@/features/markets/utils/labels";
import {
  type CurrencyCode,
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatRate,
} from "@/shared/i18n/format";
import type { OptionStrategyEvaluationResponse } from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TermLabel } from "@/shared/ui/TermLabel";

/** La banque centrale qui fixe le taux directeur de chaque zone. */
const CENTRAL_BANKS: Record<string, string> = {
  US: "de la Réserve fédérale (États-Unis)",
  EA: "de la Banque centrale européenne",
  GB: "de la Banque d'Angleterre",
  JP: "de la Banque du Japon",
  CH: "de la Banque nationale suisse",
  TN: "de la Banque centrale de Tunisie",
};

const ASSUMPTIONS = [
  "Option européenne : exercée seulement à l'échéance.",
  "Aucun dividende pendant la durée de l'option ; sinon, le call vaudrait un peu moins.",
  "Volatilité et taux constants jusqu'à l'échéance ; cours de l'action log-normal.",
  "Ni frais de courtage ni fourchette sur les options : ce sont des prix de modèle.",
];

/** Ce que reçoit Black-Scholes : une stratégie d'options ou un produit structuré (EXT-145). */
type ModelInputs = Pick<
  OptionStrategyEvaluationResponse,
  "currency" | "spot" | "volatility" | "rate" | "days"
> & { years?: number };

/**
 * Ce que le modèle de Black-Scholes a reçu, chaque donnée avec son origine (règle d'or 6) : le
 * cours, la volatilité (historique ou choisie), le taux (taux directeur publié ou choisi), la
 * durée ; puis les hypothèses du modèle.
 */
export function OptionInputsCard({ result }: { result: ModelInputs }) {
  const currency = result.currency as CurrencyCode;
  const timezone = usePreferencesStore((state) => state.timezone);
  const { spot, volatility, rate } = result;
  const sources = [...volatility.sources, ...rate.sources].filter(
    (source, index, all) => all.findIndex((other) => other.code === source.code) === index,
  );
  return (
    <FoldedPanel title="Données et hypothèses du modèle">
      <dl className="flex flex-col gap-3 text-sm">
        <div>
          <dt className="font-medium">Cours de l&apos;action</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {formatMoney(spot.value, currency)}
            {spot.origin === "LIVE_QUOTE"
              ? `, dernière cotation du ${formatDateTime(spot.at, timezone)}`
              : `, dernière clôture connue, le ${formatDate(spot.at)}`}
            {spot.quoteSource !== null && (
              <DataBadge kind={DATA_KIND_OF_SOURCE[spot.quoteSource]} />
            )}
          </dd>
        </div>
        <div>
          <dt className="font-medium">
            <TermLabel label="Volatilité" code="volatility" />
          </dt>
          <dd className="flex flex-wrap items-center gap-2">
            <span>
              {formatRate(volatility.value, 1)} par an
              {volatility.isEntered
                ? ", choisie par vous"
                : volatility.firstDay !== null && volatility.lastDay !== null
                  ? `, historique : ${formatNumber(volatility.returnsCount, 0)} séances du ${formatDate(volatility.firstDay)} au ${formatDate(volatility.lastDay)}`
                  : ""}
              {volatility.isEntered && volatility.historical !== null
                ? ` (historique sur un an : ${formatRate(volatility.historical, 1)})`
                : ""}
              .
            </span>
            {volatility.isSynthetic && <DataBadge kind="synthetic" />}
          </dd>
        </div>
        <div>
          <dt className="font-medium">Taux sans risque</dt>
          <dd>
            {formatRate(rate.annual, 2)} par an
            {rate.isEntered
              ? ", choisi par vous"
              : `, taux directeur ${rate.zone === null ? "" : (CENTRAL_BANKS[rate.zone] ?? rate.zone)}${rate.period === null ? "" : `, ${formatPeriodLong(rate.period)}`}`}
            {rate.isEntered && rate.published !== null
              ? ` (taux directeur publié : ${formatRate(rate.published, 2)})`
              : ""}{" "}
            ; taux continu {formatRate(rate.continuous, 3)}.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Durée</dt>
          <dd>
            {formatNumber(result.days, 0)} jours
            {result.years === undefined ? "" : `, soit T = ${formatNumber(result.years, 4)} an`}.
          </dd>
        </div>
        <div>
          <dt className="font-medium">
            <TermLabel label="Hypothèses du modèle de Black-Scholes" code="black-scholes" />
          </dt>
          <dd>
            <ul className="mt-1 list-disc pl-5 text-text-muted">
              {ASSUMPTIONS.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
      <SourcesLine sources={sources} timezone={timezone} />
    </FoldedPanel>
  );
}
