import { Link } from "react-router";

import { withFrenchSpacing } from "../utils/choreography";
import { FAQ, SCRIPT_MOMENTS } from "../utils/home-content";
import { revealProps } from "../utils/reveal";
import { BandRule } from "./BandRule";
import { Words } from "./Words";

const QUESTION_STEP_MS = 60;

/**
 * Les questions de l'accueil (ADR-063 D1) : des éléments `details` natifs, ouverts au clic, à
 * Entrée ou à Espace sans aucun script ; le « + » est dessiné en CSS et tourne d'un huitième de tour
 * à l'ouverture.
 */
export function HomeFaq() {
  return (
    <section aria-labelledby="home-faq" className="d-band d-band--tint">
      <div className="d-band__inner d-faq">
        <BandRule />
        <div className="d-faq__head">
          <Words
            as="h2"
            id="home-faq"
            className="d-title"
            parts={[{ text: "Questions fréquentes" }]}
          />
          <p className="d-script d-faq__aside">{SCRIPT_MOMENTS.faq}</p>
        </div>
        <div className="d-faq__list">
          {FAQ.map((entry, index) => (
            <details
              key={entry.question}
              className="d-faq__item"
              {...revealProps(index, QUESTION_STEP_MS)}
            >
              <summary className="d-faq__question">{withFrenchSpacing(entry.question)}</summary>
              <p className="d-faq__answer">
                {withFrenchSpacing(entry.answer)}
                {entry.link !== undefined && (
                  <>
                    {" "}
                    <Link to={entry.link.to}>{entry.link.label}</Link>
                  </>
                )}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
