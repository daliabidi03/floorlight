import { SlidersHorizontal } from "lucide-react";
import { type ReactNode, useState } from "react";

import { type ItemLabels, seeResultsLabel } from "@/shared/lib/counted-name";

import { Button } from "./Button";
import { Modal } from "./Modal";

interface FiltersDialogProps {
  title: string;
  description: string;
  /** Nombre de filtres choisis dans la fenêtre, rappelé sur le bouton qui l'ouvre. */
  activeCount: number;
  /** Nombre de résultats avec les filtres choisis (null tant qu'il n'est pas connu). */
  resultCount: number | null;
  resultLabels: ItemLabels;
  /** Retire les filtres de la fenêtre, pas la recherche ni les filtres restés dehors. */
  onClear: () => void;
  children: ReactNode;
}

/**
 * Fenêtre « Filtres » (B3, ADR-022 D14) : le bouton qui l'ouvre dit combien de filtres sont
 * choisis ; la liste suit derrière à chaque choix, et le bouton du bas dit combien de résultats
 * on va voir. Marchés, actualités et tableaux d'administration s'en servent tous.
 */
export function FiltersDialog({
  title,
  description,
  activeCount,
  resultCount,
  resultLabels,
  onClear,
  children,
}: FiltersDialogProps) {
  const [isOpen, setOpen] = useState(false);
  return (
    <Modal
      open={isOpen}
      onOpenChange={setOpen}
      isWide
      title={title}
      description={description}
      trigger={
        <Button
          variant="secondary"
          icon={<SlidersHorizontal size={16} aria-hidden="true" />}
          className="shrink-0 self-start sm:self-auto"
        >
          Filtres{activeCount > 0 ? ` (${String(activeCount)})` : ""}
        </Button>
      }
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            disabled={activeCount === 0}
            onClick={onClear}
            className="mr-auto"
          >
            Effacer ces filtres
          </Button>
          <Button
            type="button"
            onClick={() => {
              setOpen(false);
            }}
          >
            {seeResultsLabel(resultCount, resultLabels)}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>
    </Modal>
  );
}
