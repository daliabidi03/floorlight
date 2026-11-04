import { useEffect, useMemo, useRef } from "react";

import { useMediaQuery } from "@/shared/lib/use-media-query";
import { useNow } from "@/shared/lib/use-now";

import { usePublicPlaces } from "../hooks/usePublicPlaces";
import { openFlows, placeHubs } from "../utils/planet";
import { subsolarPoint } from "../utils/solar-position";
import { facingLongitude } from "./globe-geometry";
import { buildLandPositions, type GlobeColors, GlobeScene } from "./globe-scene";

const ONE_MINUTE_MS = 60_000;
const MAX_PIXEL_RATIO = 2;
const DESKTOP_POINTS = 130_000;
const PHONE_POINTS = 40_000;
const PHONE_WIDTH_PX = 640;
const POINT_SIZE = 1.6;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
/** Les couleurs viennent des tokens : la planète suit le thème et la direction artistique. */
const COLOR_TOKENS: Record<keyof GlobeColors, string> = {
  ocean: "--globe-ocean",
  oceanNight: "--globe-ocean-night",
  land: "--globe-land",
  landNight: "--globe-land-night",
  rim: "--globe-rim",
  city: "--globe-city",
  cityClosed: "--globe-city-closed",
  arc: "--globe-arc",
};

function readColors(): GlobeColors {
  const style = getComputedStyle(document.documentElement);
  const read = (token: string) => style.getPropertyValue(token).trim();
  return {
    ocean: read(COLOR_TOKENS.ocean),
    oceanNight: read(COLOR_TOKENS.oceanNight),
    land: read(COLOR_TOKENS.land),
    landNight: read(COLOR_TOKENS.landNight),
    rim: read(COLOR_TOKENS.rim),
    city: read(COLOR_TOKENS.city),
    cityClosed: read(COLOR_TOKENS.cityClosed),
    arc: read(COLOR_TOKENS.arc),
  };
}

/**
 * La planète des marchés en vraie 3D (EXT-11) : décorative ici, son alternative en mots est à côté
 * d'elle. Elle ne tourne que visible à l'écran ; avec « moins d'animations », une image fixe.
 */
export function PlanetGlobe({
  className,
  focusLongitude,
  label,
}: {
  className?: string;
  /** Longitude à garder face à l'écran (ville choisie) ; sans elle, le globe tourne seul. */
  focusLongitude?: number;
  /** Ce que montre le globe, en mots ; sans ce texte, il est décoratif. */
  label?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<GlobeScene | null>(null);
  const { places } = usePublicPlaces();
  const now = useNow(ONE_MINUTE_MS);
  const isReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const hubs = useMemo(() => placeHubs(places), [places]);
  const sun = subsolarPoint(now);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (canvas === null || container === null) {
      return undefined;
    }
    const scene = new GlobeScene({
      canvas,
      pixelRatio: Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO),
      pointSize: POINT_SIZE,
    });
    sceneRef.current = scene;
    scene.setColors(readColors());
    const pointCount = container.clientWidth < PHONE_WIDTH_PX ? PHONE_POINTS : DESKTOP_POINTS;
    let isShown = true;
    void buildLandPositions(pointCount).then((positions) => {
      if (isShown) {
        scene.setLand(positions);
        scene.render(0);
      }
    });
    const resize = new ResizeObserver(([entry]) => {
      if (entry !== undefined && entry.contentRect.width > 0) {
        scene.resize(entry.contentRect.width, entry.contentRect.height);
        scene.render(0);
      }
    });
    resize.observe(container);
    const theme = new MutationObserver(() => {
      scene.setColors(readColors());
      scene.render(0);
    });
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => {
      isShown = false;
      resize.disconnect();
      theme.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (scene === null) {
      return;
    }
    const open = hubs.filter((hub) => hub.state === "OPEN");
    scene.setSun(sun.longitude, sun.latitude);
    scene.setSpinning(focusLongitude === undefined);
    scene.setFacing(
      focusLongitude ??
        facingLongitude(
          open.map((hub) => hub.longitude),
          sun.longitude,
        ),
      focusLongitude !== undefined && !isReducedMotion,
    );
    scene.setCities(
      hubs.map(({ longitude, latitude, state }) => ({
        longitude,
        latitude,
        isOpen: state === "OPEN",
      })),
      openFlows(hubs).map(([from, to]) => ({
        from: [from.longitude, from.latitude],
        to: [to.longitude, to.latitude],
      })),
    );
    scene.render(0);
  }, [hubs, sun.longitude, sun.latitude, focusLongitude, isReducedMotion]);

  useEffect(() => {
    const scene = sceneRef.current;
    const container = containerRef.current;
    if (scene === null || container === null || isReducedMotion) {
      return undefined;
    }
    const startedAt = performance.now();
    // Elle ne dessine que visible : hors de l'écran, aucune image, aucune charge
    const visibility = new IntersectionObserver(([entry]) => {
      scene.setAnimationLoop(
        entry?.isIntersecting === true
          ? (milliseconds) => {
              scene.render((milliseconds - startedAt) / 1_000);
            }
          : null,
      );
    });
    visibility.observe(container);
    return () => {
      visibility.disconnect();
      scene.setAnimationLoop(null);
    };
  }, [isReducedMotion]);

  return (
    <div
      ref={containerRef}
      className={className}
      {...(label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      <canvas ref={canvasRef} className="block size-full" />
    </div>
  );
}
