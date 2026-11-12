import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { useMarketMovers, useMarketSummary } from "../hooks/useMarketOverview";
import { cssVariables } from "../utils/css-variables";
import { formatCount } from "../utils/format-count";
import { dataKindsOf, sharedDataKinds, valueDayOf } from "../utils/overview";
import { revealProps } from "../utils/reveal";
import { Sparkline } from "./Sparkline";
import { SummaryFigure } from "./SummaryFigure";
import { Words } from "./Words";

const PERIOD = "ONE_DAY";
const CARD_STEP_MS = 50;
/** Cartes par rangée : grand écran et tablette (mêmes valeurs que home.css). */
const INDEX_COLUMNS = { wide: 5, medium: 3 };

/** La nature d'un chiffre (ADR-034), écrite une fois : « Simulé », « Calculé », « Officiel »… */
function Natures({ items }: { items: OverviewItemResponse[] }) {
  const kinds = sharedDataKinds(items);
  return (
    kinds !== null && (
      <span className="d-summary__natures">
        {kinds.map((kind) => (
          <DataBadge key={kind} kind={kind} />
        ))}
      </span>
    )
  );
}

/** Une carte d'indice : nom, valeur, variation du jour, mini-courbe, nature et jour du chiffre. */
function IndexCard({
  item,
  index,
  isAlone,
}: {
  item: OverviewItemResponse;
  index: number;
  isAlone: boolean;
}) {
  const day = valueDayOf(item);
  return (
    <li
      className={isAlone ? "d-index d-index--alone" : "d-index"}
      {...revealProps(index, CARD_STEP_MS)}
    >
      <span className="d-index__name">{item.name}</span>
      <SummaryFigure item={item} />
      {!item.isRestricted && (
        <>
          <Sparkline points={item.points} />
          <span className="d-index__nature">
            {dataKindsOf(item).map((kind) => (
              <DataBadge key={kind} kind={kind} />
            ))}
            {day !== null && <span>{day}</span>}
          </span>
        </>
      )}
    </li>
  );
}

/**
 * Les grands indices : une carte par indice chiffré ; ceux qu'un visiteur ne peut pas voir sont
 * nommés ensemble, dans la place qui reste sur la rangée (une carte vide chacun ferait un mur de
 * blanc).
 */
function IndexGrid({ indices }: { indices: OverviewItemResponse[] }) {
  const shown = indices.filter((item) => !item.isRestricted);
  const reserved = indices.filter((item) => item.isRestricted);
  // La place qui reste sur la dernière rangée, pour chaque largeur de la grille (home.css)
  const restOf = (columns: number) => String(columns - (shown.length % columns));
  return (
    <ul className="d-indices" aria-label="Grands indices">
      {shown.map((item, index) => (
        <IndexCard
          key={item.symbol}
          item={item}
          index={index}
          // Sur un téléphone (deux colonnes), la dernière carte d'un nombre impair s'étend
          isAlone={index === shown.length - 1 && shown.length % 2 === 1}
        />
      ))}
      {reserved.length > 0 && (
        <li
          className="d-indices__reserved"
          style={cssVariables({
            "--rest": restOf(INDEX_COLUMNS.wide),
            "--rest-medium": restOf(INDEX_COLUMNS.medium),
          })}
        >
          <span className="d-indices__names">
            {reserved.map((item) => (
              <span key={item.symbol}>{item.name}</span>
            ))}
          </span>
          <Link to="/login" className="d-figure__reserved">
            visible après connexion
          </Link>
        </li>
      )}
    </ul>
  );
}

