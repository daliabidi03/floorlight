import { CircleCheck, OctagonX, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useId } from "react";

import { formatNumber, formatPoints, formatRate } from "@/shared/i18n/format";
import type {
  BankResultResponse,
  IndicatorGuideResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { CardHint } from "@/shared/ui/CardHint";
import { DataBadge } from "@/shared/ui/DataBadge";
import { SelectField } from "@/shared/ui/SelectField";

import { SEVERITY_LABELS } from "../../utils/analyses";
import { millionsIn } from "../../utils/bank-format";
import { yearSpan } from "../../utils/stress-results";
import { finalAndWorst, lossBreakdown, marginToThreshold } from "../../utils/terminal";
import {
  keyFigures,
  resilienceSentence,
  verdictLabel,
  verdictOf,
  verdictReason,
  verdictTone,
  watchNote,
} from "../../utils/verdict";

const RATE_DIGITS = 1;

/** Le score F-ST-11, dit tel qu'il est calculé : il ne juge pas, il mesure la marge gardée. */
const SCORE_HINT =
  "Score de résilience (F-ST-11) : la part de la marge de solvabilité au-dessus du minimum que la banque garde au plus bas du scénario. 100 : la solvabilité ne baisse pas ; 0 : elle atteint le minimum. Il mesure une marge, il ne décide pas du verdict : le verdict suit la règle de la BCT.";

/** Une sous-case du verdict : un nom, une valeur en grand, une ligne de contexte. */
function SubTile({ label, value, context }: { label: string; value: string; context: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-field border border-border bg-surface-2/40 p-3">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className="font-numeric text-xl text-text">{value}</dd>
      <dd className="text-xs text-text-muted">{context}</dd>
    </div>
  );
}

/**
 * « La banque résiste-t-elle ? » (EXT-218, EXT-250) : « Résiste » ou « Fragile » en très grand, selon la règle
 * existante (règle de la BCT pour la solvabilité, seuil pour la liquidité), la phrase qui le
 * justifie, la conformité au minimum réglementaire dite à part de la résilience globale (« À
 * surveiller » pour un autre indicateur en zone rouge), le score F-ST-11 et la marge au minimum, et
 * trois sous-cases. Plusieurs banques : on choisit celle qu'on lit ; chacune garde son verdict.
 */
export function VerdictPanel({
  run,
  bank,
  guide,
  onChooseBank,
}: {
  run: StressRunResponse;
  bank: BankResultResponse;
  guide: IndicatorGuideResponse[];
  onChooseBank: (code: string) => void;
}) {
  const titleId = useId();
  const figures = keyFigures(bank, guide);
  const verdict = verdictOf(bank, figures);
  const watch = watchNote(bank, guide, run.years);
  const solvency = figures.find((figure) => figure.code === "SOLVENCY_RATIO");
  const margin =
    solvency === undefined ? null : marginToThreshold(solvency.worst, solvency.threshold);
  const isCompliant = solvency?.isBreached !== true;
  const solvencyPath = finalAndWorst(bank, "SOLVENCY_RATIO");
  const liquidity = figures.find((figure) => figure.code === "LIQUIDITY_RATIO");
  const liquidityPath = finalAndWorst(bank, "LIQUIDITY_RATIO");
  const losses = lossBreakdown(bank);
  const isResisting = verdict === "RESISTS";
  const VerdictIcon = isResisting ? ShieldCheck : ShieldAlert;
  return (
    // La région « La banque résiste-t-elle ? », titre de niveau 2 ; dedans, le verdict de la banque lue
    <section
      aria-labelledby={titleId}
      className="flex h-full min-w-0 flex-col gap-4 rounded-card border border-border bg-surface-1 p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <VerdictIcon size={44} aria-hidden="true" className={verdictTone(bank, verdict)} />
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg text-text">
              La banque résiste-t-elle ?
            </h2>
            <p className="text-sm text-text-muted [overflow-wrap:anywhere]">{bank.bankName}</p>
            <p className="text-sm text-text [overflow-wrap:anywhere]">
              {run.scenarioName} · niveau {SEVERITY_LABELS[run.severity].toLowerCase()}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex flex-wrap items-center gap-x-1 rounded-full border border-info/50 px-3 py-1 text-sm text-text">
            <span className="text-text-muted">Résilience</span>
            <span className="font-numeric whitespace-nowrap">
              {formatNumber(bank.resilienceScore, 0)} / 100
            </span>
            {margin !== null && (
              <span className="font-numeric whitespace-nowrap text-text-muted">
                · marge {formatPoints(margin, RATE_DIGITS)}
              </span>
            )}
            <CardHint
              title="Score de résilience"
              text={`${resilienceSentence(bank.resilienceScore)} ${SCORE_HINT}`}
            />
          </p>
        </div>
      </header>
      <article
        aria-label={`${bank.bankName} : ${verdictLabel(bank, verdict)}`}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1">
          <p className={classNames("font-display text-3xl", verdictTone(bank, verdict))}>
            {verdictLabel(bank, verdict)}
          </p>
          <p className="text-sm text-text">{verdictReason(bank, figures, run.years)}</p>
          {/* La règle, puis ce qu'elle veut dire : sans le mot « coussin », « solvabilité » ne dit rien à
              un débutant (EXT-250) */}
          <p
            className={classNames(
              "mt-1 flex items-start gap-1.5 text-sm",
              isCompliant ? "text-gain-text" : "text-loss-text",
            )}
          >
            {isCompliant ? (
              <CircleCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            ) : (
              <OctagonX size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            )}
            {isCompliant
              ? "Conforme au minimum réglementaire de solvabilité : le coussin qui absorbe ses pertes tient."
              : "Sous le minimum réglementaire de solvabilité : le coussin qui absorbe ses pertes est trop mince."}
          </p>
        </div>
        {/* Trois sous-cases côte à côte quand la case est assez large, l'une sous l'autre sinon */}
        <div className="@container">
          <dl className="grid grid-cols-1 gap-3 @sm:grid-cols-3">
            <SubTile
              label="Ratio de solvabilité"
              value={solvencyPath === null ? "—" : formatRate(solvencyPath.final, RATE_DIGITS)}
              context={
                solvencyPath === null
                  ? ""
                  : `plus bas ${formatRate(solvencyPath.worst, RATE_DIGITS)}${solvency?.threshold == null ? "" : ` · minimum ${formatRate(solvency.threshold, RATE_DIGITS)}`}`
              }
            />
            <SubTile
              label={liquidity?.label ?? "Actifs liquides / dépôts"}
              value={liquidityPath === null ? "—" : formatRate(liquidityPath.final, RATE_DIGITS)}
              context={
                liquidityPath === null
                  ? ""
                  : `plus bas ${formatRate(liquidityPath.worst, RATE_DIGITS)}`
              }
            />
            <SubTile
              label="Pertes cumulées"
              value={millionsIn(losses.net, bank.currency)}
              context={`de ${yearSpan(run.years)}`}
            />
          </dl>
        </div>
        {watch !== null && (
          <p className="flex items-start gap-2 rounded-field border border-warning/50 bg-warning/10 px-3 py-2 text-sm text-warning-text">
            <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            {watch}
          </p>
        )}
      </article>
      {run.banks.length > 1 && (
        <div className="max-w-sm">
          <SelectField
            label="Banque affichée"
            value={bank.bankCode}
            onChange={(event) => {
              onChooseBank(event.target.value);
            }}
            options={run.banks.map((item) => ({
              value: item.bankCode,
              label: `${item.bankName} — ${verdictLabel(item, verdictOf(item, keyFigures(item, guide)))}`,
            }))}
          />
        </div>
      )}
      {/* Un résultat de scénario : « Simulé » (règle d'or 6), au pied de la case */}
      <div className="mt-auto flex justify-end">
        <DataBadge kind="simulated" />
      </div>
    </section>
  );
}
