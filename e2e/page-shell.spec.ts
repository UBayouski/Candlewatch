// The page shell: head meta tags, the night background before the script runs, and the no-script line (2026-11-28).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const NIGHT = "rgb(5, 7, 13)";
const DESCRIPTION =
  "Candlewatch is a focus timer where a candle is the clock, ghosts are your distractions and abandoned sessions get a grave.";

const meta = (page: Page, selector: string): Promise<string | null> =>
  page.locator(`head meta[${selector}]`).getAttribute("content");

test.describe("page shell", () => {
  test("head meta tags carry the exact values", async ({ page }) => {
    await page.goto("/");
    expect(await meta(page, 'name="description"')).toBe(DESCRIPTION);
    expect(await meta(page, 'property="og:title"')).toBe("Candlewatch");
    expect(await meta(page, 'property="og:description"')).toBe(DESCRIPTION);
    expect(await meta(page, 'property="og:type"')).toBe("website");
    expect(await meta(page, 'property="og:url"')).toBe("https://candlewatch.onrender.com/");
    expect(await meta(page, 'property="og:image"')).toBe("https://candlewatch.onrender.com/og-image.png");
    expect(await meta(page, 'name="twitter:card"')).toBe("summary_large_image");
    expect(await meta(page, 'name="theme-color"')).toBe("#05070d");
    expect(await meta(page, 'name="color-scheme"')).toBe("dark");
    expect(`${DESCRIPTION}${await meta(page, 'name="description"')}`).not.toMatch(/pomodoro/i);
  });

  test("the preview image is served as a 1200 by 630 PNG", async ({ page, request }) => {
    const response = await request.get("/og-image.png");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
    const body = await response.body();
    expect(body.subarray(1, 4).toString("latin1")).toBe("PNG");
    expect(body.readUInt32BE(16)).toBe(1200);
    expect(body.readUInt32BE(20)).toBe(630);
    await page.goto("/");
  });

  test("the page is already night-coloured while the script is blocked", async ({ page }) => {
    await page.route("**/*.js", (route) => route.abort());
    await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(await page.locator("#scene").count()).toBe(0);
    const colours = await page.evaluate(() => ({
      html: getComputedStyle(document.documentElement).backgroundColor,
      body: getComputedStyle(document.body).backgroundColor,
    }));
    expect(colours).toEqual({ html: NIGHT, body: NIGHT });
  });

  test("index.html links the shell stylesheet from the head, with no inline style", () => {
    const html = readFileSync(resolve(import.meta.dirname, "..", "index.html"), "utf8");
    expect(html).toMatch(/<link rel="stylesheet" href="\/src\/page\/shell\.css" \/>/);
    expect(html).not.toMatch(/<style|\sstyle=/i);
    expect(readFileSync(resolve(import.meta.dirname, "..", "src/page/shell.css"), "utf8")).toContain("background: #05070d");
  });

  test("without JavaScript the page shows one line on the night background", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto("/");
      const line = page.locator(".noscript");
      await expect(line).toBeVisible();
      await expect(line).toHaveText("Candlewatch needs JavaScript to light the candle.");
      expect(await line.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(239, 230, 207)");
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(NIGHT);
    } finally {
      await context.close();
    }
  });
});
