import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// En développement, Vite relaie /api et /ws vers le gateway : le navigateur ne parle qu'au gateway.
const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://localhost:8080";
const DEV_SERVER_PORT = 5174;
const GATEWAY_PROXY = {
  "/api": GATEWAY_URL,
  "/ws": { target: GATEWAY_URL, ws: true },
};

/**
 * Une police n'est jamais écrite dans le CSS en data: : la politique de sécurité du contenu
 * n'accepte que des polices servies par le site (font-src 'self'). Vite le ferait pour les fichiers
 * de moins de 4 Ko, comme certaines polices de KaTeX (ADR-015 D7).
 */
const FONT_FILE = /\.(woff2?|ttf|otf)$/;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { port: DEV_SERVER_PORT, strictPort: true, proxy: GATEWAY_PROXY },
  preview: { port: DEV_SERVER_PORT, strictPort: true, proxy: GATEWAY_PROXY },
  build: {
    assetsInlineLimit: (filePath) => (FONT_FILE.test(filePath) ? false : undefined),
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    // Par défaut Vitest vide les fichiers CSS ; le test des contrastes doit lire les vrais tokens.
    css: { include: [/tokens\.css/] },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/shared/lib/api/generated/**", "src/test/**", "src/main.tsx"],
    },
  },
});
