/** Message de core-api sur /user/queue/risk : la mesure après un ordre est prête (RSK-04). */
export interface RiskMessage {
  kind: string;
  portfolioId: string;
}

/** Message WebSocket → avis de risque ; un message incomplet est ignoré. */
export function parseRiskMessage(body: string): RiskMessage | null {
  try {
    const message: unknown = JSON.parse(body);
    if (
      typeof message === "object" &&
      message !== null &&
      "kind" in message &&
      "portfolioId" in message &&
      typeof message.portfolioId === "string"
    ) {
      return message as RiskMessage;
    }
    return null;
  } catch {
    return null;
  }
}
