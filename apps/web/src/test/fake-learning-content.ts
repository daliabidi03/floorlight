import type {
  CatalogueResponse,
  LessonDetailResponse,
  LessonEntryResponse,
} from "@/shared/lib/api/generated/core-api";

/** Le catalogue de l'éditeur des contenus (ADM-03), tel que core-api le renvoie (extrait). */
export const CATALOGUE: CatalogueResponse = {
  courses: [
    {
      level: "BEGINNER",
      title: "Débutant",
      summary: "Les bases : un ordre, un prix, un portefeuille.",
    },
    {
      level: "INTERMEDIATE",
      title: "Intermédiaire",
      summary: "Lire un graphique, mesurer un risque.",
    },
    { level: "ADVANCED", title: "Avancé", summary: "Options, couverture, stratégies." },
  ],
  diagramTypes: [
    { type: "BID_ASK_SPREAD", parameterNames: ["bid", "ask", "quantity"], variants: [] },
    { type: "ORDER_TYPES", parameterNames: ["lastPrice", "limitPrice"], variants: ["BUY", "SELL"] },
  ],
  exerciseChecks: [
    { check: "MARKET_BUY_FILLED", parameterNames: [], needsAssetClass: false },
    {
      check: "STOP_LOSS_BETWEEN",
      parameterNames: ["minPercent", "maxPercent"],
      needsAssetClass: false,
    },
  ],
  simulatorScreens: ["/markets", "/trade", "/portfolios"],
  minQuizQuestions: 5,
};

function entry(overrides: Partial<LessonEntryResponse>): LessonEntryResponse {
  return {
    level: "BEGINNER",
    position: 1,
    slug: "la-salle-de-marche",
    title: "La salle de marché",
    status: "PUBLISHED",
    version: 1,
    activeQuestions: 5,
    activeExercises: 1,
    assetClass: null,
    updatedAt: "2026-11-02T09:00:00Z",
    ...overrides,
  };
}

export const LESSON_ENTRIES: LessonEntryResponse[] = [
  entry({}),
  entry({ position: 2, slug: "lire-un-prix", title: "Lire un prix", activeExercises: 0 }),
  entry({
    level: "ADVANCED",
    position: 8,
    slug: "la-fourchette-en-seance",
    title: "La fourchette, en séance",
    status: "DRAFT",
    activeQuestions: 2,
    activeExercises: 0,
  }),
  entry({
    level: "INTERMEDIATE",
    position: 3,
    slug: "une-ancienne-lecon",
    title: "Une ancienne leçon",
    status: "ARCHIVED",
  }),
];

/** Un brouillon de deux questions, dont une remplacée : il ne peut pas encore être publié. */
export const DRAFT_LESSON: LessonDetailResponse = {
  slug: "la-fourchette-en-seance",
  level: "ADVANCED",
  position: 8,
  status: "DRAFT",
  version: 2,
  updatedAt: "2026-11-03T10:00:00Z",
  title: "La fourchette, en séance",
  summary: "Lire la fourchette avant d'envoyer un ordre au marché.",
  durationMinutes: 6,
  assetClass: null,
  skills: ["Lire la fourchette d'achat et de vente"],
  glossaryCodes: ["call-option"],
  sections: [
    {
      heading: "Ce qu'il faut savoir",
      blocks: [
        { kind: "PARAGRAPH", text: "Le prix d'achat est toujours au-dessus.", items: [] },
        { kind: "BULLETS", text: null, items: ["Achat au prix demandé", "Vente au prix offert"] },
      ],
    },
  ],
  diagram: {
    type: "BID_ASK_SPREAD",
    variant: null,
    currency: "TND",
    caption: "La fourchette d'un titre très échangé",
    parameters: { bid: 99.5, ask: 100.5, quantity: 10 },
    series: [],
  },
  simulatorLink: { label: "Ouvrir le ticket", path: "/trade?symbol=KO" },
  questions: [
    {
      position: 1,
      prompt: "Qui paie la fourchette ?",
      choices: ["Celui qui attend", "Celui qui est pressé", "Personne"],
      answerIndex: 1,
      explanation: "L'ordre au marché achète au prix demandé.",
      archivedAt: "2026-11-03T09:30:00Z",
    },
    {
      position: 2,
      prompt: "Qui paie la fourchette, au marché ?",
      choices: ["Celui qui attend", "Celui qui est pressé", "Personne"],
      answerIndex: 1,
      explanation: "L'ordre au marché achète au prix demandé : il paie la fourchette.",
      archivedAt: null,
    },
    {
      position: 3,
      prompt: "Une fourchette large dit…",
      choices: ["Peu d'échanges", "Beaucoup d'échanges", "Rien"],
      answerIndex: 0,
      explanation: "Moins un titre s'échange, plus l'écart entre achat et vente est grand.",
      archivedAt: null,
    },
  ],
  exercises: [],
};
