/**
 * L'unité d'un cours (EXT-242, V-34) : un indice se compte en points, pas dans la devise de sa
 * place ; « 7 173,00 USD » se lisait comme un prix payable. Les autres instruments gardent leur
 * devise de cotation.
 */
export const INDEX_UNIT = "pts";

export function priceUnitOf(instrument: { assetClass: string; currency: string }): string {
  return instrument.assetClass === "INDEX" ? INDEX_UNIT : instrument.currency;
}

/** L'unité en toutes lettres, dans une phrase : « En points », « En USD ». */
export function priceUnitNameOf(instrument: { assetClass: string; currency: string }): string {
  return instrument.assetClass === "INDEX" ? "points" : instrument.currency;
}
