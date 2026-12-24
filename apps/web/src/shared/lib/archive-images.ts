import { matchedPattern } from "./route-patterns";

/**
 * Les images réelles du site (EXT-64) : des photographies et des documents de l'histoire des
 * marchés, tous du domaine public ou sous CC0, tirés de Wikimedia Commons. Même famille, même
 * traitement (noir et blanc, `.archive-image`) ; WebP de 192 px (vignette carrée) et de 720 px.
 * Crédités sur la page des sources, même quand la licence ne l'exige pas.
 */
export type ArchiveSlug =
  | "parquet-new-york-1963"
  | "parquet-toronto-1937"
  | "wall-street-1929"
  | "telescripteur"
  | "registre"
  | "salle-de-lecture"
  | "chambre-forte-1967"
  | "machine-a-calculer"
  | "ordinateur-ibm-704"
  | "carte-du-monde-1689"
  | "monnaies-romaines"
  | "souk-de-tunis"
  | "joueurs-d-echecs";

export interface ArchiveImage {
  /** Ce que montre l'image, en une phrase (texte alternatif et légende). */
  alt: string;
  creator: string;
  date: string;
  licence: "Domaine public" | "CC0";
  sourceUrl: string;
}

const COMMONS = "https://commons.wikimedia.org/wiki/File:";

export const ARCHIVE_IMAGES: Record<ArchiveSlug, ArchiveImage> = {
  "parquet-new-york-1963": {
    alt: "Des courtiers sur le parquet de la Bourse de New York, en 1963.",
    creator: "Thomas J. O'Halloran",
    date: "1963",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}NY_stock_exchange_traders_floor_LC-U9-10548-6.jpg`,
  },
  "parquet-toronto-1937": {
    alt: "Le parquet de la Bourse de Toronto, vers 1937.",
    creator: "Alexandra Studios",
    date: "vers 1937",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}New_Toronto_Stock_Exchange_trading_floor.jpg`,
  },
  "wall-street-1929": {
    alt: "La foule devant la Bourse de New York, le 24 octobre 1929.",
    creator: "Associated Press",
    date: "1929",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}Crowds_gathering_outside_New_York_Stock_Exchange_(3).jpg`,
  },
  telescripteur: {
    alt: "Un téléscripteur de cotations de la Western Union, sous sa cloche de verre.",
    creator: "Daderot",
    date: "2013",
    licence: "CC0",
    sourceUrl: `${COMMONS}Stock_ticker,_Western_Union_-_Oakland_Museum_of_California_-_DSC05198.JPG`,
  },
  registre: {
    alt: "Un ancien registre de comptes, ouvert.",
    creator: "RaphaelQS",
    date: "2018",
    licence: "CC0",
    sourceUrl: `${COMMONS}Ledger.png`,
  },
  "salle-de-lecture": {
    alt: "La grande salle de lecture de la Bibliothèque du Congrès, à Washington.",
    creator: "Carol M. Highsmith",
    date: "2009",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}LOC_Main_Reading_Room_Highsmith.jpg`,
  },
  "chambre-forte-1967": {
    alt: "La porte ouverte de la chambre forte d'une banque, en 1967.",
    creator: "Aldo Moisio",
    date: "1967",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}Porta_caveau_banca_-_Bank_vault_door_-_1967.png`,
  },
  "machine-a-calculer": {
    alt: "Une machine à additionner Sundstrand.",
    creator: "Daderot",
    date: "2016",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}Sundstrand_Adding_Machine_-_Northeast_States_Civilian_Conservation_Corps_Museum_-_Shenipsit_State_Forest_-_Stafford_Springs,_Connecticut_-_DSC04298.jpg`,
  },
  "ordinateur-ibm-704": {
    alt: "La salle de l'ordinateur IBM 704 du centre de recherche Langley, en 1957.",
    creator: "NASA Langley Research Center",
    date: "1957",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}IBM_704_Computer_Operations_(LRC-1957-B701_P-05391).tiff`,
  },
  "carte-du-monde-1689": {
    alt: "Une carte du monde en deux hémisphères, de 1689.",
    creator: "Gerard van Schagen",
    date: "1689",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}World_Map_1689.JPG`,
  },
  "monnaies-romaines": {
    alt: "Une collection de monnaies romaines, rangées dans un plateau.",
    creator: "Cyborian",
    date: "2026",
    licence: "CC0",
    sourceUrl: `${COMMONS}Ancient_coins_collection_(Rome).jpg`,
  },
  "souk-de-tunis": {
    alt: "Un marché de Tunis, sur une carte postale du début du XXe siècle.",
    creator: "auteur inconnu",
    date: "début du XXe siècle",
    licence: "Domaine public",
    sourceUrl: `${COMMONS}Tunis_-_Souq_in_Tunis.jpg`,
  },
  "joueurs-d-echecs": {
    alt: "Les Joueurs d'échecs, tableau de Thomas Eakins.",
    creator: "Thomas Eakins (The Metropolitan Museum of Art)",
    date: "1876",
    licence: "CC0",
    sourceUrl: `${COMMONS}The_Chess_Players_MET_DT1506.jpg`,
  },
};

