import { ChevronDown } from "lucide-react";
import { type Ref, type SelectHTMLAttributes, useId } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { TermLabel } from "./TermLabel";
import { FIELD_CLASSES } from "./TextField";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  /** Terme financier du libellé : bulle « C'est quoi ? » à côté (EXT-08). */
  glossaryCode?: GlossaryCode;
  options: SelectOption[];
  /** Message d'erreur : la liste est alors marquée invalide et l'erreur annoncée. */
  error?: string | undefined;
  ref?: Ref<HTMLSelectElement>;
  /** Le libellé lu par les lecteurs d'écran seulement, quand la ligne le dit déjà (EXT-243). */
  isLabelHidden?: boolean;
}

/** Liste déroulante native (accessible au clavier et sur mobile sans effort) avec son libellé. */
export function SelectField({
  label,
  glossaryCode,
  options,
  error,
  className,
  ref,
  isLabelHidden = false,
  ...selectProps
}: SelectFieldProps) {
  const id = useId();
  const errorId = `${id}-erreur`;
  return (
    <div className={classNames("flex flex-col gap-1", className)}>
      <span className={classNames("inline-flex items-center gap-1", isLabelHidden && "sr-only")}>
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
      <div className="relative min-w-0">
        <select
          id={id}
          ref={ref}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : errorId}
          // min-w-0 : une option très longue (ex. un fuseau horaire) n'élargit jamais la page
          className={classNames(
            FIELD_CLASSES,
            "min-w-0 cursor-pointer appearance-none truncate pr-10",
            error === undefined ? "border-field-border" : "border-loss",
          )}
          {...selectProps}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-text-muted"
        />
      </div>
      {error !== undefined && (
        <p id={errorId} className="text-sm text-loss-text">
          {error}
        </p>
      )}
    </div>
  );
}
