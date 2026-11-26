import { BookOpen, FileSpreadsheet } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { FoldedPanel } from "@/shared/ui/FoldedPanel";

import { useDetailedExport } from "../hooks/useDetailedExport";
import type { AnalysisEntry } from "../utils/analysis-index";
import { DICTIONARY, MAX_DETAILED_ANALYSES } from "../utils/detailed-export";

/**
 * L'export détaillé des analyses affichées (EXT-79) : paramètres, provenance, versions, résultats
 * étape par étape et horodatage, une ligne par valeur ; et son dictionnaire, à l'écran et en CSV.
 */
export function DetailedExport({ entries }: { entries: AnalysisEntry[] }) {
  const { progress, isExporting, exportDetails, exportDictionary } = useDetailedExport();
  const count = Math.min(entries.length, MAX_DETAILED_ANALYSES);
  const columns = DICTIONARY.filter((line) => line.element === "colonne");
  const sections = DICTIONARY.filter((line) => line.element === "section");
  return (
    <section aria-label="Export détaillé" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          icon={<FileSpreadsheet size={16} aria-hidden="true" />}
          disabled={count === 0 || isExporting}
          onClick={() => {
            exportDetails(entries);
          }}
        >
          {progress === null
            ? "Export détaillé (CSV)"
            : `Lecture ${String(progress.done)} sur ${String(progress.total)}…`}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          icon={<BookOpen size={16} aria-hidden="true" />}
          onClick={exportDictionary}
        >
          Dictionnaire (CSV)
        </Button>
        <p className="text-sm text-text-muted" aria-live="polite">
          {entries.length > MAX_DETAILED_ANALYSES
            ? // Les analyses filtrées, toutes pages confondues : le compte de la liste (EXT-242)
              `Les ${String(MAX_DETAILED_ANALYSES)} plus récentes des ${String(entries.length)} analyses filtrées ; filtrez pour en choisir d'autres.`
            : "Une ligne par valeur, pour les analyses filtrées."}
        </p>
      </div>
      {/* Le volet replié commun : sa flèche plutôt que le triangle du navigateur (EXT-241, partie D) */}
      <FoldedPanel title="Dictionnaire des colonnes">
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:gap-y-3 sm:grid-cols-[minmax(8rem,auto)_1fr]">
          {columns.map((line) => (
            <div key={line.name} className="flex flex-col gap-1 sm:contents">
              <dt className="font-numeric text-text">{line.name}</dt>
              <dd className="text-text-muted">
                {line.description}
                <span className="block font-numeric text-xs">Exemple : {line.example}</span>
              </dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-6 font-medium text-text">Les sections</h3>
        <dl className="mt-3 grid gap-x-6 gap-y-4 text-sm sm:gap-y-3 sm:grid-cols-[minmax(8rem,auto)_1fr]">
          {sections.map((line) => (
            <div key={line.name} className="flex flex-col gap-1 sm:contents">
              <dt className="text-text">{line.name}</dt>
              <dd className="text-text-muted">{line.description}</dd>
            </div>
          ))}
        </dl>
      </FoldedPanel>
    </section>
  );
}
