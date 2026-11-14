import type { ServiceStateResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";

interface Node {
  /** Nom du service, tel que Prometheus le connaît (job), ou nom d'un composant non mesuré. */
  name: string;
  label: string;
  role: string;
  x: number;
  y: number;
}

/** Les services que Prometheus interroge : le gateway puis les quatre services derrière lui. */
const MEASURED_SERVICES = ["gateway", "core-api", "market-engine", "ai-service", "risk-lab"];

const WIDTH = 640;
const HEIGHT = 380;
const NODE_WIDTH = 144;
const NODE_HEIGHT = 52;

const NODES: Node[] = [
  { name: "browser", label: "Navigateur", role: "React", x: 248, y: 8 },
  { name: "gateway", label: "gateway", role: "porte d'entrée unique", x: 248, y: 104 },
  { name: "core-api", label: "core-api", role: "ordres, portefeuilles", x: 4, y: 208 },
  { name: "market-engine", label: "market-engine", role: "prix, exécution", x: 166, y: 208 },
  { name: "ai-service", label: "ai-service", role: "prédictions, agent", x: 330, y: 208 },
  { name: "risk-lab", label: "risk-lab", role: "stress, actuariat", x: 492, y: 208 },
  { name: "redis", label: "Redis", role: "cotations en direct", x: 84, y: 316 },
  { name: "postgres", label: "PostgreSQL", role: "un schéma par service", x: 248, y: 316 },
  { name: "prometheus", label: "Prometheus", role: "mesure tout, 15 s", x: 412, y: 316 },
];

function nodeOf(name: string): Node {
  const node = NODES.find((candidate) => candidate.name === name);
  if (node === undefined) {
    throw new Error(`nœud inconnu : ${name}`);
  }
  return node;
}

function top(node: Node) {
  return { x: node.x + NODE_WIDTH / 2, y: node.y };
}

function bottom(node: Node) {
  return { x: node.x + NODE_WIDTH / 2, y: node.y + NODE_HEIGHT };
}

/** Liaisons : les requêtes passent par le gateway ; les cotations montent par Redis. */
const REQUESTS: [string, string][] = [
  ["gateway", "core-api"],
  ["gateway", "market-engine"],
  ["gateway", "ai-service"],
  ["gateway", "risk-lab"],
];

function curve(start: { x: number; y: number }, end: { x: number; y: number }): string {
  const middle = (start.y + end.y) / 2;
  return `M${String(start.x)} ${String(start.y)} C${String(start.x)} ${String(middle)} ${String(end.x)} ${String(middle)} ${String(end.x)} ${String(end.y)}`;
}

/** Du bas d'un nœud au haut d'un autre, plus bas : le sens d'une requête. */
function link(from: string, to: string): string {
  return curve(bottom(nodeOf(from)), top(nodeOf(to)));
}

/** Du haut d'un nœud au bas d'un autre, plus haut : le sens d'une cotation qui remonte. */
function rise(from: string, to: string): string {
  return curve(top(nodeOf(from)), bottom(nodeOf(to)));
}

/** Le chemin d'une cotation : du moteur à Redis, de Redis à core-api, puis jusqu'au navigateur. */
const QUOTE_FLOW = [
  link("market-engine", "redis"),
  rise("redis", "core-api"),
  rise("core-api", "gateway"),
  rise("gateway", "browser"),
];

function stateOf(services: ServiceStateResponse[], name: string): boolean | null {
  return services.find((service) => service.name === name)?.isUp ?? null;
}

/**
 * Schéma de l'architecture (chapitre « Sous le capot », ADR-015 D5) : les services, leurs
 * liaisons, et le chemin d'une cotation qui s'anime. Chaque service mesuré par Prometheus porte son
 * état : rond plein (en ligne), creux (hors ligne), pointillé (non mesuré). Décoratif pour les
 * lecteurs d'écran : la liste des services, sous le schéma, dit la même chose.
 */
export function ArchitectureDiagram({ services }: { services: ServiceStateResponse[] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      className="hidden aspect-[640/380] h-auto w-full sm:block"
    >
      {REQUESTS.map(([from, to]) => (
        <path key={to} d={link(from, to)} fill="none" className="stroke-border" strokeWidth={1.5} />
      ))}
      {MEASURED_SERVICES.slice(1).map((name) => (
        <path
          key={name}
          d={`M${String(bottom(nodeOf(name)).x)} ${String(bottom(nodeOf(name)).y)} L${String(top(nodeOf("postgres")).x)} ${String(top(nodeOf("postgres")).y)}`}
          fill="none"
          className="stroke-border"
          strokeWidth={1}
          strokeDasharray="2 4"
        />
      ))}
      {QUOTE_FLOW.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          className="animate-architecture-flow stroke-accent"
          strokeWidth={2}
        />
      ))}
      {NODES.map((node) => {
        const isUp = stateOf(services, node.name);
        const isMeasured = MEASURED_SERVICES.includes(node.name);
        return (
          <g key={node.name}>
            <rect
              x={node.x}
              y={node.y}
              width={NODE_WIDTH}
              height={NODE_HEIGHT}
              rx={8}
              className={classNames(
                "fill-surface-2",
                isUp === false ? "stroke-loss" : "stroke-border",
              )}
              strokeWidth={1.5}
            />
            <text
              x={node.x + 14}
              y={node.y + 22}
              className="fill-text font-numeric text-[13px] font-medium"
            >
              {node.label}
            </text>
            <text x={node.x + 14} y={node.y + 40} className="fill-text-muted text-[11px]">
              {node.role}
            </text>
            {isMeasured && (
              <circle
                cx={node.x + NODE_WIDTH - 14}
                cy={node.y + 17}
                r={5}
                strokeWidth={1.5}
                strokeDasharray={isUp === null ? "2 2" : undefined}
                className={classNames(
                  isUp === true && "fill-gain stroke-gain",
                  isUp === false && "fill-none stroke-loss",
                  isUp === null && "fill-none stroke-text-muted",
                )}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
