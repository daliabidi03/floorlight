import { useMemo } from "react";
import { Link } from "react-router";

import { useSession } from "@/features/auth/hooks/useSession";
import { useEconomicCalendar } from "@/features/markets/hooks/useEconomicCalendar";
import { useMacroIndicators } from "@/features/markets/hooks/useMacroIndicators";
import { eventLabel, upcomingEvents } from "@/features/markets/utils/calendar";
import { formatMacroValue, formatPeriod, ZONE_LABELS } from "@/features/markets/utils/macro";
import { formatDate } from "@/shared/i18n/format";
import type {
  DataSourceResponse,
  MacroIndicatorKind,
  MacroIndicatorResponse,
  Zone,
} from "@/shared/lib/api/generated/market-engine";
import { useLastKnown } from "@/shared/lib/last-known";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useChapterVisibility } from "../hooks/useChapterVisibility";
import { revealProps } from "../utils/reveal";
import { BandRule } from "./BandRule";
import { Words } from "./Words";

/** La Tunisie d'abord, puis les deux grandes zones (EXT-244) ; les autres sont dans l'application. */
const ZONES: Zone[] = ["TN", "EA", "US"];
/** Les quatre chiffres de chaque zone, en libellés courts (EXT-87). */
const KINDS: { kind: MacroIndicatorKind; label: string }[] = [
  { kind: "INFLATION", label: "Inflation annuelle" },
  { kind: "POLICY_RATE", label: "Taux directeur" },
  { kind: "UNEMPLOYMENT", label: "Chômage" },
  { kind: "GDP_GROWTH", label: "Croissance annuelle" },
];
/**
 * Le taux directeur de la BCT n'est pas donné à un visiteur (ADR-022 D1) : « visible après
 * connexion » plutôt qu'un tiret, qui laisserait croire qu'il n'est pas publié.
 */
const RESERVED_FOR_MEMBERS: { zone: Zone; kind: MacroIndicatorKind }[] = [
  { zone: "TN", kind: "POLICY_RATE" },
];
const SHOWN_EVENTS = 3;
/** Les chiffres partent trois écrans avant la bande : ils sont là quand elle apparaît. */
const EARLY_MARGIN = "300% 0px 300% 0px";
const ZONE_STEP_MS = 60;

/** Le sigle des sources, à côté de chaque chiffre ; leur nom entier est dans « Sources ». */
const SOURCE_ACRONYMS: Record<string, string> = {
  BIS_STATISTICS: "BRI",
  ECB_DATA: "BCE",
  NY_FED_RATES: "Fed de New York",
  OECD_DATA: "OCDE",
  WORLD_BANK_WDI: "Banque mondiale",
  INS_TUNISIA: "INS",
  INS_CALENDAR: "INS",
  BEA_CALENDAR: "BEA",
};

