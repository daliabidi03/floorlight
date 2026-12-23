import { MessageCircleQuestion } from "lucide-react";

import { useDaliPanelStore } from "../hooks/dali-panel-store";

/**
 * « Dali », dans l'en-tête de chaque page (EXT-119) : ouvre le panneau de Dali, qui propose trois
 * questions sur cette page. Un mot visible ; le nom complet est lu par les lecteurs d'écran.
 */
export function DaliPageButton() {
  const setOpen = useDaliPanelStore((state) => state.setOpen);
  return (
    <button
      type="button"
      data-dali-page-button=""
      onClick={() => {
        setOpen(true);
      }}
      // Sur un téléphone, l'icône de Dali est déjà dans la barre du haut : pas une ligne de plus ici
      className="inline-flex min-h-(--control-sm) shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-sm text-text-muted hover:border-accent hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:hidden"
    >
      <MessageCircleQuestion size={16} aria-hidden="true" />
      <span aria-hidden="true">Dali</span>
      <span className="sr-only">Interroger Dali sur cette page</span>
    </button>
  );
}
