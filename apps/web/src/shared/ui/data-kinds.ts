import {
  Calculator,
  Clock,
  Database,
  BookOpen,
  Drama,
  FileText,
  FlaskConical,
  History,
  Landmark,
  Lightbulb,
  Presentation,
  Sparkles,
} from "lucide-react";

import type { GlossaryCode } from "@/shared/lib/glossary";

/** La nature d'une donnée (ADR-034, règle d'or 6), dite par un badge ou un texte court. */
export type DataKind =
  | "demo"
  | "example"
  | "fictional"
  | "simulated"
  | "simulated-execution"
  | "synthetic"
  | "replay"
  | "real-delayed"
  | "historical"
  | "computed"
  | "official"
  | "reported"
  | "editorial";

/** Libellé court, terme du glossaire central qui l'explique (EXT-08), icône. */
export const DATA_KIND_LABELS: Record<
  DataKind,
  { label: string; glossaryCode: GlossaryCode; Icon: typeof Clock }
> = {
  demo: {
    label: "Démonstration",
    glossaryCode: "demo-data",
    Icon: Presentation,
  },
  example: {
    label: "Exemple",
    glossaryCode: "example-data",
    Icon: Lightbulb,
  },
  fictional: {
    label: "Fictif",
    glossaryCode: "fictional-world",
    Icon: Drama,
  },
  simulated: {
    label: "Simulé",
    glossaryCode: "simulated-price",
    Icon: FlaskConical,
  },
  // Trader : les prix peuvent être réels, l'exécution et l'argent ne le sont jamais (lot C)
  "simulated-execution": {
    label: "Exécution simulée",
    glossaryCode: "simulated-execution",
    Icon: FlaskConical,
  },
  synthetic: {
    label: "Synthétique",
    glossaryCode: "synthetic-history",
    Icon: Sparkles,
  },
  replay: {
    label: "Rejeu",
    glossaryCode: "historical-replay",
    Icon: History,
  },
  "real-delayed": {
    label: "Réel différé",
    glossaryCode: "real-delayed",
    Icon: Clock,
  },
  historical: {
    label: "Historique réel",
    glossaryCode: "historical-data",
    Icon: Database,
  },
  computed: {
    label: "Calculé",
    glossaryCode: "computed-price",
    Icon: Calculator,
  },
  official: {
    label: "Statistique officielle",
    glossaryCode: "official-statistic",
    Icon: Landmark,
  },
  reported: {
    label: "Comptes publiés",
    glossaryCode: "published-accounts",
    Icon: FileText,
  },
  editorial: {
    label: "Contenu pédagogique",
    glossaryCode: "educational-content",
    Icon: BookOpen,
  },
};

/** Le libellé court d'une nature (« Simulé », « Officiel »…), pour un texte sans bulle (EXT-93). */
export function dataKindLabel(kind: DataKind): string {
  return DATA_KIND_LABELS[kind].label;
}
