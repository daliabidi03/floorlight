import { formatRate } from "@/shared/i18n/format";
import type { ModelAllocationLineResponse } from "@/shared/lib/api/generated/core-api";
import { DonutChart } from "@/shared/ui/charts/DonutChart";

import { allocationColorOf, allocationSlices, totalWeight } from "../utils/allocation-slices";

/**
 * La répartition d'un modèle en anneau, puis en barre empilée (EXT-235) : les mêmes parts, dans le
 * même ordre et les mêmes couleurs ; la légende de l'anneau écrit chaque part en %, et leur somme
 * au centre. La barre empilée redit l'anneau : elle est cachée aux lecteurs d'écran.
 */
export function AllocationRing({
  label,
  lines,
}: {
  label: string;
  lines: Pick<ModelAllocationLineResponse, "key" | "label" | "weight">[];
}) {
  const slices = allocationSlices(lines);
  const total = totalWeight(slices);
  return (
    <div className="flex flex-col gap-4">
      <DonutChart
        label={label}
        totalText={formatRate(total, 1)}
        totalLabel="du modèle"
        slices={slices.map((slice, rank) => ({
          key: slice.key,
          label: slice.label,
          value: slice.weight,
          valueText: formatRate(slice.weight, 1),
          // La part du modèle est déjà la part de l'anneau : une seule colonne de %
          shareText: "",
          colorRank: rank,
          // L'ordre des couleurs des répartitions, le même que dans la construction (EXT-236-R2)
          color: allocationColorOf(rank),
        }))}
      />
      <div aria-hidden="true" className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
        {slices.map((slice, rank) => (
          <span
            key={slice.key}
            className="block h-3 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${String(total > 0 ? (slice.weight / total) * 100 : 0)}%`,
              background: allocationColorOf(rank),
            }}
          />
        ))}
      </div>
    </div>
  );
}
