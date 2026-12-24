import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { PageHeader } from "./PageHeader";
import { PageSectionContext } from "./page-section";

function headerAt(path: string, theme: "dark" | "light", section?: string) {
  document.documentElement.dataset.theme = theme;
  const header = <PageHeader title="Une page" actions={<button type="button">Agir</button>} />;
  return render(
    <MemoryRouter initialEntries={[path]}>
      {section === undefined ? (
        header
      ) : (
        <PageSectionContext.Provider value={section}>{header}</PageSectionContext.Provider>
      )}
    </MemoryRouter>,
  );
}

/**
 * EXT-243, A.2 n° 4 (ADR-110) : une page de travail n'a plus d'image décorative dans son en-tête ;
 * elle remplace l'image de chaque page (EXT-108). La partie publique garde la sienne.
 */
describe("image de l'en-tête de page", () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it("aucune image sur une page de travail, avec l'en-tête de l'application ou l'ancien", () => {
    expect(
      headerAt("/dashboard", "dark", "Salle de marché").container.querySelector("img"),
    ).toBeNull();
    expect(headerAt("/stress-testing", "dark").container.querySelector("img")).toBeNull();
  });

  it("une page éditoriale garde sa vignette, une page de référence n'en a pas", () => {
    expect(headerAt("/sources", "light").container.querySelector("img")).toBeNull();
    const image = headerAt("/learn", "light").container.querySelector("img");

    expect(image).toHaveAttribute("src", "/images/archives/salle-de-lecture-192.webp");
    expect(image).toHaveAttribute("alt");
  });
});
