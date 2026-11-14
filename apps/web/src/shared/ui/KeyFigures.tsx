export interface KeyFigure {
  label: string;
  /** La valeur déjà écrite (format fr-FR). */
  value: string;
  /** Le total auquel elle se rapporte (« sur 22 »), s'il y en a un. */
  of: string | null;
}

/**
 * Des chiffres clés en grand, côte à côte, avant le détail (EXT-114, EXT-113) : un libellé, une
 * valeur, et son total. Côte à côte jusque sur un téléphone, où le texte se resserre.
 */
export function KeyFigures({ label, figures }: { label: string; figures: readonly KeyFigure[] }) {
  return (
    <section
      aria-label={label}
      className="grid divide-x divide-border overflow-hidden rounded-card border border-border bg-surface-1"
      // Autant de colonnes que de chiffres (deux sans badges, trois avec)
      style={{ gridTemplateColumns: `repeat(${String(figures.length)}, minmax(0, 1fr))` }}
    >
      {figures.map((figure) => (
        <dl key={figure.label} className="flex min-w-0 flex-col gap-1 px-3 py-3 sm:px-5 sm:py-4">
          <dt className="text-xs text-text-muted sm:text-sm">{figure.label}</dt>
          <dd className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-numeric text-2xl text-text sm:text-3xl">{figure.value}</span>
            {figure.of !== null && (
              <span className="text-xs text-text-muted sm:text-sm">{figure.of}</span>
            )}
          </dd>
        </dl>
      ))}
    </section>
  );
}
