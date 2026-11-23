import type { DraftShare } from "../components/ModelPortfolioForm";
import { percentToBasisPoints, WHOLE_BASIS_POINTS } from "./structuring-text";

/** Une part saisie, prête à dessiner : son symbole et sa part du modèle (fraction). */
export interface DraftSlice {
  key: string;
  label: string;
  weight: number;
}

/**
 * Les lignes saisies qui ont un symbole et une part lisible (EXT-236) : l'aperçu ne dessine que
 * ce que l'utilisateur a écrit, sans rien compléter ni répartir. Deux lignes du même symbole
 * restent deux parts : le serveur dira s'il les accepte.
 */
export function draftSlices(lines: readonly DraftShare[]): DraftSlice[] {
  return lines.flatMap((line, index) => {
    const symbol = line.symbol.trim().toUpperCase();
    const basisPoints = percentToBasisPoints(line.percent);
    if (symbol === "" || basisPoints === null || basisPoints === 0) {
      return [];
    }
    return [
      {
        key: `${String(index)}-${symbol}`,
        label: symbol,
        weight: basisPoints / WHOLE_BASIS_POINTS,
      },
    ];
  });
}
