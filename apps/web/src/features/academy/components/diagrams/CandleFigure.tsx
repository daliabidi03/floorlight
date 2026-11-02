import { classNames } from "@/shared/lib/class-names";

interface CandleFigureProps {
  open: number;
  high: number;
  low: number;
  close: number;
}

const VIEW = 100;
const BODY_WIDTH = 28;
const PADDING_RATIO = 0.1;

/** Une bougie dessinée à l'échelle : mèches du plus bas au plus haut, corps de l'ouverture à la clôture. */
export function CandleFigure({ open, high, low, close }: CandleFigureProps) {
  const top = Math.max(high, open, close);
  const bottom = Math.min(low, open, close);
  const padding = (top - bottom || 1) * PADDING_RATIO;
  const y = (price: number) => ((top + padding - price) / (top - bottom + 2 * padding)) * VIEW;
  const isBullish = close >= open;
  const bodyTop = y(Math.max(open, close));
  const bodyHeight = Math.max(y(Math.min(open, close)) - bodyTop, 0.5);
  return (
    <svg
      viewBox={`0 0 ${String(VIEW)} ${String(VIEW)}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-48 w-24 self-center"
    >
      <line
        x1={VIEW / 2}
        x2={VIEW / 2}
        y1={y(high)}
        y2={y(low)}
        className="stroke-text"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x={(VIEW - BODY_WIDTH) / 2}
        y={bodyTop}
        width={BODY_WIDTH}
        height={bodyHeight}
        rx="2"
        className={classNames(isBullish ? "fill-gain" : "fill-loss")}
      />
    </svg>
  );
}
