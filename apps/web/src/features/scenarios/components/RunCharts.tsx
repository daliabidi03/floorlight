import { type CurrencyCode, formatDate, formatMoney, formatNumber } from "@/shared/i18n/format";
import type {
  RevealedSessionResponse,
  ScenarioRunResponse,
} from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
import { ChartCard } from "@/shared/ui/ChartCard";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";

const SESSION_HINT = "Flèches gauche et droite : séance précédente ou suivante.";

function sessionLabel(session: string): string {
  return session === "0" ? "Départ" : `Séance ${session}`;
}

/**
 * Les deux graphiques de la partie, jusqu'à la séance jouée : la valeur du portefeuille contre
 * l'investisseur passif, et le cours de chaque actif (base 100).
 */
export function RunCharts({ run }: { run: ScenarioRunResponse }) {
  const history = run.scenario.history ?? null;
  const currency = run.scenario.currency as CurrencyCode;
  const sessions = run.sessions.map((item) => String(item.session));
  const money = (value: number) => formatMoney(value, currency);
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <ChartCard
        title="Votre portefeuille contre l'investisseur passif"
        subtitle={`En ${currency}, à la clôture de chaque séance jouée`}
        dataTable={
          <DataTable<RevealedSessionResponse>
            caption="Valeur du portefeuille et de l'investisseur passif, séance par séance"
            rows={run.sessions}
            getRowId={(item) => String(item.session)}
            csvFileName={`scenario-${run.scenario.code}-valeurs.csv`}
            emptyState={<EmptyState title="Aucune séance" description="La partie commence." />}
            columns={[
              {
                key: "session",
                header: "Séance",
                render: (item) => sessionLabel(String(item.session)),
                sortValue: (item) => item.session,
                csvValue: (item) => String(item.session),
              },
              {
                key: "value",
                header: "Votre portefeuille",
                isNumeric: true,
                render: (item) => money(Number(item.value)),
                sortValue: (item) => Number(item.value),
                csvValue: (item) => csvDecimal(item.value),
              },
              {
                key: "reference",
                header: "Investisseur passif",
                isNumeric: true,
                render: (item) => money(Number(item.referenceValue)),
                sortValue: (item) => Number(item.referenceValue),
                csvValue: (item) => csvDecimal(item.referenceValue),
              },
            ]}
          />
        }
      >
        <LineChart
          label="Valeur du portefeuille et de l'investisseur passif"
          dates={sessions}
          series={[
            {
              key: "value",
              label: "Votre portefeuille",
              values: run.sessions.map((item) => Number(item.value)),
            },
            {
              key: "reference",
              label: "Investisseur passif",
              values: run.sessions.map((item) => Number(item.referenceValue)),
            },
          ]}
          formatValue={money}
          formatAxisValue={(value) => formatNumber(value, 0)}
          formatAxisDate={(session) => session}
          formatDate={sessionLabel}
          keyboardHint={SESSION_HINT}
        />
      </ChartCard>
      <ChartCard
        title="Le cours de chaque actif"
        subtitle={
          history === null
            ? "Base 100 au départ, à la clôture de chaque séance jouée ; cours fictifs du scénario"
            : `Cours réels ramenés à 100 le ${formatDate(history.firstDay)}, à la clôture de chaque séance jouée`
        }
        dataTable={
          <DataTable<RevealedSessionResponse>
            caption="Cours de chaque actif, séance par séance"
            rows={run.sessions}
            getRowId={(item) => String(item.session)}
            csvFileName={`scenario-${run.scenario.code}-cours.csv`}
            emptyState={<EmptyState title="Aucune séance" description="La partie commence." />}
            columns={[
              {
                key: "session",
                header: "Séance",
                render: (item) => sessionLabel(String(item.session)),
                sortValue: (item) => item.session,
                csvValue: (item) => String(item.session),
              },
              ...run.scenario.assets.map((asset) => ({
                key: asset.code,
                header: asset.name,
                isNumeric: true,
                render: (item: RevealedSessionResponse) =>
                  formatNumber(Number(item.closes[asset.code]), 2),
                sortValue: (item: RevealedSessionResponse) => Number(item.closes[asset.code]),
                csvValue: (item: RevealedSessionResponse) => csvDecimal(item.closes[asset.code]),
              })),
            ]}
          />
        }
      >
        <LineChart
          label="Cours de chaque actif du scénario"
          dates={sessions}
          series={run.scenario.assets.map((asset) => ({
            key: asset.code,
            label: asset.name,
            values: run.sessions.map((item) => Number(item.closes[asset.code])),
          }))}
          formatValue={(value) => formatNumber(value, 2)}
          formatAxisValue={(value) => formatNumber(value, 0)}
          formatAxisDate={(session) => session}
          formatDate={sessionLabel}
          keyboardHint={SESSION_HINT}
        />
      </ChartCard>
    </div>
  );
}