/** La bande pendant sa lecture : la place des trois zones et de leurs quatre chiffres. */
function EconomySkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Lecture des statistiques…
      </span>
      <ul className="d-zones" aria-hidden="true">
        {ZONES.map((zone) => (
          <li key={zone} className="d-zone">
            <Skeleton className="h-6 w-28" />
            <dl>
              {KINDS.map(({ kind }) => (
                <div key={kind} className="d-zone__row">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-9 w-20" />
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Le nom court d'une source : son sigle, sinon ce qui précède la première virgule. */
function shortName(source: DataSourceResponse): string {
  return SOURCE_ACRONYMS[source.code] ?? source.name.split(/[,:]/)[0]?.trim() ?? source.name;
}

function SourceLink({ source }: { source: DataSourceResponse | undefined }) {
  if (source === undefined) {
    return null;
  }
  return source.url === null ? (
    <>{shortName(source)}</>
  ) : (
    <a href={source.url} target="_blank" rel="noreferrer">
      {shortName(source)}
    </a>
  );
}

/** Un chiffre d'une zone : valeur, période, source liée ; réservé ou non publié sinon. */
function MacroValue({
  indicator,
  source,
  isReserved,
}: {
  indicator: MacroIndicatorResponse | undefined;
  source: DataSourceResponse | undefined;
  isReserved: boolean;
}) {
  if (indicator === undefined) {
    return isReserved ? (
      <Link to="/login" className="d-figure__reserved">
        visible après connexion
      </Link>
    ) : (
      <span className="d-economy__missing">non publié</span>
    );
  }
  return (
    <>
      <span className="d-figure__value d-numeral">
        {formatMacroValue(indicator.kind, indicator.latest.value)}
      </span>
      <span className="d-economy__period">
        {formatPeriod(indicator.latest.period)}, <SourceLink source={source} />
      </span>
    </>
  );
}

/**
 * « Économie » de l'accueil (EXT-90) : inflation, taux directeur, chômage et croissance des grandes
 * économies, et les publications des jours à venir. Sources officielles seulement, chacune liée,
 * avec la date de son relevé (ADR-034).
 */
export function EconomyBand() {
  const isSignedIn = useSession() === "authenticated";
  // Lu trois écrans avant d'apparaître : les chiffres sont là à son arrivée, et la bande grandit
  // hors de la vue (ADR-015 D8, ADR-013 D9, EXT-92)
  const { ref, isNear } = useChapterVisibility(EARLY_MARGIN);
  const macro = useMacroIndicators(isNear);
  const calendar = useEconomicCalendar(isNear);
  const audience = isSignedIn ? "connecte" : "visiteur";
  const freshMacro = useMemo(
    () =>
      macro.isLoading || macro.error !== null
        ? null
        : { indicators: macro.indicators, sources: macro.sources },
    [macro.isLoading, macro.error, macro.indicators, macro.sources],
  );
  const freshCalendar = useMemo(
    () =>
      calendar.isLoading || calendar.error !== null
        ? null
        : { events: calendar.events, sources: calendar.sources },
    [calendar.isLoading, calendar.error, calendar.events, calendar.sources],
  );
  // Sans réponse fraîche, les dernières valeurs connues : jamais une section vide (EXT-92)
  const knownMacro = useLastKnown(`accueil.economie.${audience}`, freshMacro);
  const knownCalendar = useLastKnown(`accueil.calendrier.${audience}`, freshCalendar);
  const indicators = knownMacro.value?.indicators ?? [];
  const macroSources = knownMacro.value?.sources ?? [];
  const calendarSources = knownCalendar.value?.sources ?? [];
  const lastKnownAt = knownMacro.receivedAt ?? knownCalendar.receivedAt;
  const sourceOf = (code: string) => macroSources.find((source) => source.code === code);
  const calendarSourceOf = (code: string) => calendarSources.find((source) => source.code === code);
  // « À venir » : ce qui n'est pas encore publié (EXT-241, V-44)
  const events = upcomingEvents(knownCalendar.value?.events ?? [], new Date()).slice(
    0,
    SHOWN_EVENTS,
  );
  // Toutes les sources de la bande, chiffres et calendrier, chacune une fois
  const sources = [...macroSources, ...calendarSources].filter(
    (source, index, all) => all.findIndex((other) => other.code === source.code) === index,
  );
  const hasError =
    (macro.error !== null && knownMacro.value === null) ||
    (calendar.error !== null && knownCalendar.value === null);
  return (
    <section ref={ref} aria-labelledby="economie" className="d-band d-economy">
      <div className="d-band__inner">
        <BandRule />
        <Words as="h2" id="economie" className="d-title" parts={[{ text: "Économie" }]} />
        <p className="d-summary__lede">
          Les derniers chiffres officiels de la Tunisie, de la zone euro et des États-Unis, et ce
          qui arrive.
        </p>
        {lastKnownAt !== null && (
          <p className="d-summary__note" role="status">
            Dernières valeurs connues, reçues le {formatDate(lastKnownAt)}.
          </p>
        )}
        {knownMacro.value === null && macro.error === null && <EconomySkeleton />}
        {knownMacro.value !== null && (
          <ul className="d-zones" aria-label="Chiffres par zone">
            {ZONES.map((zone, index) => (
              <li key={zone} className="d-zone" {...revealProps(index, ZONE_STEP_MS)}>
                <h3 className="d-zone__name">{ZONE_LABELS[zone]}</h3>
                <dl>
                  {KINDS.map(({ kind, label }) => {
                    const indicator = indicators.find(
                      (item) => item.zone === zone && item.kind === kind,
                    );
                    const isReserved =
                      !isSignedIn &&
                      RESERVED_FOR_MEMBERS.some(
                        (reserved) => reserved.zone === zone && reserved.kind === kind,
                      );
                    return (
                      <div key={kind} className="d-zone__row">
                        <dt>{label}</dt>
                        <dd>
                          <MacroValue
                            indicator={indicator}
                            source={
                              indicator === undefined ? undefined : sourceOf(indicator.source)
                            }
                            isReserved={isReserved}
                          />
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </li>
            ))}
          </ul>
        )}
        <div className="d-economy__foot">
          <section aria-labelledby="economie-calendrier" className="d-summary__list">
            <div className="d-summary__list-head">
              <h3 id="economie-calendrier">À venir</h3>
              <DataBadge kind="official" loadsDefinition={isNear} />
            </div>
            {knownCalendar.value !== null && events.length === 0 && (
              <p className="d-summary__empty">Aucune publication dans les deux semaines.</p>
            )}
            {events.length > 0 && (
              <ol>
                {events.map((event) => (
                  <li
                    key={`${event.source}-${event.day}-${event.title}`}
                    className="d-summary__row"
                  >
                    <span className="d-summary__name">
                      {eventLabel(event)}
                      <span className="d-summary__source">
                        <SourceLink source={calendarSourceOf(event.source)} />
                        {event.isTentative && ", date provisoire"}
                      </span>
                    </span>
                    <time dateTime={event.day} className="d-numeral">
                      {formatDate(event.day)}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {sources.length > 0 && (
            <section aria-labelledby="economie-sources" className="d-summary__list">
              <div className="d-summary__list-head">
                <h3 id="economie-sources">Sources</h3>
              </div>
              <ul>
                {sources.map((source) => (
                  <li key={source.code} className="d-summary__row">
                    <span className="d-summary__name">
                      <SourceLink source={source} />
                    </span>
                    {source.retrievedAt !== null && (
                      <span className="d-summary__source">
                        relevé le {formatDate(source.retrievedAt)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {hasError && (
          <p role="status" className="d-table__error">
            Les statistiques n'ont pas pu être lues.{" "}
            <button
              type="button"
              className="d-table__retry"
              onClick={() => {
                macro.retry();
                calendar.retry();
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
