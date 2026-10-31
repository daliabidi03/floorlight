/** Fait télécharger un fichier par le navigateur, sous ce nom. */
export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Fait télécharger un fichier JSON par le navigateur (ex. export des données personnelles). */
export function downloadJson(fileName: string, content: unknown): void {
  downloadBlob(
    fileName,
    new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }),
  );
}
