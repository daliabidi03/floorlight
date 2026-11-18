import { formatNumber, formatPoints } from "@/shared/i18n/format";
import type { ContributionResponse, PanelBankResponse } from "@/shared/lib/api/generated/risk-lab";

const POINTS_DIGITS = 1;
const POINTS_PER_UNIT = 100;

/** Des points de solvabilité déjà calculés : -3.8 → « -3,8 pts ». */
export function pointsText(points: number): string {
  return formatPoints(points / POINTS_PER_UNIT, POINTS_DIGITS);
}

/** Des points arrondis comme à l'écran : une barre ne dessine jamais un écart affiché « 0,0 pt ». */
function shownPoints(points: number): number {
  const factor = 10 ** POINTS_DIGITS;
  return Math.round(points * factor) / factor;
}

/** La part de la baisse qu'explique un choc (EXT-170) : 42.3 → « 42 % de la baisse ». */
export function shareOfFallText(share: number | null | undefined): string | null {
  return share === null || share === undefined
    ? null
    : `${formatNumber(share, 0)}\u00a0% de la baisse`;
}

/** Les parts d'une explication, telles que les barres divergentes les attendent. */
export function contributionBars(contributions: ContributionResponse[]) {
  return contributions.map((item) => {
    const share = shareOfFallText(item.shareOfFall);
    return {
      key: item.code,
      label: item.label,
      value: shownPoints(item.points),
      valueText: share === null ? pointsText(item.points) : `${pointsText(item.points)} · ${share}`,
    };
  });
}

/** La banque à laquelle en comparer une autre : la moins touchée du panel, ou sinon la plus touchée. */
export function referenceBank(
  panel: PanelBankResponse[],
  bankCode: string,
): PanelBankResponse | null {
  const others = [...panel].sort((first, second) => second.solvencyPoints - first.solvencyPoints);
  const safest = others[0];
  return safest?.code === bankCode ? (others.at(-1) ?? null) : (safest ?? null);
}
