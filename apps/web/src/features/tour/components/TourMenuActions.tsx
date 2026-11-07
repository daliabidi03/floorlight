import { Compass, Presentation } from "lucide-react";

import { Button } from "@/shared/ui/Button";

import { useTourStore } from "../hooks/useTourStore";

/** Dans le menu du compte : lancer, reprendre, ou enchaîner le mode démonstration. */
export function TourMenuActions() {
  const { status, stepIndex, start, resume } = useTourStore();
  const canResume = status === "paused" && stepIndex > 0;
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="ghost"
        size="sm"
        icon={<Compass size={16} aria-hidden="true" />}
        onClick={
          canResume
            ? resume
            : () => {
                start(false);
              }
        }
      >
        {canResume ? "Reprendre la visite" : "Visite guidée"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon={<Presentation size={16} aria-hidden="true" />}
        onClick={() => {
          start(true);
        }}
      >
        Mode démonstration
      </Button>
    </div>
  );
}
