import type {
  BankSummaryResponse,
  ScenarioResponse,
  StressRunResponse,
  SupervisoryResultsResponse,
} from "../shared/lib/api/generated/risk-lab";

/** Un stress test complet, comme le risk-lab le rend depuis le 17/11/2026 (EXT-135 à EXT-141). */
const SHOCK = { variable: "GDP_GROWTH", label: "Croissance du PIB", unit: "points" };

export const RECESSION_SCENARIO: ScenarioResponse = {
  code: "RECESSION",
  kind: "PREDEFINED",
  name: "Récession",
  description: "La croissance perd 4 points, puis 2.",
  horizon: 3,
  years: [2025, 2026, 2027],
  shocks: [{ ...SHOCK, values: [-4, -2, 0] }],
  levels: [
    {
      severity: "LOW",
      label: "Faible",
      factor: 0.5,
      supervisoryAnalogue: "Une trajectoire de référence un peu dégradée",
      justification: "La moitié des chocs.",
      shocks: [{ ...SHOCK, values: [-2, -1, 0] }],
    },
    {
      severity: "MODERATE",
      label: "Modéré",
      factor: 1,
      supervisoryAnalogue: "Entre la référence et le scénario adverse de l'EBA",
      justification: "Le scénario tel qu'il est écrit.",
      shocks: [{ ...SHOCK, values: [-4, -2, 0] }],
    },
    {
      severity: "SEVERE",
      label: "Sévère",
      factor: 2,
      supervisoryAnalogue: "Adverse de l'EBA 2025 et sévèrement adverse de la Fed 2026",
      justification: "Le double des chocs, comme l'adverse de l'EBA 2025.",
      shocks: [{ ...SHOCK, values: [-8, -4, 0] }],
    },
  ],
};

export const SECTOR_BANK: BankSummaryResponse = {
  code: "CONVENTIONAL-SECTOR",
  name: "Banques conventionnelles tunisiennes (19)",
  bankType: "CONVENTIONAL",
  origin: "COMPUTED",
  indicators: [{ code: "SOLVENCY_RATIO", label: "Ratio de solvabilité", value: 0.145 }],
} as BankSummaryResponse;

