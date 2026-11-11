import type { ModelGuideResponse } from "@/shared/lib/api/generated/ai-service";

import { ModelName } from "./ModelName";

/** Les cinq modèles (EXT-73) : comment chacun est construit, entraîné, utilisé et expliqué. */
export function ModelGuideList({ models }: { models: ModelGuideResponse[] }) {
  return (
    <ul aria-label="Les modèles de la tendance" className="flex flex-col divide-y divide-border">
      {models.map((model) => (
        <li key={model.code} className="grid gap-2 py-4 first:pt-0 md:grid-cols-[12rem_1fr]">
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-text">
              <ModelName algorithm={model.code} label={model.label} />
            </span>
            <span className="text-sm text-text-muted">{model.family}</span>
          </div>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {(
              [
                ["Construit", model.built],
                ["Entraîné", model.trained],
                ["Utilisé", model.used],
                ["Expliqué", model.explained],
              ] as const
            ).map(([label, text]) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="text-text-muted">{label}</dt>
                <dd className="text-text">{text}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
