import type { OverviewPeriod } from "@/shared/lib/api/generated/market-engine";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";

import { PERIOD_OPTIONS } from "../utils/overview";

/** Période d'un graphique ou d'un classement : 1J, 1S, 1M, 1A, Tout. */
export function PeriodPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: OverviewPeriod;
  onChange: (period: OverviewPeriod) => void;
}) {
  return (
    <SegmentedControl
      label={label}
      value={value}
      onChange={onChange}
      options={PERIOD_OPTIONS.map((option) => ({
        value: option.value,
        label: option.label,
        accessibleName: option.accessibleName,
      }))}
    />
  );
}
