import { type ReactNode, useContext } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useElementWidth } from "@/shared/lib/use-element-width";

import { AppPageHeader } from "./AppPageHeader";
import { BackLink } from "./BackLink";
import type { Crumb } from "./Breadcrumb";
import type { CardIconTone } from "./icon-tones";
import { PageDetails } from "./PageDetails";
import { BANNER_MIN_HEADER_WIDTH, PageBanner } from "./PageBanner";
import { FrenchText } from "./FrenchText";
import { PagePurpose } from "./PagePurpose";
import { PageAssistantContext } from "./page-assistant";
import { PageSectionContext } from "./page-section";

interface PageHeaderProps {
  title: ReactNode;
  /** Le lien de retour, toujours en haut à gauche, au-dessus du titre (ADR-049 D2). */
  backLink?: { to: string; label: string };
  /** La nature des données de l'écran (« Simulé », « Fictif »…), toujours juste après le titre. */
  badges?: ReactNode;
  /** Le complément de la page, derrière un ⓘ à côté du titre : jamais sous lui (EXT-87). */
  description?: ReactNode;
  /** Boutons et choix de l'écran, à droite du titre (sous lui sur un petit écran) : 3 au plus. */
  actions?: ReactNode;
  /** Ce qui suit la description (exigences couvertes, badges). */
  children?: ReactNode;
  /**
   * Le titre est le nom d'un objet (une place, un instrument, une leçon) : une donnée, exempte des
   * 2 à 4 mots d'un titre de page ; il tient sur deux lignes au plus (EXT-87).
   */
  isEntityTitle?: boolean;
  /** L'objectif de la page quand il dépend de qui la lit (12 mots au plus) ; sinon celui de l'adresse. */
  purpose?: string;
  /** 1 pour un écran ; 3 pour le montrer en exemple dans une page (/design). */
  headingLevel?: 1 | 3;
  /**
   * Une page de données (le tableau de bord, EXT-134) : ni bandeau ni vignette d'archive, les
   * chiffres montent d'autant.
   */
  isDataFirst?: boolean;
  /**
   * Les actions sous le titre jusqu'à 1 280 px, à côté ensuite (espaces de travail, EXT-231) : à
   * 1 024 px, à côté du titre, elles le resserraient sur deux lignes.
   */
  hasActionsBesideFromXl?: boolean;
  /**
   * Un titre d'espace de travail, à 28 px (`text-page`, ADR-104 D6) au lieu de 30 à 44 px : la
   * hiérarchie vient du poids et de l'espace, et les chiffres montent d'autant.
   */
  isCompactTitle?: boolean;
  /** L'icône de la page, à côté du titre (application seulement, EXT-242). */
  icon?: ReactNode;
  iconTone?: CardIconTone;
  /** Le fil d'Ariane d'un espace de travail : gardé s'il mène à une page parente. */
  trail?: readonly Crumb[];
  /** Une indication sur la ligne d'objectif, dans l'application (EXT-242). */
  note?: ReactNode;
}

/**
 * L'en-tête identique de chaque page, publique ou connectée (EXT-87) : le lien de retour en haut à
 * gauche, un titre de 2 à 4 mots suivi de la nature des données, une seule ligne « à quoi sert
 * cette page » (12 mots au plus, EXT-62), et 3 actions au plus, à droite, alignées sur la dernière
 * ligne (sous le texte sur un petit écran). Aucun paragraphe : le détail va derrière ⓘ ou dans un
 * volet. Les attributs `data-page-*` sont lus par l'audit de la règle n° 1 (e2e/text-audit.ts).
 */
