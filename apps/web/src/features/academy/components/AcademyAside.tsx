import { Workflow, LineChart, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";

import { AssistantCard } from "./AssistantCard";

/** Ce que l'Académie propose à côté des parcours, toujours les mêmes portes. */
const RESOURCES: { to: string; label: string; text: string; icon: ReactNode }[] = [
  {
    to: "/academy/scenarios",
    label: "Scénarios de marché",
    text: "Revivez une crise et voyez vos réflexes.",
    icon: <Zap size={18} aria-hidden="true" />,
  },
  {
    to: "/academy/advanced-strategies",
    label: "Stratégies avancées",
    text: "Options, couverture et paires, avec des curseurs.",
    icon: <Workflow size={18} aria-hidden="true" />,
  },
  {
    to: "/academy/progress",
    label: "Ma progression",
    text: "Vos leçons validées et vos scores.",
    icon: <LineChart size={18} aria-hidden="true" />,
  },
];

/**
 * La colonne d'aide de l'Académie (EXT-09, EXT-239 § 4.8) : « Besoin d'une explication ? ». Un mot
 * de vocabulaire, le glossaire répond ici ; une question plus large va à
 * Dali, dans la barre du haut. Puis les autres espaces de la formation, chacun dit en une ligne,
 * pour qui peut les ouvrir. À droite sur grand écran ; sous les parcours ailleurs.
 */
export function AcademyAside() {
  const canOpen = useCanOpen();
  return (
    <aside aria-label="Aide et ressources" className="flex flex-col gap-6 xl:self-start">
      <AssistantCard isStacked />
      <nav aria-label="Autres espaces de la formation" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-text">Pour aller plus loin</h2>
        <ul className="flex flex-col gap-2">
          {RESOURCES.filter((resource) => canOpen(resource.to)).map((resource) => (
            <li
              key={resource.to}
              className="relative flex items-start gap-3 rounded-card border border-border bg-surface-1 p-3 focus-within:outline-2 focus-within:outline-accent hover:border-text-muted"
            >
              <span className="mt-0.5 text-accent-text">{resource.icon}</span>
              <span className="flex flex-col gap-0.5">
                <Link
                  to={resource.to}
                  className="font-medium text-text outline-none after:absolute after:inset-0"
                >
                  {resource.label}
                </Link>
                <span className="text-sm text-text-muted">{resource.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
