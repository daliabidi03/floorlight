import { TermLabel } from "@/shared/ui/TermLabel";

import { modelTermOf } from "../utils/model-terms";

/** Le nom d'un modèle de la tendance, avec sa bulle : construit, entraîné, utilisé (EXT-73). */
export function ModelName({ algorithm, label }: { algorithm: string; label: string }) {
  const code = modelTermOf(algorithm);
  return code === null ? label : <TermLabel label={label} code={code} />;
}
