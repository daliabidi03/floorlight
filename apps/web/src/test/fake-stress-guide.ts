import type { StressGuideResponse } from "@/shared/lib/api/generated/risk-lab";

const BCT_REPORT = {
  name: "Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire 2024",
  url: "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2024.pdf",
  note: "Les bilans de départ (fin 2024).",
};

/** Un guide du stress testing réduit à l'essentiel, comme le risk-lab le donne. */
export const FAKE_STRESS_GUIDE: StressGuideResponse = {
  baseYear: 2024,
  years: [2025, 2026, 2027],
  purpose: [
    {
      question: "Pourquoi un stress test ?",
      answer: "Pour savoir si une banque garde assez de fonds propres.",
    },
    {
      question: "Qu'est-ce qu'un scénario de stress ?",
      answer: "Une crise écrite à l'avance, année par année.",
    },
  ],
  chain: [
    { title: "Scénario", text: "Les écarts de chaque variable." },
    { title: "Canaux de perte", text: "Impayés, titres, marge." },
    { title: "Fonds propres", text: "Seul l'écart touche le capital." },
    { title: "Indicateurs et zones", text: "Vert, orange, rouge." },
  ],
  indicators: [
    {
      code: "SOLVENCY_RATIO",
      label: "Ratio de solvabilité",
      islamicLabel: "Ratio de solvabilité",
      definition: "Fonds propres nets rapportés aux actifs pondérés par les risques.",
      why: "Le coussin qui absorbe les pertes.",
      orange: 0.12,
      red: 0.1,
      isLowBad: true,
      basis: "REGULATORY",
      basisText: "Rouge : le minimum réglementaire de 10 % (BCT, circulaire 2018-06).",
      source: BCT_REPORT,
      conventionalValue: 0.139,
      islamicValue: 0.134,
      importance: "CRITICAL",
      importanceReason: "À lire d'abord : sous son seuil, la banque enfreint une règle.",
    },
    {
      code: "NPL_RATIO",
      label: "Créances classées",
      islamicLabel: "Financements non performants",
      definition: "Créances classées rapportées aux engagements.",
      why: "Le premier effet d'une crise.",
      orange: 0.15,
      red: 0.2,
      isLowBad: false,
      basis: "READING_MARK",
      basisText: "Repère de lecture du simulateur, pas une règle.",
      source: null,
      conventionalValue: 0.13,
      islamicValue: 0.08,
      importance: "IMPORTANT",
      importanceReason: "Annonce la dégradation et en dit la cause.",
    },
  ],
  terms: [
    {
      code: "PD",
      term: "PD, probabilité de défaut",
      definition: "La probabilité qu'un emprunteur ne rembourse pas dans l'année.",
      why: "Elle monte dans une crise et fait monter les pertes de crédit.",
      importance: "IMPORTANT",
      importanceReason: "Annonce la dégradation et en dit la cause.",
    },
  ],
  variables: [
    {
      variable: "POLICY_RATE",
      label: "Taux d'intérêt",
      unit: "points",
      meaning: "Écart du taux d'intérêt directeur, en points.",
      why: "Le coût de l'argent.",
      channels: ["Marge d'intérêt ou de financement", "Pertes de marché"],
    },
  ],
  scenarios: [
    {
      code: "RATE_SHOCK",
      kind: "PREDEFINED",
      name: "Hausse des taux",
      description: "Les taux montent de 3 points.",
      horizon: 3,
      years: [2025, 2026, 2027],
      shocks: [
        { variable: "POLICY_RATE", label: "Taux d'intérêt", unit: "points", values: [3, 3, 2] },
      ],
      rationale: "Trois points : l'ordre de grandeur des hausses de 2022 et 2023.",
    },
  ],
  data: [{ question: "Stabilité", answer: "Ce qu'une banque garde quand tout va mal." }],
  sources: [
    BCT_REPORT,
    {
      name: "FDIC",
      url: "https://www.fdic.gov",
      note: "Historique.",
      retrievedOn: "2026-10-31",
      licence: "Domaine public",
      taken: "Créances non performantes de 400 banques.",
      computed: "Les sensibilités des créances classées.",
    },
  ],
  banks: [
    {
      code: "ISLAMIC-SECTOR",
      name: "Banques islamiques tunisiennes (3)",
      bankType: "ISLAMIC",
      origin: "REPORTED",
      why: "Les trois banques islamiques que la BCT réunit.",
      members: [
        {
          name: "Banque Zitouna",
          url: "https://www.banquezitouna.com",
          note: "Banque islamique tunisienne.",
        },
      ],
    },
    {
      code: "ISLAMIC-A",
      name: "Banque islamique A",
      bankType: "ISLAMIC",
      origin: "SYNTHETIC",
      why: "Banque fictive, calibrée sur le profil moyen de son type.",
      members: [],
    },
  ],
  models: [{ question: "Pourquoi une régression ?", answer: "Ses signes sont contraints." }],
  sensitivity: { gdpGrowth: -0.009, unemployment: 0.075, policyRate: 0 },
  limits: ["Une projection à bilan statique, pas une prévision."],
  exampleBank: "Banques conventionnelles tunisiennes (19)",
  exampleScenario: "Récession, niveau « Modéré »",
  calculation: [
    {
      title: "La donnée brute",
      formula: "solvabilité = fonds propres / actifs pondérés",
      explanation: "Les bilans de fin 2024 publiés par la BCT donnent le point de départ.",
      example: "10 000 MDT / 69 000 MDT = 14,5 %",
    },
    {
      title: "Le verdict",
      formula: "fragile si la solvabilité au plus bas < 10 % (BCT)",
      explanation: "Le minimum de la circulaire BCT n° 2018-06.",
      example: "au plus bas 12,9 % : la banque résiste",
    },
  ],
  why: [
    {
      question: "Pourquoi 10 % de solvabilité ?",
      answer: "C'est le minimum de la BCT (circulaire n° 2018-06).",
      sources: ["BCT, circulaire n° 2018-06"],
    },
  ],
};
