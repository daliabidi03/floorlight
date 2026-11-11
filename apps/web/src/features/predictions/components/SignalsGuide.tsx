import { GuideDetails } from "./GuideDetails";
import { SignalGuideBlock } from "./SignalGuideBlock";

/** « Méthode, seuils et normes » (EXT-73) : le régime, le z-score et l'Isolation Forest. */
export function SignalsGuide() {
  return (
    <GuideDetails summary="Méthode, seuils et normes">
      {(guide) => (
        <div className="grid gap-6 lg:grid-cols-3">
          {guide.signals.map((signal) => (
            <SignalGuideBlock key={signal.code} signal={signal} />
          ))}
        </div>
      )}
    </GuideDetails>
  );
}
