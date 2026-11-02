/** Adresse d'une leçon de l'Académie (ADR-023) : la bulle « C'est quoi ? » y mène (CTX-03). */
export function lessonPath(slug: string): string {
  return `/academy/lessons/${slug}`;
}
