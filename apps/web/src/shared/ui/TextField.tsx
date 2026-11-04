import { type InputHTMLAttributes, type Ref, useId } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { InfoBubble } from "./InfoBubble";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Terme financier du libellé : bulle « C'est quoi ? » à côté (EXT-08). */
  glossaryCode?: GlossaryCode;
  /** Aide affichée sous le champ (ex. « 12 caractères au moins »). */
  hint?: string;
  /** Message d'erreur : le champ est alors marqué invalide et l'erreur annoncée. */
  error?: string | undefined;
  /** Libellé lu par les lecteurs d'écran seulement : pour un champ de recherche que tout désigne. */
  isLabelHidden?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export const FIELD_CLASSES =
  "min-h-11 w-full rounded-field border bg-surface-2 px-3 text-base text-text placeholder:text-text-muted " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Champ de saisie avec libellé, aide et erreur reliés au champ pour les lecteurs d'écran (docs/02 §8). */
export function TextField({
  label,
  glossaryCode,
  hint,
  error,
  isLabelHidden = false,
  className,
  ref,
  ...inputProps
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-aide`;
  const errorId = `${id}-erreur`;
  const describedBy = [hint === undefined ? null : hintId, error === undefined ? null : errorId]
    .filter((value) => value !== null)
    .join(" ");
  return (
    <div className={classNames("flex flex-col gap-1", className)}>
      <span className={isLabelHidden ? "sr-only" : "inline-flex items-center gap-1"}>
        <label htmlFor={id} className="text-sm font-medium text-text">
          {label}
        </label>
        {glossaryCode !== undefined && <InfoBubble code={glossaryCode} label={label} />}
      </span>
      <input
        id={id}
        ref={ref}
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={describedBy === "" ? undefined : describedBy}
        className={classNames(FIELD_CLASSES, error === undefined ? "border-border" : "border-loss")}
        {...inputProps}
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
