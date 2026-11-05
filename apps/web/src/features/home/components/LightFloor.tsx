import { useReducedMotion } from "motion/react";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";

import type { AssetClass, PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";
import { useElementWidth } from "@/shared/lib/use-element-width";

import {
  type FloorPlan,
  type FloorTile,
  type FloorView,
  floorPlanOf,
  tileAt,
  tileCorners,
} from "../utils/light-floor";

/** La hauteur du plancher, en part de sa largeur, bornée pour les très grands et petits écrans. */
const HEIGHT_RATIO = 0.27;
const MIN_HEIGHT_PX = 180;
const MAX_HEIGHT_PX = 320;
/** Le bord proche déborde de l'écran : le plancher continue hors du cadre. */
const NEAR_WIDTH_RATIO = 1.7;
const MAX_PIXEL_RATIO = 2;
const LIT_ALPHA = 0.95;
const PRE_OPEN_ALPHA = 0.4;
const CLOSED_ALPHA = 0.16;
/** Le halo d'un point allumé : une tache plus large et très légère, sans filtre coûteux. */
const HALO_SPREAD = 0.56;
const HALO_ALPHA = 0.16;
/** Scintillement des dalles allumées : quelques-unes à la fois, 20 images par seconde au plus. */
const SPARKLE_FRAME_MS = 50;
const SPARKLES_AT_ONCE = 26;
const SPARKLE_LIFE_MS = 1_400;

const CLOSED_COLOR = "#8e8ca8";

const CLASS_TOKENS: Record<AssetClass, string> = {
  EQUITY: "--ray-equity",
  BOND: "--ray-bond",
  COMMODITY: "--ray-commodity",
  FOREX: "--ray-forex",
  INDEX: "--gold",
};

interface Sparkle {
  tile: FloorTile;
  bornAt: number;
}

function viewOf(width: number): FloorView {
  const height = Math.min(MAX_HEIGHT_PX, Math.max(MIN_HEIGHT_PX, width * HEIGHT_RATIO));
  return { width, height, nearWidth: width * NEAR_WIDTH_RATIO };
}

function colorsOf(element: HTMLElement): Record<AssetClass, string> {
  const styles = getComputedStyle(element);
  const read = (token: string) => styles.getPropertyValue(token).trim();
  return {
    EQUITY: read(CLASS_TOKENS.EQUITY),
    BOND: read(CLASS_TOKENS.BOND),
    COMMODITY: read(CLASS_TOKENS.COMMODITY),
    FOREX: read(CLASS_TOKENS.FOREX),
    INDEX: read(CLASS_TOKENS.INDEX),
  };
}

function fillTile(
  context: CanvasRenderingContext2D,
  tile: FloorTile,
  plan: FloorPlan,
  view: FloorView,
  spread = 0,
) {
  const corners = tileCorners(tile, plan.columns, view, spread);
  context.beginPath();
  corners.forEach((corner, index) => {
    if (index === 0) {
      context.moveTo(corner.x, corner.y);
    } else {
      context.lineTo(corner.x, corner.y);
    }
  });
  context.closePath();
  context.fill();
}

function alphaOf(tile: FloorTile): number {
  if (tile.state === "OPEN") {
    return LIT_ALPHA;
  }
  return tile.state === "PRE_OPEN" ? PRE_OPEN_ALPHA : CLOSED_ALPHA;
}

function prepare(canvas: HTMLCanvasElement, view: FloorView): CanvasRenderingContext2D | null {
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  canvas.width = Math.round(view.width * ratio);
  canvas.height = Math.round(view.height * ratio);
  const context = canvas.getContext("2d");
  context?.scale(ratio, ratio);
  return context;
}

function drawFloor(
  canvas: HTMLCanvasElement,
  plan: FloorPlan,
  view: FloorView,
  colors: Record<AssetClass, string>,
) {
  const context = prepare(canvas, view);
  if (context === null) {
    return;
  }
  const lit = plan.tiles.filter((tile) => tile.state === "OPEN");
  context.globalAlpha = HALO_ALPHA;
  for (const tile of lit) {
    context.fillStyle = colors[tile.assetClass];
    fillTile(context, tile, plan, view, HALO_SPREAD);
  }
  for (const tile of plan.tiles) {
    context.globalAlpha = alphaOf(tile);
    context.fillStyle = tile.state === "CLOSED" ? CLOSED_COLOR : colors[tile.assetClass];
    fillTile(context, tile, plan, view);
  }
}

/** Le plancher vit tant qu'il est à l'écran : il s'arrête hors champ et page cachée. */
function useFloorIsVisible(frame: RefObject<HTMLElement | null>) {
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => {
    const element = frame.current;
    if (element === null || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry?.isIntersecting === true);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [frame]);
  return isVisible;
}

function drawSparkles(
  context: CanvasRenderingContext2D,
  sparkles: Sparkle[],
  plan: FloorPlan,
  view: FloorView,
  colors: Record<AssetClass, string>,
  now: number,
) {
  context.clearRect(0, 0, view.width, view.height);
  for (const { tile, bornAt } of sparkles) {
    const life = (now - bornAt) / SPARKLE_LIFE_MS;
    context.globalAlpha = Math.sin(Math.min(1, life) * Math.PI);
    context.fillStyle = tile.assetClass === "INDEX" ? colors.INDEX : "#ffffff";
    fillTile(context, tile, plan, view);
  }
}

/** Quelques dalles allumées scintillent : le plancher respire, seulement où une place est ouverte. */
function useSparkles(
  canvas: HTMLCanvasElement | null,
  plan: FloorPlan,
  view: FloorView,
  isRunning: boolean,
) {
  useEffect(() => {
    const lit = plan.tiles.filter((tile) => tile.state === "OPEN");
    if (canvas === null || !isRunning || lit.length === 0) {
      return undefined;
    }
    const context = prepare(canvas, view);
    if (context === null) {
      return undefined;
    }
    const colors = colorsOf(canvas);
    let sparkles: Sparkle[] = [];
    let frame = 0;
    let lastDrawn = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - lastDrawn < SPARKLE_FRAME_MS || document.hidden) {
        return;
      }
      lastDrawn = now;
      sparkles = sparkles.filter((sparkle) => now - sparkle.bornAt < SPARKLE_LIFE_MS);
      const tile = lit[Math.floor(Math.random() * lit.length)];
      if (sparkles.length < SPARKLES_AT_ONCE && tile !== undefined) {
        sparkles.push({ tile, bornAt: now });
      }
      drawSparkles(context, sparkles, plan, view, colors, now);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [canvas, plan, view, isRunning]);
}

interface LightFloorProps {
  places: PublicPlaceResponse[];
  /** Appelé avec la place sous la souris ou le doigt : la vitre du premier écran la décrit. */
  onHover: (placeCode: string | null) => void;
}

/**
 * Le plancher de lumière (ADR-033 D3), sur l'eau du port : une dalle par instrument, allumée quand
 * sa place est ouverte. Décoratif pour un lecteur d'écran : ses chiffres sont écrits juste à côté,
 * et chaque place se retrouve au clavier dans la fiche « places ouvertes ».
 */
export function LightFloor({ places, onHover }: LightFloorProps) {
  const [frame, width] = useElementWidth<HTMLDivElement>(0);
  const [floor, setFloor] = useState<HTMLCanvasElement | null>(null);
  const [sparkleLayer, setSparkleLayer] = useState<HTMLCanvasElement | null>(null);
  const isReduced = useReducedMotion() === true;
  const isVisible = useFloorIsVisible(frame);
  const plan = useMemo(() => floorPlanOf(places), [places]);
  const view = useMemo(() => viewOf(width), [width]);
  const lastPlace = useRef<string | null>(null);

  useEffect(() => {
    if (floor !== null && width > 0 && plan.tiles.length > 0) {
      drawFloor(floor, plan, view, colorsOf(floor));
    }
  }, [floor, plan, view, width]);
  useSparkles(sparkleLayer, plan, view, isVisible && !isReduced && width > 0);

  function reportPlaceAt(clientX: number, clientY: number) {
    const bounds = floor?.getBoundingClientRect();
    const tile =
      bounds === undefined
        ? null
        : tileAt({ x: clientX - bounds.left, y: clientY - bounds.top }, plan, view);
    const code = tile?.placeCode ?? null;
    if (code !== lastPlace.current) {
      lastPlace.current = code;
      onHover(code);
    }
  }

  return (
    <div
      ref={frame}
      aria-hidden="true"
      className="light-floor pointer-events-none absolute inset-x-0 bottom-0 -z-10"
      style={{ height: view.height }}
    >
      <canvas
        ref={setFloor}
        onPointerMove={(event) => {
          reportPlaceAt(event.clientX, event.clientY);
        }}
        onPointerDown={(event) => {
          reportPlaceAt(event.clientX, event.clientY);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") {
            lastPlace.current = null;
            onHover(null);
          }
        }}
        className="pointer-events-auto absolute inset-0 size-full"
      />
      <canvas ref={setSparkleLayer} className="absolute inset-0 size-full" />
    </div>
  );
}
