/** Assemble des classes CSS en ignorant les valeurs vides : classNames("a", isOn && "b") → "a b". */
export function classNames(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
