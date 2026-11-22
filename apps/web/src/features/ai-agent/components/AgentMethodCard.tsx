import type { AgentAlgorithm } from "@/shared/lib/api/generated/ai-service";

import { AGENT_METHODS } from "../utils/agent-methods";

/** La méthode choisie, expliquée : ce qu'elle apprend, ses forces, ses limites, quand la choisir. */
export function AgentMethodCard({ algorithm }: { algorithm: AgentAlgorithm }) {
  const method = AGENT_METHODS[algorithm];
  return (
    <section
      data-audit-content=""
      aria-label={`La méthode ${algorithm} en bref`}
      aria-live="polite"
      className="@container rounded-card border border-border p-4 text-sm"
    >
      <dl className="grid gap-2 @md:grid-cols-[auto_1fr] @md:gap-x-4">
        <dt className="font-medium text-text">Ce qu'elle apprend</dt>
        <dd className="text-text-muted">{method.learns}</dd>
        <dt className="font-medium text-gain-text">Ses forces</dt>
        <dd className="text-text-muted">{method.strengths}</dd>
        <dt className="font-medium text-loss-text">Ses limites</dt>
        <dd className="text-text-muted">{method.limits}</dd>
        <dt className="font-medium text-text">Quand la choisir</dt>
        <dd className="text-text-muted">{method.whenToChoose}</dd>
      </dl>
    </section>
  );
}
