import { useReducedMotion } from "motion/react";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import type { WordsPart } from "../types/words";
import { withFrenchSpacing, wordOffsets, wordsOf } from "../utils/choreography";
import { cssVariables } from "../utils/css-variables";

interface WordsProps {
  as?: "h1" | "h2" | "h3" | "p" | "figcaption";
  parts: WordsPart[];
  id?: string;
  className?: string;
  style?: CSSProperties;
  /**
   * Affiché tout de suite, sans montée des mots : pour le premier écran, dont le plus grand texte
   * mesure l'affichage (Lighthouse, LCP) et ne doit pas attendre le script.
   */
  isImmediate?: boolean;
}

function voiced(part: WordsPart, content: ReactNode, key: number): ReactNode {
  if (part.voice === "italic") {
    return <em key={key}>{content}</em>;
  }
  return <Fragment key={key}>{content}</Fragment>;
}

/**
 * Un titre, un chapeau ou une phrase de l'accueil, découpé en mots qui montent l'un après l'autre
 * (ADR-063 D2) : chaque mot est un `span` en ligne qui attend 38 ms de plus que le précédent. Les
 * espaces restent du texte : un lecteur d'écran lit la phrase entière. Avec moins d'animations,
 * le texte reste d'un seul tenant.
 */
export function Words({
  as: Tag = "p",
  parts,
  id,
  className,
  style,
  isImmediate = false,
}: WordsProps) {
  const isReduced = useReducedMotion() === true || isImmediate;
  const offsets = wordOffsets(parts.map((part) => part.text));
  const content = parts.map((part, partIndex) => {
    const separator = partIndex === 0 ? "" : " ";
    if (isReduced) {
      return (
        <Fragment key={partIndex}>
          {separator}
          {voiced(part, withFrenchSpacing(part.text), partIndex)}
        </Fragment>
      );
    }
    const words = wordsOf(part.text).map((word, index) => {
      const position = (offsets[partIndex] ?? 0) + index;
      return (
        <Fragment key={`${String(partIndex)}-${String(index)}`}>
          {index === 0 ? "" : " "}
          <span className="d-word" style={cssVariables({ "--i": position })}>
            {word}
          </span>
        </Fragment>
      );
    });
    return (
      <Fragment key={partIndex}>
        {separator}
        {voiced(part, words, partIndex)}
      </Fragment>
    );
  });
  const count = parts.reduce((total, part) => total + wordsOf(part.text).length, 0);
  return (
    <Tag
      id={id}
      className={className}
      style={isReduced ? style : { ...cssVariables({ "--n": count }), ...style }}
      data-words={isReduced ? undefined : ""}
    >
      {content}
    </Tag>
  );
}
