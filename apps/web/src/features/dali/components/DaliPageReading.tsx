import { BookOpenText } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router";

import { purposeOf } from "@/shared/lib/page-purposes";

import { useDaliPanelStore } from "../hooks/dali-panel-store";
import { type PageReading, readPage } from "../utils/page-reading";

/** Va au bloc choisi : le panneau se ferme, le titre vient à l'écran et prend le focus. */
function goTo(heading: HTMLElement) {
  if (!heading.hasAttribute("tabindex")) {
    heading.setAttribute("tabindex", "-1");
  }
  heading.scrollIntoView({ block: "start" });
  heading.focus({ preventScroll: true });
}

/**
 * « Comment lire cette page ? » (EXT-150) : son but, ses blocs dans l'ordre (un clic y mène), la
 * nature de ses données et les sources qu'elle cite, lus sur la page telle qu'elle est affichée.
 * Rien n'est demandé au modèle : la réponse est toujours juste, et immédiate.
 */
export function DaliPageReading() {
  const { pathname } = useLocation();
  const setOpen = useDaliPanelStore((state) => state.setOpen);
  const [reading, setReading] = useState<PageReading | null>(null);
  const purpose = purposeOf(pathname);
  // Sur la page de Dali, il n'y a pas d'autre page à lire
  if (pathname === "/dali") {
    return null;
  }
  if (reading === null) {
    return (
      <button
        type="button"
        onClick={() => {
          setReading(readPage(document.querySelector("main")));
        }}
        className="inline-flex min-h-9 items-center gap-2 self-start rounded-full border border-border px-3 text-sm text-text hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <BookOpenText size={16} aria-hidden="true" />
        Comment lire cette page ?
      </button>
    );
  }
  return (
    <section aria-label="Comment lire cette page" className="flex flex-col gap-3 text-sm">
      {purpose !== null && <p className="text-text">{purpose}</p>}
      {reading.blocks.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="font-medium text-text">Dans l&apos;ordre</h3>
          <ol className="flex flex-col gap-1">
            {reading.blocks.map((block, index) => (
              <li key={`${block.title}-${String(index)}`}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    goTo(block.heading);
                  }}
                  className="text-left text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {String(index + 1)}. {block.title}
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
      <p className="text-text-muted">
        <span className="font-medium text-text">Données : </span>
        {reading.natures.length > 0
          ? reading.natures.join(", ")
          : "aucun badge sur cette page ; chaque chiffre vient de la plateforme."}
      </p>
      {reading.sources.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="font-medium text-text">Sources citées</h3>
          <ul className="flex flex-col gap-1">
            {reading.sources.map((source) => (
              <li key={source.href}>
                <a
                  href={source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent-text underline underline-offset-4"
                >
                  {source.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
