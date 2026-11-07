import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { HomeSectionTitle } from "./HomeSectionTitle";
import { LearnIllustration, MeasureIllustration, PracticeIllustration } from "./HomeIllustrations";

const GESTURES: { title: string; to: string; label: string; picture: ReactNode }[] = [
  {
    title: "Lire ce qu'on regarde",
    to: "/learn",
    label: "Ouvrir l'Académie",
    picture: <LearnIllustration />,
  },
  {
    title: "Passer un ordre sans risque",
    to: "/register",
    label: "Ouvrir un portefeuille virtuel",
    picture: <PracticeIllustration />,
  },
  {
    title: "Mesurer ce qu'on risque",
    to: "/discover/trading-floor#le-risque",
    label: "Découvrir le risque",
    picture: <MeasureIllustration />,
  },
];

/** Comprendre, s'exercer, mesurer (ADR-033 D7) : trois gestes, trois dessins faits pour eux. */
export function LearnSection() {
  return (
    <section
      aria-labelledby="apprendre"
      className="mx-auto max-w-[1500px] px-4 py-20 md:px-8 md:py-28"
    >
      <HomeSectionTitle id="apprendre" title="Comprendre, s'exercer, mesurer." />
      <ul className="mt-14 grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8">
        {GESTURES.map(({ title, to, label, picture }, index) => (
          <li
            key={to}
            className="flex flex-col gap-5 md:data-[step='1']:mt-14 md:data-[step='2']:mt-28"
            data-step={index}
          >
            {picture}
            <p className="font-display text-2xl font-light">{title}</p>
            <Link
              to={to}
              className="inline-flex min-h-10 w-fit items-center gap-1 text-accent-text hover:underline"
            >
              {label}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
