import { useEffect, useState } from "react";

import { whenPageIsIdle } from "./when-page-is-idle";

/** Vrai une fois la page chargée et le navigateur au repos : voir `whenPageIsIdle`. */
export function useIsPageIdle(): boolean {
  const [isIdle, setIsIdle] = useState(false);
  useEffect(
    () =>
      whenPageIsIdle(() => {
        setIsIdle(true);
      }),
    [],
  );
  return isIdle;
}
