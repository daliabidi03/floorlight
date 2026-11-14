import { useEffect, useMemo } from "react";

/** Les dernières valeurs connues, dans ce navigateur seulement (EXT-92, ADR-068). */
const STORAGE_PREFIX = "floorlight.last-known.";

interface Saved<T> {
  savedAt: string;
  value: T;
}

function read<T>(key: string): Saved<T> | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) {
      return null;
    }
    // Écrit par `write` ci-dessous, pour la même clé : la même forme
    const parsed: unknown = JSON.parse(raw);
    return parsed as Saved<T>;
  } catch {
    // Stockage refusé (navigation privée) ou contenu illisible : rien de connu
    return null;
  }
}

function write(key: string, value: unknown, savedAt: Date): void {
  try {
    localStorage.setItem(
      STORAGE_PREFIX + key,
      JSON.stringify({ savedAt: savedAt.toISOString(), value } satisfies Saved<unknown>),
    );
  } catch {
    // Stockage plein ou refusé : la page marche sans, elle n'aura simplement pas de repli
    return;
  }
}

/**
 * La dernière réponse reçue d'une lecture de l'API, gardée par ce navigateur : sans réponse
 * fraîche, la section montre ces valeurs avec la date où elles ont été reçues, jamais un vide.
 * Rend la réponse fraîche quand elle existe ; sinon la dernière connue et sa date.
 */
export function useLastKnown<T>(
  key: string,
  fresh: T | null,
): { value: T | null; receivedAt: string | null; isLastKnown: boolean } {
  // Relu quand la clé change (un visiteur qui se connecte n'a pas les mêmes valeurs)
  const saved = useMemo(() => read<T>(key), [key]);
  useEffect(() => {
    if (fresh !== null) {
      write(key, fresh, new Date());
    }
  }, [key, fresh]);
  if (fresh !== null) {
    return { value: fresh, receivedAt: null, isLastKnown: false };
  }
  return saved === null
    ? { value: null, receivedAt: null, isLastKnown: false }
    : { value: saved.value, receivedAt: saved.savedAt, isLastKnown: true };
}
