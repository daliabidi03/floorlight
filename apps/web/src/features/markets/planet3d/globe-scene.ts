import { geoEquirectangular, geoPath } from "d3-geo";
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import landTopology from "world-atlas/land-110m.json";

import { arcPoints, fibonacciCoordinates, toSpherePoint } from "./globe-geometry";
import {
  ARC_FRAGMENT,
  ARC_VERTEX,
  ATMOSPHERE_FRAGMENT,
  ATMOSPHERE_VERTEX,
  CITY_FRAGMENT,
  CITY_VERTEX,
  LAND_FRAGMENT,
  LAND_VERTEX,
  OCEAN_FRAGMENT,
  OCEAN_VERTEX,
} from "./globe-shaders";

export interface GlobeColors {
  ocean: string;
  oceanNight: string;
  land: string;
  landNight: string;
  rim: string;
  city: string;
  cityClosed: string;
  arc: string;
}

export interface GlobeCity {
  longitude: number;
  latitude: number;
  isOpen: boolean;
}

export interface GlobeArc {
  from: [longitude: number, latitude: number];
  to: [longitude: number, latitude: number];
}

export interface GlobeOptions {
  canvas: HTMLCanvasElement;
  pixelRatio: number;
  pointSize: number;
}

const FIELD_OF_VIEW = 26;
const CAMERA_DISTANCE = 5.6;
const NORTH_TILT_RADIANS = 0.3;
/** Un tour en 7 minutes : la rotation se devine, elle ne se regarde pas. */
const SPIN_RADIANS_PER_SECOND = 0.015;
/** Part du chemin restant parcourue à chaque image : le globe ralentit en arrivant. */
const FACING_EASE = 0.08;
const ATMOSPHERE_RADIUS = 1.2;
const ATMOSPHERE_STRENGTH = 0.55;
const LAND_RADIUS = 1.002;
const CITY_RADIUS = 1.008;
const ARC_SEGMENTS = 64;
const ARC_THICKNESS = 0.0045;
const MASK_WIDTH = 720;
const MASK_HEIGHT = 360;
const OPAQUE = 128;
const ALPHA_CHANNEL = 3;
const CHANNELS = 4;
const SPHERE_DETAIL = 64;
const POINTS_PER_SLICE = 6_000;
/** Sur un écran dense, les bords restent nets sans anticrénelage, coûteux sur téléphone. */
const SHARP_PIXEL_RATIO = 2;

interface ColorUniform {
  value: Color;
}

/** L'angle à parcourir par le chemin le plus court : de Tokyo à New York, pas un tour complet. */
export function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function colorOf(css: string): Color {
  return new Color().setStyle(css, SRGBColorSpace);
}

/** Les terres de Natural Earth en masque : un point de la sphère est-il sur un continent ? */
function landMask(): (longitude: number, latitude: number) => boolean {
  const canvas = document.createElement("canvas");
  canvas.width = MASK_WIDTH;
  canvas.height = MASK_HEIGHT;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) {
    return () => false;
  }
  const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>;
  const projection = geoEquirectangular().fitSize([MASK_WIDTH, MASK_HEIGHT], { type: "Sphere" });
  context.beginPath();
  geoPath(projection, context)(feature(topology, topology.objects.land));
  context.fill();
  const { data } = context.getImageData(0, 0, MASK_WIDTH, MASK_HEIGHT);
  return (longitude, latitude) => {
    const x = Math.min(MASK_WIDTH - 1, Math.floor(((longitude + 180) / 360) * MASK_WIDTH));
    const y = Math.min(MASK_HEIGHT - 1, Math.floor(((90 - latitude) / 180) * MASK_HEIGHT));
    return (data[(y * MASK_WIDTH + x) * CHANNELS + ALPHA_CHANNEL] ?? 0) > OPAQUE;
  };
}

/** Rend la main au navigateur : la page reste fluide pendant le calcul de la planète. */
function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Les points de la sphère posés sur un continent, calculés par tranches : d'un seul tenant, ce
 * calcul gelait un téléphone 189 ms (Lighthouse, 04/11/2026).
 */
