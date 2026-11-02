import { passedText } from "../utils/academy-text";

/** Barre de progression d'un parcours : leçons validées par leur quiz (FOR-07). */
export function CourseProgressBar({
  passed,
  total,
  label,
}: {
  passed: number;
  total: number;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={passed}
        aria-valuetext={passedText(passed, total)}
        className="h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-gain"
          style={{ width: `${String(total === 0 ? 0 : (passed / total) * 100)}%` }}
        />
      </div>
      <p className="text-sm text-text-muted">{passedText(passed, total)}</p>
    </div>
  );
}
