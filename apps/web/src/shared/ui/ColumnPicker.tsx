import { Columns3 } from "lucide-react";
import { Popover } from "radix-ui";

import { buttonClassNames } from "./button-styles";

interface PickableColumn {
  key: string;
  header: string;
  isRequired?: boolean;
}

interface ColumnPickerProps {
  columns: PickableColumn[];
  visibleColumns: string[];
  onChange: (visibleColumns: string[]) => void;
}

/**
 * Choix des colonnes d'un tableau (refonte 2, ADR-022 D11) : une liste de cases à cocher. Les
 * colonnes qui disent de quelle ligne il s'agit restent toujours affichées.
 */
export function ColumnPicker({ columns, visibleColumns, onChange }: ColumnPickerProps) {
  const optional = columns.filter((column) => column.isRequired !== true);
  const shownCount = optional.filter((column) => visibleColumns.includes(column.key)).length;
  return (
    <Popover.Root modal>
      <Popover.Trigger title="Colonnes" className={buttonClassNames("secondary", "sm")}>
        <Columns3 size={18} aria-hidden="true" />
        <span className="max-2xl:sr-only">
          Colonnes ({shownCount}/{optional.length})
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 w-64 max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 font-medium">Colonnes affichées</legend>
            {optional.map((column) => {
              const isChecked = visibleColumns.includes(column.key);
              return (
                <label key={column.key} className="flex min-h-8 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {
                      onChange(
                        isChecked
                          ? visibleColumns.filter((key) => key !== column.key)
                          : columns
                              .map((item) => item.key)
                              .filter((key) => key === column.key || visibleColumns.includes(key)),
                      );
                    }}
                    className="size-4 accent-[var(--accent)]"
                  />
                  {column.header}
                </label>
              );
            })}
          </fieldset>
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
