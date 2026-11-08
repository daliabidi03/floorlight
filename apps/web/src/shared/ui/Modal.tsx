import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";

interface ModalProps {
  /** Élément qui ouvre la fenêtre (souvent un <Button>). */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Boutons d'action en bas de la fenêtre. */
  footer?: ReactNode;
  /** Fenêtre large (48rem au lieu de 32) : formulaires à plusieurs colonnes. */
  isWide?: boolean;
}

/** Fenêtre modale accessible : focus piégé, fermeture par Échap, titre annoncé (Radix Dialog). */
export function Modal({
  trigger,
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  isWide = false,
}: ModalProps) {
  return (
    <Dialog.Root
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange === undefined ? {} : { onOpenChange })}
    >
      {trigger !== undefined && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        {/* Même niveau que le panneau latéral : ouverte depuis lui, la fenêtre l'assombrit aussi */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          {...(description === undefined ? { "aria-describedby": undefined } : {})}
          className={classNames(
            "fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-dialog border border-border bg-surface-1 p-6 text-text",
            isWide ? "w-[min(48rem,calc(100vw-2rem))]" : "w-[min(32rem,calc(100vw-2rem))]",
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="font-display text-lg">{title}</Dialog.Title>
            <Dialog.Close
              aria-label="Fermer"
              className="-m-2 inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:text-text"
            >
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {description !== undefined && (
            <Dialog.Description className="mt-2 text-sm text-text-muted">
              {description}
            </Dialog.Description>
          )}
          {children !== undefined && <div className="mt-4">{children}</div>}
          {footer !== undefined && <div className="mt-6 flex justify-end gap-3">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
