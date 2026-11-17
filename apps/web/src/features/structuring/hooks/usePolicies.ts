import { useQueryClient } from "@tanstack/react-query";

import {
  getGetRiskLimitsQueryKey,
  getListDiversificationPoliciesQueryKey,
  type ProposePolicyRequest,
  useAdoptDiversificationPolicy,
  useListDiversificationPolicies,
  useProposeDiversificationPolicy,
  useReviewDiversificationPolicy,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Les politiques de diversification que je peux lire (EXT-145). */
export function usePolicies() {
  const query = useListDiversificationPolicies();
  return {
    policies: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Proposer (analyste), valider ou refuser (administration), adopter (trader). */
export function usePolicyActions() {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListDiversificationPoliciesQueryKey() });
  };
  const propose = useProposeDiversificationPolicy({ mutation: { onSuccess: refresh } });
  const review = useReviewDiversificationPolicy({ mutation: { onSuccess: refresh } });
  const adopt = useAdoptDiversificationPolicy();
  return {
    propose: (data: ProposePolicyRequest, onProposed: () => void) => {
      propose.mutate({ data }, { onSuccess: onProposed });
    },
    isProposing: propose.isPending,
    proposeProblem: propose.error === null ? null : toProblem(propose.error),
    resetPropose: propose.reset,
    review: (policyId: string, isApproved: boolean, note: string) => {
      review.mutate({
        policyId,
        data: { isApproved, note: note.trim() === "" ? undefined : note },
      });
    },
    isReviewing: review.isPending,
    reviewProblem: review.error === null ? null : toProblem(review.error),
    adopt: (policyId: string, portfolioId: string) => {
      adopt.mutate(
        { policyId, data: { portfolioId } },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: getGetRiskLimitsQueryKey(portfolioId) });
          },
        },
      );
    },
    isAdopting: adopt.isPending,
    adoptedPortfolioId: adopt.isSuccess ? adopt.variables.data.portfolioId : null,
    adoptProblem: adopt.error === null ? null : toProblem(adopt.error),
  };
}
