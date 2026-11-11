import { type ReactNode, useContext, useId } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { QuietCardsContext, useSurfaceClasses } from "@/shared/lib/surface";

import { CardHint } from "./CardHint";
import { InfoBubble } from "./InfoBubble";

interface CardProps {
  title?: string;
  /** Le terme qui explique ce que la carte montre : bulle « C'est quoi ? » après le titre (EXT-73). */
  glossaryCode?: GlossaryCode;
  description?: string;
  /** Actions placées à droite du titre (boutons, filtres). */
  actions?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
  children: ReactNode;
}

/**
 * Carte : surface qui regroupe un contenu ; la profondeur vient de la couleur, pas d'ombres (sauf
 * au tableau de bord, où la carte est en verre : `GlassSurface`).
 * Titre avec césure française : un long mot (« macroéconomiques ») ne déborde pas à 320 px.
 */
export function Card({
  title,
  glossaryCode,
  description,
  actions,
  headingLevel = 2,
  className,
  children,
}: CardProps) {
  const titleId = useId();
  const surface = useSurfaceClasses();
  const isQuiet = useContext(QuietCardsContext);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const isHint = isQuiet && title !== undefined && description !== undefined;
  const heading = title !== undefined && (
    <Heading id={titleId} className="text-lg text-text text-balance [overflow-wrap:anywhere]">
      {title}
      {isHint && <CardHint title={title} text={description} />}
    </Heading>
  );
  return (
    <section
      aria-labelledby={title === undefined ? undefined : titleId}
      className={classNames("rounded-card p-6", surface, className)}
    >
      {(title !== undefined || actions !== undefined) && (
        // Actions sur la ligne du titre ; la description garde toute la largeur dessous (passe de
        // design 3) : un badge ne la resserre plus en colonne étroite. Sur un petit écran, tout
        // s'empile
        <header className="mb-4 grid grid-cols-1 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4">
          {title !== undefined &&
            (glossaryCode === undefined ? (
              heading
            ) : (
              // La bulle à côté du titre, hors du titre : le nom de la section reste le titre seul
              <div className="flex items-center gap-1">
                {heading}
                <InfoBubble code={glossaryCode} label={title} />
              </div>
            ))}
          {actions !== undefined && (
            <div className="order-last flex flex-wrap items-center gap-2 pt-2 sm:order-none sm:col-start-2 sm:row-start-1 sm:justify-end sm:pt-0">
              {actions}
            </div>
          )}
          {description !== undefined && !isHint && (
            <p className="text-sm text-text-muted sm:col-span-2">{description}</p>
          )}
        </header>
      )}
      {children}
    </section>
  );
}
