import {
  keyFigures,
  plainName,
  ratioText,
  verdictOf,
  type Verdict,
} from "@/features/stress-testing/utils/verdict";
import { resultsPath } from "@/features/stress-testing/utils/launch-steps";
import { countOf, formatDate, formatNumber } from "@/shared/i18n/format";
import type {
  IndicatorGuideResponse,
  StressRunResponse,
  StressRunSummaryResponse,
  Zone,
} from "@/shared/lib/api/generated/risk-lab";

import type { StatusReading } from "./role-overview";
import { isInPeriod } from "./dashboard-period";

const SOLVENCY = "SOLVENCY_RATIO";
const ZONE_ORDER: Zone[] = ["GREEN", "ORANGE", "RED"];

/** Une banque du dernier stress test : son verdict et sa solvabilité au pire du scénario. */
export interface BankReading {
  bankCode: string;
  bankName: string;
  verdict: Verdict;
  worstSolvency: number | null;
}

/** Le dernier stress test lu pour le tableau de bord de l'analyste (EXT-127). */
export interface StressReading {
  /** Le feu du stress test : la pire zone atteinte par une banque (seuils ST-MDL-04). */
  light: Zone;
  banks: BankReading[];
  fragileCount: number;
  /** Le seuil rouge de solvabilité en vigueur (règle de la BCT), s'il est connu. */
  solvencyThreshold: number | null;
  /** Les banques dont la solvabilité passe sous ce seuil, la plus basse d'abord. */
  belowSolvency: BankReading[];
  /** Ce que veut dire la zone, en une phrase : sans elle, « zone rouge » se lit « banque fragile ». */
  note: string | null;
}

/** La zone est la pire de tous les indicateurs ; le verdict ne regarde que les indicateurs clés. */
function zoneNote(run: StressRunResponse, light: Zone, fragileCount: number): string | null {
  if (fragileCount > 0) {
    return countOf(fragileCount, "banque fragile", "banques fragiles");
  }
  if (light !== "RED") {
    return null;
  }
  const red = run.banks.flatMap((bank) =>
    bank.indicators.filter((path) => path.zones.includes("RED")).map(plainName),
  );
  return red.length === 0
    ? null
    : `À surveiller : ${[...new Set(red)].join(", ")}. Les banques tiennent.`;
}

export function stressReadingOf(
  run: StressRunResponse,
  guide: IndicatorGuideResponse[],
): StressReading {
  const solvencyThreshold = guide.find((item) => item.code === SOLVENCY)?.red ?? null;
  const banks = run.banks.map((bank): BankReading => {
    const figures = keyFigures(bank, guide);
    return {
      bankCode: bank.bankCode,
      bankName: bank.bankName,
      verdict: verdictOf(bank, figures),
      worstSolvency: figures.find((figure) => figure.code === SOLVENCY)?.worst ?? null,
    };
  });
  const light = run.banks.reduce<Zone>(
    (worst, bank) =>
      ZONE_ORDER.indexOf(bank.worstZone) > ZONE_ORDER.indexOf(worst) ? bank.worstZone : worst,
    "GREEN",
  );
  const fragileCount = banks.filter((bank) => bank.verdict === "FRAGILE").length;
  return {
    light,
    banks,
    fragileCount,
    note: zoneNote(run, light, fragileCount),
    solvencyThreshold,
    belowSolvency:
      solvencyThreshold === null
        ? []
        : banks
            .filter((bank) => bank.worstSolvency !== null && bank.worstSolvency < solvencyThreshold)
            .sort((first, second) => (first.worstSolvency ?? 0) - (second.worstSolvency ?? 0)),
  };
}

const LIGHTS: Record<Zone, { value: string; tone: StatusReading["tone"] }> = {
  GREEN: { value: "Zone verte", tone: "good" },
  ORANGE: { value: "Zone orange", tone: "warning" },
  RED: { value: "Zone rouge", tone: "bad" },
};
const NOT_KNOWN = "—";
const STRESS_TESTING = { label: "Ouvrir le stress testing", to: "/stress-testing" };

/** La bande de l'analyste : dernier résultat, banques sous le seuil, seuil en vigueur, activité. */
export function analystReadings(
  runs: StressRunSummaryResponse[] | null,
  stress: { run: StressRunResponse; reading: StressReading } | null | undefined,
  now: Date,
): StatusReading[] {
  const reading = stress?.reading ?? null;
  const pending = stress === undefined ? null : NOT_KNOWN;
  const recent = runs?.filter((run) => isInPeriod(run.computedAt, "1M", now)).length ?? 0;
  const result =
    stress == null
      ? STRESS_TESTING
      : { label: "Rouvrir ce résultat", to: resultsPath(stress.run.id) };
  return [
    {
      key: "latest",
      label: "Dernier résultat",
      value: reading === null ? pending : LIGHTS[reading.light].value,
      detail:
        stress == null
          ? "Aucun stress test lancé."
          : [`${stress.run.scenarioName}, le ${formatDate(stress.run.computedAt)}`, reading?.note]
              .filter(Boolean)
              .join(" · "),
      tone: reading === null ? "neutral" : LIGHTS[reading.light].tone,
      action: result,
    },
    {
      key: "below",
      label: "Banques sous le seuil",
      value:
        reading === null
          ? pending
          : `${formatNumber(reading.belowSolvency.length, 0)}/${formatNumber(reading.banks.length, 0)}`,
      detail: reading?.belowSolvency.map((bank) => bank.bankName).join(", ") ?? "",
      tone: reading !== null && reading.belowSolvency.length > 0 ? "bad" : "neutral",
      action: result,
    },
    {
      key: "threshold",
      label: "Seuil de solvabilité",
      value: reading?.solvencyThreshold == null ? pending : ratioText(reading.solvencyThreshold),
      detail: "Minimum de la BCT, zone rouge en dessous",
      tone: "neutral",
      action: { label: "Voir les seuils", to: "/stress-testing/scenarios-and-thresholds" },
    },
    {
      key: "recent",
      label: "Analyses du mois",
      value: runs === null ? null : formatNumber(recent, 0),
      detail: runs === null ? "" : `${countOf(runs.length, "stress test", "stress tests")} en tout`,
      tone: "neutral",
      action: { label: "Ouvrir Mes analyses", to: "/my-analyses?type=STRESS_TEST&periode=30" },
    },
  ];
}
