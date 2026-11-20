import type { IndicatorPathResponse } from "@/shared/lib/api/generated/risk-lab";
import { formatRate } from "@/shared/i18n/format";

import { useStressGuide } from "../hooks/useStressGuide";
import { ImportanceMark } from "./ImportanceMark";
import { TermBubble } from "./TermBubble";

const RATE_DIGITS = 1;

/**
 * Le nom d'un indicateur dans un résultat (EXT-177) : son repère d'importance, puis sa bulle, qui
 * dit sa valeur de départ et sa dernière valeur.
 */
export function IndicatorLabel({
  line,
  lastYear,
}: {
  line: IndicatorPathResponse;
  lastYear: number | undefined;
}) {
  const { guide } = useStressGuide();
  const importance = guide?.indicators.find((item) => item.code === line.code)?.importance;
  const last = line.values.at(-1);
  const value =
    last === undefined
      ? formatRate(line.start, RATE_DIGITS)
      : `${formatRate(line.start, RATE_DIGITS)} au départ, ${formatRate(last, RATE_DIGITS)}${lastYear === undefined ? "" : ` en ${String(lastYear)}`}`;
  return (
    <span className="inline-flex items-center gap-1.5">
      {importance !== undefined && <ImportanceMark importance={importance} isCompact />}
      {line.label}
      <TermBubble code={line.code} label={line.label} value={value} />
    </span>
  );
}
