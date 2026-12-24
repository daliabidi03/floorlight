import { classNames } from "@/shared/lib/class-names";
import { BRIEF_MAX_WORDS, wordCount } from "@/shared/lib/word-count";

import { CardHint } from "./CardHint";

/**
 * Le résumé d'un élément de liste (une leçon, un niveau, un défi) : visible s'il tient en 12 mots,
 * derrière ⓘ sinon, en entier (docs/02 règle n° 1 ; EXT-242, B.3 : un en-tête et un habillage plus
 * courts font entrer ces listes dans le premier écran). Rien n'est retiré : la bulle garde le texte.
 */
export function BriefText({
  text,
  title,
  className,
  hasHint = true,
}: {
  text: string;
  /** Le nom de l'élément, pour la bulle : « C'est quoi : <title> ». */
  title: string;
  className?: string;
  /** Faux quand l'écran ouvert par l'élément commence par ce texte : pas de ⓘ répété à chaque ligne. */
  hasHint?: boolean;
}) {
  if (wordCount(text) <= BRIEF_MAX_WORDS) {
    return <span className={classNames("block", className)}>{text}</span>;
  }
  if (!hasHint) {
    return null;
  }
  return (
    <span className="relative z-10 inline-flex">
      <CardHint title={title} text={text} />
    </span>
  );
}
