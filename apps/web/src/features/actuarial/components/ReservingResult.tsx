import { formatDateTime, formatNumber, formatPercent } from "@/shared/i18n/format";
import type {
  ReservingLineResponse,
  ReservingStudyResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { ChartCard } from "@/shared/ui/ChartCard";
import { HorizontalBars } from "@/shared/ui/charts/HorizontalBars";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DataTable } from "@/shared/ui/DataTable";
import { MoreDetails } from "@/shared/ui/MoreDetails";

import { backtestError, backtestMethods, reservingTakeaway } from "../utils/study-text";
import { TriangleTable } from "./TriangleTable";

const FACTOR_DIGITS = 3;

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className="font-numeric text-text">{value}</dd>
    </div>
  );
}

function amount(value: number): string {
  return formatNumber(value, 0);
}

/** Une étude de provisionnement : le triangle, les méthodes, le rétro-test (ACT-04). */
export function ReservingResult({ study }: { study: ReservingStudyResponse }) {
  const methods = backtestMethods(study);
  const originKind = study.isSynthetic ? "synthetic" : "historical";
  return (
    <div className="flex flex-col gap-6">
      <Card
        title={study.triangleName}
        description={`${study.description} ${study.source} Montants dans l'unité du jeu.`}
        actions={<DataBadge kind={originKind} />}
      >
        <TriangleTable study={study} />
      </Card>
      <ChartCard
        title="Combien mettre de côté, année par année ?"
        subtitle={`Provision par année de survenance, à la date du triangle. Calculé le ${formatDateTime(study.createdAt)}.`}
        takeaway={reservingTakeaway(study)}
        actions={<DataBadge kind="computed" />}
        isDataOpen
        dataTable={
          <DataTable<ReservingLineResponse>
            caption="Provision par année de survenance"
            rows={study.lines}
            getRowId={(line) => line.origin}
            emptyState={null}
            hasCardsOnPhone
            csvFileName={`provision-${study.triangleCode.toLowerCase()}.csv`}
            columns={[
              { key: "origin", header: "Année", render: (line) => line.origin },
              {
                key: "latest",
                header: "Connu",
                isNumeric: true,
                render: (line) => amount(line.latest),
                csvValue: (line) => String(line.latest),
              },
              {
                key: "ultimate",
                header: "Charge finale",
                isNumeric: true,
                render: (line) => amount(line.ultimate),
                csvValue: (line) => String(line.ultimate),
              },
              {
                key: "reserve",
                header: "IBNR Chain-Ladder",
                isNumeric: true,
                render: (line) => amount(line.reserve),
                csvValue: (line) => String(line.reserve),
              },
              {
                key: "mack",
                header: "Erreur de Mack",
                isNumeric: true,
                render: (line) => amount(line.mackError),
                csvValue: (line) => String(line.mackError),
              },
              {
                key: "ferguson",
                header: "IBNR Bornhuetter-Ferguson",
                isNumeric: true,
                render: (line) => amount(line.fergusonReserve),
                csvValue: (line) => String(line.fergusonReserve),
              },
              {
                key: "boosted",
                header: "IBNR apprentissage",
                isNumeric: true,
                render: (line) => amount(line.boostedReserve),
                csvValue: (line) => String(line.boostedReserve),
              },
            ]}
          />
        }
      >
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
          <Fact label="Provision totale Chain-Ladder" value={amount(study.totalReserve)} />
          <Fact label="Erreur de Mack" value={`± ${amount(study.totalMackError)}`} />
          <Fact label="Bornhuetter-Ferguson" value={amount(study.totalFerguson)} />
          <Fact label="Apprentissage" value={amount(study.totalBoosted)} />
        </dl>
        <HorizontalBars
          label="Provision Chain-Ladder par année de survenance"
          bars={study.lines.map((line) => ({
            key: line.origin,
            label: line.origin,
            value: line.reserve,
            valueText: amount(line.reserve),
          }))}
        />
      </ChartCard>
      <Card
        title="Quelle méthode aurait vu juste ?"
        description={`La dernière diagonale est cachée, puis comparée à chaque prévision. Ajouté en réalité : ${amount(study.actualDiagonal)}.`}
      >
        <DataTable<(typeof methods)[number]>
          caption="Rétro-test sur la dernière diagonale"
          rows={methods}
          getRowId={(method) => method.key}
          emptyState={null}
          columns={[
            { key: "method", header: "Méthode", render: (method) => method.label },
            {
              key: "predicted",
              header: "Prévu",
              isNumeric: true,
              render: (method) => amount(method.predicted),
            },
            {
              key: "error",
              header: "Écart au réel",
              isNumeric: true,
              render: (method) =>
                formatPercent(backtestError(method.predicted, study.actualDiagonal)),
            },
          ]}
        />
      </Card>
      <MoreDetails label="Rapports de développement et méthode">
        <div className="flex flex-col gap-2 text-sm text-text-muted">
          <p>
            Rapports d'un âge au suivant :{" "}
            {study.factors.map((factor) => formatNumber(factor, FACTOR_DIGITS)).join(" ; ")}.
          </p>
          <p>
            A priori de Bornhuetter-Ferguson : {amount(study.aPriori)}
            {study.isAPrioriGiven ? ", donné pour cette étude." : ", moyenne des charges finales."}
          </p>
          <p>{study.method}</p>
        </div>
      </MoreDetails>
    </div>
  );
}
