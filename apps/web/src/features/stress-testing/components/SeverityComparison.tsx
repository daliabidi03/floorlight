import type { StressRunResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatNumber } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";

import { ratio } from "../utils/analyses";

/**
 * Les trois niveaux côte à côte (EXT-135) : pour chaque banque, la solvabilité au plus bas en
 * Faible, Modéré et Sévère, et le mot « Fragile » quand elle passe sous le minimum. Le niveau
 * joué est souligné.
 */
export function SeverityComparison({ run }: { run: StressRunResponse }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">Solvabilité au plus bas, minimum BCT 10 %.</p>
      <div
        className="relative overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Trois niveaux"
      >
        <table className="w-full min-w-[34rem] text-sm">
          <caption className="sr-only">
            Solvabilité au plus bas de chaque banque, à chaque niveau de sévérité
          </caption>
          <thead>
            <tr className="text-left text-xs text-text-muted">
              <th scope="col" className="py-2 font-normal">
                Banque
              </th>
              {run.severityLevels.map((level) => (
                <th
                  key={level.severity}
                  scope="col"
                  className={classNames(
                    "py-2 text-right font-normal",
                    level.severity === run.severity && "text-text",
                  )}
                >
                  {level.label} ×{formatNumber(level.factor, 1)}
                  {level.severity === run.severity && <span className="sr-only"> (joué)</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {run.banks.map((bank, index) => (
              <tr key={bank.bankCode} className="border-t border-border">
                <th scope="row" className="min-w-40 py-2 pr-4 text-left font-normal text-text">
                  {bank.bankName}
                </th>
                {run.severityLevels.map((level) => {
                  const row = level.banks[index];
                  return (
                    <td
                      key={level.severity}
                      className={classNames(
                        "py-2 text-right font-numeric whitespace-nowrap",
                        level.severity === run.severity && "bg-surface-2",
                      )}
                    >
                      {row === undefined ? "—" : ratio(row.lowestSolvency)}
                      {row?.isFragile === true && (
                        <span className="ml-2 rounded-full border border-loss px-1.5 font-sans text-xs text-loss-text">
                          Fragile
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
