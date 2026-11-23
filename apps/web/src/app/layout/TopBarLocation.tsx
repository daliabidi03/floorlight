import { Fragment } from "react";
import { Link, useLocation } from "react-router";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { classNames } from "@/shared/lib/class-names";

import { canOpen } from "../navigation";
import { screenLocation } from "../screen-location";

/**
 * L'emplacement dans la barre du haut (EXT-236-R2, image 5) : la rubrique en gris, la page en blanc,
 * séparées d'une barre oblique fine. Sa propre étiquette (« Emplacement ») : le fil d'Ariane d'une
 * fiche, dans la page, garde la sienne (deux repères de même nom gêneraient un lecteur d'écran).
 */
export function TopBarLocation() {
  const { pathname } = useLocation();
  const { hasPermission } = useCurrentUser();
  const steps = screenLocation(pathname, (path) => canOpen(path, hasPermission));
  if (steps.length === 0) {
    return null;
  }
  const last = steps.length - 1;
  return (
    <nav aria-label="Emplacement" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-2 text-sm whitespace-nowrap">
        {steps.map((step, index) => (
          <Fragment key={step.label}>
            {index > 0 && (
              <li
                aria-hidden="true"
                className={classNames(
                  "shrink-0 text-text-faint",
                  index === 1 && steps.length > 2
                    ? "hidden @min-[88rem]:block"
                    : "hidden @min-[70rem]:block",
                )}
              >
                /
              </li>
            )}
            {index === last ? (
              // La page d'abord : c'est la rubrique, puis la page parente, qui se raccourcissent
              <li
                aria-current="page"
                className="min-w-0 shrink-[0.1] truncate font-medium text-text"
              >
                {step.label}
              </li>
            ) : (
              <li
                className={classNames(
                  "min-w-0 truncate text-text-muted",
                  // Sur une fiche, la rubrique attend la grande largeur : « Marchés / Fiche actif »
                  index === 0 && steps.length > 2
                    ? "hidden @min-[88rem]:block"
                    : "hidden shrink @min-[70rem]:block",
                )}
              >
                {step.to === undefined ? (
                  step.label
                ) : (
                  <Link to={step.to} className="hover:text-text hover:underline">
                    {step.label}
                  </Link>
                )}
              </li>
            )}
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
