import { type ReactNode, useContext } from "react";

import { classNames } from "@/shared/lib/class-names";

import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { type CardIconTone, ICON_TEXT_TONES } from "./icon-tones";
import { PageHeader } from "./PageHeader";
import { PageSectionContext } from "./page-section";

/**
 * L'en-tête d'un espace de travail (terminal de risque EXT-212, pages de trading EXT-226 à
 * EXT-229) : la rubrique en sur-titre (ou le fil d'Ariane d'une fiche), la grande icône de la page
 * à côté du titre, puis l'en-tête commun (EXT-87) sans image d'archive : une page de données
 * commence par ses chiffres (ADR-101).
 */
export function WorkspaceHeader({
  trail,
  icon,
  iconTone = "info",
  title,
  badges,
  description,
  actions,
  isEntityTitle = false,
  purpose,
  note,
  isCompact = false,
}: {
  trail: readonly Crumb[];
  /** Une icône Lucide de 30 px (22 px pour un en-tête resserré). */
  icon: ReactNode;
  iconTone?: CardIconTone;
  title: string;
  badges?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  isEntityTitle?: boolean;
  purpose?: string;
  /** Une indication sur la ligne d'objectif (EXT-242) ; ailleurs qu'en application, après les pastilles. */
  note?: ReactNode;
  /**
   * L'en-tête resserré des espaces de travail de l'Intelligence Lab (ADR-104 D6) : titre à 28 px,
   * pastille d'icône de 44 px (icône de 22 px).
   */
  isCompact?: boolean;
}) {
  // La barre du haut dit déjà « rubrique / page » (EXT-236-R2, ADR-105 D2) : la page garde son
  // fil d'Ariane seulement s'il apporte plus (un lien vers la page parente, une fiche) ; sinon, la
  // rubrique en sur-titre au-dessus du titre, comme sur les références, mais en casse de phrase
  // (docs/02 §11 : pas de capitales espacées au-dessus d'un titre)
  const isSectionOnly = trail.length <= 2 && trail.every((crumb) => crumb.to === undefined);
  // Dans l'application, l'en-tête commun resserré (EXT-242, B.3) : icône de 20 px sans pastille, la
  // rubrique ou le fil d'Ariane au-dessus, sur une ligne
  if (useContext(PageSectionContext) !== undefined) {
    return (
      <PageHeader
        title={title}
        icon={icon}
        iconTone={iconTone}
        trail={trail}
        isDataFirst
        isEntityTitle={isEntityTitle}
        {...(badges === undefined ? {} : { badges })}
        {...(description === undefined ? {} : { description })}
        {...(actions === undefined ? {} : { actions })}
        {...(purpose === undefined ? {} : { purpose })}
        note={note}
      />
    );
  }
  return (
    <div className={classNames("flex flex-col", isSectionOnly ? "gap-1.5" : "gap-3")}>
      {isSectionOnly ? (
        <p className="text-xs font-semibold text-text-faint">{trail[0]?.label}</p>
      ) : (
        <Breadcrumb trail={trail} />
      )}
      <PageHeader
        title={
          <span className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className={classNames(
                "shrink-0 items-center justify-center rounded-card border border-border bg-surface-2",
                // Sur téléphone, l'en-tête resserré laisse toute la ligne au titre
                isCompact ? "hidden size-11 sm:flex" : "flex size-14",
                ICON_TEXT_TONES[iconTone],
              )}
            >
              {icon}
            </span>
            {title}
          </span>
        }
        isDataFirst
        hasActionsBesideFromXl
        isEntityTitle={isEntityTitle}
        isCompactTitle={isCompact}
        {...(badges === undefined && note === undefined
          ? {}
          : {
              badges: (
                <>
                  {badges}
                  {note}
                </>
              ),
            })}
        {...(description === undefined ? {} : { description })}
        {...(actions === undefined ? {} : { actions })}
        {...(purpose === undefined ? {} : { purpose })}
      />
    </div>
  );
}
