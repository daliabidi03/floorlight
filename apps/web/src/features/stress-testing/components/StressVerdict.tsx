import { ShieldAlert, ShieldCheck } from "lucide-react";

import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { CardHint } from "@/shared/ui/CardHint";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useStressGuide } from "../hooks/useStressGuide";
import {
  type KeyFigure,
  keyFigures,
  ratioText,
  VERDICT_LABELS,
  verdictOf,
  verdictReason,
  watchNote,
} from "../utils/verdict";

/** Un chiffre clé : au départ, au plus bas du scénario, et le seuil écrit en clair. */
function KeyFigureRow({ figure }: { figure: KeyFigure }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-t border-border pt-3">
      <dt className="flex items-center gap-0.5 text-sm text-text-muted">
        {figure.label}
        {figure.explanation !== null && <CardHint title={figure.label} text={figure.explanation} />}
      </dt>
      <dd className="flex flex-wrap items-baseline gap-x-2 font-numeric text-lg text-text">
        <span className="whitespace-nowrap">{ratioText(figure.before)}</span>
        <span aria-hidden="true" className="text-text-muted">
          →
        </span>
        <span
          className={classNames(
            "whitespace-nowrap",
            figure.isBreached ? "text-loss-text" : "text-text",
          )}
        >
          <span className="sr-only">puis, au plus bas, </span>
          {ratioText(figure.worst)}
        </span>
      </dd>
      <dd aria-hidden="true" className="text-xs text-text-muted">
        au départ → au plus bas
      </dd>
      {figure.threshold !== null && (
        <dd className="text-sm text-text">
          {figure.isRegulatory ? "Minimum réglementaire" : "Repère de lecture"} :{" "}
          <span className="font-numeric">{ratioText(figure.threshold)}</span>
        </dd>
      )}
    </div>
  );
}

/**
 * Le verdict d'abord (EXT-91) : pour chaque banque, « Résiste » ou « Fragile » en grand, la
 * solvabilité et la liquidité au départ et au plus bas du scénario, et le seuil à ne pas franchir
 * (règle de la BCT pour la solvabilité). Un autre indicateur en zone rouge est « à surveiller ».
 */
export function StressVerdict({ run }: { run: StressRunResponse }) {
  const { guide } = useStressGuide();
  if (guide === null) {
    return <Skeleton className="h-40 w-full rounded-card" />;
  }
  return (
    <section aria-labelledby="verdict-du-test" className="flex flex-col gap-4">
      {/* Un h2 avant les banques (h3) : l'ordre des titres ne saute pas de niveau */}
      <h2 id="verdict-du-test" className="sr-only">
        Verdict du stress test
      </h2>
      {run.banks.map((bank) => {
        const figures = keyFigures(bank, guide.indicators);
        const verdict = verdictOf(bank, figures);
        const watch = watchNote(bank, guide.indicators, run.years);
        const Icon = verdict === "RESISTS" ? ShieldCheck : ShieldAlert;
        return (
          <article
            key={bank.bankCode}
            aria-label={`${bank.bankName} : ${VERDICT_LABELS[verdict]}`}
            className="grid min-w-0 gap-4 rounded-card border border-border bg-surface-1 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-8"
          >
            <div className="flex min-w-0 flex-col gap-2">
              <h3 className="text-sm font-normal text-text-muted">{bank.bankName}</h3>
              <p
                className={classNames(
                  "flex items-center gap-3 font-display text-3xl",
                  verdict === "RESISTS" ? "text-gain-text" : "text-loss-text",
                )}
              >
                <Icon size={30} aria-hidden="true" />
                {VERDICT_LABELS[verdict]}
              </p>
              <p className="text-sm text-text">{verdictReason(bank, figures, run.years)}</p>
              {watch !== null && <p className="text-sm text-warning-text">{watch}</p>}
            </div>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {figures.map((figure) => (
                <KeyFigureRow key={figure.code} figure={figure} />
              ))}
            </dl>
          </article>
        );
      })}
    </section>
  );
}