export async function buildLandPositions(pointCount: number): Promise<Float32Array> {
  const isLand = landMask();
  await yieldToBrowser();
  const coordinates = fibonacciCoordinates(pointCount);
  await yieldToBrowser();
  const positions: number[] = [];
  for (let start = 0; start < coordinates.length; start += POINTS_PER_SLICE) {
    for (const [longitude, latitude] of coordinates.slice(start, start + POINTS_PER_SLICE)) {
      if (isLand(longitude, latitude)) {
        const [x, y, z] = toSpherePoint(longitude, latitude, LAND_RADIUS);
        positions.push(x, y, z);
      }
    }
    await yieldToBrowser();
  }
  return new Float32Array(positions);
}

/**
 * La planète en WebGL (EXT-11) : océan et atmosphère, continents en points, nuit réelle, villes qui
 * s'allument à l'ouverture de leur place, lueurs entre places ouvertes. Une scène par canevas ;
 * `dispose` rend tout au navigateur.
 */
export class GlobeScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 20);
  private readonly tilt = new Group();
  private readonly earth = new Group();
  private readonly cities = new Group();
  private readonly arcs = new Group();
  private readonly time = { value: 0 };
  private readonly pixelRatio = { value: 1 };
  private readonly sun = { value: new Vector3(0, 0, 1) };
  private readonly colors: Record<keyof GlobeColors, ColorUniform> = {
    ocean: { value: new Color() },
    oceanNight: { value: new Color() },
    land: { value: new Color() },
    landNight: { value: new Color() },
    rim: { value: new Color() },
    city: { value: new Color() },
    cityClosed: { value: new Color() },
    arc: { value: new Color() },
  };
  private readonly land = new Group();
  private readonly pointSize: number;
  private facingRadians = 0;
  private targetFacingRadians = 0;
  private spinRadiansPerSecond = SPIN_RADIANS_PER_SECOND;

  constructor({ canvas, pixelRatio, pointSize }: GlobeOptions) {
    this.pointSize = pointSize * pixelRatio;
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: pixelRatio < SHARP_PIXEL_RATIO,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setClearColor(0x000000, 0);
    this.pixelRatio.value = pixelRatio;
    this.camera.position.z = CAMERA_DISTANCE;
    this.tilt.rotation.x = NORTH_TILT_RADIANS;
    this.tilt.add(this.earth);
    this.scene.add(this.tilt);
    this.earth.add(this.oceanMesh(), this.land, this.cities, this.arcs);
    this.tilt.add(this.atmosphereMesh());
  }

  private oceanMesh(): Mesh {
    const material = new ShaderMaterial({
      vertexShader: OCEAN_VERTEX,
      fragmentShader: OCEAN_FRAGMENT,
      uniforms: {
        uOcean: this.colors.ocean,
        uOceanNight: this.colors.oceanNight,
        uRim: this.colors.rim,
        uSun: this.sun,
      },
    });
    return new Mesh(new SphereGeometry(1, SPHERE_DETAIL, SPHERE_DETAIL), material);
  }

  private atmosphereMesh(): Mesh {
    const material = new ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX,
      fragmentShader: ATMOSPHERE_FRAGMENT,
      uniforms: {
        uRim: this.colors.rim,
        // La coque touche la planète quand sa normale fait cet angle avec la caméra
        uEdge: { value: Math.sqrt(1 - 1 / ATMOSPHERE_RADIUS ** 2) },
        uStrength: { value: ATMOSPHERE_STRENGTH },
      },
      side: BackSide,
      transparent: true,
      depthWrite: false,
    });
    return new Mesh(new SphereGeometry(ATMOSPHERE_RADIUS, SPHERE_DETAIL, SPHERE_DETAIL), material);
  }

  /** Les continents arrivent après l'océan, une fois leurs points calculés. */
  setLand(positions: Float32Array): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    const material = new ShaderMaterial({
      vertexShader: LAND_VERTEX,
      fragmentShader: LAND_FRAGMENT,
      uniforms: {
        uLand: this.colors.land,
        uLandNight: this.colors.landNight,
        uPointSize: { value: this.pointSize },
        uSun: this.sun,
      },
    });
    this.land.add(new Points(geometry, material));
  }

  setColors(colors: GlobeColors): void {
    for (const key of Object.keys(colors) as (keyof GlobeColors)[]) {
      this.colors[key].value.copy(colorOf(colors[key]));
    }
  }

  setSun(longitude: number, latitude: number): void {
    this.sun.value.set(...toSpherePoint(longitude, latitude));
  }

  /** La longitude présentée à la caméra au repos. */
  /** Tourne vers cette longitude : en douceur si `isGradual`, sinon d'un coup (image fixe). */
  setFacing(longitude: number, isGradual = false): void {
    this.targetFacingRadians = (longitude * Math.PI) / 180;
    if (!isGradual) {
      this.facingRadians = this.targetFacingRadians;
    }
  }

  /** Une ville choisie reste face à l'écran : la rotation lente s'arrête. */
  setSpinning(isSpinning: boolean): void {
    this.spinRadiansPerSecond = isSpinning ? SPIN_RADIANS_PER_SECOND : 0;
  }

  setCities(cities: GlobeCity[], arcs: GlobeArc[]): void {
    this.clear(this.cities);
    this.clear(this.arcs);
    if (cities.length > 0) {
      this.cities.add(this.cityPoints(cities));
    }
    arcs.forEach((arc, index) => {
      this.arcs.add(this.arcMesh(arc, index / arcs.length));
    });
  }

  private cityPoints(cities: GlobeCity[]): Points {
    const positions = cities.flatMap(({ longitude, latitude }) =>
      toSpherePoint(longitude, latitude, CITY_RADIUS),
    );
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute(
      "aOpen",
      new BufferAttribute(new Float32Array(cities.map(({ isOpen }) => (isOpen ? 1 : 0))), 1),
    );
    const material = new ShaderMaterial({
      vertexShader: CITY_VERTEX,
      fragmentShader: CITY_FRAGMENT,
      uniforms: {
        uCity: this.colors.city,
        uCityClosed: this.colors.cityClosed,
        uPixelRatio: this.pixelRatio,
        uTime: this.time,
      },
      transparent: true,
      depthWrite: false,
    });
    return new Points(geometry, material);
  }

  private arcMesh({ from, to }: GlobeArc, offset: number): Mesh {
    const points = arcPoints(toSpherePoint(...from), toSpherePoint(...to), ARC_SEGMENTS).map(
      ([x, y, z]) => new Vector3(x, y, z),
    );
    const geometry = new TubeGeometry(
      new CatmullRomCurve3(points),
      ARC_SEGMENTS,
      ARC_THICKNESS,
      6,
      false,
    );
    const material = new ShaderMaterial({
      vertexShader: ARC_VERTEX,
      fragmentShader: ARC_FRAGMENT,
      uniforms: { uArc: this.colors.arc, uTime: this.time, uOffset: { value: offset } },
      transparent: true,
      depthWrite: false,
    });
    return new Mesh(geometry, material);
  }

  private clear(group: Group): void {
    for (const child of [...group.children]) {
      if (child instanceof Mesh || child instanceof Points) {
        (child.geometry as BufferGeometry).dispose();
        (child.material as ShaderMaterial).dispose();
      }
      group.remove(child);
    }
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Dessine une image ; `seconds` fait tourner la Terre et courir les lueurs. */
  render(seconds: number): void {
    this.time.value = seconds;
    this.facingRadians += shortestTurn(this.facingRadians, this.targetFacingRadians) * FACING_EASE;
    this.earth.rotation.y = -this.facingRadians + seconds * this.spinRadiansPerSecond;
    this.renderer.render(this.scene, this.camera);
  }

  setAnimationLoop(callback: ((milliseconds: number) => void) | null): void {
    this.renderer.setAnimationLoop(callback);
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) {
        (object.geometry as BufferGeometry).dispose();
        (object.material as ShaderMaterial).dispose();
      }
    });
    this.renderer.dispose();
  }
}
