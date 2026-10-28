const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/**
 * Durée de détention d'une position, en mots simples : « 3 j 4 h », « 2 h 15 min », « 12 min »,
 * « moins d'une minute ».
 */
export function formatHoldingDuration(openedAt: string, closedAt: string): string {
  const elapsed = Math.max(0, Date.parse(closedAt) - Date.parse(openedAt));
  const days = Math.floor(elapsed / DAY_MS);
  const hours = Math.floor((elapsed % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((elapsed % HOUR_MS) / MINUTE_MS);
  if (days > 0) {
    return hours > 0 ? `${String(days)} j ${String(hours)} h` : `${String(days)} j`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${String(hours)} h ${String(minutes)} min` : `${String(hours)} h`;
  }
  return minutes > 0 ? `${String(minutes)} min` : "moins d'une minute";
}
