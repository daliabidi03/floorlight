import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";
import { FilterPills } from "@/shared/ui/FilterPills";

import { ACTIVITIES, ACTIVITY_THEMES, type ActivityTheme } from "../utils/discover-content";
import { ActivityCard } from "./ActivityCard";

export const TRADING_FLOOR_PATH = "/discover/trading-floor";

/**
 * Ce qu'on y fait (EXT-21) : une grille de cartes, quatre par rangée sur grand écran, filtrée par
 * thème en pilules (EXT-68). Chaque carte mène à l'écran où on le fait.
 */
export function ActivitiesSection() {
  const [theme, setTheme] = useState<ActivityTheme | null>(null);
  const shown =
    theme === null ? ACTIVITIES : ACTIVITIES.filter((activity) => activity.theme === theme);
  return (
    <section aria-labelledby="ce-qu-on-y-fait" className="home-band-petrol">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-8 px-4 py-16 md:px-8 md:py-24">
        <div className="flex flex-col gap-4">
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
        <FilterPills<ActivityTheme>
          label="Activités affichées"
          value={theme}
          allOption={{ label: "Toutes", count: ACTIVITIES.length }}
          options={ACTIVITY_THEMES.map(({ value, label }) => ({
            value,
            label,
            count: ACTIVITIES.filter((activity) => activity.theme === value).length,
          }))}
          onChange={setTheme}
          layout="line"
        />
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((activity) => (
            <li key={activity.name}>
              <ActivityCard activity={activity} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
