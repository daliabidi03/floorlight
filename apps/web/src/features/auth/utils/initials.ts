/** Un mot du pseudonyme : une suite de lettres (la ponctuation, comme « ( », n'en est pas). */
const WORD = /\p{L}+/gu;

/**
 * Les initiales d'un pseudonyme : la première lettre de ses deux premiers mots, en capitales
 * (« Trader (démo) » → « TD »).
 */
export function initialsOf(name: string | null): string {
  const words = name?.match(WORD) ?? [];
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase("fr-FR"))
    .join("");
}
