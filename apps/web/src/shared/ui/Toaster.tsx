import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { Toast } from "radix-ui";

import { classNames } from "@/shared/lib/class-names";

import { type ToastTone, useToastStore } from "./toast-store";

const TONES: Record<ToastTone, { Icon: typeof Info; className: string }> = {
  info: { Icon: Info, className: "text-info-text" },
  success: { Icon: CircleCheck, className: "text-gain-text" },
  warning: { Icon: TriangleAlert, className: "text-warning-text" },
  error: { Icon: CircleAlert, className: "text-loss-text" },
};

const TOAST_DURATION_MS = 6000;

/** Notifications éphémères, annoncées aux lecteurs d'écran ; à placer une fois dans l'application. */
export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  return (
    <Toast.Provider duration={TOAST_DURATION_MS} label="Notification">
      {toasts.map(({ id, title, description, tone }) => {
        const { Icon, className } = TONES[tone];
        return (
          <Toast.Root
            key={id}
            type={tone === "error" || tone === "warning" ? "foreground" : "background"}
            onOpenChange={(open) => {
              if (!open) {
                dismiss(id);
              }
            }}
            className="flex items-start gap-3 rounded-card border border-border bg-surface-2 p-4 text-text"
          >
            <Icon
              size={18}
              aria-hidden="true"
              className={classNames("mt-0.5 shrink-0", className)}
            />
            <div className="flex-1">
              <Toast.Title className="font-semibold">{title}</Toast.Title>
              {description !== undefined && (
                <Toast.Description className="mt-1 text-sm text-text-muted">
                  {description}
                </Toast.Description>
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
