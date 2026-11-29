// Run after a build, outside verify. Task 29 records the author's real-clock result.
import { spawn } from "node:child_process";
import process from "node:process";
import { chromium } from "playwright";

const url = "http://127.0.0.1:4175";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4175", "--strictPort"], { stdio: "ignore", windowsHide: true });

/**
 * night-and-graveyard R13.4 (b): the graveyard at maximum content: 10 stones, 3 shelf days of 4 stubs and more, 12 state stars
 * today, the lamp lit (the last session burned to the end), so the beam sweeps and the grass stirs. Written as the app stores it.
 */
function maxHistory(now) {
  const MIN = 60_000, DAY = 24 * 60 * MIN, entries = [];
  const add = (endedAt, outcome, lengthMin) => entries.push({ startedAt: endedAt - lengthMin * MIN, endedAt, lengthMin, intent: outcome === "snuffed" ? "Let go" : null, outcome, distractions: 0, timeAwayMs: 0 });
  // No two sessions overlap: 12 stones three days back, five stubs on each of the two days before today, twelve short ones today.
  for (let i = 0; i < 12; i++) add(now - 3 * DAY - i * 40 * MIN, "snuffed", 25);
  for (const d of [2, 1]) for (let i = 0; i < 5; i++) add(now - d * DAY - i * 40 * MIN, "burned-out", 25);
  // Today's twelve must end on today's local day, also just after midnight: the spacing shrinks to fit (down to 5 s).
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const gap = Math.max(5_000, Math.min(6 * MIN, Math.floor((now - midnight - 2 * MIN) / 12)));
  for (let i = 12; i >= 1; i--) add(now - i * gap, "burned-out", 5);
  entries.sort((a, b) => a.endedAt - b.endedAt);
  return JSON.stringify({ v: 1, entries });
}

async function measure(args, scenario = "room") {
  const browser = await chromium.launch(args ? { args } : undefined);
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    if (scenario === "graveyard") await page.addInitScript((doc) => globalThis.localStorage.setItem("candlewatch:history", doc), maxHistory(Date.now()));
    await page.goto(url);
    const renderer = await page.evaluate(() => {
      const gl = globalThis.document.createElement("canvas").getContext("webgl");
      if (!gl) return "WebGL unavailable";
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "WEBGL_debug_renderer_info unavailable";
    });
    if (scenario === "graveyard") {
      await page.locator("#door").click();
      const content = () => page.evaluate(() => ({ stars: globalThis.document.querySelectorAll("#graveyard .p-state-star").length, stones: globalThis.document.querySelectorAll("#graveyard-stones button.item").length, days: globalThis.document.querySelectorAll("#graveyard-shelf .day").length }));
      try {
        await page.waitForFunction(() => globalThis.document.querySelectorAll("#graveyard .p-state-star").length === 12 && globalThis.document.querySelectorAll("#graveyard-stones button.item").length === 10, undefined, { timeout: 10_000 });
      } catch { throw new Error(`the graveyard is not at maximum content: ${JSON.stringify(await content())}`); }
    } else {
      await page.locator("#light").click();
      // room-furniture task 11: the lit room paused, so the spider lowers (one 1 s transition about every 3.5 s of real time).
      if (scenario === "paused") {
        await page.locator("#pause").click();
        await page.waitForFunction(() => globalThis.document.querySelector(".spider-rig") !== null);
      }
    }
    const intervals = await page.evaluate(() => new Promise((resolve) => {
      const samples = []; let previous;
      function frame(now) {
        if (previous !== undefined) samples.push(now - previous);
        previous = now;
        if (samples.length >= 600) resolve(samples);
        else globalThis.requestAnimationFrame(frame);
      }
      globalThis.requestAnimationFrame(frame);
    }));
    intervals.sort((a, b) => a - b);
    return { renderer, frames: intervals.length, median: intervals[299], p95: intervals[569] };
  } finally { await browser.close(); }
}

try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await globalThis.fetch(url)).ok) { ready = true; break; } } catch { /* Wait for preview. */ }
    await new Promise((resolve) => globalThis.setTimeout(resolve, 100));
  }
  if (!ready) throw new Error("preview did not start");

  for (const [scenario, label] of [["room", "GPU"], ["graveyard", "GPU graveyard (beam sweeping, grass stirring, 10 stones, 3 shelves, 12 state stars)"], ["paused", "GPU lit room paused (spider lowering)"]]) {
    try {
      const gpu = await measure(["--use-angle=d3d11", "--enable-gpu-rasterization", "--ignore-gpu-blocklist", "--enable-gpu"], scenario);
      process.stdout.write(`${label} renderer: ${gpu.renderer}; frames ${gpu.frames}; median ${gpu.median.toFixed(3)} ms (limit 17.5); p95 ${gpu.p95.toFixed(3)} ms (limit 25)\n`);
      if (/SwiftShader|unavailable/i.test(gpu.renderer)) {
        process.stderr.write("GPU measurement invalid: WebGL reports SwiftShader or no identifiable GPU renderer.\n");
        process.exitCode = 1;
      } else if (gpu.median > 17.5 || gpu.p95 > 25) process.exitCode = 1;
    } catch (error) {
      process.stderr.write(`${label} measurement failed: ${error}\n`);
      process.exitCode = 1;
    }
  }

  try {
    const software = await measure();
    process.stdout.write(`software (information only, not judged): renderer ${software.renderer}; frames ${software.frames}; median ${software.median.toFixed(3)} ms; p95 ${software.p95.toFixed(3)} ms\n`);
  } catch (error) {
    process.stderr.write(`software measurement unavailable (information only): ${error}\n`);
  }
} catch (error) {
  process.stderr.write(`Frame measurement failed: ${error}\n`);
  process.exitCode = 1;
} finally { server.kill(); }
