import { classNames } from "@/shared/lib/class-names";

export interface DiagramResult {
  label: string;
  value: string;
  /** Un gain ou une perte : couleur du texte, en plus du signe écrit (jamais la couleur seule). */
  tone?: "gain" | "loss" | "neutral";
  /** Une phrase plutôt qu'un nombre : écrite dans la police du texte, pas en chasse fixe. */
  isText?: boolean;
}

const TONE_CLASSES = { gain: "text-gain-text", loss: "text-loss-text", neutral: "text-text" };

/** Les résultats d'un schéma, recalculés à chaque mouvement de curseur, en texte. */
export function DiagramResults({ results }: { results: DiagramResult[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {results.map((result) => (
        <div key={result.label} className="flex flex-col gap-0.5">
          <dt className="text-sm text-text-muted">{result.label}</dt>
          <dd
            className={classNames(
              result.isText === true ? "text-base font-medium" : "font-numeric text-lg font-medium",
              TONE_CLASSES[result.tone ?? "neutral"],
            )}
          >
            {result.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
