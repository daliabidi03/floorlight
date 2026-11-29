import { ExternalLink } from "lucide-react";

/** La nature d'un chiffre (ADR-034, règle d'or 19) : publié, calculé, estimé ou simulé. */
export type SourceKind = "published" | "computed" | "estimated" | "simulated";

const KINDS: Record<SourceKind, { label: string; className: string }> = {
  published: { label: "Publié", className: "border-border text-text-muted" },
  computed: { label: "Calculé", className: "border-border text-text-muted" },
  // Un chiffre estimé se voit : la teinte d'alerte, et le mot en toutes lettres
  estimated: { label: "Estimé", className: "border-warning text-warning-text" },
  simulated: { label: "Simulation", className: "border-info text-info-text" },
};

/**
 * L'origine d'un chiffre en un mot, et sa source en lien quand elle existe (EXT-193) : « Publié ·
 * CMF », « Estimé », « Simulation ». Le lien s'ouvre dans un nouvel onglet et le dit.
 */
export function SourceTag({
  kind,
  source,
  href,
}: {
  kind: SourceKind;
  /** Qui publie (« CMF », « EBA »), écrit à côté du mot. */
  source?: string;
  href?: string;
}) {
  const { label, className } = KINDS[kind];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
      <span
        className={`inline-flex items-center rounded-field border px-2 py-0.5 font-medium ${className}`}
      >
        {label}
      </span>
      {source !== undefined &&
        (href === undefined ? (
          <span className="text-text-muted">{source}</span>
        ) : (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`${source} (nouvel onglet)`}
            className="inline-flex items-center gap-1 text-accent-text underline underline-offset-4"
          >
            {source}
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        ))}
    </span>
  );
}
