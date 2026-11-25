import type { GetPlatformStatisticsPopulation } from "@/shared/lib/api/generated/core-api";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";

import type { StatisticsPeriod } from "../hooks/usePlatformStatistics";

const PERIODS: { value: StatisticsPeriod; label: string; accessibleName: string }[] = [
  { value: "7", label: "7 j", accessibleName: "7 derniers jours" },
  { value: "30", label: "30 j", accessibleName: "30 derniers jours" },
  { value: "90", label: "90 j", accessibleName: "90 derniers jours" },
];

const POPULATIONS: { value: GetPlatformStatisticsPopulation; label: string }[] = [
  { value: "ALL", label: "Tous les clients" },
  { value: "REAL", label: "Clients réels" },
  { value: "DEMO", label: "Clients de démonstration" },
  // Les comptes des parcours automatiques, jamais comptés parmi les clients réels (AUD-28)
  { value: "TEST", label: "Comptes de test" },
];

/** Période et clients, sur une ligne au-dessus de tout ce qu'ils filtrent. */
export function StatisticsFiltersBar({
  period,
  onPeriodChange,
  population,
  onPopulationChange,
}: {
  period: StatisticsPeriod;
  onPeriodChange: (period: StatisticsPeriod) => void;
  population: GetPlatformStatisticsPopulation;
  onPopulationChange: (population: GetPlatformStatisticsPopulation) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <SegmentedControl
        label="Période"
        value={period}
        options={PERIODS}
        onChange={onPeriodChange}
      />
      <div className="w-full max-w-64">
        <SelectField
          label="Clients comptés"
          value={population}
          onChange={(event) => {
            onPopulationChange(event.target.value as GetPlatformStatisticsPopulation);
          }}
          options={POPULATIONS}
        />
      </div>
    </div>
  );
}
