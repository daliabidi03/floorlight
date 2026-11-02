import { classNames } from "@/shared/lib/class-names";

export interface SignedBar {
  key: string;
  label: string;
  value: number;
  valueText: string;
}

/**
 * Barres d'un gain ou d'une perte, de part et d'autre d'un zéro commun (docs/02 §6) : à droite en
 * vert pour un gain, à gauche en rouge pour une perte ; la valeur est écrite, signée.
 */
export function SignedBars({ label, bars }: { label: string; bars: SignedBar[] }) {
  const largest = Math.max(...bars.map((bar) => Math.abs(bar.value)), Number.EPSILON);
  return (
    <ol aria-label={label} className="flex flex-col gap-2">
      {bars.map((bar) => {
        const width = `${String((Math.abs(bar.value) / largest) * 50)}%`;
        return (
          <li
            key={bar.key}
            className="grid grid-cols-[minmax(6rem,35%)_1fr_auto] items-center gap-3 text-sm"
          >
            <span className="text-text [overflow-wrap:anywhere]">{bar.label}</span>
            <span aria-hidden="true" className="relative h-3 min-w-0">
              <span className="absolute inset-y-[-4px] left-1/2 w-px bg-border" />
              {bar.value !== 0 && (
                <span
                  className={classNames(
                    "absolute inset-y-0 rounded-sm",
                    bar.value > 0 ? "left-1/2 bg-gain" : "right-1/2 bg-loss",
                  )}
                  style={{ width }}
                />
              )}
            </span>
            <span className="whitespace-nowrap text-right font-numeric text-text-muted">
              {bar.valueText}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
