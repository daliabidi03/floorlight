import { type KeyboardEvent, type PointerEvent, useId, useRef, useState } from "react";

import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDate } from "@/shared/i18n/format";

import type { CurvePoint } from "../utils/value-periods";

/** Le dessin s'étend sur 1 000 × 240 unités ; le trait garde son épaisseur à toute largeur. */
const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 240;
/** De l'air au-dessus et au-dessous de la courbe : elle ne touche jamais les bords. */
const VERTICAL_MARGIN = 0.12;
const GRID_COLUMNS = 6;
const GRID_ROWS = 4;

function percentX(index: number, count: number): number {
  return count <= 1 ? 50 : (index / (count - 1)) * 100;
}

/**
 * La courbe de la valeur du portefeuille (EXT-89) : un trait fin sur une grille pointillée, et un
 * réticule qui suit la souris, le doigt ou les flèches du clavier, avec la date et la valeur du
 * point. Les valeurs viennent de l'API (F-PRF-01) ; le dessin seul est calculé ici.
 */
export function ValueCurve({
  points,
  currency,
  label,
}: {
  points: CurvePoint[];
  currency: ReferenceCurrency;
  label: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  /** La zone du tracé, sans la gouttière des repères à droite. */
  const plot = useRef<HTMLDivElement>(null);
  if (points.length === 0) {
    return null;
  }
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low === 0 ? Math.max(Math.abs(high), 1) * 0.01 : high - low;
  const percentY = (value: number) =>
    100 * (VERTICAL_MARGIN + (1 - 2 * VERTICAL_MARGIN) * (1 - (value - low) / span));
  const path = points
    .map((point, index) => {
      const x = (percentX(index, points.length) / 100) * VIEW_WIDTH;
      const y = (percentY(point.value) / 100) * VIEW_HEIGHT;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const shown = active === null ? undefined : points[active];

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = (plot.current ?? event.currentTarget).getBoundingClientRect();
    const ratio = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    setActive(Math.round(ratio * (points.length - 1)));
  }

  function step(event: KeyboardEvent<HTMLDivElement>) {
    const current = active ?? points.length - 1;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActive(Math.max(current - 1, 0));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setActive(Math.min(current + 1, points.length - 1));
    } else if (event.key === "Escape") {
      setActive(null);
    }
  }

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label} : de ${formatAmount(first?.value ?? 0, currency)} le ${formatDate(first?.day ?? "")} à ${formatAmount(last?.value ?? 0, currency)} le ${formatDate(last?.day ?? "")}`}
      aria-describedby={hintId}
      onPointerMove={pick}
      onPointerLeave={() => {
        setActive(null);
      }}
      onKeyDown={step}
      onBlur={() => {
        setActive(null);
      }}
      className="relative mb-6 h-56 w-full touch-pan-y rounded-xl outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span id={hintId} className="sr-only">
        Flèches gauche et droite : lire la valeur de chaque jour.
      </span>
      <div ref={plot} className="absolute inset-y-0 right-24 left-0">
        <svg
          viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 size-full overflow-visible"
        >
          {Array.from({ length: GRID_COLUMNS + 1 }, (_, index) => (
            <line
              key={`v${String(index)}`}
              x1={(index / GRID_COLUMNS) * VIEW_WIDTH}
              x2={(index / GRID_COLUMNS) * VIEW_WIDTH}
              y1={0}
              y2={VIEW_HEIGHT}
              stroke="var(--border)"
              strokeDasharray="2 6"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {Array.from({ length: GRID_ROWS + 1 }, (_, index) => (
            <line
              key={`h${String(index)}`}
              x1={0}
              x2={VIEW_WIDTH}
              y1={(index / GRID_ROWS) * VIEW_HEIGHT}
              y2={(index / GRID_ROWS) * VIEW_HEIGHT}
              stroke="var(--border)"
              strokeDasharray="2 6"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={path}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.75}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {/* Les repères : le plus haut et le plus bas à droite, les dates de début et de fin dessous */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-full ml-2 whitespace-nowrap font-numeric text-xs text-text-muted"
          style={{ top: `${String(percentY(high))}%`, transform: "translateY(-50%)" }}
        >
          {formatAmount(high, currency)}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-full ml-2 whitespace-nowrap font-numeric text-xs text-text-muted"
          style={{ top: `${String(percentY(low))}%`, transform: "translateY(-50%)" }}
        >
          {formatAmount(low, currency)}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-6 left-0 font-numeric text-xs text-text-muted"
        >
          {formatDate(first?.day ?? "")}
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 -bottom-6 font-numeric text-xs text-text-muted"
        >
          {formatDate(last?.day ?? "")}
        </span>
        {shown !== undefined && active !== null && (
          <>
            {/* Le réticule : une verticale, une horizontale et le point, en HTML pour rester ronds */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-px bg-text-muted/60"
              style={{ left: `${String(percentX(active, points.length))}%` }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-px bg-text-muted/40"
              style={{ top: `${String(percentY(shown.value))}%` }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-accent"
              style={{
                left: `${String(percentX(active, points.length))}%`,
                top: `${String(percentY(shown.value))}%`,
              }}
            />
            <span
              role="status"
              className="pointer-events-none absolute top-0 rounded-full border border-border bg-surface-2 px-3 py-1 font-numeric text-xs whitespace-nowrap text-text"
              style={{
                left: `${String(Math.min(Math.max(percentX(active, points.length), 12), 88))}%`,
                transform: "translateX(-50%)",
              }}
            >
              {formatDate(shown.day)} · {formatAmount(shown.value, currency)}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
