import { type ReactNode, useContext, useId, useRef } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { QuietCardsContext, useSurfaceClasses } from "@/shared/lib/surface";

import { CardHeadingLevelContext } from "./card-heading-level";
import { FrenchText } from "./FrenchText";
import { CardHint } from "./CardHint";
import { type CardIconTone, ICON_TONES } from "./icon-tones";
import { InfoBubble } from "./InfoBubble";
import { useRevealBelowFold } from "./motion/use-reveal-below-fold";

interface CardProps {
  title?: string;
  /** Une icône Lucide dans une pastille teintée, avant le titre (grammaire des cases, EXT-212). */
  icon?: ReactNode;
  iconTone?: CardIconTone;
  /** Le terme qui explique ce que la carte montre : bulle « C'est quoi ? » après le titre (EXT-73). */
  glossaryCode?: GlossaryCode;
  description?: string;
  /** Actions placées à droite du titre (boutons, filtres). */
  actions?: ReactNode;
  /**
   * Une seule bulle ⓘ quand la carte a un terme du glossaire et une longue description (EXT-231) :
   * la définition, puis la description dessous ; jamais deux ⓘ côte à côte.
   */
  hasSingleBubble?: boolean;
  headingLevel?: 2 | 3;
  /**
   * Un contenu pédagogique ou une donnée (récit, guide écrit par le serveur) : les limites de
   * phrases et de libellés de la règle n° 1 ne s'y appliquent pas (ADR-065 D4).
   */
  isContent?: boolean;
  /**
   * Un panneau d'espace de travail (ADR-104 D6) : le titre à 16 px dans un bandeau séparé du contenu
   * par un filet, le contenu dessous avec ses propres marges. Il se distingue d'un titre de zone
   * (20 px) : un panneau n'a jamais l'importance d'une section.
   */
  isPanel?: boolean;
  /**
   * Un titre sur une seule ligne, coupé par des points de suspension (EXT-236-R2) : les en-têtes
   * des panneaux voisins restent alignés ; le titre entier reste lu et s'affiche au survol.
   */
  isTitleOnOneLine?: boolean;
  /** Le titre d'un panneau qui présente un objet consulté (une analyse) : 20 px au lieu de 16. */
  hasLargeTitle?: boolean;
  className?: string;
  children: ReactNode;
}

/** Au-delà de ce nombre de mots, la description d'une carte s'ouvre derrière ⓘ (EXT-87). */
const MAX_VISIBLE_DESCRIPTION_WORDS = 12;

function wordCount(text: string): number {
  return text.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;
}

/**
 * Carte : surface qui regroupe un contenu ; la profondeur vient de la couleur, pas d'ombres (sauf
 * au tableau de bord, où la carte est en verre : `GlassSurface`).
 * Titre avec césure française : un long mot (« macroéconomiques ») ne déborde pas à 320 px.
 */
export function Card({
  title,
  icon,
  iconTone = "info",
  glossaryCode,
  description,
  actions,
  hasSingleBubble = false,
  headingLevel,
  isContent = false,
  isPanel = false,
  isTitleOnOneLine = false,
  hasLargeTitle = false,
  className,
  children,
}: CardProps) {
  const titleId = useId();
  const element = useRef<HTMLElement>(null);
  useRevealBelowFold(element);
  const surface = useSurfaceClasses();
  const isQuiet = useContext(QuietCardsContext);
  const zoneLevel = useContext(CardHeadingLevelContext);
  const Heading = (headingLevel ?? zoneLevel) === 2 ? "h2" : "h3";
  // Une description longue passe derrière ⓘ (EXT-87) ; une courte (une date, une source) reste
  // visible. Au tableau de bord, toutes passent derrière ⓘ : le titre y pose déjà la question
  const isHint =
    title !== undefined &&
    description !== undefined &&
    (isQuiet || wordCount(description) > MAX_VISIBLE_DESCRIPTION_WORDS);
  const heading = title !== undefined && (
    <Heading
      id={titleId}
      title={isTitleOnOneLine ? title : undefined}
      className={classNames(
        "text-text",
        isTitleOnOneLine ? "truncate" : "text-balance [overflow-wrap:anywhere]",
        isPanel
          ? hasLargeTitle
            ? "text-lg font-semibold"
            : "text-base font-semibold"
          : // Titre de niveau 3 : 20 px dans la partie publique, 15 px dans l'application (D16)
            Heading === "h3"
            ? "text-h3"
            : "text-lg",
      )}
    >
      {typeof title === "string" ? <FrenchText>{title}</FrenchText> : title}
    </Heading>
  );
  const iconPill = icon !== undefined && (
    <span
      aria-hidden="true"
      className={classNames(
        "flex size-9 shrink-0 items-center justify-center rounded-field",
        ICON_TONES[iconTone],
      )}
    >
      {icon}
    </span>
  );
  // Les bulles à côté du titre, hors du titre : le nom de la section reste le titre seul
  const hasBubbles = glossaryCode !== undefined || isHint || icon !== undefined;
  return (
    <section
      ref={element}
      aria-labelledby={title === undefined ? undefined : titleId}
      data-audit-content={isContent ? "" : undefined}
      className={classNames(
        "rounded-card",
        isPanel ? "min-w-0" : "p-(--card-padding)",
        surface,
        className,
      )}
    >
      {(title !== undefined || actions !== undefined) && (
        // Actions sur la ligne du titre ; la description garde toute la largeur dessous (passe de
        // design 3) : un badge ne la resserre plus en colonne étroite. Sur un petit écran, tout
        // s'empile
        <header
          className={classNames(
            "grid grid-cols-1 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4",
            isPanel
              ? "items-center border-b border-border px-(--panel-padding) py-(--panel-header-padding-y)"
              : "mb-4",
          )}
        >
          {title !== undefined &&
            (hasBubbles ? (
              <div className="flex items-center gap-1">
                {iconPill !== false && <span className="mr-2">{iconPill}</span>}
                {heading}
                {glossaryCode !== undefined && isHint && hasSingleBubble ? (
                  <InfoBubble code={glossaryCode} label={title} context={description} />
                ) : (
                  // Deux bulles de 40 px côte à côte : 16 px entre elles, leurs zones ne se
                  // chevauchent plus (axe target-size, WCAG 2.5.8 ; EXT-241, partie D)
                  <span data-card-bubbles="" className="flex items-center gap-4">
                    {glossaryCode !== undefined && <InfoBubble code={glossaryCode} label={title} />}
                    {isHint && <CardHint title={title} text={description} />}
                  </span>
                )}
              </div>
            ) : (
              heading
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
      {isPanel ? <div className="p-(--panel-padding)">{children}</div> : children}
    </section>
  );
}
