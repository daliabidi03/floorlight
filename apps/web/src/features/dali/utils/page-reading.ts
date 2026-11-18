import { DATA_KIND_LABELS, type DataKind } from "@/shared/ui/data-kinds";

/** Un bloc de la page, dans l'ordre de lecture : son titre et son élément, pour y aller. */
export interface PageBlock {
  title: string;
  heading: HTMLElement;
}

export interface PageSource {
  label: string;
  href: string;
}

/** Ce que la page ouverte montre : ses blocs, la nature de ses données, les sources qu'elle cite. */
export interface PageReading {
  blocks: PageBlock[];
  natures: string[];
  sources: PageSource[];
}

const MAX_SOURCES = 8;

function isShown(element: HTMLElement): boolean {
  return element.closest(".sr-only, [hidden], [aria-hidden='true']") === null;
}

/** Le texte qu'on voit, sans ce qui est réservé aux lecteurs d'écran. */
function visibleText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".sr-only").forEach((hidden) => {
    hidden.remove();
  });
  return copy.textContent.trim();
}

function isDataKind(value: string | undefined): value is DataKind {
  return value !== undefined && value in DATA_KIND_LABELS;
}

/**
 * Lit la page ouverte telle qu'elle est affichée (EXT-150) : rien n'est inventé, rien n'est
 * recopié à la main ; une page qui change se relit d'elle-même. Les blocs sont les titres de
 * niveau 2, les natures viennent des badges de données, les sources des liens vers un autre site.
 */
export function readPage(main: Element | null): PageReading {
  if (main === null) {
    return { blocks: [], natures: [], sources: [] };
  }
  const blocks = [...main.querySelectorAll<HTMLElement>("h2")]
    .filter(isShown)
    .map((heading) => ({ title: visibleText(heading), heading }))
    .filter((block) => block.title !== "");
  const natures = [
    ...new Set(
      [...main.querySelectorAll<HTMLElement>("[data-data-kind]")]
        .map((badge) => badge.dataset.dataKind)
        .filter(isDataKind)
        .map((kind) => DATA_KIND_LABELS[kind].label),
    ),
  ];
  const sources = new Map<string, PageSource>();
  for (const link of main.querySelectorAll<HTMLAnchorElement>("a[href^='http']")) {
    const label = link.textContent.trim();
    if (label !== "" && !sources.has(link.href) && sources.size < MAX_SOURCES) {
      sources.set(link.href, { label, href: link.href });
    }
  }
  return { blocks, natures, sources: [...sources.values()] };
}
