const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Vrai pour un identifiant technique long (UUID) : il se raccourcit à l'écran (EXT-242). */
export function isLongIdentifier(value: string): boolean {
  return UUID.test(value);
}
