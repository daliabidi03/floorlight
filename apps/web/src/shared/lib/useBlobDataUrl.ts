import { useEffect, useState } from "react";

interface ReadImage {
  blob: Blob;
  url: string;
}

/**
 * Une image locale (aperçu d'un fichier choisi, photo lue avec le jeton de session) en adresse
 * `data:`, utilisable par `<img>`. Rien à libérer : l'adresse disparaît avec l'image. `null` tant
 * que la lecture n'est pas finie, ou sans image.
 */
export function useBlobDataUrl(blob: Blob | null | undefined): string | null {
  const [read, setRead] = useState<ReadImage | null>(null);
  useEffect(() => {
    if (blob === null || blob === undefined) {
      return undefined;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRead({ blob, url: reader.result });
      }
    };
    reader.readAsDataURL(blob);
    return () => {
      reader.abort();
    };
  }, [blob]);
  // Une lecture d'une image précédente ne s'affiche jamais pour la nouvelle
  return read !== null && read.blob === blob ? read.url : null;
}
