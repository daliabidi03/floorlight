import { formatCount } from "../utils/format-count";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { MARKET_CLASSES, MARKETS_TITLE } from "../utils/home-content";
import { MarketPhotos } from "./MarketPhotos";
import { MarketRow } from "./MarketRow";
import { Words } from "./Words";

/**
 * L'étage des quatre marchés (ADR-063 D1, ADR-116), sur vert profond : les classes d'actifs et leur
 * vrai nombre d'instruments s'allument une à une au défilement, chacune avec sa photo.
 */
export function MarketsStage() {
  const { figures } = usePublicFigures();
  const indices = figures === null ? null : figures.instruments - figures.tradable;
  return (
    <section
      data-stage="markets"
      data-lit="1"
      aria-labelledby="quatre-marches"
      className="d-stage d-stage--markets"
    >
      <div className="d-stage__pin d-markets">
        <div className="d-markets__text">
          <Words as="h2" id="quatre-marches" className="d-title" parts={MARKETS_TITLE} />
          <ol className="d-market-rows">
            {MARKET_CLASSES.map((assetClass, index) => (
              <MarketRow key={assetClass} assetClass={assetClass} index={index} figures={figures} />
            ))}
          </ol>
          {/* Réservée d'avance : la phrase arrive avec les chiffres sans rien pousser */}
          <p className="d-markets__note">
            {figures !== null && indices !== null && (
              <>
                Avec {formatCount(indices)} indices suivis, qui ne se négocient pas :{" "}
                {formatCount(figures.instruments)} instruments en tout.
              </>
            )}
          </p>
        </div>
        <MarketPhotos />
      </div>
    </section>
  );
}
