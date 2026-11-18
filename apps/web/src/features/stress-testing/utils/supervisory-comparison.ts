import { formatNumber } from "@/shared/i18n/format";

const COUNTRY_NAMES = new Intl.DisplayNames("fr", { type: "region" });
const ISO_REGION = /^[A-Z]{2}$/;

/** « FR » → « France » : le pays d'une banque, en français. */
export function countryName(code: string | undefined): string {
  if (code === undefined) {
    return "";
  }
  // Un code qui n'est pas ISO 3166 (une ancienne réponse) s'écrit tel quel
  if (!ISO_REGION.test(code)) {
    return code;
  }
  return COUNTRY_NAMES.of(code) ?? code;
}

/** Une baisse de CET1 en points : 2.64 → « 2,6 pts ». */
export function depletionText(points: number): string {
  return `${formatNumber(points, 1)}\u00a0pt${Math.abs(points) >= 2 ? "s" : ""}`;
}

/** Un écart à l'EBA, signé : +1.5 → « +1,5 pt » ; -2.1 → « -2,1 pts ». */
export function gapText(points: number): string {
  const sign = points > 0 ? "+" : "";
  return `${sign}${depletionText(points)}`;
}

/** Le bout d'axe : la plus grande baisse, arrondie au multiple de 2 au-dessus. */
export function axisMaximum(values: readonly number[]): number {
  const STEP = 2;
  return Math.max(STEP, Math.ceil(Math.max(0, ...values) / STEP) * STEP);
}
