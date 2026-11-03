/** Adresse d'une leçon de l'Académie (ADR-023) : la bulle « C'est quoi ? » y mène (CTX-03). */
export function lessonPath(slug: string): string {
  return `/academy/lessons/${slug}`;
}

/** La progression d'un élève suivi par le formateur (ADR-027 D5). */
export function learnerPath(userId: string): string {
  return `/academy/learners/${userId}`;
}
