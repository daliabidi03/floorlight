import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isSoftwareRenderer } from "./graphics-renderer";

const DETAILS = { UNMASKED_RENDERER_WEBGL: 37446 };

function stubWebGl(rendererName: string | null) {
  vi.stubGlobal("WebGL2RenderingContext", vi.fn());
  const getContext = vi.fn(() =>
    rendererName === null
      ? null
      : {
          getExtension: (name: string) =>
            name === "WEBGL_debug_renderer_info" ? DETAILS : { loseContext: vi.fn() },
          getParameter: () => rendererName,
        },
  );
  vi.spyOn(document, "createElement").mockReturnValue({
    getContext,
  } as unknown as HTMLCanvasElement);
  return getContext;
}

async function detect() {
  const { graphicsRenderer } = await import("./graphics-renderer");
  return graphicsRenderer;
}

describe("moteur de rendu du navigateur", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "Mesa softpipe",
    "ANGLE (Microsoft, Microsoft Basic Render Driver, D3D11)",
  ])("reconnaît un rendu sans carte graphique : %s", (name) => {
    expect(isSoftwareRenderer(name)).toBe(true);
  });

  it.each(["Apple M4", "ANGLE (NVIDIA, GeForce RTX 3060, D3D11)", "Mali-G78", ""])(
    "ne prend pas une vraie carte pour un rendu logiciel : %s",
    (name) => {
      expect(isSoftwareRenderer(name)).toBe(false);
    },
  );

  it("voit le rendu logiciel que Chromium accepte malgré failIfMajorPerformanceCaveat", async () => {
    stubWebGl("ANGLE (Google, SwiftShader Device)");
    expect((await detect())()).toBe("software");
  });

  it("voit une vraie carte graphique", async () => {
    stubWebGl("Apple M4");
    expect((await detect())()).toBe("hardware");
  });

  it("dit qu'il n'y a pas de WebGL quand le contexte est refusé", async () => {
    stubWebGl(null);
    expect((await detect())()).toBe("none");
  });

  it("ne crée le contexte de test qu'une fois", async () => {
    const getContext = stubWebGl("Apple M4");
    const graphicsRenderer = await detect();
    graphicsRenderer();
    graphicsRenderer();
    expect(getContext).toHaveBeenCalledTimes(1);
  });
});
