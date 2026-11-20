import type {
  BankResultResponse,
  ContributionResponse,
  ScenarioResponse,
  Severity,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";

/** Les cinq étapes du terminal (EXT-213), dans l'ordre de la barre. */
export const TERMINAL_STEPS = [
  "Configuration",
  "Scénario",
  "Simulation",
  "Résultats",
  "Analyse IA",
] as const;

export type TerminalStepStatus = "done" | "active" | "upcoming";

/** Ce que la barre d'étapes lit de l'écran : les choix faits, le calcul en cours, ce qui est prêt. */
export interface TerminalState {
  hasBanks: boolean;
  hasScenario: boolean;
  isRunning: boolean;
  hasResult: boolean;
  hasExplanations: boolean;
}

/**
 * L'état de chaque étape (EXT-213) : celles dont la condition est remplie sont faites, la première
 * qui manque est l'étape active, les suivantes sont à venir. Un calcul en cours rend la simulation
 * active : le résultat affiché est alors celui d'avant, pas celui qu'on attend.
 */
export function terminalSteps(state: TerminalState): TerminalStepStatus[] {
  if (state.isRunning) {
    // Un test ne part qu'avec une banque et un scénario : les deux premières étapes sont faites
    return ["done", "done", "active", "upcoming", "upcoming"];
  }
  const conditions = [
    state.hasBanks,
    state.hasScenario,
    state.hasResult,
    state.hasResult,
    state.hasExplanations,
  ];
  const firstMissing = conditions.indexOf(false);
  return conditions.map((_, index) =>
    firstMissing === -1 || index < firstMissing
      ? "done"
      : index === firstMissing
        ? "active"
        : "upcoming",
  );
}

/** Les quatre canaux de pertes du moteur (F-ST-18), avec leurs noms du risk-lab. */
const CHANNEL_LABELS: Record<string, string> = {
  CREDIT: "Crédit",
  MARKET: "Marché",
  MARGIN: "Marge",
  REVENUE: "Autres revenus",
};

export interface LossSlice {
  code: string;
  label: string;
  /** Millions de la devise de la banque ; négatif pour un canal qui rapporte. */
  amount: number;
  /** Part des pertes (0 à 1) ; 0 pour un canal en gain. */
  share: number;
}

export interface LossBreakdown {
  /** Les canaux en perte, du plus lourd au plus léger : leurs parts font 100 %. */
  slices: LossSlice[];
  /** Somme des canaux en perte : le total au centre du donut. */
  gross: number;
  /** Les canaux qui rapportent (une marge qui s'élargit) : ils réduisent la perte nette. */
  offsets: LossSlice[];
  /** Baisse des fonds propres sur la période : pertes moins gains. */
  net: number;
}

/**
 * Où partent les pertes d'une banque (EXT-220) : les quatre canaux de F-ST-18, lus dans le résultat
 * du test. Crédit, marché et autres revenus sont les sommes du moteur ; la marge est ce qui reste
 * de la baisse des fonds propres, comme dans le moteur (`stress_attribution._channel_amounts`). Les
 * parts se calculent sur les seuls canaux en perte, comme le moteur : elles font 100 %, et pertes
 * moins gains redonnent la baisse des fonds propres.
 */
export function lossBreakdown(
  bank: Pick<
    BankResultResponse,
    "creditLosses" | "marketLosses" | "revenueLosses" | "equityImpact"
  >,
): LossBreakdown {
  const net = -bank.equityImpact;
  const amounts: [string, number][] = [
    ["CREDIT", bank.creditLosses],
    ["MARKET", bank.marketLosses],
    ["MARGIN", net - bank.creditLosses - bank.marketLosses - bank.revenueLosses],
    ["REVENUE", bank.revenueLosses],
  ];
  const gross = amounts.reduce((sum, [, amount]) => sum + Math.max(0, amount), 0);
  const all = amounts
    .map(([code, amount]) => ({
      code,
      label: CHANNEL_LABELS[code] ?? code,
      amount,
      share: gross > 0 ? Math.max(0, amount) / gross : 0,
    }))
    .sort((first, second) => second.amount - first.amount);
  return {
    slices: all.filter((slice) => slice.amount > 0),
    gross,
    offsets: all.filter((slice) => slice.amount < 0),
    net,
  };
}

export interface KeyDriver {
  code: string;
  label: string;
  /** Points de solvabilité ; négatif : le choc la fait baisser. */
  points: number;
  /** Part de la baisse (0 à 100), donnée par le moteur ; rien pour un choc qui l'aide. */
  shareOfFall: number | null;
}

/**
 * Les questions clés (EXT-222) : les trois chocs qui font le plus baisser la solvabilité, d'après
 * les valeurs de Shapley exactes du moteur, et ce que pèsent tous les autres ensemble. Les trois et
 * le reste redonnent la variation expliquée (propriété d'efficacité de Shapley).
 */
export function keyDrivers(
  contributions: readonly ContributionResponse[],
  count = 3,
): { drivers: KeyDriver[]; rest: number } {
  const sorted = [...contributions].sort((first, second) => first.points - second.points);
  const drivers = sorted.slice(0, count).map((item) => ({
    code: item.code,
    label: item.label,
    points: item.points,
    shareOfFall: item.shareOfFall ?? null,
  }));
  const rest = sorted.slice(count).reduce((sum, item) => sum + item.points, 0);
  return { drivers, rest };
}

/**
 * Un groupe publié par la BCT (« Banques conventionnelles tunisiennes (19) ») n'est pas une
 * banque : son code finit par « -SECTOR » ou son nom porte le nombre de banques (EXT-221).
 */
export function isBankGroup(bank: { bankCode: string; bankName: string }): boolean {
  return bank.bankCode.endsWith("-SECTOR") || /\(\d+\)$/.test(bank.bankName);
}

export type BankTypeFilter = "CONVENTIONAL" | "ISLAMIC" | "ALL";

export interface ComparisonBar {
  code: string;
  /** Le nom court de l'axe ; un groupe dit qu'il en est un. */
  label: string;
  /** Le nom entier, pour l'infobulle et le tableau. */
  name: string;
  isGroup: boolean;
  isFictional: boolean;
  /** Solvabilité au départ, puis au plus bas du scénario, en %. */
  initial: number;
  stressed: number;
}

/** « Banques conventionnelles tunisiennes (19) » → « Groupe conv. (19) ». */
function groupLabel(name: string, bankType: string): string {
  const count = /\((\d+)\)$/.exec(name)?.[1];
  const kind = bankType === "ISLAMIC" ? "isl." : "conv.";
  return count === undefined ? `Groupe ${kind}` : `Groupe ${kind} (${count})`;
}

/**
 * La comparaison des banques (EXT-221) : pour chaque banque du test, sa solvabilité au départ et au
 * plus bas du scénario (le même chiffre que le verdict). Un groupe est nommé « Groupe » ; une
 * banque fictive le reste.
 */
export function comparisonBars(run: StressRunResponse, filter: BankTypeFilter): ComparisonBar[] {
  return run.banks
    .filter((bank) => filter === "ALL" || bank.bankType === filter)
    .flatMap((bank) => {
      const solvency = bank.indicators.find((item) => item.code === "SOLVENCY_RATIO");
      if (solvency === undefined) {
        return [];
      }
      const isGroup = isBankGroup(bank);
      return [
        {
          code: bank.bankCode,
          label: isGroup ? groupLabel(bank.bankName, bank.bankType) : bank.bankName,
          name: bank.bankName,
          isGroup,
          isFictional: bank.profileNote !== null,
          initial: solvency.start,
          stressed: Math.min(solvency.start, ...solvency.values),
        },
      ];
    });
}

/** Les types présents dans le test, pour n'offrir que des onglets qui ont des banques. */
export function presentTypes(run: StressRunResponse): BankTypeFilter[] {
  const types = new Set(run.banks.map((bank) => bank.bankType));
  return (["CONVENTIONAL", "ISLAMIC"] as const).filter((type) => types.has(type));
}

/**
 * La marge au seuil (EXT-218) : la solvabilité au plus bas moins le minimum, en points ;
 * négative quand le minimum est franchi. Rien sans seuil.
 */
export function marginToThreshold(worst: number, threshold: number | null): number | null {
  return threshold === null ? null : worst - threshold;
}

/** La dernière valeur et la plus mauvaise d'un indicateur de la banque (sous-cases du verdict). */
export function finalAndWorst(
  bank: BankResultResponse,
  code: string,
): { final: number; worst: number } | null {
  const path = bank.indicators.find((item) => item.code === code);
  if (path === undefined) {
    return null;
  }
  const all = [path.start, ...path.values];
  return { final: all.at(-1) ?? path.start, worst: Math.min(...all) };
}

const SEVERITIES = ["LOW", "MODERATE", "SEVERE"] as const;
type LaunchSeverity = (typeof SEVERITIES)[number];
/** Le code d'un scénario combiné : les codes joints par « + » (risk-lab, scenario_service). */
const COMBINED_SEPARATOR = "+";

/**
 * « Relancer avec ces paramètres » (EXT-223) : le terminal, avec les banques, les scénarios et la
 * sévérité de ce test dans l'adresse.
 */
export function relaunchPath(
  run: Pick<StressRunResponse, "banks" | "scenarioCode" | "severity">,
): string {
  const params = new URLSearchParams({
    banques: run.banks.map((bank) => bank.bankCode).join(","),
    scenarios: run.scenarioCode.split(COMBINED_SEPARATOR).join(","),
    severite: run.severity,
  });
  return `/stress-testing?${params.toString()}`;
}

/** Les choix de départ lus dans l'adresse d'une relance ; rien de ce qui manque ou est inconnu. */
export function relaunchStart(params: URLSearchParams): {
  banks: string[] | null;
  scenarios: string[] | null;
  severity: LaunchSeverity | null;
} {
  const list = (name: string) => {
    const value = params.get(name);
    return value === null || value === "" ? null : value.split(",");
  };
  const severity = params.get("severite");
  return {
    banks: list("banques"),
    scenarios: list("scenarios"),
    severity: SEVERITIES.find((item) => item === severity) ?? null,
  };
}

/** « ×1 », « ×0,5 » : le facteur d'un niveau, tel que le moteur le donne. */
export function factorText(factor: number): string {
  return `×${String(factor).replace(".", ",")}`;
}

/** Le facteur du niveau choisi, lu dans le premier scénario choisi ; rien s'il ne le donne pas. */
export function levelFactor(scenarios: ScenarioResponse[], severity: Severity): number | null {
  const level = (scenarios[0]?.levels ?? []).find((item) => item.severity === severity);
  return level?.factor ?? null;
}
