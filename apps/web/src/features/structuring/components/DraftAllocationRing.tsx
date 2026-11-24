import { formatNumber } from "@/shared/i18n/format";
import { DonutChart, type DonutSlice } from "@/shared/ui/charts/DonutChart";

import { allocationColorOf, allocationSlices } from "../utils/allocation-slices";
import { draftSlices } from "../utils/draft-allocation";
import { WHOLE_BASIS_POINTS } from "../utils/structuring-text";
import type { DraftShare } from "./ModelPortfolioForm";

const BASIS_POINTS_PER_PERCENT = 100;
const RING_SIZE = 208;
/**
 * La part non répartie : un gris clair, bien visible mais sans couleur d'instrument (critique du
 * 24/11/2026 : l'ardoise sombre passait pour une piste vide ; un ambre se confondait avec l'or de
 * la deuxième part) ; la légende l'écrit avec sa valeur.
 */
const UNALLOCATED_COLOR = "var(--text-faint)";

function percentText(basisPoints: number): string {
  return `${formatNumber(basisPoints / BASIS_POINTS_PER_PERCENT, 2)} %`;
}

/**
 * La répartition saisie, sur une échelle fixe de 100 % (EXT-236-R2) : chaque ligne qui a un
 * symbole et une part, à sa taille réelle ; ce qui manque pour faire 100 % reste une part grise
 * « Non réparti », dans l'anneau comme dans la barre empilée — rien n'est agrandi pour remplir le
 * cercle. Au-delà de 100 %, aucun anneau ne peut le montrer : une phrase le dit. La légende ne
 * donne que les noms ; les parts sont dans le tableau des lignes, juste dessous.
 */
export function DraftAllocationRing({ lines }: { lines: readonly DraftShare[] }) {
  const drawn = draftSlices(lines);
  const shown = allocationSlices(drawn);
  const drawnBasisPoints = Math.round(
    drawn.reduce((sum, slice) => sum + slice.weight, 0) * WHOLE_BASIS_POINTS,
  );
  if (drawn.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">
        Saisissez un symbole et sa part : la répartition s'affiche ici.
      </p>
    );
  }
  if (drawnBasisPoints > WHOLE_BASIS_POINTS) {
    return (
      <p className="rounded-card border border-warning/40 bg-warning/10 px-4 py-6 text-sm text-warning-text">
        Les parts font {percentText(drawnBasisPoints)}, plus que 100 % : l'anneau s'affiche quand
        leur total est ramené à 100 % ou moins.
      </p>
    );
  }
  const unallocated = WHOLE_BASIS_POINTS - drawnBasisPoints;
  const slices: (DonutSlice & { color: string })[] = [
    ...shown.map((slice, rank) => ({
      key: slice.key,
      label: slice.label,
      value: slice.weight,
      valueText: percentText(Math.round(slice.weight * WHOLE_BASIS_POINTS)),
      shareText: "",
      colorRank: rank,
      color: allocationColorOf(rank),
    })),
    ...(unallocated > 0
      ? [
          {
            key: "non-reparti",
            label: `Non réparti : ${percentText(unallocated)}`,
            value: unallocated / WHOLE_BASIS_POINTS,
            valueText: percentText(unallocated),
            shareText: "",
            colorRank: shown.length,
            color: UNALLOCATED_COLOR,
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-4">
      <DonutChart
        label="Aperçu de la répartition saisie, sur 100 %"
        totalText={percentText(drawnBasisPoints)}
        totalLabel="réparti"
        slices={slices}
        size={RING_SIZE}
        hasLegendValues={false}
      />
      {/* La barre empilée redit l'anneau, sur la même échelle de 100 % : cachée aux lecteurs d'écran */}
      <div aria-hidden="true" className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full">
        {slices.map((slice) => (
          <span
            key={slice.key}
            className="block h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${String(slice.value * 100)}%`, background: slice.color }}
          />
        ))}
      </div>
    </div>
  );
}
