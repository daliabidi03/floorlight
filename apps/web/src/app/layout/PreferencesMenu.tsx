import { Settings2 } from "lucide-react";
import { Popover } from "radix-ui";

import {
  type InterfaceMode,
  type Palette,
  type Theme,
  usePreferencesStore,
} from "@/shared/lib/preferences-store";

interface Choice<Value extends string> {
  value: Value;
  label: string;
}

function ChoiceGroup<Value extends string>({
  legend,
  name,
  choices,
  selected,
  onSelect,
}: {
  legend: string;
  name: string;
  choices: Choice<Value>[];
  selected: Value;
  onSelect: (value: Value) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-xs font-medium tracking-wide text-text-muted uppercase">
        {legend}
      </legend>
      {choices.map((choice) => (
        <label
          key={choice.value}
          className="flex min-h-10 cursor-pointer items-center gap-2 text-sm"
        >
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={selected === choice.value}
            onChange={() => {
              onSelect(choice.value);
            }}
            className="size-4 accent-[var(--accent)]"
          />
          {choice.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Préférences d'affichage : thème, palette pour daltoniens, Mode Découverte / Pro (NFR-04, EXT-08). */
export function PreferencesMenu() {
  const { theme, palette, interfaceMode, setTheme, setPalette, setInterfaceMode } =
    usePreferencesStore();
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Préférences d'affichage"
        className="inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <Settings2 size={18} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 flex w-64 flex-col gap-4 rounded-card border border-border bg-surface-1 p-4 text-text"
        >
          <ChoiceGroup<Theme>
            legend="Thème"
            name="theme"
            choices={[
              { value: "dark", label: "Sombre" },
              { value: "light", label: "Clair" },
            ]}
            selected={theme}
            onSelect={setTheme}
          />
          <ChoiceGroup<Palette>
            legend="Couleurs gain / perte"
            name="palette"
            choices={[
              { value: "standard", label: "Standard (vert / rouge)" },
              { value: "colorblind", label: "Daltonien (bleu / orange)" },
            ]}
            selected={palette}
            onSelect={setPalette}
          />
          <ChoiceGroup<InterfaceMode>
            legend="Mode"
            name="interface-mode"
            choices={[
              { value: "discovery", label: "Découverte (guidé)" },
              { value: "pro", label: "Pro (dense)" },
            ]}
            selected={interfaceMode}
            onSelect={setInterfaceMode}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
