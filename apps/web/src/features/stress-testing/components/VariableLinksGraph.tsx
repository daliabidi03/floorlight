import { useState } from "react";

import type { VariableLinkResponse } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useVariableLinks } from "../hooks/useVariableLinks";
import {
  type GraphNode,
  linkGraphLayout,
  linkKey,
  linkQualityText,
  linkTitle,
} from "../utils/variable-links";

const VIEW_WIDTH = 720;
const NODE_WIDTH = 184;
const NODE_HEIGHT = 44;
const ROW_HEIGHT = 68;
const NODE_RADIUS = 8;
const LABEL_SIZE = 13;
const ARROW_GAP = 6;

/** « 1 relation retenue », « 3 relations retenues ». */
function retainedText(count: number): string {
  const plural = count > 1 ? "s" : "";
  return `${String(count)} relation${plural} retenue${plural}`;
}

/** Le coin haut gauche d'une variable : les colonnes moins pleines sont centrées. */
function placeOf(node: GraphNode, rows: number, rowsInColumn: number) {
  const columnX = [0, (VIEW_WIDTH - NODE_WIDTH) / 2, VIEW_WIDTH - NODE_WIDTH];
  const offset = ((rows - rowsInColumn) * ROW_HEIGHT) / 2;
  return { x: columnX[node.column] ?? 0, y: offset + node.row * ROW_HEIGHT };
}

function Graph({
  links,
  activeKey,
  onActive,
}: {
  links: VariableLinkResponse[];
  activeKey: string | null;
  onActive: (key: string | null) => void;
}) {
  const layout = linkGraphLayout(links);
  const rowsIn = (column: number) => layout.nodes.filter((node) => node.column === column).length;
  const places = new Map(
    layout.nodes.map((node) => [node.variable, placeOf(node, layout.rows, rowsIn(node.column))]),
  );
  // Une variable que le modèle peut déduire : la conséquence d'une relation retenue
  const deducible = new Set(links.filter((link) => link.isRetained).map((link) => link.target));
  const height = layout.rows * ROW_HEIGHT - (ROW_HEIGHT - NODE_HEIGHT) + 2;
  const retainedCount = links.filter((link) => link.isRetained).length;
  return (
    <svg
      viewBox={`-1 -1 ${String(VIEW_WIDTH + 2)} ${String(height)}`}
      role="img"
      aria-label={`Graphe des liens : ${retainedText(retainedCount)} sur ${String(links.length)}, détaillées dans la liste.`}
      className="hidden h-auto w-full sm:block"
    >
      <defs>
        {(["retained", "rejected"] as const).map((kind) => (
          <marker
            key={kind}
            id={`fleche-${kind}`}
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path
              d="M0,0 L8,4 L0,8 z"
              fill={kind === "retained" ? "var(--accent)" : "var(--text-muted)"}
            />
          </marker>
        ))}
      </defs>
      {links.map((link) => {
        const from = places.get(link.source);
        const to = places.get(link.target);
        if (from === undefined || to === undefined) {
          return null;
        }
        const key = linkKey(link);
        const startX = from.x + NODE_WIDTH;
        const startY = from.y + NODE_HEIGHT / 2;
        const endX = to.x - ARROW_GAP;
        const endY = to.y + NODE_HEIGHT / 2;
        const middleX = (startX + endX) / 2;
        const isActive = key === activeKey;
        return (
          <path
            key={key}
            d={`M${String(startX)},${String(startY)} C${String(middleX)},${String(startY)} ${String(middleX)},${String(endY)} ${String(endX)},${String(endY)}`}
            fill="none"
            stroke={link.isRetained ? "var(--accent)" : "var(--text-muted)"}
            strokeWidth={isActive ? 3 : link.isRetained ? 2 : 1.25}
            strokeDasharray={link.isRetained ? undefined : "5 5"}
            strokeOpacity={activeKey === null || isActive ? 1 : 0.35}
            markerEnd={`url(#fleche-${link.isRetained ? "retained" : "rejected"})`}
            onMouseEnter={() => {
              onActive(key);
            }}
            onMouseLeave={() => {
              onActive(null);
            }}
          >
            <title>{linkTitle(link)}</title>
          </path>
        );
      })}
      {layout.nodes.map((node) => {
        const place = places.get(node.variable);
        if (place === undefined) {
          return null;
        }
        return (
          <g key={node.variable}>
            <rect
              x={place.x}
              y={place.y}
              width={NODE_WIDTH}
              height={NODE_HEIGHT}
              rx={NODE_RADIUS}
              fill="var(--surface-2)"
              stroke={deducible.has(node.variable) ? "var(--accent)" : "var(--border)"}
            />
            <text
              x={place.x + NODE_WIDTH / 2}
              y={place.y + NODE_HEIGHT / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={LABEL_SIZE}
              fill="var(--text)"
            >
              {node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function LinkItem({
  link,
  isActive,
  onActive,
}: {
  link: VariableLinkResponse;
  isActive: boolean;
  onActive: (key: string | null) => void;
}) {
  const key = linkKey(link);
  return (
    <li
      className={classNames(
        "flex flex-col gap-1 rounded-card border p-3 transition-colors",
        isActive ? "border-accent" : "border-border",
      )}
      onMouseEnter={() => {
        onActive(key);
      }}
      onMouseLeave={() => {
        onActive(null);
      }}
    >
      <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-medium text-text">{linkTitle(link)}</span>
        <span
          className={classNames(
            "text-xs font-medium",
            link.isRetained ? "text-accent-text" : "text-text-muted",
          )}
        >
          {link.isRetained ? "Retenue" : "Non retenue"}
        </span>
      </span>
      <span className="text-sm text-text">{link.reading}</span>
      <span className="font-numeric text-xs text-text-muted">{linkQualityText(link)}</span>
      <span className="text-xs text-text-muted">Source : {link.dataSource}</span>
    </li>
  );
}

/**
 * Les liens entre les variables d'un scénario (EXT-166, EXT-168) : chaque relation estimée sur les
 * séries publiées, retenue si les données la soutiennent, avec sa source et sa qualité. Le graphe
 * se lit de gauche à droite, des causes aux conséquences ; la liste dit tout, graphe ou non.
 */
export function VariableLinksGraph() {
  const { links, problem, retry } = useVariableLinks();
  const [activeKey, setActiveKey] = useState<string | null>(null);
  return (
    // Les lectures des relations viennent du serveur : un contenu, pas un libellé (ADR-065 D4)
    <Card
      title="Comment les variables se tiennent"
      actions={<DataBadge kind="computed" />}
      isContent
    >
      {problem !== null ? (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={retry}
        />
      ) : links === null ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <div className="flex flex-col gap-5">
          <p className="max-w-prose text-sm text-text-muted">
            Une cause bouge, ses conséquences suivent. Une relation sert seulement si les chiffres
            publiés la soutiennent.
          </p>
          <Graph links={links} activeKey={activeKey} onActive={setActiveKey} />
          <p aria-hidden="true" className="hidden gap-5 text-xs text-text-muted sm:flex">
            <span className="flex items-center gap-2">
              <span className="h-0.5 w-6 bg-accent" />
              Relation retenue
            </span>
            <span className="flex items-center gap-2">
              <span className="w-6 border-t border-dashed border-text-muted" />
              Non retenue
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-4 rounded-sm border border-accent" />
              Variable que le modèle peut déduire
            </span>
          </p>
          <ul aria-label="Les relations estimées" className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {links.map((link) => (
              <LinkItem
                key={linkKey(link)}
                link={link}
                isActive={linkKey(link) === activeKey}
                onActive={setActiveKey}
              />
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
