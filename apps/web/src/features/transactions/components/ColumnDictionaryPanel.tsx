import { useQuery } from "@tanstack/react-query";
import { BookOpen, Download } from "lucide-react";
import { useState } from "react";

import { getExportExecutionsDictionaryUrl } from "@/shared/lib/api/generated/core-api";
import { fetchFile } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { parseCsv } from "@/shared/lib/csv";
import { downloadBlob } from "@/shared/lib/download";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Le dictionnaire écrit par le serveur (EXT-147), en CSV avec la marque BOM. */
const CSV_MEDIA_TYPE = "text/csv";
const DICTIONARY_FILE = "dictionnaire-historique-floorlight.csv";

async function readDictionary(): Promise<{ file: Blob; rows: string[][] }> {
  const file = await fetchFile(getExportExecutionsDictionaryUrl(), CSV_MEDIA_TYPE);
  return { file, rows: parseCsv(await file.text()) };
}

/**
 * « Dictionnaire des colonnes » (EXT-229) : la définition de chaque colonne de l'export, lue dans
 * un panneau latéral sans quitter la page ; le fichier reste téléchargeable. Le dictionnaire n'est
 * demandé qu'à l'ouverture du panneau.
 */
export function ColumnDictionaryPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const dictionary = useQuery({
    queryKey: [getExportExecutionsDictionaryUrl()],
    queryFn: readDictionary,
    enabled: isOpen,
    staleTime: Infinity,
  });
  const [header, ...entries] = dictionary.data?.rows ?? [];
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon={<BookOpen size={16} aria-hidden="true" />}
        onClick={() => {
          setIsOpen(true);
        }}
      >
        Dictionnaire des colonnes
      </Button>
      <SidePanel
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Dictionnaire des colonnes"
        description="Ce que contient chaque colonne de l'export CSV de l'historique."
      >
        {dictionary.isPending && <Skeleton className="h-64 w-full" />}
        {dictionary.error !== null && (
          <ErrorState
            message={toProblem(dictionary.error).detail}
            onRetry={() => void dictionary.refetch()}
          />
        )}
        {dictionary.data !== undefined && (
          <div className="flex flex-col gap-4">
            <dl
              aria-label={header?.join(" et ") ?? "Colonnes"}
              className="flex flex-col divide-y divide-border"
            >
              {entries.map(([column = "", definition = ""]) => (
                <div key={column} className="flex flex-col gap-1 py-3">
                  <dt className="font-medium text-text">{column}</dt>
                  <dd className="text-sm text-text-muted">{definition}</dd>
                </div>
              ))}
            </dl>
            <Button
              variant="ghost"
              size="sm"
              icon={<Download size={16} aria-hidden="true" />}
              onClick={() => {
                downloadBlob(DICTIONARY_FILE, dictionary.data.file);
              }}
            >
              Télécharger le fichier
            </Button>
          </div>
        )}
      </SidePanel>
    </>
  );
}
