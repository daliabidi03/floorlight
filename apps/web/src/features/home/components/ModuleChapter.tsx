import type { ReactNode } from "react";

import { Stagger, StaggerItem } from "@/shared/ui/motion/Stagger";

import type { ChapterId } from "../utils/chapters";
import { HomeChapter } from "./HomeChapter";

interface ModuleChapterProps {
  id: ChapterId;
  lead: ReactNode;
  takeaway: ReactNode;
  /** Ce que le module fait, une capacité par ligne. */
  capabilities: string[];
}

/** Un chapitre qui présente un module sans démonstration publique : ce qu'il fait, ligne par ligne. */
export function ModuleChapter({ id, lead, takeaway, capabilities }: ModuleChapterProps) {
  return (
    <HomeChapter id={id} lead={lead} takeaway={takeaway}>
      <Stagger isOnView as="ul" className="flex flex-col divide-y divide-border">
        {capabilities.map((capability) => (
          <StaggerItem as="li" key={capability} className="py-3 text-sm">
            {capability}
          </StaggerItem>
        ))}
      </Stagger>
    </HomeChapter>
  );
}
