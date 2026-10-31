import { Toggle } from "radix-ui";

import { countedName } from "@/shared/lib/counted-name";

import { FilterCount } from "./FilterCount";

interface TogglePillProps {
  label: string;
  count: number | null;
  isPressed: boolean;
  onChange: (isPressed: boolean) => void;
}

/** Filtre qui s'active ou se retire d'un clic (« Ouvert maintenant »), avec son nombre. */
export function TogglePill({ label, count, isPressed, onChange }: TogglePillProps) {
  return (
    <Toggle.Root
      pressed={isPressed}
      onPressedChange={onChange}
      aria-label={countedName(label, count)}
      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-border px-3 text-sm whitespace-nowrap text-text-muted transition-colors duration-[var(--duration-fast)] hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=on]:border-text data-[state=on]:bg-text data-[state=on]:text-bg motion-reduce:transition-none"
    >
      {label}
      <FilterCount count={count} />
    </Toggle.Root>
  );
}
