import { useMutation } from "@tanstack/react-query";

import { formatNumber } from "@/shared/i18n/format";
import { fetchFile } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadBlob } from "@/shared/lib/download";
import { useToastStore } from "@/shared/ui/toast-store";

const CSV_MEDIA_TYPE = "text/csv";
/** Le serveur s'arrête à 10 000 lignes (ADR-022 D11). */
export const MAX_EXPORTED_ROWS = 10_000;

/** Lignes de données d'un CSV : toutes sauf l'en-tête. */
export function csvRowCount(text: string): number {
  return Math.max(text.split("\r\n").filter((line) => line !== "").length - 1, 0);
}

/** Ce que l'on exporte, au singulier et au pluriel (« compte », « comptes »). */
export interface ItemLabels {
  one: string;
  other: string;
}

/** « 1 compte », « 1 234 comptes ». */
export function countText(count: number, labels: ItemLabels): string {
  return `${formatNumber(String(count), 0)} ${count > 1 ? labels.other : labels.one}`;
}

/** Télécharge l'export CSV d'une liste filtrée et dit combien de lignes il contient. */
export function useCsvExport(url: string, fileName: string, labels: ItemLabels) {
  const notify = useToastStore((state) => state.notify);
  const mutation = useMutation({
    mutationFn: async () => {
      const file = await fetchFile(url, CSV_MEDIA_TYPE);
      downloadBlob(fileName, file);
      return csvRowCount(await file.text());
    },
    onSuccess: (rows) => {
      const isTruncated = rows >= MAX_EXPORTED_ROWS;
      notify({
        tone: isTruncated ? "warning" : "success",
        title: "Export terminé",
        description: isTruncated
          ? `${countText(rows, labels)} : limite atteinte, affinez les filtres pour exporter le reste.`
          : `${countText(rows, labels)}, dans l'ordre de l'écran.`,
      });
    },
    onError: (error) => {
      notify({ tone: "error", title: "Export impossible", description: toProblem(error).detail });
    },
  });
  return {
    exportCsv: () => {
      mutation.mutate();
    },
    isExporting: mutation.isPending,
  };
}
