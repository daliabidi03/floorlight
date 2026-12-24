import { type Ref, type TextareaHTMLAttributes, useId } from "react";

import { classNames } from "@/shared/lib/class-names";

import { FIELD_CLASSES } from "./TextField";

export interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  /** Aide affichée sous le champ (ex. « 1 000 caractères au plus »). */
  hint?: string;
  /** Message d'erreur : le champ est alors marqué invalide et l'erreur annoncée. */
  error?: string | undefined;
  ref?: Ref<HTMLTextAreaElement>;
}

/** Texte sur plusieurs lignes, avec libellé, aide et erreur reliés au champ (docs/02 §8). */
export function TextAreaField({
  label,
  hint,
  error,
  className,
  ref,
  rows = 4,
  ...textAreaProps
}: TextAreaFieldProps) {
  const id = useId();
  const hintId = `${id}-aide`;
  const errorId = `${id}-erreur`;
  const describedBy = [hint === undefined ? null : hintId, error === undefined ? null : errorId]
    .filter((value) => value !== null)
    .join(" ");
  return (
    <div className={classNames("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
      </label>
      <textarea
        id={id}
        ref={ref}
        rows={rows}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy === "" ? undefined : describedBy}
        className={classNames(
          FIELD_CLASSES,
          "py-2",
          error === undefined ? "border-field-border" : "border-loss",
        )}
        {...textAreaProps}
      />
      {hint !== undefined && (
        <p id={hintId} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className="text-sm text-loss-text">
          {error}
        </p>
      )}
    </div>
  );
}
