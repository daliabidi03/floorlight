const SPACING_PX = [4, 8, 12, 16, 24, 32, 48, 64] as const;

const RADII = [
  { className: "rounded-field", label: "6 px · champs et boutons" },
  { className: "rounded-card", label: "10 px · cartes" },
  { className: "rounded-dialog", label: "16 px · fenêtres" },
] as const;

/** Espacements (base 4 px) et rayons (docs/02 §3). */
export function ShapeTokens() {
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <h3 className="text-base">Espacements, base 4 px</h3>
        <ul className="mt-3 flex flex-col gap-2">
          {SPACING_PX.map((size) => (
            <li key={size} className="flex items-center gap-3">
              <span className="w-12 font-numeric text-xs text-text-muted">{size} px</span>
              <span
                aria-hidden="true"
                className="h-3 rounded-sm bg-accent"
                style={{ width: `${size}px` }}
              />
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-base">Rayons</h3>
        <ul className="mt-3 flex flex-wrap gap-4">
          {RADII.map(({ className, label }) => (
            <li key={className} className="flex flex-col items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-20 border-2 border-accent bg-surface-2 ${className}`}
              />
              <span className="text-xs text-text-muted">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
