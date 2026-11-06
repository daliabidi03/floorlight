import { ChevronDown } from "lucide-react";
import { Collapsible } from "radix-ui";

const CLIENT_GUIDE = [
  ["Quoi", "Ce qui a bougé pour vous, puis vos widgets, dans votre ordre."],
  ["Comment", "Valeurs recalculées par le serveur à chaque cours reçu, jamais dans le navigateur."],
  ["Quand", "En direct pour les cours ; une visite compte après 30 minutes d'absence."],
  ["D'où", "Chaque cours porte son origine ; survolez un chiffre, ou ouvrez sa fiche."],
];
const ADMIN_GUIDE = [
  ["Quoi", "L'état de la plateforme, puis vos widgets."],
  ["Comment", "Mesures Prometheus des services, état publié par le fil des prix et les collectes."],
  ["Quand", "Relu toutes les 10 secondes ; les statistiques, chaque minute."],
  ["D'où", "Chaque relevé mène à son écran : supervision, sources ou statistiques."],
];

/** L'explication de l'écran, repliée : personne ne doit lire un pavé pour s'en servir. */
export function DashboardGuide({ isAdmin }: { isAdmin: boolean }) {
  const lines = isAdmin ? ADMIN_GUIDE : CLIENT_GUIDE;
  return (
    <Collapsible.Root>
      <Collapsible.Trigger className="group inline-flex min-h-10 items-center gap-1 rounded-field text-sm text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Comment lire cet écran
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="transition-transform duration-[var(--duration-fast)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </Collapsible.Trigger>
      <Collapsible.Content>
        <dl className="mt-2 grid max-w-3xl grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {lines.map(([term, text]) => (
            <div key={term} className="contents">
              <dt className="text-text-muted">{term}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
