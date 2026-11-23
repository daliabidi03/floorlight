import { ChevronDown } from "lucide-react";
import { Collapsible } from "radix-ui";
import type { ReactNode } from "react";

interface CollapsibleSectionProps {
  /** Numéro de l'étape (« 1 »), affiché devant le titre. */
  step: number;
  title: string;
  /** Ce qui est choisi, en une ligne : lisible quand la section est repliée. */
  summary: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}

/**
 * Une section de formulaire repliable (B3, ADR-022 D14) : son numéro, son titre et, repliée, le
 * résumé de ce qui est choisi. Le bouton du titre dit si la section est ouverte (Radix).
 */
export function CollapsibleSection({
  step,
  title,
  summary,
  isOpen,
  onOpenChange,
  children,
}: CollapsibleSectionProps) {
  return (
    <Collapsible.Root
      open={isOpen}
      onOpenChange={onOpenChange}
      // Des étapes séparées d'un filet, sans boîte (ADR-104 D7) : dans une colonne étroite, deux cadres
      // imbriqués coupaient le texte mot à mot
      className="border-t border-border first:border-t-0"
    >
      <h3 className="text-base">
        <Collapsible.Trigger className="flex w-full items-start gap-3 rounded-field px-1 py-3.5 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          {/* Les espaces entre les parties : le nom lu est « 1 Stratégies, 4 sur 6 : … » */}
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-accent font-numeric text-xs text-accent-text">
            {step}
          </span>{" "}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold text-text">{title}</span>
            <span className="sr-only">,</span>{" "}
            {/* Ouverte, la section montre ses champs : le résumé ne reste que dans le nom lu */}
            <span className={isOpen ? "sr-only" : "truncate text-sm font-normal text-text-muted"}>
              {summary}
            </span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={
              isOpen ? "mt-0.5 rotate-180 transition-transform" : "mt-0.5 transition-transform"
            }
          />
        </Collapsible.Trigger>
      </h3>
      <Collapsible.Content className="flex flex-col gap-4 px-1 pb-5">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
