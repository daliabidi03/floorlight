import type {
  AssetClass,
  PublicPlaceResponse,
  SessionState,
} from "@/shared/lib/api/generated/market-engine";

/**
 * Le plancher de lumière de la page d'accueil (ADR-033 D3) : la salle de marché vue au sol. Une
 * dalle pour chaque instrument du catalogue, rangée par place, de l'ouest à l'est : l'Amérique à
 * gauche, l'Europe au centre, l'Asie à droite ; les marchés sans lieu unique ferment la marche. Une
 * dalle s'allume quand sa place est ouverte : la lumière traverse le plancher au fil de la journée.
 * Rien de décoratif : seulement des faits publics, sans aucun cours.
 */
export const FLOOR_ROWS = 20;
/** Force de la perspective : 1 / (1 + 3) = le fond de la salle fait un quart de son bord proche. */
const PERSPECTIVE = 3;
/** Le vide autour d'un point de lumière, en fraction de dalle : on voit des points, pas un mur. */
const TILE_GAP = 0.56;

export interface FloorTile {
  placeCode: string;
  assetClass: AssetClass;
  state: SessionState;
  column: number;
  row: number;
}

export interface FloorPlan {
  tiles: FloorTile[];
  columns: number;
}

export interface FloorView {
  width: number;
  height: number;
  /** Largeur du bord proche : plus large que l'écran, le plancher déborde des deux côtés. */
  nearWidth: number;
}

export interface FloorPoint {
  x: number;
  y: number;
}

/** L'ouest d'abord ; une place sans coordonnées (changes, obligations) à la fin. */
function byLongitude(left: PublicPlaceResponse, right: PublicPlaceResponse): number {
  return (left.longitude ?? Number.MAX_VALUE) - (right.longitude ?? Number.MAX_VALUE);
}

/** Toutes les dalles, colonne par colonne, sans trou entre deux places. */
export function floorPlanOf(places: PublicPlaceResponse[]): FloorPlan {
  const tiles: FloorTile[] = [];
  for (const place of [...places].sort(byLongitude)) {
    for (const { assetClass, instruments } of place.instruments) {
      for (let index = 0; index < instruments; index += 1) {
        const position = tiles.length;
        tiles.push({
          placeCode: place.code,
          assetClass,
          state: place.sessionState,
          column: Math.floor(position / FLOOR_ROWS),
          row: position % FLOOR_ROWS,
        });
      }
    }
  }
  return { tiles, columns: Math.ceil(tiles.length / FLOOR_ROWS) };
}

/** Le facteur d'échelle à une profondeur de 0 (bord proche) à 1 (fond de la salle). */
function depthScale(depth: number): number {
  return 1 / (1 + PERSPECTIVE * depth);
}

const FARTHEST_SCALE = depthScale(1);

/** Un point du plancher à l'écran : `across` de 0 à 1 d'un bord à l'autre, `depth` de 0 à 1. */
export function projectOnFloor(across: number, depth: number, view: FloorView): FloorPoint {
  const scale = depthScale(depth);
  return {
    x: view.width / 2 + (across - 0.5) * view.nearWidth * scale,
    y: view.height * (1 - (1 - scale) / (1 - FARTHEST_SCALE)),
  };
}

/** Les quatre coins d'une dalle à l'écran ; `spread` l'élargit pour dessiner son halo. */
export function tileCorners(
  tile: FloorTile,
  columns: number,
  view: FloorView,
  spread = 0,
): FloorPoint[] {
  const margin = (TILE_GAP - spread) / 2;
  const left = (tile.column + margin) / columns;
  const right = (tile.column + 1 - margin) / columns;
  const near = (tile.row + margin) / FLOOR_ROWS;
  const far = (tile.row + 1 - margin) / FLOOR_ROWS;
  return [
    projectOnFloor(left, near, view),
    projectOnFloor(right, near, view),
    projectOnFloor(right, far, view),
    projectOnFloor(left, far, view),
  ];
}

/** La dalle sous la souris ou le doigt, ou rien hors du plancher. */
export function tileAt(point: FloorPoint, plan: FloorPlan, view: FloorView): FloorTile | null {
  const scale = 1 - (1 - point.y / view.height) * (1 - FARTHEST_SCALE);
  const depth = (1 / scale - 1) / PERSPECTIVE;
  const across = 0.5 + (point.x - view.width / 2) / (view.nearWidth * scale);
  if (depth < 0 || depth >= 1 || across < 0 || across >= 1) {
    return null;
  }
  const column = Math.floor(across * plan.columns);
  const row = Math.floor(depth * FLOOR_ROWS);
  return plan.tiles[column * FLOOR_ROWS + row] ?? null;
}

export interface FloorSummary {
  lit: number;
  total: number;
  openPlaces: number;
  placeCount: number;
}

/** Ce que montre le plancher, en chiffres : son alternative textuelle. */
export function floorSummaryOf(places: PublicPlaceResponse[]): FloorSummary {
  const countOf = (place: PublicPlaceResponse) =>
    place.instruments.reduce((sum, item) => sum + item.instruments, 0);
  const open = places.filter((place) => place.sessionState === "OPEN");
  return {
    lit: open.reduce((sum, place) => sum + countOf(place), 0),
    total: places.reduce((sum, place) => sum + countOf(place), 0),
    openPlaces: open.length,
    placeCount: places.length,
  };
}
