/**
 * Le poids d'une position dans son portefeuille (F-PRF-04, EXT-228) : sa valeur au dernier cours,
 * déjà convertie dans la devise du portefeuille par le serveur, sur la valeur totale du
 * portefeuille. Null sans cours (valeur inconnue) ou pour un portefeuille sans valeur.
 */
export function positionWeightOf(marketValue: string | null, totalValue: string): number | null {
  const total = Number(totalValue);
  if (marketValue === null || !(total > 0)) {
    return null;
  }
  return Number(marketValue) / total;
}
