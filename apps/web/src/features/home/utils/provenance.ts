import { methodText } from "@/features/sources/utils/methods";
import { formatDate } from "@/shared/i18n/format";
import type {
  AssetClass,
  DataSourceResponse,
  NewsArticleResponse,
  OfficialOriginResponse,
  OverviewItemResponse,
  PublicFiguresResponse,
  PublicGameRoomFiguresResponse,
  PublicPlaceResponse,
  PublicSourceResponse,
  StrategyShowcaseResponse,
  WorldInflationResponse,
} from "@/shared/lib/api/generated/market-engine";
import type { Provenance, ProvenanceSource } from "@/shared/lib/provenance";

/** Un site de place n'est pas relevé mais relu : le mot dit ce qui a été fait. */
const SITE_READ_LABEL = "Site relu le";

const CATALOGUE_NOTE =
  "Floorlight compte les instruments actifs de son catalogue. Les listes de constituants viennent de Wikipédia (CC BY-SA), d'après les fournisseurs d'indices ; chaque instrument est rattaché à sa place officielle.";
const BONDS_NOTE =
  "Floorlight compte ses émissions types : leurs prix sont calculés sur les courbes officielles ci-dessous.";
const CURRENCIES_NOTE =
  "Floorlight compte les paires de devises de son catalogue, suivies d'après les statistiques des banques centrales.";
const SIMULATED_NOTE =
  "Cours simulé par le moteur de marché de Floorlight : aucune source officielle ne publie ce cours en réutilisation libre. La place de cotation reste citée.";

function fromOrigin(origin: OfficialOriginResponse, retrievedLabel?: string): ProvenanceSource {
  return {
    name: origin.name,
    url: origin.url,
    dataNote: origin.dataDate === null ? null : `Donnée du ${formatDate(origin.dataDate)}`,
    retrievedAt: origin.retrievedAt,
    ...(retrievedLabel === undefined ? {} : { retrievedLabel }),
  };
}

function fromDataSource(source: DataSourceResponse, dataNote: string | null): ProvenanceSource {
  return { name: source.name, url: source.url, dataNote, retrievedAt: source.retrievedAt };
}

function withoutRepeats(sources: ProvenanceSource[]): ProvenanceSource[] {
  return [...new Map(sources.map((source) => [source.url ?? source.name, source])).values()];
}

/** Un nombre d'instruments d'une classe : ce que Floorlight compte, et sur quels sites. */
export function classProvenance(
  figures: PublicFiguresResponse,
  assetClass: AssetClass,
): Provenance {
  const origins = figures.byAssetClass.find((share) => share.assetClass === assetClass)?.origins;
  const notes: Partial<Record<AssetClass, string>> = {
    BOND: BONDS_NOTE,
    FOREX: CURRENCIES_NOTE,
  };
  return {
    kind: "computed",
    method: notes[assetClass] ?? CATALOGUE_NOTE,
    sources: (origins ?? []).map((origin) => fromOrigin(origin)),
  };
}

/** Le nombre total d'instruments et de places. */
export function catalogueProvenance(figures: PublicFiguresResponse): Provenance {
  return {
    kind: "computed",
    method: CATALOGUE_NOTE,
    sources: withoutRepeats(
      figures.byAssetClass.flatMap((share) => share.origins.map((origin) => fromOrigin(origin))),
    ),
  };
}

/** Les places ouvertes et les instruments allumés : horaires publiés et calendriers des places. */
export function openPlacesProvenance(places: PublicPlaceResponse[]): Provenance {
  return {
    kind: "computed",
    method: methodText("openPlaces"),
    sources: withoutRepeats(
      places.flatMap((place) =>
        place.officialOrigin === null ? [] : [fromOrigin(place.officialOrigin, SITE_READ_LABEL)],
      ),
    ),
  };
}

