import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";

import { AUDIENCES } from "../utils/discover-content";

/** Pour qui (EXT-21) : quatre situations de départ, chacune avec ce qu'on y fait et où commencer. */
export function AudienceSection() {
  return (
    <section
      aria-labelledby="pour-qui"
      className="mx-auto flex max-w-[1500px] flex-col gap-10 px-4 py-16 md:px-8 md:py-24"
    >
      <HomeSectionTitle id="pour-qui" title="Quatre façons d'entrer en salle" />
      <ul className="flex flex-col">
        {AUDIENCES.map((audience) => (
          <li
            key={audience.id}
            className="grid grid-cols-1 gap-x-10 gap-y-3 border-t border-[var(--hairline)] py-8 lg:grid-cols-12"
          >
            <h3 className="font-display text-3xl font-extralight tracking-[-0.03em] lg:col-span-3 lg:text-4xl">
              {audience.name}
            </h3>
            <div className="flex flex-col gap-2 lg:col-span-6">
              <p className="text-lg font-medium">{audience.situation}</p>
              <p className="max-w-[62ch] text-text-muted">{audience.whatYouDo}</p>
            </div>
            <Link
              to={audience.link.to}
              className="inline-flex min-h-10 w-fit items-start gap-1 text-accent-text hover:underline lg:col-span-3 lg:justify-self-end"
            >
              {audience.link.label}
              <ArrowUpRight aria-hidden="true" className="mt-0.5 size-4" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
