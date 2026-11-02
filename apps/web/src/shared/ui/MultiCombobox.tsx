import { X } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { normalizeForSearch } from "@/shared/lib/search-text";

export interface ComboboxOption {
  value: string;
  label: string;
}

interface MultiComboboxProps {
  label: string;
  options: ComboboxOption[];
  /** Valeurs choisies, dans l'ordre du choix. */
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  hint?: string;
}

/** Assez de propositions pour choisir, assez peu pour ne pas défiler. */
const MAX_SUGGESTIONS = 8;

/**
 * Choix multiple avec saisie semi-automatique (B3, ADR-022 D14), selon le motif « combobox » de
 * WAI-ARIA : on tape quelques lettres, les flèches parcourent les propositions, Entrée en choisit
 * une, Retour arrière sur un champ vide retire la dernière. Les valeurs choisies sont des
 * pastilles qui se retirent d'un clic.
 */
export function MultiCombobox({
  label,
  options,
  values,
  onChange,
  placeholder,
  hint,
}: MultiComboboxProps) {
  const id = useId();
  const inputId = `${id}-saisie`;
  const listId = `${id}-propositions`;
  const hintId = `${id}-aide`;
  const [text, setText] = useState("");
  const [isOpen, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const needle = normalizeForSearch(text.trim());
  const suggestions = options
    .filter(
      (option) =>
        !values.includes(option.value) &&
        (needle === "" ||
          normalizeForSearch(option.label).includes(needle) ||
          normalizeForSearch(option.value).includes(needle)),
    )
    .slice(0, MAX_SUGGESTIONS);
  const isListShown = isOpen && suggestions.length > 0;
  const labelOf = (value: string) =>
    options.find((option) => option.value === value)?.label ?? value;

  /** Une valeur choisie : les propositions se referment, pour ne rien cacher de ce qui est dessous. */
  function choose(option: ComboboxOption) {
    onChange([...values, option.value]);
    setText("");
    setOpen(false);
    setActiveIndex(0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, suggestions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && isListShown) {
      event.preventDefault();
      const option = suggestions[activeIndex];
      if (option !== undefined) {
        choose(option);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Backspace" && text === "" && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-text">
        {label}
      </label>
      <div className="relative">
        <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-field border border-border bg-surface-2 px-2 py-1 focus-within:outline-2 focus-within:outline-accent">
          {values.length > 0 && (
            <ul aria-label={`${label} : choisis`} className="contents">
              {values.map((value) => (
                <li
                  key={value}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-1 py-0.5 pr-1 pl-2.5 text-sm text-text"
                >
                  {labelOf(value)}
                  <button
                    type="button"
                    aria-label={`Retirer ${labelOf(value)}`}
                    onClick={() => {
                      onChange(values.filter((item) => item !== value));
                    }}
                    className="inline-flex size-6 items-center justify-center rounded-full text-text-muted hover:text-text"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            id={inputId}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-expanded={isListShown}
            aria-controls={listId}
            aria-autocomplete="list"
            {...(hint === undefined ? {} : { "aria-describedby": hintId })}
            {...(isListShown
              ? { "aria-activedescendant": `${listId}-${String(activeIndex)}` }
              : {})}
            value={text}
            placeholder={values.length === 0 ? placeholder : undefined}
            onChange={(event) => {
              setText(event.target.value);
              setOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => {
              setOpen(true);
            }}
            onBlur={() => {
              setOpen(false);
            }}
            onKeyDown={onKeyDown}
            className="min-w-32 flex-1 bg-transparent py-1 text-sm text-text outline-none placeholder:text-text-muted"
          />
        </div>
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} : propositions`}
          hidden={!isListShown}
          className="absolute inset-x-0 top-full z-20 mt-1 flex max-h-72 flex-col overflow-y-auto rounded-card border border-border bg-surface-2 p-1 shadow-lg"
        >
          {suggestions.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${String(index)}`}
              role="option"
              aria-selected={index === activeIndex}
              // La souris choisit sans retirer le focus du champ
              onMouseDown={(event) => {
                event.preventDefault();
                choose(option);
              }}
              onMouseEnter={() => {
                setActiveIndex(index);
              }}
              className={classNames(
                "cursor-pointer rounded-field px-2 py-1.5 text-sm",
                index === activeIndex ? "bg-surface-1 text-text" : "text-text-muted",
              )}
            >
              {option.label}
            </li>
          ))}
        </ul>
      </div>
      {hint !== undefined && (
        <p id={hintId} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
