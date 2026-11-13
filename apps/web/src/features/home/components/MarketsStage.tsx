import { formatCount } from "../utils/format-count";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { MARKET_CLASSES, MARKETS_TITLE } from "../utils/home-content";
import { MarketRow } from "./MarketRow";
import { Words } from "./Words";

const PHOTO = "/media/accueil/parquet-nyse-1963";
const PHOTO_SIZES = "(min-width: 1024px) 34vw, 100vw";
const PHOTO_ALT =
  "Photo d'archive en noir et blanc : des agents de change sur le parquet du New York Stock Exchange en 1963, l'un lève un ordre de la main.";

function photoSet(format: "avif" | "webp"): string {
  return [560, 880]
    .map((width) => `${PHOTO}-${String(width)}.${format} ${String(width)}w`)
    .join(", ");
}

/**
 * Le troisième étage (ADR-063 D1), sur presque noir : les quatre classes d'actifs et leur vrai
 * nombre d'instruments, allumées une à une au défilement, à côté d'une photo d'archive du parquet du
 * New York Stock Exchange (1963, domaine public), qui passe de 1,08 à 1,00 (EXT-90).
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
        <figure className="d-frame">
          <div className="d-frame__window">
            <picture className="d-frame__picture">
              <source type="image/avif" srcSet={photoSet("avif")} sizes={PHOTO_SIZES} />
              <source type="image/webp" srcSet={photoSet("webp")} sizes={PHOTO_SIZES} />
              <img
                src={`${PHOTO}-560.webp`}
                alt={PHOTO_ALT}
                width={880}
                height={1100}
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>
          {/* Une photo d'archive, dite comme telle : l'auteur et l'année, le reste dans Sources */}
          <figcaption className="d-frame__label">New York, 1963 · T. J. O'Halloran</figcaption>
        </figure>
      </div>
    </section>
  );
}
