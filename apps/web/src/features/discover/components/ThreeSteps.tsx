import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";
import { formatPlainNumber } from "@/shared/i18n/format";

import { STEPS } from "../utils/discover-content";

/** Comment ça marche (EXT-21) : une vraie suite d'étapes, donc numérotée. */
export function ThreeSteps() {
  return (
    <section
      aria-labelledby="trois-etapes"
      className="mx-auto flex max-w-[1500px] flex-col gap-10 px-4 py-16 md:px-8 md:py-24"
    >
      <HomeSectionTitle id="trois-etapes" title="Trois étapes pour commencer" />
      <ol className="grid grid-cols-1 gap-10 md:grid-cols-3">
        {STEPS.map(({ title, description }, index) => (
          <li key={title} className="flex flex-col gap-3">
            <span
              aria-hidden="true"
              className="font-display text-[clamp(4rem,9vw,8rem)] leading-none font-extralight tracking-[-0.05em] text-accent-text"
            >
              {formatPlainNumber(index + 1)}
            </span>
            <h3 className="font-display text-xl font-light">{title}</h3>
            <p className="max-w-[38ch] text-text-muted">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
