import { CardHint } from "@/shared/ui/CardHint";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

const NATURES: { kind: DataKind; name: string; what: string; why: string }[] = [
  {
    kind: "real-delayed",
    name: "Réel différé",
    what: "Cours d'un fournisseur, avec son retard.",
    why: "Gratuit et réel, mais différé ; réservé aux inscrits quand ses conditions l'exigent. Si la source se tait, son dernier vrai cours reste, marqué « fil interrompu ».",
  },
  {
    kind: "official",
    name: "Statistique officielle",
    what: "Chiffre publié par une institution officielle.",
    why: "Banque centrale ou statistique nationale : la référence, réutilisable en citant la source.",
  },
  {
    kind: "computed",
    name: "Calculé",
    what: "Prix calculé sur une courbe officielle.",
    why: "Le prix d'une obligation, calculé sur la courbe officielle des taux de son État : aucune cotation gratuite n'existe, la courbe, elle, est publique.",
  },
  {
    kind: "simulated",
    name: "Simulé",
    what: "Prix produit par le moteur de marché.",
    why: "D'après un modèle mathématique réglé sur l'actif. Seulement quand aucune source gratuite et autorisée ne donne le cours (Bourse de Tunis, BTA), ou en mode Simulé, pour s'entraîner. Jamais à la place d'un vrai cours.",
  },
  {
    kind: "replay",
    name: "Rejeu",
    what: "Séances réelles passées, rejouées en accéléré.",
    why: "Revivre un épisode de marché à la vitesse choisie par l'administrateur.",
  },
  {
    kind: "synthetic",
    name: "Synthétique",
    what: "Historique généré, calibré sur l'actif.",
    why: "Généré avec une graine fixe, quand l'historique réel n'est pas importé sur le poste.",
  },
];

/**
 * Ce que disent les badges de données (règle d'or 6) : la nature de chaque chiffre en une ligne,
 * sa raison derrière ⓘ (EXT-87).
 */
export function DataNatures() {
  return (
    <section aria-labelledby="natures" className="flex flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-2">
        <h2 id="natures" className="font-display text-2xl font-normal">
          Ce que disent les badges
        </h2>
        <p className="text-text-muted">Rien de simulé n'est présenté comme réel.</p>
      </div>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {NATURES.map((nature) => (
          <div key={nature.kind} className="flex flex-col gap-3 border-t border-border pt-4">
            <dt className="flex items-center gap-1">
              <DataBadge kind={nature.kind} />
              <CardHint title={nature.name} text={nature.why} />
            </dt>
            <dd className="text-text">{nature.what}</dd>
          </div>
        ))}
      </dl>
      <p id="cours-reserves" className="max-w-3xl scroll-mt-24 border-l-2 border-accent pl-4">
        <span className="font-medium text-text">Cours visibles après connexion.</span>{" "}
        <span className="text-text-muted">
          Yahoo Finance et la BCT l'exigent ; la fiche reste lisible.
        </span>
        <CardHint
          title="Cours visibles après connexion"
          text="Yahoo Finance et la Banque centrale de Tunisie ne permettent pas d'afficher leurs cours à un visiteur. Sans compte, l'instrument est nommé et sa fiche se lit, sans aucun prix."
        />
      </p>
    </section>
  );
}
