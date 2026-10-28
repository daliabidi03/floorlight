import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";

import { DisclaimerBanner } from "./DisclaimerBanner";

/** Le bandeau NFR-10 suit le mode du moteur en direct, comme le badge de la barre du haut. */
export function LiveDisclaimerBanner() {
  const { status } = useMarketFeedStatus();
  return <DisclaimerBanner status={status} />;
}
