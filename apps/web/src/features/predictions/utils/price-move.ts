const DISTANCES: Record<string, string> = {
  "-1": "la veille",
  "0": "le jour même",
  "1": "le lendemain",
};

/** La distance entre un élément et la séance : un article du lendemain ne peut pas l'annoncer. */
export function distanceText(dayDistance: number): string {
  return DISTANCES[String(dayDistance)] ?? "";
}
