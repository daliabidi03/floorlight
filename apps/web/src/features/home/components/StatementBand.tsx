import { STATEMENT, STATEMENT_COLUMNS } from "../utils/home-content";
import { revealProps } from "../utils/reveal";
import { BandRule } from "./BandRule";
import { Words } from "./Words";

const COLUMN_STEP_MS = 90;

/**
 * La bande de la phrase (ADR-063 D1) : ce qu'on fait ici, en une phrase, puis trois colonnes à
 * titre gras, Apprendre, Trader, Analyser. Les mots de la phrase s'éclairent l'un après l'autre au
 * défilement (ADR-116).
 */
export function StatementBand() {
  return (
    <section aria-labelledby="home-statement" className="d-band d-band--tint" data-view="">
      <div className="d-band__inner">
        <BandRule />
        <Words
          as="h2"
          id="home-statement"
          className="d-statement d-statement--lit"
          parts={STATEMENT}
        />
        <div className="d-columns">
          {STATEMENT_COLUMNS.map((column, index) => (
            <div key={column.title} className="d-column" {...revealProps(index, COLUMN_STEP_MS)}>
              <h3 className="d-column__title">{column.title}</h3>
              <Words parts={[{ text: column.text }]} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
