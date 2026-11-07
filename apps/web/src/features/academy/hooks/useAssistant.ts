import { useAskAssistant, useGetAssistantStatus } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** L'assistant pédagogique (EXT-09) : optionnel, il disparaît s'il est désactivé. */
export function useAssistant() {
  const status = useGetAssistantStatus();
  const question = useAskAssistant();
  return {
    isEnabled: status.data?.status === 200 && status.data.data.isEnabled,
    ask: (text: string) => {
      question.mutate({ data: { question: text } });
    },
    isAsking: question.isPending,
    reply: question.data?.status === 200 ? question.data.data : null,
    problem: question.error === null ? null : toProblem(question.error).detail,
  };
}
