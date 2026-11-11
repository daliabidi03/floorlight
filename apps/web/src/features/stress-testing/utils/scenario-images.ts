import type { ArchiveSlug } from "@/shared/lib/archive-images";

/**
 * L'image d'archive de chaque scénario (EXT-64) : une scène de l'histoire des marchés proche de sa
 * crise. Décorative : le nom et les chiffres du scénario sont écrits à côté.
 */
const SCENARIO_IMAGES: Record<string, ArchiveSlug> = {
  RATE_SHOCK: "monnaies-romaines",
  MARKET_CRASH: "wall-street-1929",
  UNEMPLOYMENT_RISE: "souk-de-tunis",
  RECESSION: "parquet-toronto-1937",
  DEFAULT_WAVE: "registre",
  ASSET_QUALITY: "chambre-forte-1967",
  REVENUE_DROP: "telescripteur",
  SIMULTANEOUS: "parquet-new-york-1963",
  CRISIS_2008: "carte-du-monde-1689",
  COVID_2020: "salle-de-lecture",
  RATES_2022: "machine-a-calculer",
};
const DEFAULT_IMAGE: ArchiveSlug = "registre";

export function scenarioImageOf(code: string): ArchiveSlug {
  return SCENARIO_IMAGES[code] ?? DEFAULT_IMAGE;
}
