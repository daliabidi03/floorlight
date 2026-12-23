import { Bookmark, Trash2 } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";

import type { ListMySavedViewsScreen } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { buttonClassNames } from "@/shared/ui/button-styles";
import { TextField } from "@/shared/ui/TextField";
import { useToastStore } from "@/shared/ui/toast-store";

import { useSavedViews } from "../hooks/useSavedViews";

interface SavedViewsMenuProps {
  screen: ListMySavedViewsScreen;
  /** L'état actuel de l'écran, enregistré sous un nom. */
  current: Record<string, unknown>;
  /** Applique une vue ; faux si elle ne correspond plus à l'écran. */
  onApply: (state: unknown) => boolean;
}

const MAX_NAME_LENGTH = 60;

/**
 * Vues enregistrées d'un écran d'administration (refonte 2, ADR-022 D11) : appliquer une vue,
 * enregistrer l'état actuel (filtres, tri, colonnes) sous un nom, effacer une vue.
 */
export function SavedViewsMenu({ screen, current, onApply }: SavedViewsMenuProps) {
  const savedViews = useSavedViews(screen);
  const notify = useToastStore((state) => state.notify);
  const [name, setName] = useState("");
  const [isOpen, setOpen] = useState(false);
  const saveProblem = savedViews.saveError === null ? null : toProblem(savedViews.saveError).detail;
  return (
    <Popover.Root modal open={isOpen} onOpenChange={setOpen}>
      <Popover.Trigger title="Vues enregistrées" className={buttonClassNames("secondary", "sm")}>
        <Bookmark size={18} aria-hidden="true" />
        <span className="max-2xl:sr-only">Vues ({savedViews.views.length})</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 flex w-80 max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto flex-col gap-3 rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <p className="font-medium">Vues enregistrées</p>
          {savedViews.views.length === 0 ? (
            <p className="text-text-muted">
              Aucune vue : choisissez des filtres, un tri et des colonnes, puis enregistrez-les ici.
            </p>
          ) : (
            <ul aria-label="Mes vues" className="flex flex-col gap-1">
              {savedViews.views.map((view) => (
                <li key={view.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (onApply(view.state)) {
                        setOpen(false);
                      } else {
                        notify({
                          tone: "warning",
                          title: "Vue périmée",
                          description: `« ${view.name} » ne correspond plus à cet écran : effacez-la et enregistrez-en une nouvelle.`,
                        });
                      }
                    }}
                    className="min-h-10 flex-1 truncate rounded-field px-2 text-left hover:bg-surface-1"
                  >
                    {view.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Effacer la vue « ${view.name} »`}
                    onClick={() => {
                      savedViews.remove(view.id);
                    }}
                    className="inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:text-loss-text"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              savedViews.save(name.trim(), current, () => {
                notify({ tone: "success", title: "Vue enregistrée", description: name.trim() });
                setName("");
              });
            }}
            className="flex flex-col gap-2 border-t border-border pt-3"
          >
            <TextField
              label="Enregistrer la vue actuelle sous le nom"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              onChange={(event) => {
                setName(event.target.value);
              }}
              {...(saveProblem === null ? {} : { error: saveProblem })}
            />
            <Button
              type="submit"
              size="sm"
              disabled={name.trim() === "" || savedViews.isSaving}
              className="self-end"
            >
              Enregistrer
            </Button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