/** L'état d'une place. */
export function placeProvenance(place: PublicPlaceResponse): Provenance {
  return {
    kind: "computed",
    method: methodText("openPlaces"),
    sources:
      place.officialOrigin === null ? [] : [fromOrigin(place.officialOrigin, SITE_READ_LABEL)],
  };
}

/** Un cours, un indice ou un taux : ses sources, ou l'aveu qu'il est simulé. */
export function itemProvenance(
  item: OverviewItemResponse,
  places: PublicPlaceResponse[],
): Provenance {
  if (item.sources.length > 0) {
    const dataNote = item.lastDay === null ? null : `Donnée du ${formatDate(item.lastDay)}`;
    return {
      kind: item.provider === null ? "official" : "real-delayed",
      method: methodText("variations"),
      sources: item.sources.map((source) => fromDataSource(source, dataNote)),
    };
  }
  const place = places.find((candidate) => candidate.code === item.marketCode);
  return {
    kind: "simulated",
    method: SIMULATED_NOTE,
    sources:
      place?.officialOrigin === null || place?.officialOrigin === undefined
        ? []
        : [fromOrigin(place.officialOrigin, SITE_READ_LABEL)],
  };
}

/** L'inflation d'un pays ou de tous : la Banque mondiale, à la dernière année publiée. */
export function inflationProvenance(inflation: WorldInflationResponse): Provenance {
  const dataNote = inflation.latestYear === null ? null : `Année ${String(inflation.latestYear)}`;
  return {
    method: methodText("inflation"),
    sources:
      inflation.source === null
        ? []
        : [{ ...fromDataSource(inflation.source, dataNote), retrievedAt: inflation.retrievedAt }],
  };
}

/** Les backtests de la vitrine : leur période et les sources de leurs prix. */
export function strategiesProvenance(showcase: StrategyShowcaseResponse): Provenance {
  const dataNote = `Du ${formatDate(showcase.firstDay)} au ${formatDate(showcase.lastDay)}`;
  return {
    kind: showcase.isSynthetic ? "synthetic" : "computed",
    method: methodText("strategies"),
    sources: showcase.sources.map((source) => fromDataSource(source, dataNote)),
  };
}

/** Un titre d'actualité : son éditeur, sa date, l'article d'origine. */
export function articleProvenance(
  article: NewsArticleResponse,
  collectedAt: string | null,
): Provenance {
  return {
    sources: [
      {
        name: article.publisher,
        url: article.link,
        dataNote: `Publié le ${formatDate(article.publishedAt)}`,
        retrievedAt: collectedAt,
      },
    ],
  };
}

const OFFICIAL_SOURCES_NOTE =
  "Floorlight compte les institutions publiques dont il cite les données : banques centrales, trésors, offices de statistique.";
const ACADEMY_NOTE =
  "Floorlight compte les leçons publiées de ses parcours, celles que l'aperçu de l'Académie montre à tous.";

/** Les institutions publiques citées par Floorlight, chacune vers son site (ADR-063). */
export function officialSourcesProvenance(sources: PublicSourceResponse[]): Provenance {
  return {
    kind: "computed",
    method: OFFICIAL_SOURCES_NOTE,
    sources: sources.map((source) => fromDataSource(source, null)),
  };
}

/** Les leçons publiées : un compte fait par Floorlight sur son propre contenu. */
export function academyProvenance(): Provenance {
  return { kind: "computed", method: ACADEMY_NOTE, sources: [] };
}

/** Les niveaux de la Salle des jeux : un compte fait par Floorlight, détaillé par nature. */
export function gameRoomProvenance(figures: PublicGameRoomFiguresResponse): Provenance {
  const natures = figures.byNature
    .map((nature) => `${String(nature.levels)} « ${nature.label} »`)
    .join(", ");
  return {
    kind: "computed",
    method: `Floorlight compte les niveaux ouverts aux joueurs, activés et au scénario jouable, en ${String(figures.chapters)} chapitres : ${natures}.`,
    sources: [],
  };
}
