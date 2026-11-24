import { classNames } from "@/shared/lib/class-names";

import type { DataTableColumn } from "./DataTable";

interface DataTableCardsProps<Row> {
  caption: string;
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowId: (row: Row) => string;
}

/**
 * Les lignes d'un tableau en cartes, sur un téléphone : la première colonne en titre, chacune des
 * autres en libellé et valeur. Tout se lit sans défiler de côté.
 */
export function DataTableCards<Row>({
  caption,
  columns,
  rows,
  getRowId,
}: DataTableCardsProps<Row>) {
  const [titleColumn, ...restColumns] = columns;
  // Une colonne d'action au titre caché (une flèche « voir ») se place à droite du titre
  const actionColumns = restColumns.filter((column) => column.isHeaderVisuallyHidden === true);
  const otherColumns = restColumns.filter((column) => column.isHeaderVisuallyHidden !== true);
  return (
    <ul aria-label={caption} className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={getRowId(row)} className="rounded-card surface-glass border p-4">
          {titleColumn !== undefined && (
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1 text-sm font-medium text-text">
                {titleColumn.render(row)}
              </div>
              {actionColumns.map((column) => (
                <div key={column.key} className="shrink-0">
                  {column.render(row)}
                </div>
              ))}
            </div>
          )}
          {otherColumns.length > 0 && (
            <dl className="mt-3 flex flex-col gap-2 border-t border-border pt-3 text-sm">
              {otherColumns.map((column) => (
                <div
                  key={column.key}
                  className={
                    column.isSentence === true
                      ? "flex flex-col gap-1"
                      : "flex items-baseline justify-between gap-4"
                  }
                >
                  <dt className="text-text-muted">{column.header}</dt>
                  <dd
                    className={classNames(
                      "min-w-0 text-text",
                      column.isSentence !== true && "text-right",
                      column.isNumeric === true && "font-numeric",
                    )}
                  >
                    {column.render(row)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </li>
      ))}
    </ul>
  );
}
