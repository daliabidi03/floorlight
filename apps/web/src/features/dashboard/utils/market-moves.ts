import type { LiveQuote } from "@/features/markets/api/quote-store";

/**
 * Les plus fortes variations du jour, à la hausse comme à la baisse (carte « Que se passe-t-il sur
 * les marchés ? ») : un classement des variations données par le serveur, sans aucun calcul.
 * À variation égale, l'ordre des symboles : la liste ne saute pas d'une cotation à l'autre.
 */
export function strongestMoves(quotes: Record<string, LiveQuote>, count: number): LiveQuote[] {
  return Object.values(quotes)
    .sort(
      (first, second) =>
        Math.abs(Number(second.quote.changeRatio)) - Math.abs(Number(first.quote.changeRatio)) ||
        first.quote.symbol.localeCompare(second.quote.symbol),
    )
    .slice(0, count);
}
