import { type FocusEventHandler, type Ref, useId, useState } from "react";

import { formatDateValue, maskDateText, parseDateText } from "@/shared/lib/date-input";
import type { GlossaryCode } from "@/shared/lib/glossary";

import { TextField } from "./TextField";

interface DateFieldProps {
  label: string;
  /** « aaaa-mm-jj », ou « aaaa-mm-jjThh:mm » avec l'heure ; « » pour aucune date. */
  value: string;
  /** Appelé avec une date complète et réelle, ou « » quand le champ est vidé. */
  onValueChange: (value: string) => void;
  /** Avec l'heure (« jj/mm/aaaa hh:mm »), comme un champ « datetime-local ». */
  hasTime?: boolean;
  /** Bornes, au format de la valeur : une date hors bornes est signalée. */
  min?: string | undefined;
  max?: string | undefined;
  hint?: string;
  error?: string | undefined;
  glossaryCode?: GlossaryCode;
  name?: string;
  disabled?: boolean | undefined;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Champ de date au format français, « jj/mm/aaaa », quelle que soit la langue du navigateur
 * (EXT-243, A.2 n° 10, ADR-110). Un champ de date du navigateur suit sa langue : le jury voyait
 * « dd/mm/yyyy ». On tape les chiffres, les barres se posent seules ; la valeur rendue reste celle
 * d'un champ de date du navigateur, et les formulaires ne changent pas.
 */
export function DateField({
  label,
  value,
  onValueChange,
  hasTime = false,
  min,
  max,
  hint,
  error,
  glossaryCode,
  name,
  disabled,
  onBlur,
  ref,
}: DateFieldProps) {
  const formatId = `${useId()}-format`;
  const [text, setText] = useState(() => formatDateValue(value, hasTime));
  const [shownValue, setShownValue] = useState(value);
  const [isLeft, setIsLeft] = useState(false);
  // Une valeur changée de l'extérieur (filtres effacés, formulaire remis à zéro) se réaffiche
  if (value !== shownValue) {
    setShownValue(value);
    if (parseDateText(text, hasTime) !== value) {
      setText(formatDateValue(value, hasTime));
    }
  }
  const format = hasTime ? "jj/mm/aaaa hh:mm" : "jj/mm/aaaa";
  const parsed = parseDateText(text, hasTime);
  const ownError =
    text === "" || !isLeft
      ? undefined
      : parsed === null
        ? `Date incomplète ou inexistante : ${format}.`
        : min !== undefined && parsed < min
          ? `Au plus tôt le ${formatDateValue(min, hasTime)}.`
          : max !== undefined && parsed > max
            ? `Au plus tard le ${formatDateValue(max, hasTime)}.`
            : undefined;
  return (
    // Positionné : le texte pour lecteurs d'écran (en absolu) reste dans le champ (R-31, ADR-109 D23)
    <div className="relative min-w-0">
      <TextField
        ref={ref}
        label={label}
        name={name}
        disabled={disabled}
        {...(glossaryCode === undefined ? {} : { glossaryCode })}
        {...(hint === undefined ? {} : { hint })}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={format}
        value={text}
        maxLength={format.length}
        aria-describedby={formatId}
        error={error ?? ownError}
        onChange={(event) => {
          const next = maskDateText(event.target.value, hasTime);
          setText(next);
          setIsLeft(false);
          if (next === "") {
            onValueChange("");
            return;
          }
          const nextValue = parseDateText(next, hasTime);
          if (nextValue !== null) {
            onValueChange(nextValue);
          }
        }}
        onBlur={(event) => {
          setIsLeft(true);
          onBlur?.(event);
        }}
      />
      <span id={formatId} className="sr-only">
        Format {hasTime ? "jour, mois, année, puis heure et minutes" : "jour, mois, année"}.
      </span>
    </div>
  );
}
