import { type ReactNode, useContext } from "react";

import { classNames } from "@/shared/lib/class-names";

import { BackLink } from "./BackLink";
import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { FrenchText } from "./FrenchText";
import { type CardIconTone, ICON_TONES } from "./icon-tones";
import { PageIconContext, PageStepsContext } from "./page-section";
import { PageDetails } from "./PageDetails";
import { PagePurpose } from "./PagePurpose";
import { PageSteps } from "./PageSteps";

/**
 * L'en-tête de page de l'application connectée (EXT-242, B.3) : un seul composant pour toutes les
 * pages, 80 px de haut au plus à 1 366 px. En haut, le lien de retour, le fil d'Ariane quand il
 * mène à une page parente, sinon la rubrique ; puis une seule ligne : icône de 20 px sans carré,
 * titre de 24 px, ⓘ, pastilles (nature des données), et les actions à droite, Dali parmi elles ;
 * dessous, « à quoi sert cette page » en 14 px. Aucune image décorative : une page de travail
 * n'en a plus (EXT-243, A.2 n° 4, ADR-110). Les attributs `data-page-*` sont lus par l'audit de la règle n° 1.
 */
export function AppPageHeader({
  title,
  backLink,
  trail,
  icon,
  iconTone = "info",
  badges,
  description,
  actions,
  assistant,
  children,
  isEntityTitle,
  purpose,
  note,
}: {
  title: ReactNode;
  section: string | null;
  backLink: { to: string; label: string } | undefined;
  trail: readonly Crumb[] | undefined;
  icon: ReactNode;
  iconTone?: CardIconTone;
  badges: ReactNode;
  description: ReactNode;
  actions: ReactNode;
  assistant: ReactNode;
  children: ReactNode;
  isEntityTitle: boolean;
  purpose: string | undefined;
  /** Une indication de la page sur la ligne d'objectif (l'heure des cours d'un écran de marché). */
  note?: ReactNode;
}) {
  const defaultIcon = useContext(PageIconContext);
  const pageSteps = useContext(PageStepsContext);
  const shownIcon = icon ?? defaultIcon;
  // Le fil d'Ariane seulement s'il apporte plus que la rubrique : un lien vers la page parente
  // (résultats d'un stress test, tests publiés : ADR-105 D2, ADR-107 AUD-32)
  const linkedTrail = trail?.some((crumb) => crumb.to !== undefined) === true ? trail : undefined;
  return (
    <header data-page-header="" className="page-header flex min-w-0 items-stretch gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {backLink !== undefined ? (
          <BackLink to={backLink.to} label={backLink.label} />
        ) : (
          linkedTrail !== undefined && <Breadcrumb trail={linkedTrail} />
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-3">
            {shownIcon !== null && (
              <span
                aria-hidden="true"
                className={classNames(
                  "flex size-10 shrink-0 items-center justify-center rounded-field [&>svg]:size-5",
                  ICON_TONES[iconTone],
                )}
              >
                {shownIcon}
              </span>
            )}
            <h1
              data-entity-title={isEntityTitle ? "" : undefined}
              className="min-w-0 text-xl leading-tight font-bold tracking-[-0.02em] text-balance"
            >
              {typeof title === "string" ? <FrenchText>{title}</FrenchText> : title}
            </h1>
            {description !== undefined && description !== null && (
              <PageDetails topic={typeof title === "string" ? title : "cette page"}>
                {description}
              </PageDetails>
            )}
          </div>
          {badges !== undefined && badges !== null && (
            <div className="flex flex-wrap items-center gap-2">{badges}</div>
          )}
          {(actions !== undefined || assistant !== null) && (
            // Dali à côté des actions de la page, sans compter parmi ses 3 actions (règle n° 1)
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto">
              {actions !== undefined && actions !== null && (
                <div data-page-actions="" className="flex min-w-0 flex-wrap items-center gap-2">
                  {actions}
                </div>
              )}
              {assistant}
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          <PagePurpose className="text-sm" purpose={purpose} hasImage={false} />
          {note}
        </div>
        {pageSteps !== null && (
          <PageSteps
            key={pageSteps.pathname}
            pathname={pageSteps.pathname}
            steps={pageSteps.steps}
          />
        )}
        {children}
      </div>
    </header>
  );
}
