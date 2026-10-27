import { formatNumber } from "@/shared/i18n/format";

/** Nombre de décimales d'un pas de cotation : « 0.01 » → 2, « 0.005 » → 3, « 1 » → 0. */
export function decimalsOf(tickSize: string): number {
  const [, fraction = ""] = tickSize.split(".");
  return fraction.length;
}

/** Prix exact (texte de l'API) affiché au format fr-FR avec les décimales de son pas de cotation. */
export function formatPrice(price: string, tickSize: string): string {
  return formatNumber(price, decimalsOf(tickSize));
}
