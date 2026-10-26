import { Clock, FlaskConical, History, Sparkles } from "lucide-react";

export type DataKind = "simulated" | "synthetic" | "replay" | "real-delayed";

const LABELS: Record<DataKind, { label: string; title: string; Icon: typeof Clock }> = {
  simulated: {
    label: "Simulé",
    title: "Données produites par un modèle mathématique, pas par un marché réel.",
    Icon: FlaskConical,
  },
  synthetic: {
    label: "Synthétique",
    title: "Données fabriquées pour l'apprentissage, calibrées sur des données réelles.",
    Icon: Sparkles,
  },
  replay: {
    label: "Rejeu",
    title: "Données historiques réelles rejouées en accéléré.",
    Icon: History,
  },
  "real-delayed": {
    label: "Réel différé",
    title: "Données réelles, avec le délai imposé par le fournisseur gratuit.",
    Icon: Clock,
  },
};

/** Badge de données (règle d'or 6) : toute donnée simulée ou synthétique est signalée. */
export function DataBadge({ kind }: { kind: DataKind }) {
  const { label, title, Icon } = LABELS[kind];
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-field border border-info px-2 py-0.5 text-xs font-medium text-info-text"
    >
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}
