/**
 * La place du bouton « ? » tant que le chiffre n'est pas arrivé (ADR-063) : même largeur, rien ne
 * bouge à son arrivée.
 */
export function QuestionSlot() {
  return <span aria-hidden="true" className="inline-block size-11 shrink-0" />;
}
