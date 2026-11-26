import { describe, expect, it } from "vitest";

import { timezoneOptions } from "./timezone-options";

describe("choix du fuseau dans le profil (EXT-241, V-19)", () => {
  it("dit chaque fuseau en clair, jamais son identifiant technique", () => {
    const options = timezoneOptions("Africa/Tunis", [
      "Africa/Tunis",
      "America/Argentina/Buenos_Aires",
    ]);
    const tunis = options.find((option) => option.value === "Africa/Tunis");

    expect(tunis?.label).toMatch(/^UTC\+1, heure .* \(Tunis\)$/);
    expect(options.map((option) => option.label).join(" ")).not.toMatch(/\w+\/\w+/);
    expect(options.find((option) => option.value.endsWith("Buenos_Aires"))?.label).toContain(
      "(Buenos Aires)",
    );
  });

  it("garde le fuseau choisi même s'il n'est pas dans la liste du navigateur", () => {
    expect(timezoneOptions("Etc/GMT-3", ["Africa/Tunis"]).map((option) => option.value)).toContain(
      "Etc/GMT-3",
    );
  });
});
