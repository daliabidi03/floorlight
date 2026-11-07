import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router";

import { HomeSectionTitle } from "@/features/home/components/HomeSectionTitle";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

const ORIGINS: { kind: DataKind; text: string }[] = [
  {
    kind: "official",
    text: "Publié par une institution : banque centrale, Trésor, statistique nationale, avec lien et date.",
  },
  {
    kind: "real-delayed",
    text: "Un cours publié par un fournisseur public nommé, avec son heure et son retard.",
  },
  {
    kind: "computed",
    text: "Calculé à partir d'une donnée officielle, comme le prix d'une obligation sur la courbe de son État.",
  },
  {
    kind: "simulated",
    text: "Produit par un modèle, quand aucune source gratuite n'existe, et toujours étiqueté.",
  },
  {
    kind: "synthetic",
    text: "Un historique généré et calibré sur l'actif, quand l'historique réel n'est pas importé.",
  },
];

/** D'où viennent les données (EXT-21, règle d'or 19) : les natures d'un chiffre. */
export function DataOriginSection() {
  return (
    <section
      aria-labelledby="origine-des-donnees"
      className="mx-auto grid max-w-[1500px] grid-cols-1 gap-10 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-12"
    >
      <div className="flex flex-col gap-6 lg:col-span-5">
        <HomeSectionTitle
          id="origine-des-donnees"
          size="quiet"
          title="D'où viennent les chiffres"
          lead="Chaque chiffre porte sa nature à l'écran. Rien de simulé n'est présenté comme réel."
        />
        <Link
          to="/sources"
          className="inline-flex min-h-10 w-fit items-center gap-1 text-accent-text hover:underline"
        >
          Voir toutes les sources
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <dl className="flex flex-col gap-6 lg:col-span-7">
        {ORIGINS.map(({ kind, text }) => (
          <div key={kind} className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-6">
            <dt className="sm:w-48 sm:shrink-0">
              <DataBadge kind={kind} />
            </dt>
            <dd className="max-w-[58ch]">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
