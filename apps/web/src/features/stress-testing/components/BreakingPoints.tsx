import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";

import { breakingText, ratio } from "../utils/analyses";

/** Au-delà de 8 fois le scénario, la barre est pleine : la banque résiste à tout ce qu'on essaie. */
const MAX_MULTIPLE = 8;

/**
 * Le point de rupture (EXT-139, F-ST-20) : combien de fois le scénario joué fait passer chaque
 * banque sous 10 %. Plus la barre est courte, plus la banque est proche du minimum.
 */
export function BreakingPoints({ run }: { run: StressRunResponse }) {
  const names = new Map(run.banks.map((bank) => [bank.bankCode, bank.bankName]));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">Combien de fois ce scénario pour passer sous 10 %.</p>
      <ul className="flex flex-col gap-3">
        {run.breakingPoints.map((point) => {
          const width =
            point.isAlreadyBelow || point.multiple === null
              ? point.isAlreadyBelow
                ? 0
                : 100
              : (Math.min(point.multiple, MAX_MULTIPLE) / MAX_MULTIPLE) * 100;
          return (
            <li key={point.bankCode} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-text">{names.get(point.bankCode)}</span>
                <span className="font-numeric text-text">{breakingText(point)}</span>
              </span>
              <span aria-hidden="true" className="h-1.5 w-full rounded-full bg-surface-2">
                <span
                  className="block h-1.5 rounded-full bg-accent"
                  style={{ width: `${String(width)}%` }}
                />
              </span>
              <span className="text-xs text-text-muted">
                départ {ratio(point.startingSolvency)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
