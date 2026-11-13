import { Maximize2, Minimize2 } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";
import { useFullscreen } from "@/shared/lib/use-fullscreen";
import { Button } from "@/shared/ui/Button";

import { LatestHeadlines } from "./LatestHeadlines";
import { PlacesNow } from "./PlacesNow";
import { StrongestMoves } from "./StrongestMoves";

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-2">
      <h3 className="text-sm font-medium text-text-muted">{title}</h3>
      {children}
    </section>
  );
}

/**
 * « Que se passe-t-il sur les marchés ? » (tableau de bord, étape C) : en pleine largeur, les places
 * et leur état, les plus fortes variations et les derniers titres, en direct ; en plein écran
 * (API Fullscreen) pour la montrer en grand, sur un écran de salle par exemple.
 */
export function MarketsPulseCard({ title }: { title: string }) {
  const container = useRef<HTMLElement>(null);
  const titleId = useId();
  const { isSupported, isFullscreen, toggle } = useFullscreen(container);
  const surface = useSurfaceClasses();
  return (
    <section
      ref={container}
      aria-labelledby={titleId}
      className={classNames(
        "rounded-card p-6 [&:fullscreen]:overflow-auto [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:bg-bg [&:fullscreen]:p-10",
        surface,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className={classNames(isFullscreen ? "text-3xl" : "text-lg")}>
            {title}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Les places et leur état, les plus fortes variations du jour et les derniers titres, en
            direct.
          </p>
        </div>
        {isSupported && (
          <Button
            variant="secondary"
            size="sm"
            icon={
              isFullscreen ? (
                <Minimize2 size={16} aria-hidden="true" />
              ) : (
                <Maximize2 size={16} aria-hidden="true" />
              )
            }
            onClick={toggle}
          >
            {isFullscreen ? "Quitter le plein écran" : "Plein écran"}
          </Button>
        )}
      </div>
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Column title="Places">
          {/* Zone qui défile : atteignable au clavier pour défiler aux flèches (WCAG 2.1.1) */}
          <div
            tabIndex={isFullscreen ? undefined : 0}
            role="group"
            aria-label="Liste des places, qui défile"
            // Le fondu du bas dit que la liste continue : la dernière ligne coupée n'est pas un défaut
            className={classNames(
              !isFullscreen &&
                "max-h-80 overflow-y-auto overscroll-contain pr-1 [mask-image:linear-gradient(to_bottom,black_85%,transparent)]",
            )}
          >
            <PlacesNow />
          </div>
        </Column>
        <Column title="Plus fortes variations">
          <StrongestMoves count={isFullscreen ? 14 : 7} />
        </Column>
        <Column title="Derniers titres">
          <LatestHeadlines count={isFullscreen ? 10 : 5} />
        </Column>
      </div>
    </section>
  );
}
