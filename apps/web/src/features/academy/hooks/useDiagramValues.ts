import { useState } from "react";

/**
 * Les valeurs des curseurs d'un schéma et sa variante (call ou put, sens d'un ordre…), parties de
 * celles de la leçon (ADR-023 D4). Elles restent tant que la leçon est ouverte ; « Revenir à
 * l'exemple » remet celles de la leçon.
 */
export function useDiagramValues<Variant extends string>(
  parameters: Record<string, number>,
  initialVariant: Variant | null = null,
) {
  const [values, setValues] = useState(parameters);
  const [variant, setVariant] = useState(initialVariant);
  return {
    values,
    setValue: (name: string, value: number) => {
      setValues((current) => ({ ...current, [name]: value }));
    },
    variant,
    setVariant,
    reset: () => {
      setValues(parameters);
      setVariant(initialVariant);
    },
    isChanged:
      variant !== initialVariant ||
      Object.keys(parameters).some((name) => values[name] !== parameters[name]),
  };
}
