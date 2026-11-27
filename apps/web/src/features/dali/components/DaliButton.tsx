import { Sparkles } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect } from "react";

import { useDaliPanelStore } from "../hooks/dali-panel-store";
import { DaliChat } from "./DaliChat";

/**
 * Dali, l'assistant du site (EXT-84, EXT-103) : son icône dans la barre du haut ouvre la
 * conversation. Il comprend le français, l'anglais et la derja, répond avec nos contenus, cite
 * toujours sa source, dit quand il ne sait pas, et ne donne jamais de conseil en investissement.
 * Chaque conversation est gardée (EXT-116) : « Mes conversations » les liste, pour les reprendre,
 * les renommer, les exporter ou les supprimer ; « Nouvelle conversation » en commence une autre.
 */
export function DaliButton() {
  const isOpen = useDaliPanelStore((state) => state.isOpen);
  const setOpen = useDaliPanelStore((state) => state.setOpen);
  // Le panneau ne reste pas ouvert d'une session à l'autre : il se ferme avec la barre du haut
  useEffect(
    () => () => {
      setOpen(false);
    },
    [setOpen],
  );
  return (
    <Popover.Root open={isOpen} onOpenChange={setOpen}>
      {/* L'action IA, distincte du bouton principal (image 5) : contour et étincelle violets, la
          couleur de l'IA dans tout le terminal (ADR-096). Le nom « Dali » se lit dès que la barre
          du haut a 64 rem (un écran de 1 280 px, AUD-17), la phrase entière dès 88 rem ; le nom
          accessible reste « Demander à Dali », qui contient le mot visible (WCAG 2.5.3) */}
      <Popover.Trigger
        aria-label="Demander à Dali"
        className="inline-flex h-(--control-sm) min-w-(--control-sm) items-center justify-center gap-2 rounded-field border border-ai/45 bg-ai/10 text-sm font-medium text-text hover:border-ai/70 hover:bg-ai/15 sm:h-(--control-md) sm:min-w-10 @min-[64rem]:px-3"
      >
        <Sparkles size={16} aria-hidden="true" className="shrink-0 text-ai-text" />
        <span aria-hidden="true" className="hidden @min-[64rem]:inline">
          <span className="hidden @min-[88rem]:inline">Demander à </span>Dali
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          aria-label="Dali, l'assistant du site"
          className="z-50 flex max-h-[min(36rem,80vh)] w-[min(26rem,calc(100vw-1rem))] flex-col rounded-card border border-border bg-surface-1 text-text"
        >
          <DaliChat />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
