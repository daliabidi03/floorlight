import type { AiDatasetResponse } from "@/shared/lib/api/generated/ai-service";
import { formatDate } from "@/shared/i18n/format";

import { datasetContents } from "../utils/ai-datasets";
import { DatasetStateMark } from "./DatasetStateMark";

const HEADERS = ["Jeu", "État", "Source", "Mis à jour", "Couverture"];

/** Source, fraîcheur et couverture de chaque jeu, l'une sous l'autre (audit du 23/12/2026). */
export function AiDatasetsComparison({ datasets }: { datasets: AiDatasetResponse[] }) {
  return (
    <div className="relative overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">
        <caption className="sr-only">Comparaison des jeux de données</caption>
        <thead className="bg-surface-2 text-left text-text-muted">
          <tr>
            {HEADERS.map((header) => (
              <th key={header} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {datasets.map((dataset) => (
            <tr key={dataset.code} className="border-t border-border align-top">
              <th scope="row" className="px-3 py-2 text-left font-medium">
                {dataset.name}
              </th>
              <td className="px-3 py-2 whitespace-nowrap">
                <DatasetStateMark state={dataset.state} />
              </td>
              <td className="px-3 py-2">{dataset.sources[0]?.name ?? "—"}</td>
              <td className="px-3 py-2 font-numeric whitespace-nowrap">
                {dataset.updatedAt === null ? "—" : formatDate(dataset.updatedAt)}
              </td>
              <td className="px-3 py-2">{datasetContents(dataset) ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
