import { useId } from "react";

/** Un choix d'une question : toute la ligne se touche, les flèches passent de l'un à l'autre. */
export function PlacementChoice({
  name,
  label,
  isChecked,
  onChoose,
}: {
  name: string;
  label: string;
  isChecked: boolean;
  onChoose: () => void;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field border border-border px-3 py-2 text-text hover:bg-surface-2 has-[:checked]:border-accent has-[:checked]:bg-surface-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
    >
      <input
        id={id}
        type="radio"
        name={name}
        checked={isChecked}
        onChange={onChoose}
        className="size-4 shrink-0 accent-[var(--accent)]"
      />
      {label}
    </label>
  );
}
