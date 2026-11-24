import type { DraftShare } from "../components/ModelPortfolioForm";
import { allocationSlices, OTHERS_KEY } from "./allocation-slices";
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
        key: draftKeyOf(index, symbol),
        label: symbol,
        weight: basisPoints / WHOLE_BASIS_POINTS,
      },
    ];
  });
}

/** La clé d'une ligne saisie : son rang et son symbole (deux lignes du même symbole en ont deux). */
function draftKeyOf(index: number, symbol: string): string {
  return `${String(index)}-${symbol}`;
}

/**
 * Le rang de couleur de chaque ligne saisie, dans l'ordre du formulaire (EXT-236-R2) : celui de sa
 * part dans l'anneau (de la plus grande à la plus petite), celui d'« Autres » pour une ligne réunie
 * avec les plus petites, rien pour une ligne que l'anneau ne dessine pas.
 */
export function draftColorRanks(lines: readonly DraftShare[]): (number | null)[] {
  const drawn = draftSlices(lines);
  const drawnKeys = new Set(drawn.map((slice) => slice.key));
  const shown = allocationSlices(drawn);
  const rankOfKey = new Map(shown.map((slice, rank) => [slice.key, rank]));
  const othersRank = rankOfKey.get(OTHERS_KEY) ?? null;
  return lines.map((line, index) => {
    const key = draftKeyOf(index, line.symbol.trim().toUpperCase());
    return drawnKeys.has(key) ? (rankOfKey.get(key) ?? othersRank) : null;
  });
}

/**
 * L'état d'une ligne saisie, avant tout envoi (EXT-236-R2) : prête (un symbole et une part
 * positive lisible), sa part à revoir, son symbole à saisir, ou vide. Le serveur vérifie ensuite
 * que le symbole est négociable.
 */
export type DraftLineState = "READY" | "SHARE_TO_REVIEW" | "SYMBOL_MISSING" | "EMPTY";

export function draftLineState(line: DraftShare): DraftLineState {
  const hasSymbol = line.symbol.trim() !== "";
  const basisPoints = percentToBasisPoints(line.percent);
  if (hasSymbol) {
    return basisPoints !== null && basisPoints > 0 ? "READY" : "SHARE_TO_REVIEW";
  }
  return line.percent.trim() === "" ? "EMPTY" : "SYMBOL_MISSING";
}

/**
 * La somme des parts lisibles saisies, en points de base (EXT-236-R2) : le total écrit à gauche,
 * même quand une ligne est incomplète ; rien si aucune part n'est lisible. Le total exigé pour
 * construire le modèle (`totalBasisPoints`) reste, lui, inconnu tant qu'une part est illisible.
 */
export function allocatedBasisPoints(lines: readonly DraftShare[]): number | null {
  const parts = lines
    .map((line) => percentToBasisPoints(line.percent))
    .filter((basisPoints) => basisPoints !== null);
  return parts.length === 0 ? null : parts.reduce((sum, basisPoints) => sum + basisPoints, 0);
}
