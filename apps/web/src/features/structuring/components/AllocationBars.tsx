import { formatRate } from "@/shared/i18n/format";
import type { ModelAllocationLineResponse } from "@/shared/lib/api/generated/core-api";

const SHOWN_LINES = 8;

/** Une répartition en barres : chaque ligne, sa part, sa barre (même dessin que la carte du portefeuille). */
export function AllocationBars({
  label,
  lines,
}: {
  label: string;
  lines: Pick<ModelAllocationLineResponse, "key" | "label" | "weight">[];
}) {
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {lines.slice(0, SHOWN_LINES).map((line) => (
        <li key={line.key} className="flex flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-text">{line.label}</span>
            <span className="font-numeric text-text">{formatRate(line.weight, 1)}</span>
          </span>
          <span aria-hidden="true" className="block h-2 w-full rounded-full bg-surface-2">
            <span
              className="block h-2 rounded-full bg-[var(--chart-1)]"
              style={{ width: `${String(Math.min(100, line.weight * 100))}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
