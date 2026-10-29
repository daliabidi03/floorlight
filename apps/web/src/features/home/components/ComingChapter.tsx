import type { ReactNode } from "react";

import { Stagger, StaggerItem } from "@/shared/ui/motion/Stagger";

import type { ChapterId } from "../utils/chapters";
import { HomeChapter } from "./HomeChapter";

interface ComingChapterProps {
  id: ChapterId;
  /** Phase du plan (PROMPTS.md) qui livrera le module. */
  phase: string;
  lead: ReactNode;
  takeaway: ReactNode;
  /** Ce que le module fera, une capacité par ligne. */
  capabilities: string[];
}

/**
 * Chapitre d'un module pas encore construit (ADR-015 D1) : annoncé « à venir » avec sa phase et ce
 * qu'il fera. Aucune démonstration ni aucun résultat avant qu'il existe.
 */
export function ComingChapter({ id, phase, lead, takeaway, capabilities }: ComingChapterProps) {
  return (
    <HomeChapter id={id} lead={lead} takeaway={takeaway}>
      <div className="rounded-card border border-dashed border-border p-6">
        <p className="inline-flex items-center gap-2 rounded-field border border-border px-2.5 py-1 font-numeric text-xs tracking-widest text-text-muted uppercase">
          À venir · {phase}
        </p>
        <p className="mt-4 text-sm text-text-muted">
          Ce module n'est pas encore construit : rien n'est simulé ici à sa place. Voici ce qu'il
          fera.
        </p>
        <Stagger isOnView as="ul" className="mt-4 flex flex-col divide-y divide-border">
          {capabilities.map((capability, index) => (
            <StaggerItem as="li" key={capability} className="flex gap-4 py-3">
              <span aria-hidden="true" className="font-numeric text-xs text-accent-text">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="text-sm">{capability}</span>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </HomeChapter>
  );
}
