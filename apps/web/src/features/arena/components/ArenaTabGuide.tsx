import type { ArenaGuideResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

/**
 * « Vous êtes ici » (EXT-83, EXT-239 § 6.3) : ce qu'est l'onglet, et ce qu'on y fait, dans
 * l'ordre : numéro, titre et phrase courte de chaque étape ; l'étape en cours est marquée quand
 * elle est connue (sur la page d'un concours). Une frise compacte quand sa zone fait au moins
 * 56 rem, une étape par ligne sinon (requête de conteneur) : les concours restent près du haut.
 * Sans guide (en panne), rien ne s'affiche : la page reste utilisable. La page lit le guide une
 * fois et le passe ici (useArenaGuide) : un abonnement par bloc relancerait la lecture à chaque
 * montage, sans fin après une panne.
 */
export function ArenaTabGuide({
  guide,
  code,
  currentIndex,
}: {
  guide: ArenaGuideResponse | null;
  code: string;
  currentIndex?: number;
}) {
  const tab = guide?.tabs.find((item) => item.code === code) ?? null;
  if (tab === null) {
    return null;
  }
  return (
    <section
      data-audit-content=""
      aria-label={`Où vous êtes : ${tab.title}`}
      className="@container flex flex-col gap-2"
    >
      <p className="text-sm font-medium text-text">{tab.purpose}</p>
      <ol
        aria-label={`Les étapes : ${tab.title}`}
        className={classNames(
          "grid grid-cols-1 gap-1.5 text-sm",
          tab.steps.length > 1 && "@min-[56rem]:auto-cols-fr @min-[56rem]:grid-flow-col",
        )}
      >
        {tab.steps.map((step, index) => {
          const isCurrent = index === currentIndex;
          return (
            <li
              key={step.title}
              aria-current={isCurrent ? "step" : undefined}
              className={classNames(
                "flex gap-2.5 rounded-field border px-3 py-1.5 @min-[56rem]:flex-col @min-[56rem]:gap-0.5 @min-[56rem]:py-2",
                isCurrent ? "border-accent" : "border-border",
              )}
            >
              <span
                className={classNames(
                  "shrink-0 font-medium",
                  isCurrent ? "text-accent-text" : "text-text",
                )}
              >
                <span aria-hidden="true" className="font-numeric text-text-muted">
                  {String(index + 1)}.
                </span>{" "}
                {step.title}
                {isCurrent && (
                  <span className="text-xs font-normal text-accent-text"> (vous êtes ici)</span>
                )}
              </span>
              <span className="text-text-muted">{step.text}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
