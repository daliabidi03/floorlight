import { Download } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import { type ItemLabels, useCsvExport } from "../hooks/useCsvExport";

interface ExportCsvButtonProps {
  /** Adresse de l'export, avec les filtres et le tri de l'écran. */
  url: string;
  fileName: string;
  /** Ce que l'on exporte, au singulier et au pluriel. */
  itemLabels: ItemLabels;
}

/**
 * Export CSV de toute la liste filtrée, rédigé par le serveur (ADR-022 D11) : pas seulement la
 * page affichée. L'export est inscrit au journal d'audit.
 */
export function ExportCsvButton({ url, fileName, itemLabels }: ExportCsvButtonProps) {
  const { exportCsv, isExporting } = useCsvExport(url, fileName, itemLabels);
  return (
    <Button
      variant="secondary"
      size="sm"
      title="Exporter en CSV"
      icon={<Download size={18} aria-hidden="true" />}
      onClick={exportCsv}
      disabled={isExporting}
    >
      <span className="max-2xl:sr-only">
        {isExporting ? "Export en cours…" : "Exporter en CSV"}
      </span>
    </Button>
  );
}
