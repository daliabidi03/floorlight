import { BrandMark } from "@/app/layout/BrandMark";
import { Logotype } from "@/app/layout/Logotype";

const MARK_SIZES = [20, 28, 48, 96];

/** Le logo (ADR-033 D6) : le symbole à ses tailles d'usage, puis le nom complet. */
export function BrandGallery() {
  return (
    <div className="flex flex-wrap items-end gap-8">
      {MARK_SIZES.map((size) => (
        <figure key={size} className="flex flex-col items-center gap-2">
          <BrandMark size={size} />
          <figcaption className="font-numeric text-xs text-text-muted">{size} px</figcaption>
        </figure>
      ))}
      <figure className="flex flex-col gap-2">
        <span className="flex items-center gap-3">
          <BrandMark size={36} />
          <Logotype height={26} />
        </span>
        <figcaption className="text-xs text-text-muted">
          Symbole et nom : la dalle et le point du i sont la lumière.
        </figcaption>
      </figure>
    </div>
  );
}
