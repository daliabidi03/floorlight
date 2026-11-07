import { formatDate, formatDateTime, formatRate } from "@/shared/i18n/format";
import type { SampleResponse, TuningStudyResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { TermLabel } from "@/shared/ui/TermLabel";

import { drawdown, percentOrNone, ratioOrNone } from "../utils/backtest-format";
import { settingsText } from "../utils/robustness";

interface MeasureRow {
  key: string;
  label: string;
  seen: string;
  unseen: string;
}

function measureRows(seen: SampleResponse, unseen: SampleResponse): MeasureRow[] {
  return [
    {
      key: "sessions",
      label: "Séances",
      seen: String(seen.sessions),
      unseen: String(unseen.sessions),
    },
    {
      key: "return",
      label: "Rendement",
      seen: percentOrNone(seen.totalReturn),
      unseen: percentOrNone(unseen.totalReturn),
    },
    {
      key: "sharpe",
      label: "Sharpe annualisé",
      seen: ratioOrNone(seen.sharpe),
      unseen: ratioOrNone(unseen.sharpe),
    },
    {
      key: "drawdown",
      label: "Pire baisse",
      seen: drawdown(seen.maxDrawdown),
      unseen: drawdown(unseen.maxDrawdown),
    },
  ];
}

/**
 * Le détecteur de surapprentissage (EXT-14) : le meilleur réglage trouvé sur 80 % des séances,
 * jugé sur les 20 % jamais vues. L'avertissement suit une règle écrite et testée côté serveur.
 */
export function TuningStudyView({ study }: { study: TuningStudyResponse }) {
  const source = study.sources.map((item) => item.name).join(", ");
  return (
    <Card
      title={`Réglage de ${study.strategyName} sur ${study.symbol}`}
      description={`Du ${formatDate(study.firstDay)} au ${formatDate(study.lastDay)}, d'après ${source}. Calculé le ${formatDateTime(study.createdAt)}.`}
      headingLevel={3}
      actions={<DataBadge kind={study.isSynthetic ? "synthetic" : "historical"} />}
    >
      <div className="flex flex-col gap-4">
        {study.warning !== null ? (
          <Notice tone="warning" title="Surapprentissage possible">
            {study.warning}
          </Notice>
        ) : (
          <Notice tone="success" title="Aucun signe de surapprentissage">
            Le réglage tient sur les séances gardées, et le hasard explique mal ce résultat.
          </Notice>
        )}
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-text-muted">Meilleur réglage</dt>
            <dd className="text-text">
              {settingsText(study.bestParameters, study.parameterLabels)}
            </dd>
          </div>
          <div>
            <dt className="text-text-muted">Réglages essayés au total</dt>
            <dd className="font-numeric text-text">{study.totalTrials}</dd>
          </div>
          <div>
            <dt className="text-text-muted">
              <TermLabel label="Sharpe dégonflé" code="deflated-sharpe" />
            </dt>
            <dd className="font-numeric text-text">
              {study.deflatedSharpe === null ? "—" : formatRate(study.deflatedSharpe, 1)}
            </dd>
          </div>
        </dl>
        <DataTable<MeasureRow>
          caption={`Séances vues jusqu'au ${formatDate(study.splitDay)}, séances gardées ensuite`}
          rows={measureRows(study.seen, study.unseen)}
          getRowId={(row) => row.key}
          csvFileName={`surapprentissage-${study.symbol}.csv`}
          emptyState={<EmptyState title="Aucune mesure" description="Cette étude est vide." />}
          columns={[
            {
              key: "label",
              header: "Mesure",
              render: (row) => row.label,
              csvValue: (row) => row.label,
            },
            {
              key: "seen",
              header: "Séances vues",
              isNumeric: true,
              render: (row) => row.seen,
              csvValue: (row) => row.seen,
            },
            {
              key: "unseen",
              header: "Séances gardées",
              isNumeric: true,
              render: (row) => row.unseen,
              csvValue: (row) => row.unseen,
            },
          ]}
        />
        <MoreDetails label="Comment ce test fonctionne">
          <p className="text-sm text-text-muted">{study.method}</p>
        </MoreDetails>
        <MoreDetails label={`Les ${String(study.trialsInStudy)} réglages essayés ici`}>
          <ul className="flex flex-col gap-1 text-sm text-text-muted">
            {study.trials.map((trial) => (
              <li key={settingsText(trial.parameters, study.parameterLabels)}>
                {settingsText(trial.parameters, study.parameterLabels)} : Sharpe{" "}
                {ratioOrNone(trial.annualSharpe)}
              </li>
            ))}
          </ul>
        </MoreDetails>
        <p className="text-sm text-text-muted">{study.disclaimer}</p>
      </div>
    </Card>
  );
}
