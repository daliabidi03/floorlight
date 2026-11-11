import { Table2 } from "lucide-react";
import { lazy, memo, Suspense, useDeferredValue, useMemo, useState } from "react";

import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { useNow } from "@/shared/lib/use-now";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { SelectField } from "@/shared/ui/SelectField";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import type { LiveQuote } from "../api/quote-store";
import { PlanetStage } from "../planet3d/PlanetStage";
import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { usePublicPlaces } from "../hooks/usePublicPlaces";
import {
  citiesByName,
  cityOptionText,
  liveCityChips,
  openPlaceCount,
  openPlacesText,
  overTheCounter,
  type PlaceHub,
  placeHubs,
  planetTakeaway,
} from "../utils/planet";
import { PlaceDetails } from "./PlaceDetails";
import { PlacesTable } from "./PlacesTable";
import { SessionStateBadge } from "./SessionStateBadge";

// La carte (d3-geo et les terres de Natural Earth) n'est chargée qu'avec elle
const PlanetMap = lazy(async () => ({ default: (await import("./PlanetMap")).PlanetMap }));

const ONE_MINUTE_MS = 60_000;
const TOUCH_SCREEN_QUERY = "(max-width: 1023px) and (pointer: coarse)";
/** Hauteur réservée aux lignes sous la liste des villes (gré à gré, « À retenir », légende, sources). */
const PLANET_FOOTER_HEIGHT = "min-h-44";

type Variant = "full" | "compact";

/** Place réservée au dessin pendant son chargement : rien ne bouge quand il arrive. */
function MapPlaceholder() {
  return <Skeleton className="aspect-[2/1] h-auto w-full" />;
}

/**
 * Place réservée pendant le chargement des places, à la forme de la planète : carte (2:1), détail
 * de la ville, liste des villes et lignes du bas. Rien ne bouge quand les données arrivent.
 */
function PlanetPlaceholder({ isCompact }: { isCompact: boolean }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <div
        className={classNames(
          "grid gap-5",
          isCompact ? "lg:grid-cols-[3fr_2fr]" : "lg:grid-cols-[2fr_1fr]",
        )}
      >
        <MapPlaceholder />
        <Skeleton className="h-40 w-full lg:h-full" />
      </div>
      <Skeleton className="h-10 w-full" />
      <Skeleton className={classNames("w-full", PLANET_FOOTER_HEIGHT)} />
    </div>
  );
}

/** Les trois états d'une ville sur la carte : la forme dit l'état, pas seulement la couleur. */
function Legend() {
  return (
    <ul
      aria-label="Légende de la carte"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted"
    >
      <li className="flex items-center gap-1.5">
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
          <circle cx={6} cy={6} r={4} className="fill-accent" />
        </svg>
        ouverte, allumée
      </li>
      <li className="flex items-center gap-1.5">
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
          <circle
            cx={6}
            cy={6}
            r={4}
            strokeWidth={1.5}
            strokeDasharray="2 2"
            className="fill-none stroke-accent"
          />
        </svg>
        pré-ouverture
      </li>
      <li className="flex items-center gap-1.5">
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true">
          <circle
            cx={6}
            cy={6}
            r={3.5}
            strokeWidth={1.4}
            className="fill-surface-1 stroke-text-muted"
          />
        </svg>
        fermée
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="size-3 rounded-sm bg-[var(--planet-night)]" />
        la nuit, à l'heure réelle
      </li>
    </ul>
  );
}

interface PlanetViewProps {
  variant: Variant;
  places: PublicPlaceResponse[];
  locationSourceText: string;
  quotes: Record<string, LiveQuote>;
  canReadMarkets: boolean;
}

/**
 * La planète, ses villes et leurs places ; la ville désignée est détaillée à côté. Mémorisée : elle
 * ne se redessine qu'avec ses cotations différées, en tranches de quelques millisecondes (NFR-01).
 */
