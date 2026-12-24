import { useGlossaryTerm } from "@/shared/lib/glossary";

import { type DataKind, DATA_KIND_LABELS } from "./data-kinds";
import { InfoBubble } from "./InfoBubble";

export type { DataKind } from "./data-kinds";

/**
 * Les étiquettes expliquées partout par une bulle utilisable au clavier, ouverte par l'étiquette
 * elle-même, sans ⓘ à côté (EXT-36, ADR-115) : « Simulé »,
 * puis « Fictif » et « Historique réel » (lot 9, ADR-049 D3), qui disent la nature d'un niveau ou
 * d'une crise ; la phrase du glossaire dit ce que chacune veut dire.
 */
const EXPLAINED_KINDS: ReadonlySet<DataKind> = new Set(["simulated", "fictional", "historical"]);

/**
 * Badge de données (règle d'or 6) : toute donnée simulée ou synthétique est signalée. Au survol,
 * la définition du glossaire central ; la bulle « Mode des données » de l'écran l'explique aussi.
 */
export function DataBadge({
  kind,
  isCompact = false,
  loadsDefinition = true,
  labelClassName,
}: {
  kind: DataKind;
  isCompact?: boolean;
  /** La définition peut attendre l’approche d’une section située hors du premier écran. */
  loadsDefinition?: boolean;
  /** Classes du libellé : « max-[419px]:sr-only » le réserve aux lecteurs d'écran sur un petit écran. */
  labelClassName?: string;
}) {
  const { label, glossaryCode, Icon } = DATA_KIND_LABELS[kind];
  const { term } = useGlossaryTerm(glossaryCode, loadsDefinition);
  if (isCompact) {
    // Variante compacte (bandeau des cotations) : l'icône seule, dans un carré de taille fixe ;
    // le libellé reste lu par les lecteurs d'écran et affiché au survol
    return (
      <span
        data-data-kind={kind}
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
      data-data-kind={kind}
      title={term?.definition ?? label}
      className="inline-flex items-center gap-1 rounded-field border border-border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-text-muted"
    >
      <Icon size={12} aria-hidden="true" />
      <span className={labelClassName}>{label}</span>
    </span>
  );
  if (!EXPLAINED_KINDS.has(kind)) {
    return badge;
  }
  return (
    <span className="relative inline-flex items-center">
      {badge}
      <InfoBubble code={glossaryCode} label={label} isOverText />
    </span>
  );
}
