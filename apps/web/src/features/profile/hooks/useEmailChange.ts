import { useRequestEmailChange } from "@/shared/lib/api/generated/core-api";
import { type ProblemDetails, toProblem } from "@/shared/lib/api/problem";

interface EmailChange {
  request: (newEmail: string, currentPassword: string) => Promise<boolean>;
  isPending: boolean;
  /** L'adresse à laquelle le lien vient de partir. */
  sentTo: string | null;
  problem: ProblemDetails | null;
}

/** Changer d'adresse e-mail (EXT-52) : un lien part à la nouvelle adresse, un avis à l'ancienne. */
export function useEmailChange(): EmailChange {
  const mutation = useRequestEmailChange();
  return {
    request: async (newEmail, currentPassword) => {
      try {
        await mutation.mutateAsync({ data: { newEmail, currentPassword } });
        return true;
      } catch {
        // L'erreur est lue dans l'état de la mutation, affichée par la carte
        return false;
      }
    },
    isPending: mutation.isPending,
    sentTo: mutation.isSuccess ? mutation.variables.data.newEmail : null,
    problem: mutation.isError ? toProblem(mutation.error) : null,
  };
}
