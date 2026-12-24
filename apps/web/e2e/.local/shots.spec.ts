import { test } from "@playwright/test";
import { openAdminSession } from "../session";
const D = process.env.OUT ?? "../../../../shots/mock";
const W = Number(process.env.W ?? 1440);
for (const path of (process.env.PATHS ?? "").split(",")) {
  test(path, async ({ page }) => {
    await page.setViewportSize({ width: W, height: 900 });
    await openAdminSession(page);
    await page.goto(path);
    await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 30000 });
    await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(800);
    const s = await page.evaluate(() => ({
      h: Math.max(
        document.documentElement.scrollHeight,
        document.querySelector("main")?.scrollHeight ?? 0,
      ),
      over: document.documentElement.scrollWidth - innerWidth,
      words: (document.querySelector("main")?.innerText ?? "").split(/\s+/).length,
    }));
    console.log(path, JSON.stringify(s));
    await page.setViewportSize({ width: W, height: Math.min(s.h + 80, 3600) });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `${D}/${path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}-${String(W)}.jpg`,
      type: "jpeg",
      quality: 75,
      animations: "disabled",
    });
  });
}
