import { type Ref, type SelectHTMLAttributes, useId } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { InfoBubble } from "./InfoBubble";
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
  ref?: Ref<HTMLSelectElement>;
}

/** Liste déroulante native (accessible au clavier et sur mobile sans effort) avec son libellé. */
export function SelectField({
  label,
  glossaryCode,
  options,
  className,
  ref,
  ...selectProps
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className={classNames("flex flex-col gap-1", className)}>
      <span className="inline-flex items-center gap-1">
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
        {glossaryCode !== undefined && <InfoBubble code={glossaryCode} label={label} />}
      </span>
      <select
        id={id}
        ref={ref}
        // min-w-0 : une option très longue (ex. un fuseau horaire) n'élargit jamais la page
        className={classNames(FIELD_CLASSES, "min-w-0 border-border")}
        {...selectProps}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
