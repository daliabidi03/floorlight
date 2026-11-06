import { formatDate, formatNumber } from "@/shared/i18n/format";
import type { AiDatasetResponse } from "@/shared/lib/api/generated/ai-service";

const FINGERPRINT_SHOWN = 12;

/** « 2 500 séances, du 04/01/2021 au 30/10/2026 » ; rien à dire pour des poids de modèle. */
export function datasetContents(dataset: AiDatasetResponse): string | null {
  if (dataset.rows === null || dataset.rowsUnit === null) {
    return null;
  }
  const rows = `${formatNumber(dataset.rows, 0)} ${dataset.rowsUnit}`;
  return dataset.firstDay === null || dataset.lastDay === null
    ? rows
    : `${rows}, du ${formatDate(dataset.firstDay)} au ${formatDate(dataset.lastDay)}`;
}

/** Le début d'une empreinte : assez pour la reconnaître ; le survol la donne en entier. */
export function shortFingerprint(fingerprint: string): string {
  return fingerprint.slice(0, FINGERPRINT_SHOWN);
}

/** « 2 jeux à vérifier sur 4 » : ce qui demande une action, avant le détail. */
export function datasetsSummary(datasets: AiDatasetResponse[]): string {
  const blocked = datasets.filter(
    (dataset) => dataset.state === "TO_CHECK" || dataset.state === "UNAVAILABLE",
  ).length;
  const total = String(datasets.length);
  if (blocked === 0) {
    return `Les ${total} jeux sont prêts ou écartés par décision.`;
  }
  return `${String(blocked)} jeu${blocked > 1 ? "x" : ""} à vérifier sur ${total}.`;
}
