import type { StressRunSummaryResponse } from "@/shared/lib/api/generated/risk-lab";

/** Une case de la carte : la zone la plus grave d'une banque dans le dernier test de ce scénario. */
export interface HeatCell {
  zone: string;
  /** Le ratio de solvabilité au plus bas, 0,078 pour 7,8 %. */
  solvencyLowest: number;
  runId: string;
}

export interface BankScenarioHeatmap {
  scenarios: { code: string; name: string }[];
  banks: { code: string; name: string; cells: (HeatCell | null)[] }[];
}

/** Au plus six scénarios et dix banques : la carte reste lisible sur un écran (docs/02 §3). */
const MAX_SCENARIOS = 6;
const MAX_BANKS = 10;

/** « BIAT », ou « Banque conventionnelle C (Banque fictive — démonstration) » (EXT-181). */
function bankName(bank: { name: string; profileNote?: string | null }): string {
  return bank.profileNote == null ? bank.name : `${bank.name} (${bank.profileNote})`;
}

/**
 * La carte banques × scénarios de l'analyste (EXT-204) : ses tests enregistrés, du plus récent au
 * plus ancien ; pour chaque couple, le résultat du test le plus récent qui l'a calculé. Les banques
 * gardent leur vrai nom ; un couple jamais testé reste vide, jamais deviné.
 */
export function bankScenarioHeatmap(
  runs: readonly StressRunSummaryResponse[],
): BankScenarioHeatmap {
  const scenarios: { code: string; name: string }[] = [];
  for (const run of runs) {
    if (!scenarios.some((scenario) => scenario.code === run.scenarioCode)) {
      scenarios.push({ code: run.scenarioCode, name: run.scenarioName });
    }
  }
  const shown = scenarios.slice(0, MAX_SCENARIOS);
  const banks = new Map<string, { code: string; name: string; cells: (HeatCell | null)[] }>();
  shown.forEach((scenario, column) => {
    const latest = runs.find((run) => run.scenarioCode === scenario.code);
    for (const bank of latest?.testedBanks ?? []) {
      const row = banks.get(bank.code) ?? {
        code: bank.code,
        name: bankName(bank),
        cells: shown.map(() => null),
      };
      row.cells[column] = {
        zone: bank.worstZone,
        solvencyLowest: bank.solvencyLowest,
        runId: latest?.id ?? "",
      };
      banks.set(bank.code, row);
    }
  });
  return { scenarios: shown, banks: [...banks.values()].slice(0, MAX_BANKS) };
}
