import { ExternalLink, Play } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";
import type { CrisisSheetResponse } from "@/shared/lib/api/generated/risk-lab";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useCrisis } from "../hooks/useCrises";
import { crisisDateText, figureText } from "../utils/crisis-format";

const SECTION_TITLE = "font-sans text-sm font-medium text-text";

function KeyFigures({ crisis }: { crisis: CrisisSheetResponse }) {
  return (
    <section aria-labelledby="crise-chiffres" className="flex flex-col gap-3">
      <h3 id="crise-chiffres" className={SECTION_TITLE}>
        Chiffres clés
      </h3>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {crisis.dataFigures.map((figure) => (
          <div key={figure.label} className="rounded-card border border-border p-3">
            <dt className="text-xs text-text-muted">{figure.label}</dt>
            <dd className="font-numeric text-lg text-text">
              {figureText(figure.value, figure.unit)}{" "}
              <span className="text-xs text-text-muted">en {String(figure.year)}</span>
            </dd>
            <dd className="text-xs text-text-muted">{figure.source}</dd>
          </div>
        ))}
        {crisis.citedFigures.map((figure) => {
          const reference = crisis.references[figure.reference];
          return (
            <div key={figure.label} className="rounded-card border border-border p-3">
              <dt className="text-xs text-text-muted">{figure.label}</dt>
              <dd className="text-sm text-text">{figure.value}</dd>
              {reference !== undefined && (
                <dd className="text-xs text-text-muted">
                  {reference.publisher}
                  {figure.page === null ? "" : `, ${figure.page}`}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function ShockTable({ crisis }: { crisis: CrisisSheetResponse }) {
  const years = Array.from(
    { length: crisis.lastYear - crisis.firstYear + 1 },
    (_, offset) => crisis.firstYear + offset,
  );
  return (
    <section aria-labelledby="crise-chocs" className="flex flex-col gap-2">
      <h3 id="crise-chocs" className={SECTION_TITLE}>
        Chocs rejoués
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Les chocs rejoués de {crisis.name}, année par année</caption>
          <thead>
            <tr className="text-left text-xs text-text-muted">
              <th scope="col" className="py-1 pr-3 font-normal">
                Variable
              </th>
              {years.map((year) => (
                <th key={year} scope="col" className="py-1 pl-3 text-right font-normal">
                  {String(year)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {crisis.shocks.map((shock) => (
              <tr key={shock.variable} className="border-t border-border">
                <th scope="row" className="py-1.5 pr-3 text-left font-normal text-text">
                  {shock.label} <span className="text-xs text-text-muted">({shock.unit})</span>
                </th>
                {years.map((year, index) => (
                  <td key={year} className="py-1.5 pl-3 text-right font-numeric text-text">
                    {shock.values[index] === undefined ? "—" : formatNumber(shock.values[index], 1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-muted">
        {crisis.rateSource === null
          ? "Aucun taux publié pour ce pays dans les sources retenues : pas de choc de taux."
          : `Taux : ${crisis.rateSource}.`}
      </p>
    </section>
  );
}

function Loaded({ crisis }: { crisis: CrisisSheetResponse }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-text">{crisis.summary}</p>
      <KeyFigures crisis={crisis} />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <section aria-labelledby="crise-causes" className="flex flex-col gap-2">
          <h3 id="crise-causes" className={SECTION_TITLE}>
            Pourquoi
          </h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
            {crisis.causes.map((cause) => (
              <li key={cause}>{cause}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="crise-banques" className="flex flex-col gap-2">
          <h3 id="crise-banques" className={SECTION_TITLE}>
            Effet sur les banques
          </h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
            {crisis.bankEffects.map((effect) => (
              <li key={effect}>{effect}</li>
            ))}
          </ul>
        </section>
      </div>
      {crisis.timeline.length > 0 && (
        <section aria-labelledby="crise-frise" className="flex flex-col gap-2">
          <h3 id="crise-frise" className={SECTION_TITLE}>
            Frise
          </h3>
          <ol className="flex flex-col gap-3 border-l border-border pl-4">
            {crisis.timeline.map((event) => (
              <li key={`${event.when}-${event.text}`} className="flex flex-col">
                <time dateTime={event.when} className="font-numeric text-xs text-accent-text">
                  {crisisDateText(event.when)}
                </time>
                <span className="text-sm text-text">{event.text}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <ShockTable crisis={crisis} />
      <section aria-labelledby="crise-references" className="flex flex-col gap-2">
        <h3 id="crise-references" className={SECTION_TITLE}>
          Références
        </h3>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
          {crisis.references.map((reference) => (
            <li key={reference.url}>
              <a
                href={reference.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-accent-text underline underline-offset-4"
              >
                {reference.title}
                <ExternalLink size={12} aria-hidden="true" />
              </a>
              <span className="text-text-muted">
                {" "}
                — {reference.publisher}, {crisisDateText(reference.published)}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** La fiche d'une crise (EXT-164), lue à son ouverture ; « Rejouer sur une banque » (EXT-188). */
export function CrisisSheet({ code, onReplay }: { code: string; onReplay?: () => void }) {
  const { crisis, problem, retry } = useCrisis(code, true);
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (crisis === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  return (
    <div className="flex flex-col gap-6">
      {onReplay !== undefined && (
        <div>
          <Button onClick={onReplay}>
            <Play size={16} aria-hidden="true" />
            Rejouer sur une banque
          </Button>
        </div>
      )}
      <Loaded crisis={crisis} />
    </div>
  );
}
