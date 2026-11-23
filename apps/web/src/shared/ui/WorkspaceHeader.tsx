import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";

import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { type CardIconTone, ICON_TEXT_TONES } from "./icon-tones";
import { PageHeader } from "./PageHeader";

/**
 * L'en-tête d'un espace de travail (terminal de risque EXT-212, pages de trading EXT-226 à
 * EXT-229) : le fil d'Ariane, la grande icône de la page à côté du titre, puis l'en-tête commun
 * (EXT-87) sans image d'archive : une page de données commence par ses chiffres (ADR-101).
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
  /**
   * L'en-tête resserré des espaces de travail de l'Intelligence Lab (ADR-104 D6) : titre à 28 px,
   * pastille d'icône de 44 px (icône de 22 px).
   */
  isCompact?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Breadcrumb trail={trail} />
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
        {...(badges === undefined ? {} : { badges })}
        {...(description === undefined ? {} : { description })}
        {...(actions === undefined ? {} : { actions })}
        {...(purpose === undefined ? {} : { purpose })}
      />
    </div>
  );
}
