import { keyFigures, verdictOf, type Verdict } from "@/features/stress-testing/utils/verdict";
import type {
  IndicatorGuideResponse,
  StressRunResponse,
  Zone,
} from "@/shared/lib/api/generated/risk-lab";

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
  return {
    light,
    banks,
    fragileCount: banks.filter((bank) => bank.verdict === "FRAGILE").length,
    solvencyThreshold,
    belowSolvency:
      solvencyThreshold === null
        ? []
        : banks
            .filter((bank) => bank.worstSolvency !== null && bank.worstSolvency < solvencyThreshold)
            .sort((first, second) => (first.worstSolvency ?? 0) - (second.worstSolvency ?? 0)),
  };
}
