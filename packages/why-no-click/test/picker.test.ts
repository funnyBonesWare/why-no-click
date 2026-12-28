import { afterAll, beforeAll, expect, test } from "bun:test";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { setup } from "./browser";

let env: Awaited<ReturnType<typeof setup>>;
beforeAll(async () => {
  env = await setup();
});
afterAll(() => env.close());

const script = join(import.meta.dir, "../dist/why-no-click.js");

async function inject(page: Page) {
  await page.evaluate(await Bun.file(script).text());
}

const panel = (page: Page) => page.locator("why-no-click .panel");
const open = (page: Page) => page.locator("why-no-click").count();
const html = (page: Page) => page.evaluate(() => document.documentElement.outerHTML);
const centre = async (page: Page, selector: string) => {
  const box = (await page.locator(selector).boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

test("picks a covered button with the pointer, without the page reacting", async () => {
  const page = await env.open("menu");
  await page.focus("#field");
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    for (const type of ["mousedown", "click", "pointerdown"]) document.addEventListener(type, () => seen.push(type), true);
  });
  await inject(page);
  await page.mouse.click(...(await centre(page, "#target")));
  expect(await panel(page).locator("h2").textContent()).toBe("Cannot be clicked");
  expect(await panel(page).textContent()).toContain("button#target");
  expect(await panel(page).textContent()).toContain("An invisible element is on top");
  expect(await page.locator("why-no-click .culprit").isVisible()).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
  await page.close();
});

test("stop() puts the DOM back and gives up its listeners", async () => {
  const page = await env.open("menu");
  await page.focus("#field");
  const before = await html(page);
  await inject(page);
  await page.mouse.click(...(await centre(page, "#target")));
  await panel(page).getByRole("button", { name: "Close" }).click();
  expect(await html(page)).toBe(before);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("field");
  await page.evaluate(() => document.addEventListener("keydown", (e) => Object.assign(window, { prevented: e.defaultPrevented })));
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => (window as unknown as { prevented: boolean }).prevented)).toBe(false);
  await page.close();
});

test("running the script a second time closes it", async () => {
  const page = await env.open("menu");
  const before = await html(page);
  await inject(page);
  expect(await open(page)).toBe(1);
  await inject(page);
  expect(await html(page)).toBe(before);
  await page.close();
});

test("works by keyboard only", async () => {
  const page = await env.open("menu");
  await inject(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  expect(await panel(page).textContent()).toContain("button#target");
  const focused = () => page.evaluate(() => document.querySelector("why-no-click")?.shadowRoot?.activeElement?.textContent);
  expect(await focused()).toBe("Pick another");
  await page.keyboard.press("Tab");
  expect(await focused()).toBe("Check again");
  await page.keyboard.press("Escape");
  expect(await panel(page).textContent()).toContain("Click what will not respond");
  await page.keyboard.press("Escape");
  expect(await open(page)).toBe(0);
  await page.close();
});

test("works while a modal dialog is open", async () => {
  const page = await env.open("menu");
  await page.evaluate(() => (document.getElementById("dialog") as HTMLDialogElement).showModal());
  await inject(page);
  expect(await page.evaluate(() => document.querySelector("why-no-click")!.parentElement!.id)).toBe("dialog");
  await page.mouse.click(...(await centre(page, "#inside")));
  expect(await panel(page).textContent()).toContain("button#inside");
  expect(await panel(page).textContent()).toContain("invisible element");
  await panel(page).getByRole("button", { name: "Pick another" }).click();
  await page.keyboard.press("Escape");
  expect(await open(page)).toBe(0);
  expect(await page.evaluate(() => (document.getElementById("dialog") as HTMLDialogElement).open)).toBe(true);
  await page.close();
});

test("follows a modal dialog opened and closed after it started", async () => {
  const page = await env.open("menu");
  await inject(page);
  const parent = () => page.evaluate(() => document.querySelector("why-no-click")!.parentElement!.localName);
  await page.evaluate(() => (document.getElementById("dialog") as HTMLDialogElement).showModal());
  expect(await parent()).toBe("dialog");
  await page.mouse.click(...(await centre(page, "#inside")));
  expect(await panel(page).textContent()).toContain("button#inside");
  await page.evaluate(() => (document.getElementById("dialog") as HTMLDialogElement).close());
  expect(await parent()).toBe("html");
  expect(await panel(page).isVisible()).toBe(true);
  await page.close();
});

test("works under a strict Content Security Policy and Trusted Types", async () => {
  const problems: string[] = [];
  const page = await env.open("menu");
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  await page.addInitScript(() => {
    Object.assign(window, { violations: [] });
    document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { violations: string[] }).violations.push(e.violatedDirective));
  });
  // The page loads the script itself, exactly as a script tag on a locked-down site would.
  await page.goto(`${env.url}strict.html?csp`);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  expect(await panel(page).textContent()).toContain("invisible element");
  expect(await panel(page).evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgb(27, 26, 23)");
  const target = (await page.locator("#target").boundingBox())!;
  const outline = (await page.locator("why-no-click .target:not([hidden])").boundingBox())!;
  expect(Math.abs(outline.x - target.x)).toBeLessThan(1);
  expect(Math.abs(outline.width - target.width)).toBeLessThan(1);
  await panel(page).getByRole("button", { name: "Copy fix" }).click();
  expect(await page.evaluate(() => (window as unknown as { violations: string[] }).violations)).toEqual([]);
  expect(problems).toEqual([]);
  await page.close();
});

test("stays on a narrow screen, with no animation under reduced motion", async () => {
  const page = await env.open("z-index-trap", "", { width: 375, height: 667 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await inject(page);
  await page.mouse.click(...(await centre(page, "#target")));
  const box = (await panel(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(667);
  expect(await panel(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "phone.png") });
  await page.setViewportSize({ width: 1000, height: 700 });
  if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, "desktop.png") });
  await page.close();
});

test("says so when there is nothing to pick by keyboard", async () => {
  const page = await env.open("shadow");
  await page.evaluate(() => document.querySelector("x-card")!.remove());
  await inject(page);
  await page.keyboard.press("Tab");
  expect(await panel(page).textContent()).toContain("No buttons or links");
  await page.close();
});

test("the bookmarklet URL runs the whole tool", async () => {
  const page = await env.open("menu");
  const url = (await Bun.file(join(import.meta.dir, "../dist/bookmarklet.txt")).text()).trim();
  expect(url.startsWith("javascript:")).toBe(true);
  await page.evaluate((url) => void (location.href = url), url);
  await page.locator("why-no-click .panel").waitFor();
  await page.evaluate((url) => void (location.href = url), url);
  await page.locator("why-no-click").waitFor({ state: "detached" });
  await page.close();
});

test("importing the module without a DOM does not throw", async () => {
  const path = join(import.meta.dir, "../dist/index.js");
  const lib = await import(path);
  expect(Object.keys(lib).sort()).toEqual(["explain", "start", "stop"]);
});
