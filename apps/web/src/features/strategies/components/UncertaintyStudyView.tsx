import { CircleCheck, CircleMinus, CircleX } from "lucide-react";

import { formatDate, formatPercent } from "@/shared/i18n/format";
import type { UncertaintyStudyResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";

import { returnColumns } from "../utils/robustness";
import { StudyHistogramCard } from "./StudyHistogramCard";

function CriterionMark({ isMet }: { isMet: boolean | null }) {
  if (isMet === null) {
    return <CircleMinus size={18} aria-hidden="true" className="shrink-0 text-text-muted" />;
  }
  return isMet ? (
    <CircleCheck size={18} aria-hidden="true" className="shrink-0 text-gain-text" />
  ) : (
    <CircleX size={18} aria-hidden="true" className="shrink-0 text-loss-text" />
  );
}

const CRITERION_STATE = (isMet: boolean | null) =>
  isMet === null ? "sans objet" : isMet ? "rempli" : "non rempli";

/**
 * Le test face à l'incertitude (EXT-35) : le verdict « robuste » ou « fragile » et sa règle, la
 * probabilité de perte, la moyenne des 5 % pires, l'éventail des 300 histoires, puis le détail par
 * méthode, par sous-période, par niveau de frais et par réglage voisin. Les chemins inventés par un
 * modèle (GBM, Merton) portent l'étiquette « Synthétique ».
 */
export function UncertaintyStudyView({ study }: { study: UncertaintyStudyResponse }) {
  const total = study.pathsPerMethod * study.methods.length;
  const [low, median, high] = study.percentiles;
  return (
    <div className="flex flex-col gap-6">
      <Card
        title={`${study.strategyName} sur ${study.symbol} : face à l'incertitude`}
        headingLevel={3}
        actions={<DataBadge kind="synthetic" />}
      >
        <div className="flex flex-col gap-4">
          <Notice
            tone={study.verdict.isRobust ? "success" : "warning"}
            title={study.verdict.isRobust ? "Robuste" : "Fragile"}
          >
            {study.verdict.sentence}
          </Notice>
          <ul aria-label="Critères du verdict" className="flex flex-col gap-2">
            {study.verdict.criteria.map((criterion) => (
              <li key={criterion.label} className="flex items-start gap-2 text-sm">
                <CriterionMark isMet={criterion.isMet} />
                <span>
                  <span className="font-medium text-text">
                    {criterion.label} ({CRITERION_STATE(criterion.isMet)}) :
                  </span>{" "}
                  <span className="text-text-muted">{criterion.explanation}</span>
                </span>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-text-muted">Probabilité de perte</dt>
              <dd className="font-numeric text-2xl">{formatPercent(study.lossProbability, 0)}</dd>
            </div>
            <div>
              <dt className="text-sm text-text-muted">Moyenne des 5 % pires</dt>
              <dd className="font-numeric text-2xl">{formatPercent(study.worstShareAverage)}</dd>
            </div>
            <div>
              <dt className="text-sm text-text-muted">Neuf histoires sur dix</dt>
              <dd className="font-numeric text-2xl">
                {low === undefined || high === undefined
                  ? "—"
                  : `${formatPercent(low)} à ${formatPercent(high)}`}
              </dd>
            </div>
          </dl>
        </div>
      </Card>
      <StudyHistogramCard
        title="Rendement final de chaque histoire"
        subtitle={`${String(total)} histoires ; médiane ${median === undefined ? "—" : formatPercent(median)}, backtest réel ${formatPercent(study.actualReturn)}.`}
        columns={returnColumns(study.returns)}
      />
      <Card title="Par méthode" headingLevel={3}>
        <DataTable
          caption="Résultats par méthode"
          rows={study.methods}
          getRowId={(method) => method.code}
          emptyState={null}
          columns={[
            {
              key: "label",
              header: "Méthode",
              render: (method) => (
                <span className="inline-flex flex-wrap items-center gap-2">
                  {method.label}
                  {method.isSynthetic && <DataBadge kind="synthetic" />}
                </span>
              ),
            },
            {
              key: "loss",
              header: "Probabilité de perte",
              isNumeric: true,
              render: (method) => formatPercent(method.lossProbability, 0),
            },
            {
              key: "range",
              header: "5e – 95e centile",
              isNumeric: true,
              render: (method) =>
                `${formatPercent(method.percentiles[0] ?? 0)} à ${formatPercent(method.percentiles[2] ?? 0)}`,
            },
          ]}
        />
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Sous-périodes (walk-forward)" headingLevel={3}>
          <DataTable
            caption="Rendement de chaque sous-période"
            rows={study.walkForward}
            getRowId={(fold) => fold.firstDay}
            emptyState={null}
            columns={[
              {
                key: "period",
                header: "Période",
                render: (fold) => `Du ${formatDate(fold.firstDay)} au ${formatDate(fold.lastDay)}`,
              },
              {
                key: "return",
                header: "Rendement",
                isNumeric: true,
                render: (fold) => formatPercent(fold.totalReturn),
              },
            ]}
          />
        </Card>
        <Card title="Selon les frais" headingLevel={3}>
          <DataTable
            caption="Rendement selon le niveau des frais"
            rows={study.fees}
            getRowId={(fee) => String(fee.multiplier)}
            emptyState={null}
            columns={[
              {
                key: "multiplier",
                header: "Frais",
                render: (fee) =>
                  fee.multiplier === 0
                    ? "Sans frais"
                    : fee.multiplier === 1
                      ? "Frais réels"
                      : `${String(fee.multiplier)} fois les frais réels`,
              },
              {
                key: "return",
                header: "Rendement",
                isNumeric: true,
                render: (fee) => formatPercent(fee.totalReturn),
              },
            ]}
          />
        </Card>
      </div>
      {study.neighbours.length > 0 && (
        <Card title="Réglages voisins" headingLevel={3}>
          <DataTable
            caption="Rendement de chaque réglage voisin"
            rows={study.neighbours}
            getRowId={(neighbour) => `${neighbour.label}-${String(neighbour.value)}`}
            emptyState={null}
            columns={[
              {
                key: "setting",
                header: "Réglage changé",
                render: (neighbour) => `${neighbour.label} : ${String(neighbour.value)}`,
              },
              {
                key: "return",
                header: "Rendement",
                isNumeric: true,
                render: (neighbour) => formatPercent(neighbour.totalReturn),
              },
            ]}
          />
        </Card>
      )}
      <MoreDetails label="Comment ces histoires sont faites">
        <p className="text-sm text-text-muted">
          {study.method} Graine du tirage : {study.seed}. Calibration journalière : GBM, dérive{" "}
          {formatPercent(study.calibration.gbm.drift, 3)} et volatilité{" "}
          {formatPercent(study.calibration.gbm.volatility, 2)} ; Merton,{" "}
          {formatPercent(study.calibration.merton.jumpIntensity, 2)} de séances à saut.
        </p>
      </MoreDetails>
      <p className="text-sm text-text-muted">{study.disclaimer}</p>
    </div>
  );
}
