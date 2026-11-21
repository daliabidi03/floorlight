import { useEffect, useState } from "react";

import { logoPacer } from "../utils/logo-pacer";

/** Vrai quand ce logo peut être demandé (EXT-226) ; une adresse vide n'attend rien. */
export function useLogoTurn(url: string | null | undefined): boolean {
  const [grantedUrl, setGrantedUrl] = useState<string | null>(null);
  const isGranted = url == null || url === grantedUrl || logoPacer.hasLoaded(url);
  useEffect(() => {
    if (url == null || isGranted) {
      return undefined;
    }
    return logoPacer.request(url, () => {
      setGrantedUrl(url);
    });
  }, [url, isGranted]);
  return isGranted;
}
