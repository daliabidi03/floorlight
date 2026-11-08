import type { AgentAlgorithm } from "@/shared/lib/api/generated/ai-service";

/** Une méthode d'apprentissage de l'agent, expliquée en langage simple (EXT-36). */
export interface AgentMethod {
  label: string;
  learns: string;
  strengths: string;
  limits: string;
  whenToChoose: string;
}

export const AGENT_METHODS: Record<AgentAlgorithm, AgentMethod> = {
  PPO: {
    label: "PPO : apprend une façon de décider",
    learns:
      "Une façon de décider : pour chaque situation, la probabilité d'acheter, de vendre ou d'attendre. Il la corrige par petits pas après chaque série d'essais.",
    strengths:
      "Apprentissage stable : chaque correction est bornée, ce qui supporte bien des prix agités.",
    limits:
      "Il lui faut beaucoup d'essais, car il n'apprend que de ses expériences récentes ; ses décisions sont des probabilités, moins directes à lire.",
    whenToChoose: "Par défaut, pour une première expérience ou un instrument agité.",
  },
  DQN: {
    label: "DQN : apprend la valeur de chaque action",
    learns:
      "La valeur de chaque action dans chaque situation : ce qu'acheter, vendre ou attendre devrait rapporter ensuite. Il choisit la plus haute.",
    strengths:
      "Ses choix se comparent en valeurs ; il réutilise ses expériences passées, gardées en mémoire, et apprend donc avec moins de données.",
    limits:
      "Il peut surestimer la valeur d'une action et devenir instable ; il ne sait choisir qu'entre quelques actions fixées.",
    whenToChoose:
      "Pour comparer ce que chaque action devrait rapporter, sur un instrument au comportement régulier.",
  },
};
