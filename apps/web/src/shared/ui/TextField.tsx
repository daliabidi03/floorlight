import { type InputHTMLAttributes, type ReactNode, type Ref, useId } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { TermLabel } from "./TermLabel";

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Terme financier du libellé : bulle « C'est quoi ? » à côté (EXT-08). */
  glossaryCode?: GlossaryCode;
  /** Aide affichée sous le champ (ex. « 12 caractères au moins »). */
  hint?: string;
  /** Classes de l'aide : « [@media(max-height:760px)]:sr-only » la garde pour les lecteurs d'écran seuls. */
  hintClassName?: string;
  /** Message d'erreur : le champ est alors marqué invalide et l'erreur annoncée. */
  error?: string | undefined;
  /** Libellé lu par les lecteurs d'écran seulement : pour un champ de recherche que tout désigne. */
  isLabelHidden?: boolean;
  /** Un bouton posé dans le champ, à droite, centré sur lui quel que soit le libellé au-dessus. */
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

// 16 px sur téléphone (Safari ne zoome pas sur le champ), 14 px dès 640 px : la taille du texte
// d'interface autour, plus de listes déroulantes qui crient (EXT-241, partie D). Hauteur en jeton :
// 44 px dans la partie publique, 36 px dans l'application (EXT-242, ADR-109 D16)
export const FIELD_CLASSES =
  "min-h-(--field-height) w-full rounded-field border bg-surface-1 px-3 text-input sm:text-sm text-text placeholder:text-text-muted " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Champ de saisie avec libellé, aide et erreur reliés au champ pour les lecteurs d'écran (docs/02 §8). */
export function TextField({
  label,
  glossaryCode,
  hint,
  hintClassName,
  error,
  isLabelHidden = false,
  trailing,
  className,
  ref,
  "aria-describedby": describedElsewhere,
  ...inputProps
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-aide`;
  const errorId = `${id}-erreur`;
  // Une aide posée hors du champ (règle commune à deux champs) s'ajoute à la sienne et à l'erreur
  const describedBy = [
    describedElsewhere ?? null,
    hint === undefined ? null : hintId,
    error === undefined ? null : errorId,
  ]
    .filter((value) => value !== null)
    .join(" ");
  return (
    <div className={classNames("flex flex-col gap-1", className)}>
      <span className={isLabelHidden ? "sr-only" : "inline-flex items-center gap-1"}>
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
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={describedBy === "" ? undefined : describedBy}
          className={classNames(
            FIELD_CLASSES,
            error === undefined ? "border-field-border" : "border-loss",
            trailing !== undefined && "pr-12",
          )}
          {...inputProps}
        />
        {trailing !== undefined && (
          <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>
        )}
      </div>
      {hint !== undefined && (
        <p id={hintId} className={classNames("text-xs text-text-muted", hintClassName)}>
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
