import { useState } from "react";

import { useFollowedAiJob } from "@/features/admin/hooks/useFollowedAiJob";
import type { AnalysedArticleResponse } from "@/shared/lib/api/generated/ai-service";
import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { ExplainCard } from "@/shared/ui/ExplainCard";
import { JobProgress } from "@/shared/ui/JobProgress";
import { Modal } from "@/shared/ui/Modal";
import { Notice } from "@/shared/ui/Notice";

import { useStartTitleExplanationJob, useTitleExplanation } from "../hooks/useTitleExplanation";
import { formatSentiment } from "../utils/sentiment-text";

function TitleExplanationBody({ article }: { article: AnalysedArticleResponse }) {
  const { explanation, isMissing, problem, retry } = useTitleExplanation(article.articleId, true);
  const training = useStartTitleExplanationJob(article.articleId);
  const { job, cancel, isCancelling } = useFollowedAiJob(training.jobId, training.refresh);
  if (explanation !== null) {
    return (
      <ExplainCard
        title="Le poids de chaque mot"
        sentence={explanation.sentence}
        method={explanation.method ?? ""}
        outputLabel="Score de sentiment"
        outputGlossaryCode="news-sentiment"
        baseValue={explanation.baseScore}
        output={explanation.score}
        formatOutput={formatSentiment}
        localLabel="Ce titre"
        rowHeading="Mot"
        valueHeading="Place dans le titre"
        contributions={[...explanation.words]
          .sort((first, second) => Math.abs(second.contribution) - Math.abs(first.contribution))
          .map((word) => ({
            key: String(word.position),
            label: word.word,
            valueText: String(word.position + 1),
            contribution: word.contribution,
          }))}
        globalImportance={explanation.importantWords.map((item) => ({
          key: item.word,
          label: item.word,
          importance: item.importance,
        }))}
        checkWeights={explanation.limeWeights.map((item) => ({
          key: String(item.position),
          label: explanation.words[item.position]?.word ?? "",
          weight: item.weight,
        }))}
      />
    );
  }
  if (problem !== null) {
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (job !== null) {
    return (
      <JobProgress
        title="Lecture du titre, mot par mot"
        status={job.status}
        progress={job.progress}
        message={job.message}
        error={job.error}
        onCancel={cancel}
        isCancelling={isCancelling}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-muted">
        Le modèle relit ce titre sans chaque mot, pour mesurer son poids. Comptez une demi-minute au
        plus.
      </p>
      {training.problem !== null && (
        <Notice tone="error" title="Calcul refusé">
          {training.problem.detail}
        </Notice>
      )}
      <div>
        <Button onClick={training.start} disabled={!isMissing || training.isStarting}>
          {training.isStarting ? "Envoi…" : "Expliquer ce titre"}
        </Button>
      </div>
    </div>
  );
}

/** « Pourquoi ce score ? » sur un titre (XAI-00) : calculé une fois, puis relu. */
export function TitleExplanationModal({ article }: { article: AnalysedArticleResponse }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Modal
      open={isOpen}
      onOpenChange={setIsOpen}
      title="Pourquoi ce score ?"
      description={article.title}
      trigger={
        <Button variant="ghost" size="sm" aria-label={`Pourquoi ce score ? ${article.title}`}>
          Pourquoi ?
        </Button>
      }
    >
      {isOpen && <TitleExplanationBody article={article} />}
    </Modal>
  );
}
