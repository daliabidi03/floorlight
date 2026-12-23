const SESSIONS = 120;
const START = 100;
const DAILY_VOLATILITY = 0.012;

/** Un tirage uniforme reproductible : le même symbole donne toujours la même courbe. */
function uniformsOf(symbol: string): () => number {
  let state = 0;
  for (const letter of symbol) {
    state = (state * 31 + letter.charCodeAt(0)) >>> 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * Une courbe d'exemple pour un visiteur, quand le fournisseur réserve le vrai cours : un mouvement
 * brownien géométrique sans dérive (F-MKT-27), en base 100. Aucun lien avec le cours réel : l'écran
 * l'étiquette « Simulé » et ne l'écrit dans aucune devise.
 */
export function simulatedDemo(symbol: string): number[] {
  const uniform = uniformsOf(symbol);
  const values = [START];
  for (let session = 1; session < SESSIONS; session += 1) {
    const normal = Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
    const previous = values[session - 1] ?? START;
    values.push(previous * Math.exp(DAILY_VOLATILITY * normal - DAILY_VOLATILITY ** 2 / 2));
  }
  return values;
}
