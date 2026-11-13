import { describe, expect, it } from "vitest";

import { AVATAR_MAX_BYTES, avatarFileProblem } from "./avatar-file";

function fileOf(size: number, type: string): File {
  return new File([new Uint8Array(size)], "photo", { type });
}

describe("avatarFileProblem", () => {
  it("accepte une image JPEG ou PNG de 2 Mo au plus", () => {
    expect(avatarFileProblem(fileOf(1000, "image/jpeg"))).toBeNull();
    expect(avatarFileProblem(fileOf(AVATAR_MAX_BYTES, "image/png"))).toBeNull();
  });

  it("refuse un autre format, même une image", () => {
    expect(avatarFileProblem(fileOf(1000, "image/gif"))).toBe("Choisissez une image JPEG ou PNG.");
    expect(avatarFileProblem(fileOf(1000, "application/pdf"))).toBe(
      "Choisissez une image JPEG ou PNG.",
    );
  });

  it("refuse une image trop lourde ou un fichier vide", () => {
    expect(avatarFileProblem(fileOf(AVATAR_MAX_BYTES + 1, "image/jpeg"))).toBe(
      "Choisissez une image de 2 Mo au plus.",
    );
    expect(avatarFileProblem(fileOf(0, "image/png"))).toBe("Ce fichier est vide.");
  });
});