const PlanetView = memo(function PlanetView({
  variant,
  places,
  locationSourceText,
  quotes,
  canReadMarkets,
}: PlanetViewProps) {
  const now = useNow(ONE_MINUTE_MS);
  const timezone = usePreferencesStore((state) => state.timezone);
  const [chosenCity, setChosenCity] = useState<string | null>(null);
  const [isTableShown, setIsTableShown] = useState(false);
  // Sur écran tactile, la carte reste plate : plus légère, et ses villes se touchent (ADR-030 D3)
  const isTouchScreen = useMediaQuery(TOUCH_SCREEN_QUERY);
  const hubs = useMemo(() => placeHubs(places), [places]);
  const otc = overTheCounter(places);
  const chips = useMemo(() => liveCityChips(hubs), [hubs]);
  const selected: PlaceHub | null =
    hubs.find((hub) => hub.city === chosenCity) ??
    hubs.find((hub) => hub.state === "OPEN") ??
    hubs[0] ??
    null;
  const isCompact = variant === "compact";
  const openCount = places.filter((place) => place.sessionState === "OPEN").length;
  const summary = `Carte du monde : ${String(openCount)} places de cotation ouvertes sur ${String(places.length)}, dans ${String(hubs.length)} villes ; la nuit couvre la moitié du globe opposée au soleil.`;

  const flatMap = (
    <PlanetMap
      hubs={hubs}
      now={now}
      selectedCity={selected?.city ?? null}
      onSelect={setChosenCity}
      summary={summary}
      isCompact={isCompact}
    />
  );

  const tableButton = (
    <Button
      variant="ghost"
      size="sm"
      className="self-start"
      icon={<Table2 size={16} aria-hidden="true" />}
      aria-expanded={isTableShown}
      onClick={() => {
        setIsTableShown(!isTableShown);
      }}
    >
      {isTableShown ? "Masquer le tableau des places" : "Voir les places en tableau"}
    </Button>
  );
  const credits = (
    <p className="text-xs text-text-muted">
      Villes : {locationSourceText}. Terres : Natural Earth 1:110m, paquet world-atlas (domaine
      public). Nuit : position du soleil calculée à la minute (formules de la NOAA). États des
      places : horaires et jours fériés publiés, calculés par le serveur.
    </p>
  );

  return (
    <div className="flex flex-col gap-4">
      <div
        className={classNames(
          "grid gap-5",
          isCompact ? "lg:grid-cols-[3fr_2fr]" : "lg:grid-cols-[2fr_1fr]",
        )}
      >
        <div className="min-w-0">
          <Suspense fallback={<MapPlaceholder />}>
            {isTouchScreen ? (
              flatMap
            ) : (
              <div
                className={classNames(
                  "flex items-center justify-center",
                  isCompact ? "min-h-[19rem]" : "min-h-[26rem]",
                )}
              >
                <PlanetStage
                  className="relative size-full"
                  frameClassName={classNames(
                    "relative aspect-square w-full overflow-hidden",
                    isCompact ? "max-w-[19rem]" : "max-w-[26rem]",
                  )}
                  label={summary}
                  fallback={flatMap}
                  {...(selected === null ? {} : { focusLongitude: selected.longitude })}
                />
              </div>
            )}
          </Suspense>
        </div>
        {/* Sur grand écran, le détail prend la hauteur de la carte et défile : survoler une ville
            ne déplace rien sur la page. Sous la carte (tablette, téléphone), il est borné de même
            et défile, avec un fondu qui dit que la liste continue (passe de design 3) */}
        <div className="relative min-w-0">
          <div className="max-h-72 overflow-y-auto [mask-image:linear-gradient(to_bottom,black_85%,transparent)] lg:absolute lg:inset-0 lg:max-h-none">
            {/* Un panneau par ville : rien n'y est déplacé quand la ville change (CLS nul) */}
            {selected !== null && (
              <PlaceDetails
                key={selected.city}
                hub={selected}
                now={now}
                userTimezone={timezone}
                quotes={quotes}
                canReadMarkets={canReadMarkets}
              />
            )}
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Villes de la carte"
        className="flex flex-col gap-3 md:flex-row md:items-end md:gap-6"
      >
        <SelectField
          label="Choisir une ville"
          className="shrink-0 md:w-72"
          value={selected?.city ?? ""}
          options={citiesByName(hubs).map((hub) => ({
            value: hub.city,
            label: cityOptionText(hub),
          }))}
          onChange={(event) => {
            setChosenCity(event.target.value);
          }}
        />
        {chips.length > 0 && (
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-sm text-text-muted">
              Ouvertes ou en pré-ouverture : places ouvertes, sur toutes celles de la ville
            </p>
            <div className="flex flex-wrap gap-2">
              {chips.map((hub) => (
                <Button
                  key={hub.city}
                  variant="secondary"
                  size="sm"
                  aria-pressed={hub.city === selected?.city}
                  // Ni graisse ni taille qui changent : la ville choisie ne pousse pas ses voisines
                  className={
                    hub.city === selected?.city ? "border-accent bg-surface-2 text-accent-text" : ""
                  }
                  onFocus={() => {
                    setChosenCity(hub.city);
                  }}
                  onClick={() => {
                    setChosenCity(hub.city);
                  }}
                >
                  {/* Le nom lu commence par le texte visible (WCAG 2.5.3) ; « 1/2 » est dit en toutes lettres */}
                  {hub.city}
                  <span aria-hidden="true" className="font-numeric text-sm">
                    {String(openPlaceCount(hub))}/{String(hub.places.length)}
                  </span>
                  <span className="sr-only">{`, ${openPlacesText(hub)}`}</span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={classNames("flex flex-col gap-4", PLANET_FOOTER_HEIGHT)}>
        {otc.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-text-muted">
            <span>De gré à gré, sans lieu unique :</span>
            {otc.map((place) => (
              <span key={place.code} className="inline-flex items-center gap-1.5">
                <span className="text-text">{place.name}</span>
                <SessionStateBadge state={place.sessionState} />
              </span>
            ))}
          </p>
        )}

        <TakeawayLine>{planetTakeaway(places, timezone)}</TakeawayLine>
        {isCompact ? (
          <MoreDetails label="Légende, tableau et sources">
            <Legend />
            {tableButton}
            {credits}
          </MoreDetails>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Legend />
              {tableButton}
            </div>
            {credits}
          </>
        )}
      </div>
      {isTableShown && (
        <PlacesTable
          places={places}
          now={now}
          userTimezone={timezone}
          quotes={quotes}
          canReadMarkets={canReadMarkets}
        />
      )}
    </div>
  );
});

/** Les cotations des instruments repères, pour un utilisateur qui peut les lire. */
function LivePlanetView(props: Omit<PlanetViewProps, "quotes" | "canReadMarkets">) {
  const symbols = props.places
    .map((place) => place.referenceSymbol)
    .filter((symbol): symbol is string => symbol !== null);
  const { quotes } = useLiveQuotes(symbols);
  const deferredQuotes = useDeferredValue(quotes);
  return <PlanetView {...props} quotes={deferredQuotes} canReadMarkets />;
}

/**
 * « La planète des marchés » (EXT-11) : chaque place de cotation du catalogue s'allume à son
 * ouverture et s'éteint à sa clôture, à l'heure réelle, sur une carte du monde où la nuit avance
 * avec le soleil. Visiteurs : états et heures (faits publics) ; utilisateurs connectés : aussi la
 * variation du jour de l'instrument repère de chaque place, en direct.
 */
export function MarketsPlanet({ variant }: { variant: Variant }) {
  const { places, locationSource, isLoading, error, retry } = usePublicPlaces();
  const { hasPermission } = useCurrentUser();

  if (isLoading) {
    return <PlanetPlaceholder isCompact={variant === "compact"} />;
  }
  if (error !== null) {
    const problem = toProblem(error);
    return (
      <ErrorState message={problem.detail} correlationId={problem.correlationId} onRetry={retry} />
    );
  }
  if (places.length === 0) {
    return (
      <EmptyState
        title="Aucune place de cotation"
        description="Le catalogue ne compte aucune place pour l'instant : un administrateur peut en ajouter depuis « Données de marché »."
      />
    );
  }
  const locationSourceText =
    locationSource === null
      ? "source non disponible"
      : `${locationSource.name} — ${locationSource.licence}`;
  return hasPermission("market:read") ? (
    <LivePlanetView variant={variant} places={places} locationSourceText={locationSourceText} />
  ) : (
    <PlanetView
      variant={variant}
      places={places}
      locationSourceText={locationSourceText}
      quotes={{}}
      canReadMarkets={false}
    />
  );
}
