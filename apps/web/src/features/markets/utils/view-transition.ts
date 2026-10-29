/**
 * Nom de transition partagé par la ligne d'un instrument (écran Marchés) et le titre de sa fiche :
 * le nom glisse de l'une à l'autre (docs/02 §8 bis). Un nom CSS ne commence pas par un chiffre
 * (« 0700 », Tencent) : il est préfixé.
 */
export function instrumentTransitionName(symbol: string): string {
  return `instrument-${symbol}`;
}
