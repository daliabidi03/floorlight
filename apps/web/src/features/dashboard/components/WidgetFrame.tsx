import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { Button } from "@/shared/ui/Button";

const DRAG_FORMAT = "text/plain";

interface WidgetFrameProps {
  label: string;
  /** Largeur dans la grille du tableau de bord (toute la ligne sur grand écran, ou une demie). */
  className?: string | undefined;
  index: number;
  count: number;
  isEditing: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  /** Un glisser commence sur ce widget */
  onDragStart: () => void;
  /** Un widget glissé est lâché sur celui-ci */
  onDrop: () => void;
  children: ReactNode;
}

/**
 * Un widget du tableau de bord (UI-02). En personnalisation : il se glisse-dépose, et les mêmes
 * gestes existent au clavier (Monter, Descendre, Retirer).
 */
export function WidgetFrame({
  label,
  className,
  index,
  count,
  isEditing,
  onMove,
  onRemove,
  onDragStart,
  onDrop,
  children,
}: WidgetFrameProps) {
  const [isDropTarget, setIsDropTarget] = useState(false);
  const frameRef = useRef<HTMLLIElement>(null);
  if (!isEditing) {
    // min-w-0 : un tableau large défile dans sa carte au lieu d'élargir la page (NFR-03)
    return <li className={classNames("min-w-0", className)}>{children}</li>;
  }
  return (
    <li
      ref={frameRef}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDropTarget(true);
      }}
      onDragLeave={() => {
        setIsDropTarget(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDropTarget(false);
        onDrop();
      }}
      className={classNames(
        "flex min-w-0 flex-col gap-2 rounded-card border-2 border-dashed p-2",
        isDropTarget ? "border-accent" : "border-border",
        className,
      )}
    >
      <div
        role="group"
        aria-label={`Réglages du widget « ${label} »`}
        className="flex flex-wrap items-center gap-2"
      >
        {/* Poignée : seule elle lance le glisser, tout le widget sert de cible */}
        <span
          draggable
          data-drag-handle
          title="Glisser pour déplacer"
          onDragStart={(event) => {
            // Le widget glissé est retenu par l'écran ; la donnée sert seulement à lancer le geste
            onDragStart();
            event.dataTransfer.setData(DRAG_FORMAT, String(index));
            event.dataTransfer.effectAllowed = "move";
            if (frameRef.current !== null) {
              event.dataTransfer.setDragImage(frameRef.current, 0, 0);
            }
          }}
          className="cursor-grab text-text-muted"
        >
          <GripVertical size={18} aria-hidden="true" />
        </span>
        <span className="mr-auto text-sm font-medium">{label}</span>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Monter « ${label} »`}
          disabled={index === 0}
          onClick={() => {
            onMove(index, index - 1);
          }}
        >
          <ArrowUp size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Descendre « ${label} »`}
          disabled={index === count - 1}
          onClick={() => {
            onMove(index, index + 1);
          }}
        >
          <ArrowDown size={16} aria-hidden="true" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<X size={16} aria-hidden="true" />}
          aria-label={`Retirer « ${label} »`}
          onClick={onRemove}
        >
          Retirer
        </Button>
      </div>
      {children}
    </li>
  );
}
