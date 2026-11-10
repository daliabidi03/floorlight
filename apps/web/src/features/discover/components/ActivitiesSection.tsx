import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";

import { ACTIVITIES } from "../utils/discover-content";

export const TRADING_FLOOR_PATH = "/discover/trading-floor";

/** Ce qu'on y fait (EXT-21) : le titre reste à gauche, la liste complète défile à côté. */
export function ActivitiesSection() {
  return (
    <section aria-labelledby="ce-qu-on-y-fait" className="home-band-petrol">
      <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-12 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <HomeSectionTitle
            id="ce-qu-on-y-fait"
            size="quiet"
            title="Ce que l'on fait dans la salle"
            lead="Tout ce qu'un opérateur, un analyste de risque ou un actuaire manipule, au même endroit."
          />
          <Link
            to={TRADING_FLOOR_PATH}
            className="inline-flex min-h-10 w-fit items-center gap-1 text-accent-text hover:underline"
          >
            Voir comment fonctionne une salle de marché
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <dl className="grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 lg:col-span-8">
          {ACTIVITIES.map(({ name, description }) => (
            <div key={name} className="flex flex-col gap-2">
              <dt className="font-display text-xl font-normal">{name}</dt>
              <dd className="text-text-muted">{description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
