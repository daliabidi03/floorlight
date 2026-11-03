import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router";

import { formatPlainNumber } from "@/shared/i18n/format";

import { type SourceGroup, sourceGroupAnchor } from "../utils/source-groups";
import { SourceRow } from "./SourceRow";

/** Noms montrés dans le résumé d'une famille repliée : de quoi la reconnaître d'un coup d'œil. */
const PREVIEW_NAMES = 3;

interface SourceGroupSectionProps {
  group: SourceGroup;
  /** Ouverte au premier affichage (la première famille, pour montrer à quoi ressemble une source). */
  isInitiallyOpen?: boolean;
}

/**
 * Une famille de sources, repliable (passe de design 3) : le résumé dit sa nature, son nombre de
 * sources et leurs premiers noms ; ouverte, une ligne par source. Un lien « source » qui vise la
 * famille (`/sources#groupe-rss`) l'ouvre. Élément natif : clavier, lecteurs d'écran et recherche
 * dans la page fonctionnent sans code.
 */
export function SourceGroupSection({ group, isInitiallyOpen = false }: SourceGroupSectionProps) {
  const anchor = sourceGroupAnchor(group.kind);
  const { hash } = useLocation();
  const isTargeted = decodeURIComponent(hash.slice(1)) === anchor;
  const [isOpen, setIsOpen] = useState(isInitiallyOpen || isTargeted);
  const [lastHash, setLastHash] = useState(hash);
  // Un nouveau lien vers cette famille l'ouvre, même si on l'avait refermée
  if (hash !== lastHash) {
    setLastHash(hash);
    if (isTargeted) {
      setIsOpen(true);
    }
  }
  const names = group.sources.slice(0, PREVIEW_NAMES).map((source) => source.name);
  const others = group.sources.length - names.length;
  const count = `${formatPlainNumber(group.sources.length)} ${group.sources.length > 1 ? "sources" : "source"}`;

  return (
    <details
      id={anchor}
      open={isOpen}
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
      className="group scroll-mt-24 border-t border-border"
    >
      {/* Le résumé ne contient qu'un titre et du texte en ligne, comme le veut <summary> */}
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        <h3 className="text-lg">
          {group.title}
          <span className="ml-3 font-numeric text-sm font-normal text-text-muted">{count}</span>
        </h3>
        <ChevronDown
          aria-hidden="true"
          className="col-start-2 row-start-1 mt-1 size-5 text-text-muted transition-transform duration-[var(--duration-fast)] group-open:rotate-180 motion-reduce:transition-none"
        />
        <span className="col-span-2 text-sm text-text-muted">{group.summary}</span>
        {!isOpen && (
          <span className="col-span-2 min-w-0 truncate text-sm text-text-muted">
            {others === 0
              ? names.join(", ")
              : `${names.join(", ")} et ${formatPlainNumber(others)} ${others > 1 ? "autres" : "autre"}`}
          </span>
        )}
      </summary>
      <div className="pb-6">
        <div
          aria-hidden="true"
          className="hidden grid-cols-12 gap-6 border-b border-border pb-2 text-sm text-text-muted lg:grid"
        >
          <span className="col-span-4">Source et licence</span>
          <span className="col-span-4">Ce qu'elle fournit</span>
          <span className="col-span-4">Fréquence et retard</span>
        </div>
        <ul className="flex flex-col">
          {group.sources.map((source) => (
            <SourceRow key={source.code} source={source} />
          ))}
        </ul>
      </div>
    </details>
  );
}