/** Une liste du résumé : un titre, la nature commune, une ligne par instrument ou par taux. */
function SummaryList({
  id,
  title,
  items,
  emptyText,
}: {
  id: string;
  title: string;
  items: OverviewItemResponse[];
  emptyText: string;
}) {
  return (
    <section aria-labelledby={id} className="d-summary__list">
      <div className="d-summary__list-head">
        <h3 id={id}>{title}</h3>
        <Natures items={items.filter((item) => !item.isRestricted)} />
      </div>
      {items.length === 0 ? (
        <p className="d-summary__empty">{emptyText}</p>
      ) : (
        <ol>
          {items.map((item) => (
            <li key={item.symbol} className="d-summary__row">
              <span className="d-summary__name">
                {item.kind === "RATE" ? (
                  item.name
                ) : (
                  <Link to={`/markets/${item.symbol}`}>{item.name}</Link>
                )}
                {item.kind === "RATE" && <RateSource item={item} />}
              </span>
              <SummaryFigure item={item} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * Le titre d'un classement dit ce qu'il classe : un visiteur ne voit bouger que les obligations
 * calculées sur les courbes officielles, le titre le précise alors (critique de design, EXT-90).
 */
function rankingTitle(title: string, items: OverviewItemResponse[]): string {
  return items.length > 0 && items.every((item) => item.assetClass === "BOND")
    ? `${title} des obligations`
    : title;
}

/** Un taux officiel cite sa source, avec son lien et le jour du chiffre (ADR-034). */
function RateSource({ item }: { item: OverviewItemResponse }) {
  const [source] = item.sources;
  const day = valueDayOf(item);
  if (source === undefined) {
    return null;
  }
  const name = source.name.split(",")[0] ?? source.name;
  return (
    <span className="d-summary__source">
      {source.url === null ? (
        name
      ) : (
        <a href={source.url} target="_blank" rel="noreferrer">
          {name}
        </a>
      )}
      {day !== null && `, ${day}`}
    </span>
  );
}

/**
 * « Résumé des marchés » de l'accueil (EXT-90) : les grands indices en cartes, les plus fortes
 * hausses et baisses, matières premières et devises, taux à 10 ans. Chaque chiffre porte sa nature
 * et son jour ; un cours réservé aux inscrits par son fournisseur n'en a aucun (ADR-015 D2).
 */
export function MarketSummaryBand() {
  const timezone = usePreferencesStore((state) => state.timezone);
  // Lu un écran avant d'apparaître : la bande grandit hors de la vue (ADR-015 D8, ADR-013 D9)
  const { ref, isNear } = useChapterVisibility();
  const { summary, error, retry } = useMarketSummary(PERIOD, isNear);
  const { movers, error: moversError, retry: retryMovers } = useMarketMovers(PERIOD, {}, isNear);
  const hasError = error !== null || moversError !== null;
  const indicators = summary?.indicators ?? [];
  return (
    <section ref={ref} aria-labelledby="resume-marches" className="d-band d-band--paper d-summary">
      <div className="d-band__inner">
        <Words
          as="h2"
          id="resume-marches"
          className="d-title"
          parts={[{ text: "Résumé des marchés" }]}
        />
        <p className="d-summary__lede">
          Le jour en un regard, chaque chiffre avec sa nature et sa date.
          {summary?.measuredAt != null && (
            <span className="d-summary__time">
              Relevé du {formatDateTime(summary.measuredAt, timezone)}.
            </span>
          )}
        </p>
        {summary === null && !hasError && (
          <p className="d-summary__empty" role="status">
            Lecture des marchés…
          </p>
        )}
        {summary !== null && <IndexGrid indices={summary.indices} />}
        {summary !== null && (
          <div className="d-summary__lists">
            <SummaryList
              id="resume-hausses"
              title={rankingTitle("Plus fortes hausses", movers?.gainers ?? [])}
              items={movers?.gainers ?? []}
              emptyText="Aucune hausse mesurée aujourd'hui."
            />
            <SummaryList
              id="resume-baisses"
              title={rankingTitle("Plus fortes baisses", movers?.losers ?? [])}
              items={movers?.losers ?? []}
              emptyText="Aucune baisse mesurée aujourd'hui."
            />
            <SummaryList
              id="resume-matieres-devises"
              title="Matières premières et devises"
              items={indicators.filter((item) => item.kind === "INSTRUMENT")}
              emptyText="Aucun cours pour le moment."
            />
            <SummaryList
              id="resume-taux"
              title="Taux à 10 ans"
              items={indicators.filter((item) => item.kind === "RATE")}
              emptyText="Aucun taux publié pour le moment."
            />
          </div>
        )}
        {movers !== null && movers.restricted > 0 && (
          <p className="d-summary__note">
            Classement de {formatCount(movers.measured)} instruments ;{" "}
            {formatCount(movers.restricted)} autres sont{" "}
            <Link to="/login">visibles après connexion</Link>.
          </p>
        )}
        {hasError && (
          <p role="status" className="d-table__error">
            Les marchés n'ont pas pu être lus.{" "}
            <button
              type="button"
              className="d-table__retry"
              onClick={() => {
                retry();
                retryMovers();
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
