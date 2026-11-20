import { BarChartBig } from "lucide-react";
import { useState } from "react";

import { formatRate } from "@/shared/i18n/format";
import type {
  BankSummaryResponse,
  IndicatorGuideResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { Card } from "@/shared/ui/Card";
import { GroupedColumnChart } from "@/shared/ui/charts/GroupedColumnChart";
import { DataBadge } from "@/shared/ui/DataBadge";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { type BankTypeFilter, comparisonBars, presentTypes } from "../../utils/terminal";

const RATE_DIGITS = 1;
const FILTER_LABELS: Record<BankTypeFilter, string> = {
  CONVENTIONAL: "Conventionnelles",
  ISLAMIC: "Islamiques",
  ALL: "Toutes",
};
const SERIES = [
  { key: "initial", label: "Solvabilité au départ", colorRank: 0 },
  { key: "stressed", label: "Au plus bas du scénario", colorRank: 3 },
];

/**
 * « Comparaison des banques » (EXT-221) : pour chaque banque du test, sa solvabilité au départ et
 * au plus bas du scénario, avec le minimum réglementaire. La banque lue est mise en avant ; un
 * groupe est nommé « Groupe » ; une solvabilité de départ estimée porte « (estimé) » ; une banque
 * fictive le dit. Onglets : conventionnelles, islamiques, toutes.
 */
export function BankComparison({
  run,
  banks,
  guide,
  highlighted,
}: {
  run: StressRunResponse;
  /** Le panel, pour savoir quelle solvabilité de départ est estimée (EXT-182). */
  banks: BankSummaryResponse[];
  guide: IndicatorGuideResponse[];
  highlighted: string;
}) {
  const types = presentTypes(run);
  const filters: BankTypeFilter[] = types.length > 1 ? [...types, "ALL"] : ["ALL"];
  const [filter, setFilter] = useState<BankTypeFilter>("ALL");
  const estimated = new Set(
    banks.filter((bank) => bank.solvencyOrigin === "ESTIMATED").map((bank) => bank.code),
  );
  const bars = comparisonBars(run, filter);
  const rule = guide.find((item) => item.code === "SOLVENCY_RATIO");
  const minimum = rule?.basis === "REGULATORY" ? rule.red : null;
  const hasGroup = bars.some((bar) => bar.isGroup);
  return (
    <Card
      headingLevel={2}
      title="Comparaison des banques"
      icon={<BarChartBig size={18} />}
      className="flex h-full flex-col"
      description="Solvabilité de chaque banque du test au départ et au plus bas du scénario, le même chiffre que le verdict. Un groupe est un agrégat publié par la BCT : il n'est pas comparé comme une banque seule."
    >
      <div className="flex flex-col gap-3">
        {filters.length > 1 && (
          <SegmentedControl<BankTypeFilter>
            size="compact"
            label="Type de banque"
            value={filter}
            onChange={setFilter}
            options={filters.map((value) => ({ value, label: FILTER_LABELS[value] }))}
          />
        )}
        <GroupedColumnChart
          label="Solvabilité de chaque banque, au départ et au plus bas du scénario"
          series={SERIES}
          formatValue={(value) => formatRate(value, RATE_DIGITS)}
          groups={bars.map((bar) => ({
            key: bar.code,
            axisLabel: `${bar.label}${estimated.has(bar.code) ? " *" : ""}`,
            title: bar.name,
            values: [bar.initial, bar.stressed],
            isHighlighted: bar.code === highlighted,
            ...(bar.isGroup
              ? { note: "Groupe publié par la BCT, pas une banque" }
              : bar.isFictional
                ? { note: "Banque fictive (démonstration)" }
                : estimated.has(bar.code)
                  ? { note: "Solvabilité de départ estimée" }
                  : {}),
          }))}
          {...(minimum === null
            ? {}
            : {
                reference: {
                  value: minimum,
                  label: `Minimum ${formatRate(minimum, RATE_DIGITS)}`,
                },
              })}
        />
        {(hasGroup || bars.some((bar) => estimated.has(bar.code))) && (
          <p className="text-xs text-text-muted">
            {hasGroup ? "Groupe : agrégat publié par la BCT. " : ""}
            {bars.some((bar) => estimated.has(bar.code)) ? "* Estimé." : ""}
          </p>
        )}
      </div>
      {/* Un résultat de scénario : « Simulé » (règle d'or 6), au pied de la case */}
      <div className="mt-auto flex justify-end pt-3">
        <DataBadge kind="simulated" />
      </div>
    </Card>
  );
}
