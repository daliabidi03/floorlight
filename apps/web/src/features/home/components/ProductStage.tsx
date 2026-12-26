import { PRODUCT_STEPS, PRODUCT_TITLE } from "../utils/home-content";
import { Words } from "./Words";

/**
 * Une capture du vrai ticket d'ordre, sur une valeur de Tunis simulée : aucun cours de fournisseur
 * n'est montré à un visiteur (docs/medias-accueil.md).
 */
const CAPTURE = "/media/accueil/ordre-feu-de-risque-v2";
const CAPTURE_WIDTHS = [800, 1440, 2288];

/**
 * L'application elle-même (ADR-116) : la capture monte de l'ouverture, se redresse, puis s'approche
 * tour à tour de la valeur choisie, du feu de risque et du graphique, pendant que les trois étapes
 * s'allument à côté. Rien n'est cliquable : l'essai réel est dans la bande suivante.
 */
export function ProductStage() {
  return (
    <section
      data-stage="product"
      data-view=""
      data-lit="0"
      aria-labelledby="home-product"
      className="d-stage d-stage--product"
    >
      <div className="d-stage__pin d-product">
        <div className="d-product__text">
          <Words as="h2" id="home-product" className="d-title" parts={PRODUCT_TITLE} isImmediate />
          <ol className="d-steps">
            {PRODUCT_STEPS.map((step) => (
              <li key={step.title} className="d-step">
                <h3 className="d-step__title">{step.title}</h3>
                <p className="d-step__text">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="d-product__window">
          <img
            src={`${CAPTURE}-1440.webp`}
            srcSet={CAPTURE_WIDTHS.map(
              (width) => `${CAPTURE}-${String(width)}.webp ${String(width)}w`,
            ).join(", ")}
            // Le zoom agrandit la capture deux fois : elle est demandée plus large que son cadre
            sizes="(min-width: 1024px) 100vw, 180vw"
            alt="Un ordre d'achat simulé dans Floorlight : le feu de risque passe à l'orange avant l'envoi, à côté du graphique du cours."
            width={2288}
            height={1656}
            decoding="async"
            className="d-product__capture"
          />
        </div>
      </div>
    </section>
  );
}