/** L'image de chaque page, par famille d'écrans (mêmes adresses que « À quoi sert cette page »). */
export const PAGE_IMAGES: Record<string, ArchiveSlug> = {
  "/": "parquet-new-york-1963",
  "/discover": "parquet-new-york-1963",
  "/discover/trading-floor": "parquet-toronto-1937",
  "/learn": "salle-de-lecture",
  "/learn/lecon-exemple": "salle-de-lecture",
  "/about": "souk-de-tunis",
  "/sources": "telescripteur",
  "/design": "telescripteur",
  "/login": "parquet-new-york-1963",
  "/register": "parquet-new-york-1963",
  "/forgot-password": "chambre-forte-1967",
  "/reset-password": "chambre-forte-1967",
  "/verify-email": "telescripteur",
  "/accept-invitation": "telescripteur",
  "/auth/social": "telescripteur",
  "/link-account": "telescripteur",
  "/confirm-email-change": "telescripteur",
  "/dashboard": "parquet-new-york-1963",
  "/markets": "parquet-new-york-1963",
  "/markets/:symbol": "telescripteur",
  "/markets/places": "carte-du-monde-1689",
  "/markets/places/:mic": "carte-du-monde-1689",
  "/trade": "parquet-toronto-1937",
  "/portfolios": "monnaies-romaines",
  "/portfolios/:portfolioId": "monnaies-romaines",
  "/transactions": "registre",
  "/notifications": "telescripteur",
  "/profile": "chambre-forte-1967",
  "/dali": "salle-de-lecture",
  "/strategies": "joueurs-d-echecs",
  "/ai-agent": "ordinateur-ibm-704",
  "/my-analyses": "registre",
  "/structuring": "joueurs-d-echecs",
  "/academy": "salle-de-lecture",
  "/academy/lessons/:slug": "salle-de-lecture",
  "/academy/evaluations/:level": "salle-de-lecture",
  "/academy/progress": "salle-de-lecture",
  "/academy/scenarios": "wall-street-1929",
  "/academy/scenarios/runs/:runId": "wall-street-1929",
  "/academy/advanced-strategies": "joueurs-d-echecs",
  "/academy/learners": "salle-de-lecture",
  "/academy/learners/:userId": "salle-de-lecture",
  "/game-room": "parquet-toronto-1937",
  "/game-room/placement": "parquet-toronto-1937",
  "/game-room/runs/:gameRunId": "parquet-toronto-1937",
  "/arena": "joueurs-d-echecs",
  "/arena/competitions/:competitionId": "joueurs-d-echecs",
  "/stress-testing": "chambre-forte-1967",
  "/stress-testing/results/:runId": "chambre-forte-1967",
  "/stress-testing/published": "chambre-forte-1967",
  "/actuarial": "machine-a-calculer",
  "/admin/users": "registre",
  "/admin/role-preview": "registre",
  "/admin/market-data": "telescripteur",
  "/admin/learning-content": "salle-de-lecture",
  "/admin/learning-content/new-lesson": "salle-de-lecture",
  "/admin/learning-content/lessons/:slug": "salle-de-lecture",
  "/admin/ai-data": "ordinateur-ibm-704",
  "/admin/ai-models": "ordinateur-ibm-704",
  "/admin/market-scenarios": "wall-street-1929",
  "/stress-testing/scenarios-and-thresholds": "chambre-forte-1967",
  "/admin/simulation-settings": "telescripteur",
  "/admin/players": "joueurs-d-echecs",
  "/admin/announcements": "telescripteur",
  "/admin/results": "registre",
  "/admin/statistics": "machine-a-calculer",
  "/admin/supervision": "ordinateur-ibm-704",
  "/admin/audit-log": "registre",
};

/** L'adresse d'une image : vignette carrée de 192 px ou largeur de 720 px. */
export function archiveImageUrl(slug: ArchiveSlug, size: 192 | 720): string {
  return `/images/archives/${slug}-${String(size)}.webp`;
}

/** L'image de la page à cette adresse ; null pour une adresse inconnue. */
export function pageImageOf(pathname: string): ArchiveSlug | null {
  const pattern = matchedPattern(pathname, Object.keys(PAGE_IMAGES));
  return pattern === null ? null : (PAGE_IMAGES[pattern] ?? null);
}
