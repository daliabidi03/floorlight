import { describe, expect, it } from "vitest";

import { fakeMoveEvent } from "@/test/fake-command-center";

import { radarLineOf } from "./radar-text";

const NOW = new Date("2026-11-27T15:00:00Z");

/** Le format français met des espaces insécables (« 11,49 % ») : comparés comme des espaces. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value).replace(/[\u00a0\u202f]/g, " ")) as T;
}

describe("un événement du Radar dit en clair (EXT-243, B.4)", () => {
  it("une variation dit son ampleur et son volume, et mène à la fiche", () => {
    expect(plain(radarLineOf(fakeMoveEvent(), NOW))).toEqual({
      what: "HP Inc. +11,49 %, plus forte hausse du jour",
      why: "Volume 3 fois sa moyenne des 60 séances",
      subject: "HPQ",
      icon: "rise",
      to: "/markets/HPQ",
    });
  });

  it("un stop-loss près de son seuil dit le seuil et le dernier cours, dans leur devise", () => {
    const line = plain(
      radarLineOf(
        fakeMoveEvent({
          kind: "RISK",
          subject: "AAPL",
          move: null,
          risk: {
            trigger: "STOP_LOSS",
            side: null,
            quantity: null,
            triggerPrice: "294.71",
            lastPrice: "301.04",
            distanceRatio: 0.021,
            currency: "USD",
            alertCount: null,
          },
        }),
        NOW,
      ),
    );

    expect(line.what).toBe("Votre stop-loss AAPL à 2,1 % de son seuil");
    expect(line.why).toMatch(/^Il vendra sous 294,71\sUSD ; dernier cours 301,04\sUSD$/);
    expect(line.icon).toBe("risk");
  });

  it("une actualité dit son ton, sa source et quand ; une publication dit son jour et sa zone", () => {
    const news = radarLineOf(
      fakeMoveEvent({
        kind: "NEWS",
        subject: "KO",
        move: null,
        news: {
          title: "Coca-Cola raises its dividend",
          publisher: "Yahoo Finance",
          publishedAt: "2026-11-27T12:00:00Z",
          tone: "positive",
          link: null,
        },
      }),
      NOW,
    );
    const agenda = radarLineOf(
      fakeMoveEvent({
        kind: "AGENDA",
        subject: "EA",
        move: null,
        agenda: {
          title: "Monetary policy meeting",
          zone: "EA",
          category: "CENTRAL_BANK",
          day: "2026-12-10",
          startsAt: null,
        },
      }),
      NOW,
    );

    expect(news.why).toMatch(/^Ton positif · Yahoo Finance, il y a 3\sheures$/);
    expect(agenda.subject).toBe("Zone euro");
    expect(agenda.icon).toBe("agenda");
  });
});
