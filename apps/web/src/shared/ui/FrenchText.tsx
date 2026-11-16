import { Fragment, type ReactNode } from "react";

/** Un mot suivi de « : », « ; », « ! », « ? » ou « » », ou « « » suivi d'un mot. */
const UNBREAKABLE = /(\S+ [:;!?»](?=\s|$)|« \S+)/g;

/**
 * Un titre en typographie française (docs/02 §3) : jamais une ligne qui commence par « : »,
 * « ; », « ! », « ? » ou « » », ni qui finit par « « ». Le mot et sa ponctuation restent sur la
 * même ligne ; le texte, lui, ne change pas (même nom lu par les lecteurs d'écran, mêmes tests).
 */
export function FrenchText({ children }: { children: string }): ReactNode {
  const parts = children.split(UNBREAKABLE);
  if (parts.length === 1) {
    return children;
  }
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}
