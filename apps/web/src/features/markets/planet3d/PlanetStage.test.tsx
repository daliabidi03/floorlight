import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanetStage } from "./PlanetStage";
import { canRenderGlobe } from "./webgl-support";

vi.mock("@/shared/lib/useIsPageIdle", () => ({ useIsPageIdle: () => true }));
vi.mock("./usePlanetTurn", () => ({ usePlanetTurn: () => true }));
vi.mock("./webgl-support", () => ({ canRenderGlobe: vi.fn() }));
vi.mock("./PlanetGlobe", () => ({
  PlanetGlobe: () => <p>Globe</p>,
}));

const FRAME = "cadre-de-test";
const frame = (container: HTMLElement) => container.querySelector(`.${FRAME}`);

describe("PlanetStage", () => {
  beforeEach(() => {
    vi.mocked(canRenderGlobe).mockReturnValue(true);
  });

  it("garde son cadre pendant le chargement du globe : la section ne change pas de hauteur", async () => {
    const { container } = render(<PlanetStage frameClassName={FRAME} />);

    expect(frame(container)).not.toBeNull();
    expect(await screen.findByText("Globe")).toBeInTheDocument();
    expect(frame(container)).not.toBeNull();
  });

  it("garde son cadre autour de la carte de repli, sans WebGL", async () => {
    vi.mocked(canRenderGlobe).mockReturnValue(false);
    const { container } = render(<PlanetStage frameClassName={FRAME} fallback={<p>Carte</p>} />);

    expect(await screen.findByText("Carte")).toBeInTheDocument();
    expect(frame(container)).toContainElement(screen.getByText("Carte"));
  });

  it("n'ajoute aucun cadre quand le parent ne le demande pas", async () => {
    vi.mocked(canRenderGlobe).mockReturnValue(false);
    const { container } = render(<PlanetStage fallback={<p>Carte</p>} />);

    expect(await screen.findByText("Carte")).toBeInTheDocument();
    expect(frame(container)).toBeNull();
  });
});
