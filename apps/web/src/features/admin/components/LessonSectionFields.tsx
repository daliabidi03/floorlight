import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { type Control, type UseFormRegister, useFieldArray, useWatch } from "react-hook-form";

import { Button } from "@/shared/ui/Button";
import { SelectField } from "@/shared/ui/SelectField";
import { TextAreaField } from "@/shared/ui/TextAreaField";
import { TextField } from "@/shared/ui/TextField";

import { BLOCK_KIND_LABELS, type LessonFormValues } from "../utils/lesson-content-form";

interface LessonSectionFieldsProps {
  index: number;
  count: number;
  control: Control<LessonFormValues>;
  register: UseFormRegister<LessonFormValues>;
  headingError: string | undefined;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}

/**
 * Une section d'une leçon : son intertitre et ses blocs (ADR-023 D2), dans l'ordre. Un paragraphe
 * ou un « À retenir » a un texte ; une liste, une ligne par élément ; un exemple chiffré, un titre
 * et une étape par ligne. Rien n'est interprété : ni HTML, ni Markdown.
 */
export function LessonSectionFields({
  index,
  count,
  control,
  register,
  headingError,
  onMove,
  onRemove,
}: LessonSectionFieldsProps) {
  const blocks = useFieldArray({ control, name: `sections.${index}.blocks` });
  const kinds = useWatch({ control, name: `sections.${index}.blocks` });
  const number = index + 1;
  return (
    <fieldset className="flex flex-col gap-3 rounded-card border border-border p-4">
      <legend className="px-1 text-sm font-medium">Section {number}</legend>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1">
          <TextField
            label={`Intertitre de la section ${String(number)}`}
            error={headingError}
            {...register(`sections.${index}.heading`)}
          />
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Monter la section ${String(number)}`}
          disabled={index === 0}
          onClick={() => {
            onMove(index, index - 1);
          }}
        >
          <ArrowUp size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Descendre la section ${String(number)}`}
          disabled={index === count - 1}
          onClick={() => {
            onMove(index, index + 1);
          }}
        >
          <ArrowDown size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Trash2 size={16} aria-hidden="true" />}
          aria-label={`Retirer la section ${String(number)}`}
          disabled={count === 1}
          onClick={onRemove}
        >
          Retirer
        </Button>
      </div>
      <ol className="flex flex-col gap-3" aria-label={`Blocs de la section ${String(number)}`}>
        {blocks.fields.map((field, blockIndex) => {
          const kind = kinds[blockIndex]?.kind ?? "PARAGRAPH";
          const label = `bloc ${String(blockIndex + 1)} de la section ${String(number)}`;
          return (
            <li key={field.id} className="flex flex-col gap-2 border-l-2 border-border pl-3">
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-48">
                  <SelectField
                    label={`Sorte du ${label}`}
                    options={Object.entries(BLOCK_KIND_LABELS).map(([value, text]) => ({
                      value,
                      label: text,
                    }))}
                    {...register(`sections.${index}.blocks.${blockIndex}.kind`)}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Retirer le ${label}`}
                  disabled={blocks.fields.length === 1}
                  onClick={() => {
                    blocks.remove(blockIndex);
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
              {kind !== "BULLETS" && (
                <TextAreaField
                  label={kind === "EXAMPLE" ? `Titre de l'exemple (${label})` : `Texte du ${label}`}
                  rows={kind === "EXAMPLE" ? 1 : 3}
                  maxLength={1200}
                  {...register(`sections.${index}.blocks.${blockIndex}.text`)}
                />
              )}
              {(kind === "BULLETS" || kind === "EXAMPLE") && (
                <TextAreaField
                  label={kind === "EXAMPLE" ? `Étapes chiffrées (${label})` : `Éléments (${label})`}
                  hint="Une ligne par élément."
                  rows={4}
                  {...register(`sections.${index}.blocks.${blockIndex}.itemsText`)}
                />
              )}
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        size="sm"
        className="w-fit"
        icon={<Plus size={16} aria-hidden="true" />}
        onClick={() => {
          blocks.append({ kind: "PARAGRAPH", text: "", itemsText: "" });
        }}
      >
        Ajouter un bloc
      </Button>
    </fieldset>
  );
}
