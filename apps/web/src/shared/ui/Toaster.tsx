import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { Toast } from "radix-ui";

import { classNames } from "@/shared/lib/class-names";

import { type ToastTone, useToastStore } from "./toast-store";

/** Couleur et geste de chaque ton (docs/02 §8 bis) : validation nette, alerte signalée d'un halo. */
const TONES: Record<ToastTone, { Icon: typeof Info; className: string; gesture: string }> = {
  info: { Icon: Info, className: "text-info-text", gesture: "" },
  success: { Icon: CircleCheck, className: "text-gain-text", gesture: "animate-pop" },
  warning: { Icon: TriangleAlert, className: "text-warning-text", gesture: "animate-signal" },
  error: { Icon: CircleAlert, className: "text-loss-text", gesture: "animate-signal" },
};

const TOAST_DURATION_MS = 6000;

/** Notifications éphémères, annoncées aux lecteurs d'écran ; à placer une fois dans l'application. */
export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  return (
    <Toast.Provider duration={TOAST_DURATION_MS} label="Notification">
      {toasts.map(({ id, title, description, tone, action }) => {
        const { Icon, className, gesture } = TONES[tone];
        return (
          <Toast.Root
            key={id}
            type={tone === "error" || tone === "warning" ? "foreground" : "background"}
            onOpenChange={(open) => {
              if (!open) {
                dismiss(id);
              }
            }}
            className="flex items-start gap-3 rounded-card border border-border bg-surface-2 p-4 text-text data-[state=closed]:animate-toast-out data-[state=open]:animate-toast-in"
          >
            <span className={classNames("mt-0.5 shrink-0 rounded-full", gesture)}>
              <Icon size={18} aria-hidden="true" className={className} />
            </span>
            <div className="flex-1">
              <Toast.Title className="font-semibold">{title}</Toast.Title>
              {description !== undefined && (
                <Toast.Description className="mt-1 text-sm text-text-muted">
                  {description}
                </Toast.Description>
              )}
              {action !== undefined && (
                <Toast.Action
                  altText={action.label}
                  onClick={action.onSelect}
                  className="mt-2 inline-flex min-h-(--control-sm) items-center rounded-field border border-border px-3 text-sm font-medium text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {action.label}
                </Toast.Action>
              )}
            </div>
            <Toast.Close
              aria-label="Fermer la notification"
              className="-m-2 inline-flex size-10 items-center justify-center rounded-field text-text-muted hover:text-text"
            >
              <X size={16} aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
      <Toast.Viewport className="fixed right-4 bottom-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3" />
    </Toast.Provider>
  );
}
