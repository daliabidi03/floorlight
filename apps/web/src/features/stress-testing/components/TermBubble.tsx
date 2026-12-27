import { Info } from "lucide-react";
import { Popover } from "radix-ui";

import { useStressGuide } from "../hooks/useStressGuide";
import { thresholdText } from "../utils/term-guides";
import { ImportanceMark } from "./ImportanceMark";

interface TermBubbleProps {
  /** Le code d'un indicateur du stress test, ou d'un terme technique du guide (CET1, PD…). */
  code: string;
  /** Le nom affiché à côté : repris dans le nom du bouton (« C'est quoi : LCR ? »). */
  label: string;
  /** Sa valeur ici, déjà écrite (« 11,8 % en 2027 »). */
  value?: string;
}

function BubbleContent({ code, value }: Pick<TermBubbleProps, "code" | "value">) {
  const { guide } = useStressGuide();
  if (guide === null) {
    return <p className="text-text-muted">Chargement de la définition…</p>;
  }
  const indicator = guide.indicators.find((item) => item.code === code);
  const term = guide.terms.find((item) => item.code === code);
  const entry = indicator ?? term;
  if (entry === undefined) {
    return <p className="text-text-muted">Définition indisponible pour ce terme.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{indicator?.label ?? term?.term}</span>
        <ImportanceMark importance={entry.importance} />
      </p>
      <p>{entry.definition}</p>
      <dl className="flex flex-col gap-1.5 border-t border-border pt-2 text-xs">
        {value !== undefined && (
          <div>
            <dt className="font-medium text-text">Ici</dt>
            <dd className="text-text-muted">{value}</dd>
          </div>
        )}
        {indicator !== undefined && (
          <div>
            <dt className="font-medium text-text">Seuil</dt>
            <dd className="text-text-muted">{thresholdText(indicator)}</dd>
          </div>
        )}
        <div>
          <dt className="font-medium text-text">Pourquoi il compte</dt>
          <dd className="text-text-muted">{entry.why}</dd>
        </div>
      </dl>
      <p className="text-xs text-text-muted">{entry.importanceReason}</p>
    </div>
  );
}

/**
 * La bulle d'un terme technique du stress test (EXT-177) : définition simple, sa valeur ici, son
 * seuil, pourquoi il compte et son repère d'importance. Lue dans le guide du risk-lab, déjà en
 * cache sur la page.
 */
export function TermBubble({ code, label, value }: TermBubbleProps) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`C'est quoi : ${label} ?`}
          className="-m-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Info size={16} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 max-h-[min(36rem,var(--radix-popover-content-available-height))] max-w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <BubbleContent code={code} {...(value === undefined ? {} : { value })} />
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
