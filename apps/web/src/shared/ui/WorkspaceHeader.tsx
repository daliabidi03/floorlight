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
}: {
  trail: readonly Crumb[];
  /** Une icône Lucide de 30 px. */
  icon: ReactNode;
  iconTone?: CardIconTone;
  title: string;
  badges?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  isEntityTitle?: boolean;
  purpose?: string;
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
                "flex size-14 shrink-0 items-center justify-center rounded-card border border-border bg-surface-2",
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
        {...(badges === undefined ? {} : { badges })}
        {...(description === undefined ? {} : { description })}
        {...(actions === undefined ? {} : { actions })}
        {...(purpose === undefined ? {} : { purpose })}
      />
    </div>
  );
}
