import {
  Calculator,
  Clock,
  Database,
  BookOpen,
  FileText,
  FlaskConical,
  History,
  Landmark,
  Sparkles,
} from "lucide-react";

import { type GlossaryCode, useGlossaryTerm } from "@/shared/lib/glossary";

export type DataKind =
  | "simulated"
  | "synthetic"
  | "replay"
  | "real-delayed"
  | "historical"
  | "computed"
  | "official"
  | "reported"
  | "editorial";

/** Libellé court, terme du glossaire central qui l'explique (EXT-08), icône. */
const LABELS: Record<DataKind, { label: string; glossaryCode: GlossaryCode; Icon: typeof Clock }> =
  {
    simulated: {
      label: "Simulé",
      glossaryCode: "simulated-price",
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

/**
 * Badge de données (règle d'or 6) : toute donnée simulée ou synthétique est signalée. Au survol,
 * la définition du glossaire central ; la bulle « Mode des données » de l'écran l'explique aussi.
 */
export function DataBadge({ kind }: { kind: DataKind }) {
  const { label, glossaryCode, Icon } = LABELS[kind];
  const { term } = useGlossaryTerm(glossaryCode);
  return (
    <span
      title={term?.definition ?? label}
      className="inline-flex items-center gap-1 rounded-field border border-info px-2 py-0.5 text-xs font-medium text-info-text"
    >
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}
