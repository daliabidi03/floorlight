import type { Page } from "@playwright/test";

import academy from "../src/test/fixtures/academy.json" with { type: "json" };

const LESSON_PATH = "/api/v1/lessons/";
const lessons: Record<string, unknown> = academy.lessons;

/**
 * Académie de l'interface seule (API simulée) : les parcours et les leçons relevés sur la
 * plateforme (src/test/fixtures/academy.json) ; une leçon inconnue répond 404, comme core-api.
 */
export async function mockAcademy(page: Page): Promise<void> {
  await page.route("**/api/v1/courses", (route) => route.fulfill({ json: academy.courses }));
  await page.route(
    (url) => url.pathname.startsWith(LESSON_PATH),
    (route) => {
      const slug = new URL(route.request().url()).pathname.slice(LESSON_PATH.length);
      const lesson = lessons[slug];
      return lesson === undefined
        ? route.fulfill({
            status: 404,
            contentType: "application/problem+json",
            json: {
              status: 404,
              code: "LESSON_NOT_FOUND",
              detail: "Cette leçon n'existe pas ou plus.",
            },
          })
        : route.fulfill({ json: lesson });
    },
  );
}
