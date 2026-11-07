import { ChevronDown } from "lucide-react";
import { Collapsible } from "radix-ui";

import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";

import { QUESTIONS } from "../utils/discover-content";

/** La FAQ (EXT-21) : chaque question est un bouton qui se déplie, au clavier comme à la souris. */
export function DiscoverFaq() {
  return (
    <section
      aria-labelledby="questions"
      className="mx-auto grid max-w-[1500px] grid-cols-1 gap-10 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-12"
    >
      <div className="lg:col-span-4">
        <HomeSectionTitle id="questions" size="quiet" title="Questions fréquentes" />
      </div>
      <ul className="flex flex-col lg:col-span-8">
        {QUESTIONS.map(({ id, question, answer }) => (
          <li key={id} className="border-t border-[var(--hairline)]">
            <Collapsible.Root>
              <h3>
                <Collapsible.Trigger className="group flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-lg hover:text-accent-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  {question}
                  <ChevronDown
                    size={20}
                    aria-hidden="true"
                    className="shrink-0 transition-transform duration-[var(--duration-fast)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                  />
                </Collapsible.Trigger>
              </h3>
              <Collapsible.Content>
                <p className="max-w-[68ch] pb-5 text-text-muted">{answer}</p>
              </Collapsible.Content>
            </Collapsible.Root>
          </li>
        ))}
      </ul>
    </section>
  );
}
