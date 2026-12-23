import type { ReactNode } from "react";

/**
 * Le titre d'une zone du Command Center (EXT-243, A.1) : un libellé de section en capitales
 * espacées, et ce qui l'accompagne à droite (un lien, une pastille).
 */
export function ZoneHeading({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h2 id={id} className="section-label">
        {title}
      </h2>
      {children}
    </div>
  );
}
