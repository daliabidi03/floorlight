import { createContext } from "react";

/**
 * Le niveau de titre des cartes d'une zone : 3 sous une section qui porte déjà un h2 (Mon profil).
 * La propriété `headingLevel` d'une carte l'emporte.
 */
export const CardHeadingLevelContext = createContext<2 | 3>(2);
