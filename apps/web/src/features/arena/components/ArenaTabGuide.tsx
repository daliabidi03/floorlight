import type { ArenaGuideResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { StepChain } from "@/shared/ui/StepChain";

/**
 * « Vous êtes ici » (EXT-83) : ce qu'est l'onglet, et ce qu'on y fait, dans l'ordre ; l'étape en
 * cours est marquée. Sans guide (en panne), rien ne s'affiche : la page reste utilisable. La page
 * lit le guide une fois et le passe ici (useArenaGuide) : un abonnement par bloc relancerait la
 * lecture à chaque montage, sans fin après une panne.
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
      className="flex flex-col gap-3"
    >
      <p className="text-sm font-medium text-text">{tab.purpose}</p>
      {/* Sur téléphone, les étapes tiennent en une ligne de pastilles ; le schéma au-delà */}
      <ol
        aria-label={`Les étapes : ${tab.title}`}
        className="flex flex-wrap items-center gap-2 text-sm md:hidden"
      >
        {tab.steps.map((step, index) => (
          <li
            key={step.title}
            aria-current={index === currentIndex ? "step" : undefined}
            className={classNames(
              "rounded-full border px-3 py-1",
              index === currentIndex
                ? "border-accent font-medium text-accent-text"
                : "border-border text-text-muted",
            )}
          >
            {String(index + 1)}. {step.title}
          </li>
        ))}
      </ol>
      <div className="hidden md:block">
        <StepChain
          steps={tab.steps}
          label={`Ce que vous allez faire : ${tab.title}`}
          currentIndex={currentIndex}
        />
      </div>
    </section>
  );
}
