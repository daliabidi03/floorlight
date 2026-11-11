import type { ArchiveSlug } from "@/shared/lib/archive-images";

/**
 * L'image de chaque scénario (EXT-82) : une image d'archive du site (EXT-64, domaine public ou
 * CC0, créditée sur la page des sources). Pour une crise réelle, c'est une illustration : sa
 * légende dit ce qu'elle montre, jamais qu'elle montre la crise jouée (sauf 1929, qui la montre).
 */
const SCENARIO_IMAGES: Record<string, ArchiveSlug> = {
  "marche-tranquille": "registre",
  "la-rumeur": "telescripteur",
  "etude-de-marche": "salle-de-lecture",
  "bulle-de-valmont": "machine-a-calculer",
  "panique-bancaire": "chambre-forte-1967",
  contagion: "carte-du-monde-1689",
  "choc-de-taux-valmont": "monnaies-romaines",
  "dette-2011": "monnaies-romaines",
  "krach-eclair-2010": "ordinateur-ibm-704",
  "bulle-internet-2000": "ordinateur-ibm-704",
  "ltcm-1998": "machine-a-calculer",
  "crise-asiatique-1997": "carte-du-monde-1689",
  "lundi-noir-1987": "parquet-new-york-1963",
  "jeudi-noir-1929": "wall-street-1929",
  "tempete-parfaite": "chambre-forte-1967",
  "crise-2008": "parquet-new-york-1963",
  "covid-2020": "parquet-toronto-1937",
  "taux-2022": "monnaies-romaines",
  krach: "wall-street-1929",
  "hausse-des-taux": "monnaies-romaines",
  bulle: "machine-a-calculer",
  "flash-crash": "telescripteur",
  "crise-de-liquidite": "chambre-forte-1967",
};

/** Un scénario écrit par un instructeur prend l'image du parquet de la Bourse. */
const DEFAULT_IMAGE: ArchiveSlug = "parquet-new-york-1963";

export function scenarioImage(code: string): ArchiveSlug {
  return SCENARIO_IMAGES[code] ?? DEFAULT_IMAGE;
}
