import { FlaskConical, LineChart, MessageCircleQuestion, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useCanOpen } from "@/features/auth/hooks/useCanOpen";
import { useDaliPanelStore } from "@/features/dali/hooks/dali-panel-store";

import { AssistantCard } from "./AssistantCard";

/** Ce que l'Académie propose à côté des parcours, toujours les mêmes portes. */
const RESOURCES: { to: string; label: string; text: string; icon: ReactNode }[] = [
  {
    to: "/academy/scenarios",
    label: "Scénarios de marché",
    text: "Rejouer une crise réelle, pas à pas.",
    icon: <Zap size={18} aria-hidden="true" />,
  },
  {
    to: "/academy/advanced-strategies",
    label: "Stratégies avancées",
    text: "Options, couverture, trading de paires.",
    icon: <FlaskConical size={18} aria-hidden="true" />,
  },
  {
    to: "/academy/progress",
    label: "Ma progression",
    text: "Leçons, quiz, exercices et badges.",
    icon: <LineChart size={18} aria-hidden="true" />,
  },
];

/**
 * La colonne d'aide de l'Académie (EXT-09, EXT-239 § 4.8) : « Besoin d'une explication ? ». Un mot
 * de vocabulaire, le glossaire répond ici ; une question plus large, Dali s'ouvre à côté, avec ses
 * suggestions pour cette page. Puis les autres espaces de la formation, chacun dit en une ligne,
 * pour qui peut les ouvrir. À droite sur grand écran ; sous les parcours ailleurs.
 */
export function AcademyAside() {
  const canOpen = useCanOpen();
  const setDaliOpen = useDaliPanelStore((state) => state.setOpen);
  return (
    <aside aria-label="Aide et ressources" className="flex flex-col gap-6 xl:self-start">
      <div className="flex flex-col gap-3">
        <AssistantCard isStacked />
        <div className="flex flex-col items-start gap-2 rounded-card border border-border bg-surface-1 p-4">
          <p className="text-sm text-text">
            Une question plus large, sur une leçon ou un concept ? Demandez à Dali.
          </p>
          <button
            type="button"
            onClick={() => {
              setDaliOpen(true);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-field border border-border px-3 text-sm text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <MessageCircleQuestion size={16} aria-hidden="true" className="text-accent-text" />
            Ouvrir Dali
          </button>
        </div>
      </div>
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
