import { GuideDetails } from "@/features/predictions/components/GuideDetails";
import { StepChain } from "@/shared/ui/StepChain";

/**
 * « Comprendre l'agent » (EXT-78) : quelle IA, ce qu'on en fait, où elle tourne, comment elle
 * apprend et sur quelles données, puis ses deux méthodes avec leurs réglages, lus dans ai-service.
 */
export function AgentGuide() {
  return (
    <GuideDetails summary="Comprendre l'agent">
      {({ agent }) => (
        <>
          <dl className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {agent.questions.map((item) => (
              <div key={item.question} className="flex flex-col gap-1">
                <dt className="font-medium text-text">{item.question}</dt>
                <dd className="text-sm text-text-muted">{item.answer}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="agent-guide-chain" className="flex flex-col gap-3">
            <h3 id="agent-guide-chain" className="font-medium text-text">
              Une décision, étape par étape
            </h3>
            <StepChain steps={agent.steps} label="Une décision de l'agent, étape par étape" />
          </section>
          <section aria-labelledby="agent-guide-methods" className="flex flex-col gap-3">
            <h3 id="agent-guide-methods" className="font-medium text-text">
              Les {agent.algorithms.length} méthodes et leurs réglages
            </h3>
            <ul className="grid gap-4 md:grid-cols-2">
              {agent.algorithms.map((item) => (
                <li
                  key={item.code}
                  aria-label={`Méthode ${item.code}`}
                  className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4"
                >
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-medium text-text">{item.code}</span>
                    <span className="text-xs text-text-muted">{item.family}</span>
                  </p>
                  <dl className="grid gap-2 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
                    <dt className="font-medium text-text">Ce qu'elle apprend</dt>
                    <dd className="text-text-muted">{item.learns}</dd>
                    <dt className="font-medium text-text">Ses réglages</dt>
                    <dd className="text-text-muted">{item.settings}</dd>
                  </dl>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </GuideDetails>
  );
}
