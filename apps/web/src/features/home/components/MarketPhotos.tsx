import { MARKET_PHOTOS } from "../utils/market-photos";
import { photoSources } from "../utils/photo-sources";

const WIDTHS = [560, 880];
const SIZES = "(min-width: 1024px) 34vw, 100vw";

/**
 * Une photo par marché, l'une sur l'autre : chacune se dévoile de bas en haut quand la ligne de son
 * marché s'allume (`data-lit` sur l'étage, home.css). Chaque photo dit son lieu et son auteur.
 */
export function MarketPhotos() {
  return (
    <div className="d-frames">
      {MARKET_PHOTOS.map((photo) => (
        <figure key={photo.path} className="d-frame">
          <picture className="d-frame__picture">
            <source
              type="image/avif"
              srcSet={photoSources(photo.path, WIDTHS, "avif")}
              sizes={SIZES}
            />
            <source
              type="image/webp"
              srcSet={photoSources(photo.path, WIDTHS, "webp")}
              sizes={SIZES}
            />
            <img
              src={`${photo.path}-560.webp`}
              alt={photo.alt}
              width={880}
              height={1100}
              loading="lazy"
              decoding="async"
            />
          </picture>
          <figcaption className="d-frame__label">{photo.caption}</figcaption>
        </figure>
      ))}
    </div>
  );
}
