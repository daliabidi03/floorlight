import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";

import { SECURITY_FACTS } from "../utils/discover-content";

/** La sécurité (EXT-21) : ce que la plateforme fait vraiment, sans promesse. */
export function SecuritySection() {
  return (
    <section aria-labelledby="securite" className="home-band-indigo">
      <div className="public-frame flex flex-col gap-10 py-16 md:py-24">
        <HomeSectionTitle id="securite" size="quiet" title="Votre compte est protégé" />
        <ul className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
          {SECURITY_FACTS.map((fact) => (
            <li key={fact} className="max-w-[60ch] text-lg">
              {fact}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
