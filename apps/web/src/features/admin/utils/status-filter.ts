/** Filtre des listes d'administration : éléments actifs, archivés, ou tous. */
export type StatusFilter = "active" | "archived" | "all";

export const STATUS_FILTER_OPTIONS: {
  value: StatusFilter;
  label: string;
  accessibleName: string;
}[] = [
  { value: "active", label: "Actifs", accessibleName: "Actifs" },
  { value: "archived", label: "Archivés", accessibleName: "Archivés" },
  { value: "all", label: "Tous", accessibleName: "Tous" },
];

export function matchesStatus(isActive: boolean, status: StatusFilter): boolean {
  return status === "all" || (status === "active" ? isActive : !isActive);
}
