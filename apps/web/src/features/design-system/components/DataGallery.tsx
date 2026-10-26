import { formatMoney, formatPercent } from "@/shared/i18n/format";
import type { CurrencyCode } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { DataTable, type DataTableColumn } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Tabs } from "@/shared/ui/Tabs";

interface ExampleInstrument {
  symbol: string;
  name: string;
  assetClass: string;
  price: number;
  currency: CurrencyCode;
  dailyChange: number;
}

/** Lignes d'exemple, fictives : elles ne servent qu'à montrer le tri, la pagination et l'export. */
const EXAMPLE_ROWS: ExampleInstrument[] = [
  {
    symbol: "ALPHA",
    name: "Alpha Industries",
    assetClass: "Action",
    price: 182.4,
    currency: "USD",
    dailyChange: 0.012,
  },
  {
    symbol: "BETA",
    name: "Beta Énergie",
    assetClass: "Action",
    price: 64.15,
    currency: "EUR",
    dailyChange: -0.008,
  },
  {
    symbol: "GAMMA",
    name: "Gamma Télécom",
    assetClass: "Action",
    price: 12.9,
    currency: "TND",
    dailyChange: 0.021,
  },
  {
    symbol: "OAT-10",
    name: "Obligation d'État 10 ans",
    assetClass: "Obligation",
    price: 98.72,
    currency: "EUR",
    dailyChange: -0.002,
  },
  {
    symbol: "UST-5",
    name: "Obligation d'État 5 ans",
    assetClass: "Obligation",
    price: 101.05,
    currency: "USD",
    dailyChange: 0.001,
  },
  {
    symbol: "BRENT",
    name: "Pétrole Brent",
    assetClass: "Matière première",
    price: 81.3,
    currency: "USD",
    dailyChange: -0.017,
  },
  {
    symbol: "GOLD",
    name: "Or",
    assetClass: "Matière première",
    price: 2410.5,
    currency: "USD",
    dailyChange: 0.004,
  },
  {
    symbol: "WHEAT",
    name: "Blé",
    assetClass: "Matière première",
    price: 6.12,
    currency: "USD",
    dailyChange: 0,
  },
  {
    symbol: "EURUSD",
    name: "Euro / Dollar",
    assetClass: "Devise",
    price: 1.0842,
    currency: "USD",
    dailyChange: 0.0015,
  },
  {
    symbol: "USDTND",
    name: "Dollar / Dinar",
    assetClass: "Devise",
    price: 3.1125,
    currency: "TND",
    dailyChange: -0.0009,
  },
  {
    symbol: "EURTND",
    name: "Euro / Dinar",
    assetClass: "Devise",
    price: 3.3741,
    currency: "TND",
    dailyChange: 0.0006,
  },
  {
    symbol: "DELTA",
    name: "Delta Logistique",
    assetClass: "Action",
    price: 45.6,
    currency: "EUR",
    dailyChange: 0.033,
  },
];

const COLUMNS: DataTableColumn<ExampleInstrument>[] = [
  {
    key: "symbol",
    header: "Symbole",
    render: (row) => row.symbol,
    sortValue: (row) => row.symbol,
    csvValue: (row) => row.symbol,
  },
  {
    key: "name",
    header: "Nom",
    render: (row) => row.name,
    sortValue: (row) => row.name,
    csvValue: (row) => row.name,
  },
  {
    key: "class",
    header: "Classe",
    render: (row) => row.assetClass,
    sortValue: (row) => row.assetClass,
    csvValue: (row) => row.assetClass,
  },
  {
    key: "price",
    header: "Prix",
    isNumeric: true,
    render: (row) => formatMoney(row.price, row.currency, 4),
    sortValue: (row) => row.price,
    csvValue: (row) => formatMoney(row.price, row.currency, 4),
  },
  {
    key: "change",
    header: "Variation du jour",
    isNumeric: true,
    render: (row) => (
      <span
        className={classNames(
          row.dailyChange > 0 && "text-gain-text",
          row.dailyChange < 0 && "text-loss-text",
        )}
      >
        {formatPercent(row.dailyChange, 2)}
      </span>
    ),
    sortValue: (row) => row.dailyChange,
    csvValue: (row) => formatPercent(row.dailyChange, 2),
  },
];

/** Tableau de données et onglets. */
export function DataGallery() {
  return (
    <Tabs
      label="Exemples de tableaux"
      items={[
        {
          value: "table",
          label: "Tableau trié et paginé",
          content: (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-text-muted">
                Instruments d'exemple, fictifs. Cliquez sur un en-tête pour trier.
              </p>
              <DataTable
                caption="Instruments d'exemple"
                columns={COLUMNS}
                rows={EXAMPLE_ROWS}
                getRowId={(row) => row.symbol}
                pageSize={5}
                csvFileName="instruments-exemple.csv"
                emptyState={
                  <EmptyState
                    title="Aucun instrument"
                    description="Aucun instrument ne correspond."
                  />
                }
              />
            </div>
          ),
        },
        {
          value: "empty",
          label: "Tableau vide",
          content: (
            <DataTable
              caption="Transactions"
              columns={COLUMNS}
              rows={[]}
              getRowId={(row) => row.symbol}
              emptyState={
                <EmptyState
                  title="Aucune transaction pour cette période"
                  description="Élargissez la période ou retirez un filtre pour voir plus de résultats."
                />
              }
            />
          ),
        },
      ]}
    />
  );
}
