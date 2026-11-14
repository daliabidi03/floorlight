import { createContext, type ReactNode } from "react";

/**
 * Ce que l'application ajoute à la ligne d'objectif de chaque en-tête de page (EXT-119) : le bouton
 * qui ouvre Dali sur cette page. Fourni par le cadre de l'application connectée ; rien ailleurs
 * (pages publiques, exemples, tests d'un écran seul).
 */
export const PageAssistantContext = createContext<ReactNode>(null);
