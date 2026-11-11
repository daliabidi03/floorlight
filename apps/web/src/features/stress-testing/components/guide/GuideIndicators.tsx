import { formatRate } from "@/shared/i18n/format";
import type { IndicatorGuideResponse } from "@/shared/lib/api/generated/risk-lab";

const RATE_DIGITS = 1;

function rate(value: number | null): string {
  return value === null ? "—" : formatRate(value, RATE_DIGITS);
}

/**
 * Les sept indicateurs (EXT-69) : ce qu'ils mesurent, pourquoi ils sont là, leurs seuils en
 * vigueur et d'où ils viennent, et où en sont les banques tunisiennes au départ.
 */
export function GuideIndicators({
  indicators,
  baseYear,
}: {
  indicators: IndicatorGuideResponse[];
  baseYear: number;
}) {
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {indicators.map((indicator) => {
        const isRule = indicator.basis === "REGULATORY";
        const direction = indicator.isLowBad ? "sous" : "au-dessus de";
        return (
          <li
            key={indicator.code}
            className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4"
          >
            <div className="flex flex-col gap-0.5">
              <h3 className="font-sans text-base font-medium text-text">{indicator.label}</h3>
              {indicator.islamicLabel !== indicator.label && (
                <p className="text-xs text-text-muted">
                  Chez une banque islamique : {indicator.islamicLabel}
                </p>
              )}
            </div>
            <p className="text-sm text-text">{indicator.definition}</p>
            <p className="text-sm text-text-muted">{indicator.why}</p>
            <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3 text-sm">
              <div>
                <dt className="text-xs text-text-muted">Orange {direction}</dt>
                <dd className="font-numeric">{rate(indicator.orange)}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Rouge {direction}</dt>
                <dd className="font-numeric">{rate(indicator.red)}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">
                  Conventionnelles, fin {String(baseYear)}
                </dt>
                <dd className="font-numeric">{rate(indicator.conventionalValue)}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Islamiques, fin {String(baseYear)}</dt>
                <dd className="font-numeric">{rate(indicator.islamicValue)}</dd>
              </div>
            </dl>
            <p className="text-xs text-text-muted">
              <span className="font-medium text-text">
                {isRule ? "Règle de la BCT" : "Repère de lecture"}
              </span>{" "}
              {indicator.basisText}
              {indicator.source !== null && (
                <>
                  {" "}
                  <a
                    href={indicator.source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent-text underline underline-offset-2"
                  >
                    La source
                    <span className="sr-only"> : {indicator.source.name} (nouvel onglet)</span>
                  </a>
                </>
              )}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
