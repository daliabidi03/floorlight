import type { ReactNode } from "react";

import { SurfaceContext } from "@/shared/lib/surface";

/**
 * Une zone dont les cartes sont en verre (tableau de bord, refonte 2) : fond translucide flouté,
 * bordure fine lumineuse, ombre légère ; opaques sans flou d'arrière-plan ou si l'utilisateur
 * demande moins de transparence (global.css).
 */
export function GlassSurface({ children }: { children: ReactNode }) {
  return <SurfaceContext value="glass">{children}</SurfaceContext>;
}
