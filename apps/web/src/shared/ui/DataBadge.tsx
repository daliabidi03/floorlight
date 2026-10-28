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
  historical: {
    label: "Historique réel",
    title: "Cours réels du passé ; la source et la date de récupération sont citées.",
    Icon: Database,
  },
  computed: {
    label: "Calculé",
    title: "Prix calculé par un modèle à partir de données réelles (courbe des taux du jour).",
    Icon: Calculator,
  },
  official: {
    label: "Statistique officielle",
    title:
      "Chiffre publié par une banque centrale ou un organisme international ; la source et la date de récupération sont citées.",
    Icon: Landmark,
  },
  reported: {
    label: "Comptes publiés",
    title:
      "Chiffres des rapports annuels déposés par la société auprès de son régulateur ; le rapport est cité.",
    Icon: FileText,
  },
  editorial: {
    label: "Contenu pédagogique",
    title: "Rédigé pour l'apprentissage ; chaque point renvoie à sa publication de référence.",
    Icon: BookOpen,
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
