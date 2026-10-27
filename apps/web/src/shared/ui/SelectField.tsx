import { type Ref, type SelectHTMLAttributes, useId } from "react";

import { classNames } from "@/shared/lib/class-names";

import { FIELD_CLASSES } from "./TextField";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  ref?: Ref<HTMLSelectElement>;
}

/** Liste déroulante native (accessible au clavier et sur mobile sans effort) avec son libellé. */
export function SelectField({ label, options, className, ref, ...selectProps }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={classNames("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
      </label>
      <select
        id={id}
        ref={ref}
        className={classNames(FIELD_CLASSES, "border-border")}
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
