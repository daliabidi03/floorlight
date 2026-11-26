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
  // Logos : Nginx les sert depuis un cache partagé (AUD-11) ; en développement, la route publique
  "/logos": {
    target: GATEWAY_URL,
    rewrite: (path: string) => path.replace(/^\/logos\//, "/api/v1/market/public/logos/"),
  },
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
    // Un processus de test pour deux cœurs, comme Playwright (playwright.config.ts). Par défaut,
    // Vitest en lance un par cœur moins un : 9 environnements jsdom sur 10 cœurs, plus leurs fils
    // de compilation et le processus qui transforme les modules pour tous. La machine saturée, une
    // attente d'une seconde ne laissait au test qu'une fraction de processeur. Mesuré le
    // 30/10/2026, une autre suite tournant en même temps : 3 exécutions sur 3 en échec par défaut,
    // 1 sur 3 avec la moitié des cœurs, pour une durée semblable (journal de bord).
    maxWorkers: "50%",
    // Par défaut Vitest vide les fichiers CSS ; le test des contrastes doit lire les vrais tokens.
    css: { include: [/tokens\.css/, /terminal\.css/] },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/shared/lib/api/generated/**", "src/test/**", "src/main.tsx"],
    },
  },
});
