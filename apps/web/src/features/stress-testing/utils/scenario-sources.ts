/**
 * Les trois origines d'un scénario (EXT-162) : le moteur est le même, seuls les chocs changent.
 * `kinds` : les sortes de scénarios du Risk Lab rangées sous chaque origine.
 */
export const SCENARIO_SOURCES = [
  {
    title: "Crise rejouée",
    text: "Les chocs réellement observés pendant une crise passée.",
    kinds: ["HISTORICAL"],
  },
  {
    title: "Scénario publié",
    text: "L'hypothèse d'un superviseur ou de l'administration.",
    kinds: ["PREDEFINED", "SHARED"],
  },
  {
    title: "Scénario personnalisé",
    text: "Vos propres chocs, réglés aux curseurs.",
    kinds: ["CUSTOM", "MONTE_CARLO", "REVERSE"],
  },
] as const;
