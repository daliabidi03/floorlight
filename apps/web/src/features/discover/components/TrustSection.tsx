import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { Link } from "react-router";

import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

import { SECURITY_FACTS } from "../utils/discover-content";

/** Les quatre natures d'un chiffre (règle d'or 19), montrées par leur badge, sans phrase. */
const NATURES: DataKind[] = ["official", "real-delayed", "computed", "simulated"];

/**
 * Confiance (EXT-21, EXT-97) : l'origine des données en une ligne et ses badges, la sécurité en
 * quatre faits. Le détail est sur « Sources et méthodologie » et « À propos », jamais répété ici.
 */
export function TrustSection() {
  return (
    <section aria-labelledby="confiance" className="home-band-indigo">
      <div className="public-frame grid grid-cols-1 gap-12 py-16 md:py-24 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <HomeSectionTitle
            id="confiance"
            size="quiet"
            title="Des chiffres sourcés"
            lead="Chaque chiffre dit sa nature. Rien de simulé n'est présenté comme réel."
          />
          <ul aria-label="Les natures d'un chiffre" className="flex flex-wrap gap-2">
            {NATURES.map((kind) => (
              <li key={kind}>
                <DataBadge kind={kind} />
              </li>
            ))}
          </ul>
          <Link
            to="/sources"
            className="inline-flex min-h-10 w-fit items-center gap-1 text-accent-text hover:underline"
          >
            Voir les sources et les méthodes
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <div className="flex flex-col gap-5">
          <h3 className="font-display text-2xl font-normal">Un compte protégé</h3>
          <ul className="flex flex-col gap-3">
            {SECURITY_FACTS.map((fact) => (
              <li key={fact} className="flex items-start gap-3 text-lg">
                <ShieldCheck aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent-text" />
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
