import { Popover } from "radix-ui";
import {
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";

import { classNames } from "@/shared/lib/class-names";
import type { Provenance } from "@/shared/lib/provenance";

import { SourceCard } from "./SourceCard";

/** Une fiche ne s'ouvre pas au simple passage de la souris sur la page. */
const OPEN_DELAY_MS = 120;
/** Le temps d'amener la souris du chiffre à la fiche, pour cliquer sur « source ». */
const CLOSE_DELAY_MS = 220;

interface SourceHintProps {
  provenance: Provenance;
  /** Ce dont parle le chiffre, ajouté pour les lecteurs d'écran : « actions » après « 956 ». */
  label?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Un chiffre et sa fiche de source (ADR-033 D4). La fiche s'ouvre au survol et au focus clavier, et
 * d'un toucher sur mobile. Au clavier, Entrée entre dans la fiche pour atteindre « source » ; Échap
 * revient au chiffre, Tab passe au chiffre suivant.
 */
export function SourceHint({ provenance, label, className, children }: SourceHintProps) {
  const [isOpen, setIsOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const content = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hasFocusInside = useRef(false);
  /** Vrai quand la fiche rend le focus au chiffre : ce retour ne doit pas la rouvrir. */
  const isGivingFocusBack = useRef(false);

  function schedule(next: boolean, delay: number) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setIsOpen(next);
    }, delay);
  }

  function onPointerEnter(event: PointerEvent) {
    if (event.pointerType === "mouse") {
      schedule(true, OPEN_DELAY_MS);
    }
  }

  function onPointerLeave(event: PointerEvent) {
    if (event.pointerType === "mouse") {
      schedule(false, CLOSE_DELAY_MS);
    }
  }

  function onFocus(event: FocusEvent<HTMLButtonElement>) {
    if (isGivingFocusBack.current) {
      isGivingFocusBack.current = false;
    } else if (event.currentTarget.matches(":focus-visible")) {
      setIsOpen(true);
    }
  }

  function onBlur(event: FocusEvent<HTMLButtonElement>) {
    if (!(event.relatedTarget instanceof Node && content.current?.contains(event.relatedTarget))) {
      schedule(false, 0);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const link = content.current?.querySelector("a");
    if (isOpen && (event.key === "Enter" || event.key === " ") && link !== undefined) {
      event.preventDefault();
      link?.focus();
    }
  }

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        ref={trigger}
        type="button"
        data-source-hint=""
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={classNames(
          "cursor-help text-left decoration-current decoration-dotted decoration-1 underline-offset-4 hover:underline focus-visible:underline",
          className,
        )}
      >
        {children}{" "}
        <span className="sr-only">{label === undefined ? "" : `${label} `}: voir la source</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          ref={content}
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (hasFocusInside.current) {
              isGivingFocusBack.current = true;
              trigger.current?.focus();
            }
            hasFocusInside.current = false;
          }}
          onFocusCapture={() => {
            hasFocusInside.current = true;
          }}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          className="z-50 max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-border bg-surface-1 p-4 text-sm text-text shadow-[0_18px_48px_var(--pane-shadow)]"
        >
          <SourceCard provenance={provenance} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
