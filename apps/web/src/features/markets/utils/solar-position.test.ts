import { describe, expect, it } from "vitest";

import {
  equationOfTime,
  nightCenter,
  normalizeLongitude,
  solarDeclination,
  subsolarPoint,
} from "./solar-position";

/**
 * Valeurs de référence connues (NOAA, éphémérides) : déclinaison ±23,44° aux solstices et ≈ 0° aux
 * équinoxes ; équation du temps ≈ +16,4 min début novembre, ≈ −14,2 min mi-février.
 */
describe("position du soleil (frontière du jour et de la nuit, EXT-11)", () => {
  it("donne la déclinaison des solstices et des équinoxes", () => {
    expect(solarDeclination(new Date("2026-06-21T12:00:00Z"))).toBeCloseTo(23.44, 0);
    expect(solarDeclination(new Date("2026-12-21T12:00:00Z"))).toBeCloseTo(-23.44, 0);
    expect(Math.abs(solarDeclination(new Date("2026-03-20T12:00:00Z")))).toBeLessThan(0.6);
    expect(Math.abs(solarDeclination(new Date("2026-09-23T12:00:00Z")))).toBeLessThan(0.6);
  });

  it("donne l'équation du temps à ses extrêmes de l'année", () => {
    expect(equationOfTime(new Date("2026-11-03T12:00:00Z"))).toBeCloseTo(16.4, 0);
    expect(equationOfTime(new Date("2026-02-11T12:00:00Z"))).toBeCloseTo(-14.2, 0);
  });

  it("place le soleil au zénith près de Greenwich à midi UTC, et à l'antipode à minuit", () => {
    // 21/06 à 12:00 UTC : équation du temps ≈ −1,6 min → le midi solaire est à +0,4° de longitude
    const noon = subsolarPoint(new Date("2026-06-21T12:00:00Z"));
    expect(noon.longitude).toBeCloseTo(0.4, 0);
    const midnight = subsolarPoint(new Date("2026-06-21T00:00:00Z"));
    expect(Math.abs(midnight.longitude)).toBeGreaterThan(179);
  });

  it("met le centre de la nuit à l'opposé exact du soleil", () => {
    const moment = new Date("2026-10-29T10:00:00Z");
    const sun = subsolarPoint(moment);
    const night = nightCenter(moment);
    expect(night.latitude).toBeCloseTo(-sun.latitude, 6);
    expect(Math.abs(normalizeLongitude(night.longitude - sun.longitude))).toBeCloseTo(180, 6);
  });

  it("ramène une longitude entre −180 et +180", () => {
    expect(normalizeLongitude(190)).toBe(-170);
    expect(normalizeLongitude(-190)).toBe(170);
    expect(normalizeLongitude(45)).toBe(45);
  });
});
