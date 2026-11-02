import type { CoursesResponse, LessonResponse } from "@/shared/lib/api/generated/core-api";

import type { FakeHandler } from "./fake-api";
import academy from "./fixtures/academy.json";
import { jsonResponse } from "./render";

/**
 * Contenu de l'Académie tel que l'API le sert (GET /api/v1/courses et GET /api/v1/lessons/{slug},
 * relevés le 02/11/2026 sur la plateforme, compte de démonstration trader) : les vrais parcours et
 * les vraies leçons, chargés par la migration V40 (ADR-023 D1).
 */
export const FAKE_COURSES = academy.courses as CoursesResponse;
export const FAKE_LESSONS = academy.lessons as Record<string, LessonResponse>;

export function fakeLesson(slug: string): LessonResponse {
  const lesson = FAKE_LESSONS[slug];
  if (lesson === undefined) {
    throw new Error(`Leçon absente du relevé : ${slug}`);
  }
  return lesson;
}

/** Les routes de l'Académie : les parcours, et chaque leçon à son adresse. */
export function academyHandlers(): Record<string, FakeHandler> {
  const handlers: Record<string, FakeHandler> = {
    "GET /api/v1/courses": () => jsonResponse(200, FAKE_COURSES),
  };
  for (const [slug, lesson] of Object.entries(FAKE_LESSONS)) {
    handlers[`GET /api/v1/lessons/${slug}`] = () => jsonResponse(200, lesson);
  }
  return handlers;
}
