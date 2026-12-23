import { Link } from "react-router";

import { usePublicAcademy } from "@/features/learn/hooks/usePublicAcademy";
import type { Provenance } from "@/shared/lib/provenance";
import { ExplainedFigure } from "@/shared/ui/ExplainedFigure";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useOfficialSources } from "../hooks/useOfficialSources";
import { usePublicFigures } from "../hooks/usePublicFacts";
import { usePublicGameRoomFigures } from "../hooks/usePublicGameRoomFigures";
import { useStrategyShowcase } from "../hooks/useStrategyShowcase";
import { formatCount } from "../utils/format-count";
import {
  academyProvenance,
  catalogueProvenance,
  gameRoomProvenance,
  officialSourcesProvenance,
  strategiesProvenance,
} from "../utils/provenance";
import { revealProps } from "../utils/reveal";
import { BandRule } from "./BandRule";
import { CountUp } from "./CountUp";
import { Words } from "./Words";

const NOT_KNOWN = "—";
const ROW_STEP_MS = 70;
const CELL_STEP_MS = 40;

/** Le chiffre d'une ligne, qui compte jusqu'à sa valeur en apparaissant (EXT-93), et son unité. */
function Figure({ count, unit }: { count: number | null; unit: string }) {
  return (
    <span className="d-numeral">
      {count === null ? NOT_KNOWN : <CountUp value={count} format={formatCount} />}{" "}
      <span className="d-table__unit">{unit}</span>
    </span>
  );
}

interface ModuleLine {
  name: string;
  to: string | null;
  description: string;
  /** Le nombre, lu dans l'API ; null tant qu'il n'est pas arrivé. */
  count: number | null;
  unit: string;
  provenance: Provenance | null;
}

/**
 * « Ce que vous trouvez ici » (ADR-063 D1) : un module par ligne, sa description en italique et un
 * vrai chiffre dans l'accent, lu dans l'API. Chaque chiffre s'explique au clic sur « ? » (EXT-20).
 */
export function ModulesTable() {
  const { ref, isNear } = useChapterVisibility();
  const figures = usePublicFigures();
  const academy = usePublicAcademy(isNear);
  const official = useOfficialSources(isNear);
  const strategies = useStrategyShowcase(isNear);
  const gameRoom = usePublicGameRoomFigures(isNear);
  const { courses } = academy;
  const { sources } = official;
  const { showcase } = strategies;
  const hasError =
    figures.hasError ||
    academy.hasError ||
    official.hasError ||
    gameRoom.hasError ||
    strategies.error !== null;
  const lessons = courses?.reduce((total, course) => total + course.lessons.length, 0) ?? null;
  const lines: ModuleLine[] = [
    {
      name: "Marchés",
      to: "/markets",
      description: "chaque instrument a sa fiche, ouverte sans compte",
      count: figures.figures?.instruments ?? null,
      unit: "instruments",
      provenance: figures.figures === null ? null : catalogueProvenance(figures.figures),
    },
    {
      name: "Places boursières",
      to: null,
      description: "leurs horaires et leurs jours fériés, dans votre fuseau horaire",
      count: figures.figures?.places ?? null,
      unit: "places",
      provenance: figures.figures === null ? null : catalogueProvenance(figures.figures),
    },
    {
      name: "Académie",
      to: "/learn",
      description: "des leçons guidées pas à pas, du premier ordre au risque d'un portefeuille",
      count: lessons,
      unit: "leçons",
      provenance: courses === null ? null : academyProvenance(),
    },
    {
      name: "Salle des jeux",
      to: null,
      description: "de vraies crises rejouées et des mondes fictifs, en temps compressé",
      count: gameRoom.figures?.levels ?? null,
      unit: "niveaux",
      provenance: gameRoom.figures === null ? null : gameRoomProvenance(gameRoom.figures),
    },
    {
      name: "Stratégies",
      to: null,
      description: "comparées sur le même historique, sa période dans leur fiche",
      count: showcase?.strategies.length ?? null,
      unit: "stratégies",
      provenance: showcase === null ? null : strategiesProvenance(showcase),
    },
    {
      name: "Sources officielles",
      to: "/sources",
      description: "banques centrales, trésors et statistiques publiques, citées et datées",
      count: sources.length > 0 ? sources.length : null,
      unit: "institutions",
      provenance: sources.length > 0 ? officialSourcesProvenance(sources) : null,
    },
  ];
  return (
    <section ref={ref} aria-labelledby="home-modules" className="d-band d-band--paper">
      <div className="d-band__inner">
        <BandRule />
        <Words
          as="h2"
          id="home-modules"
          className="d-title"
          parts={[{ text: "Ce que vous trouvez ici" }]}
        />
        <table className="d-table" role="table">
          <thead className="sr-only">
            <tr role="row">
              <th scope="col" role="columnheader">
                Module
              </th>
              <th scope="col" role="columnheader">
                Ce que c'est
              </th>
              <th scope="col" role="columnheader">
                Chiffre
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const text = line.count === null ? NOT_KNOWN : formatCount(line.count);
              return (
                <tr
                  key={line.name}
                  role="row"
                  className="d-table__row"
                  {...revealProps(index, ROW_STEP_MS)}
                >
                  <th
                    scope="row"
                    role="rowheader"
                    className="d-table__name"
                    {...revealProps(0, CELL_STEP_MS)}
                  >
                    {line.to === null ? line.name : <Link to={line.to}>{line.name}</Link>}
                  </th>
                  <td
                    role="cell"
                    className="d-table__description"
                    {...revealProps(1, CELL_STEP_MS)}
                  >
                    <em>{line.description}</em>
                  </td>
                  <td role="cell" className="d-table__figure" {...revealProps(2, CELL_STEP_MS)}>
                    <span className="d-table__value">
                      {line.provenance === null ? (
                        <Figure count={line.count} unit={line.unit} />
                      ) : (
                        <ExplainedFigure
                          provenance={line.provenance}
                          label={`${text} ${line.unit}`}
                        >
                          <Figure count={line.count} unit={line.unit} />
                        </ExplainedFigure>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {hasError && (
          <p role="status" className="d-table__error">
            Un chiffre n'a pas pu être lu, il reste un tiret.{" "}
            <button
              type="button"
              className="d-table__retry"
              onClick={() => {
                figures.retry();
                academy.retry();
                official.retry();
                strategies.retry();
                gameRoom.retry();
              }}
            >
              Réessayer
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
