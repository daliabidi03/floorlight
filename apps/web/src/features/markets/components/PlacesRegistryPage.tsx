import { useState } from "react";
import { Link } from "react-router";

import type { RegisteredPlaceResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import {
  formatDate,
  formatDateTime,
  formatPlainNumber,
  formatTimeZoneName,
} from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TextField } from "@/shared/ui/TextField";
import { TogglePill } from "@/shared/ui/TogglePill";

import { usePlaceRegistry } from "../hooks/usePlaceRegistry";
import { SESSION_STATE_LABELS } from "../utils/labels";
import { countryName, filterPlaces } from "../utils/place-registry";
import { PlaceStateMark } from "./PlaceStateMark";

const PAGE_SIZE = 25;

function placeColumn(place: RegisteredPlaceResponse) {
  return (
    <span className="flex flex-col">
      <Link to={`/markets/places/${place.mic}`} className="font-medium hover:text-accent-text">
        {place.name}
      </Link>
      <span className="font-numeric text-xs text-text-muted">{place.mic}</span>
    </span>
  );
}

/**
 * Toutes les places boursières du monde (EXT-24), de la liste ISO 10383 et de la World Federation of
 * Exchanges. Une place dont Floorlight ne connaît pas les horaires le dit, au lieu d'être cachée.
 */
export function PlacesRegistryPage() {
  const { registry, error, retry } = usePlaceRegistry();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [text, setText] = useState("");
  const [isOpenNow, setIsOpenNow] = useState(false);
  const [isWfeMember, setIsWfeMember] = useState(false);
  const places = registry?.places ?? [];
  const shown = filterPlaces(places, { text, isOpenNow, isWfeMember });
  const openCount = places.filter((place) => place.sessionState === "OPEN").length;
  const memberCount = places.filter((place) => place.isWfeMember).length;
  return (
    <div className="flex flex-col gap-6">
      <Link to="/markets" className="w-fit text-sm text-text-muted hover:text-text">
        Tous les marchés
      </Link>
      <PageHeader title="Places boursières du monde" />
      {error !== null && <ErrorState message={toProblem(error).detail} onRetry={retry} />}
      {registry === null && error === null && <Skeleton className="h-[40rem] w-full" />}
      {registry !== null && (
        <Card
          title={`${formatPlainNumber(places.length)} places`}
          description={`Registre construit le ${formatDate(registry.builtAt)}.`}
        >
          <div className="flex flex-col gap-4">
            {/* Les autres pages comptent ces mêmes places ; la planète, des marchés (ADR-108 D1) */}
            <p className="text-sm text-text-muted">
              La planète compte aussi les changes, les emprunts d'État et les contrats à terme.
            </p>
            <div
              role="group"
              aria-label="Filtres des places"
              className="flex flex-col gap-2 md:flex-row md:items-center"
            >
              <TextField
                label="Rechercher une place"
                isLabelHidden
                type="search"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                }}
                placeholder="Nom, ville, pays, code MIC, indice…"
                maxLength={50}
                className="min-w-0 md:flex-1"
              />
              <TogglePill
                label="Ouvertes maintenant"
                count={openCount}
                isPressed={isOpenNow}
                onChange={setIsOpenNow}
              />
              <TogglePill
                label="Membres de la WFE"
                count={memberCount}
                isPressed={isWfeMember}
                onChange={setIsWfeMember}
              />
            </div>
            <DataTable<RegisteredPlaceResponse>
              caption="Places boursières du monde"
              hasCardsOnPhone
              pageSize={PAGE_SIZE}
              rows={shown}
              getRowId={(place) => place.mic}
              csvFileName="places-boursieres"
              csvOnlyColumns={[
                { header: "Fuseau", value: (place) => formatTimeZoneName(place.timezone) },
              ]}
              emptyState={
                <EmptyState
                  title="Aucune place ne correspond"
                  description="Essayez un pays, une ville, ou retirez un filtre."
                />
              }
              columns={[
                {
                  key: "name",
                  header: "Place",
                  render: placeColumn,
                  sortValue: (place) => place.name,
                  csvValue: (place) => place.name,
                },
                {
                  // Le fuseau sous le pays : le tableau tient sur tablette sans défiler
                  key: "country",
                  header: "Pays et fuseau",
                  render: (place) => (
                    <span className="flex flex-col">
                      {countryName(place.countryCode)}
                      {/* Le fuseau en clair, jamais « America/New_York » (EXT-241, V-03) ; un nom
                      long se coupe plutôt que de pousser la page sur le côté à 320 px (AUD-27) */}
                      <span className="text-xs text-text-muted [overflow-wrap:anywhere]">
                        {formatTimeZoneName(place.timezone)}
                      </span>
                    </span>
                  ),
                  sortValue: (place) => countryName(place.countryCode),
                  csvValue: (place) => countryName(place.countryCode),
                },
                {
                  key: "state",
                  // L'horaire avec l'état (EXT-244) : ouverte jusqu'à quand, ou fermée jusqu'à quand
                  header: "État et horaire",
                  render: (place) => (
                    <span className="flex flex-col items-start gap-1">
                      <PlaceStateMark state={place.sessionState} />
                      {place.nextChangeAt !== null && (
                        <span className="text-xs text-text-muted">
                          jusqu'au {formatDateTime(place.nextChangeAt, timezone)} (votre heure)
                        </span>
                      )}
                    </span>
                  ),
                  sortValue: (place) => place.sessionState ?? "",
                  csvValue: (place) =>
                    place.sessionState === null
                      ? "Horaires non connus"
                      : SESSION_STATE_LABELS[place.sessionState],
                },
                {
                  key: "index",
                  header: "Indice principal",
                  render: (place) => place.indexName ?? "—",
                  sortValue: (place) => place.indexName ?? "",
                  csvValue: (place) => place.indexName ?? "",
                },
              ]}
            />
            <p className="text-sm text-text-muted">
              Sources :{" "}
              {registry.sources.map((source, index) => (
                <span key={source.code}>
                  {index > 0 && " · "}
                  {source.url === null ? (
                    source.name
                  ) : (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-dotted underline-offset-4 hover:text-text"
                    >
                      {source.name}
                    </a>
                  )}
                </span>
              ))}
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
