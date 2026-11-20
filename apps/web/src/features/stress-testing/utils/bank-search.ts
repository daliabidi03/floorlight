import type { BankSummaryResponse } from "@/shared/lib/api/generated/risk-lab";

/** Les filtres du panneau de recherche des banques (EXT-182) ; « ALL » : pas de filtre. */
export interface BankFilters {
  query: string;
  zone: string;
  type: string;
  authority: string;
  size: string;
}

export const NO_FILTERS: BankFilters = {
  query: "",
  zone: "ALL",
  type: "ALL",
  authority: "ALL",
  size: "ALL",
};

/** La zone « Europe » regroupe les pays du stress test de l'EBA. */
export const EUROPE = "EUROPE";
const TUNISIA = "TN";

export type SizeTier = "LARGE" | "MEDIUM" | "SMALL";

export const SIZE_LABELS: Record<SizeTier, string> = {
  LARGE: "Grande",
  MEDIUM: "Moyenne",
  SMALL: "Petite",
};

export const AUTHORITY_LABELS: Record<string, string> = {
  CMF: "CMF",
  BCT: "BCT",
  EBA: "EBA",
};

/** Le plus d'éléments gardés dans « dernières banques utilisées ». */
const MAX_RECENT = 8;
const RECENT_KEY = "floorlight.stress.recent-banks";
const TIERS = 3;

/**
 * La taille d'une banque face aux autres banques de sa devise (un tiers chacune) : comparer un
 * bilan en dinars à un bilan en euros demanderait un taux de change que la page n'a pas.
 */
export function sizeTiers(banks: readonly BankSummaryResponse[]): Map<string, SizeTier> {
  const tiers = new Map<string, SizeTier>();
  const currencies = new Set(banks.map((bank) => bank.currency ?? "TND"));
  for (const currency of currencies) {
    const sorted = banks
      .filter((bank) => (bank.currency ?? "TND") === currency)
      .sort((first, second) => second.totalAssets - first.totalAssets);
    sorted.forEach((bank, index) => {
      const share = index / sorted.length;
      tiers.set(bank.code, share < 1 / TIERS ? "LARGE" : share < 2 / TIERS ? "MEDIUM" : "SMALL");
    });
  }
  return tiers;
}

function normalized(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function isInZone(bank: BankSummaryResponse, zone: string): boolean {
  const country = bank.country ?? TUNISIA;
  if (zone === "ALL") {
    return true;
  }
  if (zone === EUROPE) {
    return bank.authority === "EBA";
  }
  return country === zone;
}

/** Les banques qui répondent à la recherche et à chaque filtre. */
export function filterBanks(
  banks: readonly BankSummaryResponse[],
  filters: BankFilters,
  tiers: Map<string, SizeTier>,
): BankSummaryResponse[] {
  const words = normalized(filters.query.trim()).split(/\s+/).filter(Boolean);
  return banks.filter((bank) => {
    const name = normalized(`${bank.name} ${bank.code}`);
    return (
      words.every((word) => name.includes(word)) &&
      isInZone(bank, filters.zone) &&
      (filters.type === "ALL" || bank.bankType === filters.type) &&
      (filters.authority === "ALL" || bank.authority === filters.authority) &&
      (filters.size === "ALL" || tiers.get(bank.code) === filters.size)
    );
  });
}

/** Les dernières banques utilisées d'abord, puis la Tunisie, puis les plus grandes. */
export function orderBanks(
  banks: readonly BankSummaryResponse[],
  recent: readonly string[],
): BankSummaryResponse[] {
  const rank = (bank: BankSummaryResponse) => {
    const index = recent.indexOf(bank.code);
    return index === -1 ? recent.length : index;
  };
  return [...banks].sort(
    (first, second) =>
      rank(first) - rank(second) ||
      Number(first.authority === "EBA") - Number(second.authority === "EBA") ||
      second.totalAssets - first.totalAssets,
  );
}

/** Ce que demande le rôle (ADR-097 D2) ; chaque code n'est gardé que si la banque est proposée. */
const ROLE_DEFAULTS: { role: string; codes: string[] }[] = [
  // Le profil conventionnel et le non conventionnel du sujet, chacun par une vraie banque cotée
  { role: "ANALYST", codes: ["TN-BIAT", "TN-WIFAK"] },
  // La vue du superviseur : les deux groupes publiés par la BCT
  { role: "ADMIN", codes: ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"] },
];

/**
 * Les banques cochées à l'ouverture : celles du rôle, si elles sont proposées ; sinon la première
 * conventionnelle et la première islamique de la liste (jamais une banque fictive).
 */
export function defaultBanks(
  roles: readonly string[],
  banks: readonly BankSummaryResponse[],
): string[] {
  const offered = new Set(banks.map((bank) => bank.code));
  for (const { role, codes } of ROLE_DEFAULTS) {
    const kept = codes.filter((code) => offered.has(code));
    if (roles.includes(role) && kept.length > 0) {
      return kept;
    }
  }
  const real = banks.filter((bank) => bank.origin !== "SYNTHETIC");
  return ["CONVENTIONAL", "ISLAMIC"].flatMap((type) => {
    const first = real.find((bank) => bank.bankType === type);
    return first === undefined ? [] : [first.code];
  });
}

/** Les codes gardés par ce navigateur ; une liste vide si le stockage est refusé. */
export function readRecentBanks(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    // Navigation privée ou contenu illisible : aucune banque récente, le panneau marche sans
    return [];
  }
}

/** Les banques d'un test lancé passent en tête de la liste, sans doublon. */
export function rememberBanks(codes: readonly string[]): void {
  const recent = [...codes, ...readRecentBanks().filter((code) => !codes.includes(code))];
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)));
  } catch {
    // Stockage plein ou refusé : seul l'ordre de la liste s'en passe
    return;
  }
}

/** La ligne de la solvabilité de départ, ou rien si elle manque. */
export function solvencyOf(bank: BankSummaryResponse): number | null {
  return bank.indicators.find((item) => item.code === "SOLVENCY_RATIO")?.value ?? null;
}

/** « BI » pour la BIAT, « WB » pour Wifak Bank : les initiales du nom, sans logo de marque. */
export function bankLetters(name: string): string {
  const words = name
    .replace(/\(.*\)/, "")
    .split(/[\s-]+/)
    .filter((word) => /^\p{L}/u.test(word) && word.length > 2);
  if (words.length >= 2) {
    return `${words[0]?.charAt(0) ?? ""}${words[1]?.charAt(0) ?? ""}`.toUpperCase();
  }
  return name
    .replace(/[^\p{L}]/gu, "")
    .slice(0, 2)
    .toUpperCase();
}
