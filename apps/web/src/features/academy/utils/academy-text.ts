/** Durée d'une leçon : « 7 min ». */
export function durationText(minutes: number): string {
  return `${String(minutes)} min`;
}

/** Place d'une leçon dans son parcours : « leçon 7 sur 8 ». */
export function positionText(position: number, lessonCount: number): string {
  return `leçon ${String(position)} sur ${String(lessonCount)}`;
}
