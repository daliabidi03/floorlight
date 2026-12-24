import { type KeyboardEvent, type Ref, useId, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { type ComboboxOption, matchingOptions } from "./combobox-options";
import { TermLabel } from "./TermLabel";
import { FIELD_CLASSES } from "./TextField";

interface ComboboxFieldProps {
  label: string;
  /** Terme financier du libellé : bulle « C'est quoi ? » à côté (EXT-08). */
  glossaryCode?: GlossaryCode;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Message quand la saisie ne trouve rien. */
  emptyMessage: string;
  error?: string | undefined;
  ref?: Ref<HTMLInputElement>;
}

/** Assez de propositions pour choisir, assez peu pour ne pas défiler. */
const MAX_SUGGESTIONS = 6;

/**
 * Choix d'une valeur dans une longue liste, en tapant quelques lettres (motif « combobox » de
 * WAI-ARIA) : les flèches parcourent les propositions, Entrée en choisit une, Échap referme. Une
 * saisie abandonnée rend la valeur choisie : le champ ne ment jamais sur ce qui est retenu.
 */
export function ComboboxField({
  label,
  glossaryCode,
  options,
  value,
  onChange,
  placeholder,
  emptyMessage,
  error,
  ref,
}: ComboboxFieldProps) {
  const id = useId();
  const listId = `${id}-propositions`;
  const errorId = `${id}-erreur`;
  // null : rien n'est en cours de saisie, le champ montre la valeur choisie
  const [query, setQuery] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const suggestions = matchingOptions(options, query ?? "", MAX_SUGGESTIONS);
  const isListShown = isOpen && suggestions.length > 0;
  const selectedLabel = options.find((option) => option.value === value)?.label ?? "";

  function close() {
    setQuery(null);
    setOpen(false);
    setActiveIndex(0);
  }

  function choose(option: ComboboxOption) {
    onChange(option.value);
    close();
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
      // Entrée choisit la proposition : elle n'envoie pas le formulaire qui entoure le champ
      event.preventDefault();
      const option = suggestions[activeIndex];
      if (option !== undefined) {
        choose(option);
      }
    } else if (event.key === "Escape") {
      close();
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="inline-flex items-center gap-1">
        {glossaryCode === undefined ? (
          <label htmlFor={id} className="text-sm font-medium text-text">
            {label}
          </label>
        ) : (
          <TermLabel label={label} code={glossaryCode}>
            <label htmlFor={id} className="text-sm font-medium text-text">
              {label}
            </label>
          </TermLabel>
        )}
      </span>
      <div className="relative">
        <input
          id={id}
          ref={ref}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={isListShown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : errorId}
          {...(isListShown ? { "aria-activedescendant": `${listId}-${String(activeIndex)}` } : {})}
          value={query ?? selectedLabel}
          placeholder={placeholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={(event) => {
            // Tout le texte est sélectionné : la première lettre tapée remplace l'ancien choix
            event.target.select();
            setOpen(true);
          }}
          onBlur={close}
          onKeyDown={onKeyDown}
          className={classNames(
            FIELD_CLASSES,
            error === undefined ? "border-field-border" : "border-loss",
          )}
        />
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} : propositions`}
          hidden={!isListShown}
          className="absolute inset-x-0 top-full z-20 mt-1 rounded-field border border-border bg-surface-2 p-1 shadow-lg"
        >
          {suggestions.map((option, index) => (
            <li
              key={option.value}
              id={`${listId}-${String(index)}`}
              role="option"
              aria-selected={option.value === value}
              // La souris choisit sans retirer le focus du champ
              onMouseDown={(event) => {
                event.preventDefault();
                choose(option);
              }}
              onMouseEnter={() => {
                setActiveIndex(index);
              }}
              className={classNames(
                "flex min-h-(--control-md) cursor-pointer items-center justify-between gap-3 rounded-field px-2 py-1.5 text-sm",
                index === activeIndex ? "bg-surface-1 text-text" : "text-text-muted",
              )}
            >
              <span className="min-w-0 truncate">{option.label}</span>
              {option.detail !== undefined && (
                <span className="shrink-0 text-text-muted">{option.detail}</span>
              )}
            </li>
          ))}
        </ul>
        {isOpen && suggestions.length === 0 && (
          <p
            role="status"
            className="absolute inset-x-0 top-full z-20 mt-1 rounded-field border border-border bg-surface-2 p-3 text-sm text-text-muted"
          >
            {emptyMessage}
          </p>
        )}
      </div>
      {error !== undefined && (
        <p id={errorId} className="text-sm text-loss-text">
          {error}
        </p>
      )}
    </div>
  );
}
