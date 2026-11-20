import type { ReactNode } from "react";

import { Card } from "@/shared/ui/Card";

/**
 * Le cadre d'un widget : sa carte, ou, dans un onglet du panneau « Activité » (EXT-211), son seul
 * contenu, ses liens alignés à droite ; l'onglet porte alors le titre.
 */
export function WidgetSurface({
  isInPanel,
  title,
  description,
  actions,
  children,
}: {
  isInPanel: boolean;
  title: string;
  description: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  if (!isInPanel) {
    return (
      <Card title={title} description={description} actions={actions}>
        {children}
      </Card>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap justify-end gap-3">{actions}</div>
      {children}
    </div>
  );
}
