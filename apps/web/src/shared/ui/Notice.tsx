import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";

type NoticeTone = "success" | "info" | "warning" | "error";

const TONES: Record<NoticeTone, { border: string; text: string; Icon: typeof Info }> = {
  success: { border: "border-gain", text: "text-gain-text", Icon: CircleCheck },
  info: { border: "border-info", text: "text-info-text", Icon: Info },
  warning: { border: "border-warning", text: "text-warning-text", Icon: TriangleAlert },
  error: { border: "border-loss", text: "text-loss-text", Icon: TriangleAlert },
};

interface NoticeProps {
  tone: NoticeTone;
  title: string;
  children?: ReactNode;
}

/**
 * Message dans la page (résultat d'un formulaire, alerte). Les erreurs sont annoncées immédiatement
 * (role="alert"), les autres poliment (role="status").
 */
export function Notice({ tone, title, children }: NoticeProps) {
  const { border, text, Icon } = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={classNames("flex flex-col gap-2 rounded-card border bg-surface-1 p-4", border)}
    >
      <p className={classNames("flex items-center gap-2 font-semibold", text)}>
        <Icon size={18} aria-hidden="true" />
        {title}
      </p>
      {children !== undefined && <div className="text-sm text-text">{children}</div>}
    </div>
  );
}