export const FULL_RUN: StressRunResponse = {
  id: "run-full",
  scenarioCode: "RECESSION",
  scenarioName: "Récession",
  scenarioDescription: "La croissance perd 8 points, puis 4.",
  computedAt: "2026-11-17T09:00:00Z",
  horizon: 3,
  baseYear: 2024,
  years: [2025, 2026, 2027],
  severity: "SEVERE",
  isPublished: false,
  testedBanks: [],
  shocks: [{ ...SHOCK, values: [-8, -4, 0] }],
  gdpSensitivity: -0.009,
  unemploymentSensitivity: 0.075,
  rateSensitivity: 0,
  method: "Bilan statique.",
  banks: [
    {
      bankCode: "CONVENTIONAL-SECTOR",
      bankName: "Banques conventionnelles tunisiennes (19)",
      bankType: "CONVENTIONAL",
      origin: "COMPUTED",
      indicators: [
        {
          code: "SOLVENCY_RATIO",
          label: "Ratio de solvabilité",
          start: 0.145,
          values: [0.112, 0.098, 0.101],
          zones: ["ORANGE", "RED", "ORANGE"],
        },
        {
          code: "LIQUIDITY_RATIO",
          label: "Actifs liquides sur dépôts",
          start: 0.126,
          values: [0.12, 0.115, 0.114],
          zones: ["GREEN", "GREEN", "GREEN"],
        },
      ],
      creditLosses: 900,
      marketLosses: 120,
      revenueLosses: 40,
      absorbedByDepositors: 0,
      equityImpact: -1060,
      capitalNeed: 140,
      resilienceScore: 0,
      yearsBeforeBreach: 2,
      breachYear: 2026,
      worstZone: "RED",
      currency: "TND",
    },
  ],
  severityLevels: [
    {
      severity: "LOW",
      label: "Faible",
      factor: 0.5,
      supervisoryAnalogue: "",
      justification: "",
      shocks: [],
      banks: [
        {
          bankCode: "CONVENTIONAL-SECTOR",
          lowestSolvency: 0.128,
          lowestLiquidity: 0.12,
          capitalNeed: 0,
          isFragile: false,
        },
      ],
    },
    {
      severity: "MODERATE",
      label: "Modéré",
      factor: 1,
      supervisoryAnalogue: "",
      justification: "",
      shocks: [],
      banks: [
        {
          bankCode: "CONVENTIONAL-SECTOR",
          lowestSolvency: 0.114,
          lowestLiquidity: 0.118,
          capitalNeed: 0,
          isFragile: false,
        },
      ],
    },
    {
      severity: "SEVERE",
      label: "Sévère",
      factor: 2,
      supervisoryAnalogue: "",
      justification: "",
      shocks: [],
      banks: [
        {
          bankCode: "CONVENTIONAL-SECTOR",
          lowestSolvency: 0.098,
          lowestLiquidity: 0.114,
          capitalNeed: 140,
          isFragile: true,
        },
      ],
    },
  ],
  breakingPoints: [
    {
      bankCode: "CONVENTIONAL-SECTOR",
      threshold: 0.1,
      startingSolvency: 0.145,
      isAlreadyBelow: false,
      multiple: 0.94,
    },
  ],
  tornadoes: [
    {
      bankCode: "CONVENTIONAL-SECTOR",
      bars: [
        {
          variable: "DEFAULT_RATE",
          label: "Défaut des emprunteurs",
          standardShock: 1,
          unit: "points",
          adverseChange: -1.2,
          favourableChange: 0,
        },
        {
          variable: "UNEMPLOYMENT",
          label: "Chômage",
          standardShock: 1,
          unit: "points",
          adverseChange: -0.4,
          favourableChange: 0.3,
        },
      ],
    },
  ],
  credit: [
    {
      bankCode: "CONVENTIONAL-SECTOR",
      throughTheCyclePd: 0.016,
      lossGivenDefault: 0.6,
      correlation: 0.17,
      performingExposure: 80_000,
      baselineExpectedLoss: 768,
      regulatoryQuantileLoss: 5_400,
      years: [
        { year: 1, probabilityOfDefault: 0.031, expectedLoss: 1_488, returnPeriodYears: 39.6 },
        { year: 2, probabilityOfDefault: 0.024, expectedLoss: 1_150, returnPeriodYears: 12 },
        { year: 3, probabilityOfDefault: 0.016, expectedLoss: 768, returnPeriodYears: 3.1 },
      ],
    },
  ],
  liquidity: [
    {
      bankCode: "CONVENTIONAL-SECTOR",
      lcrStart: 2.528,
      loanToDepositStart: 0.963,
      years: [],
      lowestLcr: 2.31,
      highestLoanToDeposit: 0.99,
    },
  ],
  peers: [
    {
      bankCode: "CONVENTIONAL-SECTOR",
      depletion: 4.7,
      positions: [
        {
          authority: "EBA",
          scenario: "Adverse",
          banks: 64,
          medianDepletion: 3.1,
          firstQuartile: 2.2,
          thirdQuartile: 4.0,
          shareLessHit: 0.81,
        },
        {
          authority: "FED",
          scenario: "Sévèrement adverse",
          banks: 32,
          medianDepletion: 1.9,
          firstQuartile: 1.2,
          thirdQuartile: 2.8,
          shareLessHit: 0.94,
        },
      ],
    },
  ],
};

export const SUPERVISORY: SupervisoryResultsResponse = {
  sources: [
    {
      authority: "EBA",
      name: "Autorité bancaire européenne (EBA), stress test européen 2025",
      url: "https://eba.europa.eu/eu-wide-stress-test-2025",
      dataUrl: "https://www.eba.europa.eu/assets/st25/full_database/763451/TRA_OTH.csv",
      licence: "Reproduction autorisée avec mention de la source",
      retrievedOn: "2026-10-31",
      selection: "Les 64 banques de l'exercice, sans exception.",
      measure: "Ratio CET1 fully loaded ; minimum calculé ici.",
    },
    {
      authority: "FED",
      name: "Réserve fédérale, stress test 2026",
      url: "https://www.federalreserve.gov/publications/files/2026-dfast-results-20260624.pdf",
      dataUrl: "https://www.federalreserve.gov/supervisionreg/files/public_results_DFAST_2026.csv",
      licence: "Domaine public, la Réserve fédérale citée",
      retrievedOn: "2026-11-17",
      selection: "Les 32 banques de l'exercice, sans exception.",
      measure: "Ratio CET1 minimum publié.",
    },
  ],
  results: [
    {
      authority: "EBA",
      exercise: "Stress test européen 2025",
      publishedOn: "2025-08-01",
      scenario: "Adverse",
      bankName: "BNP Paribas S.A.",
      country: "FR",
      identifier: "LEI R0MUWSFPU8MPRO8K5P83",
      cet1Start: 0.110093,
      cet1End: 0.088763,
      cet1Min: 0.086602,
      minimumOrigin: "COMPUTED",
      depletion: 2.3491,
    },
    {
      authority: "FED",
      exercise: "Stress test de la Réserve fédérale 2026",
      publishedOn: "2026-06-24",
      scenario: "Sévèrement adverse",
      bankName: "Ally Financial Inc.",
      country: "US",
      identifier: "RSSD 1562859",
      cet1Start: 0.102,
      cet1End: 0.078,
      cet1Min: 0.078,
      minimumOrigin: "PUBLISHED",
      depletion: 2.4,
    },
  ],
};
