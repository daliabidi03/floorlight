import type { GuideAnswerResponse } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";

/** Des questions et leurs réponses courtes, en grille : une idée par carte (EXT-61). */
export function GuideAnswers({
  answers,
  columns = 4,
}: {
  answers: GuideAnswerResponse[];
  columns?: 2 | 3 | 4;
}) {
  return (
    <dl
      className={classNames(
        "grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2",
        columns === 3 && "xl:grid-cols-3",
        columns === 4 && "xl:grid-cols-4",
      )}
    >
      {answers.map(({ question, answer }) => (
        <div key={question} className="flex flex-col gap-1 border-t border-border pt-3">
          <dt className="font-medium text-text">{question}</dt>
          <dd className="text-sm text-text-muted">{answer}</dd>
        </div>
      ))}
    </dl>
  );
}
