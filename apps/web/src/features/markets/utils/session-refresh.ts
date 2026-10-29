/** Au plus une minute entre deux lectures, et une lecture juste après chaque changement d'état. */
const MAX_REFRESH_INTERVAL_MS = 60_000;
const AFTER_CHANGE_DELAY_MS = 1_000;

/** Délai avant la prochaine lecture des places : leur prochain changement d'état, ou une minute. */
export function untilNextSessionChange(nextChangesAt: string[], now = Date.now()): number {
  const untilChanges = nextChangesAt.map((nextChangeAt) => Date.parse(nextChangeAt) - now);
  const untilNextChange = Math.min(MAX_REFRESH_INTERVAL_MS, ...untilChanges);
  return Math.max(AFTER_CHANGE_DELAY_MS, untilNextChange + AFTER_CHANGE_DELAY_MS);
}

export const SESSION_STALE_TIME_MS = MAX_REFRESH_INTERVAL_MS;
