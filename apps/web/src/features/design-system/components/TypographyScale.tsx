const SCALE = [
  { className: "text-3xl", size: "44 px", usage: "titre de la page d'accueil" },
  { className: "text-2xl", size: "32 px", usage: "titre de page" },
  { className: "text-xl", size: "24 px", usage: "titre de section, valeur d'un indicateur" },
  { className: "text-lg", size: "20 px", usage: "titre de carte" },
  { className: "text-base", size: "16 px", usage: "texte courant" },
  {
    className: "text-sm",
    size: "14 px",
    usage: "texte secondaire, tableaux (minimum pour une donnée)",
  },
  { className: "text-xs", size: "12 px", usage: "étiquettes et mentions, jamais une donnée" },
] as const;

/** Polices et échelle typographique (docs/02 §3). */
export function TypographyScale() {
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid gap-4 md:grid-cols-3">
        <div className="rounded-card border border-border bg-surface-1 p-4">
          <dt className="text-xs text-text-muted">Titres</dt>
          <dd className="mt-1 font-display text-xl font-bold">Atkinson Hyperlegible</dd>
        </div>
        <div className="rounded-card border border-border bg-surface-1 p-4">
          <dt className="text-xs text-text-muted">Interface</dt>
          <dd className="mt-1 font-sans text-xl">Atkinson Hyperlegible Next</dd>
        </div>
        <div className="rounded-card border border-border bg-surface-1 p-4">
          <dt className="text-xs text-text-muted">Chiffres, prix, code</dt>
          <dd className="mt-1 font-numeric text-xl">Atkinson Hyperlegible Mono 1 234,56</dd>
        </div>
      </dl>
      <ul className="flex flex-col gap-3">
        {SCALE.map(({ className, size, usage }) => (
          <li
            key={className}
            className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-border pb-3"
          >
            <span className="w-16 font-numeric text-xs text-text-muted">{size}</span>
            <span className={`${className} font-display`}>Salle de marché</span>
            <span className="text-sm text-text-muted">{usage}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
