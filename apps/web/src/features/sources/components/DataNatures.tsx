import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

const NATURES: { kind: DataKind; what: string; why: string }[] = [
  {
    kind: "real-delayed",
    what: "Le cours publié par un fournisseur, avec le retard qu'il annonce pour sa place.",
    why: "Gratuit et réel, mais différé ; réservé aux inscrits quand ses conditions l'exigent. Si la source se tait, son dernier vrai cours reste, marqué « fil interrompu ».",
  },
  {
    kind: "official",
    what: "Un chiffre publié par une institution : banque centrale, statistique nationale.",
    why: "La référence, réutilisable en citant la source.",
  },
  {
    kind: "computed",
    what: "Le prix d'une obligation calculé sur la courbe officielle des taux de son État.",
    why: "Aucune cotation gratuite n'existe ; la courbe, elle, est publique.",
  },
  {
    kind: "simulated",
    what: "Un prix produit par le moteur de marché, d'après un modèle mathématique réglé sur l'actif.",
    why: "Seulement quand aucune source gratuite et autorisée ne donne le cours (Bourse de Tunis, BTA), ou en mode Simulé, pour s'entraîner. Jamais à la place d'un vrai cours.",
  },
  {
    kind: "replay",
    what: "Des séances passées réelles, rejouées en accéléré.",
    why: "Revivre un épisode de marché à la vitesse choisie par l'administrateur.",
  },
  {
    kind: "synthetic",
    what: "Un historique généré avec une graine fixe, calibré sur l'actif.",
    why: "Quand l'historique réel n'est pas importé sur le poste.",
  },
];

/** Ce que disent les badges de données (règle d'or 6) : la nature de chaque chiffre, et pourquoi. */
export function DataNatures() {
  return (
    <section aria-labelledby="natures" className="flex flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-2">
        <h2 id="natures" className="font-display text-2xl font-normal">
          Ce que disent les badges
        </h2>
        <p className="text-text-muted">
          Chaque chiffre porte sa nature. Rien de simulé n'est jamais présenté comme réel.
        </p>
      </div>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {NATURES.map((nature) => (
          <div key={nature.kind} className="flex flex-col gap-2 border-t border-border pt-4">
            <dt>
              <DataBadge kind={nature.kind} />
            </dt>
            <dd className="flex flex-col gap-1">
              <span className="text-text">{nature.what}</span>
              <span className="text-sm text-text-muted">{nature.why}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p id="cours-reserves" className="max-w-3xl scroll-mt-24 border-l-2 border-accent pl-4">
        <span className="font-medium text-text">Cours réservés aux inscrits.</span>{" "}
        <span className="text-text-muted">
          Yahoo Finance et la Banque centrale de Tunisie ne permettent pas d'afficher leurs cours à
          un visiteur. Sans compte, l'instrument est nommé et sa fiche se lit, sans aucun prix.
        </span>
      </p>
    </section>
  );
}
