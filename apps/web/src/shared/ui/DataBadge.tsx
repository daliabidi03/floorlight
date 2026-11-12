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

import { type GlossaryCode, useGlossaryTerm } from "@/shared/lib/glossary";

import { InfoBubble } from "./InfoBubble";

/**
 * Les étiquettes expliquées partout par une bulle ⓘ utilisable au clavier (EXT-36) : « Simulé »,
 * puis « Fictif » et « Historique réel » (lot 9, ADR-049 D3), qui disent la nature d'un niveau ou
 * d'une crise ; la phrase du glossaire dit ce que chacune veut dire.
 */
const EXPLAINED_KINDS: ReadonlySet<DataKind> = new Set(["simulated", "fictional", "historical"]);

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
const LABELS: Record<DataKind, { label: string; glossaryCode: GlossaryCode; Icon: typeof Clock }> =
  {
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

/**
 * Badge de données (règle d'or 6) : toute donnée simulée ou synthétique est signalée. Au survol,
 * la définition du glossaire central ; la bulle « Mode des données » de l'écran l'explique aussi.
 */
export function DataBadge({
  kind,
  isCompact = false,
  labelClassName,
}: {
  kind: DataKind;
  isCompact?: boolean;
  /** Classes du libellé : « max-[419px]:sr-only » le réserve aux lecteurs d'écran sur un petit écran. */
  labelClassName?: string;
}) {
  const { label, glossaryCode, Icon } = LABELS[kind];
  const { term } = useGlossaryTerm(glossaryCode);
  if (isCompact) {
    // Variante compacte (bandeau des cotations) : l'icône seule, dans un carré de taille fixe ;
    // le libellé reste lu par les lecteurs d'écran et affiché au survol
    return (
      <span
        title={term?.definition === undefined ? label : `${label} : ${term.definition}`}
        className="inline-flex size-5 items-center justify-center rounded-full border border-border text-text-muted"
      >
        <Icon size={12} aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  const badge = (
    <span
      title={term?.definition ?? label}
      className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-text-muted"
    >
      <Icon size={12} aria-hidden="true" />
      <span className={labelClassName}>{label}</span>
    </span>
  );
  if (!EXPLAINED_KINDS.has(kind)) {
    return badge;
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      {badge}
      <InfoBubble code={glossaryCode} label={label} />
    </span>
  );
}
