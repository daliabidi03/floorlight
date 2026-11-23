import type { ReactNode } from "react";

import type { GlossaryCode } from "@/shared/lib/glossary";

import { Card } from "./Card";
import { TakeawayLine } from "./TakeawayLine";

interface ChartCardProps {
  /** La question à laquelle le graphique répond, ou ce qu'il montre. */
  title: string;
  /** Le terme que le graphique montre : bulle « C'est quoi ? » après le titre. */
  glossaryCode?: GlossaryCode;
  /** Unité, période et source (docs/02 §6, règle 4). */
  subtitle: string;
  /** La phrase « À retenir », calculée à partir des données. */
  takeaway?: ReactNode;
  /** Les mêmes données en tableau : sans survol, sans couleur, lisible par un lecteur d'écran. */
  dataTable: ReactNode;
  /** Le tableau est la lecture principale : ses données restent dépliées, repliables. */
  isDataOpen?: boolean;
  /** À droite du titre : l'origine des données (badge). */
  actions?: ReactNode;
  children: ReactNode;
  /** Un graphique de données nommées (instruments d'une partie) : voir `Card` (ADR-065 D4). */
  isContent?: boolean;
  /** Un panneau d'espace de travail (`Card isPanel`, ADR-104 D6). */
  isPanel?: boolean;
  /** Une seule bulle ⓘ pour le terme et le sous-titre (voir `Card`). */
  hasSingleBubble?: boolean;
}

/**
 * Carte d'un graphique (docs/02 §6) : titre, unité et période, le graphique, la ligne « À retenir »
 * et ses données en tableau, dépliées à la demande.
 */
export function ChartCard({
  title,
  glossaryCode,
  subtitle,
  takeaway,
  dataTable,
  isDataOpen = false,
  actions,
  isContent = false,
  isPanel = false,
  hasSingleBubble = false,
  children,
}: ChartCardProps) {
  return (
    <Card
      isContent={isContent}
      isPanel={isPanel}
      hasSingleBubble={hasSingleBubble}
      title={title}
      glossaryCode={glossaryCode}
      description={subtitle}
      headingLevel={3}
      actions={actions}
    >
      <div className="flex flex-col gap-3">
        {children}
        {takeaway !== undefined && <TakeawayLine>{takeaway}</TakeawayLine>}
        <details className="text-sm" open={isDataOpen}>
          <summary className="cursor-pointer text-text-muted hover:text-text">
            Voir les données
          </summary>
          <div className="mt-3">{dataTable}</div>
        </details>
      </div>
    </Card>
  );
}
