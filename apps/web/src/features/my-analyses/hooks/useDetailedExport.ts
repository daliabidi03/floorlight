import { useState } from "react";

import { ApiError } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadCsv } from "@/shared/lib/csv";

import { sourceOf } from "../api/analysis-records";
import type { AnalysisEntry } from "../utils/analysis-index";
import {
  MAX_DETAILED_ANALYSES,
  type ReadAnalysis,
  toDetailedCsv,
  toDictionaryCsv,
} from "../utils/detailed-export";

export const DETAILED_FILE_PREFIX = "mes-analyses-detail";
export const DICTIONARY_FILE_NAME = "mes-analyses-dictionnaire.csv";

function messageOf(error: unknown): string {
  if (error instanceof ApiError || !(error instanceof Error)) {
    return toProblem(error).detail;
  }
  return error.message;
}

/** Relit une analyse ; un échec devient une ligne « Lecture impossible », jamais un oubli. */
async function readEntry(entry: AnalysisEntry): Promise<ReadAnalysis> {
  const source = sourceOf(entry.record);
  const located = {
    entry,
    service: source.service,
    endpoint: source.endpoint,
    completeness: source.completeness,
  };
  try {
    const body = await source.read();
    return { ...located, readAt: new Date().toISOString(), outcome: { kind: "read", body } };
  } catch (error) {
    return {
      ...located,
      readAt: new Date().toISOString(),
      outcome: { kind: "failed", message: messageOf(error) },
    };
  }
}

/**
 * L'export détaillé (EXT-79) : relit le détail des analyses affichées (les plus récentes, 20 au
 * plus), puis télécharge une ligne par valeur. Le dictionnaire se télécharge à part.
 */
export function useDetailedExport() {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function exportDetails(entries: AnalysisEntry[]) {
    const chosen = entries.slice(0, MAX_DETAILED_ANALYSES);
    setProgress({ done: 0, total: chosen.length });
    const analyses = await Promise.all(
      chosen.map(async (entry) => {
        const analysis = await readEntry(entry);
        setProgress((current) =>
          current === null ? null : { done: current.done + 1, total: current.total },
        );
        return analysis;
      }),
    );
    const day = new Date().toISOString().slice(0, 10);
    downloadCsv(`${DETAILED_FILE_PREFIX}-${day}.csv`, toDetailedCsv(analyses));
    setProgress(null);
  }

  return {
    progress,
    isExporting: progress !== null,
    exportDetails: (entries: AnalysisEntry[]) => void exportDetails(entries),
    exportDictionary: () => {
      downloadCsv(DICTIONARY_FILE_NAME, toDictionaryCsv());
    },
  };
}
