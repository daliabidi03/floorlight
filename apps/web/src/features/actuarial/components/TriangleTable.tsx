import { formatNumber } from "@/shared/i18n/format";
import type { ReservingStudyResponse } from "@/shared/lib/api/generated/risk-lab";

/** Le triangle tel qu'il est connu : les cases vides sont ce qu'il reste à prévoir. */
export function TriangleTable({ study }: { study: ReservingStudyResponse }) {
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Triangle de développement"
    >
      <table className="w-full min-w-[44rem] text-right text-sm">
        <caption className="sr-only">Sinistres cumulés par année et par âge</caption>
        <thead>
          <tr className="border-b border-border text-text-muted">
            <th scope="col" className="px-2 py-2 text-left font-medium">
              Année
            </th>
            {study.ages.map((age) => (
              <th key={age} scope="col" className="px-2 py-2 font-medium">
                {String(age)} mois
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {study.values.map((line, index) => (
            <tr key={study.origins[index]} className="border-b border-border">
              <th scope="row" className="px-2 py-1.5 text-left font-medium text-text">
                {study.origins[index]}
              </th>
              {line.map((value, age) => (
                <td key={String(age)} className="px-2 py-1.5 font-numeric text-text">
                  {value === null ? "" : formatNumber(value, 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