export function PageHeader({
  title,
  backLink,
  badges,
  description,
  actions,
  children,
  isEntityTitle = false,
  purpose,
  headingLevel = 1,
  isDataFirst = false,
  hasActionsBesideFromXl = false,
  isCompactTitle = false,
  icon,
  iconTone,
  trail,
  note,
}: PageHeaderProps) {
  const Heading = headingLevel === 1 ? "h1" : "h3";
  const [element, headerWidth] = useElementWidth<HTMLElement>(0);
  // L'image a sa place à côté du titre seulement si l'en-tête est large (EXT-108) : dans la colonne
  // étroite de Trader, le titre tombait sur deux lignes à côté d'elle (vu le 14/11/2026)
  const hasRoomForBanner = headerWidth >= BANNER_MIN_HEADER_WIDTH;
  const assistant = useContext(PageAssistantContext);
  const section = useContext(PageSectionContext);
  // Dans l'application, un seul en-tête resserré pour toutes les pages (EXT-242, B.3) ; la partie
  // publique et les exemples (/design) gardent celui d'avant, au pixel près
  if (section !== undefined && headingLevel === 1) {
    return (
      <AppPageHeader
        title={title}
        section={section}
        backLink={backLink}
        trail={trail}
        icon={icon}
        {...(iconTone === undefined ? {} : { iconTone })}
        badges={badges}
        description={description}
        actions={actions}
        assistant={assistant}
        isEntityTitle={isEntityTitle}
        purpose={purpose}
        note={note}
        hasImage={!isDataFirst}
      >
        {children}
      </AppPageHeader>
    );
  }
  return (
    <header
      ref={element}
      data-page-header=""
      // Avec un bandeau (application, en-tête de 880 px et plus, EXT-108) : deux colonnes, le titre puis les
      // actions à gauche, l'image à droite ; sans bandeau, la mise en page ne change pas
      className={classNames(
        "group/header page-header flex flex-col gap-4 has-[[data-page-banner]]:grid has-[[data-page-banner]]:grid-cols-[minmax(0,1fr)_auto] has-[[data-page-banner]]:items-start has-[[data-page-banner]]:gap-x-10",
        hasActionsBesideFromXl
          ? "xl:flex-row xl:items-end xl:justify-between"
          : "md:flex-row md:items-end md:justify-between",
      )}
    >
      <div
        className={classNames(
          "min-w-0 group-has-[[data-page-banner]]/header:col-start-1 group-has-[[data-page-banner]]/header:row-start-1",
          hasActionsBesideFromXl ? "xl:flex-1" : "md:flex-1",
        )}
      >
        {backLink !== undefined && (
          <div className="mb-3">
            <BackLink to={backLink.to} label={backLink.label} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* La bulle ⓘ reste sur la rangée du titre, jamais seule sur une ligne ; hors du titre,
              elle ne change pas son nom. Pour le nom d'un objet, sa place est gardée pendant le
              chargement : le titre ne se recoupe pas à son arrivée */}
          <div className="flex min-w-0 items-center gap-1">
            <Heading
              data-entity-title={isEntityTitle ? "" : undefined}
              className={classNames(
                "min-w-0 text-balance",
                isCompactTitle
                  ? "text-xl font-semibold tracking-[-0.01em] sm:text-page"
                  : "text-[clamp(1.9rem,3.6vw,2.75rem)] leading-[1.12] font-normal tracking-[-0.015em]",
              )}
            >
              {typeof title === "string" ? <FrenchText>{title}</FrenchText> : title}
            </Heading>
            {description !== undefined ? (
              <PageDetails topic={typeof title === "string" ? title : "cette page"}>
                {description}
              </PageDetails>
            ) : (
              isEntityTitle && <span aria-hidden="true" className="size-8 shrink-0" />
            )}
          </div>
          {/* Le nom d'un objet arrive avec ses badges : sur un téléphone, leur rangée est réservée
              d'avance, la ligne d'objectif ne bouge pas (ADR-013 D9) */}
          {(badges !== undefined || isEntityTitle) && (
            <div
              className={classNames(
                "flex flex-wrap items-center gap-2",
                isEntityTitle && "min-h-7 basis-full sm:basis-auto",
              )}
            >
              {badges}
            </div>
          )}
        </div>
        {/* L'objectif de la page (EXT-62) ; pas dans un en-tête montré en exemple (/design) */}
        {/* L'objectif, puis, dans l'application, le bouton qui ouvre Dali sur cette page (EXT-119) */}
        {headingLevel === 1 &&
          (assistant === null ? (
            <PagePurpose className="mt-2" purpose={purpose} hasImage={!isDataFirst} />
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <PagePurpose purpose={purpose} hasImage={!isDataFirst} />
              {assistant}
            </div>
          ))}
        {children}
      </div>
      {actions !== undefined && (
        <div
          data-page-actions=""
          className={classNames(
            "flex min-w-0 flex-wrap items-end gap-3 group-has-[[data-page-banner]]/header:col-start-1 group-has-[[data-page-banner]]/header:row-start-2 group-has-[[data-page-banner]]/header:max-w-none group-has-[[data-page-banner]]/header:justify-start",
            hasActionsBesideFromXl
              ? "xl:max-w-[60%] xl:shrink-0 xl:justify-end"
              : "md:max-w-[60%] md:shrink-0 md:justify-end",
          )}
        >
          {actions}
        </div>
      )}
      {headingLevel === 1 && hasRoomForBanner && !isDataFirst && <PageBanner />}
    </header>
  );
}
