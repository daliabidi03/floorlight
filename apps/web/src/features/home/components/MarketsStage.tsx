import { formatCount } from "../utils/format-count";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { DASHBOARD_CAPTURED_ON, MARKET_CLASSES, MARKETS_TITLE } from "../utils/home-content";
import { MarketRow } from "./MarketRow";
import { Words } from "./Words";

const CAPTURE = "/media/accueil/tableau-de-bord";
const CAPTURE_SIZES = "(min-width: 1024px) 34vw, 60vw";
const CAPTURE_ALT =
  "Capture du tableau de bord de Floorlight : la valeur d'un portefeuille de concours, en argent virtuel, et sa répartition.";

function captureSet(theme: "clair" | "sombre", format: "avif" | "webp"): string {
  return [560, 880]
    .map((width) => `${CAPTURE}-${theme}-${String(width)}.${format} ${String(width)}w`)
    .join(", ");
}

/** La capture d'un thème : chargée seulement si elle est affichée et proche de l'écran. */
function Capture({ theme }: { theme: "clair" | "sombre" }) {
  return (
    <picture className={`d-frame__picture d-frame__picture--${theme}`}>
      <source type="image/avif" srcSet={captureSet(theme, "avif")} sizes={CAPTURE_SIZES} />
      <source type="image/webp" srcSet={captureSet(theme, "webp")} sizes={CAPTURE_SIZES} />
      <img
        src={`${CAPTURE}-${theme}-560.webp`}
        alt={CAPTURE_ALT}
        width={880}
        height={1100}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}

/**
 * Le troisième étage (ADR-063 D1), sur presque noir : les quatre classes d'actifs et leur vrai
 * nombre d'instruments, allumées une à une au défilement, à côté d'une vraie capture du tableau de
 * bord qui passe de 1,08 à 1,00. La capture ne montre aucun cours d'un fournisseur tiers.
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
            <Capture theme="clair" />
            <Capture theme="sombre" />
          </div>
          <figcaption className="d-frame__label">
            Tableau de bord, capture du {DASHBOARD_CAPTURED_ON}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
