/**
 * Saisie d'un nombre à la française : « 100 000 », « 2500,50 », « 1 234,5 ». Renvoie le texte
 * décimal que l'API attend (« 2500.50 ») ; les espaces, insécables compris, sont retirés.
 */
export function normalizeDecimalInput(input: string): string {
  return input.replace(/\s/g, "").replace(",", ".");
}

/** Nombre de décimales d'un pas : « 0.01 » → 2, « 1 » → 0, « 0.00001 » → 5. */
export function decimalsOfStep(step: string): number {
  const [, decimals = ""] = step.split(".");
  return decimals.replace(/0+$/, "").length;
}
